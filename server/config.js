export function loadConfig(env = process.env) {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number between 1 and 65535.");
  }

  const host = typeof env.HOST === "string" && env.HOST.trim()
    ? env.HOST.trim()
    : "0.0.0.0";
  const awsRegion = typeof env.AWS_REGION === "string" ? env.AWS_REGION.trim() : "";
  const bedrockModelId = typeof env.BEDROCK_MODEL_ID === "string" ? env.BEDROCK_MODEL_ID.trim() : "";
  const timeoutMs = Number(env.BEDROCK_TIMEOUT_MS || 25000);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000) {
    throw new Error("BEDROCK_TIMEOUT_MS must be between 1000 and 120000 milliseconds.");
  }
  const rateLimitWindowMs = Number(env.API_RATE_LIMIT_WINDOW_MS || 60000);
  if (!Number.isInteger(rateLimitWindowMs) || rateLimitWindowMs < 1000 || rateLimitWindowMs > 3600000) {
    throw new Error("API_RATE_LIMIT_WINDOW_MS must be between 1000 and 3600000 milliseconds.");
  }
  const rateLimitMax = Number(env.API_RATE_LIMIT_MAX || 30);
  if (!Number.isInteger(rateLimitMax) || rateLimitMax < 1 || rateLimitMax > 10000) {
    throw new Error("API_RATE_LIMIT_MAX must be between 1 and 10000.");
  }
  const corsAllowedOrigins = typeof env.CORS_ALLOWED_ORIGINS === "string"
    ? env.CORS_ALLOWED_ORIGINS.split(",").map(origin => origin.trim()).filter(Boolean)
    : [];

  return {
    port,
    host,
    awsRegion,
    bedrockModelId,
    bedrockTimeoutMs: timeoutMs,
    bedrockConfigured: Boolean(awsRegion && bedrockModelId),
    corsAllowedOrigins,
    apiRateLimitWindowMs: rateLimitWindowMs,
    apiRateLimitMax: rateLimitMax
  };
}
