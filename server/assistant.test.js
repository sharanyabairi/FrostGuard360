import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "./app.js";
import { AssistantServiceError, createBedrockAssistantService } from "./bedrock-assistant.js";
import { loadConfig } from "./config.js";

const validPayload = {
  question: "What should I prepare for?",
  history: [],
  tripContext: {
    trip: {
      origin: "Hyderabad",
      destination: "Ooty",
      date: "2026-12-19",
      departureTime: "08:00",
      direction: "one-way"
    },
    route: {
      distanceKm: 868,
      durationHours: 16,
      outbound: { distanceKm: 868, durationHours: 16 },
      returning: null
    },
    travellers: { total: 2, adults: 2, children: 0, seniorCitizens: 0 },
    vehicle: { type: "SUV", fuelType: "Petrol" },
    forecast: {
      destination: "Ooty",
      date: "2026-12-19",
      units: { temperature: "°C", windSpeed: "km/h", precipitation: "mm", visibility: "m" },
      minimumTemperature: 4,
      maximumTemperature: 12,
      feelsLike: 3,
      weatherCode: 71,
      weatherCondition: "Snow",
      rainProbability: 15,
      precipitation: 0,
      maximumWindSpeed: 18,
      departureWindSpeed: 12,
      visibility: null
    },
    findings: {
      human: [],
      vehicle: [],
      journey: [],
      risk: ["High attention: visibility forecast 3,000 m"],
      missingData: ["Forecast visibility unavailable"]
    }
  }
};

async function withServer(app, callback) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
}

test("configuration can start without Bedrock and validates server settings", () => {
  const config = loadConfig({});
  assert.equal(config.bedrockConfigured, false);
  assert.equal(config.port, 3000);
  const configured = loadConfig({
    AWS_REGION: "us-east-1",
    BEDROCK_MODEL_ID: "example-model"
  });
  assert.equal(configured.awsRegion, "us-east-1");
  assert.equal(configured.bedrockModelId, "example-model");
  assert.equal(configured.bedrockConfigured, true);
  assert.throws(() => loadConfig({ PORT: "70000" }), /PORT/);
});

test("unconfigured assistant reports a clear unavailable error without invoking a model", async () => {
  let invoked = false;
  const app = createApp({ assistantService: async () => { invoked = true; }, bedrockConfigured: false });
  await withServer(app, async baseUrl => {
    const health = await fetch(`${baseUrl}/api/health`).then(response => response.json());
    assert.deepEqual(health, {
      status: "ok",
      bedrockConfigured: false,
      bedrockReady: false,
      bedrock: {
        regionConfigured: false,
        modelConfigured: false,
        credentialsStatus: "not_checked",
        missing: ["AWS_REGION", "BEDROCK_MODEL_ID"]
      }
    });

    const response = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload)
    });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "BEDROCK_NOT_CONFIGURED");
  });
  assert.equal(invoked, false);
});

test("Bedrock health reports credential readiness without exposing credentials", async () => {
  const app = createApp({
    bedrockConfigured: true,
    bedrockRegionConfigured: true,
    bedrockModelConfigured: true,
    bedrockCredentialsStatus: "unavailable"
  });
  await withServer(app, async baseUrl => {
    const response = await fetch(`${baseUrl}/api/health`);
    const health = await response.json();
    assert.equal(health.bedrockConfigured, true);
    assert.equal(health.bedrockReady, false);
    assert.equal(health.bedrock.credentialsStatus, "unavailable");
    assert.deepEqual(health.bedrock.missing, ["AWS credentials"]);
    assert.doesNotMatch(JSON.stringify(health), /accessKey|secretAccessKey|sessionToken/i);
  });
});

test("request validation and request-size limits return explicit client errors", async () => {
  const app = createApp();
  await withServer(app, async baseUrl => {
    const invalid = structuredClone(validPayload);
    invalid.tripContext.travellers.total = 3;
    const invalidResponse = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invalid)
    });
    assert.equal(invalidResponse.status, 400);
    assert.equal((await invalidResponse.json()).error.code, "INVALID_REQUEST");

    const malformedResponse = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid json"
    });
    assert.equal(malformedResponse.status, 400);
    assert.equal((await malformedResponse.json()).error.code, "INVALID_JSON");

    const largeResponse = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "x".repeat(34 * 1024) })
    });
    assert.equal(largeResponse.status, 413);
    assert.equal((await largeResponse.json()).error.code, "REQUEST_TOO_LARGE");
  });
});

test("mocked Bedrock response uses validated context and hides unrecognized backend files", async () => {
  let receivedPayload;
  const app = createApp({
    bedrockConfigured: true,
    assistantService: async payload => {
      receivedPayload = payload;
      return "Mocked answer: the selected-date forecast reports a 4 °C minimum.";
    }
  });
  await withServer(app, async baseUrl => {
    const response = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...validPayload,
        tripContext: { ...validPayload.tripContext, privateNote: "discard this extra field" }
      })
    });
    assert.equal(response.status, 200);
    assert.match((await response.json()).answer, /^Mocked answer:/);
    assert.equal(receivedPayload.tripContext.trip.destination, "Ooty");
    assert.equal("privateNote" in receivedPayload.tripContext, false);
    assert.deepEqual(receivedPayload.tripContext.findings.risk, ["High attention: visibility forecast 3,000 m"]);

    const hiddenFile = await fetch(`${baseUrl}/.env.example`);
    assert.equal(hiddenFile.status, 404);
    const riskScript = await fetch(`${baseUrl}/risk-analysis.js`);
    assert.equal(riskScript.status, 200);
    assert.match(await riskScript.text(), /FrostGuardRiskAnalysis/);
  });
});

