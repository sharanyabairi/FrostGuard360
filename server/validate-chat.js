const MAX_CONTEXT_CHARS = 10000;
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_CHARS = 900;

export class RequestValidationError extends Error {
  constructor(message, code = "INVALID_REQUEST") {
    super(message);
    this.name = "RequestValidationError";
    this.code = code;
  }
}

function objectValue(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestValidationError(`${label} must be an object.`);
  }
  return value;
}

function stringValue(value, label, maxLength, { allowEmpty = false } = {}) {
  if (typeof value !== "string") {
    throw new RequestValidationError(`${label} must be text.`);
  }
  const result = value.trim();
  if ((!allowEmpty && !result) || result.length > maxLength) {
    throw new RequestValidationError(`${label} must contain ${allowEmpty ? "no more than" : "1 to"} ${maxLength} characters.`);
  }
  return result;
}

function nullableNumber(value, label, { min = -1000000, max = 1000000, integer = false } = {}) {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new RequestValidationError(`${label} must be a valid number or null.`);
  }
  return value;
}

function numberValue(value, label, { min = -1000000, max = 1000000, integer = false } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new RequestValidationError(`${label} must be a valid number.`);
  }
  return value;
}

function tripDate(value) {
  const date = stringValue(value, "Trip date", 10);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new RequestValidationError("Trip date must use YYYY-MM-DD.");
  }
  return date;
}

function tripTime(value) {
  const time = stringValue(value, "Departure time", 5);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new RequestValidationError("Departure time must use HH:MM.");
  }
  return time;
}

function routeLeg(value, label) {
  const leg = objectValue(value, label);
  return {
    distanceKm: numberValue(leg.distanceKm, `${label} distance`, { min: 0, max: 2000000 }),
    durationHours: numberValue(leg.durationHours, `${label} duration`, { min: 0, max: 100000 })
  };
}

function findingsList(value, label) {
  if (!Array.isArray(value) || value.length > 12) {
    throw new RequestValidationError(`${label} must be a list of no more than 12 findings.`);
  }
  return value.map((item, index) => stringValue(item, `${label} item ${index + 1}`, 350));
}

