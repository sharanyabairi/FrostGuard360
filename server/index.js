import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createBedrockAssistantService } from "./bedrock-assistant.js";
import { loadConfig } from "./config.js";
import { initializeDatabase } from "./database.js";
import { NotificationRepository } from "./notification-repository.js";
import { NotificationService } from "./notification-service.js";
import { TripRepository } from "./trip-repository.js";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const envResult = dotenv.config({ path: envPath });
if (envResult.error && envResult.error.code !== "ENOENT") {
  console.warn("Could not parse the project .env file; using process environment variables.");
}
const config = loadConfig();
const database = initializeDatabase();
const tripRepository = new TripRepository(database);
const notificationRepository = new NotificationRepository(database);
const notificationService = new NotificationService({
  database,
  tripRepository,
  notificationRepository
});
const assistantService = createBedrockAssistantService({
  region: config.awsRegion,
  modelId: config.bedrockModelId,
  timeoutMs: config.bedrockTimeoutMs
});
let bedrockCredentialsStatus = config.bedrockConfigured ? "checking" : "not_checked";
if (config.bedrockConfigured) {
  console.info("Checking AWS credentials using the AWS SDK default credential provider chain.");
  assistantService.checkCredentials()
    .then(available => {
      bedrockCredentialsStatus = available ? "available" : "unavailable";
      if (available) {
        console.info("AWS credentials are available to the Bedrock client. Model access is not yet verified.");
      } else {
        console.warn("AWS credentials were not resolved. Configure AWS SSO, a shared AWS profile, or an AWS runtime role.");
      }
    })
    .catch(() => {
      bedrockCredentialsStatus = "unavailable";
      console.warn("AWS credentials could not be resolved. Check the AWS SDK credential provider configuration.");
    });
} else {
  const missing = [];
  if (!config.awsRegion) missing.push("AWS_REGION");
  if (!config.bedrockModelId) missing.push("BEDROCK_MODEL_ID");
  console.warn(`Bedrock configuration missing: ${missing.join(", ")}.`);
  console.warn("AWS credentials use the AWS SDK default provider chain and will be checked after region and model ID are configured.");
}
const app = createApp({
  assistantService,
  bedrockConfigured: config.bedrockConfigured,
  bedrockRegionConfigured: Boolean(config.awsRegion),
  bedrockModelConfigured: Boolean(config.bedrockModelId),
  bedrockCredentialsStatus: () => bedrockCredentialsStatus,
  tripRepository,
  notificationRepository,
  notificationService,
  corsAllowedOrigins: config.corsAllowedOrigins,
  apiRateLimitWindowMs: config.apiRateLimitWindowMs,
  apiRateLimitMax: config.apiRateLimitMax
});

const server = app.listen(config.port, config.host, () => {
  console.log(`FrostGuard 360 server listening on ${config.host}:${config.port}`);
  console.log("Local trip storage is ready.");
  console.log("In-app notifications are ready; trip reminders are disabled by default.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close(() => {
      database.close();
      process.exitCode = 0;
    });
  });
}
