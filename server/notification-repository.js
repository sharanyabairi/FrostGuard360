import { randomUUID } from "node:crypto";

function notificationFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    tripId: row.trip_id,
    category: row.category,
    source: row.source,
    title: row.title,
    message: row.message,
    severity: row.severity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    readAt: row.read_at
  };
}

const FILTER_CLAUSES = Object.freeze({
  all: "",
  unread: "AND read_at IS NULL",
  weather: "AND category = 'weather'",
  human: "AND category = 'human'",
  vehicle: "AND category = 'vehicle'",
  journey: "AND category = 'journey'"
});

export class NotificationRepository {
  constructor(database, { clock = () => new Date() } = {}) {
    this.database = database;
    this.clock = clock;
    this.settingsStatement = database.prepare(
      "SELECT reminders_enabled FROM notification_settings WHERE id = 1"
    );
    this.updateSettingsStatement = database.prepare(`
      UPDATE notification_settings
      SET reminders_enabled = ?, updated_at = ?
      WHERE id = 1
    `);
    this.findByDedupeKeyStatement = database.prepare(
      "SELECT * FROM notifications WHERE dedupe_key = ?"
    );
    this.findByIdStatement = database.prepare(
      "SELECT * FROM notifications WHERE id = ?"
    );
    this.insertStatement = database.prepare(`
      INSERT INTO notifications (
        id, trip_id, category, source, title, message, severity, dedupe_key,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(dedupe_key) DO UPDATE SET
        trip_id = excluded.trip_id,
        category = excluded.category,
        source = excluded.source,
        title = excluded.title,
        message = excluded.message,
        severity = excluded.severity,
        read_at = CASE
          WHEN notifications.resolved_at IS NOT NULL AND notifications.cleared_at IS NULL THEN NULL
          ELSE notifications.read_at
        END,
        resolved_at = NULL,
        updated_at = excluded.updated_at
    `);
    this.listTripSourceStatement = database.prepare(
      "SELECT id, dedupe_key FROM notifications WHERE trip_id = ? AND source = ? AND resolved_at IS NULL"
    );
    this.resolveStatement = database.prepare(
      "UPDATE notifications SET resolved_at = ?, updated_at = ? WHERE id = ? AND resolved_at IS NULL"
    );
    this.markReadStatement = database.prepare(`
      UPDATE notifications SET read_at = ?, updated_at = ?
      WHERE id = ? AND read_at IS NULL AND cleared_at IS NULL AND resolved_at IS NULL
    `);
    this.clearStatement = database.prepare(`
      UPDATE notifications SET cleared_at = ?, updated_at = ?
      WHERE id = ? AND cleared_at IS NULL AND resolved_at IS NULL
    `);
    this.unreadCountStatement = database.prepare(`
      SELECT COUNT(*) AS count FROM notifications
      WHERE read_at IS NULL AND cleared_at IS NULL AND resolved_at IS NULL
    `);
  }

  getSettings() {
    const row = this.settingsStatement.get();
    return { remindersEnabled: Boolean(row?.reminders_enabled) };
  }

  setRemindersEnabled(enabled) {
    const now = this.clock().toISOString();
    this.updateSettingsStatement.run(enabled ? 1 : 0, now);
    return this.getSettings();
  }

  upsert(notification) {
    const existing = this.findByDedupeKeyStatement.get(notification.dedupeKey);
    const now = this.clock().toISOString();
    this.insertStatement.run(
      existing?.id || randomUUID(),
      notification.tripId,
      notification.category,
      notification.source,
      notification.title,
      notification.message,
      notification.severity,
      notification.dedupeKey,
      existing?.created_at || now,
      now
    );
    return {
      notification: notificationFromRow(this.findByDedupeKeyStatement.get(notification.dedupeKey)),
      inserted: !existing
    };
  }

  resolveTripSourceExcept(tripId, source, activeDedupeKeys = []) {
    const activeKeys = new Set(activeDedupeKeys);
    const now = this.clock().toISOString();
    let resolved = 0;
    for (const row of this.listTripSourceStatement.all(tripId, source)) {
      if (activeKeys.has(row.dedupe_key)) continue;
      resolved += this.resolveStatement.run(now, now, row.id).changes;
    }
    return resolved;
  }

  list(filter = "all") {
    const clause = FILTER_CLAUSES[filter];
    if (clause === undefined) throw new RangeError("Notification filter is invalid.");
    const rows = this.database.prepare(`
      SELECT * FROM notifications
      WHERE cleared_at IS NULL AND resolved_at IS NULL
      ${clause}
      ORDER BY created_at DESC, id DESC
    `).all();
    return rows.map(notificationFromRow);
  }

  getById(id) {
    return notificationFromRow(this.findByIdStatement.get(id));
  }

  unreadCount() {
    return this.unreadCountStatement.get().count;
  }

  markRead(id) {
    const existing = this.findByIdStatement.get(id);
    if (!existing || existing.cleared_at !== null || existing.resolved_at !== null) return null;
    if (existing.read_at === null) {
      const now = this.clock().toISOString();
      this.markReadStatement.run(now, now, id);
    }
    return this.getById(id);
  }

  clear(id) {
    const now = this.clock().toISOString();
    return this.clearStatement.run(now, now, id).changes > 0;
  }
}
