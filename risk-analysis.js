(function attachRiskAnalysis(root) {
  const LEVEL_RANK = Object.freeze({ low: 0, moderate: 1, high: 2, critical: 3 });
  const STATUS_LABELS = Object.freeze({
    low: "Low rule-based concern",
    moderate: "Moderate attention",
    high: "High attention",
    critical: "Critical planning concern",
    unavailable: "Unavailable",
    incomplete: "Assessment incomplete"
  });
  const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
  const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);
  const THUNDERSTORM_CODES = new Set([95, 96, 99]);

  const RULES = Object.freeze([
    "Weather: selected-date minimum or departure feels-like temperature ≤ 5 °C is a cold concern; ≤ 0 °C is high attention. WMO snow codes 71, 73, 75, 77, 85, 86; wind ≥ 30 km/h; or daily precipitation ≥ 10 mm are high-attention rules. Precipitation probability ≥ 40%, non-zero precipitation, rain codes, and fog codes 45/48 are moderate rules. WMO thunderstorm codes 95, 96, 99 are critical planning concerns.",
    "Visibility: selected-hour forecast visibility ≤ 1,000 m is critical planning concern; > 1,000 and < 5,000 m is high; 5,000 to < 10,000 m is moderate; ≥ 10,000 m is low. This is model-based forecast visibility, not observed road visibility.",
    "Human protection: freezing forecast temperature (≤ 0 °C) or a thunderstorm code is high attention; cold (≤ 5 °C), wind ≥ 30 km/h, precipitation/snow signals, or unchecked emergency checklist items are moderate-to-high attention. This is preparation guidance, not a medical assessment.",
    "Vehicle preparedness: freezing temperature, snow codes, daily precipitation ≥ 10 mm, or zero checked applicable readiness items are high attention. Cold ≤ 5 °C, wind ≥ 30 km/h, other precipitation signals, or a partially checked readiness list are moderate attention. All applicable checklist items marked complete removes the checklist-only concern; it does not verify mechanical condition.",
    "Journey: carries forward the highest weather or visibility concern only when a route estimate exists. OSRM estimates are not traffic or road-condition data. Overall status is the highest configured category concern; absent or partial inputs are listed and prevent a low status when no concern otherwise triggers."
  ]);

  function numberOrNull(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  function formatValue(value, unit, decimals = 1) {
    const number = numberOrNull(value);
    if (number === null) return "Not provided";
    const formatted = Number(number.toFixed(decimals)).toString();
    return `${formatted}${unit ? ` ${unit}` : ""}`;
  }

  function formatCount(count, singular, plural) {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  function categoryStatus(level, title, observed, triggers, missing, summary) {
    return {
      id: title.id,
      title: title.name,
      level,
      statusLabel: STATUS_LABELS[level],
      summary,
      observed,
      triggers,
      missing
    };
  }

  function addTrigger(triggers, level, title, evidence, rule, recommendation) {
    triggers.push({ level, title, evidence, rule, recommendation });
  }

  function rankOf(level) {
    return Object.prototype.hasOwnProperty.call(LEVEL_RANK, level) ? LEVEL_RANK[level] : -1;
  }

  function highestLevel(triggers) {
    return triggers.reduce((highest, trigger) =>
      rankOf(trigger.level) > rankOf(highest) ? trigger.level : highest, "low");
  }

  function makeSummary(level, triggers, unavailableMessage) {
    if (level === "unavailable") return unavailableMessage;
    if (level === "low") {
      return "No configured concern threshold triggered from the available values. This is not an all-clear.";
    }
    return `${triggers.length} configured condition${triggers.length === 1 ? "" : "s"} triggered; highest concern: ${STATUS_LABELS[level]}.`;
  }

  function buildWeatherCategory(report, weatherCodeNames) {
    const weather = report.weather || {};
    const daily = weather.selectedForecast || {};
    const hour = weather.selectedHour || {};
    const units = weather.units || {};
    const low = numberOrNull(daily.min);
    const high = numberOrNull(daily.max);
    const feelsLike = numberOrNull(hour.feelsLike);
    const rainProbability = numberOrNull(daily.rainProbability);
    const precipitation = numberOrNull(daily.precipitation);
    const windValues = [numberOrNull(daily.windMax), numberOrNull(hour.windSpeed)].filter(value => value !== null);
    const strongestWind = windValues.length ? Math.max(...windValues) : null;
    const code = numberOrNull(daily.code);
    const temperatureValues = [low, feelsLike].filter(value => value !== null);
    const coldest = temperatureValues.length ? Math.min(...temperatureValues) : null;
    const condition = code === null ? "Not provided" : weatherCodeNames[code] || `WMO ${code}`;
    const triggers = [];
    const missing = [];

    if (coldest === null) missing.push("Selected-date minimum and departure feels-like temperatures are unavailable.");
    if (code === null) missing.push("Selected-date weather code is unavailable.");
    if (rainProbability === null) missing.push("Selected-date rain probability is unavailable.");
    if (precipitation === null) missing.push("Selected-date precipitation total is unavailable.");
    if (strongestWind === null) missing.push("Daily maximum and departure-hour wind values are unavailable.");

    if (code !== null && THUNDERSTORM_CODES.has(code)) {
      addTrigger(triggers, "critical", "Thunderstorm forecast code",
        `Selected-date WMO code ${code}${condition ? ` (${condition})` : ""}.`,
        "Codes 95, 96, or 99 are treated as critical planning concerns by this prototype.",
        "Check current official local advisories and consider delaying nonessential travel.");
    }
    if (coldest !== null && coldest <= 0) {
      addTrigger(triggers, "high", "Freezing temperature threshold",
        `Lowest returned temperature signal: ${formatValue(coldest, units.temperature || "°C")}.`,
        "Selected-date minimum or departure feels-like temperature ≤ 0 °C.",
        "Prepare warm layers and check official local guidance; this forecast does not confirm ice on roads.");
    } else if (coldest !== null && coldest <= 5) {
      addTrigger(triggers, "moderate", "Cold temperature threshold",
        `Lowest returned temperature signal: ${formatValue(coldest, units.temperature || "°C")}.`,
        "Selected-date minimum or departure feels-like temperature ≤ 5 °C.",
        "Pack warm layers and plan warming breaks.");
    }
    if (code !== null && SNOW_CODES.has(code)) {
      addTrigger(triggers, "high", "Snow indicated by forecast code",
        `Selected-date WMO code ${code}${condition ? ` (${condition})` : ""}.`,
        "WMO snow/snow-shower codes 71, 73, 75, 77, 85, or 86.",
        "Check official local travel guidance; the code does not confirm snow or ice on the route.");
    }
    if (strongestWind !== null && strongestWind >= 30) {
      addTrigger(triggers, "high", "Strong wind threshold",
        `Highest returned daily/selected-hour wind: ${formatValue(strongestWind, units.windSpeed || "km/h")}.`,
        "Daily maximum or selected-hour wind ≥ 30 km/h.",
        "Take care at exposed stops and recheck conditions before departure.");
    }
    if (precipitation !== null && precipitation >= 10) {
      addTrigger(triggers, "high", "Heavy precipitation threshold",
        `Selected-date total: ${formatValue(precipitation, units.precipitation || "mm")}.`,
        "Daily precipitation ≥ 10 mm.",
        "Allow for forecast uncertainty and check current official travel information.");
    } else if ((rainProbability !== null && rainProbability >= 40)
      || (precipitation !== null && precipitation > 0)
      || (code !== null && RAIN_CODES.has(code))) {
      const evidence = [
        rainProbability === null ? null : `rain probability ${formatValue(rainProbability, "%", 0)}`,
        precipitation === null ? null : `precipitation ${formatValue(precipitation, units.precipitation || "mm")}`,
        code !== null && RAIN_CODES.has(code) ? `WMO code ${code} (${condition})` : null
      ].filter(Boolean).join("; ");
      addTrigger(triggers, "moderate", "Rain/precipitation signal",
        `Selected-date values: ${evidence || "rain-related forecast code returned"}.`,
        "Rain probability ≥ 40%, non-zero precipitation, or a rain-related WMO code.",
        "Carry rain protection; the forecast does not establish wet or slippery road surfaces.");
    }
    if (code === 45 || code === 48) {
      addTrigger(triggers, "moderate", "Fog forecast code",
        `Selected-date WMO code ${code} (${condition}).`,
        "WMO fog codes 45 or 48.",
        "Check the selected-hour forecast visibility and current official local guidance; this is not observed road fog.");
    }

    const level = triggers.length ? highestLevel(triggers) : (low === null && feelsLike === null && code === null
      && rainProbability === null && precipitation === null && strongestWind === null ? "unavailable" : "low");
    const unavailableMessage = "Weather category unavailable because no temperature, precipitation, wind, or weather-code values were returned.";
    return categoryStatus(level, { id: "weather", name: "Weather risk" }, [
      { label: "Destination / selected date", value: `${weather.destination || report.trip?.destination || "Not provided"} · ${daily.date || report.trip?.travelDate || "Not provided"}` },
      { label: "Minimum / maximum temperature", value: `${formatValue(low, units.temperature || "°C")} / ${formatValue(high, units.temperature || "°C")}` },
      { label: "Departure feels-like", value: formatValue(feelsLike, units.temperature || "°C") },
      { label: "Weather condition / code", value: code === null ? "Not provided" : `${condition} · WMO ${code}` },
      { label: "Rain probability / precipitation", value: `${formatValue(rainProbability, "%", 0)} / ${formatValue(precipitation, units.precipitation || "mm")}` },
      { label: "Daily maximum / departure wind", value: `${formatValue(daily.windMax, units.windSpeed || "km/h")} / ${formatValue(hour.windSpeed, units.windSpeed || "km/h")}` }
    ], triggers, missing, makeSummary(level, triggers, unavailableMessage));
  }

  function buildVisibilityCategory(report) {
    const weather = report.weather || {};
    const visibility = numberOrNull(weather.selectedHour?.visibility);
    const unit = weather.units?.visibility || "m";
    const missing = visibility === null ? ["Selected-hour forecast visibility is unavailable."] : [];
    const observed = [{
      label: "Destination forecast visibility",
      value: visibility === null ? "Not provided" : `${formatValue(visibility, unit, 0)} (${formatValue(visibility / 1000, "km")})`
    }];
    const triggers = [];
    let level = "unavailable";
    if (visibility !== null) {
      if (visibility <= 1000) {
        level = "critical";
        addTrigger(triggers, level, "Very low forecast visibility", `Selected-hour forecast: ${formatValue(visibility, unit, 0)}.`,
          "Forecast visibility ≤ 1,000 m.",
          "Treat this as a critical planning concern, not a road observation; check official local updates and consider delaying nonessential travel.");
      } else if (visibility < 5000) {
        level = "high";
        addTrigger(triggers, level, "Poor forecast visibility", `Selected-hour forecast: ${formatValue(visibility, unit, 0)}.`,
          "Forecast visibility > 1,000 m and < 5,000 m.",
          "Check official local updates. Forecast visibility is not actual observed road visibility.");
      } else if (visibility < 10000) {
        level = "moderate";
        addTrigger(triggers, level, "Reduced forecast visibility", `Selected-hour forecast: ${formatValue(visibility, unit, 0)}.`,
          "Forecast visibility ≥ 5,000 m and < 10,000 m.",
          "Allow for forecast uncertainty and check local guidance; this is not road-level visibility.");
      } else {
        level = "low";
      }
    }
    const unavailableMessage = "Visibility risk unavailable because Open-Meteo did not return selected-hour visibility.";
    return categoryStatus(level, { id: "visibility", name: "Visibility and fog risk" }, observed, triggers, missing,
      makeSummary(level, triggers, unavailableMessage));
  }

  function checklistSummary(items) {
    if (!Array.isArray(items) || items.length === 0) return null;
    const applicable = items.filter(item => item && item.applicable !== false);
    if (applicable.length === 0) return null;
    const completed = applicable.filter(item => item.completed === true).length;
    return { completed, total: applicable.length };
  }

  function existingAdvice(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter(item => item && item.attention)
      .slice(0, 5)
      .map(item => [item.title, item.state, item.evidence].filter(Boolean).join(" — "));
  }

  function buildHumanCategory(report, weatherCategory, visibilityCategory) {
    const trip = report.trip || {};
    const travellers = trip.travellers || {};
    const adultCount = numberOrNull(travellers.adults);
    const childCount = numberOrNull(travellers.children);
    const seniorCount = numberOrNull(travellers.seniorCitizens);
    const total = numberOrNull(travellers.total);
    const countsValid = [adultCount, childCount, seniorCount, total].every(value => value !== null && Number.isInteger(value) && value >= 0)
      && total > 0 && adultCount + childCount + seniorCount === total;
    const weather = report.weather || {};
    const daily = weather.selectedForecast || {};
    const hour = weather.selectedHour || {};
    const units = weather.units || {};
    const low = numberOrNull(daily.min);
    const feelsLike = numberOrNull(hour.feelsLike);
    const temperatures = [low, feelsLike].filter(value => value !== null);
    const coldest = temperatures.length ? Math.min(...temperatures) : null;
    const windValues = [numberOrNull(daily.windMax), numberOrNull(hour.windSpeed)].filter(value => value !== null);
    const strongestWind = windValues.length ? Math.max(...windValues) : null;
    const code = numberOrNull(daily.code);
    const rainProbability = numberOrNull(daily.rainProbability);
    const precipitation = numberOrNull(daily.precipitation);
    const checklist = checklistSummary(report.humanProtection?.checklist);
    const missing = [];
    const triggers = [];

    if (!countsValid) missing.push("Traveller total and adult/child/senior counts are missing or inconsistent.");
    if (coldest === null) missing.push("Temperature-based human preparation cannot be evaluated because minimum and feels-like values are unavailable.");
    if (!checklist) missing.push("Human emergency checklist progress is unavailable.");
    if (countsValid && total > 0) {
      if (coldest !== null && coldest <= 0) {
        addTrigger(triggers, "high", "Freezing forecast and traveller exposure",
          `Travellers: ${formatCount(total, "traveller", "travellers")} (${formatCount(adultCount, "adult", "adults")}, ${formatCount(childCount, "child", "children")}, ${formatCount(seniorCount, "senior citizen", "senior citizens")}); lowest temperature signal ${formatValue(coldest, units.temperature || "°C")}.`,
          "Selected-date minimum or departure feels-like temperature ≤ 0 °C.",
          "Keep warm, dry layers accessible and plan warming breaks. This is general preparation, not medical advice.");
      } else if (coldest !== null && coldest <= 5) {
        addTrigger(triggers, "moderate", "Cold-weather clothing preparation",
          `Travellers: ${formatCount(total, "traveller", "travellers")}; lowest temperature signal ${formatValue(coldest, units.temperature || "°C")}.`,
          "Selected-date minimum or departure feels-like temperature ≤ 5 °C.",
          "Use layered clothing and keep spare dry socks accessible.");
      }
      if (weatherCategory.triggers.some(trigger => trigger.level === "critical")) {
        addTrigger(triggers, "high", "Severe forecast preparation",
          weatherCategory.triggers.find(trigger => trigger.level === "critical").evidence,
          "A critical forecast concern was returned; this is a planning category, not an official alert.",
          "Check official local advisories and consider delaying nonessential travel.");
      }
      if ((strongestWind !== null && strongestWind >= 30)
        || (rainProbability !== null && rainProbability >= 40)
        || (precipitation !== null && precipitation > 0)
        || (code !== null && SNOW_CODES.has(code))) {
        const evidence = [
          strongestWind !== null && strongestWind >= 30 ? `wind ${formatValue(strongestWind, units.windSpeed || "km/h")}` : null,
          rainProbability !== null && rainProbability >= 40 ? `rain probability ${formatValue(rainProbability, "%", 0)}` : null,
          precipitation !== null && precipitation > 0 ? `precipitation ${formatValue(precipitation, units.precipitation || "mm")}` : null,
          code !== null && SNOW_CODES.has(code) ? `snow code ${code}` : null
        ].filter(Boolean).join("; ");
        addTrigger(triggers, "moderate", "Weather-aware human preparation", evidence,
          "Strong-wind, precipitation, or snow rule from the selected-date forecast.",
          "Follow the existing Human Protection clothing advice and keep rain/warmth supplies reachable.");
      }
    }

    if (checklist) {
      const { completed, total: count } = checklist;
      if (completed === 0) {
        addTrigger(triggers, "high", "No emergency checklist items marked complete",
          `${completed} of ${count} applicable emergency checklist items marked complete (page-session checklist).`,
          "Zero applicable Human Protection checklist items are checked.",
          "Review the checklist before departure. A check mark is a user entry, not proof that an item is present.");
      } else if (completed < count) {
        addTrigger(triggers, "moderate", "Human emergency checklist partially complete",
          `${completed} of ${count} applicable emergency checklist items marked complete (page-session checklist).`,
          "At least one but not all applicable checklist items are checked.",
          "Review remaining items; checklist progress is not permanently saved.");
      }
    }

    const allMissingInputs = !countsValid || (coldest === null && strongestWind === null && code === null
      && rainProbability === null && precipitation === null && visibilityCategory.level === "unavailable");
    const evaluated = countsValid && checklist !== null && !allMissingInputs;
    const level = !evaluated ? "unavailable" : triggers.length ? highestLevel(triggers) : "low";
    const unit = units.temperature || "°C";
    const summary = !evaluated
      ? "Human protection risk is unavailable until traveller counts and relevant preparation inputs are available."
      : makeSummary(level, triggers, "");
    return categoryStatus(level, { id: "human", name: "Human protection risk" }, [
      { label: "Traveller counts", value: countsValid ? `${formatCount(total, "traveller", "travellers")} · ${formatCount(adultCount, "adult", "adults")} · ${formatCount(childCount, "child", "children")} · ${formatCount(seniorCount, "senior citizen", "senior citizens")}` : "Not provided or inconsistent" },
      { label: "Selected-date low / departure feels-like", value: `${formatValue(low, unit)} / ${formatValue(feelsLike, unit)}` },
      { label: "Human emergency checklist", value: checklist ? `${checklist.completed} of ${checklist.total} marked complete · page session only` : "Unavailable" },
      { label: "Existing Human Protection findings", value: existingAdvice(report.humanProtection?.weatherAdvice).join("; ") || "No attention findings from the Human Protection rules." }
    ], triggers, missing, summary);
  }

  function buildVehicleCategory(report) {
    const tripVehicle = report.trip?.vehicle || {};
    const vehicleType = tripVehicle.typeLabel || tripVehicle.type;
    const fuelType = tripVehicle.fuelType;
    const hasVehicleDetails = typeof vehicleType === "string" && vehicleType.trim()
      && typeof fuelType === "string" && fuelType.trim();
    const vehiclePlan = report.vehicleProtection || {};
    const checklist = checklistSummary(vehiclePlan.checklist);
    const weather = report.weather || {};
    const daily = weather.selectedForecast || {};
    const hour = weather.selectedHour || {};
    const units = weather.units || {};
    const code = numberOrNull(daily.code);
    const low = numberOrNull(daily.min);
    const feelsLike = numberOrNull(hour.feelsLike);
    const temperatures = [low, feelsLike].filter(value => value !== null);
    const coldest = temperatures.length ? Math.min(...temperatures) : null;
    const precipitation = numberOrNull(daily.precipitation);
    const rainProbability = numberOrNull(daily.rainProbability);
    const windValues = [numberOrNull(daily.windMax), numberOrNull(hour.windSpeed)].filter(value => value !== null);
    const strongestWind = windValues.length ? Math.max(...windValues) : null;
    const triggers = [];
    const missing = [];

    if (!hasVehicleDetails) missing.push("Vehicle type and/or fuel/power type is unavailable.");
    if (!checklist) missing.push("Vehicle readiness checklist progress is unavailable.");
    if (coldest === null) missing.push("Temperature-based vehicle preparation cannot be evaluated because minimum and feels-like values are unavailable.");

    if (hasVehicleDetails && checklist) {
      const { completed, total } = checklist;
      if (completed === 0) {
        addTrigger(triggers, "high", "No vehicle checks marked complete",
          `${completed} of ${total} applicable vehicle checklist items marked complete (page-session checklist).`,
          "Zero applicable vehicle readiness items are checked.",
          "Review the checklist and owner's manual; checked items do not certify mechanical condition.");
      } else if (completed < total) {
        addTrigger(triggers, "moderate", "Vehicle readiness checklist partially complete",
          `${completed} of ${total} applicable vehicle checklist items marked complete (page-session checklist).`,
          "At least one but not all applicable readiness items are checked.",
          "Review remaining preparation items and verify vehicle-specific instructions.");
      }
    }
    if (hasVehicleDetails) {
      if (coldest !== null && coldest <= 0) {
        addTrigger(triggers, "high", "Freezing forecast vehicle preparation",
          `Lowest temperature signal ${formatValue(coldest, units.temperature || "°C")}; vehicle ${vehicleType} / ${fuelType}.`,
          "Selected-date minimum or departure feels-like temperature ≤ 0 °C.",
          "Review the vehicle owner's cold-weather instructions; this is not a mechanical diagnosis.");
      } else if (coldest !== null && coldest <= 5) {
        addTrigger(triggers, "moderate", "Cold forecast vehicle preparation",
          `Lowest temperature signal ${formatValue(coldest, units.temperature || "°C")}; vehicle ${vehicleType} / ${fuelType}.`,
          "Selected-date minimum or departure feels-like temperature ≤ 5 °C.",
          "Use manufacturer-approved battery, fluid, and cold-start guidance.");
      }
      if (code !== null && SNOW_CODES.has(code)) {
        addTrigger(triggers, "high", "Snow forecast vehicle preparation",
          `Selected-date WMO weather code ${code}.`,
          "WMO snow/snow-shower codes 71, 73, 75, 77, 85, or 86.",
          "Check official local advisories and the owner's manual; this does not confirm snow or ice on the route.");
      }
      if ((precipitation !== null && precipitation >= 10)
        || (rainProbability !== null && rainProbability >= 40)
        || (precipitation !== null && precipitation > 0)
        || (strongestWind !== null && strongestWind >= 30)) {
        const evidence = [
          precipitation !== null ? `precipitation ${formatValue(precipitation, units.precipitation || "mm")}` : null,
          rainProbability !== null ? `rain probability ${formatValue(rainProbability, "%", 0)}` : null,
          strongestWind !== null ? `wind up to ${formatValue(strongestWind, units.windSpeed || "km/h")}` : null
        ].filter(Boolean).join("; ");
        addTrigger(triggers, precipitation !== null && precipitation >= 10 ? "high" : "moderate",
          "Weather-related vehicle preparation", evidence,
          precipitation !== null && precipitation >= 10 ? "Daily precipitation ≥ 10 mm." : "Selected precipitation or wind threshold from the forecast.",
          "Check visibility equipment and follow vehicle-specific instructions; no road condition is inferred.");
      }
    }

    const evaluated = Boolean(hasVehicleDetails && checklist);
    const level = !evaluated ? "unavailable" : triggers.length ? highestLevel(triggers) : "low";
    const summary = !evaluated
      ? "Vehicle preparedness is unavailable until vehicle details and checklist progress are present."
      : `${makeSummary(level, triggers, "")} This is checklist/forecast preparation, not a mechanical diagnosis.`;
    return categoryStatus(level, { id: "vehicle", name: "Vehicle preparedness risk" }, [
      { label: "Selected vehicle", value: hasVehicleDetails ? `${vehicleType} · ${fuelType}` : "Not provided" },
      { label: "Readiness checklist", value: checklist ? `${checklist.completed} of ${checklist.total} applicable items marked complete · page session only` : "Unavailable" },
      { label: "Selected-date low / departure feels-like", value: `${formatValue(low, units.temperature || "°C")} / ${formatValue(feelsLike, units.temperature || "°C")}` },
      { label: "Existing Vehicle Protection findings", value: existingAdvice(vehiclePlan.weatherAdvice).join("; ") || "No attention findings from the Vehicle Protection rules." },
      { label: "Vehicle-specific preparation", value: (vehiclePlan.recommendations || []).slice(0, 4).map(item => item.title).filter(Boolean).join("; ") || "No vehicle-specific recommendations available." }
    ], triggers, missing, summary);
  }

  function buildJourneyCategory(report, weatherCategory, visibilityCategory) {
    const route = report.route || {};
    const trip = report.trip || {};
    const routeAvailable = numberOrNull(route.km) !== null && numberOrNull(route.hours) !== null
      && typeof trip.startingLocation === "string" && typeof trip.destination === "string";
    const missing = [];
    if (!routeAvailable) missing.push("Origin/destination and OSRM route distance/duration are unavailable.");
    if (weatherCategory.level === "unavailable") missing.push("Weather risk inputs are unavailable.");
    if (visibilityCategory.level === "unavailable") missing.push("Forecast visibility is unavailable.");
    const triggers = [];
    const upstream = [weatherCategory, visibilityCategory];
    for (const category of upstream) {
      for (const trigger of category.triggers) {
        addTrigger(triggers, trigger.level, trigger.title, trigger.evidence, trigger.rule, trigger.recommendation);
      }
    }
    const existingConcerns = report.journeyIntelligence?.weatherConcerns || [];
    const existingAttention = existingConcerns.filter(item => item.attention && !triggers.some(trigger => trigger.title === item.title));
    for (const item of existingAttention.slice(0, 5)) {
      addTrigger(triggers, weatherCategory.level === "critical" ? "critical" : "moderate", item.title,
        `${item.evidence || "Forecast concern returned."} ${item.detail || ""}`.trim(),
        "Existing Journey Intelligence rule-based finding for the selected trip.",
        item.detail || "Review the existing Journey Intelligence advice and current official local information.");
    }
    const evaluated = routeAvailable && weatherCategory.level !== "unavailable" && visibilityCategory.level !== "unavailable";
    const level = !routeAvailable ? "unavailable"
      : triggers.length ? highestLevel(triggers)
        : evaluated ? "low" : "unavailable";
    const summary = !routeAvailable
      ? "Journey risk is unavailable because a route estimate is missing."
      : `${makeSummary(level, triggers, "Journey risk is incomplete because weather or visibility data is unavailable")} OSRM is an estimated route and duration, not live traffic or road status.`;
    const returning = route.returning
      ? `Round trip · outbound ${formatValue(route.outbound?.km, "km", 0)} / ${formatValue(route.outbound?.hours, "hours")} · return ${formatValue(route.returning.km, "km", 0)} / ${formatValue(route.returning.hours, "hours")}`
      : "One-way route estimate";
    return categoryStatus(level, { id: "journey", name: "Journey risk" }, [
      { label: "Route", value: `${trip.startingLocation || "Not provided"} → ${trip.destination || "Not provided"}` },
      { label: "Date / departure / direction", value: `${trip.travelDate || "Not provided"} · ${trip.departureTime || "Not provided"} · ${trip.direction || "Not provided"}` },
      { label: "OSRM distance / duration", value: routeAvailable ? `${formatValue(route.km, "km", 0)} / ${formatValue(route.hours, "hours")}` : "Not provided" },
      { label: "Route type / legs", value: returning },
      { label: "Existing Journey Intelligence findings", value: existingConcerns.filter(item => item.attention).slice(0, 5).map(item => `${item.title}: ${item.evidence || item.state || "Attention finding"}`).join("; ") || "No attention findings from Journey Intelligence." }
    ], triggers, missing, summary);
  }

  function unique(values) {
    return [...new Set(values.filter(Boolean))];
  }

  function analyzeTripRisk(report, weatherCodeNames = {}) {
    const weather = buildWeatherCategory(report, weatherCodeNames);
    const visibility = buildVisibilityCategory(report);
    const human = buildHumanCategory(report, weather, visibility);
    const vehicle = buildVehicleCategory(report);
    const journey = buildJourneyCategory(report, weather, visibility);
    const categories = [weather, visibility, human, vehicle, journey];
    const missingData = unique([
      ...categories.flatMap(category => category.missing),
      ...(report.journeyIntelligence?.dataWarnings || [])
    ]);
    const highest = categories.reduce((level, category) =>
      rankOf(category.level) > rankOf(level) ? category.level : level, "low");
    const incomplete = missingData.length > 0 || categories.some(category => category.level === "unavailable");
    const overallLevel = rankOf(highest) > rankOf("low") ? highest : incomplete ? "incomplete" : "low";
    const highestCategories = categories.filter(category => category.level === highest && rankOf(highest) >= rankOf("moderate"));
    let summary;
    if (overallLevel === "low") {
      summary = "No configured risk threshold was triggered by the available trip data. This is not a statement that the route is safe.";
    } else if (overallLevel === "incomplete") {
      summary = "A low-concern assessment cannot be made because important trip, forecast, route, or preparation data is unavailable.";
    } else {
      const categoryNames = highestCategories.map(category => category.title).join(", ");
      summary = `${STATUS_LABELS[overallLevel]} based on ${categoryNames || "configured rules"}; this is a transparent planning assessment, not a validated risk score or safety guarantee.`;
      if (incomplete) summary += " Some information is unavailable; see the listed limitations.";
    }
    return {
      overall: {
        level: overallLevel,
        statusLabel: STATUS_LABELS[overallLevel],
        summary,
        incomplete,
        missingData
      },
      categories,
      rules: [...RULES],
      disclaimer: "Rule-based planning aid only. These prototype thresholds are not scientifically validated scores, official warnings, medical or mechanical diagnoses, or observed road conditions."
    };
  }

  function formatReportLines(assessment) {
    if (!assessment?.overall || !Array.isArray(assessment.categories)) return [];
    return [
      "TRANSPARENT RULE-BASED WINTER TRAVEL RISK ANALYSIS",
      `Overall status: ${assessment.overall.statusLabel}`,
      assessment.overall.summary,
      ...assessment.categories.flatMap(category => [
        "",
        `${category.title}: ${category.statusLabel}`,
        category.summary,
        ...category.observed.map(item => `  ${item.label}: ${item.value}`),
        ...(category.triggers.length
          ? category.triggers.flatMap(trigger => [
            `  Trigger: ${trigger.title}`,
            `    Actual evidence: ${trigger.evidence}`,
            `    Rule: ${trigger.rule}`,
            `    Recommendation: ${trigger.recommendation}`
          ])
          : ["  Triggered conditions: None from the available configured rules; this is not an all-clear."]),
        ...(category.missing.length ? [`  Unavailable: ${category.missing.join(" ")}`] : [])
      ]),
      "",
      "Overall missing/partial data",
      ...(assessment.overall.missingData.length ? assessment.overall.missingData.map(item => `- ${item}`) : ["- None reported by the configured checks."]),
      assessment.disclaimer
    ];
  }

  root.FrostGuardRiskAnalysis = Object.freeze({
    analyzeTripRisk,
    formatReportLines,
    rules: RULES,
    statusLabels: STATUS_LABELS
  });
})(globalThis);