function validateTripContext(value) {
  const context = objectValue(value, "Trip context");
  const trip = objectValue(context.trip, "Trip details");
  const route = objectValue(context.route, "Route details");
  const travellers = objectValue(context.travellers, "Traveller counts");
  const vehicle = objectValue(context.vehicle, "Vehicle details");
  const forecast = objectValue(context.forecast, "Forecast details");
  const units = objectValue(forecast.units, "Forecast units");
  const findings = objectValue(context.findings, "Safety findings");

  const parsedTravellers = {
    total: numberValue(travellers.total, "Total travellers", { min: 1, max: 10000, integer: true }),
    adults: numberValue(travellers.adults, "Adult count", { min: 0, max: 10000, integer: true }),
    children: numberValue(travellers.children, "Child count", { min: 0, max: 10000, integer: true }),
    seniorCitizens: numberValue(travellers.seniorCitizens, "Senior citizen count", { min: 0, max: 10000, integer: true })
  };
  if (parsedTravellers.adults + parsedTravellers.children + parsedTravellers.seniorCitizens !== parsedTravellers.total) {
    throw new RequestValidationError("Traveller categories must add up to the total.");
  }

  const direction = stringValue(trip.direction, "Journey type", 20);
  if (!["one-way", "round-trip"].includes(direction)) {
    throw new RequestValidationError("Journey type must be one-way or round-trip.");
  }
  const returning = route.returning === null ? null : routeLeg(route.returning, "Return route");
  if ((direction === "round-trip") !== Boolean(returning)) {
    throw new RequestValidationError("Return-route details must match the selected journey type.");
  }

  const parsed = {
    trip: {
      origin: stringValue(trip.origin, "Starting location", 120),
      destination: stringValue(trip.destination, "Destination", 120),
      date: tripDate(trip.date),
      departureTime: tripTime(trip.departureTime),
      direction
    },
    route: {
      distanceKm: nullableNumber(route.distanceKm, "Route distance", { min: 0, max: 2000000 }),
      durationHours: nullableNumber(route.durationHours, "Route duration", { min: 0, max: 100000 }),
      outbound: routeLeg(route.outbound, "Outbound route"),
      returning
    },
    travellers: parsedTravellers,
    vehicle: {
      type: stringValue(vehicle.type, "Vehicle type", 60),
      fuelType: stringValue(vehicle.fuelType, "Fuel type", 30)
    },
    forecast: {
      destination: stringValue(forecast.destination, "Forecast destination", 120),
      date: tripDate(forecast.date),
      units: {
        temperature: stringValue(units.temperature, "Temperature unit", 16),
        windSpeed: stringValue(units.windSpeed, "Wind-speed unit", 16),
        precipitation: stringValue(units.precipitation, "Precipitation unit", 16),
        visibility: stringValue(units.visibility, "Visibility unit", 16)
      },
      minimumTemperature: nullableNumber(forecast.minimumTemperature, "Minimum temperature"),
      maximumTemperature: nullableNumber(forecast.maximumTemperature, "Maximum temperature"),
      feelsLike: nullableNumber(forecast.feelsLike, "Feels-like temperature"),
      weatherCode: nullableNumber(forecast.weatherCode, "Weather code", { min: 0, max: 999, integer: true }),
      weatherCondition: forecast.weatherCondition === null
        ? null
        : stringValue(forecast.weatherCondition, "Weather condition", 80),
      rainProbability: nullableNumber(forecast.rainProbability, "Rain probability", { min: 0, max: 100 }),
      precipitation: nullableNumber(forecast.precipitation, "Precipitation", { min: 0, max: 100000 }),
      maximumWindSpeed: nullableNumber(forecast.maximumWindSpeed, "Maximum wind speed", { min: 0, max: 10000 }),
      departureWindSpeed: nullableNumber(forecast.departureWindSpeed, "Departure wind speed", { min: 0, max: 10000 }),
      visibility: nullableNumber(forecast.visibility, "Forecast visibility", { min: 0, max: 10000000 })
    },
    findings: {
      human: findingsList(findings.human, "Human Protection findings"),
      vehicle: findingsList(findings.vehicle, "Vehicle Protection findings"),
      journey: findingsList(findings.journey, "Journey Intelligence findings"),
      risk: findings.risk === undefined ? [] : findingsList(findings.risk, "Risk Analysis findings"),
      missingData: findingsList(findings.missingData, "Missing-data notes")
    }
  };

  if (parsed.forecast.date !== parsed.trip.date) {
    throw new RequestValidationError("Forecast date must match the selected trip date.");
  }
  if (JSON.stringify(parsed).length > MAX_CONTEXT_CHARS) {
    throw new RequestValidationError("Trip context is too large. Re-analyze the trip and try again.");
  }
  return parsed;
}

function validateHistory(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_HISTORY_MESSAGES || value.length % 2 !== 0) {
    throw new RequestValidationError("Conversation history must contain up to four complete exchanges.");
  }
  return value.map((message, index) => {
    const item = objectValue(message, `Conversation message ${index + 1}`);
    const expectedRole = index % 2 === 0 ? "user" : "assistant";
    if (item.role !== expectedRole) {
      throw new RequestValidationError("Conversation history must alternate user and assistant messages.");
    }
    return {
      role: expectedRole,
      content: stringValue(item.content, `Conversation message ${index + 1}`, MAX_HISTORY_CHARS)
    };
  });
}

export function validateAssistantChatRequest(value) {
  const body = objectValue(value, "Request body");
  const question = stringValue(body.question, "Question", 1200);
  return {
    question,
    history: validateHistory(body.history),
    tripContext: validateTripContext(body.tripContext)
  };
}