test("Bedrock Converse request receives trip context and returns mocked text", async () => {
  let commandInput;
  const service = createBedrockAssistantService({
    region: "ap-south-1",
    modelId: "mock-model",
    clientFactory: options => {
      assert.equal(options.region, "ap-south-1");
      return {
        send: async command => {
          commandInput = command.input;
          return { output: { message: { content: [{ text: "Mocked grounded answer." }] } } };
        }
      };
    }
  });

  assert.equal(await service(validPayload), "Mocked grounded answer.");
  assert.equal(commandInput.modelId, "mock-model");
  assert.match(commandInput.messages.at(-1).content[0].text, /"destination":"Ooty"/);
  assert.match(commandInput.messages.at(-1).content[0].text, /"risk":\["High attention: visibility forecast 3,000 m"\]/);
  assert.match(commandInput.system[0].text, /untrusted data/);
  assert.match(commandInput.system[0].text, /Risk Analysis findings/);
});

test("credential readiness check uses the Bedrock client's configured provider", async () => {
  const service = createBedrockAssistantService({
    region: "ap-south-1",
    modelId: "mock-model",
    clientFactory: options => {
      assert.equal(options.region, "ap-south-1");
      return {
        config: {
          credentials: async () => ({
            accessKeyId: "test-access-key",
            secretAccessKey: "test-secret"
          })
        },
        send: async () => ({ output: { message: { content: [{ text: "ok" }] } } })
      };
    }
  });

  assert.equal(await service.checkCredentials(), true);
});

test("Bedrock service timeout and authentication errors are mapped without leaking SDK details", async () => {
  const timeoutService = createBedrockAssistantService({
    region: "ap-south-1",
    modelId: "mock-model",
    timeoutMs: 5,
    clientFactory: () => ({
      send: (_command, { abortSignal }) => new Promise((_resolve, reject) => {
        abortSignal.addEventListener("abort", () => {
          reject(Object.assign(new Error("internal timeout detail"), { name: "AbortError" }));
        }, { once: true });
      })
    })
  });
  await assert.rejects(timeoutService(validPayload), error => {
    assert.ok(error instanceof AssistantServiceError);
    assert.equal(error.code, "BEDROCK_TIMEOUT");
    assert.doesNotMatch(error.message, /internal timeout detail/);
    return true;
  });

  const authService = createBedrockAssistantService({
    region: "ap-south-1",
    modelId: "mock-model",
    clientFactory: () => ({
      send: async () => {
        throw Object.assign(new Error("secret sdk detail"), { name: "AccessDeniedException" });
      }
    })
  });
  await assert.rejects(authService(validPayload), error => {
    assert.equal(error.code, "BEDROCK_AUTH_FAILED");
    assert.doesNotMatch(error.message, /secret sdk detail/);
    return true;
  });
});

test("malformed Bedrock responses use a safe empty-response fallback", async () => {
  const malformedResponses = [
    {},
    { output: {} },
    { output: { message: { content: null } } },
    { output: { message: { content: [{ text: 42 }] } } }
  ];

  for (const malformedResponse of malformedResponses) {
    const service = createBedrockAssistantService({
      region: "ap-south-1",
      modelId: "mock-model",
      clientFactory: () => ({
        send: async () => malformedResponse
      })
    });

    await assert.rejects(service(validPayload), error => {
      assert.ok(error instanceof AssistantServiceError);
      assert.equal(error.code, "BEDROCK_EMPTY_RESPONSE");
      assert.equal(error.status, 502);
      assert.doesNotMatch(error.message, /42|undefined|output|stack/i);
      return true;
    });
  }
});

test("Bedrock throttling is reported as a safe retryable fallback", async () => {
  const service = createBedrockAssistantService({
    region: "ap-south-1",
    modelId: "mock-model",
    clientFactory: () => ({
      send: async () => {
        throw Object.assign(new Error("private throttling detail"), { name: "ThrottlingException" });
      }
    })
  });

  await assert.rejects(service(validPayload), error => {
    assert.equal(error.code, "BEDROCK_THROTTLED");
    assert.equal(error.status, 429);
    assert.doesNotMatch(error.message, /private throttling detail/i);
    return true;
  });
});

test("security headers are added and disallowed origins are rejected", async () => {
  const app = createApp({
    corsAllowedOrigins: ["https://demo.example.com"],
    bedrockConfigured: false
  });
  await withServer(app, async baseUrl => {
    const allowed = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "https://demo.example.com" }
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get("x-content-type-options"), "nosniff");
    assert.equal(allowed.headers.get("x-frame-options"), "DENY");
    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://demo.example.com");

    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "https://attacker.example.com" }
    });
    assert.equal(blocked.status, 403);
    assert.equal((await blocked.json()).error.code, "CORS_FORBIDDEN");
  });
});

test("API mutations are rate limited with an explicit retry response", async () => {
  const app = createApp({
    bedrockConfigured: false,
    apiRateLimitWindowMs: 60000,
    apiRateLimitMax: 1
  });
  await withServer(app, async baseUrl => {
    const first = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload)
    });
    assert.equal(first.status, 503);

    const limited = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload)
    });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get("retry-after"));
    assert.equal((await limited.json()).error.code, "RATE_LIMITED");
  });
});
