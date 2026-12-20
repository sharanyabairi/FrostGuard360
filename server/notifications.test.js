import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createApp } from "./app.js";
import { initializeDatabase } from "./database.js";
import { NotificationRepository } from "./notification-repository.js";
import { NotificationService } from "./notification-service.js";
import { TripRepository } from "./trip-repository.js";

const categoryIds = ["weather", "visibility", "human", "vehicle", "journey"];
const fixedNow = () => new Date("2026-12-18T10:00:00.000Z");

function trigger(id, level = "moderate") {
  return {
    id: `${id}-trigger`,
    level,
    title: `${id} condition`,
    evidence: "Forecast or readiness finding from the saved analysis.",
    rule: "The documented rule threshold was met.",
    recommendation: "Review the related preparation guidance."
  };
}

function riskCategory(id, triggers = [], level = triggers.length ? "moderate" : "low") {
  return {
    id,
    level,
    title: `${id} risk`,
    statusLabel: level,
    summary: triggers.length ? "A rule-based condition was found." : "No rule-based concern was found.",
    observed: [],
    triggers,
    missing: []
  };
}

function validTripPayload({
  id = randomUUID(),
  travelDate = "2026-12-25",
  risks = {}
} = {}) {
  return {
    id,
    trip: {
      pickup: "Hyderabad, Telangana, India",
      destination: "Ooty, Tamil Nadu, India",
      travelDate,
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
      preferences: { type: "Family trip", additionalRequirements: "" }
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
        date: travelDate,
        units: { temperature: "°C", windSpeed: "km/h", precipitation: "mm", visibility: "m" },
        selectedForecast: {
          date: travelDate,
          min: null,
          max: null,
          code: null,
          rainProbability: null,
          precipitation: null,
          windMax: null
        },
        selectedHour: { feelsLike: null, visibility: null, windSpeed: null }
      },
      humanProtection: { checklist: [] },
      vehicleProtection: { checklist: [] },
      journeyIntelligence: { weatherConcerns: [] },
      riskAnalysis: {
        overall: { level: "unavailable", statusLabel: "Unavailable", summary: "Fixture analysis." },
        categories: categoryIds.map(idValue => riskCategory(idValue, risks[idValue] || [])),
        rules: [],
        disclaimer: "Test fixture."
      },
      scores: { human: null, vehicle: null, route: null }
    }
  };
}

async function withNotificationServer(callback) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "frostguard-notifications-"));
  let database;
  let server;
  try {
    database = initializeDatabase({ databasePath: path.join(directory, "test.sqlite") });
    const tripRepository = new TripRepository(database, { clock: fixedNow });
    const notificationRepository = new NotificationRepository(database, { clock: fixedNow });
    const notificationService = new NotificationService({
      database,
      tripRepository,
      notificationRepository,
      clock: fixedNow
    });
    const app = createApp({ tripRepository, notificationRepository, notificationService });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    await callback(`http://127.0.0.1:${server.address().port}`, {
      database,
      tripRepository,
      notificationRepository,
      notificationService,
      databasePath: path.join(directory, "test.sqlite")
    });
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
  return { response, payload: await response.json() };
}

test("notification schema initializes additively with reminders disabled by default", async () => {
  await withNotificationServer(async (_baseUrl, { database, notificationRepository }) => {
    assert.equal(database.prepare("SELECT name FROM sqlite_master WHERE type = ? AND name = ?").get("table", "trips").name, "trips");
    assert.equal(database.prepare("SELECT name FROM sqlite_master WHERE type = ? AND name = ?").get("table", "notifications").name, "notifications");
    assert.deepEqual(notificationRepository.getSettings(), { remindersEnabled: false });
  });
});

