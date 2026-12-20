import "dotenv/config";
import { createBedrockAssistantService } from "./bedrock-assistant.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
if (!config.bedrockConfigured) {
  console.error("Bedrock smoke test is unavailable. Set AWS_REGION and BEDROCK_MODEL_ID.");
  process.exitCode = 2;
} else {
  const assistant = createBedrockAssistantService({
    region: config.awsRegion,
    modelId: config.bedrockModelId,
    timeoutMs: config.bedrockTimeoutMs
  });

  const payload = {
    question: "Give one concise winter preparation recommendation for this trip.",
    history: [],
    tripContext: {
      trip: {
        origin: "Chandigarh",
        destination: "Manali",
        date: "2026-12-21",
        departureTime: "07:00",
        direction: "one-way"
      },
      route: {
        distanceKm: 310,
        durationHours: 8,
        outbound: { distanceKm: 310, durationHours: 8 },
        returning: null
      },
      travellers: { total: 2, adults: 2, children: 0, seniorCitizens: 0 },
      vehicle: { type: "Car", fuelType: "Petrol" },
      forecast: {
        destination: "Manali",
        date: "2026-12-21",
        units: { temperature: "°C", windSpeed: "km/h", precipitation: "mm", visibility: "m" },
        minimumTemperature: -2,
        maximumTemperature: 5,
        feelsLike: -5,
        weatherCode: 71,
        weatherCondition: "Snow",
        rainProbability: 20,
        precipitation: 3,
        maximumWindSpeed: 18,
        departureWindSpeed: 10,
        visibility: 2500
      },
      findings: {
        human: ["Carry extra warm layers and emergency water."],
        vehicle: ["Check tyres and carry winter recovery equipment."],
        journey: ["Allow extra journey time and check official local advisories."],
        risk: ["High attention: forecast visibility 2,500 m"],
        missingData: []
      }
    }
  };

  try {
    const answer = await assistant(payload);
    console.log("Bedrock smoke test succeeded.");
    console.log(answer);
  } catch (error) {
    console.error(`Bedrock smoke test failed: ${error?.code || "BEDROCK_UNAVAILABLE"}`);
    console.error(error?.message || "Amazon Bedrock could not complete the request.");
    process.exitCode = 1;
  }
}
