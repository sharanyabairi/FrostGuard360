import express from "express";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NOTIFICATION_FILTERS = new Set(["all", "unread", "weather", "human", "vehicle", "journey"]);

function requestError(response, message) {
  response.status(400).json({
    error: { code: "INVALID_NOTIFICATION_REQUEST", message }
  });
}

function validateId(value) {
  return typeof value === "string" && UUID_PATTERN.test(value) ? value.toLowerCase() : null;
}

function validateSettings(body) {
  return body
    && typeof body === "object"
    && !Array.isArray(body)
    && Object.keys(body).length === 1
    && typeof body.remindersEnabled === "boolean";
}

function sendUnavailable(response) {
  response.status(503).json({
    error: { code: "NOTIFICATION_STORAGE_UNAVAILABLE", message: "Local notifications are unavailable. Restart the server and try again." }
  });
}

export function createNotificationRouter({ notificationRepository = null, notificationService = null } = {}) {
  const router = express.Router();

  router.get("/summary", (_request, response) => {
    if (!notificationRepository) return sendUnavailable(response);
    response.json({
      unreadCount: notificationRepository.unreadCount(),
      remindersEnabled: notificationRepository.getSettings().remindersEnabled
    });
  });

  router.get("/", (request, response) => {
    if (!notificationRepository) return sendUnavailable(response);
    const filter = request.query.filter === undefined ? "all" : request.query.filter;
    if (typeof filter !== "string" || !NOTIFICATION_FILTERS.has(filter)) {
      return requestError(response, "Filter must be all, unread, weather, human, vehicle, or journey.");
    }
    response.json({
      notifications: notificationRepository.list(filter),
      unreadCount: notificationRepository.unreadCount(),
      remindersEnabled: notificationRepository.getSettings().remindersEnabled
    });
  });

  router.get("/settings", (_request, response) => {
    if (!notificationRepository) return sendUnavailable(response);
    response.json({ settings: notificationRepository.getSettings() });
  });

  router.put("/settings", (request, response, next) => {
    if (!notificationRepository) return sendUnavailable(response);
    if (!validateSettings(request.body)) {
      return requestError(response, "Settings must contain only a boolean remindersEnabled value.");
    }
    try {
      const settings = notificationRepository.setRemindersEnabled(request.body.remindersEnabled);
      if (notificationService) notificationService.refresh();
      response.json({
        settings,
        unreadCount: notificationRepository.unreadCount()
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/refresh", (_request, response, next) => {
    if (!notificationRepository || !notificationService) return sendUnavailable(response);
    try {
      response.json(notificationService.refresh());
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id/read", (request, response) => {
    if (!notificationRepository) return sendUnavailable(response);
    const id = validateId(request.params.id);
    if (!id) return requestError(response, "Notification ID is invalid.");
    const notification = notificationRepository.markRead(id);
    if (!notification) {
      return response.status(404).json({
        error: { code: "NOTIFICATION_NOT_FOUND", message: "The active notification was not found." }
      });
    }
    response.json({
      notification,
      unreadCount: notificationRepository.unreadCount()
    });
  });

  router.delete("/:id", (request, response) => {
    if (!notificationRepository) return sendUnavailable(response);
    const id = validateId(request.params.id);
    if (!id) return requestError(response, "Notification ID is invalid.");
    if (!notificationRepository.clear(id)) {
      return response.status(404).json({
        error: { code: "NOTIFICATION_NOT_FOUND", message: "The active notification was not found." }
      });
    }
    response.json({
      cleared: true,
      id,
      unreadCount: notificationRepository.unreadCount()
    });
  });

  return router;
}
