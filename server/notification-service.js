import { createHash } from "node:crypto";

const SEVERITY_RANK = Object.freeze({ info: 0, moderate: 1, high: 2, critical: 3 });
const RISK_CATEGORIES = Object.freeze({
  weather: "weather",
  visibility: "journey",
  human: "human",
  vehicle: "vehicle",
  journey: "journey"
});

const REMINDER_RULES = Object.freeze([
  {
    id: "human-preparation-7d",
    category: "human",
    daysBefore: 7,
    title: "Prepare travellers for winter conditions",
    message: "Review warm layers, hydration, planned breaks, and the Human Protection guidance for this trip."
  },
  {
    id: "vehicle-readiness-7d",
    category: "vehicle",
    daysBefore: 7,
    title: "Review vehicle winter readiness",
    message: "Review the vehicle checks for this trip and follow the owner's manual. This is a preparation reminder, not a mechanical diagnosis."
  },
  {
    id: "emergency-kit-7d",
    category: "human",
    daysBefore: 7,
    title: "Prepare the winter emergency kit",
    message: "Check the trip's emergency-kit recommendations and pack supplies appropriate for the travellers and vehicle."
  },
  {
    id: "forecast-review-1d",
    category: "weather",
    daysBefore: 1,
    title: "Review forecast and visibility before departure",
    message: "Re-analyze the trip to request the latest available forecast and visibility values. Saved forecasts are not live observations or road visibility."
  }
]);

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateOrdinal(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const [, year, month, day] = match;
  const timestamp = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const parsed = new Date(timestamp);
  return parsed.toISOString().slice(0, 10) === date ? timestamp / 86400000 : null;
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isConcernLevel(level) {
  return level === "moderate" || level === "high" || level === "critical";
}

function buildRiskNotification(trip, category) {
  if (!RISK_CATEGORIES[category.id] || !isConcernLevel(category.level) || !Array.isArray(category.triggers)) {
    return null;
  }
  const triggers = category.triggers.filter(trigger =>
    trigger
    && isConcernLevel(trigger.level)
    && cleanText(trigger.title, 180)
    && cleanText(trigger.evidence, 500)
    && cleanText(trigger.rule, 500)
    && cleanText(trigger.recommendation, 500)
  );
  if (!triggers.length) return null;

  const highestSeverity = triggers.reduce((highest, trigger) =>
    SEVERITY_RANK[trigger.level] > SEVERITY_RANK[highest] ? trigger.level : highest, "moderate");
  const details = triggers.slice(0, 6).map(trigger =>
    `${cleanText(trigger.title, 180)}. Evidence: ${cleanText(trigger.evidence, 500)} Rule: ${cleanText(trigger.rule, 500)} Recommended preparation: ${cleanText(trigger.recommendation, 500)}`
  );
  const categoryId = category.id;
  const context = categoryId === "weather" || categoryId === "visibility"
    ? "Based on the saved Open-Meteo forecast. This is model-based forecast information, not an observed condition or official alert."
    : categoryId === "vehicle"
      ? "Based on the saved rule-based vehicle preparation findings. This is not a mechanical diagnosis."
      : categoryId === "human"
        ? "Based on the saved rule-based Human Protection findings. This is not medical advice."
        : "Based on the saved route and journey analysis. OSRM is an estimate, not live traffic or road-status monitoring.";
  const message = [
    `Trip: ${cleanText(trip.pickup, 120)} to ${cleanText(trip.destination, 120)} on ${trip.travelDate}.`,
    cleanText(category.summary, 1200),
    ...details,
    context
  ].filter(Boolean).join("\n");
  const signature = JSON.stringify(triggers.map(trigger => ({
    level: trigger.level,
    title: cleanText(trigger.title, 180),
    evidence: cleanText(trigger.evidence, 500),
    rule: cleanText(trigger.rule, 500),
    recommendation: cleanText(trigger.recommendation, 500)
  })));
  const fingerprint = createHash("sha256").update(signature).digest("hex").slice(0, 20);
  const titlePrefix = categoryId === "visibility" ? "Forecast visibility" : cleanText(category.title, 100);

  return {
    tripId: trip.id,
    category: RISK_CATEGORIES[categoryId],
    source: "risk",
    title: `${titlePrefix} concern`,
    message: message.slice(0, 3600),
    severity: highestSeverity,
    dedupeKey: `risk:${trip.id}:${categoryId}:${fingerprint}`
  };
}

function dayDifference(travelDate, today) {
  const travelOrdinal = dateOrdinal(travelDate);
  const todayOrdinal = dateOrdinal(today);
  if (travelOrdinal === null || todayOrdinal === null) return null;
  return travelOrdinal - todayOrdinal;
}

function reminderMessage(trip, daysUntil, reminder) {
  const timing = daysUntil === 0
    ? "The trip is scheduled for today"
    : `The trip is scheduled in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;
  return `${timing}: ${trip.destination} on ${trip.travelDate}. ${reminder.message} Reminders are generated only while this app is open.`;
}

export class NotificationService {
  constructor({ database, tripRepository, notificationRepository, clock = () => new Date() }) {
    this.database = database;
    this.tripRepository = tripRepository;
    this.notificationRepository = notificationRepository;
    this.clock = clock;
  }

  synchronizeSavedTrip(trip, now = this.clock(), remindersEnabled = this.notificationRepository.getSettings().remindersEnabled) {
    const today = localDateKey(now);
    const daysUntil = dayDifference(trip.travelDate, today);
    let createdCount = 0;
    const activeRiskKeys = [];
    const activeReminderKeys = [];

    if (daysUntil !== null && daysUntil >= 0) {
      const categories = trip.analysis?.riskAnalysis?.categories;
      if (Array.isArray(categories)) {
        for (const category of categories) {
          const notification = buildRiskNotification(trip, category);
          if (!notification) continue;
          activeRiskKeys.push(notification.dedupeKey);
          if (this.notificationRepository.upsert(notification).inserted) createdCount += 1;
        }
      }

      if (remindersEnabled) {
        for (const reminder of REMINDER_RULES) {
          if (daysUntil > reminder.daysBefore) continue;
          const dedupeKey = `reminder:${trip.id}:${trip.travelDate}:${reminder.id}`;
          activeReminderKeys.push(dedupeKey);
          const result = this.notificationRepository.upsert({
            tripId: trip.id,
            category: reminder.category,
            source: "reminder",
            title: reminder.title,
            message: reminderMessage(trip, daysUntil, reminder),
            severity: "info",
            dedupeKey
          });
          if (result.inserted) createdCount += 1;
        }
      }
    }

    this.notificationRepository.resolveTripSourceExcept(trip.id, "risk", activeRiskKeys);
    this.notificationRepository.resolveTripSourceExcept(trip.id, "reminder", activeReminderKeys);
    return createdCount;
  }

  refresh() {
    const now = this.clock();
    return this.database.transaction(() => {
      const remindersEnabled = this.notificationRepository.getSettings().remindersEnabled;
      let generatedCount = 0;
      for (const tripSummary of this.tripRepository.listTrips()) {
        const trip = this.tripRepository.getTrip(tripSummary.id);
        if (trip) generatedCount += this.synchronizeSavedTrip(trip, now, remindersEnabled);
      }
      return {
        generatedCount,
        unreadCount: this.notificationRepository.unreadCount(),
        remindersEnabled
      };
    })();
  }
}
