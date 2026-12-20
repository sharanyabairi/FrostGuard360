import assert from "node:assert/strict";
import test from "node:test";
import "../risk-analysis.js";

const riskAnalysis = globalThis.FrostGuardRiskAnalysis;

function checkedItems(count) {
  return Array.from({ length: count }, (_, index) => ({
    label: `Preparation item ${index + 1}`,
    applicable: true,
    completed: true
  }));
}

function createReport() {
  return {
    trip: {
      startingLocation: "Hyderabad",
      destination: "Ooty",
      travelDate: "2026-12-19",
      departureTime: "08:00",
      direction: "one-way",
      travellers: { total: 2, adults: 2, children: 0, seniorCitizens: 0 },
      vehicle: { type: "SUV", typeLabel: "SUV", fuelType: "Petrol" }
    },
    route: {
      km: 868,
      hours: 16,
      outbound: { km: 868, hours: 16 },
      returning: null
    },
    weather: {
      destination: "Ooty",
      units: { temperature: "°C", windSpeed: "km/h", precipitation: "mm", visibility: "m" },
      selectedForecast: {
        date: "2026-12-19",
        min: 12,
        max: 18,
        code: 0,
        rainProbability: 10,
        precipitation: 0,
        windMax: 12
      },
      selectedHour: { feelsLike: 11, visibility: 15000, windSpeed: 10 }
    },
    humanProtection: {
      checklist: checkedItems(11),
      groups: [],
      weatherAdvice: [{ title: "Cold", state: "No threshold", evidence: "11 °C", attention: false }]
    },
    vehicleProtection: {
      checklist: checkedItems(11),
      recommendations: [{ title: "Battery", action: "Check condition" }],
      weatherAdvice: [{ title: "Cold", state: "No threshold", evidence: "11 °C", attention: false }]
    },
    journeyIntelligence: { dataWarnings: [], weatherConcerns: [] }
  };
}

function analyze(report) {
  return riskAnalysis.analyzeTripRisk(report, { 0: "Clear", 71: "Snow", 95: "Thunderstorm" });
}

function levelOf(assessment, categoryId) {
  return assessment.categories.find(category => category.id === categoryId).level;
}

test("clear fixture stays low only when all available preparation checks are complete", () => {
  const assessment = analyze(createReport());
  assert.equal(assessment.overall.level, "low");
  assert.deepEqual(assessment.categories.map(category => category.level), ["low", "low", "low", "low", "low"]);
});

test("mixed traveller counts and existing module findings are carried into risk categories", () => {
  const report = createReport();
  report.trip.travellers = { total: 4, adults: 2, children: 1, seniorCitizens: 1 };
  report.humanProtection.weatherAdvice = [{
    title: "Existing cold preparation",
    state: "Cold threshold reached",
    evidence: "Selected-date low 4 °C",
    attention: true
  }];
  report.vehicleProtection.weatherAdvice = [{
    title: "Existing vehicle weather advice",
    state: "Wind threshold reached",
    evidence: "Daily maximum 32 km/h",
    attention: true
  }];
  report.journeyIntelligence.weatherConcerns = [{
    title: "Existing journey concern",
    state: "Reduced visibility",
    evidence: "Selected-hour forecast 8,000 m",
    detail: "Check local guidance.",
    attention: true
  }];

  const assessment = analyze(report);
  const human = assessment.categories.find(category => category.id === "human");
  const vehicle = assessment.categories.find(category => category.id === "vehicle");
  const journey = assessment.categories.find(category => category.id === "journey");
  assert.match(human.observed.find(item => item.label === "Traveller counts").value, /2 adults · 1 child · 1 senior citizen/);
  assert.match(human.observed.find(item => item.label === "Existing Human Protection findings").value, /Selected-date low 4 °C/);
  assert.match(vehicle.observed.find(item => item.label === "Existing Vehicle Protection findings").value, /Daily maximum 32 km\/h/);
  assert.ok(journey.triggers.some(item => item.title === "Existing journey concern"));
});