test("risk notifications are grounded in saved triggers and deduplicated across trip re-analysis", async () => {
  await withNotificationServer(async (baseUrl, { notificationRepository }) => {
    const trip = validTripPayload({
      risks: {
        weather: [trigger("weather", "high")],
        visibility: [trigger("visibility", "critical")],
        human: [trigger("human")],
        vehicle: [trigger("vehicle", "high")],
        journey: [trigger("journey")]
      }
    });
    const saved = await request(baseUrl, "POST", "/api/trips", trip);
    assert.equal(saved.response.status, 201);
    const initialNotifications = notificationRepository.list();
    assert.equal(initialNotifications.length, 5);
    assert.equal(initialNotifications.find(item => item.title === "Forecast visibility concern").severity, "critical");
    assert.match(initialNotifications.find(item => item.category === "weather").message, /Evidence: Forecast or readiness finding/);
    assert.match(initialNotifications.find(item => item.message.includes("OSRM")).message, /not live traffic/);

    const weatherNotice = initialNotifications.find(item => item.category === "weather");
    await request(baseUrl, "PATCH", `/api/notifications/${weatherNotice.id}/read`);
    const updated = await request(baseUrl, "PUT", `/api/trips/${trip.id}`, trip);
    assert.equal(updated.response.status, 200);
    assert.equal(notificationRepository.list().length, 5);
    const preservedWeatherNotice = notificationRepository.list().find(item => item.category === "weather");
    assert.equal(preservedWeatherNotice.id, weatherNotice.id);
    assert.ok(preservedWeatherNotice.readAt);

    const refresh = await request(baseUrl, "POST", "/api/notifications/refresh");
    assert.equal(refresh.response.status, 200);
    assert.equal(refresh.payload.generatedCount, 0);
    assert.equal(notificationRepository.list().length, 5);
  });
});

test("reminders are opt-in, scheduled by trip date, and resolved when disabled or ended", async () => {
  await withNotificationServer(async (baseUrl, { notificationRepository }) => {
    const trip = validTripPayload({ travelDate: "2026-12-25" });
    assert.equal((await request(baseUrl, "POST", "/api/trips", trip)).response.status, 201);
    assert.equal(notificationRepository.list().length, 0);

    const enabled = await request(baseUrl, "PUT", "/api/notifications/settings", { remindersEnabled: true });
    assert.equal(enabled.response.status, 200);
    assert.equal(notificationRepository.list().length, 3);
    assert.equal(notificationRepository.list().filter(item => item.source === "reminder").length, 3);
    assert.equal((await request(baseUrl, "POST", "/api/notifications/refresh")).payload.generatedCount, 0);
    assert.equal(notificationRepository.list().length, 3);

    const nextDayTrip = structuredClone(trip);
    nextDayTrip.trip.travelDate = "2026-12-19";
    nextDayTrip.analysis.weather.date = "2026-12-19";
    nextDayTrip.analysis.weather.selectedForecast.date = "2026-12-19";
    const updated = await request(baseUrl, "PUT", `/api/trips/${trip.id}`, nextDayTrip);
    assert.equal(updated.response.status, 200);
    assert.equal(notificationRepository.list().length, 4);
    assert.ok(notificationRepository.list().some(item => item.title === "Review forecast and visibility before departure"));

    const disabled = await request(baseUrl, "PUT", "/api/notifications/settings", { remindersEnabled: false });
    assert.equal(disabled.response.status, 200);
    assert.equal(notificationRepository.list().length, 0);

    const endedNextDayTrip = structuredClone(nextDayTrip);
    endedNextDayTrip.trip.travelDate = "2026-12-17";
    endedNextDayTrip.analysis.weather.date = "2026-12-17";
    endedNextDayTrip.analysis.weather.selectedForecast.date = "2026-12-17";
    assert.equal((await request(baseUrl, "PUT", `/api/trips/${trip.id}`, endedNextDayTrip)).response.status, 200);
    const endedTrip = validTripPayload({ travelDate: "2026-12-17" });
    assert.equal((await request(baseUrl, "POST", "/api/trips", endedTrip)).response.status, 201);
    await request(baseUrl, "PUT", "/api/notifications/settings", { remindersEnabled: true });
    assert.equal(notificationRepository.list().length, 0);
  });
});

