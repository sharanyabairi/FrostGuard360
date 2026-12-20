# FrostGuard 360 Hackathon Submission

## 3–5 minute demo flow

1. Open the Overview and explain the dashboard's honest empty states.
2. Plan a trip with real destination, date, travellers, and vehicle information.
3. Confirm the review and show actual Open-Meteo forecast and OSRM route estimates.
4. Show Human Protection, Vehicle Protection, and Journey Intelligence findings.
5. Open Risk Analysis and explain category evidence, triggers, missing data, and route limitations.
6. Ask the AI Safety Assistant about the selected trip and show the trip-grounded Bedrock response.
7. Save or edit the trip, inspect My Trips, and show notification read/unread persistence.
8. Close with AWS configuration requirements and future database scaling.

## 9-slide presentation

1. **Title:** FrostGuard 360 – Winter Travel Safety Intelligence
2. **Problem:** Winter travellers need connected, understandable preparation guidance.
3. **Solution:** One trip-aware platform combining forecast, route estimates, checklists, and explainable risk.
4. **Core features:** Planner, weather, route estimates, human/vehicle/journey guidance, risk analysis, chat.
5. **System architecture:** Vanilla frontend, Express API, SQLite, Bedrock Runtime, public weather and route providers.
6. **AWS architecture:** Elastic Beanstalk or container runtime, IAM role, Bedrock, CloudWatch, HTTPS, persistent SQLite storage.
7. **AI and safety:** Grounded prompts, trip-context validation, no fabricated live conditions or diagnoses.
8. **Innovation and impact:** Transparent rule-based risk, zero-fabrication states, session and persistent planning.
9. **Challenges and next steps:** Live AWS verification, model access, horizontal database scaling, official-data integrations.

## Project description

FrostGuard 360 is a winter-travel planning and safety intelligence platform for travellers preparing for cold-weather journeys. It combines trip details, selected-date forecast data, estimated routes, transparent preparation rules, explainable risk findings, persistent trip records, and an optional Bedrock-powered assistant.

## Unique selling points

- Trip-specific preparation rather than generic advice.
- Rule-based findings with visible evidence and triggers.
- Clear separation of forecasts, estimates, observations, and unavailable data.
- Backend-only Bedrock credentials and trip-context validation.
- Local SQLite persistence that remains usable without AWS.
- Professional responsive dashboard with accessible empty and error states.

## AWS explanation

- **Amazon Bedrock Runtime:** optional trip-grounded conversational explanations.
- **IAM:** runtime-only least-privilege model invocation permission.
- **Elastic Beanstalk/App Runner/ECS:** Express backend hosting.
- **CloudWatch:** application and deployment logs.
- **HTTPS:** load-balancer or platform certificate.
- **EBS/EFS or Elastic Beanstalk storage:** preserve SQLite while scaling remains intentionally single-instance.

## Challenges and solutions

- **AI without fabricated facts:** strict context validation and grounded system instructions.
- **Weather and route uncertainty:** explicit provider and forecast limitations.
- **Local and cloud persistence:** keep SQLite initially rather than forcing unnecessary migration.
- **AWS dependency:** application remains usable when Bedrock is unavailable.
- **Public trip APIs:** document the remaining lack of per-user authentication and add it before production use.
