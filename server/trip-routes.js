import express from "express";
import {
  TripConflictError,
  TripRequestError,
  validateTripId,
  validateTripPayload
} from "./trip-validation.js";

function sendUnavailable(response) {
  response.status(503).json({
    error: { code: "TRIP_STORAGE_UNAVAILABLE", message: "Local trip storage is unavailable. Restart the server and try again." }
  });
}

function handleTripError(error, response, next) {
  if (error instanceof TripRequestError) {
    response.status(400).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof TripConflictError) {
    response.status(409).json({ error: { code: error.code, message: error.message } });
    return;
  }
  next(error);
}

function saveTripAndNotifications(tripRepository, notificationService, writeTrip) {
  const synchronize = () => {
    const trip = writeTrip();
    if (trip && notificationService) notificationService.synchronizeSavedTrip(trip);
    return trip;
  };
  const database = tripRepository.database;
  return typeof database?.transaction === "function"
    ? database.transaction(synchronize)()
    : synchronize();
}

export function createTripRouter({ tripRepository = null, notificationService = null } = {}) {
  const router = express.Router();

  router.get("/", (_request, response, next) => {
    if (!tripRepository) return sendUnavailable(response);
    try {
      response.json({ trips: tripRepository.listTrips() });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", (request, response, next) => {
    if (!tripRepository) return sendUnavailable(response);
    try {
      const id = validateTripId(request.params.id);
      const trip = tripRepository.getTrip(id);
      if (!trip) {
        return response.status(404).json({
          error: { code: "TRIP_NOT_FOUND", message: "The requested saved trip was not found." }
        });
      }
      response.json({ trip });
    } catch (error) {
      handleTripError(error, response, next);
    }
  });

  router.post("/", (request, response, next) => {
    if (!tripRepository) return sendUnavailable(response);
    try {
      const record = validateTripPayload(request.body);
      const trip = saveTripAndNotifications(
        tripRepository,
        notificationService,
        () => tripRepository.createTrip(record)
      );
      response.status(201).json({ trip });
    } catch (error) {
      handleTripError(error, response, next);
    }
  });

  router.put("/:id", (request, response, next) => {
    if (!tripRepository) return sendUnavailable(response);
    try {
      const id = validateTripId(request.params.id);
      const record = validateTripPayload(request.body, id);
      const trip = saveTripAndNotifications(
        tripRepository,
        notificationService,
        () => tripRepository.updateTrip(id, record)
      );
      if (!trip) {
        return response.status(404).json({
          error: { code: "TRIP_NOT_FOUND", message: "The saved trip to update was not found." }
        });
      }
      response.json({ trip });
    } catch (error) {
      handleTripError(error, response, next);
    }
  });

  router.delete("/:id", (request, response, next) => {
    if (!tripRepository) return sendUnavailable(response);
    try {
      const id = validateTripId(request.params.id);
      if (!tripRepository.deleteTrip(id)) {
        return response.status(404).json({
          error: { code: "TRIP_NOT_FOUND", message: "The saved trip to delete was not found." }
        });
      }
      response.json({ deleted: true, id });
    } catch (error) {
      handleTripError(error, response, next);
    }
  });

  return router;
}
