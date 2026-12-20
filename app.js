const vehicleCatalog = {
  "Car": {
    "Maruti Suzuki": ["Swift", "Baleno", "Brezza", "Dzire", "Grand Vitara", "Ertiga"],
    "Hyundai": ["i20", "Creta", "Venue", "Verna", "Exter", "Alcazar"],
    "Tata": ["Nexon", "Punch", "Altroz", "Harrier", "Safari", "Tiago"],
    "Honda": ["City", "Amaze", "Elevate"],
    "Toyota": ["Innova Hycross", "Fortuner", "Glanza", "Urban Cruiser Hyryder"],
    "Kia": ["Seltos", "Sonet", "Carens"],
    "Mahindra": ["Thar", "Scorpio-N", "XUV700", "Bolero"],
    "Volkswagen": ["Virtus", "Taigun"],
    "Skoda": ["Slavia", "Kushaq"]
  },
  "SUV": {
    "Mahindra": ["Thar", "Scorpio-N", "XUV700", "Bolero"],
    "Toyota": ["Fortuner", "Urban Cruiser Hyryder"],
    "Tata": ["Harrier", "Safari", "Nexon"],
    "Hyundai": ["Creta", "Alcazar", "Tucson"],
    "Kia": ["Seltos", "Carens"],
    "Jeep": ["Compass", "Meridian"]
  },
  "Bike": {
    "Hero": ["Splendor Plus", "HF Deluxe", "Xpulse 200"],
    "Honda": ["Activa", "Shine", "SP 125", "Unicorn"],
    "TVS": ["Apache RTR", "Jupiter", "Raider"],
    "Bajaj": ["Pulsar", "Platina", "Dominar 400"],
    "Royal Enfield": ["Classic 350", "Hunter 350", "Himalayan 450", "Meteor 350"],
    "Yamaha": ["FZ", "R15", "MT-15"]
  },
  "Bus": {"Ashok Leyland":["Viking","Oyster"],"Tata":["Starbus","LP Series"],"Volvo":["9400","B8R"]},
  "Truck": {"Tata":["Ace","407","Prima"],"Ashok Leyland":["Dost","Ecomet","AVTR"],"Eicher":["Pro 2049","Pro 3015"]},
  "EV": {"Tata":["Nexon EV","Tiago EV","Punch EV"],"MG":["Comet EV","ZS EV"],"Mahindra":["BE 6","XEV 9e"],"BYD":["Atto 3","eMAX 7"],"Hyundai":["Ioniq 5"]}
};

const $ = id => document.getElementById(id);
const viewTitles = {
  overview: "Overview",
  planner: "Plan a Trip",
  "human-protection": "Human Protection",
  "vehicle-protection": "Vehicle Protection",
  journey: "Journey Intelligence",
  "risk-analysis": "Risk Analysis",
  assistant: "AI Safety Assistant",
  notifications: "Notifications",
  trips: "My Trips",
  settings: "Settings"
};
const sessionTrips = [];
const humanChecklistState = new Set();

function closeSidebar() {
  $("sidebar").classList.remove("is-open");
  $("sidebarToggle").setAttribute("aria-expanded", "false");
  $("sidebarToggle").setAttribute("aria-label", "Open navigation");
  $("sidebarBackdrop").hidden = true;
}

function setActiveView(viewId, updateLocation) {
  const activeSection = $(viewId);
  if (!activeSection || !activeSection.classList.contains("view-section")) return;

  document.querySelectorAll(".view-section").forEach(section => {
    const active = section === activeSection;
    section.hidden = !active;
    section.classList.toggle("is-active", active);
  });
  document.querySelectorAll(".nav-link[data-view]").forEach(link => {
    if (link.dataset.view === viewId) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  setText("currentSectionTitle", viewTitles[viewId]);
  closeSidebar();

  if (updateLocation && window.location.hash !== `#${viewId}`) {
    window.history.pushState(null, "", `#${viewId}`);
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", event => {
  const link = event.target.closest("a[data-view]");
  if (!link) return;
  event.preventDefault();
  if (link.hasAttribute("data-new-trip")) resetTripPlanner();
  setActiveView(link.dataset.view, true);
  if (link.dataset.view === "assistant") void refreshAssistantStatus();
  if (link.dataset.view === "notifications") void loadNotifications();
  if (link.dataset.view === "trips") void loadSavedTrips();
});

$("sidebarToggle").addEventListener("click", () => {
  const isOpen = $("sidebar").classList.toggle("is-open");
  $("sidebarToggle").setAttribute("aria-expanded", String(isOpen));
  $("sidebarToggle").setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  $("sidebarBackdrop").hidden = !isOpen;
});
$("sidebarBackdrop").addEventListener("click", closeSidebar);
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeSidebar();
});
window.addEventListener("popstate", () => {
  const viewId = window.location.hash.slice(1) || "overview";
  setActiveView(viewId, false);
  if (viewId === "notifications") void loadNotifications();
});
window.addEventListener("hashchange", () => {
  const viewId = window.location.hash.slice(1) || "overview";
  setActiveView(viewId, false);
  if (viewId === "notifications") void loadNotifications();
});

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

$("travelDate").value = localDateValue();
$("travelDate").min = localDateValue();
setActiveView(window.location.hash.slice(1) || "overview", false);

function populateBrands() {
  const type = $("vehicleType").value;
  const brands = [...Object.keys(vehicleCatalog[type] || {}), "Other"];
  $("brand").replaceChildren(new Option("Select brand (optional)", ""));
  brands.forEach(brand => $("brand").add(new Option(brand === "Other" ? "Other / not listed" : brand, brand)));
  $("model").replaceChildren(new Option("Choose brand first", ""));
  $("brandOther").value = "";
  $("modelOther").value = "";
  updateOtherVehicleFields();
  if (type === "EV") $("fuelType").value = "Electric";
}
function populateModels() {
  const brand = $("brand").value;
  const models = brand && brand !== "Other"
    ? (vehicleCatalog[$("vehicleType").value] || {})[brand] || []
    : [];
  $("model").replaceChildren(new Option(brand ? "Select model (optional)" : "Choose brand first", ""));
  if (brand) {
    models.forEach(model => $("model").add(new Option(model, model)));
    $("model").add(new Option("Other / not listed", "Other"));
  }
  $("modelOther").value = "";
  updateOtherVehicleFields();
}
function updateOtherVehicleFields() {
  const otherBrand = $("brand").value === "Other";
  const otherModel = $("model").value === "Other";
  $("brandOtherField").hidden = !otherBrand;
  $("brandOther").required = otherBrand;
  $("modelOtherField").hidden = !otherModel;
  $("modelOther").required = otherModel;
}
$("vehicleType").addEventListener("change", populateBrands);
$("brand").addEventListener("change", populateModels);
$("model").addEventListener("change", updateOtherVehicleFields);
populateBrands();

