const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_ANALYSIS_BYTES = 28 * 1024;
const RISK_LEVELS = new Set(["low", "moderate", "high", "critical", "incomplete", "unavailable"]);
const RISK_CATEGORY_IDS = ["weather", "visibility", "human", "vehicle", "journey"];

export class TripRequestError extends Error {
  constructor(message, code = "INVALID_TRIP") {
    super(message);
    this.name = "TripRequestError";
    this.code = code;
  }
}

export class TripConflictError extends Error {
  constructor(message = "A trip with this ID already exists.") {
    super(message);
    this.name = "TripConflictError";
    this.code = "TRIP_CONFLICT";
  }
}

function objectValue(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TripRequestError(`${label} must be an object.`);
  }
  return value;
}

function stringValue(value, label, maxLength, { allowEmpty = false } = {}) {
  if (typeof value !== "string") {
    throw new TripRequestError(`${label} must be text.`);
  }
  const normalized = value.trim();
  if ((!allowEmpty && !normalized) || normalized.length > maxLength) {
    throw new TripRequestError(`${label} must contain ${allowEmpty ? "no more than" : "1 to"} ${maxLength} characters.`);
  }
  return normalized;
}

function countValue(value, label, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum || value > 10000) {
    throw new TripRequestError(`${label} must be a whole number from ${minimum} to 10000.`);
  }
  return value;
}

function nullableNumber(value, label, { minimum = -1000000, maximum = 1000000 } = {}) {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum) {
    throw new TripRequestError(`${label} must be a valid number or null.`);
  }
  return value;
}

function tripDate(value, label = "Travel date") {
  const normalized = stringValue(value, label, 10);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? new Date(`${normalized}T00:00:00Z`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== normalized) {
    throw new TripRequestError(`${label} must use YYYY-MM-DD.`);
  }
  return normalized;
}

function tripTime(value) {
  const normalized = stringValue(value, "Departure time", 5);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(normalized)) {
    throw new TripRequestError("Departure time must use HH:MM.");
  }
  return normalized;
}

export function validateTripId(value) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new TripRequestError("Trip ID is invalid.");
  }
  return value.toLowerCase();
}

function validateRoute(value, direction) {
  const route = objectValue(value, "Route analysis");
  if (route.direction !== direction) {
    throw new TripRequestError("Route direction must match the trip direction.");
  }
  const leg = (value, label) => {
    const result = objectValue(value, label);
    return {
      km: nullableNumber(result.km, `${label} distance`, { minimum: 0, maximum: 2000000 }),
      hours: nullableNumber(result.hours, `${label} duration`, { minimum: 0, maximum: 100000 })
    };
  };
  const outbound = leg(route.outbound, "Outbound route");
  const returning = route.returning === null ? null : leg(route.returning, "Return route");
  if ((direction === "round-trip") !== Boolean(returning)) {
    throw new TripRequestError("Return-route data must match the selected journey type.");
  }
  return {
    km: nullableNumber(route.km, "Total route distance", { minimum: 0, maximum: 2000000 }),
    hours: nullableNumber(route.hours, "Total route duration", { minimum: 0, maximum: 100000 }),
    direction,
    outbound,
    returning
  };
}

