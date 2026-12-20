import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createApp } from "./app.js";
import { initializeDatabase } from "./database.js";
import { TripRepository } from "./trip-repository.js";

const categoryIds = ["weather", "visibility", "human", "vehicle", "journey"];

function validTripPayload(id = randomUUID()) {
  return {
    id,
    trip: {
      pickup: "Hyderabad, Telangana, India",
      destination: "Ooty, Tamil Nadu, India",
      travelDate: "2026-12-19",
      departureTime: "08:00",
      direction: "one-way",
      vehicle: { type: "SUV", typeLabel: "SUV", fuelType: "Petrol", brand: "Tata", model: "Nexon" },
      travellers: {
        total: 3,
        adults: 2,
        children: 1,
        seniorCitizens: 0,
        specialAssistance: "None"
      },
      preferences: { type: "Family trip", additionalRequirements: "Carry snacks" }
    },
    analysis: {
      status: "complete",
      route: {
        km: 868,
        hours: 16,
        direction: "one-way",
        outbound: { km: 868, hours: 16 },
        returning: null
      },
      weather: {
        destination: "Ooty, Tamil Nadu, India",
        date: "2026-12-19",
        units: { temperature: "°C", windSpeed: "km/h", precipitation: "mm", visibility: "m" },
        selectedForecast: {
          date: "2026-12-19",
          min: 4,
          max: 12,
          code: 71,
          rainProbability: 15,
          precipitation: 0,
          windMax: 18
        },
        selectedHour: { feelsLike: 3, visibility: 3000, windSpeed: 12 }
      },
      humanProtection: { checklist: [{ label: "Warm clothes", completed: true }] },
      vehicleProtection: { checklist: [{ label: "Tyres inspected", applicable: true, completed: true }] },
      journeyIntelligence: { weatherConcerns: [{ title: "Reduced visibility" }] },
      riskAnalysis: {
        overall: { level: "high", statusLabel: "High attention", summary: "High based on forecast conditions." },
        categories: categoryIds.map(idValue => ({
          id: idValue,
          level: idValue === "weather" ? "high" : "low",
          title: idValue,
          statusLabel: "High attention",
          summary: "Fixture finding.",
          observed: [],
          triggers: [],
          missing: []
        })),
        rules: [],
        disclaimer: "Fixture only."
      },
      scores: { human: 75, vehicle: 70, route: 65 }
    }
  };
}

async function withTripServer(callback, { clock } = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "frostguard-trips-"));
  let database;
  let server;
  try {
    const databasePath = path.join(directory, "test.sqlite");
    database = initializeDatabase({ databasePath });
    const repository = new TripRepository(database, { clock });
    const app = createApp({ tripRepository: repository });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    await callback(`http://127.0.0.1:${server.address().port}`, { databasePath, repository });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (database) database.close();
    await rm(directory, { recursive: true, force: true });
  }
}

async function request(baseUrl, method, endpoint, body) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json();
  return { response, payload };
}

