import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AssistantServiceError } from "./bedrock-assistant.js";
import { RequestValidationError, validateAssistantChatRequest } from "./validate-chat.js";
import { createNotificationRouter } from "./notification-routes.js";
import { createTripRouter } from "./trip-routes.js";

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JSON_BODY_LIMIT = "32kb";

function sendFrontendFile(fileName) {
  return (_request, response, next) => {
    response.sendFile(path.join(APP_ROOT, fileName), error => {
      if (error) next(error);
    });
  };
}

export function createApp({
  assistantService = null,
  bedrockConfigured = false,
  bedrockRegionConfigured = bedrockConfigured,
  bedrockModelConfigured = bedrockConfigured,
  bedrockCredentialsStatus = "not_checked",
  tripRepository = null,
  notificationRepository = null,
  notificationService = null,
  corsAllowedOrigins = [],
  apiRateLimitWindowMs = 60000,
  apiRateLimitMax = 30
} = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: JSON_BODY_LIMIT, strict: true }));

  app.use((request, response, next) => {
    response.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cache-Control": "no-store"
    });

    const origin = request.headers.origin;
    if (origin) {
      let allowed = false;
      if (corsAllowedOrigins.length) {
        allowed = corsAllowedOrigins.includes(origin);
      } else {
        allowed = origin === `http://${request.headers.host}` || origin === `https://${request.headers.host}`;
      }
      if (!allowed) {
        return response.status(403).json({
          error: { code: "CORS_FORBIDDEN", message: "This origin is not allowed." }
        });
      }
      response.set("Access-Control-Allow-Origin", origin);
      response.set("Vary", "Origin");
      response.set("Access-Control-Allow-Headers", "Content-Type, Accept");
      response.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    }

    if (request.method === "OPTIONS") return response.sendStatus(204);
    next();
  });

  const rateWindows = new Map();
  app.use("/api", (request, response, next) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) return next();
    const now = Date.now();
    const key = request.ip || request.socket?.remoteAddress || "unknown";
    const previous = rateWindows.get(key);
    const window = !previous || now - previous.startedAt >= apiRateLimitWindowMs
      ? { startedAt: now, count: 0 }
      : previous;
    window.count += 1;
    rateWindows.set(key, window);

    if (window.count > apiRateLimitMax) {
      response.set("Retry-After", String(Math.ceil((apiRateLimitWindowMs - (now - window.startedAt)) / 1000)));
      return response.status(429).json({
        error: { code: "RATE_LIMITED", message: "Too many requests. Please wait and try again." }
      });
    }
    next();
  });

  app.get("/api/health", (_request, response) => {
    const credentialsStatus = typeof bedrockCredentialsStatus === "function"
      ? bedrockCredentialsStatus()
      : bedrockCredentialsStatus;
    const missing = [];
    if (!bedrockRegionConfigured) missing.push("AWS_REGION");
    if (!bedrockModelConfigured) missing.push("BEDROCK_MODEL_ID");
    if (bedrockConfigured && credentialsStatus === "unavailable") missing.push("AWS credentials");
    response.json({
      status: "ok",
      bedrockConfigured,
      bedrockReady: bedrockConfigured && credentialsStatus === "available",
      bedrock: {
        regionConfigured: bedrockRegionConfigured,
        modelConfigured: bedrockModelConfigured,
        credentialsStatus,
        missing
      }
    });
  });

  app.post("/api/assistant/chat", async (request, response) => {
    let payload;
    try {
      payload = validateAssistantChatRequest(request.body);
    } catch (error) {
      if (!(error instanceof RequestValidationError)) throw error;
      return response.status(400).json({
        error: { code: error.code, message: error.message }
      });
    }

    if (!bedrockConfigured || typeof assistantService !== "function") {
      return response.status(503).json({
        error: {
          code: "BEDROCK_NOT_CONFIGURED",
          message: "Amazon Bedrock is not configured. Set AWS_REGION and BEDROCK_MODEL_ID on the server, and configure AWS credentials."
        }
      });
    }

    try {
      const answer = await assistantService(payload);
      if (typeof answer !== "string" || !answer.trim()) {
        throw new AssistantServiceError(
          "BEDROCK_EMPTY_RESPONSE",
          "Amazon Bedrock returned no text response. Please try a different question.",
          502
        );
      }
      response.json({ answer: answer.trim() });
    } catch (error) {
      if (error instanceof AssistantServiceError) {
        return response.status(error.status).json({
          error: { code: error.code, message: error.message }
        });
      }
      response.status(502).json({
        error: {
          code: "BEDROCK_UNAVAILABLE",
          message: "Amazon Bedrock could not complete the request. Check model availability and try again."
        }
      });
    }
  });

  app.use("/api/trips", createTripRouter({ tripRepository, notificationService }));
  app.use("/api/notifications", createNotificationRouter({ notificationRepository, notificationService }));

  app.get("/", sendFrontendFile("index.html"));
  app.get("/index.html", sendFrontendFile("index.html"));
  app.get("/styles.css", sendFrontendFile("styles.css"));
  app.get("/risk-analysis.js", sendFrontendFile("risk-analysis.js"));
  app.get("/app.js", sendFrontendFile("app.js"));

  app.use("/api", (_request, response) => {
    response.status(404).json({ error: { code: "NOT_FOUND", message: "API endpoint not found." } });
  });
  app.use((_request, response) => {
    response.status(404).type("text/plain").send("Not found");
  });
  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    if (error?.type === "entity.too.large") {
      return response.status(413).json({
        error: { code: "REQUEST_TOO_LARGE", message: "Request is too large. Reduce the trip data or assistant question and try again." }
      });
    }
    if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, "body")) {
      return response.status(400).json({
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." }
      });
    }
    response.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "The server could not complete the request." }
    });
  });

  return app;
}