function validateAnalysis(value, date, direction) {
  const analysis = objectValue(value, "Analysis");
  if (analysis.status !== "complete") {
    throw new TripRequestError("Only a completed trip analysis can be saved.");
  }

  const route = validateRoute(analysis.route, direction);
  const weather = objectValue(analysis.weather, "Weather analysis");
  const units = objectValue(weather.units, "Weather units");
  const selectedForecast = objectValue(weather.selectedForecast, "Selected-date forecast");
  const selectedHour = objectValue(weather.selectedHour, "Selected-hour forecast");
  if (tripDate(selectedForecast.date, "Forecast date") !== date) {
    throw new TripRequestError("Forecast date must match the trip date.");
  }

  const parsedWeather = {
    ...weather,
    units: {
      temperature: stringValue(units.temperature, "Temperature unit", 16),
      windSpeed: stringValue(units.windSpeed, "Wind-speed unit", 16),
      precipitation: stringValue(units.precipitation, "Precipitation unit", 16),
      visibility: stringValue(units.visibility, "Visibility unit", 16)
    },
    selectedForecast: {
      ...selectedForecast,
      date,
      min: nullableNumber(selectedForecast.min, "Minimum temperature"),
      max: nullableNumber(selectedForecast.max, "Maximum temperature"),
      code: nullableNumber(selectedForecast.code, "Weather code", { minimum: 0, maximum: 999 }),
      rainProbability: nullableNumber(selectedForecast.rainProbability, "Rain probability", { minimum: 0, maximum: 100 }),
      precipitation: nullableNumber(selectedForecast.precipitation, "Precipitation", { minimum: 0, maximum: 100000 }),
      windMax: nullableNumber(selectedForecast.windMax, "Maximum wind speed", { minimum: 0, maximum: 10000 })
    },
    selectedHour: {
      ...selectedHour,
      feelsLike: nullableNumber(selectedHour.feelsLike, "Feels-like temperature"),
      visibility: nullableNumber(selectedHour.visibility, "Forecast visibility", { minimum: 0, maximum: 10000000 }),
      windSpeed: nullableNumber(selectedHour.windSpeed, "Departure wind speed", { minimum: 0, maximum: 10000 })
    }
  };

  const riskAnalysis = objectValue(analysis.riskAnalysis, "Risk analysis");
  const overall = objectValue(riskAnalysis.overall, "Overall risk analysis");
  if (!RISK_LEVELS.has(overall.level)) {
    throw new TripRequestError("Overall risk level is invalid.");
  }
  stringValue(overall.statusLabel, "Overall risk label", 80);
  stringValue(overall.summary, "Overall risk summary", 1200);
  if (!Array.isArray(riskAnalysis.categories)
    || riskAnalysis.categories.length !== RISK_CATEGORY_IDS.length
    || riskAnalysis.categories.some((category, index) => {
      const item = objectValue(category, "Risk category");
      return item.id !== RISK_CATEGORY_IDS[index]
        || !RISK_LEVELS.has(item.level)
        || !Array.isArray(item.triggers)
        || !Array.isArray(item.observed)
        || !Array.isArray(item.missing);
    })) {
    throw new TripRequestError("Risk categories are incomplete or invalid.");
  }

  const parsed = {
    status: "complete",
    route,
    weather: parsedWeather,
    humanProtection: objectValue(analysis.humanProtection, "Human Protection analysis"),
    vehicleProtection: objectValue(analysis.vehicleProtection, "Vehicle Protection analysis"),
    journeyIntelligence: objectValue(analysis.journeyIntelligence, "Journey Intelligence analysis"),
    riskAnalysis,
    scores: objectValue(analysis.scores, "Trip indicators")
  };
  if (Buffer.byteLength(JSON.stringify(parsed), "utf8") > MAX_ANALYSIS_BYTES) {
    throw new TripRequestError("Trip analysis is too large to save.");
  }
  return parsed;
}

export function validateTripPayload(value, expectedId = null) {
  const body = objectValue(value, "Request body");
  const id = validateTripId(expectedId || body.id);
  if (expectedId && body.id !== undefined && validateTripId(body.id) !== id) {
    throw new TripRequestError("Trip ID in the request must match the URL.");
  }

  const trip = objectValue(body.trip, "Trip details");
  const vehicle = objectValue(trip.vehicle, "Vehicle details");
  const travellers = objectValue(trip.travellers, "Traveller counts");
  const preferences = objectValue(trip.preferences, "Trip preferences");
  const direction = stringValue(trip.direction, "Journey direction", 20);
  if (!["one-way", "round-trip"].includes(direction)) {
    throw new TripRequestError("Journey direction must be one-way or round-trip.");
  }

  const parsedTravellers = {
    total: countValue(travellers.total, "Total travellers", 1),
    adults: countValue(travellers.adults, "Adult count"),
    children: countValue(travellers.children, "Child count"),
    seniorCitizens: countValue(travellers.seniorCitizens, "Senior citizen count"),
    specialAssistance: stringValue(travellers.specialAssistance ?? "", "Special assistance", 500, { allowEmpty: true })
  };
  if (parsedTravellers.adults + parsedTravellers.children + parsedTravellers.seniorCitizens !== parsedTravellers.total) {
    throw new TripRequestError("Traveller categories must add up to the total.");
  }

  const date = tripDate(trip.travelDate);
  const parsedTrip = {
    pickup: stringValue(trip.pickup, "Pickup location", 120),
    destination: stringValue(trip.destination, "Destination", 120),
    travelDate: date,
    departureTime: tripTime(trip.departureTime),
    direction,
    vehicle: {
      type: stringValue(vehicle.type, "Vehicle type", 60),
      typeLabel: stringValue(vehicle.typeLabel ?? vehicle.type, "Vehicle type label", 60),
      fuelType: stringValue(vehicle.fuelType, "Fuel type", 30),
      brand: stringValue(vehicle.brand ?? "", "Vehicle brand", 80, { allowEmpty: true }),
      model: stringValue(vehicle.model ?? "", "Vehicle model", 80, { allowEmpty: true })
    },
    travellers: parsedTravellers,
    preferences: {
      type: stringValue(preferences.type, "Trip preference", 80),
      additionalRequirements: stringValue(preferences.additionalRequirements ?? "", "Additional requirements", 500, { allowEmpty: true })
    }
  };

  return {
    id,
    trip: parsedTrip,
    analysis: validateAnalysis(body.analysis, date, direction)
  };
}