test("filters, read state, clearing, preference validation, and trip deletion work", async () => {
  await withNotificationServer(async (baseUrl, { notificationRepository }) => {
    const trip = validTripPayload({
      risks: {
        weather: [trigger("weather")],
        human: [trigger("human")]
      }
    });
    await request(baseUrl, "POST", "/api/trips", trip);

    const weather = await request(baseUrl, "GET", "/api/notifications?filter=weather");
    assert.equal(weather.response.status, 200);
    assert.equal(weather.payload.notifications.length, 1);
    assert.equal(weather.payload.unreadCount, 2);
    assert.equal((await request(baseUrl, "GET", "/api/notifications?filter=unread")).payload.notifications.length, 2);
    assert.equal((await request(baseUrl, "GET", "/api/notifications?filter=unknown")).response.status, 400);
    assert.equal((await request(baseUrl, "PUT", "/api/notifications/settings", { remindersEnabled: "yes" })).response.status, 400);

    const weatherId = weather.payload.notifications[0].id;
    assert.equal((await request(baseUrl, "PATCH", `/api/notifications/${weatherId}/read`)).response.status, 200);
    assert.equal(notificationRepository.unreadCount(), 1);
    assert.equal((await request(baseUrl, "DELETE", `/api/notifications/${weatherId}`)).response.status, 200);
    await request(baseUrl, "POST", "/api/notifications/refresh");
    assert.equal(notificationRepository.list().length, 1);
    assert.equal(notificationRepository.list()[0].category, "human");

    assert.equal((await request(baseUrl, "DELETE", `/api/trips/${trip.id}`)).response.status, 200);
    assert.equal(notificationRepository.list().length, 0);
  });
});

test("missing forecast and risk evidence do not generate safety notifications", async () => {
  await withNotificationServer(async (baseUrl, { notificationRepository }) => {
    const trip = validTripPayload();
    trip.analysis.riskAnalysis.overall.level = "unavailable";
    trip.analysis.riskAnalysis.overall.statusLabel = "Unavailable";
    trip.analysis.riskAnalysis.categories.forEach(category => {
      category.level = "unavailable";
      category.triggers = [];
    });
    const saved = await request(baseUrl, "POST", "/api/trips", trip);
    assert.equal(saved.response.status, 201);
    assert.equal(notificationRepository.list().length, 0);
    await request(baseUrl, "POST", "/api/notifications/refresh");
    assert.equal(notificationRepository.list().length, 0);
  });
});

test("notification settings and read state survive database reinitialization", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "frostguard-notification-reopen-"));
  const databasePath = path.join(directory, "test.sqlite");
  let database;
  try {
    database = initializeDatabase({ databasePath });
    const tripRepository = new TripRepository(database, { clock: fixedNow });
    const notificationRepository = new NotificationRepository(database, { clock: fixedNow });
    const trip = tripRepository.createTrip(validTripPayload({ risks: { weather: [trigger("weather")] } }));
    const notification = notificationRepository.upsert({
      tripId: trip.id,
      category: "weather",
      source: "risk",
      title: "Weather concern",
      message: "Saved forecast evidence.",
      severity: "moderate",
      dedupeKey: `test:${trip.id}`
    }).notification;
    const clearedNotification = notificationRepository.upsert({
      tripId: trip.id,
      category: "human",
      source: "reminder",
      title: "Test reminder",
      message: "Reminder state fixture.",
      severity: "info",
      dedupeKey: `test-reminder:${trip.id}`
    }).notification;
    notificationRepository.markRead(notification.id);
    assert.equal(notificationRepository.clear(clearedNotification.id), true);
    notificationRepository.setRemindersEnabled(true);
    database.close();

    database = initializeDatabase({ databasePath });
    const reopenedRepository = new NotificationRepository(database, { clock: fixedNow });
    assert.deepEqual(reopenedRepository.getSettings(), { remindersEnabled: true });
    assert.equal(new TripRepository(database).listTrips().length, 1);
    assert.equal(reopenedRepository.list().length, 1);
    assert.ok(reopenedRepository.list()[0].readAt);
    assert.equal(reopenedRepository.unreadCount(), 0);
  } finally {
    if (database && database.open) database.close();
    await rm(directory, { recursive: true, force: true });
  }
});