test("moderate cold and reduced visibility are explained with their actual values", () => {
  const report = createReport();
  report.weather.selectedForecast.min = 4;
  report.weather.selectedHour.feelsLike = 3;
  report.weather.selectedHour.visibility = 7500;
  const assessment = analyze(report);
  assert.equal(assessment.overall.level, "moderate");
  assert.equal(levelOf(assessment, "weather"), "moderate");
  assert.equal(levelOf(assessment, "visibility"), "moderate");
  assert.match(assessment.categories[0].triggers[0].evidence, /3 °C/);
  assert.match(assessment.categories[1].triggers[0].evidence, /7500 m/);
});

test("snow and poor forecast visibility produce high attention without claiming road conditions", () => {
  const report = createReport();
  report.weather.selectedForecast.min = -2;
  report.weather.selectedForecast.code = 71;
  report.weather.selectedHour.visibility = 3000;
  const assessment = analyze(report);
  assert.equal(assessment.overall.level, "high");
  assert.equal(levelOf(assessment, "weather"), "high");
  assert.equal(levelOf(assessment, "visibility"), "high");
  assert.match(assessment.categories[0].triggers.map(item => item.recommendation).join(" "), /does not confirm snow or ice on the route/);
});

test("visibility at the critical threshold yields a critical planning concern", () => {
  const report = createReport();
  report.weather.selectedHour.visibility = 1000;
  const assessment = analyze(report);
  assert.equal(assessment.overall.level, "critical");
  assert.equal(levelOf(assessment, "visibility"), "critical");
  assert.match(assessment.categories[1].triggers[0].rule, /≤ 1,000 m/);
});

test("missing weather, traveller, vehicle, and route inputs remain unavailable", () => {
  const report = createReport();
  report.trip.travellers = { total: null, adults: null, children: null, seniorCitizens: null };
  report.trip.vehicle = { type: "", typeLabel: "", fuelType: "" };
  report.route = {};
  report.weather.selectedForecast = {
    date: "2026-12-19", min: null, max: null, code: null,
    rainProbability: null, precipitation: null, windMax: null
  };
  report.weather.selectedHour = { feelsLike: null, visibility: null, windSpeed: null };
  report.humanProtection.checklist = null;
  report.vehicleProtection.checklist = null;

  const assessment = analyze(report);
  assert.equal(assessment.overall.level, "incomplete");
  assert.equal(levelOf(assessment, "weather"), "unavailable");
  assert.equal(levelOf(assessment, "visibility"), "unavailable");
  assert.equal(levelOf(assessment, "human"), "unavailable");
  assert.equal(levelOf(assessment, "vehicle"), "unavailable");
  assert.equal(levelOf(assessment, "journey"), "unavailable");
  assert.ok(assessment.overall.missingData.length > 0);
  assert.match(assessment.categories[0].observed[1].value, /Not provided/);
});

test("checklist completion updates preparedness category and report output preserves route shape", () => {
  const report = createReport();
  report.humanProtection.checklist = checkedItems(11).map(item => ({ ...item, completed: false }));
  report.vehicleProtection.checklist = checkedItems(11).map(item => ({ ...item, completed: false }));
  assert.equal(levelOf(analyze(report), "human"), "high");
  assert.equal(levelOf(analyze(report), "vehicle"), "high");

  report.humanProtection.checklist = checkedItems(11);
  report.vehicleProtection.checklist = checkedItems(11);
  report.trip.direction = "round-trip";
  report.route = {
    km: 1000,
    hours: 20,
    outbound: { km: 600, hours: 12 },
    returning: { km: 400, hours: 8 }
  };
  const assessment = analyze(report);
  assert.equal(levelOf(assessment, "human"), "low");
  assert.equal(levelOf(assessment, "vehicle"), "low");
  const lines = riskAnalysis.formatReportLines(assessment).join("\n");
  assert.match(lines, /Overall status: Low rule-based concern/);
  assert.match(lines, /One-way route estimate|Round trip · outbound 600 km \/ 12 hours · return 400 km \/ 8 hours/);
  assert.match(lines, /Existing Journey Intelligence findings/);
});