const travellerCountIds = ["travellerTotal", "adultCount", "childrenCount", "seniorCount"];
function countPhrase(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function updateTravellerCountNote() {
  const [total, adults, children, seniors] = travellerCountIds.map(id => {
    const value = $(id).value;
    return value === "" ? null : Number(value);
  });
  if ([total, adults, children, seniors].some(value => value === null || !Number.isInteger(value))) {
    setText("travellerCountNote", "Enter whole-number traveller counts.");
    $("travellerCountNote").classList.add("is-invalid");
    return;
  }
  const sum = adults + children + seniors;
  setText("travellerCountNote", `${countPhrase(total, "traveller", "travellers")} total: ${countPhrase(adults, "adult")}, ${countPhrase(children, "child", "children")}, ${countPhrase(seniors, "senior citizen", "senior citizens")}.${sum === total ? "" : ` Current category total: ${sum}.`}`);
  $("travellerCountNote").classList.toggle("is-invalid", sum !== total);
}
travellerCountIds.forEach(id => $(id).addEventListener("input", updateTravellerCountNote));
updateTravellerCountNote();

function normalizedLocation(value) {
  return value.trim().normalize("NFKC").replace(/\s+/g, " ").toLocaleLowerCase();
}

function validateTripForm() {
  const errors = [];
  const addError = (fieldId, message) => errors.push({ fieldId, message });
  const pickup = $("pickup").value.trim();
  const dropoff = $("dropoff").value.trim();
  const date = $("travelDate").value;

  if (!pickup) addError("pickup", "Enter a starting location.");
  if (!dropoff) addError("dropoff", "Enter a destination.");
  if (pickup && dropoff && normalizedLocation(pickup) === normalizedLocation(dropoff)) {
    addError("dropoff", "Starting location and destination must be different.");
  }
  if (!date) addError("travelDate", "Choose a travel date.");
  else if (date < localDateValue()) addError("travelDate", "Travel date cannot be in the past.");
  if (!$("departureTime").value) addError("departureTime", "Choose a preferred departure time.");
  if (!$("tripDirection").value) addError("tripDirection", "Choose one-way or round trip.");
  if (!$("vehicleType").value) addError("vehicleType", "Choose a vehicle type.");
  if (!$("fuelType").value) addError("fuelType", "Choose a fuel or power type.");
  if ($("brand").value === "Other" && !$("brandOther").value.trim()) {
    addError("brandOther", "Enter the vehicle brand when Other is selected.");
  }
  if ($("model").value === "Other" && !$("modelOther").value.trim()) {
    addError("modelOther", "Enter the vehicle model when Other is selected.");
  }
  if (!$("tripStyle").value) addError("tripStyle", "Choose a trip type.");

  const counts = travellerCountIds.map(id => {
    const value = $(id).value.trim();
    return value === "" ? NaN : Number(value);
  });
  const countLabels = [
    ["travellerTotal", "Enter a whole-number total of at least 1."],
    ["adultCount", "Enter a non-negative whole number of adults."],
    ["childrenCount", "Enter a non-negative whole number of children."],
    ["seniorCount", "Enter a non-negative whole number of senior citizens."]
  ];
  counts.forEach((value, index) => {
    const min = index === 0 ? 1 : 0;
    if (!Number.isSafeInteger(value) || value < min) {
      addError(countLabels[index][0], countLabels[index][1]);
    }
  });
  if (counts.every(Number.isSafeInteger) && counts[1] + counts[2] + counts[3] !== counts[0]) {
    addError("travellerTotal", "Adults, children, and senior citizens must add up to the total number of travellers.");
  }
  return errors;
}

function showTripFormErrors(errors) {
  const alert = $("tripFormError");
  $("tripForm").querySelectorAll("[aria-invalid='true']").forEach(field => field.removeAttribute("aria-invalid"));
  const list = document.createElement("ul");
  errors.forEach(({ fieldId, message }) => {
    const field = $(fieldId);
    if (field) field.setAttribute("aria-invalid", "true");
    const item = document.createElement("li");
    item.textContent = message;
    list.append(item);
  });
  alert.replaceChildren(makeElement("b", "", "Please check these trip details:"), list);
  alert.hidden = false;
  alert.focus();
  const firstInvalid = errors.length ? $(errors[0].fieldId) : null;
  if (firstInvalid) firstInvalid.focus();
}

function clearTripFormErrors() {
  $("tripFormError").hidden = true;
  $("tripFormError").replaceChildren();
  $("tripForm").querySelectorAll("[aria-invalid='true']").forEach(field => field.removeAttribute("aria-invalid"));
}

function collectTripDetails() {
  const brandValue = $("brand").value;
  const modelValue = $("model").value;
  return {
    startingLocation: $("pickup").value.trim(),
    destination: $("dropoff").value.trim(),
    travelDate: $("travelDate").value,
    departureTime: $("departureTime").value,
    direction: $("tripDirection").value,
    vehicle: {
      type: $("vehicleType").value,
      typeLabel: $("vehicleType").selectedOptions[0].textContent,
      fuelType: $("fuelType").value,
      brand: brandValue === "Other" ? $("brandOther").value.trim() : brandValue,
      model: modelValue === "Other" ? $("modelOther").value.trim() : modelValue
    },
    travellers: {
      total: Number($("travellerTotal").value),
      adults: Number($("adultCount").value),
      children: Number($("childrenCount").value),
      seniorCitizens: Number($("seniorCount").value),
      specialAssistance: $("assistanceRequirements").value.trim()
    },
    preferences: {
      type: $("tripStyle").value,
      additionalRequirements: $("travelRequirements").value.trim()
    }
  };
}

function displayTripSummary(trip) {
  setText("summaryRoute", `${trip.startingLocation} → ${trip.destination}`);
  setText("summaryDirection", trip.direction === "round-trip" ? "Round trip · outbound and return estimates" : "One way");
  setText("summaryDateTime", `${new Date(`${trip.travelDate}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" })} · ${trip.departureTime}`);
  setText("summaryTimeZoneNote", "Hourly weather uses this clock hour in the destination's local timezone; it is not an arrival-time forecast.");
  setText("summaryVehicle", `${trip.vehicle.typeLabel} · ${trip.vehicle.fuelType}`);
  setText("summaryVehicleMakeModel", [trip.vehicle.brand, trip.vehicle.model].filter(Boolean).join(" · ") || "Brand and model not specified");
  setText("summaryTravellerCounts", `${trip.travellers.total} total · ${countPhrase(trip.travellers.adults, "adult")} · ${countPhrase(trip.travellers.children, "child", "children")} · ${countPhrase(trip.travellers.seniorCitizens, "senior citizen", "senior citizens")}`);
  setText("summaryAssistance", trip.travellers.specialAssistance || "No special assistance requirements entered");
  setText("summaryTripType", trip.preferences.type);
  setText("summaryRequirements", trip.preferences.additionalRequirements || "No additional requirements entered");
}

const weatherCodes = {
  0:"Clear sky",1:"Mainly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Depositing rime fog",
  51:"Light drizzle",53:"Drizzle",55:"Dense drizzle",56:"Freezing drizzle",57:"Dense freezing drizzle",
  61:"Light rain",63:"Rain",65:"Heavy rain",66:"Freezing rain",67:"Heavy freezing rain",
  71:"Light snow",73:"Snow",75:"Heavy snow",77:"Snow grains",80:"Rain showers",81:"Rain showers",
  82:"Heavy rain showers",85:"Snow showers",86:"Heavy snow showers",95:"Thunderstorm",
  96:"Thunderstorm with hail",99:"Thunderstorm with hail"
};
const snowWeatherCodes = new Set([71,73,75,77,85,86]);
const weatherIconForCode = code => {
  if ([45,48].includes(code)) return "🌫️";
  if (snowWeatherCodes.has(code)) return "❄️";
  if ([95,96,99].includes(code)) return "⛈️";
  if ([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code)) return "🌧️";
  if ([1,2].includes(code)) return "🌤️";
  if (code === 0) return "☀️";
  if (code === 3) return "☁️";
  return "🌡️";
};
const numericValue = value => typeof value === "number" && Number.isFinite(value) ? value : null;
const valueAt = (series, key, index) => Array.isArray(series?.[key]) ? numericValue(series[key][index]) : null;

function formatWeatherValue(value, unit, digits = 0) {
  const numeric = numericValue(value);
  return numeric === null ? "Not provided" : `${numeric.toFixed(digits)} ${unit}`.trim();
}

function formatWeatherDirection(degrees) {
  if (numericValue(degrees) === null) return "Not provided";
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const normalized = ((degrees % 360) + 360) % 360;
  return `${directions[Math.round(normalized / 45) % 8]} (${Math.round(normalized)}°)`;
}

function formatForecastDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" })
    .format(new Date(year, month - 1, day));
}

const geocodeCache = {};

async function fetchOpenMeteoJson(url, dataType) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(`Could not connect to Open-Meteo ${dataType}. Check your internet connection and try again.`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Open-Meteo returned an unreadable ${dataType} response. Please try again later.`);
  }
  if (!response.ok || !data || typeof data !== "object" || data.error) {
    const reason = typeof data?.reason === "string" ? ` ${data.reason}` : "";
    throw new Error(`Open-Meteo ${dataType} request failed (HTTP ${response.status}).${reason}`);
  }
  return data;
}

async function geocode(place) {
  if (geocodeCache[place.toLowerCase()]) return geocodeCache[place.toLowerCase()];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=en&format=json`;
  const data = await fetchOpenMeteoJson(url, "location search");
  if (!data.results?.length) throw new Error(`Could not find "${place}". Try adding the city or state.`);
  const x = data.results[0], result = {lat:x.latitude,lon:x.longitude,name:[x.name,x.admin1,x.country].filter(Boolean).join(", ")};
  geocodeCache[place.toLowerCase()] = result; return result;
}

async function getWeather(loc, date, departureTime) {
  const query = new URLSearchParams({
    latitude: loc.lat,
    longitude: loc.lon,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m",
    hourly: "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,visibility,precipitation_probability,precipitation,pressure_msl",
    daily: "weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max,precipitation_sum,sunrise,sunset",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
    timezone: "auto",
    forecast_days: "16"
  });
  const d = await fetchOpenMeteoJson(`https://api.open-meteo.com/v1/forecast?${query}`, "weather");
  const dailyTimes = d.daily?.time;
  if (!Array.isArray(dailyTimes) || dailyTimes.length === 0) {
    throw new Error("Open-Meteo returned no forecast dates. Please try again later.");
  }
  const forecasts = dailyTimes.map((forecastDate, index) => ({
    date: forecastDate,
    min: valueAt(d.daily, "temperature_2m_min", index),
    max: valueAt(d.daily, "temperature_2m_max", index),
    code: valueAt(d.daily, "weather_code", index),
    rainProbability: valueAt(d.daily, "precipitation_probability_max", index),
    windMax: valueAt(d.daily, "wind_speed_10m_max", index),
    precipitation: valueAt(d.daily, "precipitation_sum", index),
    sunrise: Array.isArray(d.daily.sunrise) ? d.daily.sunrise[index] || null : null,
    sunset: Array.isArray(d.daily.sunset) ? d.daily.sunset[index] || null : null
  }));
  const selectedForecast = forecasts.find(forecast => forecast.date === date);
  if (!selectedForecast) {
    throw new Error(`Forecast unavailable for ${date}. Open-Meteo returned dates from ${dailyTimes[0]} through ${dailyTimes[dailyTimes.length - 1]}. Choose a date in that range; your selected date was not replaced.`);
  }

  const hourlyTimes = d.hourly?.time;
  const hourPrefix = `${date}T${departureTime.slice(0, 2)}:`;
  const hourIndex = Array.isArray(hourlyTimes) ? hourlyTimes.findIndex(time => time.startsWith(hourPrefix)) : -1;
  if (hourIndex < 0) {
    throw new Error(`Hourly forecast data is unavailable for ${date} at ${departureTime}. No other hour was substituted.`);
  }
  const current = {
    time: typeof d.current?.time === "string" ? d.current.time : null,
    temperature: numericValue(d.current?.temperature_2m),
    feelsLike: numericValue(d.current?.apparent_temperature),
    humidity: numericValue(d.current?.relative_humidity_2m),
    precipitation: numericValue(d.current?.precipitation),
    code: numericValue(d.current?.weather_code),
    pressure: numericValue(d.current?.pressure_msl),
    windSpeed: numericValue(d.current?.wind_speed_10m),
    windDirection: numericValue(d.current?.wind_direction_10m)
  };
  const selectedHour = {
    time: hourlyTimes[hourIndex],
    temperature: valueAt(d.hourly, "temperature_2m", hourIndex),
    feelsLike: valueAt(d.hourly, "apparent_temperature", hourIndex),
    humidity: valueAt(d.hourly, "relative_humidity_2m", hourIndex),
    windSpeed: valueAt(d.hourly, "wind_speed_10m", hourIndex),
    windDirection: valueAt(d.hourly, "wind_direction_10m", hourIndex),
    visibility: valueAt(d.hourly, "visibility", hourIndex),
    rainProbability: valueAt(d.hourly, "precipitation_probability", hourIndex),
    precipitation: valueAt(d.hourly, "precipitation", hourIndex),
    pressure: valueAt(d.hourly, "pressure_msl", hourIndex)
  };

  return {
    destination: loc.name,
    timezone: typeof d.timezone === "string" ? d.timezone : null,
    timezoneAbbreviation: typeof d.timezone_abbreviation === "string" ? d.timezone_abbreviation : null,
    units: {
      temperature: d.current_units?.temperature_2m || "°C",
      windSpeed: d.current_units?.wind_speed_10m || "km/h",
      precipitation: d.current_units?.precipitation || "mm",
      pressure: d.current_units?.pressure_msl || "hPa",
      visibility: d.hourly_units?.visibility || "m"
    },
    current,
    selectedHour,
    forecasts,
    selectedForecast,
    date: selectedForecast.date,
    forecastTime: selectedHour.time,
    min: selectedForecast.min,
    max: selectedForecast.max,
    code: selectedForecast.code,
    rain: selectedForecast.rainProbability,
    humidity: selectedHour.humidity,
    feels: selectedHour.feelsLike,
    wind: selectedHour.windSpeed,
    visibility: selectedHour.visibility
  };
}
async function requestRoute(a, b) {
 const url=`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`;
  const r=await fetch(url); if(!r.ok) throw new Error("Route estimate unavailable");
  const d=await r.json(); if(d.code!=="Ok"||!d.routes?.length) throw new Error("No driving route found for these locations.");
 return {meters:d.routes[0].distance,seconds:d.routes[0].duration};
}
async function getRoute(a, b, direction) {
 const routeLegs = await Promise.all([
   requestRoute(a, b),
   ...(direction === "round-trip" ? [requestRoute(b, a)] : [])
 ]);
 const outbound = routeLegs[0];
 const returning = routeLegs[1] || null;
 const totalMeters = outbound.meters + (returning ? returning.meters : 0);
 const totalSeconds = outbound.seconds + (returning ? returning.seconds : 0);
 return {
   km: Math.round(totalMeters / 1000),
   hours: totalSeconds / 3600,
   direction,
   outbound: { km: Math.round(outbound.meters / 1000), hours: outbound.seconds / 3600 },
   returning: returning ? { km: Math.round(returning.meters / 1000), hours: returning.seconds / 3600 } : null
 };
}
function scoreForWeather(w) {
  let human=95, vehicle=94, route=92;
  const t=w.min;
  if(t<0){human-=35;vehicle-=25;route-=18}
  else if(t<5){human-=22;vehicle-=15;route-=10}
  else if(t<10){human-=12;vehicle-=8;route-=5}
  if(w.wind>30){human-=10;route-=12}
  if(w.rain>60){route-=18}
  if([45,48,71,73,75,85,86].includes(w.code)){route-=22;human-=8}
  if(w.code>=95){route-=25}
  return {human:Math.max(25,Math.min(99,human)),vehicle:Math.max(25,Math.min(99,vehicle)),route:Math.max(20,Math.min(99,route))};
}
function addTips(container, tips) {
  container.innerHTML=tips.map((t,i)=>`<div class="tip-item"><span class="tip-check">${String(i+1).padStart(2,"0")}</span><div><b>${t[0]}</b><p>${t[1]}</p></div></div>`).join("");
}
function humanAdvice(w, travellers, style) {
  const tips=[
    ["Dress in layers","Use a moisture-wicking base layer, insulating middle layer and wind/water-resistant outer layer. Add a warm hat, gloves and insulated footwear."],
    ["Protect exposed skin","Cover ears, fingers and face in cold wind. Keep spare dry socks and gloves available."],
    ["Stay hydrated and nourished","Drink water regularly and carry warm non-alcoholic drinks and energy-rich snacks. Cold weather can mask thirst."],
    ["Plan warm-up breaks","Limit prolonged exposure. Take breaks in warm indoor places, especially for children and older adults."]
  ];
  if(w.min<5) tips.unshift(["High-cold preparation","Forecast low is below 5°C. Pack thermal layers and check official local cold-weather advisories before outdoor activities."]);
  if(w.min<0) tips.unshift(["Freezing-temperature caution","Forecast low is below 0°C. Prepare for possible ice and very cold exposure. Keep a charged phone and emergency contacts accessible."]);
  if(w.wind>25) tips.push(["Wind-chill awareness","Wind can make conditions feel colder. Use a windproof outer layer and reduce time exposed in open areas."]);
  if(style==="Adventure trip") tips.push(["Outdoor activity plan","Check trail and local authority advisories, tell someone your route, and avoid setting out alone in severe weather."]);
  if(String(travellers).includes("6")) tips.push(["Group readiness","Check that every traveller, especially children and older adults, has suitable clothing and personal essentials."]);
  tips.push(["Know the warning signs","Uncontrolled shivering, confusion, slurred speech or unusual drowsiness can indicate hypothermia. Move to warmth and seek urgent medical help."]);
  return tips;
}
function vehicleAdvice(w, fuel, type) {
  let tips=[
    ["Battery and starting system","Ask a qualified mechanic to test battery health, terminals and charging system before a cold-weather trip."],
    ["Coolant / antifreeze","Have the coolant concentration and freeze protection checked against the vehicle manufacturer's specification."],
    ["Engine oil","Use only the viscosity grade recommended in your owner's manual for the expected temperature."],
    ["Tyres, brakes and wipers","Check tyre condition and pressure when tyres are cold; inspect brakes, wipers, washer fluid and defroster."],
    ["Emergency kit","Carry a torch, reflective triangle, warm blanket, first-aid kit, water and a phone power bank."]
  ];
  if(fuel==="Diesel") tips.unshift(["Diesel cold-flow suitability","At very low temperatures, diesel can wax or gel. Ask your fuel supplier or mechanic about winter-grade fuel and the correct additive for your vehicle."]);
  if(fuel==="Petrol") tips.unshift(["Petrol system check","Petrol does not freeze at ordinary hill-station winter temperatures. Focus on battery health, correct engine oil and manufacturer-recommended maintenance."]);
  if(fuel==="Electric") tips.unshift(["EV battery planning","Cold reduces EV range and can slow charging. Precondition while plugged in if supported, plan charging stops and keep a range buffer."]);
  if(fuel==="CNG"||fuel==="LPG") tips.unshift(["Fuel-system inspection","Have the fuel system, tank, lines and approved fittings inspected according to manufacturer guidance. Do not modify or heat fuel components."]);
  if(type==="Bike") tips.push(["Rider and two-wheeler checks","Check chain/belt, lights, brakes and cold-weather riding gear. Avoid riding on icy or snow-covered roads unless properly equipped and legally permitted."]);
  return tips;
}
function setScore(prefix, val) { $(prefix+"Score").innerHTML=`${val}<small>/100</small>`; $(prefix+"Bar").style.width=val+"%"; }
function riskLabel(score){return score<55?"High attention needed":score<75?"Extra preparation advised":"Generally favourable — prepare normally";}
function fmtDuration(h){const hrs=Math.floor(h),mins=Math.round((h-hrs)*60);return `${hrs} hr ${mins} min`;}
function setText(id,v){$(id).textContent=v;}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function addWeatherRule(items, title, detail, state, needsAttention = false, unavailable = false) {
  const card = makeElement("article", `weather-rule-card${needsAttention ? " weather-rule-card--attention" : ""}${unavailable ? " weather-rule-card--unavailable" : ""}`, "");
  card.append(
    makeElement("b", "weather-rule-title", title),
    makeElement("span", "weather-rule-state", state),
    makeElement("p", "weather-rule-detail", detail)
  );
  items.push(card);
}

function renderWeatherInterpretations(weather) {
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  const unit = weather.units.temperature;
  const coldValue = numericValue(daily.min);
  const windValues = [daily.windMax, weather.current.windSpeed, hour.windSpeed]
    .map(numericValue)
    .filter(value => value !== null);
  const windValue = windValues.length ? Math.max(...windValues) : null;
  const rainProbability = numericValue(daily.rainProbability);
  const precipitation = numericValue(daily.precipitation);
  const visibilityMeters = numericValue(hour.visibility);
  const snowIndicated = snowWeatherCodes.has(daily.code);
  const rules = [];

  if (coldValue === null) {
    addWeatherRule(rules, "Cold temperature awareness", "The selected-date minimum temperature was not provided.", "Data unavailable", false, true);
  } else if (coldValue <= 0) {
    addWeatherRule(rules, "Cold temperature awareness", `Selected-date low is ${formatWeatherValue(coldValue, unit)} (freezing or below). Forecast temperatures do not confirm ice on roads.`, "Freezing threshold reached", true);
  } else if (coldValue <= 5) {
    addWeatherRule(rules, "Cold temperature awareness", `Selected-date low is ${formatWeatherValue(coldValue, unit)}. This module flags forecast lows at or below 5 °C for cold awareness.`, "Cold threshold reached", true);
  } else {
    addWeatherRule(rules, "Cold temperature awareness", `Selected-date low is ${formatWeatherValue(coldValue, unit)}; the module's 5 °C awareness threshold was not reached. This is not an all-clear.`, "Threshold not reached");
  }

  if (windValue === null) {
    addWeatherRule(rules, "Strong wind awareness", "A daily maximum and current wind speed were not provided.", "Data unavailable", false, true);
  } else if (windValue >= 30) {
    addWeatherRule(rules, "Strong wind awareness", `Highest available wind value is ${formatWeatherValue(windValue, weather.units.windSpeed)}. The prototype flags wind at or above 30 km/h.`, "Wind threshold reached", true);
  } else {
    addWeatherRule(rules, "Strong wind awareness", `Highest available wind value is ${formatWeatherValue(windValue, weather.units.windSpeed)}; the 30 km/h awareness threshold was not reached.`, "Threshold not reached");
  }

  const rainSignal = (precipitation !== null && precipitation > 0)
    || (rainProbability !== null && rainProbability >= 40);
  if (rainSignal) {
    addWeatherRule(rules, "Rain and slippery-surface awareness", `Forecast precipitation is ${formatWeatherValue(precipitation, weather.units.precipitation)} and rain probability is ${formatWeatherValue(rainProbability, "%")}. Wet surfaces may be slippery; road surfaces are not observed.`, "Precipitation signal", true);
  } else if (precipitation === null || rainProbability === null) {
    addWeatherRule(rules, "Rain and slippery-surface awareness", `Available precipitation: ${formatWeatherValue(precipitation, weather.units.precipitation)}; rain probability: ${formatWeatherValue(rainProbability, "%")}. The missing field prevents a complete threshold check.`, "Partial data", false, true);
  } else {
    addWeatherRule(rules, "Rain and slippery-surface awareness", "The returned precipitation values did not reach the module's rain-awareness thresholds. This does not establish road conditions.", "No rain threshold reached");
  }

  if (daily.code === null) {
    addWeatherRule(rules, "Snow conditions", "The selected-date weather code was not provided.", "Data unavailable", false, true);
  } else if (snowIndicated) {
    addWeatherRule(rules, "Snow conditions", `Open-Meteo's selected-date weather code indicates ${weatherCodes[daily.code].toLowerCase()}. This does not confirm snow or ice on the route.`, "Snow indicated", true);
  } else {
    addWeatherRule(rules, "Snow conditions", "The selected-date weather code does not indicate snow. This is not a road-surface observation.", "No snow code returned");
  }

  if (visibilityMeters === null) {
    addWeatherRule(rules, "Reduced forecast visibility", "Forecast visibility for the selected departure hour was not provided.", "Data unavailable", false, true);
  } else if (visibilityMeters < 5000) {
    addWeatherRule(rules, "Reduced forecast visibility", `Forecast visibility is ${formatWeatherValue(visibilityMeters / 1000, "km", 1)}. This is a model estimate, not actual road visibility.`, "Below 5 km threshold", true);
  } else {
    addWeatherRule(rules, "Reduced forecast visibility", `Forecast visibility is ${formatWeatherValue(visibilityMeters / 1000, "km", 1)}; the module's 5 km awareness threshold was not reached. It is not a road observation.`, "Threshold not reached");
  }

  if (precipitation === null) {
    addWeatherRule(rules, "Heavy precipitation awareness", "Daily precipitation total was not provided.", "Data unavailable", false, true);
  } else if (precipitation >= 10) {
    addWeatherRule(rules, "Heavy precipitation awareness", `The selected-date precipitation total is ${formatWeatherValue(precipitation, weather.units.precipitation, 1)}. The prototype uses 10 mm/day as an awareness threshold, not an official warning level.`, "Daily threshold reached", true);
  } else {
    addWeatherRule(rules, "Heavy precipitation awareness", `The selected-date precipitation total is ${formatWeatherValue(precipitation, weather.units.precipitation, 1)}; the prototype's 10 mm/day threshold was not reached.`, "Threshold not reached");
  }

  $("weatherInterpretationList").replaceChildren(...rules);
}

function renderWeatherForecast(weather) {
  const forecasts = weather.forecasts;
  const selectedDate = weather.selectedForecast.date;
  const rangeStart = forecasts[0].date;
  const rangeEnd = forecasts[forecasts.length - 1].date;
  setText("forecastPeriodBadge", `${forecasts.length} days returned`);
  setText("forecastRangeNote", `Available dates: ${rangeStart} through ${rangeEnd}. The selected travel date is highlighted; no other date is substituted.`);

  const cards = forecasts.map(forecast => {
    const selected = forecast.date === selectedDate;
    const card = makeElement("article", `weather-forecast-card${selected ? " weather-forecast-card--selected" : ""}`, "");
    card.setAttribute("aria-label", `${formatForecastDate(forecast.date)}${selected ? ", selected travel date" : ""}`);
    const heading = document.createElement("div");
    heading.className = "weather-forecast-card-heading";
    heading.append(
      makeElement("b", "weather-forecast-date", formatForecastDate(forecast.date)),
      makeElement("span", "weather-forecast-icon", weatherIconForCode(forecast.code))
    );
    if (selected) heading.append(makeElement("span", "weather-selected-label", "Selected travel date"));
    card.append(
      heading,
      makeElement("span", "weather-forecast-condition", weatherCodes[forecast.code] || "Condition not provided")
    );

    const temperature = document.createElement("div");
    temperature.className = "weather-forecast-temperatures";
    temperature.append(
      makeElement("span", "", `Low ${formatWeatherValue(forecast.min, weather.units.temperature)}`),
      makeElement("span", "", `High ${formatWeatherValue(forecast.max, weather.units.temperature)}`)
    );
    const details = document.createElement("div");
    details.className = "weather-forecast-details";
    [
      ["Rain probability", formatWeatherValue(forecast.rainProbability, "%")],
      ["Wind max", formatWeatherValue(forecast.windMax, weather.units.windSpeed)],
      ["Precipitation", formatWeatherValue(forecast.precipitation, weather.units.precipitation, 1)]
    ].forEach(([label, value]) => {
      const row = document.createElement("div");
      row.append(makeElement("small", "", label), makeElement("b", "", value));
      details.append(row);
    });
    card.append(temperature, details);
    return card;
  });
  $("weatherForecastGrid").replaceChildren(...cards);
}

function renderWeatherIntelligence(weather, destinationName) {
  const current = weather.current;
  const daily = weather.selectedForecast;
  const units = weather.units;
  const timezone = [weather.timezone, weather.timezoneAbbreviation].filter(Boolean).join(" · ");

  setText("weatherDestination", destinationName);
  setText("weatherIcon", weatherIconForCode(current.code));
  setText("temperature", formatWeatherValue(current.temperature, units.temperature));
  setText("weatherDescription", weatherCodes[current.code] || "Condition not provided");
  setText("feelsLike", formatWeatherValue(current.feelsLike, units.temperature));
  setText("weatherDailyRange", `${formatWeatherValue(daily.min, units.temperature)} / ${formatWeatherValue(daily.max, units.temperature)}`);
  setText("humidity", formatWeatherValue(current.humidity, "%"));
  setText("wind", formatWeatherValue(current.windSpeed, units.windSpeed));
  setText("windDirection", formatWeatherDirection(current.windDirection));
  setText("currentPrecipitation", formatWeatherValue(current.precipitation, units.precipitation, 1));
  setText("rainProbability", formatWeatherValue(daily.rainProbability, "%"));
  setText("pressure", formatWeatherValue(current.pressure, units.pressure, 1));
  setText("visibility", numericValue(weather.selectedHour.visibility) === null
    ? "Not provided"
    : `${(weather.selectedHour.visibility / 1000).toFixed(1)} km`);
  setText("sunrise", daily.sunrise ? `${daily.sunrise.slice(11, 16)}${weather.timezoneAbbreviation ? ` ${weather.timezoneAbbreviation}` : ""}` : "Not provided");
  setText("sunset", daily.sunset ? `${daily.sunset.slice(11, 16)}${weather.timezoneAbbreviation ? ` ${weather.timezoneAbbreviation}` : ""}` : "Not provided");
  setText("forecastDate", daily.date);
  setText("currentWeatherTimestamp", current.time
    ? `Open-Meteo current model timestamp: ${current.time}${timezone ? ` · ${timezone}` : ""}. Forecast times use the destination's local timezone.`
    : `Open-Meteo returned no current timestamp. Forecast date: ${daily.date}${timezone ? ` · ${timezone}` : ""}.`);
  const availableDates = weather.forecasts.length
    ? `${weather.forecasts[0].date} through ${weather.forecasts[weather.forecasts.length - 1].date}`
    : "an unavailable date range";
  setText("weatherSource", `Open-Meteo response for ${destinationName}. Daily forecast covers ${availableDates}; forecast visibility is for ${weather.selectedHour.time.slice(11, 16)} destination-local time, not estimated arrival weather.`);
  renderWeatherForecast(weather);
  renderWeatherInterpretations(weather);
}

const humanChecklistItems = [
  { id: "warm-clothes", label: "Warm clothes", detail: "Pack suitable layers for every traveller." },
  { id: "extra-socks", label: "Extra socks", detail: "Include dry spare pairs, especially for children." },
  { id: "gloves-cap", label: "Gloves and cap", detail: "Bring weather-appropriate hand and head protection." },
  { id: "drinking-water", label: "Drinking water", detail: "Carry water for the journey and regular breaks." },
  { id: "first-aid-kit", label: "First-aid kit", detail: "Check that the kit is stocked and easy to reach." },
  { id: "personal-medicines", label: "Necessary personal medicines", detail: "Pack any medicines travellers already use, in their original labelled packaging." },
  { id: "mobile-phone", label: "Charged mobile phone", detail: "Charge phones before departure and keep them accessible." },
  { id: "power-bank", label: "Power bank", detail: "Bring a charged backup power source for the trip." },
  { id: "emergency-contacts", label: "Emergency contacts", detail: "Keep important contacts available offline." },
  { id: "rain-protection", label: "Rain protection", detail: "Pack a waterproof layer or umbrella if useful for the forecast." },
  { id: "food-snacks", label: "Food and snacks", detail: "Carry suitable food for the expected journey duration." }
];

const humanSafetyGuidance = [
  {
    title: "Limit cold exposure",
    detail: "Plan shorter outdoor periods in cold, windy, or wet conditions. Check how each traveller is feeling and move to a warm place if someone becomes uncomfortable."
  },
  {
    title: "Know possible hypothermia warning signs",
    detail: "Uncontrolled shivering, unusual tiredness, confusion, slurred speech, or drowsiness can be serious warning signs. This information is not a diagnosis; seek urgent medical help for serious symptoms."
  },
  {
    title: "Know possible frostbite warning signs",
    detail: "Numbness, pale or waxy-looking skin, or unusually firm skin on exposed areas can be warning signs. Move to a warm shelter and seek urgent medical help for serious symptoms; do not rub affected skin."
  },
  {
    title: "Stay dry",
    detail: "Use weather-appropriate outer layers and change damp clothes when possible. Keep spare dry socks and a dry layer protected in a bag."
  },
  {
    title: "Drink water regularly",
    detail: "Bring water and offer regular drink breaks. Cold conditions can make thirst less noticeable."
  },
  {
    title: "Take warming and rest breaks",
    detail: "Schedule breaks indoors or in another suitable warm place, especially for children and senior citizens."
  },
  {
    title: "Plan safe shelter",
    detail: "Know where you can stop indoors along the journey. If weather or anyone's condition becomes concerning, pause in a safe place and follow local guidance."
  },
  {
    title: "Prepare to contact help",
    detail: "Charge phones, carry emergency contacts, and identify the local emergency number before travel. Seek urgent help for severe or worsening symptoms."
  }
];

const rainWeatherCodes = new Set([51,53,55,56,57,61,63,65,66,67,80,81,82]);

function getJourneyVisibility(weather) {
  const visibilityMeters = numericValue(weather.selectedHour.visibility);
  if (visibilityMeters === null) {
    return {
      value: null,
      category: "unavailable",
      label: "Unavailable",
      threshold: "No visibility category can be assigned without a selected-hour value.",
      explanation: "Open-Meteo did not provide visibility for the selected destination and departure hour."
    };
  }
  if (visibilityMeters >= 10000) {
    return {
      value: visibilityMeters,
      category: "good",
      label: "Good visibility forecast",
      threshold: "Good: 10 km or more.",
      explanation: "The selected-hour model estimate is at or above the prototype's 10 km Good threshold. This does not confirm actual road visibility."
    };
  }
  if (visibilityMeters >= 5000) {
    return {
      value: visibilityMeters,
      category: "reduced",
      label: "Reduced visibility forecast",
      threshold: "Reduced: 5 km or more and less than 10 km.",
      explanation: "The selected-hour model estimate is in the prototype's 5 km to under 10 km Reduced band. Allow for uncertainty and check local guidance."
    };
  }
  return {
    value: visibilityMeters,
    category: "poor",
    label: "Poor forecast visibility",
    threshold: "Poor: less than 5 km.",
    explanation: "The selected-hour model estimate is below the prototype's 5 km Poor threshold. This is not a detection of real-time fog or observed road visibility."
  };
}

function buildJourneyWeatherConcerns(weather, visibility) {
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  const low = numericValue(daily.min);
  const feelsLike = numericValue(hour.feelsLike);
  const temperatures = [low, feelsLike].filter(value => value !== null);
  const coldest = temperatures.length ? Math.min(...temperatures) : null;
  const windValues = [daily.windMax, hour.windSpeed].map(numericValue).filter(value => value !== null);
  const strongestWind = windValues.length ? Math.max(...windValues) : null;
  const rainProbability = numericValue(daily.rainProbability);
  const precipitation = numericValue(daily.precipitation);
  const condition = weatherCodes[daily.code] || "Condition not provided";
  const concerns = [];
  const add = (title, state, evidence, detail, attention = false) => {
    concerns.push({ title, state, evidence, detail, attention });
  };
  const temperatureEvidence = [
    low === null ? null : `selected-date low ${formatWeatherValue(low, weather.units.temperature)}`,
    feelsLike === null ? null : `departure feels-like ${formatWeatherValue(feelsLike, weather.units.temperature)}`
  ].filter(Boolean).join("; ");

  if (coldest !== null && coldest <= 5) {
    add(
      "Cold-temperature awareness",
      coldest <= 0 ? "Freezing threshold reached" : "Cold threshold reached",
      `${temperatureEvidence}; prototype trigger is 5 °C or lower (freezing at 0 °C or lower).`,
      "Review suitable clothing and the vehicle manufacturer's cold-weather guidance. Forecast temperature does not confirm ice on roads.",
      true
    );
  }

  const rainSignal = (rainProbability !== null && rainProbability >= 40)
    || (precipitation !== null && precipitation > 0)
    || rainWeatherCodes.has(daily.code);
  if (rainSignal) {
    const evidence = [
      rainProbability === null ? null : `rain probability ${formatWeatherValue(rainProbability, "%")}`,
      precipitation === null ? null : `daily precipitation ${formatWeatherValue(precipitation, weather.units.precipitation, 1)}`,
      rainWeatherCodes.has(daily.code) ? `forecast condition ${condition}` : null
    ].filter(Boolean).join("; ");
    add("Rain / precipitation signal", "Preparation advised", evidence || "Rain-related forecast code returned.", "Check wipers and allow for changing conditions. This forecast does not confirm wet or slippery road surfaces.", true);
  }

  if (precipitation !== null && precipitation >= 10) {
    add(
      "Higher daily precipitation",
      "10 mm/day prototype threshold reached",
      `Selected-date precipitation: ${formatWeatherValue(precipitation, weather.units.precipitation, 1)}.`,
      "Consider whether travel can be delayed in severe conditions and check official local advisories. This is not an official alert.",
      true
    );
  }

  if (snowWeatherCodes.has(daily.code)) {
    add(
      "Snow indicated in destination forecast",
      "Snow weather code returned",
      `Open-Meteo code ${daily.code}: ${condition}.`,
      "Check official route and road guidance. The destination forecast does not confirm snow or ice along the route.",
      true
    );
  }

  if (daily.code === 45 || daily.code === 48) {
    add(
      "Fog-related destination forecast code",
      "Fog condition indicated in forecast",
      `Open-Meteo code ${daily.code}: ${condition}.`,
      "This code describes the destination forecast only; it does not detect fog on the road or provide an observation.",
      true
    );
  }

  if (strongestWind !== null && strongestWind >= 30) {
    add(
      "Strong wind awareness",
      "30 km/h prototype threshold reached",
      `Highest selected-trip value: ${formatWeatherValue(strongestWind, weather.units.windSpeed)}.`,
      "Secure carried items and take care at exposed stops. This threshold is not an official warning.",
      true
    );
  }

  if (visibility.category === "reduced" || visibility.category === "poor") {
    add(
      "Reduced forecast visibility",
      visibility.label,
      `Selected-hour forecast visibility: ${formatWeatherValue(visibility.value, weather.units.visibility)} (${(visibility.value / 1000).toFixed(1)} km); ${visibility.threshold}`,
      "Use the visibility-driving guidance below and check local advisories. Forecast visibility is not actual observed road visibility.",
      true
    );
  }
  return concerns;
}

function getJourneyDataWarnings(weather) {
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  const warnings = [];
  [
    [daily.min, "Selected-date minimum temperature"],
    [daily.max, "Selected-date maximum temperature"],
    [hour.feelsLike, "Departure feels-like temperature"],
    [daily.rainProbability, "Selected-date rain probability"],
    [daily.precipitation, "Selected-date precipitation total"],
    [daily.code, "Selected-date weather code"],
    [daily.windMax, "Selected-date maximum wind speed"],
    [hour.windSpeed, "Departure-hour wind speed"],
    [hour.visibility, "Departure-hour forecast visibility"]
  ].forEach(([value, label]) => {
    if (numericValue(value) === null) warnings.push(`${label} was not provided.`);
  });
  return warnings;
}

function buildJourneyDrivingTips(visibility, concerns) {
  const visibilityNeedsAttention = visibility.category === "reduced" || visibility.category === "poor";
  const snowOrRain = concerns.some(item => ["Snow indicated in destination forecast", "Rain / precipitation signal"].includes(item.title));
  return [
    {
      title: "Reduce speed when visibility is poor",
      detail: visibilityNeedsAttention
        ? `The selected-hour visibility category is ${visibility.label.toLowerCase()}. Slow down to a speed suitable for the actual conditions; this model forecast does not tell you what you will see on the road.`
        : "If visibility becomes poor on the road, reduce speed to suit the conditions; a Good forecast is not a guarantee of clear roads.",
      priority: visibility.category === "poor"
    },
    {
      title: "Increase following distance",
      detail: "Leave more space when visibility or grip is reduced and allow extra time to respond."
    },
    {
      title: "Use headlights appropriately",
      detail: "Use low-beam headlights as appropriate under local rules; avoid high beams in fog because reflected light can further reduce visibility."
    },
    {
      title: "Avoid sudden braking",
      detail: "Make speed changes and braking smooth where conditions allow; do not make abrupt manoeuvres."
    },
    {
      title: "Stop safely if visibility becomes unsafe",
      detail: "If you cannot continue safely, pull over only at a safe, legal location away from moving traffic and use hazard lights as appropriate."
    },
    {
      title: "Avoid unnecessary travel in severe conditions",
      detail: snowOrRain
        ? "Snow or precipitation is present in the selected forecast. Consider postponing nonessential travel if conditions become severe and follow official local advice."
        : "Consider postponing nonessential travel if conditions become severe; check current official weather and road guidance."
    },
    {
      title: "Follow official road and weather advisories",
      detail: "Check current local and official updates before and during travel; this prototype does not report closures, live traffic, or actual road visibility."
    }
  ];
}

function buildJourneyIntelligencePlan(trip, route, weather) {
  const visibility = getJourneyVisibility(weather);
  const weatherConcerns = buildJourneyWeatherConcerns(weather, visibility);
  const dataWarnings = getJourneyDataWarnings(weather);
  const conditionCode = numericValue(weather.selectedForecast.code);
  const direction = trip.direction === "round-trip" ? "Round trip" : "One way";
  const weatherSummary = [
    { label: "Minimum temperature", value: formatWeatherValue(weather.selectedForecast.min, weather.units.temperature) },
    { label: "Maximum temperature", value: formatWeatherValue(weather.selectedForecast.max, weather.units.temperature) },
    { label: "Departure feels-like", value: formatWeatherValue(weather.selectedHour.feelsLike, weather.units.temperature) },
    { label: "Rain probability", value: formatWeatherValue(weather.selectedForecast.rainProbability, "%") },
    { label: "Precipitation total", value: formatWeatherValue(weather.selectedForecast.precipitation, weather.units.precipitation, 1) },
    { label: "Weather condition / code", value: `${weatherCodes[conditionCode] || "Not provided"}${conditionCode === null ? "" : ` · WMO ${conditionCode}`}` },
    { label: "Wind (daily max / departure)", value: `${formatWeatherValue(weather.selectedForecast.windMax, weather.units.windSpeed)} / ${formatWeatherValue(weather.selectedHour.windSpeed, weather.units.windSpeed)}` },
    { label: "Forecast visibility", value: visibility.value === null ? "Not provided" : `${formatWeatherValue(visibility.value, weather.units.visibility)} (${(visibility.value / 1000).toFixed(1)} km)` }
  ];
  const readinessStatus = weatherConcerns.length
    ? "Forecast concerns identified"
    : dataWarnings.length
      ? "Some forecast data is unavailable"
      : "No configured forecast concerns triggered";
  const readinessSummary = `${direction} OSRM estimate: ${route.km.toLocaleString()} km and ${fmtDuration(route.hours)} from ${trip.startingLocation} to ${trip.destination}, departing ${trip.travelDate} at ${trip.departureTime}. ${weatherConcerns.length} configured weather concern${weatherConcerns.length === 1 ? "" : "s"} triggered; ${dataWarnings.length} forecast field${dataWarnings.length === 1 ? "" : "s"} unavailable. This is a rule-based planning summary, not a validated risk score or an all-clear.`;
  const readinessFacts = [
    { label: "Route", value: `${trip.startingLocation} → ${trip.destination}` },
    { label: "Date / departure", value: `${trip.travelDate} · ${trip.departureTime}` },
    { label: "Journey type", value: direction },
    { label: "OSRM estimate", value: `${route.km.toLocaleString()} km · ${fmtDuration(route.hours)}` },
    { label: "Visibility category", value: visibility.label },
    { label: "Forecast concerns", value: String(weatherConcerns.length) }
  ];
  return {
    route: {
      start: trip.startingLocation,
      destination: trip.destination,
      distanceKm: route.km,
      durationHours: route.hours,
      direction,
      date: trip.travelDate,
      departureTime: trip.departureTime,
      outbound: route.outbound,
      returning: route.returning
    },
    destination: weather.destination || trip.destination,
    visibility,
    weatherSummary,
    weatherConcerns,
    dataWarnings,
    readinessStatus,
    readinessSummary,
    readinessFacts,
    drivingTips: buildJourneyDrivingTips(visibility, weatherConcerns),
    railwayStatus: "Unavailable: no supported railway status API is connected; train delays and disruptions are not reported."
  };
}

function renderJourneyIntelligence(plan) {
  const { route, visibility } = plan;
  setText("journeyRouteDate", route.date);
  setText("journeyDepartureTime", route.departureTime);
  setText("journeyDirection", route.direction);
  const routeLegs = $("journeyRouteLegs");
  if (route.returning) {
    setText("journeyRouteLegs", `OSRM legs: outbound ${route.outbound.km.toLocaleString()} km / ${fmtDuration(route.outbound.hours)}; return ${route.returning.km.toLocaleString()} km / ${fmtDuration(route.returning.hours)}.`);
    routeLegs.hidden = false;
  } else {
    routeLegs.textContent = "";
    routeLegs.hidden = true;
  }

  const visibilityValue = visibility.value === null
    ? "Not provided"
    : `${formatWeatherValue(visibility.value, currentReport.weather.units.visibility)} (${(visibility.value / 1000).toFixed(1)} km)`;
  setText("journeyVisibilityValue", visibilityValue);
  setText("journeyVisibilityCategory", visibility.label);
  setText("journeyVisibilityExplanation", `${visibility.explanation} ${visibility.threshold}`);
  const visibilityCard = $("journeyVisibilityCard");
  visibilityCard.classList.remove("journey-visibility-card--good", "journey-visibility-card--reduced", "journey-visibility-card--poor", "journey-visibility-card--unavailable");
  visibilityCard.classList.add(`journey-visibility-card--${visibility.category}`);

  const weatherCards = plan.weatherSummary.map(item => {
    const card = makeElement("article", "journey-weather-metric", "");
    card.append(makeElement("small", "", item.label), makeElement("b", "", item.value));
    return card;
  });
  $("journeyWeatherSummary").replaceChildren(...weatherCards);
  setText("journeyReadinessStatus", plan.readinessStatus);
  setText("journeyReadinessSummary", plan.readinessSummary);
  const factCards = plan.readinessFacts.map(item => {
    const card = makeElement("div", "journey-readiness-fact", "");
    card.append(makeElement("small", "", item.label), makeElement("b", "", item.value));
    return card;
  });
  $("journeyReadinessFacts").replaceChildren(...factCards);

  const concernCards = plan.weatherConcerns.map(item => {
    const card = makeElement("article", `journey-concern-card${item.attention ? " journey-concern-card--attention" : ""}`, "");
    card.append(
      makeElement("b", "journey-concern-title", item.title),
      makeElement("span", "journey-concern-state", item.state),
      makeElement("p", "journey-concern-evidence", item.evidence),
      makeElement("p", "journey-concern-detail", item.detail)
    );
    return card;
  });
  if (!concernCards.length) {
    concernCards.push(makeElement("p", "journey-empty-note", "No configured weather concern thresholds were triggered by the returned values. This is not an all-clear; use the forecast and official local information."));
  }
  $("journeyWeatherConcerns").replaceChildren(...concernCards);

  const warnings = plan.dataWarnings.map(warning => makeElement("li", "", warning));
  $("journeyMissingData").replaceChildren(...warnings);
  $("journeyMissingDataSection").hidden = warnings.length === 0;

  const drivingCards = plan.drivingTips.map(item => {
    const card = makeElement("article", `journey-driving-tip${item.priority ? " journey-driving-tip--priority" : ""}`, "");
    card.append(makeElement("b", "", item.title), makeElement("p", "", item.detail));
    return card;
  });
  $("journeyDrivingTips").replaceChildren(...drivingCards);
}

function renderRiskAnalysis(assessment) {
  const { overall, categories } = assessment;
  $("riskAnalysisEmpty").hidden = true;
  $("riskAnalysisContent").hidden = false;
  setText("riskOverallTitle", overall.statusLabel);
  setText("riskOverallSummary", overall.summary);
  setText(
    "riskOverallMethod",
    overall.level === "low"
      ? "No configured category threshold was triggered. This does not certify the route or conditions as safe."
      : "Overall status is the highest triggered category across weather, visibility, human preparation, vehicle preparation, and journey; no numeric composite score is calculated."
  );
  const overallBadge = $("riskOverallBadge");
  overallBadge.className = `risk-status-badge risk-level--${overall.level}`;
  overallBadge.textContent = overall.statusLabel;

  const missingItems = overall.missingData.map(item => makeElement("li", "", item));
  $("riskOverallMissing").replaceChildren(...missingItems);
  $("riskOverallMissingSection").hidden = missingItems.length === 0;

  const categoryCards = categories.map(category => {
    const card = makeElement("article", "risk-category-card", "");
    const heading = makeElement("div", "risk-category-heading", "");
    heading.append(
      makeElement("h3", "", category.title),
      makeElement("span", `risk-status-badge risk-level--${category.level}`, category.statusLabel)
    );
    card.append(heading, makeElement("p", "risk-category-summary", category.summary));

    const observed = document.createElement("dl");
    observed.className = "risk-observed-list";
    category.observed.forEach(item => {
      observed.append(makeElement("dt", "", item.label), makeElement("dd", "", item.value));
    });
    card.append(observed);

    const triggers = document.createElement("div");
    triggers.className = "risk-trigger-list";
    if (category.triggers.length) {
      category.triggers.forEach(trigger => {
        const triggerCard = makeElement("article", `risk-trigger-card risk-level-border--${trigger.level}`, "");
        triggerCard.append(
          makeElement("h4", "", trigger.title),
          makeElement("p", "risk-trigger-evidence", `Actual evidence: ${trigger.evidence}`),
          makeElement("p", "risk-trigger-rule", `Rule: ${trigger.rule}`),
          makeElement("p", "risk-trigger-recommendation", `Preparation: ${trigger.recommendation}`)
        );
        triggers.append(triggerCard);
      });
    } else {
      triggers.append(makeElement("p", "risk-no-trigger", category.level === "unavailable"
        ? "No status can be determined from the unavailable inputs."
        : "No configured trigger from the available values. This is not an all-clear."));
    }
    card.append(makeElement("h4", "risk-subheading", "Triggered conditions"), triggers);

    if (category.missing.length) {
      const missing = document.createElement("ul");
      missing.className = "risk-category-missing";
      category.missing.forEach(item => missing.append(makeElement("li", "", item)));
      card.append(makeElement("h4", "risk-subheading", "Unavailable inputs"), missing);
    }
    return card;
  });
  $("riskCategoryGrid").replaceChildren(...categoryCards);
  $("riskRulesList").replaceChildren(...assessment.rules.map(rule => makeElement("li", "", rule)));
}

function refreshRiskAnalysis() {
  if (!currentReport) {
    $("riskAnalysisEmpty").hidden = false;
    $("riskAnalysisContent").hidden = true;
    return;
  }
  currentReport.riskAnalysis = window.FrostGuardRiskAnalysis.analyzeTripRisk(currentReport, weatherCodes);
  renderRiskAnalysis(currentReport.riskAnalysis);
}

function getHumanWeatherAdvice(weather) {
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  const low = numericValue(daily.min);
  const feelsLike = numericValue(hour.feelsLike);
  const temperatureValues = [low, feelsLike].filter(value => value !== null);
  const coldest = temperatureValues.length ? Math.min(...temperatureValues) : null;
  const windValues = [daily.windMax, hour.windSpeed]
    .map(numericValue)
    .filter(value => value !== null);
  const strongestWind = windValues.length ? Math.max(...windValues) : null;
  const precipitation = numericValue(daily.precipitation);
  const precipitationProbability = numericValue(daily.rainProbability);
  const visibility = numericValue(hour.visibility);
  const condition = weatherCodes[daily.code] || "Condition not provided";
  const advice = [];
  const add = (title, state, evidence, detail, attention = false, unavailable = false) => {
    advice.push({ title, state, evidence, detail, attention, unavailable });
  };
  const temperatureEvidence = [
    low === null ? null : `selected-date low ${formatWeatherValue(low, weather.units.temperature)}`,
    feelsLike === null ? null : `departure feels-like ${formatWeatherValue(feelsLike, weather.units.temperature)}`
  ].filter(Boolean).join("; ");

  if (coldest === null) {
    add("Low temperatures", "Data unavailable", "Selected-date low and departure feels-like were not provided.", "Check an updated forecast before choosing clothing.", false, true);
  } else if (coldest <= 5) {
    add("Low temperatures", coldest <= 0 ? "Freezing threshold reached" : "Cold threshold reached", `${temperatureEvidence}.`, "Use warm layers and limit prolonged exposure; forecast values do not confirm ice on the route.", true);
  } else {
    add("Low temperatures", "No 5 °C threshold reached", `${temperatureEvidence}.`, "The temperature rule did not trigger. This is not an all-clear; use the forecast and local conditions.", false);
  }

  if (strongestWind === null) {
    add("Strong winds", "Data unavailable", "Daily maximum and selected-hour wind were not provided.", "Recheck the forecast before departure.", false, true);
  } else if (strongestWind >= 30) {
    add("Strong winds", "Wind threshold reached", `Highest returned value: ${formatWeatherValue(strongestWind, weather.units.windSpeed)}; prototype threshold: 30 km/h.`, "Choose a wind-resistant outer layer and take care during exposed outdoor stops.", true);
  } else {
    add("Strong winds", "No 30 km/h threshold reached", `Highest returned value: ${formatWeatherValue(strongestWind, weather.units.windSpeed)}.`, "No strong-wind threshold was triggered by these values; conditions can still change.", false);
  }

  const rainTriggered = (precipitation !== null && precipitation > 0)
    || (precipitationProbability !== null && precipitationProbability >= 40)
    || rainWeatherCodes.has(daily.code);
  const rainEvidence = [
    precipitationProbability === null ? null : `selected-date precipitation probability ${formatWeatherValue(precipitationProbability, "%")}`,
    precipitation === null ? null : `daily precipitation ${formatWeatherValue(precipitation, weather.units.precipitation, 1)}`,
    condition !== "Condition not provided" ? `condition ${condition}` : null
  ].filter(Boolean).join("; ");
  if (rainTriggered) {
    add("Rain and wet-weather preparation", "Precipitation signal", rainEvidence || "Rain-related weather code returned.", "Carry rain protection and a dry change of socks. The forecast does not confirm wet or slippery road surfaces.", true);
  } else if (precipitation === null && precipitationProbability === null) {
    add("Rain and wet-weather preparation", "Data unavailable", "Selected-date precipitation and probability were not provided.", "Consider a packable rain layer and recheck the forecast.", false, true);
  } else {
    add("Rain and wet-weather preparation", "No rain threshold reached", rainEvidence || "No rain-related value was returned.", "No rain rule was triggered. This does not establish road conditions.", false);
  }

  if (daily.code === null) {
    add("Snow conditions", "Data unavailable", "Selected-date weather code was not provided.", "Check an updated forecast and local travel guidance.", false, true);
  } else if (snowWeatherCodes.has(daily.code)) {
    add("Snow conditions", "Snow indicated by forecast code", `Open-Meteo code ${daily.code}: ${condition}.`, "Pack warm, water-resistant layers and check local guidance; the code does not confirm snow on the road.", true);
  } else {
    add("Snow conditions", "No snow code returned", `Selected-date code ${daily.code}: ${condition}.`, "No snow code was indicated for this date. Forecasts do not describe every road-surface condition.", false);
  }

  if (visibility === null) {
    add("Reduced forecast visibility", "Data unavailable", "Visibility for the selected destination and departure hour was not provided.", "Check official local updates before travelling; this module cannot observe road visibility.", false, true);
  } else if (visibility < 5000) {
    add("Reduced forecast visibility", "Below 5 km threshold", `Selected-hour forecast visibility: ${formatWeatherValue(visibility / 1000, "km", 1)}.`, "Allow for forecast uncertainty and check local guidance. This is not actual observed road visibility.", true);
  } else {
    add("Reduced forecast visibility", "No 5 km threshold reached", `Selected-hour forecast visibility: ${formatWeatherValue(visibility / 1000, "km", 1)}.`, "This model estimate does not confirm actual road visibility.", false);
  }
  return advice;
}

function buildClothingRecommendations(audience, weather) {
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  const low = numericValue(daily.min);
  const feelsLike = numericValue(hour.feelsLike);
  const temperatures = [low, feelsLike].filter(value => value !== null);
  const coldest = temperatures.length ? Math.min(...temperatures) : null;
  const windValues = [daily.windMax, hour.windSpeed].map(numericValue).filter(value => value !== null);
  const strongestWind = windValues.length ? Math.max(...windValues) : null;
  const snow = snowWeatherCodes.has(daily.code);
  const precipitation = numericValue(daily.precipitation);
  const rainProbability = numericValue(daily.rainProbability);
  const wetWeather = snow || rainWeatherCodes.has(daily.code)
    || (precipitation !== null && precipitation > 0)
    || (rainProbability !== null && rainProbability >= 40);
  const tempText = low === null ? "Selected-date low not provided" : `selected-date low ${formatWeatherValue(low, weather.units.temperature)}`;
  const feelsText = feelsLike === null ? "departure feels-like not provided" : `departure feels-like ${formatWeatherValue(feelsLike, weather.units.temperature)}`;
  const coldEvidence = `${tempText}; ${feelsText}.`;
  const outerwear = coldest === null
    ? "Pack a flexible insulating layer and recheck the forecast before leaving."
    : coldest <= 5
      ? "Wear a warm insulating sweater under an insulated winter jacket."
      : coldest <= 15
        ? "Pack a mid-weight sweater and a suitable jacket for cooler periods."
        : "A light layer should be available for cooler evenings or changing conditions.";
  const outerwearReason = coldest === null
    ? "Temperature data is unavailable, so the plan avoids assuming how cold it will be."
    : `Based on ${coldEvidence} Layering lets the traveller adjust without relying on one heavy item.`;
  const needsWarmHands = coldest !== null && coldest <= 10 || strongestWind !== null && strongestWind >= 30;
  const shoeRecommendation = wetWeather
    ? "Choose comfortable, closed shoes with a water-resistant upper and a secure tread."
    : coldest !== null && coldest <= 5
      ? "Choose comfortable closed shoes with warm socks and a secure tread."
      : "Choose comfortable, well-fitting closed shoes for the journey.";
  const shoeReason = wetWeather
    ? "The selected-date precipitation or snow signal makes keeping feet dry a practical preparation; this is not a report of road-surface conditions."
    : "A comfortable, secure fit supports walking and rest stops without assuming snow or ice.";
  const rainAdvice = wetWeather
    ? "Carry a rain shell or umbrella and keep a dry layer in a bag."
    : precipitation === null && rainProbability === null
      ? "Rain fields are unavailable; consider a compact waterproof layer and recheck the forecast."
      : "No rain signal reached the selected-date rules; a compact shell remains optional for changing weather.";
  const rainReason = wetWeather
    ? `Selected-date evidence: ${daily.rainProbability === null ? "precipitation probability not provided" : `${formatWeatherValue(daily.rainProbability, "%")} probability`}, ${precipitation === null ? "precipitation total not provided" : `${formatWeatherValue(precipitation, weather.units.precipitation, 1)} precipitation`}, ${weatherCodes[daily.code] || "condition not provided"}.`
    : precipitation === null && rainProbability === null
      ? "The provider did not return precipitation fields for this selected date."
      : "The returned selected-date values did not trigger the precipitation rule.";
  const socksReason = coldest !== null && coldest <= 10
    ? `Dry socks help keep feet comfortable; the selected-trip temperatures (${tempText}; ${feelsText}) support packing a dry spare pair.`
    : wetWeather
      ? `Dry socks help keep feet comfortable; ${rainReason}`
      : coldest === null
        ? "Dry socks help keep feet comfortable; forecast temperature and precipitation values were unavailable, so spare pairs are a general preparation."
        : `Dry socks help keep feet comfortable; the selected-trip temperatures (${tempText}; ${feelsText}) do not trigger the cold/wet rule, so a spare is a general comfort precaution.`;
  const child = audience === "Children";
  const senior = audience === "Senior citizens";
  const recommendations = [
    {
      label: "Base layer",
      recommendation: child ? "Use a comfortable, breathable base layer that fits beneath other clothes." : senior ? "Choose a comfortable, breathable base layer that is easy to adjust." : "Wear a breathable base layer beneath warmer clothing.",
      reason: "A comfortable inner layer helps manage moisture and makes adding or removing layers easier."
    },
    {
      label: "Sweater and insulating layer",
      recommendation: outerwear,
      reason: outerwearReason
    },
    {
      label: "Winter jacket",
      recommendation: coldest !== null && coldest <= 10
        ? "Use an insulated outer jacket; add a wind-resistant shell if exposed outdoors."
        : "Pack a suitable light jacket or outer layer; adjust it to the forecast and time spent outdoors.",
      reason: `This is based on ${coldEvidence}${strongestWind !== null && strongestWind >= 30 ? ` The daily/selected-hour wind reaches ${formatWeatherValue(strongestWind, weather.units.windSpeed)}.` : ""}`
    },
    {
      label: "Gloves",
      recommendation: needsWarmHands ? "Pack warm gloves and keep them dry." : "Pack light gloves as an optional layer for cooler periods.",
      reason: needsWarmHands
        ? `The selected-trip cold/wind values support hand coverage (${coldEvidence}${strongestWind !== null ? ` Wind up to ${formatWeatherValue(strongestWind, weather.units.windSpeed)}.` : ""})`
        : "Hand warmth can be adjusted to comfort if conditions change."
    },
    {
      label: "Woollen socks",
      recommendation: (coldest !== null && coldest <= 10) || wetWeather
        ? "Pack woollen socks plus at least one dry spare pair."
        : "Pack a warm pair and a dry spare pair for comfort.",
      reason: socksReason
    },
    {
      label: "Winter shoes",
      recommendation: shoeRecommendation,
      reason: shoeReason
    },
    {
      label: "Cap and scarf",
      recommendation: coldest !== null && coldest <= 10
        ? "Carry a warm cap and scarf to cover the head and neck outdoors."
        : "Pack a light cap or scarf if the traveller prefers extra warmth.",
      reason: `Selected-trip temperature evidence: ${coldEvidence}`
    },
    {
      label: "Rain protection",
      recommendation: rainAdvice,
      reason: rainReason
    }
  ];

  if (child) {
    recommendations.push(
      { label: "Extra warm clothes", recommendation: "Pack one extra warm outfit sized for each child.", reason: "A dry spare makes it easier to replace damp or soiled clothing during a family journey." },
      { label: "Extra socks", recommendation: "Carry extra pairs where they can be reached quickly.", reason: "Children's socks can become damp during stops; dry spares support comfort." },
      { label: "Adult supervision", recommendation: "Keep children with a responsible adult during outdoor stops.", reason: "Close supervision helps adults notice discomfort and respond promptly." },
      { label: "Limit prolonged cold exposure", recommendation: "Plan shorter outdoor stops and regular warm-up breaks.", reason: "Children may not communicate discomfort early; frequent check-ins help adults adjust plans." }
    );
  } else if (senior) {
    recommendations.push(
      { label: "Comfortable footwear", recommendation: "Choose supportive, well-fitting shoes that are easy to put on and remove.", reason: "Comfortable footwear can make walking and rest stops easier." },
      { label: "Frequent rest breaks", recommendation: "Plan regular indoor rest and warming breaks.", reason: "Breaks provide an opportunity to warm up, hydrate, and check comfort." },
      { label: "Extra care in cold conditions", recommendation: "Keep warm layers accessible and avoid staying outdoors if feeling unwell.", reason: coldest === null ? "Temperature data was not provided; keep layers accessible and check the forecast. This does not assess an individual's medical needs." : `Selected-trip evidence: ${coldEvidence} This guidance does not assess an individual's medical needs.` }
    );
  } else {
    recommendations.push(
      { label: "Hydration", recommendation: "Keep drinking water available and take regular drink breaks.", reason: "Cold weather can make thirst less noticeable." },
      { label: "Emergency supplies", recommendation: "Keep a charged phone, power bank, emergency contacts, and first-aid kit accessible.", reason: "Accessible supplies help the group respond to delays or unexpected needs." }
    );
  }
  return recommendations;
}

function buildHumanProtectionPlan(trip, weather) {
  const travellers = trip.travellers;
  const categories = [
    { key: "adults", label: "Adults", singular: "adult", count: travellers.adults },
    { key: "children", label: "Children", singular: "child", count: travellers.children },
    { key: "seniorCitizens", label: "Senior citizens", singular: "senior citizen", count: travellers.seniorCitizens }
  ];
  const groups = categories
    .filter(category => category.count > 0)
    .map(category => ({
      ...category,
      recommendations: buildClothingRecommendations(category.label, weather)
    }));
  return {
    route: `${trip.startingLocation} → ${trip.destination}`,
    date: trip.travelDate,
    destination: weather.destination || trip.destination,
    travellers: { ...travellers },
    groups,
    guidance: humanSafetyGuidance,
    weatherAdvice: getHumanWeatherAdvice(weather),
    checklist: []
  };
}

function renderHumanProtection(plan) {
  $("humanProtectionEmpty").hidden = true;
  $("humanProtectionContent").hidden = false;
  setText("humanTripRoute", plan.route);
  setText("humanTripDate", plan.date);
  setText("humanTotalCount", countPhrase(plan.travellers.total, "traveller", "travellers"));
  setText("humanAdultCount", countPhrase(plan.travellers.adults, "adult"));
  setText("humanChildrenCount", countPhrase(plan.travellers.children, "child", "children"));
  setText("humanSeniorCount", countPhrase(plan.travellers.seniorCitizens, "senior citizen", "senior citizens"));
  setText("humanAssistance", plan.travellers.specialAssistance || "No special assistance requirements were entered.");
  setText("humanWeatherLocation", plan.destination);

  const weather = currentReport.weather;
  const low = numericValue(weather.selectedForecast.min);
  const high = numericValue(weather.selectedForecast.max);
  const feelsLike = numericValue(weather.selectedHour.feelsLike);
  const temperatureValues = [low, feelsLike].filter(value => value !== null);
  const coldest = temperatureValues.length ? Math.min(...temperatureValues) : null;
  setText("humanDailyRange", `${formatWeatherValue(low, weather.units.temperature)} / ${formatWeatherValue(high, weather.units.temperature)}`);
  setText("humanDepartureFeelsLike", formatWeatherValue(feelsLike, weather.units.temperature));
  setText("humanThermalSummary", coldest === null
    ? `Selected trip: ${plan.date}. Temperature fields were not provided, so recommendations use adaptable layers rather than assuming a temperature.`
    : `Selected trip: ${plan.date}. Clothing is tailored using the lower of the returned daily low (${formatWeatherValue(low, weather.units.temperature)}) and departure feels-like (${formatWeatherValue(feelsLike, weather.units.temperature)}) when available.`);

  const groupCards = plan.groups.map(group => {
    const card = makeElement("article", "human-traveller-card", "");
    card.dataset.group = group.key;
    const heading = document.createElement("div");
    heading.className = "human-traveller-card-heading";
    heading.append(
      makeElement("span", "human-traveller-icon", group.key === "children" ? "♧" : "♙"),
      makeElement("div", "human-traveller-card-title", ""),
      makeElement("span", "human-category-count", countPhrase(group.count, group.singular))
    );
    const title = heading.querySelector(".human-traveller-card-title");
    title.append(makeElement("b", "", group.label), makeElement("small", "", "Personalized for this traveller group"));
    const list = document.createElement("ul");
    list.className = "human-recommendation-list";
    group.recommendations.forEach(recommendation => {
      const item = document.createElement("li");
      item.append(
        makeElement("b", "", recommendation.label),
        makeElement("span", "", recommendation.recommendation),
        makeElement("small", "", `Why: ${recommendation.reason}`)
      );
      list.append(item);
    });
    card.append(heading, list);
    return card;
  });
  $("humanTravellerCards").replaceChildren(...groupCards);

  const guidanceCards = plan.guidance.map(item => {
    const card = makeElement("article", "human-guidance-card", "");
    card.append(makeElement("b", "", item.title), makeElement("p", "", item.detail));
    return card;
  });
  $("humanSafetyGuidance").replaceChildren(...guidanceCards);

  const adviceCards = plan.weatherAdvice.map(item => {
    const card = makeElement("article", `human-weather-rule-card${item.attention ? " human-weather-rule-card--attention" : ""}${item.unavailable ? " human-weather-rule-card--unavailable" : ""}`, "");
    card.append(
      makeElement("b", "human-weather-rule-title", item.title),
      makeElement("span", "human-weather-rule-state", item.state),
      makeElement("p", "human-weather-rule-evidence", item.evidence),
      makeElement("p", "human-weather-rule-detail", item.detail)
    );
    return card;
  });
  $("humanWeatherAdvice").replaceChildren(...adviceCards);

  humanChecklistState.clear();
  const checklistLabels = humanChecklistItems.map(item => {
    const label = document.createElement("label");
    label.className = "human-checklist-item";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `humanChecklist-${item.id}`;
    checkbox.dataset.humanChecklistItem = item.id;
    const copy = document.createElement("span");
    copy.className = "human-checklist-copy";
    copy.append(makeElement("b", "", item.label), makeElement("small", "", item.detail));
    label.append(checkbox, copy);
    return label;
  });
  $("humanChecklist").replaceChildren(...checklistLabels);
  updateHumanChecklistProgress();
}

function getHumanChecklistSnapshot() {
  return humanChecklistItems.map(item => ({
    label: item.label,
    completed: humanChecklistState.has(item.id)
  }));
}

function updateHumanChecklistProgress() {
  const completed = humanChecklistState.size;
  const percent = Math.round(completed / humanChecklistItems.length * 100);
  setText("humanChecklistProgressText", `${completed} of ${humanChecklistItems.length} complete`);
  setText("humanChecklistPercent", `${percent}%`);
  $("humanChecklistProgress").setAttribute("aria-valuenow", String(percent));
  $("humanChecklistProgressBar").style.width = `${percent}%`;
  if (currentReport?.humanProtection) {
    currentReport.humanProtection.checklist = getHumanChecklistSnapshot();
    refreshRiskAnalysis();
  }
}

$("humanChecklist").addEventListener("change", event => {
  const checkbox = event.target.closest("input[data-human-checklist-item]");
  if (!checkbox) return;
  if (checkbox.checked) humanChecklistState.add(checkbox.dataset.humanChecklistItem);
  else humanChecklistState.delete(checkbox.dataset.humanChecklistItem);
  updateHumanChecklistProgress();
});

const vehicleReadinessItems = [
  { id: "battery", label: "Battery condition checked", detail: "Use the vehicle display/manual or a qualified service check; do not open a high-voltage battery." },
  { id: "tyres", label: "Tyres inspected", detail: "Check condition and visible damage; follow the owner's manual." },
  { id: "tyre-pressure", label: "Tyre pressure checked", detail: "Use the pressure guidance for this vehicle and check as directed by its manufacturer." },
  { id: "coolant", label: "Coolant level checked", detail: "Only check when safe and as described in the manual; never open a hot system." },
  { id: "engine-oil", label: "Engine oil checked where applicable", detail: "Check using the procedure and oil specification in the owner's manual.", notForElectric: true },
  { id: "fuel-charge-plan", label: "Fuel / charging planned", detail: "Plan suitable refuelling or charging stops; the app does not provide live station availability." },
  { id: "brakes", label: "Brakes checked", detail: "If warning lights, unusual sounds, or poor response occur, seek qualified service." },
  { id: "lights", label: "Headlights and fog lights checked", detail: "Check that required lights work; use them according to local rules and conditions." },
  { id: "wipers", label: "Windscreen wipers checked", detail: "Inspect wipers and washer system; use only fluids approved for the vehicle." },
  { id: "emergency-kit", label: "Emergency kit packed", detail: "Use the vehicle-adapted kit list below and check key items are accessible." },
  { id: "spare-tools", label: "Spare tyre and tools checked where applicable", detail: "Confirm the vehicle's supplied equipment or an appropriate roadside-assistance alternative." }
];

const vehicleSafetyWarnings = [
  { title: "Follow the owner's manual", detail: "Use the manual for service intervals, cold-start steps, approved fluids, tyre pressure, and high-voltage/fuel-system procedures." },
  { title: "Do not open a hot cooling system", detail: "Never open a hot radiator or coolant reservoir. Let the vehicle cool and follow the manual; seek qualified help if unsure." },
  { title: "Never work beneath an unsupported vehicle", detail: "A jack alone is not safe support. Do not go under a vehicle unless it is secured with proper equipment and you are qualified." },
  { title: "Avoid unsafe roadside repairs", detail: "Move to a safe place if possible, use warning equipment only when safe and permitted, and do not attempt repairs in traffic or hazardous weather." },
  { title: "Seek qualified mechanical help", detail: "Stop driving when a serious warning, fluid leak, unusual smell, loss of braking, or other major fault occurs; contact a qualified mechanic or roadside assistance." }
];

const vehicleEmergencyKitItems = [
  { label: "First-aid kit", detail: "Keep it stocked and accessible to the occupants." },
  { label: "Torch", detail: "Carry a working torch and check its batteries or charge." },
  { label: "Power bank", detail: "Carry a charged backup power source for phones." },
  { label: "Drinking water", detail: "Carry water suitable for the journey and occupants." },
  { label: "Warm blanket", detail: "Keep a blanket accessible in case of a delay." },
  { label: "Reflective warning triangle", detail: "Carry and place only where required and safe; follow local rules." },
  { label: "Basic tools", detail: "Carry only equipment supplied or recommended for the vehicle; use it only if safe and familiar." },
  { label: "Phone charger", detail: "Bring a charger compatible with the phone and available vehicle ports." },
  { label: "Emergency contacts", detail: "Keep roadside assistance and emergency contacts available offline." }
];

const vehicleChecklistState = new Set();
const vehicleSnowCodes = new Set([71,73,75,77,85,86]);

function getVehiclePowertrain(vehicle) {
  const fuel = vehicle.fuelType;
  if (fuel === "Hybrid") return "hybrid";
  if (vehicle.type === "EV" || fuel === "Electric") return "electric";
  if (fuel === "CNG") return "cng";
  if (fuel === "Diesel") return "diesel";
  if (fuel === "Petrol") return "petrol";
  return "other";
}

function buildVehicleRecommendations(vehicle, weather) {
  const powertrain = getVehiclePowertrain(vehicle);
  const genericCombustion = [
    { title: "Battery condition", action: "Have battery condition, terminals, and the charging system checked if due or if starting is weak.", reason: "Cold conditions can make starting-system weaknesses more noticeable; use a qualified service check rather than guessing battery condition." },
    { title: "Engine oil", action: "Use only the oil grade and service procedure specified in the owner's manual.", reason: "The correct oil depends on the exact vehicle and manufacturer specification; this app does not infer a grade." },
    { title: "Coolant and antifreeze", action: "Have coolant condition and freeze protection checked against the manufacturer's specification.", reason: "Protection requirements differ by vehicle and coolant; do not mix products based on a generic recommendation." },
    { title: "Tyre pressure", action: "Check tyre pressure as directed by the manual or vehicle placard, using a suitable gauge.", reason: "Pressure varies by vehicle and load; this app does not provide a target pressure." },
    { title: "Windscreen and wipers", action: "Inspect the windscreen, wiper blades, washer system, and defroster; use approved washer fluid.", reason: "Clear windows and functioning wipers support visibility in rain or winter conditions." }
  ];

  if (powertrain === "petrol") {
    return [
      { title: "Battery condition", action: "Have battery condition, terminals, and the charging system checked if due or if starting is weak.", reason: "Cold conditions can make starting-system weaknesses more noticeable; use a qualified service check." },
      { title: "Engine oil", action: "Use only the oil grade and service procedure specified in the owner's manual.", reason: "Oil grade depends on the exact vehicle; no specification is inferred here." },
      { title: "Coolant and antifreeze", action: "Have coolant condition and freeze protection checked against the manufacturer's specification.", reason: "Correct coolant protection is vehicle-specific; do not open a hot cooling system." },
      { title: "Tyre pressure", action: "Check tyre pressure as directed by the manual or vehicle placard.", reason: "Pressure varies by vehicle and load; the app does not provide a target value." },
      { title: "Windscreen and wipers", action: "Inspect the windscreen, wiper blades, washer system, and defroster; use approved washer fluid.", reason: "Clear windows and working wipers support visibility in winter weather." },
      { title: "Petrol temperature note", action: "Focus on normal maintenance and the manufacturer's cold-start advice; petrol does not freeze at ordinary hill-station winter temperatures.", reason: "This avoids treating common hill-station cold as a petrol-freezing risk; no fuel-temperature specification is estimated." }
    ];
  }

  if (powertrain === "diesel") {
    return [
      { title: "Battery condition", action: "Have battery condition, terminals, and the charging system checked if due or if starting is weak.", reason: "Cold conditions can make starting-system weaknesses more noticeable; use a qualified service check." },
      { title: "Diesel cold-flow awareness", action: "At sufficiently low temperatures for the local fuel and vehicle, diesel can wax or gel. Check manufacturer-approved winter fuel guidance with the supplier or a qualified mechanic.", reason: "Cold-flow behaviour depends on fuel blend, temperature, and vehicle; no exact gelling threshold or additive is prescribed here." },
      { title: "Fuel filter", action: "Check the fuel-filter service interval and any water-drain procedure in the owner's manual; have service done by a qualified technician.", reason: "Filter and fuel-system procedures are model-specific; do not improvise a repair or additive." },
      { title: "Engine oil", action: "Use only the oil grade specified for the vehicle and expected conditions in the owner's manual.", reason: "The required grade is manufacturer-specific and is not inferred by this app." },
      { title: "Coolant and antifreeze", action: "Have coolant condition and freeze protection checked against the manufacturer's specification.", reason: "Coolant type and protection level vary by vehicle; never open a hot system." },
      { title: "Tyre pressure", action: "Check tyre condition and pressure as directed by the manual or vehicle placard.", reason: "Pressure varies by vehicle and load; the app does not invent a target." }
    ];
  }

  if (powertrain === "electric") {
    const low = numericValue(weather.selectedForecast.min);
    const feelsLike = numericValue(weather.selectedHour.feelsLike);
    const temperatures = [low, feelsLike].filter(value => value !== null);
    const coldSignal = temperatures.length && Math.min(...temperatures) <= 5;
    return [
      { title: "Cold-weather range", action: "Expect that cold can reduce available driving range; build a practical reserve into the journey.", reason: coldSignal
        ? `The selected trip includes ${low === null ? "" : `a daily low of ${formatWeatherValue(low, weather.units.temperature)}`}${low !== null && feelsLike !== null ? " and " : ""}${feelsLike === null ? "" : `a departure feels-like of ${formatWeatherValue(feelsLike, weather.units.temperature)}`}. The actual effect varies by vehicle, battery, route, and use; no range estimate is made.`
        : temperatures.length
          ? `Selected-trip temperatures are ${low === null ? "daily low not provided" : formatWeatherValue(low, weather.units.temperature)} and ${feelsLike === null ? "departure feels-like not provided" : formatWeatherValue(feelsLike, weather.units.temperature)}. Cold-weather range change depends on the vehicle and conditions; no range estimate is made.`
          : "Selected-trip temperature data is unavailable. Cold-weather range change depends on the vehicle and conditions; no range estimate is made." },
      { title: "Battery preconditioning", action: "Use battery or cabin preconditioning only if the vehicle supports it, following the owner's manual; where appropriate, precondition while connected to a charger.", reason: "Availability and operation differ by model; this app does not claim that a particular vehicle supports it." },
      { title: "Charging plan", action: "Plan charging stops, verify connector compatibility and current station availability independently, and leave a reserve for delays.", reason: "The trip planner does not check live chargers or calculate this vehicle's range." },
      { title: "Charging cable", action: "Carry the compatible cable(s) for the vehicle, inspect for damage, and keep equipment dry and stored as directed by its manufacturer.", reason: "Cable type and charging instructions are vehicle-specific; never use damaged equipment or handle it unsafely." },
      { title: "Tyre pressure", action: "Check tyre condition and pressure as directed by the manual or vehicle placard.", reason: "Pressure varies by vehicle and load; no target value is inferred." },
      { title: "High-voltage battery", action: "Review dashboard warnings and use qualified service for battery faults; do not open or service high-voltage components yourself.", reason: "High-voltage systems require model-specific procedures and trained technicians." }
    ];
  }

  if (powertrain === "cng") {
    return [
      { title: "Cold-start instructions", action: "Follow the vehicle manufacturer's exact starting and fuel-mode instructions in cold weather.", reason: "Starting behaviour and procedures vary by CNG vehicle; avoid improvised switching or repeated cranking." },
      { title: "CNG system condition", action: "Have the CNG system and approved fittings inspected through qualified service.", reason: "Do not adjust, heat, open, or repair pressurized fuel-system components yourself." },
      { title: "Battery and coolant", action: "Check battery/starting-system condition and have coolant protection verified to the vehicle specification.", reason: "Both checks are vehicle-specific; do not open a hot radiator or reservoir." },
      { title: "Tyres", action: "Inspect tyres and check pressure as directed by the manual or vehicle placard.", reason: "The correct pressure depends on the vehicle and load." },
      { title: "Emergency kit", action: "Carry the winter emergency items below and keep roadside assistance contacts available.", reason: "A delay or fuel-system concern should be handled from a safe location with qualified help." }
    ];
  }

  if (powertrain === "hybrid") {
    return [
      { title: "High-voltage battery awareness", action: "Review vehicle warnings and cold-weather instructions; have faults checked by a qualified hybrid service technician.", reason: "Hybrid battery systems and owner-service limits differ by model; do not open high-voltage components." },
      { title: "12V battery condition", action: "Have the 12V battery and charging system checked if due or if warning signs occur.", reason: "A hybrid's low-voltage system supports vehicle functions; use the maker's procedure and qualified service." },
      { title: "Engine oil and coolant", action: "Check fluids only as directed and use manufacturer-approved specifications where those systems apply.", reason: "Hybrid configurations vary; this app does not infer oil grade, coolant type, or service procedure." },
      { title: "Cold-weather instructions", action: "Follow the manufacturer's instructions for cold starts, drive modes, and hybrid-system operation.", reason: "Operating behaviour varies by hybrid model and must not be generalized into a mechanical diagnosis." },
      { title: "Tyres and visibility", action: "Check tyre condition/pressure and inspect lights, windscreen, and wipers according to the owner's manual.", reason: "These checks support basic readiness without assuming model-specific equipment." }
    ];
  }

  return [
    ...genericCombustion,
    { title: "Fuel-system guidance", action: "For LPG or another listed fuel, follow the owner's manual and use qualified service for fuel-system questions.", reason: "The app does not infer low-temperature behaviour or recommend fuel-system modifications for unclassified fuels." }
  ];
}

function getVehicleWeatherAdvice(weather) {
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  const low = numericValue(daily.min);
  const feelsLike = numericValue(hour.feelsLike);
  const temperatureValues = [low, feelsLike].filter(value => value !== null);
  const coldest = temperatureValues.length ? Math.min(...temperatureValues) : null;
  const windValues = [daily.windMax, hour.windSpeed].map(numericValue).filter(value => value !== null);
  const strongestWind = windValues.length ? Math.max(...windValues) : null;
  const precipitation = numericValue(daily.precipitation);
  const rainProbability = numericValue(daily.rainProbability);
  const condition = weatherCodes[daily.code] || "Condition not provided";
  const advice = [];
  const add = (title, state, evidence, detail, attention = false, unavailable = false) => {
    advice.push({ title, state, evidence, detail, attention, unavailable });
  };
  const temperatureEvidence = [
    low === null ? null : `selected-date low ${formatWeatherValue(low, weather.units.temperature)}`,
    feelsLike === null ? null : `departure feels-like ${formatWeatherValue(feelsLike, weather.units.temperature)}`
  ].filter(Boolean).join("; ");

  if (coldest === null) {
    add("Cold-temperature preparation", "Data unavailable", "Selected-date low and departure feels-like values were not provided.", "Use the vehicle manual and check a current forecast before departure.", false, true);
  } else if (coldest <= 5) {
    add("Cold-temperature preparation", coldest <= 0 ? "Freezing threshold reached" : "Cold threshold reached", `${temperatureEvidence}.`, "Review the manufacturer's cold-weather starting and fluid guidance. This forecast does not diagnose the vehicle or confirm ice on the route.", true);
  } else {
    add("Cold-temperature preparation", "No 5 °C threshold reached", `${temperatureEvidence}.`, "No cold-temperature rule was triggered; this is not a mechanical all-clear.", false);
  }

  if (daily.code === null) {
    add("Forecast condition", "Data unavailable", "The selected-date Open-Meteo weather code was not provided.", "Check updated local travel information; road conditions are not observed here.", false, true);
  } else if (vehicleSnowCodes.has(daily.code)) {
    add("Forecast condition", "Snow indicated by forecast code", `Selected-date code ${daily.code}: ${condition}.`, "Check official local travel information and the owner's manual. This does not confirm snow or ice on the route.", true);
  } else {
    add("Forecast condition", condition, `Selected-date Open-Meteo code ${daily.code}: ${condition}.`, "This is destination forecast information, not a road-surface report.");
  }

  const rainSignal = (rainProbability !== null && rainProbability >= 40)
    || (precipitation !== null && precipitation > 0)
    || rainWeatherCodes.has(daily.code);
  const rainEvidence = [
    rainProbability === null ? null : `precipitation probability ${formatWeatherValue(rainProbability, "%")}`,
    precipitation === null ? null : `daily precipitation ${formatWeatherValue(precipitation, weather.units.precipitation, 1)}`,
    daily.code === null ? null : `condition ${condition}`
  ].filter(Boolean).join("; ");
  if (rainSignal) {
    add("Rain and visibility preparation", "Precipitation signal", rainEvidence || "Rain-related forecast code returned.", "Check wipers and washer fluid. A precipitation forecast does not establish that roads are wet or slippery.", true);
  } else if (rainProbability === null && precipitation === null) {
    add("Rain and visibility preparation", "Data unavailable", "Selected-date precipitation and probability were not provided.", "Inspect visibility equipment and check current local conditions.", false, true);
  } else {
    add("Rain and visibility preparation", "No rain threshold reached", rainEvidence || "No precipitation fields were returned.", "No precipitation rule was triggered; road conditions are not observed.", false);
  }

  const visibility = numericValue(hour.visibility);
  if (visibility === null) {
    add("Forecast visibility", "Data unavailable", "Selected-hour forecast visibility was not provided.", "This app cannot observe actual road visibility.", false, true);
  } else if (visibility < 5000) {
    add("Forecast visibility", "Below 5 km threshold", `Selected-hour forecast visibility: ${formatWeatherValue(visibility / 1000, "km", 1)}.`, "Check official local guidance and ensure required lights work. This is not actual observed road visibility.", true);
  } else {
    add("Forecast visibility", "No 5 km threshold reached", `Selected-hour forecast visibility: ${formatWeatherValue(visibility / 1000, "km", 1)}.`, "This model estimate does not confirm actual road visibility.", false);
  }

  if (strongestWind === null) {
    add("Wind awareness", "Data unavailable", "Selected-date maximum and departure-hour wind were not provided.", "Secure any carried items as directed by the vehicle manual and recheck conditions.", false, true);
  } else if (strongestWind >= 30) {
    add("Wind awareness", "30 km/h threshold reached", `Highest selected-trip value: ${formatWeatherValue(strongestWind, weather.units.windSpeed)}.`, "Take care at exposed stops and secure luggage or equipment according to the vehicle instructions.", true);
  } else {
    add("Wind awareness", "No 30 km/h threshold reached", `Highest selected-trip value: ${formatWeatherValue(strongestWind, weather.units.windSpeed)}.`, "No wind rule was triggered; this is not a road or vehicle safety guarantee.", false);
  }
  return advice;
}

function buildVehicleProtectionPlan(trip, weather) {
  const vehicle = { ...trip.vehicle };
  const powertrain = getVehiclePowertrain(vehicle);
  const emergencyKit = [...vehicleEmergencyKitItems];
  if (powertrain === "electric") {
    emergencyKit.push({ label: "Compatible charging cable", detail: "Carry equipment compatible with this vehicle; protect it from damage and store it as directed by the manufacturer." });
  }
  const kitAdaptation = powertrain === "electric"
    ? "Electric vehicle: include the compatible charging cable and plan charging independently. Range, connector compatibility, and live charger availability are not calculated here."
    : powertrain === "hybrid"
      ? "Hybrid vehicle: keep roadside/service contacts available; do not attempt high-voltage system repairs."
      : powertrain === "cng"
        ? "CNG vehicle: do not heat, open, or repair pressurized fuel-system parts roadside; contact qualified service."
        : vehicle.type === "Bike"
          ? "Bike: choose a compact kit that can be secured safely; use reflective equipment only as permitted by local rules."
          : vehicle.type === "Bus" || vehicle.type === "Truck"
            ? "Bus/truck: keep emergency equipment accessible and follow the operator's and vehicle manufacturer's procedures."
            : "Check the owner's manual for vehicle-specific emergency equipment and confirm warning items can be used safely and legally.";
  return {
    route: `${trip.startingLocation} → ${trip.destination}`,
    date: trip.travelDate,
    destination: weather.destination || trip.destination,
    vehicle,
    powertrain,
    recommendations: buildVehicleRecommendations(vehicle, weather),
    weatherAdvice: getVehicleWeatherAdvice(weather),
    emergencyKit,
    kitAdaptation,
    warnings: vehicleSafetyWarnings,
    checklist: []
  };
}

function renderVehicleProtection(plan) {
  $("vehicleProtectionEmpty").hidden = true;
  $("vehicleProtectionContent").hidden = false;
  setText("vehicleTripRoute", plan.route);
  setText("vehicleTripDate", plan.date);
  setText("vehicleTypeSummary", plan.vehicle.typeLabel || "Not provided");
  setText("vehicleFuelSummary", plan.vehicle.fuelType || "Not provided");
  setText("vehicleModelSummary", [plan.vehicle.brand, plan.vehicle.model].filter(Boolean).join(" · ") || "Brand and model not provided");

  const weather = currentReport.weather;
  const daily = weather.selectedForecast;
  const hour = weather.selectedHour;
  setText("vehicleWeatherLocation", weather.destination || plan.destination || "Not provided");
  setText("vehicleWeatherDate", daily.date || plan.date || "Not provided");
  setText("vehicleWeatherRange", `${formatWeatherValue(daily.min, weather.units.temperature)} / ${formatWeatherValue(daily.max, weather.units.temperature)}`);
  setText("vehicleWeatherFeelsLike", formatWeatherValue(hour.feelsLike, weather.units.temperature));
  setText("vehicleWeatherCondition", weatherCodes[daily.code] || "Not provided");
  setText("vehicleWeatherContextNote", `Open-Meteo forecast for ${weather.destination || plan.destination || "the selected destination"} on ${daily.date || plan.date}. Missing individual values are shown as Not provided.`);
  setText("vehicleRecommendationSubtitle", `${plan.vehicle.typeLabel || plan.vehicle.type} · ${plan.vehicle.fuelType || "Fuel/power not provided"} guidance. Brand/model names are displayed only; no specifications are inferred.`);

  const recommendationCards = plan.recommendations.map(item => {
    const card = makeElement("article", "vehicle-recommendation-card", "");
    card.append(
      makeElement("b", "vehicle-recommendation-title", item.title),
      makeElement("p", "vehicle-recommendation-action", item.action),
      makeElement("small", "vehicle-recommendation-reason", `Why: ${item.reason}`)
    );
    return card;
  });
  $("vehicleRecommendations").replaceChildren(...recommendationCards);

  const weatherCards = plan.weatherAdvice.map(item => {
    const card = makeElement("article", `vehicle-weather-advice-card${item.attention ? " vehicle-weather-advice-card--attention" : ""}${item.unavailable ? " vehicle-weather-advice-card--unavailable" : ""}`, "");
    card.append(
      makeElement("b", "vehicle-weather-advice-title", item.title),
      makeElement("span", "vehicle-weather-advice-state", item.state),
      makeElement("p", "vehicle-weather-advice-evidence", item.evidence),
      makeElement("p", "vehicle-weather-advice-detail", item.detail)
    );
    return card;
  });
  $("vehicleWeatherAdvice").replaceChildren(...weatherCards);

  vehicleChecklistState.clear();
  const checklistLabels = vehicleReadinessItems.map(item => {
    const notApplicable = item.notForElectric && plan.powertrain === "electric";
    const label = document.createElement("label");
    label.className = `vehicle-checklist-item${notApplicable ? " vehicle-checklist-item--na" : ""}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `vehicleChecklist-${item.id}`;
    checkbox.dataset.vehicleChecklistItem = item.id;
    checkbox.disabled = notApplicable;
    const copy = document.createElement("span");
    copy.className = "vehicle-checklist-copy";
    copy.append(
      makeElement("b", "", item.label),
      makeElement("small", "", notApplicable ? "Not applicable to a battery-electric powertrain." : item.detail)
    );
    if (notApplicable) copy.append(makeElement("span", "vehicle-na-badge", "NOT APPLICABLE"));
    label.append(checkbox, copy);
    return label;
  });
  $("vehicleChecklist").replaceChildren(...checklistLabels);

  const kitCards = plan.emergencyKit.map(item => {
    const card = makeElement("article", "vehicle-kit-card", "");
    card.append(makeElement("b", "", item.label), makeElement("p", "", item.detail));
    return card;
  });
  $("vehicleEmergencyKit").replaceChildren(...kitCards);
  setText("vehicleKitAdaptationNote", plan.kitAdaptation);

  const warningCards = plan.warnings.map(item => {
    const card = makeElement("article", "vehicle-warning-card", "");
    card.append(makeElement("b", "", item.title), makeElement("p", "", item.detail));
    return card;
  });
  $("vehicleSafetyWarnings").replaceChildren(...warningCards);
  updateVehicleChecklistProgress(plan);
}

function getVehicleChecklistSnapshot(plan = currentReport?.vehicleProtection) {
  return vehicleReadinessItems.map(item => {
    const applicable = !(item.notForElectric && plan?.powertrain === "electric");
    return {
      label: item.label,
      applicable,
      completed: applicable && vehicleChecklistState.has(item.id)
    };
  });
}

function updateVehicleChecklistProgress(plan = currentReport?.vehicleProtection) {
  const checklist = getVehicleChecklistSnapshot(plan);
  const applicableItems = checklist.filter(item => item.applicable);
  const completed = applicableItems.filter(item => item.completed).length;
  const percent = applicableItems.length ? Math.round(completed / applicableItems.length * 100) : 0;
  setText("vehicleChecklistProgressText", `${completed} of ${applicableItems.length} applicable complete`);
  setText("vehicleChecklistPercent", `${percent}%`);
  $("vehicleChecklistProgress").setAttribute("aria-valuenow", String(percent));
  $("vehicleChecklistProgressBar").style.width = `${percent}%`;
  if (currentReport?.vehicleProtection) {
    currentReport.vehicleProtection.checklist = checklist;
    refreshRiskAnalysis();
  }
}

$("vehicleChecklist").addEventListener("change", event => {
  const checkbox = event.target.closest("input[data-vehicle-checklist-item]");
  if (!checkbox || checkbox.disabled) return;
  if (checkbox.checked) vehicleChecklistState.add(checkbox.dataset.vehicleChecklistItem);
  else vehicleChecklistState.delete(checkbox.dataset.vehicleChecklistItem);
  updateVehicleChecklistProgress();
});

function makeRecentTripItem(trip) {
  const item = document.createElement("div");
  item.className = "recent-trip-item";
  item.append(
    makeElement("span", "recent-trip-icon", "⌁")
  );
  const copy = document.createElement("div");
  copy.className = "recent-trip-copy";
  copy.append(
    makeElement("b", "", `${trip.pickup.split(",")[0]} → ${trip.dropoff.split(",")[0]}`),
    makeElement("small", "", `${trip.date} · ${trip.type} · ${trip.km.toLocaleString()} km`)
  );
  item.append(copy, makeElement("span", "recent-trip-distance", "✓"));
  return item;
}

function updateDashboardForReport(report) {
  const { weather, scores } = report;
  const current = weather.current;
  const currentTime = current.time
    ? `${current.time}${weather.timezoneAbbreviation ? ` ${weather.timezoneAbbreviation}` : ""}`
    : `Forecast date ${weather.date}`;

  setText("dashboardWeatherMetric", formatWeatherValue(current.temperature, weather.units.temperature));
  setText("dashboardWeatherMetricNote", `Open-Meteo model · ${currentTime}`);
  setText("dashboardHumanScore", `${scores.human}/100`);
  setText("dashboardHumanSummary", riskLabel(scores.human));
  setText("dashboardVehicleScore", `${scores.vehicle}/100`);
  setText("dashboardVehicleSummary", riskLabel(scores.vehicle));
  setText("dashboardRouteScore", `${scores.route}/100`);
  setText("dashboardRouteSummary", riskLabel(scores.route));
  setText("dashboardWeatherIcon", weatherIconForCode(current.code));
  setText("dashboardTemperature", formatWeatherValue(current.temperature, weather.units.temperature));
  setText("dashboardWeatherDescription", weatherCodes[current.code] || "Condition not provided");
  setText("dashboardWeatherPlace", report.dropoff);
  setText("dashboardForecastDate", weather.date);
  setText("dashboardFeelsLike", formatWeatherValue(current.feelsLike, weather.units.temperature));
  setText("dashboardWind", formatWeatherValue(current.windSpeed, weather.units.windSpeed));
  setText("dashboardHumidity", formatWeatherValue(current.humidity, "%"));
  $("dashboardWeatherEmpty").hidden = true;
  $("dashboardWeatherData").hidden = false;

  sessionTrips.unshift({
    ...report,
    km: report.route.km,
    hours: report.route.hours
  });
  setText("tripCount", String(sessionTrips.length));
  $("recentTripsEmpty").hidden = sessionTrips.length > 0;
  $("recentTripsOverview").hidden = sessionTrips.length === 0;
  $("recentTripsOverview").replaceChildren(...sessionTrips.slice(0, 3).map(makeRecentTripItem));
}

let currentTrip = null;
let currentReport = null;
let assistantContextStale = false;
let assistantRequestInProgress = false;
let tripDraftId = null;
let tripDraftSaved = false;
let tripSaveAttempted = false;
let savedTripsLoadVersion = 0;
let selectedSavedTripId = null;
let savedTrips = [];
let notificationLoadVersion = 0;
let notificationFilter = "all";
let remindersEnabled = false;
const assistantConversation = [];

async function readTripApiResponse(response, fallbackMessage) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Trip storage returned an unreadable response. Please retry.");
  }
  if (!response.ok) {
    throw new Error(typeof payload?.error?.message === "string" ? payload.error.message : fallbackMessage);
  }
  return payload;
}

async function readNotificationApiResponse(response, fallbackMessage) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The notification service returned an unreadable response. Please retry.");
  }
  if (!response.ok) {
    throw new Error(typeof payload?.error?.message === "string" ? payload.error.message : fallbackMessage);
  }
  return payload;
}

function showNotificationError(message) {
  $("notificationsError").textContent = message;
  $("notificationsError").hidden = false;
}

function updateNotificationCount(count) {
  const unreadCount = Number.isSafeInteger(count) && count > 0 ? count : 0;
  const displayCount = unreadCount > 99 ? "99+" : String(unreadCount);
  for (const id of ["notificationUnreadBadge", "sidebarUnreadBadge"]) {
    const badge = $(id);
    badge.textContent = displayCount;
    badge.hidden = unreadCount === 0;
  }
  $("notificationBell").setAttribute(
    "aria-label",
    unreadCount ? `Open notification center, ${unreadCount} unread` : "Open notification center"
  );
}

function updateReminderPreference(enabled) {
  remindersEnabled = enabled;
  $("remindersEnabled").checked = enabled;
  $("reminderPreferenceLabel").textContent = enabled ? "Reminders on" : "Reminders off";
}

async function refreshNotificationCount() {
  try {
    const response = await fetch("/api/notifications/summary", { headers: { Accept: "application/json" } });
    const payload = await readNotificationApiResponse(response, "Notification summary could not be loaded.");
    if (!Number.isSafeInteger(payload.unreadCount) || typeof payload.remindersEnabled !== "boolean") {
      throw new Error("The notification service returned an invalid summary.");
    }
    updateNotificationCount(payload.unreadCount);
    updateReminderPreference(payload.remindersEnabled);
    return true;
  } catch {
    $("notificationBell").setAttribute("aria-label", "Open notification center; unread count unavailable");
    return false;
  }
}

function makeNotificationCard(notification) {
  const item = document.createElement("article");
  item.className = `notification-card severity-${notification.severity}${notification.readAt ? "" : " is-unread"}`;

  const header = document.createElement("div");
  header.className = "notification-card-header";
  const titleBlock = document.createElement("div");
  titleBlock.className = "notification-card-title";
  const title = makeElement("h2", "", notification.title);
  const meta = document.createElement("div");
  meta.className = "notification-card-meta";
  const categoryLabels = {
    weather: "Weather",
    human: "Human Safety",
    vehicle: "Vehicle Safety",
    journey: "Journey Risk"
  };
  const sourceLabel = notification.source === "reminder" ? "Trip reminder" : "Safety finding";
  const categoryTag = makeElement("span", "notification-tag", categoryLabels[notification.category] || "Trip");
  const sourceTag = makeElement("span", "notification-tag", sourceLabel);
  const severityTag = makeElement("span", `notification-tag severity-${notification.severity}`, notification.severity);
  const statusTag = makeElement("span", "notification-tag", notification.readAt ? "Read" : "Unread");
  meta.append(categoryTag, sourceTag, severityTag, statusTag);
  titleBlock.append(title, meta);

  const time = document.createElement("time");
  time.dateTime = notification.createdAt;
  const createdAt = new Date(notification.createdAt);
  time.textContent = Number.isNaN(createdAt.getTime()) ? "Time unavailable" : createdAt.toLocaleString();
  header.append(titleBlock, time);

  const message = makeElement("p", "notification-card-message", notification.message);
  const actions = document.createElement("div");
  actions.className = "notification-card-actions";
  if (!notification.readAt) {
    const readButton = makeElement("button", "btn btn-secondary", "Mark as read");
    readButton.type = "button";
    readButton.dataset.notificationAction = "read";
    readButton.dataset.notificationId = notification.id;
    actions.append(readButton);
  }
  const clearButton = makeElement("button", "notification-clear-button", "Clear");
  clearButton.type = "button";
  clearButton.dataset.notificationAction = "clear";
  clearButton.dataset.notificationId = notification.id;
  clearButton.setAttribute("aria-label", `Clear notification: ${notification.title}`);
  actions.append(clearButton);
  item.append(header, message, actions);
  return item;
}

async function loadNotifications({ refresh = true } = {}) {
  const requestVersion = ++notificationLoadVersion;
  $("notificationsError").hidden = true;
  $("notificationsEmpty").hidden = true;
  $("notificationsLoading").hidden = false;
  $("refreshNotificationsBtn").disabled = true;
  try {
    if (refresh) {
      const refreshResponse = await fetch("/api/notifications/refresh", {
        method: "POST",
        headers: { Accept: "application/json" }
      });
      await readNotificationApiResponse(refreshResponse, "Notifications could not be refreshed.");
    }
    const response = await fetch(`/api/notifications?filter=${encodeURIComponent(notificationFilter)}`, {
      headers: { Accept: "application/json" }
    });
    const payload = await readNotificationApiResponse(response, "Notifications could not be loaded.");
    if (!Array.isArray(payload.notifications)
      || !Number.isSafeInteger(payload.unreadCount)
      || typeof payload.remindersEnabled !== "boolean") {
      throw new Error("The notification service returned invalid notification data.");
    }
    if (requestVersion !== notificationLoadVersion) return;
    updateNotificationCount(payload.unreadCount);
    updateReminderPreference(payload.remindersEnabled);
    $("notificationList").replaceChildren(...payload.notifications.map(makeNotificationCard));
    $("notificationsLoading").hidden = true;
    $("notificationsEmpty").hidden = payload.notifications.length !== 0;
    if (payload.notifications.length === 0) {
      const filtered = notificationFilter !== "all";
      $("notificationsEmptyTitle").textContent = filtered ? "No matching notifications" : "No notifications yet";
      $("notificationsEmptyText").textContent = filtered
        ? "There are no active notifications in this filter."
        : "Analyze and save a trip to see rule-based findings. Enable reminders if you want upcoming-trip prompts.";
    }
  } catch (error) {
    if (requestVersion !== notificationLoadVersion) return;
    $("notificationsLoading").hidden = true;
    const message = error instanceof Error && error.message !== "Failed to fetch"
      ? error.message
      : "Could not connect to the local notification service. Check that the FrostGuard server is running and retry.";
    showNotificationError(message);
  } finally {
    if (requestVersion === notificationLoadVersion) $("refreshNotificationsBtn").disabled = false;
  }
}

function showSavedTripsError(message) {
  $("savedTripsLoading").hidden = true;
  $("savedTripsEmpty").hidden = true;
  $("tripsList").hidden = true;
  $("tripsSessionCount").textContent = "Unavailable";
  $("savedTripsErrorMessage").textContent = message;
  $("savedTripsError").hidden = false;
}

function makeSavedTripItem(trip) {
  const item = document.createElement("article");
  item.className = "trip-history-item saved-trip-item";
  const copy = document.createElement("div");
  const route = document.createElement("div");
  route.className = "trip-history-route";
  route.append(
    makeElement("span", "", trip.pickup),
    makeElement("i", "", "→"),
    makeElement("span", "", trip.destination)
  );
  const direction = trip.direction === "round-trip" ? "Round trip" : "One way";
  const vehicle = [trip.vehicle.typeLabel || trip.vehicle.type, trip.vehicle.fuelType].filter(Boolean).join(" · ");
  const meta = makeElement("div", "trip-history-meta", `${trip.travelDate} · ${trip.departureTime} · ${direction} · ${vehicle}`);
  copy.append(route, meta);

  const actions = document.createElement("div");
  actions.className = "saved-trip-actions";
  const openButton = makeElement("button", "btn btn-secondary", "Open details");
  openButton.type = "button";
  openButton.dataset.tripOpen = trip.id;
  const deleteButton = makeElement("button", "btn btn-danger", "Delete");
  deleteButton.type = "button";
  deleteButton.dataset.tripDelete = trip.id;
  deleteButton.setAttribute("aria-label", `Delete saved trip to ${trip.destination}`);
  actions.append(openButton, deleteButton);
  item.append(copy, actions);
  return item;
}

async function loadSavedTrips() {
  const requestVersion = ++savedTripsLoadVersion;
  $("savedTripsError").hidden = true;
  $("savedTripsLoading").hidden = false;
  $("tripsEmpty").hidden = true;
  $("tripsList").hidden = true;
  $("tripsSessionCount").textContent = "Loading…";
  try {
    const response = await fetch("/api/trips", { headers: { Accept: "application/json" } });
    const payload = await readTripApiResponse(response, "Saved trips could not be loaded.");
    if (!Array.isArray(payload.trips)) throw new Error("Trip storage returned an invalid trip list.");
    if (requestVersion !== savedTripsLoadVersion) return;
    savedTrips = payload.trips;
    $("savedTripsLoading").hidden = true;
    $("tripsSessionCount").textContent = `${savedTrips.length} saved ${savedTrips.length === 1 ? "trip" : "trips"}`;
    $("tripsEmpty").hidden = savedTrips.length > 0;
    $("tripsList").hidden = savedTrips.length === 0;
    $("tripsList").replaceChildren(...savedTrips.map(makeSavedTripItem));
  } catch (error) {
    if (requestVersion !== savedTripsLoadVersion) return;
    const message = error instanceof Error && error.message !== "Failed to fetch"
      ? error.message
      : "Could not connect to local trip storage. Check that the FrostGuard server is running and retry.";
    showSavedTripsError(message);
  }
}

function appendSavedTripFact(container, label, value) {
  const fact = makeElement("div", "saved-trip-fact", "");
  fact.append(makeElement("small", "", label), makeElement("b", "", value));
  container.append(fact);
}

function renderSavedTripDetails(savedTrip) {
  const trip = savedTrip;
  const analysis = savedTrip.analysis;
  const content = document.createElement("div");
  content.className = "saved-trip-detail-content";
  const facts = document.createElement("div");
  facts.className = "saved-trip-facts";
  const direction = trip.direction === "round-trip" ? "Round trip" : "One way";
  const vehicleName = [trip.vehicle.brand, trip.vehicle.model].filter(Boolean).join(" ") || "Not provided";
  appendSavedTripFact(facts, "Pickup", trip.pickup);
  appendSavedTripFact(facts, "Destination", trip.destination);
  appendSavedTripFact(facts, "Date / departure / direction", `${trip.travelDate} · ${trip.departureTime} · ${direction}`);
  appendSavedTripFact(facts, "Vehicle", `${trip.vehicle.typeLabel || trip.vehicle.type} · ${trip.vehicle.fuelType} · ${vehicleName}`);
  appendSavedTripFact(facts, "Travellers", `${trip.travellers.total} total · ${countPhrase(trip.travellers.adults, "adult")} · ${countPhrase(trip.travellers.children, "child", "children")} · ${countPhrase(trip.travellers.seniorCitizens, "senior citizen", "senior citizens")}`);
  appendSavedTripFact(facts, "Trip preference", trip.preferences.type);
  appendSavedTripFact(facts, "Special assistance", trip.travellers.specialAssistance || "None entered");
  appendSavedTripFact(facts, "Additional requirements", trip.preferences.additionalRequirements || "None entered");
  const route = analysis.route;
  appendSavedTripFact(facts, "OSRM distance / duration", `${formatWeatherValue(route.km, "km", 0)} / ${fmtDuration(route.hours)}`);
  if (route.returning) {
    appendSavedTripFact(facts, "Outbound / return", `${formatWeatherValue(route.outbound.km, "km", 0)} / ${fmtDuration(route.outbound.hours)} · ${formatWeatherValue(route.returning.km, "km", 0)} / ${fmtDuration(route.returning.hours)}`);
  }
  const forecast = analysis.weather;
  appendSavedTripFact(facts, "Selected-date forecast low / high", `${formatWeatherValue(forecast.selectedForecast.min, forecast.units.temperature)} / ${formatWeatherValue(forecast.selectedForecast.max, forecast.units.temperature)}`);
  appendSavedTripFact(facts, "Departure feels-like / visibility", `${formatWeatherValue(forecast.selectedHour.feelsLike, forecast.units.temperature)} / ${formatWeatherValue(forecast.selectedHour.visibility, forecast.units.visibility)}`);
  appendSavedTripFact(facts, "Created / last updated", `${new Date(savedTrip.createdAt).toLocaleString()} · ${new Date(savedTrip.updatedAt).toLocaleString()}`);
  content.append(facts);

  const risk = analysis.riskAnalysis;
  const riskSection = document.createElement("section");
  riskSection.className = "saved-trip-risk";
  riskSection.append(
    makeElement("p", "eyebrow", "SAVED RULE-BASED RISK ANALYSIS"),
    makeElement("h3", "", risk.overall.statusLabel),
    makeElement("p", "saved-trip-risk-summary", risk.overall.summary)
  );
  const categories = document.createElement("div");
  categories.className = "saved-trip-risk-categories";
  risk.categories.forEach(category => {
    const categoryCard = makeElement("article", "saved-trip-risk-category", "");
    categoryCard.append(
      makeElement("div", "saved-trip-risk-heading", `${category.title} · ${category.statusLabel}`),
      makeElement("p", "", category.summary)
    );
    if (category.triggers.length) {
      const triggerList = document.createElement("ul");
      category.triggers.forEach(trigger => {
        triggerList.append(makeElement("li", "", `${trigger.title}: ${trigger.evidence} Rule: ${trigger.rule} Preparation: ${trigger.recommendation}`));
      });
      categoryCard.append(triggerList);
    }
    if (category.missing.length) {
      const missingList = document.createElement("ul");
      category.missing.forEach(item => missingList.append(makeElement("li", "", `Unavailable: ${item}`)));
      categoryCard.append(missingList);
    }
    categories.append(categoryCard);
  });
  riskSection.append(categories);
  content.append(riskSection);

  const actions = document.createElement("div");
  actions.className = "saved-trip-detail-actions";
  const editButton = makeElement("button", "btn btn-secondary", "Edit and re-analyze");
  editButton.type = "button";
  editButton.dataset.tripEdit = savedTrip.id;
  actions.append(editButton);
  content.append(actions);
  $("savedTripDetailsTitle").textContent = `${trip.pickup} → ${trip.destination}`;
  $("savedTripDetailContent").replaceChildren(content);
  $("savedTripDetailLoading").hidden = true;
  $("savedTripDetailError").hidden = true;
}

async function openSavedTrip(id) {
  selectedSavedTripId = id;
  $("savedTripDetails").hidden = false;
  $("savedTripDetailContent").replaceChildren();
  $("savedTripDetailError").hidden = true;
  $("savedTripDetailLoading").hidden = false;
  try {
    const response = await fetch(`/api/trips/${encodeURIComponent(id)}`, { headers: { Accept: "application/json" } });
    const payload = await readTripApiResponse(response, "Saved trip details could not be loaded.");
    if (!payload.trip || payload.trip.id !== id) throw new Error("Trip storage returned mismatched details.");
    renderSavedTripDetails(payload.trip);
    $("savedTripDetails").scrollIntoView({ behavior: "smooth", block: "start" });
    return payload.trip;
  } catch (error) {
    $("savedTripDetailLoading").hidden = true;
    $("savedTripDetailError").textContent = error instanceof Error
      ? error.message
      : "Saved trip details could not be loaded.";
    $("savedTripDetailError").hidden = false;
    return null;
  }
}

async function deleteSavedTrip(id) {
  const trip = savedTrips.find(item => item.id === id);
  const destination = trip?.destination || "this saved trip";
  if (!window.confirm(`Delete the saved trip to ${destination}? This cannot be undone.`)) return;
  try {
    const response = await fetch(`/api/trips/${encodeURIComponent(id)}`, { method: "DELETE", headers: { Accept: "application/json" } });
    await readTripApiResponse(response, "Saved trip could not be deleted.");
    if (tripDraftId === id) {
      tripDraftId = null;
      tripDraftSaved = false;
      tripSaveAttempted = false;
    }
    if (selectedSavedTripId === id) {
      selectedSavedTripId = null;
      $("savedTripDetails").hidden = true;
      $("savedTripDetailContent").replaceChildren();
    }
    await loadSavedTrips();
    await refreshNotificationCount();
  } catch (error) {
    showSavedTripsError(error instanceof Error ? error.message : "Saved trip could not be deleted.");
  }
}

function editSavedTrip(savedTrip) {
  const trip = savedTrip;
  resetTripPlanner();
  tripDraftId = savedTrip.id;
  tripDraftSaved = true;
  tripSaveAttempted = true;
  $("pickup").value = trip.pickup;
  $("dropoff").value = trip.destination;
  $("travelDate").value = trip.travelDate;
  $("departureTime").value = trip.departureTime;
  $("tripDirection").value = trip.direction;
  $("vehicleType").value = trip.vehicle.type;
  populateBrands();
  $("fuelType").value = trip.vehicle.fuelType;
  const matchingBrand = [...$("brand").options].some(option => option.value === trip.vehicle.brand);
  if (trip.vehicle.brand) {
    $("brand").value = matchingBrand ? trip.vehicle.brand : "Other";
    populateModels();
    if (!matchingBrand) $("brandOther").value = trip.vehicle.brand;
    const matchingModel = [...$("model").options].some(option => option.value === trip.vehicle.model);
    if (trip.vehicle.model) {
      $("model").value = matchingModel ? trip.vehicle.model : "Other";
      if (!matchingModel) $("modelOther").value = trip.vehicle.model;
    }
  }
  updateOtherVehicleFields();
  $("travellerTotal").value = String(trip.travellers.total);
  $("adultCount").value = String(trip.travellers.adults);
  $("childrenCount").value = String(trip.travellers.children);
  $("seniorCount").value = String(trip.travellers.seniorCitizens);
  $("assistanceRequirements").value = trip.travellers.specialAssistance;
  $("tripStyle").value = trip.preferences.type;
  $("travelRequirements").value = trip.preferences.additionalRequirements;
  updateTravellerCountNote();
  currentTrip = null;
  $("tripFormFields").hidden = false;
  $("tripSummary").hidden = true;
  $("savedTripDetails").hidden = true;
  markAssistantContextStale();
  setActiveView("planner", true);
  $("pickup").focus();
}

function buildTripStoragePayload(report) {
  const trip = report.trip;
  if (!trip || !report.riskAnalysis) throw new Error("Completed trip and risk analysis are unavailable; trip was not saved.");
  return {
    id: tripDraftId,
    trip: {
      pickup: report.pickup,
      destination: report.dropoff,
      travelDate: trip.travelDate,
      departureTime: trip.departureTime,
      direction: trip.direction,
      vehicle: trip.vehicle,
      travellers: trip.travellers,
      preferences: trip.preferences
    },
    analysis: {
      status: "complete",
      route: report.route,
      weather: report.weather,
      humanProtection: report.humanProtection,
      vehicleProtection: report.vehicleProtection,
      journeyIntelligence: report.journeyIntelligence,
      riskAnalysis: report.riskAnalysis,
      scores: report.scores
    }
  };
}

async function saveSuccessfulAnalysis(report) {
  if (!tripDraftId) {
    if (!globalThis.crypto || typeof globalThis.crypto.randomUUID !== "function") {
      throw new Error("This browser cannot create a secure trip ID; the analysis is complete but was not saved.");
    }
    tripDraftId = globalThis.crypto.randomUUID();
    tripDraftSaved = false;
    tripSaveAttempted = false;
  }

  if (!tripDraftSaved && tripSaveAttempted) {
    const lookupResponse = await fetch(`/api/trips/${encodeURIComponent(tripDraftId)}`, {
      headers: { Accept: "application/json" }
    });
    if (lookupResponse.status === 404) {
      tripDraftSaved = false;
    } else {
      const lookup = await readTripApiResponse(lookupResponse, "Could not verify whether the earlier save succeeded.");
      if (!lookup.trip || lookup.trip.id !== tripDraftId) {
        throw new Error("Trip storage returned mismatched details while checking a previous save.");
      }
      tripDraftSaved = true;
    }
  }

  const payload = buildTripStoragePayload(report);
  const method = tripDraftSaved ? "PUT" : "POST";
  tripSaveAttempted = true;
  const request = () => fetch(tripDraftSaved
    ? `/api/trips/${encodeURIComponent(tripDraftId)}`
    : "/api/trips", {
    method: tripDraftSaved ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload)
  });
  let response = await request();

  if (response.status === 409 && method === "POST") {
    const existingResponse = await fetch(`/api/trips/${encodeURIComponent(tripDraftId)}`, {
      headers: { Accept: "application/json" }
    });
    if (existingResponse.ok) {
      const existing = await readTripApiResponse(existingResponse, "Could not verify an existing saved trip.");
      const sameTrip = existing.trip?.pickup === payload.trip.pickup
        && existing.trip?.destination === payload.trip.destination
        && existing.trip?.travelDate === payload.trip.travelDate
        && existing.trip?.direction === payload.trip.direction;
      if (sameTrip) {
        tripDraftSaved = true;
        response = await request();
      }
    }
  }

  const result = await readTripApiResponse(response, "The analysis completed, but this trip could not be saved.");
  if (!result.trip || result.trip.id !== tripDraftId) {
    throw new Error("Trip storage returned mismatched details after saving.");
  }
  tripDraftSaved = true;
  report.tripId = tripDraftId;
  report.createdAt = result.trip.createdAt;
  report.updatedAt = result.trip.updatedAt;
  await loadSavedTrips();
  await refreshNotificationCount();
}

document.querySelector("#tripsList").addEventListener("click", event => {
  const openButton = event.target.closest("button[data-trip-open]");
  if (openButton) {
    void openSavedTrip(openButton.dataset.tripOpen);
    return;
  }
  const deleteButton = event.target.closest("button[data-trip-delete]");
  if (deleteButton) void deleteSavedTrip(deleteButton.dataset.tripDelete);
});

document.querySelector("#savedTripDetailContent").addEventListener("click", event => {
  const editButton = event.target.closest("button[data-trip-edit]");
  if (!editButton) return;
  void openSavedTrip(editButton.dataset.tripEdit).then(savedTrip => {
    if (savedTrip) editSavedTrip(savedTrip);
  });
});

$("retrySavedTripsBtn").addEventListener("click", () => void loadSavedTrips());
$("closeSavedTripDetailsBtn").addEventListener("click", () => {
  $("savedTripDetails").hidden = true;
  selectedSavedTripId = null;
});

$("notificationBell").addEventListener("click", () => {
  setActiveView("notifications", true);
  void loadNotifications();
});
$("refreshNotificationsBtn").addEventListener("click", () => void loadNotifications());
document.querySelector(".notification-filter-row").addEventListener("click", event => {
  const button = event.target.closest("button[data-notification-filter]");
  if (!button) return;
  notificationFilter = button.dataset.notificationFilter;
  document.querySelectorAll("[data-notification-filter]").forEach(filterButton => {
    const selected = filterButton === button;
    filterButton.classList.toggle("is-selected", selected);
    filterButton.setAttribute("aria-pressed", String(selected));
  });
  void loadNotifications({ refresh: false });
});
$("remindersEnabled").addEventListener("change", async event => {
  const toggle = event.currentTarget;
  const requestedValue = toggle.checked;
  const previousValue = remindersEnabled;
  toggle.disabled = true;
  $("notificationsError").hidden = true;
  try {
    const response = await fetch("/api/notifications/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ remindersEnabled: requestedValue })
    });
    const payload = await readNotificationApiResponse(response, "Reminder preference could not be saved.");
    if (typeof payload.settings?.remindersEnabled !== "boolean") {
      throw new Error("The notification service returned an invalid reminder preference.");
    }
    updateReminderPreference(payload.settings.remindersEnabled);
    updateNotificationCount(payload.unreadCount);
    await loadNotifications({ refresh: false });
  } catch (error) {
    updateReminderPreference(previousValue);
    showNotificationError(error instanceof Error ? error.message : "Reminder preference could not be saved.");
  } finally {
    toggle.disabled = false;
  }
});
$("notificationList").addEventListener("click", async event => {
  const button = event.target.closest("button[data-notification-action]");
  if (!button) return;
  const action = button.dataset.notificationAction;
  const id = encodeURIComponent(button.dataset.notificationId);
  button.disabled = true;
  $("notificationsError").hidden = true;
  try {
    const response = await fetch(
      action === "read" ? `/api/notifications/${id}/read` : `/api/notifications/${id}`,
      { method: action === "read" ? "PATCH" : "DELETE", headers: { Accept: "application/json" } }
    );
    const payload = await readNotificationApiResponse(response, "Notification could not be updated.");
    if (!Number.isSafeInteger(payload.unreadCount)) throw new Error("The notification service returned an invalid unread count.");
    updateNotificationCount(payload.unreadCount);
    await loadNotifications({ refresh: false });
  } catch (error) {
    button.disabled = false;
    showNotificationError(error instanceof Error ? error.message : "Notification could not be updated.");
  }
});

function makeAssistantWelcomeMessage() {
  const message = document.createElement("article");
  message.className = "assistant-message assistant-message--assistant";
  const avatar = makeElement("span", "assistant-message-avatar", "✧");
  avatar.setAttribute("aria-hidden", "true");
  const content = makeElement("div", "assistant-message-content", "");
  content.append(
    makeElement("b", "", "Welcome to your trip safety assistant"),
    makeElement("p", "", "After a successful trip analysis, I can explain the returned forecast and your existing preparation findings. Forecasts are not observed road conditions.")
  );
  message.append(avatar, content);
  return message;
}

function setAssistantAvailability({ state, title, message, canAsk, showPlannerLink = false }) {
  const status = $("assistantContextStatus");
  status.classList.remove("assistant-context-status--ready", "assistant-context-status--warning", "assistant-context-status--error");
  if (state) status.classList.add(`assistant-context-status--${state}`);
  setText("assistantStatusTitle", title);
  setText("assistantStatusText", message);
  $("assistantReanalyzeLink").hidden = !showPlannerLink;
  $("assistantInput").disabled = !canAsk || assistantRequestInProgress;
  $("assistantSendButton").disabled = !canAsk || assistantRequestInProgress;
  document.querySelectorAll("[data-assistant-question]").forEach(button => {
    button.disabled = !canAsk || assistantRequestInProgress;
  });
}

async function refreshAssistantStatus() {
  if (!currentReport) {
    setAssistantAvailability({
      state: "warning",
      title: "Trip analysis required",
      message: "Analyze a trip to enable personalized questions. The assistant does not invent trip or forecast details.",
      canAsk: false,
      showPlannerLink: true
    });
    return;
  }
  if (assistantContextStale) {
    setAssistantAvailability({
      state: "warning",
      title: "Trip context is out of date",
      message: "Trip details have changed since the latest analysis. Re-analyze before asking for advice.",
      canAsk: false,
      showPlannerLink: true
    });
    return;
  }

  try {
    const response = await fetch("/api/health", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("The assistant backend returned an unexpected status.");
    const health = await response.json();
    if (health.status !== "ok") throw new Error("The assistant backend did not report a healthy status.");
    if (!health.bedrockConfigured || health.bedrockReady === false) {
      const missing = health.bedrock?.missing || [];
      const credentialStatus = health.bedrock?.credentialsStatus;
      const message = credentialStatus === "checking"
        ? "Checking the server's AWS credential provider. Refresh this page in a moment. No credentials are displayed."
        : missing.length
          ? `Missing server configuration: ${missing.join(", ")}. Set these on the backend; never place AWS credentials in browser code.`
          : "Bedrock prerequisites are not ready. Check the server configuration and AWS SDK credential provider setup.";
      setAssistantAvailability({
        state: "warning",
        title: credentialStatus === "unavailable" ? "AWS credentials unavailable" : "Amazon Bedrock is not ready",
        message: `${message} Model access and permission are verified only by a real invocation.`,
        canAsk: true
      });
      return;
    }
    setAssistantAvailability({
      state: "ready",
      title: "Latest trip analysis is ready",
      message: `Using ${currentReport.trip.startingLocation} → ${currentReport.trip.destination} · ${currentReport.trip.travelDate}. The configured Bedrock service is checked when you send a question.`,
      canAsk: true
    });
  } catch {
    setAssistantAvailability({
      state: "error",
      title: "Assistant backend unavailable",
      message: "Start the FrostGuard server with npm run dev. No sample AI response is provided while the backend is unreachable.",
      canAsk: Boolean(currentReport)
    });
  }
}

function buildAssistantTripContext(report) {
  const { trip, route, weather, humanProtection, vehicleProtection, journeyIntelligence, riskAnalysis } = report;
  const compactFinding = value => value.replace(/\s+/g, " ").trim().slice(0, 180);
  const groupFindings = humanProtection.groups.flatMap(group =>
    group.recommendations.slice(0, 4).map(item => compactFinding(`${group.label} (${group.count}): ${item.label} — ${item.recommendation}`))
  );
  const humanFindings = [
    ...groupFindings,
    ...humanProtection.weatherAdvice.slice(0, 5).map(item => compactFinding(`${item.title}: ${item.evidence} ${item.detail}`))
  ].slice(0, 12);
  const vehicleFindings = [
    ...vehicleProtection.recommendations.slice(0, 8).map(item => compactFinding(`${item.title}: ${item.action}`)),
    ...vehicleProtection.weatherAdvice.slice(0, 4).map(item => compactFinding(`${item.title}: ${item.evidence} ${item.detail}`))
  ].slice(0, 12);
  const journeyFindings = journeyIntelligence.weatherConcerns
    .slice(0, 10)
    .map(item => compactFinding(`${item.title}: ${item.evidence} ${item.detail}`));
  const riskFindings = riskAnalysis ? [
    compactFinding(`Overall ${riskAnalysis.overall.statusLabel}: ${riskAnalysis.overall.summary}`),
    ...riskAnalysis.categories.map(category => compactFinding(
      `${category.title}: ${category.statusLabel}; ${category.triggers.map(item => `${item.title}: ${item.evidence}`).join("; ") || category.summary}`
    ))
  ] : ["Risk analysis unavailable; analyze the current trip for rule-based findings."];

  return {
    trip: {
      origin: trip.startingLocation,
      destination: trip.destination,
      date: trip.travelDate,
      departureTime: trip.departureTime,
      direction: trip.direction
    },
    route: {
      distanceKm: route.km,
      durationHours: route.hours,
      outbound: {
        distanceKm: route.outbound.km,
        durationHours: route.outbound.hours
      },
      returning: route.returning ? {
        distanceKm: route.returning.km,
        durationHours: route.returning.hours
      } : null
    },
    travellers: {
      total: trip.travellers.total,
      adults: trip.travellers.adults,
      children: trip.travellers.children,
      seniorCitizens: trip.travellers.seniorCitizens
    },
    vehicle: {
      type: trip.vehicle.typeLabel,
      fuelType: trip.vehicle.fuelType
    },
    forecast: {
      destination: weather.destination || trip.destination,
      date: weather.selectedForecast.date,
      units: {
        temperature: weather.units.temperature,
        windSpeed: weather.units.windSpeed,
        precipitation: weather.units.precipitation,
        visibility: weather.units.visibility
      },
      minimumTemperature: weather.selectedForecast.min,
      maximumTemperature: weather.selectedForecast.max,
      feelsLike: weather.selectedHour.feelsLike,
      weatherCode: weather.selectedForecast.code,
      weatherCondition: weatherCodes[weather.selectedForecast.code] || null,
      rainProbability: weather.selectedForecast.rainProbability,
      precipitation: weather.selectedForecast.precipitation,
      maximumWindSpeed: weather.selectedForecast.windMax,
      departureWindSpeed: weather.selectedHour.windSpeed,
      visibility: weather.selectedHour.visibility
    },
    findings: {
      human: humanFindings,
      vehicle: vehicleFindings,
      journey: journeyFindings,
      risk: riskFindings.slice(0, 6),
      missingData: journeyIntelligence.dataWarnings.slice(0, 12)
    }
  };
}

function appendAssistantMessage(role, text) {
  const message = document.createElement("article");
  message.className = `assistant-message assistant-message--${role}`;
  const avatarText = role === "user" ? "You" : role === "error" ? "!" : "✧";
  const avatar = makeElement("span", "assistant-message-avatar", avatarText);
  avatar.setAttribute("aria-hidden", "true");
  const content = makeElement("div", "assistant-message-content", "");
  const label = role === "user" ? "You" : role === "error" ? "Assistant unavailable" : "FrostGuard Safety Assistant";
  content.append(makeElement("b", "", label), makeElement("p", "", text));
  message.append(avatar, content);
  $("assistantConversation").append(message);
  const conversation = $("assistantConversation");
  while (conversation.children.length > 51) conversation.removeChild(conversation.children[1]);
  conversation.scrollTop = conversation.scrollHeight;
}

function clearAssistantConversation() {
  assistantConversation.length = 0;
  $("assistantConversation").replaceChildren(makeAssistantWelcomeMessage());
  $("assistantRequestError").hidden = true;
  $("assistantRequestError").textContent = "";
}

async function sendAssistantQuestion(value) {
  const question = value.trim();
  if (!question || assistantRequestInProgress) return;
  if (!currentReport || assistantContextStale) {
    appendAssistantMessage("error", "Analyze or re-analyze a trip before asking a personalized question.");
    return;
  }

  $("assistantRequestError").hidden = true;
  $("assistantRequestError").textContent = "";
  appendAssistantMessage("user", question);
  $("assistantInput").value = "";
  assistantRequestInProgress = true;
  $("assistantLoading").hidden = false;
  const requestReport = currentReport;
  setText("assistantSendLabel", "Sending…");
  setAssistantAvailability({
    state: "ready",
    title: "Preparing a trip-grounded answer",
    message: "Your question and the minimum trip context are being sent to the configured backend.",
    canAsk: true
  });

  try {
    const tripContext = buildAssistantTripContext(requestReport);
    const response = await fetch("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        question,
        history: assistantConversation.slice(-8).map(message => ({
          ...message,
          content: message.content.slice(0, 900)
        })),
        tripContext
      })
    });
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("The assistant backend returned an unreadable response. Please try again.");
    }
    if (!response.ok) {
      throw new Error(typeof result.error?.message === "string"
        ? result.error.message
        : "The assistant service could not complete the request.");
    }
    if (typeof result.answer !== "string" || !result.answer.trim()) {
      throw new Error("The assistant service returned no answer. Please try again.");
    }
    if (currentReport !== requestReport || assistantContextStale) {
      throw new Error("Trip details changed while the assistant was responding. Re-analyze the trip before asking again.");
    }
    appendAssistantMessage("assistant", result.answer.trim());
    assistantConversation.push({ role: "user", content: question });
    assistantConversation.push({ role: "assistant", content: result.answer.trim() });
    if (assistantConversation.length > 8) assistantConversation.splice(0, assistantConversation.length - 8);
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "The assistant request failed. Check the backend and try again.";
    $("assistantRequestError").textContent = message;
    $("assistantRequestError").hidden = false;
    appendAssistantMessage("error", message);
  } finally {
    assistantRequestInProgress = false;
    $("assistantLoading").hidden = true;
    setText("assistantSendLabel", "Send question");
    void refreshAssistantStatus();
  }
}

function markAssistantContextStale() {
  if (currentReport) {
    assistantContextStale = true;
    $("riskStaleNotice").hidden = false;
  }
}

document.querySelectorAll("[data-assistant-question]").forEach(button => {
  button.addEventListener("click", () => {
    void sendAssistantQuestion(button.dataset.assistantQuestion || "");
  });
});
$("assistantForm").addEventListener("submit", event => {
  event.preventDefault();
  void sendAssistantQuestion($("assistantInput").value);
});

function resetTripPlanner() {
  markAssistantContextStale();
  tripDraftId = null;
  tripDraftSaved = false;
  tripSaveAttempted = false;
  $("tripForm").reset();
  $("travelDate").value = localDateValue();
  $("travelDate").min = localDateValue();
  populateBrands();
  currentTrip = null;
  $("tripFormFields").hidden = false;
  $("tripSummary").hidden = true;
  $("tripSummaryError").hidden = true;
  $("tripAnalysisStatus").hidden = true;
  $("tripStorageAlert").hidden = true;
  clearTripFormErrors();
  updateTravellerCountNote();
}

$("tripForm").addEventListener("input", () => {
  markAssistantContextStale();
  clearTripFormErrors();
});
$("tripForm").addEventListener("change", () => {
  markAssistantContextStale();
  clearTripFormErrors();
});
$("tripForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!$("tripSummary").hidden) return;

  const errors = validateTripForm();
  if (errors.length) {
    showTripFormErrors(errors);
    return;
  }

  clearTripFormErrors();
  currentTrip = collectTripDetails();
  displayTripSummary(currentTrip);
  $("tripSummaryError").hidden = true;
  $("tripAnalysisStatus").hidden = true;
  $("tripFormFields").hidden = true;
  $("tripSummary").hidden = false;
  $("tripSummaryTitle").setAttribute("tabindex", "-1");
  $("tripSummaryTitle").focus();
});

$("editTripBtn").addEventListener("click", () => {
  markAssistantContextStale();
  currentTrip = null;
  $("tripSummary").hidden = true;
  $("tripFormFields").hidden = false;
  $("tripSummaryError").hidden = true;
  $("tripAnalysisStatus").hidden = true;
  $("pickup").focus();
});

async function analyzeCurrentTrip() {
  if (!currentTrip) return;
  const replacingAnalysis = Boolean(currentReport);
  const tripInput = currentTrip;
  const analyzeButton = $("analyzeTripBtn");
  const editButton = $("editTripBtn");
  const status = $("tripAnalysisStatus");
  const error = $("tripSummaryError");
  analyzeButton.disabled = true;
  editButton.disabled = true;
  $("tripSummary").setAttribute("aria-busy", "true");
  analyzeButton.textContent = "Analyzing trip…";
  error.hidden = true;
  error.textContent = "";
  $("tripStorageAlert").hidden = true;
  status.textContent = "Finding the trip locations…";
  status.hidden = false;
  $("analysisSuccess").hidden = true;

  try {
    const [start, destination] = await Promise.all([
      geocode(tripInput.startingLocation),
      geocode(tripInput.destination)
    ]);
    if (start.lat === destination.lat && start.lon === destination.lon) {
      throw new Error("Starting location and destination resolve to the same place. Enter a different destination.");
    }

    status.textContent = "Loading current model conditions and the forecast for your exact travel date…";
    const weather = await getWeather(destination, tripInput.travelDate, tripInput.departureTime);
    status.textContent = `Weather loaded for ${weather.date}. Requesting the OSRM route estimate…`;
    const route = await getRoute(start, destination, tripInput.direction);
    const scores = scoreForWeather(weather);
    const trip = {
      ...tripInput,
      startingLocation: start.name,
      destination: destination.name
    };
    const { type, typeLabel, fuelType, brand, model } = trip.vehicle;
    const { total: travellerTotal } = trip.travellers;
    const style = trip.preferences.type;
    const humanTips = humanAdvice(weather, travellerTotal, style);
    const vehicleTips = vehicleAdvice(weather, fuelType, type);

    $("results").classList.remove("hidden");
    const directionLabel = trip.direction === "round-trip" ? "round trip" : "one way";
    setText("resultTitle", `${start.name.split(",")[0]} to ${destination.name.split(",")[0]}`);
    setText("routeSummary", `${style} · ${trip.travelDate} · Departs ${trip.departureTime} · ${directionLabel} · ${typeLabel} (${fuelType})`);
    setScore("human", scores.human);
    setScore("vehicle", scores.vehicle);
    setScore("route", scores.route);
    setText("humanSummary", riskLabel(scores.human));
    setText("vehicleSummary", riskLabel(scores.vehicle));
    setText("routeRiskSummary", riskLabel(scores.route));
    renderWeatherIntelligence(weather, destination.name);
    setText("routeFrom", start.name);
    setText("routeTo", destination.name);
    setText("distance", `${route.km.toLocaleString()} km`);
    setText("duration", fmtDuration(route.hours));
    const routeNote = route.direction === "round-trip"
      ? `Indicative OSRM round-trip total: outbound ${route.outbound.km.toLocaleString()} km / ${fmtDuration(route.outbound.hours)}, return ${route.returning.km.toLocaleString()} km / ${fmtDuration(route.returning.hours)}. No live traffic, road closures, surface ice, or local advisories are included.`
      : "Indicative one-way driving estimate via OSRM. It does not include live traffic, road closures, surface ice, mountain pass status, or official advisories.";
    setText("routeNote", routeNote);
    addTips($("humanTips"), humanTips);
    addTips($("vehicleTips"), vehicleTips);

    currentReport = {
      pickup: start.name,
      dropoff: destination.name,
      date: trip.travelDate,
      departureTime: trip.departureTime,
      direction: trip.direction,
      vehicle: [brand, model].filter(Boolean).join(" "),
      type,
      typeLabel,
      fuel: fuelType,
      travellers: `${trip.travellers.total}`,
      style,
      trip,
      weather,
      route,
      scores,
      humanTips,
      vehicleTips,
      humanProtection: buildHumanProtectionPlan(trip, weather),
      vehicleProtection: buildVehicleProtectionPlan(trip, weather),
      journeyIntelligence: buildJourneyIntelligencePlan(trip, route, weather)
    };
    assistantContextStale = false;
    $("riskStaleNotice").hidden = true;
    if (replacingAnalysis) clearAssistantConversation();
    renderHumanProtection(currentReport.humanProtection);
    renderVehicleProtection(currentReport.vehicleProtection);
    renderJourneyIntelligence(currentReport.journeyIntelligence);
    refreshRiskAnalysis();
    let storageStatus = "Saved to My Trips.";
    try {
      await saveSuccessfulAnalysis(currentReport);
    } catch (storageError) {
      const message = storageError instanceof Error
        ? storageError.message
        : "Trip storage could not confirm the save.";
      $("tripStorageAlert").textContent = `Analysis completed, but trip storage could not be confirmed: ${message} Check My Trips before retrying.`;
      $("tripStorageAlert").hidden = false;
      storageStatus = "Trip storage could not confirm the save.";
    }
    updateDashboardForReport({
      pickup: start.name,
      dropoff: destination.name,
      date: trip.travelDate,
      departureTime: trip.departureTime,
      direction: trip.direction,
      type: typeLabel,
      fuel: fuelType,
      trip,
      weather,
      route,
      scores
    });
    status.hidden = true;
    setText("analysisSuccess", `Analysis complete for ${start.name.split(",")[0]} to ${destination.name.split(",")[0]}. Forecast date ${weather.date} and ${directionLabel} route estimate loaded. ${storageStatus}`);
    $("analysisSuccess").hidden = false;
    setActiveView("journey", true);
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (errorValue) {
    error.textContent = errorValue instanceof Error
      ? errorValue.message
      : "Trip analysis could not be completed. Check your connection and try again.";
    error.hidden = false;
    status.hidden = true;
  } finally {
    analyzeButton.disabled = false;
    editButton.disabled = false;
    analyzeButton.innerHTML = 'Analyze My Trip <span aria-hidden="true">→</span>';
    $("tripSummary").removeAttribute("aria-busy");
  }
}

$("analyzeTripBtn").addEventListener("click", analyzeCurrentTrip);

$("downloadBtn").addEventListener("click",()=>{
  if(!currentReport)return;
  const r=currentReport,w=r.weather,trip=r.trip,humanPlan=r.humanProtection,vehiclePlan=r.vehicleProtection,journeyPlan=r.journeyIntelligence;
  const direction = r.direction === "round-trip" ? "Round trip" : "One way";
  const lines=[
    "FROSTGUARD 360 — WINTER TRAVEL SAFETY REPORT",
    "============================================",
    `Route: ${r.pickup} → ${r.dropoff}`,
    `Journey type: ${direction}`,
    `Travel date: ${r.date} | Preferred departure: ${r.departureTime}`,
    `Trip preference: ${r.style}`,
    `Vehicle: ${r.vehicle||r.typeLabel} | Category: ${r.typeLabel} | Fuel / power: ${r.fuel}`,
    `Travellers: ${countPhrase(trip.travellers.total, "traveller", "travellers")} total (${countPhrase(trip.travellers.adults, "adult")}, ${countPhrase(trip.travellers.children, "child", "children")}, ${countPhrase(trip.travellers.seniorCitizens, "senior citizen", "senior citizens")})`,
    `Special assistance requirements: ${trip.travellers.specialAssistance || "None entered"}`,
    `Additional travel requirements: ${trip.preferences.additionalRequirements || "None entered"}`,
    "",
    "DESTINATION WEATHER",
    `API destination: ${w.destination}`,
    `Current model conditions (${w.current.time || "timestamp not provided"}${w.timezoneAbbreviation ? ` ${w.timezoneAbbreviation}` : ""}): ${formatWeatherValue(w.current.temperature, w.units.temperature)} | feels like ${formatWeatherValue(w.current.feelsLike, w.units.temperature)} | ${weatherCodes[w.current.code] || "condition not provided"}`,
    `Current humidity: ${formatWeatherValue(w.current.humidity, "%")} | Wind: ${formatWeatherValue(w.current.windSpeed, w.units.windSpeed)} ${formatWeatherDirection(w.current.windDirection)} | Precipitation: ${formatWeatherValue(w.current.precipitation, w.units.precipitation, 1)} | Sea-level pressure: ${formatWeatherValue(w.current.pressure, w.units.pressure, 1)}`,
    `Selected-date forecast: ${weatherCodes[w.selectedForecast.code] || "condition not provided"} | ${w.selectedForecast.date} low ${formatWeatherValue(w.selectedForecast.min, w.units.temperature)} / high ${formatWeatherValue(w.selectedForecast.max, w.units.temperature)}`,
    `Selected-date rain probability: ${formatWeatherValue(w.selectedForecast.rainProbability, "%")} | Wind max: ${formatWeatherValue(w.selectedForecast.windMax, w.units.windSpeed)} | Precipitation: ${formatWeatherValue(w.selectedForecast.precipitation, w.units.precipitation, 1)}`,
    `Forecast visibility: ${numericValue(w.selectedHour.visibility) === null ? "Not provided" : `${(w.selectedHour.visibility / 1000).toFixed(1)} km`} at ${w.forecastTime.slice(11,16)} destination local time (not observed road visibility or estimated arrival weather)`,
    `Travel-date sunrise / sunset: ${w.selectedForecast.sunrise ? w.selectedForecast.sunrise.slice(11,16) : "Not provided"} / ${w.selectedForecast.sunset ? w.selectedForecast.sunset.slice(11,16) : "Not provided"} destination local time`,
    `Available daily forecast dates: ${w.forecasts[0].date} through ${w.forecasts[w.forecasts.length - 1].date} (${w.forecasts.length} days)`,
    "",
    "SAFETY INDICATORS (ILLUSTRATIVE, NOT CERTIFIED)",
    `Human preparation: ${r.scores.human}/100`,
    `Vehicle preparation: ${r.scores.vehicle}/100`,
    `Weather/route indicator: ${r.scores.route}/100`,
    "",
    "HUMAN WINTER CARE",
    ...r.humanTips.flatMap((t,i)=>[`${i+1}. ${t[0]}`,`   ${t[1]}`]),
    ...(humanPlan ? [
      "",
      "PERSONALIZED HUMAN PROTECTION",
      `Trip: ${humanPlan.route} | ${humanPlan.date} | Forecast location: ${humanPlan.destination}`,
      `Selected-date low / high: ${formatWeatherValue(w.selectedForecast.min, w.units.temperature)} / ${formatWeatherValue(w.selectedForecast.max, w.units.temperature)} | Departure feels-like: ${formatWeatherValue(w.selectedHour.feelsLike, w.units.temperature)}`,
      ...humanPlan.groups.flatMap(group => [
        `${group.label} (${countPhrase(group.count, group.singular)}):`,
        ...group.recommendations.flatMap(item => [`- ${item.label}: ${item.recommendation}`, `  Why: ${item.reason}`])
      ]),
      "",
      "COLD-WEATHER SAFETY GUIDANCE",
      ...humanPlan.guidance.flatMap(item => [`- ${item.title}`, `  ${item.detail}`]),
      "",
      "WEATHER-AWARE PREPARATION (RULE-BASED, NOT OFFICIAL ALERTS)",
      ...humanPlan.weatherAdvice.flatMap(item => [
        `- ${item.title}: ${item.state}`,
        `  Evidence: ${item.evidence}`,
        `  Advice: ${item.detail}`
      ]),
      "Forecast visibility is not actual observed road visibility.",
      "",
      "EMERGENCY PREPAREDNESS CHECKLIST (PAGE SESSION ONLY)",
      ...humanPlan.checklist.map(item => `- [${item.completed ? "x" : " "}] ${item.label}`)
    ] : []),
    "",
    "VEHICLE READINESS",
    ...r.vehicleTips.flatMap((t,i)=>[`${i+1}. ${t[0]}`,`   ${t[1]}`]),
    ...(vehiclePlan ? [
      "",
      "PERSONALIZED VEHICLE PROTECTION",
      `Trip: ${vehiclePlan.route} | ${vehiclePlan.date} | Forecast destination: ${vehiclePlan.destination}`,
      `Vehicle: ${vehiclePlan.vehicle.typeLabel || vehiclePlan.vehicle.type} | Fuel / power: ${vehiclePlan.vehicle.fuelType || "Not provided"} | Brand/model: ${[vehiclePlan.vehicle.brand, vehiclePlan.vehicle.model].filter(Boolean).join(" ") || "Not provided"}`,
      `Selected-date low / high: ${formatWeatherValue(w.selectedForecast.min, w.units.temperature)} / ${formatWeatherValue(w.selectedForecast.max, w.units.temperature)} | Departure feels-like: ${formatWeatherValue(w.selectedHour.feelsLike, w.units.temperature)} | Condition: ${weatherCodes[w.selectedForecast.code] || "Not provided"}`,
      "",
      "FUEL-SPECIFIC RECOMMENDATIONS",
      ...vehiclePlan.recommendations.flatMap(item => [`- ${item.title}: ${item.action}`, `  Why: ${item.reason}`]),
      "",
      "WEATHER-BASED VEHICLE ADVICE",
      ...vehiclePlan.weatherAdvice.flatMap(item => [
        `- ${item.title}: ${item.state}`,
        `  Evidence: ${item.evidence}`,
        `  Advice: ${item.detail}`
      ]),
      "",
      "WINTER EMERGENCY KIT",
      ...vehiclePlan.emergencyKit.map(item => `- ${item.label}: ${item.detail}`),
      vehiclePlan.kitAdaptation,
      "",
      "VEHICLE READINESS CHECKLIST (PAGE SESSION ONLY)",
      ...vehiclePlan.checklist.map(item => `- [${!item.applicable ? "N/A" : item.completed ? "x" : " "}] ${item.label}`),
      "",
      "VEHICLE SAFETY WARNINGS",
      ...vehiclePlan.warnings.flatMap(item => [`- ${item.title}`, `  ${item.detail}`])
    ] : []),
    ...(journeyPlan ? [
      "",
      "JOURNEY & FOG SAFETY INTELLIGENCE",
      `Route: ${journeyPlan.route.start} → ${journeyPlan.route.destination} | ${journeyPlan.route.direction} | ${journeyPlan.route.date} at ${journeyPlan.route.departureTime}`,
      `OSRM estimate: ${journeyPlan.route.distanceKm.toLocaleString()} km | ${fmtDuration(journeyPlan.route.durationHours)}. Estimated routing only; no live traffic or road status.`,
      ...(journeyPlan.route.returning ? [
        `Outbound leg: ${journeyPlan.route.outbound.km.toLocaleString()} km | ${fmtDuration(journeyPlan.route.outbound.hours)}`,
        `Return leg: ${journeyPlan.route.returning.km.toLocaleString()} km | ${fmtDuration(journeyPlan.route.returning.hours)}`
      ] : []),
      `Forecast destination: ${journeyPlan.destination}`,
      `Visibility: ${journeyPlan.visibility.value === null ? "Not provided" : `${formatWeatherValue(journeyPlan.visibility.value, w.units.visibility)} (${(journeyPlan.visibility.value / 1000).toFixed(1)} km)`} | ${journeyPlan.visibility.label} | ${journeyPlan.visibility.threshold}`,
      `Visibility limitation: Model-based forecast at the destination and selected departure hour; not observed road visibility or real-time fog detection.`,
      "",
      "SELECTED-DATE WEATHER SUMMARY",
      ...journeyPlan.weatherSummary.map(item => `- ${item.label}: ${item.value}`),
      "",
      `Journey readiness: ${journeyPlan.readinessStatus}`,
      journeyPlan.readinessSummary,
      "",
      "TRIGGERED WEATHER CONCERNS (PROTOTYPE RULES, NOT OFFICIAL ALERTS)",
      ...(journeyPlan.weatherConcerns.length
        ? journeyPlan.weatherConcerns.flatMap(item => [`- ${item.title}: ${item.state}`, `  Evidence: ${item.evidence}`, `  Preparation: ${item.detail}`])
        : ["- No configured thresholds were triggered by the returned values. This is not an all-clear."]),
      "",
      "MISSING WEATHER DATA",
      ...(journeyPlan.dataWarnings.length ? journeyPlan.dataWarnings.map(item => `- ${item}`) : ["- No required Journey Intelligence weather fields were missing."]),
      "",
      "FOG AND WINTER DRIVING PREPARATION",
      ...journeyPlan.drivingTips.flatMap(item => [`- ${item.title}`, `  ${item.detail}`]),
      journeyPlan.railwayStatus
    ] : []),
    ...(r.riskAnalysis
      ? ["", ...window.FrostGuardRiskAnalysis.formatReportLines(r.riskAnalysis)]
      : ["", "TRANSPARENT RULE-BASED WINTER TRAVEL RISK ANALYSIS", "Risk analysis is unavailable; analyze the trip to calculate findings."]),
    "",
    "ROUTE NOTE",
    `Indicative ${direction.toLowerCase()} total: ${r.route.km} km | Estimated driving time: ${fmtDuration(r.route.hours)}`,
    ...(r.route.returning ? [
      `Outbound: ${r.route.outbound.km} km | ${fmtDuration(r.route.outbound.hours)}`,
      `Return: ${r.route.returning.km} km | ${fmtDuration(r.route.returning.hours)}`
    ] : []),
    "OSRM route estimate does not include live traffic, road closures, surface ice or official advisories.",
    "",
    "IMPORTANT",
    "This prototype is not a medical, mechanical or emergency service. Follow official weather, traffic and emergency advisories. Consult qualified professionals for medical or vehicle-specific concerns.",
    "Weather source: Open-Meteo | Route estimate: OSRM"
  ];
  const blob=new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="FrostGuard360-Trip-Safety-Report.txt";a.setAttribute("aria-hidden","true");
  a.style.position="fixed";a.style.left="-9999px";a.style.top="0";
  document.body.append(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
});

void refreshAssistantStatus();
if (window.location.hash === "#notifications") void loadNotifications();
else void refreshNotificationCount();