test("database initializes schema automatically in the selected data directory", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "frostguard-init-"));
  const databasePath = path.join(directory, "nested", "trips.sqlite");
  let database;
  try {
    database = initializeDatabase({ databasePath });
    assert.equal((await stat(databasePath)).isFile(), true);
    const table = database.prepare("SELECT name FROM sqlite_master WHERE type = ? AND name = ?").get("table", "trips");
    assert.deepEqual(table, { name: "trips" });
    assert.equal(database.pragma("foreign_keys", { simple: true }), 1);
  } finally {
    if (database) database.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("trip API creates, lists, retrieves, updates, and deletes persisted trip analysis", async () => {
  let now = new Date("2026-12-18T10:00:00.000Z");
  await withTripServer(async baseUrl => {
    const trip = validTripPayload();
    const created = await request(baseUrl, "POST", "/api/trips", trip);
    assert.equal(created.response.status, 201);
    assert.equal(created.payload.trip.id, trip.id);
    assert.equal(created.payload.trip.travellers.children, 1);
    assert.equal(created.payload.trip.analysis.weather.selectedForecast.min, 4);
    assert.equal(created.payload.trip.analysis.riskAnalysis.overall.level, "high");
    const originalCreatedAt = created.payload.trip.createdAt;

    const listed = await request(baseUrl, "GET", "/api/trips");
    assert.equal(listed.response.status, 200);
    assert.equal(listed.payload.trips.length, 1);
    assert.equal("analysis" in listed.payload.trips[0], false);

    const retrieved = await request(baseUrl, "GET", `/api/trips/${trip.id}`);
    assert.equal(retrieved.response.status, 200);
    assert.equal(retrieved.payload.trip.analysis.journeyIntelligence.weatherConcerns[0].title, "Reduced visibility");

    now = new Date("2026-12-18T11:00:00.000Z");
    const updatedPayload = structuredClone(trip);
    updatedPayload.trip.destination = "Coonoor, Tamil Nadu, India";
    updatedPayload.analysis.weather.destination = "Coonoor, Tamil Nadu, India";
    updatedPayload.analysis.riskAnalysis.overall.level = "moderate";
    updatedPayload.analysis.riskAnalysis.overall.statusLabel = "Moderate attention";
    const updated = await request(baseUrl, "PUT", `/api/trips/${trip.id}`, updatedPayload);
    assert.equal(updated.response.status, 200);
    assert.equal(updated.payload.trip.destination, "Coonoor, Tamil Nadu, India");
    assert.equal(updated.payload.trip.createdAt, originalCreatedAt);
    assert.equal(updated.payload.trip.updatedAt, now.toISOString());
    assert.equal(updated.payload.trip.analysis.riskAnalysis.overall.level, "moderate");

    const deleted = await request(baseUrl, "DELETE", `/api/trips/${trip.id}`);
    assert.equal(deleted.response.status, 200);
    assert.equal(deleted.payload.deleted, true);
    assert.deepEqual((await request(baseUrl, "GET", "/api/trips")).payload.trips, []);
  }, { clock: () => now });
});

test("invalid and incomplete analyses are rejected without creating trip rows", async () => {
  await withTripServer(async baseUrl => {
    const invalidCounts = validTripPayload();
    invalidCounts.trip.travellers.total = 4;
    const invalid = await request(baseUrl, "POST", "/api/trips", invalidCounts);
    assert.equal(invalid.response.status, 400);
    assert.equal(invalid.payload.error.code, "INVALID_TRIP");

    const failedAnalysis = validTripPayload();
    failedAnalysis.analysis.status = "failed";
    const failed = await request(baseUrl, "POST", "/api/trips", failedAnalysis);
    assert.equal(failed.response.status, 400);
    assert.match(failed.payload.error.message, /completed trip analysis/);
    assert.deepEqual((await request(baseUrl, "GET", "/api/trips")).payload.trips, []);
  });
});

test("duplicate IDs and missing or invalid IDs return explicit responses", async () => {
  await withTripServer(async baseUrl => {
    const trip = validTripPayload();
    assert.equal((await request(baseUrl, "POST", "/api/trips", trip)).response.status, 201);
    const duplicate = await request(baseUrl, "POST", "/api/trips", trip);
    assert.equal(duplicate.response.status, 409);

    const missingId = randomUUID();
    assert.equal((await request(baseUrl, "GET", `/api/trips/${missingId}`)).response.status, 404);
    assert.equal((await request(baseUrl, "PUT", `/api/trips/${missingId}`, { ...trip, id: missingId })).response.status, 404);
    assert.equal((await request(baseUrl, "DELETE", `/api/trips/${missingId}`)).response.status, 404);
    const invalidId = await request(baseUrl, "GET", "/api/trips/not-a-uuid");
    assert.equal(invalidId.response.status, 400);
    assert.equal((await request(baseUrl, "GET", "/api/trips")).payload.trips.length, 1);
  });
});

test("trip database files are not included in the static frontend allowlist", async () => {
  await withTripServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/server/schema.sql`);
    assert.equal(response.status, 404);
    assert.match(await response.text(), /Not found/);
  });
});
