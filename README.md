# FrostGuard 360

FrostGuard 360 is a winter-travel planning prototype for traveller preparation, vehicle readiness, weather-aware journey planning, and optional AI safety guidance. The existing vanilla HTML/CSS/JavaScript dashboard is served by a small Node.js/Express backend that invokes Amazon Bedrock only when configured.

## Current workspace and architecture

The application is the nested `FrostGuard360` folder. Its current application files are:

```text
FrostGuard360/
├── .env.example             # Server configuration names and safe defaults
├── .gitignore               # Excludes local environment files and dependencies
├── app.js                   # UI, trip analysis, saved-trip lifecycle, and session-only chat
├── index.html               # Dashboard and assistant interface
├── risk-analysis.js         # Explainable, rule-based trip-risk assessment
├── package.json             # Node scripts and server dependencies
├── package-lock.json        # Locked npm dependency versions
├── README.md
├── server/
│   ├── app.js               # Express routes and allow-listed frontend files
│   ├── assistant.test.js    # Backend/API tests with mocked Bedrock
│   ├── bedrock-assistant.js # Server-only Bedrock Converse service
│   ├── config.js            # Environment configuration validation
│   ├── database.js          # SQLite initialization outside public files
│   ├── index.js             # Local server startup
│   ├── risk-analysis.test.js # Controlled risk-engine fixture tests
│   ├── schema.sql           # Local SQLite schema
│   ├── trip-repository.js   # Parameterized SQLite data-access layer
│   ├── trip-routes.js       # Validated saved-trip REST API
│   ├── trip-validation.js   # Trip and completed-analysis validation
│   ├── trips.test.js        # Isolated temporary-database tests
│   └── validate-chat.js     # Request and trip-context validation
├── styles.css               # Responsive dark navy and cyan visual theme
└── node_modules/            # Installed dependencies; not committed
```

The parent workspace also contains a `.vscode/settings.json` and a Python `.venv`; neither is used by this Node.js application. SQLite persistence is implemented for local development. No user-account system has been added.

### What works today

- The page provides trip planning, traveller and vehicle inputs, weather and route result panels, general safety advice, and a downloadable text report.
- `app.js` calls the Open-Meteo Geocoding and Forecast APIs and the public OSRM driving-route endpoint directly from the browser. These real network requests require an internet connection and can fail or be rate-limited.
- The Express server serves the frontend and provides the AI assistant API. Bedrock answers are only generated when AWS region, model ID, credentials, and model access are configured; otherwise the API returns a clear unavailable error.
- Transparent Risk Analysis summarizes weather, forecast visibility, human preparation, vehicle preparedness, and journey findings from the latest successful trip analysis. It reports categories and evidence, not a numeric composite risk score.
- The UI and responsive styling are already established. Keep `index.html` and `styles.css` as the design baseline and evolve them rather than replacing them.
- Safety scores are explicitly described as illustrative, and the page includes appropriate limitations and emergency-advice disclaimers.

### Gaps and improvements to address in later phases

- The transparent Human, Vehicle, and Journey recommendations remain rule-based. Only the optional chat endpoint uses Bedrock; it does not replace those findings.
- Successfully analyzed trips and their route, weather, protection, journey, and risk-analysis snapshots are stored in local SQLite. The active planner state and chat history remain in page memory and are cleared on refresh.
- Location names and coordinates are sent to Open-Meteo and OSRM from the browser. Saved trip details, including traveller categories and optional notes, are stored in the local SQLite database after analysis; there are no accounts or per-user access controls.
- Open-Meteo currently provides a bounded forecast window. The trip planner now rejects a selected date outside the dates returned for that destination instead of substituting another day's forecast.
- Current risk scores are simple weather-based heuristics. The route score does not analyze route segments, road conditions, closures, or live traffic. They must remain clearly labelled as indicative until a validated methodology and appropriate data sources exist.
- Visibility is forecast data when available, not a verified road-level observation. OSRM gives an indicative route and duration, not live traffic or road status.
- The vehicle make/model catalog is a small hard-coded sample and advice is general, not vehicle-specific. Catalog completeness and recommendation claims need review before production use.
- Automated Node tests cover the backend assistant contract and the risk engine's controlled rule fixtures. They do not replace browser checks or live Open-Meteo/OSRM/Bedrock validation.

## Recommended architecture

The project keeps the existing **vanilla HTML/CSS/JavaScript** frontend and uses a small **Node.js + Express** server. Express is beginner-friendly, uses JavaScript on both sides, serves the UI from the same origin, validates API requests, and keeps AWS credentials and Bedrock calls on the server. Open-Meteo and OSRM are still called from the browser by the existing trip-analysis code.

Local trip persistence uses **SQLite** through the `better-sqlite3` library. SQL access is isolated in a repository layer so the storage implementation can later be replaced without coupling page or safety logic to a database. This step does not implement DynamoDB.

The current request flow is:

```text
Browser UI ───────────────→ Open-Meteo / OSRM
    │
    ├→ Express /api/assistant/chat → Bedrock Runtime (server only)
    └→ Express /api/trips → Trip repository → SQLite (outside public files)

The browser-side `risk-analysis.js` evaluates the same successfully analyzed trip and is served through an explicit Express allowlist route.
```

Open-Meteo and OSRM are used for their existing weather and estimated-route features. Verify provider terms, availability, and production suitability before deployment. Never put API keys, AWS credentials, or other secrets in HTML, CSS, JavaScript, or committed configuration.

## Current folder structure

The SQLite and trip API modules below are implemented without moving the existing UI:

```text
FrostGuard360/
├── index.html
├── styles.css
├── app.js
├── risk-analysis.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── README.md
├── server/
│   ├── app.js
│   ├── assistant.test.js
│   ├── bedrock-assistant.js
│   ├── config.js
│   ├── database.js
│   ├── index.js
│   ├── schema.sql
│   ├── trip-repository.js
│   ├── trip-routes.js
│   ├── trip-validation.js
│   ├── risk-analysis.test.js
│   ├── trips.test.js
│   └── validate-chat.js
└── node_modules/                  # Installed locally; ignored by Git
```

## Step 2: Professional Dashboard UI

The existing page is now presented inside a responsive dashboard shell while retaining the original trip form, weather/route reporting, advice, and report download flow.

- Sidebar navigation switches between Overview, Plan a Trip, Human Protection, Vehicle Protection, Journey Intelligence, Risk Analysis, AI Safety Assistant, My Trips, and Settings. On small screens the sidebar opens as a dismissible mobile menu.
- Overview uses explicit empty states until a real trip analysis succeeds. Forecast details, safety indicators, and session trip counts are populated only from the actual Open-Meteo and OSRM responses used by the existing analysis.
- Successful analyses appear in the overview for the current page session and are persisted in local SQLite for My Trips. The active planner state is cleared on refresh.
- Human Protection, Vehicle Protection, Journey Intelligence, and Risk Analysis provide trip-specific findings. The AI Safety Assistant sends the latest analyzed trip's minimal context, including risk findings, through Express to Bedrock when configured.
- The planner now clarifies that location names and coordinates are sent to Open-Meteo and OSRM when analysis is requested.
- No UI framework or additional library was introduced.

### Dashboard smoke-test checklist

1. Start the app from the nested `FrostGuard360` folder with `npm run dev`, then open `http://127.0.0.1:3000`.
2. Select every sidebar item and confirm its page opens with the correct active navigation state. Use browser Back/Forward to check navigation history.
3. At a narrow viewport (for example 390 px), open the menu, select a page, dismiss it with the backdrop or Escape, and confirm the content remains usable. Repeat at tablet and desktop widths.
4. Choose **Plan a Trip**, enter a destination such as `Ooty, Tamil Nadu`, select a travel date, and submit. With internet access, confirm that a successful response populates Journey Intelligence, the overview weather/safety summaries, and this-session trip history.
5. Confirm that the initial overview shows empty/unknown values rather than fabricated forecast or trip data. Refresh and verify session history is cleared.
6. Download the trip report and inspect the browser developer console for JavaScript errors. If an API request fails, check that the existing error message is shown instead of fabricated live results.

Weather and route checks require the public Open-Meteo and OSRM services to be reachable. Their availability and forecast coverage are not guaranteed.

## Step 3: Complete Trip Planning Module

The planner now collects and reviews trip details before calling the existing analysis integrations.

- **Trip details:** starting location, destination, travel date, preferred departure time, and one-way or round-trip selection.
- **Vehicle details:** car, bike, SUV, bus, truck, or electric vehicle; fuel/power type; dependent brand/model options; and an “Other / not listed” path for user-entered names. The app does not infer specifications for listed or custom models.
- **Traveller details:** total, adults, children, and senior-citizen counts, plus optional special-assistance notes. Category counts must be non-negative whole numbers and add up to the positive total; no arbitrary group-size cap is imposed.
- **Preferences:** family, friends, solo, or business trip, with optional additional requirements.
- **Review and validation:** friendly inline validation covers required route/time/type selections, identical locations, past dates, custom “Other” values, and traveller totals. A review summary offers **Edit Trip** or **Analyze My Trip**. No weather or route request is made before the user confirms the summary.
- **Forecast integrity:** the requested date must exactly occur in Open-Meteo's returned daily dates. An unavailable date or selected-hour forecast is reported in the review step; the planner does not silently use a different date. Hourly values use the selected clock hour in the destination's local timezone and are not represented as arrival-time conditions.
- **Route integration:** one-way trips retain the OSRM estimate. Round trips request separate outbound and return routes and show the combined estimate and each leg.
- **Trip data:** the confirmed trip object remains in page memory for the current session and is included in the report. After all analysis succeeds, it is saved to local SQLite. Only location names/coordinates are sent to public weather and route providers; special-assistance and additional-requirement notes are not sent to them.
- Loading, success, and error messages are exposed in the interface. Existing dashboard summaries, trip history, weather/route results, advice, and report download continue to use actual successful analysis results.

### Trip planning test checklist

1. A valid Hyderabad-to-Ooty trip: review the details, analyze with internet access, and confirm the exact forecast date and OSRM route are displayed.
2. Set starting location and destination to the same value: review should show an error and not open the summary.
3. Enter a date before today: review should be blocked with a past-date message.
4. Make the traveller counts disagree (for example total 3, adults 2, children 0, seniors 0): review should be blocked until they add up.
5. Clear a required location or travel date: review should show a friendly required-field message.
6. Select a supported brand and “Other / not listed” model: enter a custom model name and confirm it appears in the summary without a generated specification.
7. Choose a date well beyond the forecast window: analysis should show the returned Open-Meteo date range and must not show weather or request a route for a substituted date.
8. Complete a successful analysis, then check the dashboard and My Trips for the actual result; download the report and inspect the browser console.

## Step 4: Live Weather Intelligence

The Journey Intelligence view now presents an Open-Meteo current-model snapshot alongside the selected travel date and every daily date returned for that request. It reuses the existing geocoded destination and forecast request; it does not make a second weather call to populate the dashboard.

### Data requested and displayed

- **API endpoints:** Open-Meteo Geocoding (`https://geocoding-api.open-meteo.com/v1/search`) resolves trip locations; Open-Meteo Forecast (`https://api.open-meteo.com/v1/forecast`) returns current-model, hourly, and daily fields. Requests are made from the browser only after trip analysis is confirmed; no API key is required or embedded.
- **Current model conditions:** temperature, apparent (“feels-like”) temperature, relative humidity, weather code/condition, wind speed and direction, precipitation, sea-level pressure, plus the provider's current-data timestamp.
- **Selected travel date:** minimum/maximum temperature, weather condition, maximum rain probability, maximum wind speed, precipitation total, sunrise, sunset, and hourly forecast visibility for the selected departure hour.
- **Daily forecast period:** date, minimum/maximum temperature, WMO weather condition and icon, rain probability, maximum wind speed, and precipitation total for each daily date returned (up to the requested 16-day forecast).
- **Weather interpretation:** transparent, local rules highlight selected-date lows at or below 5 °C (freezing at or below 0 °C), wind at or above 30 km/h, rain probability at or above 40% or non-zero precipitation, snow weather codes, forecast visibility under 5 km, and daily precipitation of at least 10 mm. These thresholds are prototype awareness rules—not official warnings or certified safety predictions. A threshold not being reached is not an all-clear.

### Units and limitations

The forecast request explicitly asks for Celsius, km/h, and millimetres. Relative humidity and precipitation probability are shown as percentages; pressure uses the Open-Meteo-returned pressure unit (normally hPa); visibility is converted from the provider's returned metres to kilometres. Units from the response are retained in the structured weather object and displayed with the values.

Open-Meteo's `current` values are model-based current conditions, not observations from the destination or route. Their provider timestamp and destination timezone are shown. Daily values are forecast estimates; hourly visibility is a forecast at the selected destination and departure hour, not actual road visibility or estimated arrival weather. The API's available forecast window is bounded and may vary. The selected travel date must match an exact returned daily date and the requested departure hour must exist; the planner does not silently substitute dates or hours. An out-of-range date continues to block route analysis.

Missing individual fields display **Not provided** and do not become zeroes. Invalid geocoding returns a location-specific message. HTTP, malformed-response, and network failures from Open-Meteo produce a visible analysis error; while the request is running, the trip planner announces the weather lookup. No sample or fallback weather values are presented as actual API data. A successful response is retained in the current page session and reused by Journey Intelligence, the overview, risk indicators, and trip report.

### Step 4 test checklist

1. Analyze Hyderabad to Ooty for a date in the returned forecast window; verify destination, timestamp, current data, daily forecast cards, and selected-date highlight.
2. Try another geocodable destination and verify its returned location/timezone and selected date are shown.
3. Enter an unresolvable location and confirm a friendly location-search error.
4. Choose a date outside the returned period; confirm the available date range is named, the date is not substituted, and OSRM is not requested.
5. Simulate an Open-Meteo HTTP/network failure and confirm a visible error without weather placeholders being replaced by fabricated readings.
6. Simulate a valid response with individual weather fields missing; confirm those fields display **Not provided** while available weather and daily forecast data remain usable.
7. Check the Journey Intelligence view at mobile, tablet, and desktop widths; forecast and rule cards should wrap without horizontal overflow.
8. Complete a real trip analysis, confirm the OSRM route remains present, then generate the trip report and verify it contains both current and selected-date weather details.

### Step 4 verification results

- `node --check app.js` passed.
- **Real Hyderabad → Ooty analysis:** Open-Meteo geocoding resolved the destination to Udhagamandalam, the exact `2026-12-19` forecast was selected and highlighted among 16 returned daily cards, and OSRM returned the existing 868 km one-way route estimate. No JavaScript page errors were observed.
- **Invalid geocoding:** a controlled empty-results response produced the expected location-specific error for an unresolvable destination.
- **Out-of-range date:** a real request for `2099-01-01` reported the provider's `2026-12-18`–`2027-01-02` range, retained the requested date in the review, and made zero OSRM requests.
- **Network failure:** an intercepted Open-Meteo request abort produced a visible connection error; no route analysis was started.
- **Missing fields:** a controlled forecast response omitted current humidity/pressure, hourly visibility, and sunrise/sunset. Available readings and the route still rendered; omitted values displayed **Not provided**.
- **Responsive layout:** at configured 390, 768, and 1280 px viewports, document/body widths matched the browser-reported viewport widths; no duplicate IDs were found.
- **Report:** the report Blob was generated and its text included current conditions, API destination, selected date, forecast period, and OSRM route details. The browser harness did not emit a native download event, so the file-save gesture itself was not independently confirmed there.

Open-Meteo and OSRM data are time-dependent, and simulated failure/missing-field cases use browser-only controlled responses; those mocks are not part of the application.

## Step 5: Human Protection

The Human Protection page uses the latest successfully analyzed trip. Traveller details are reused from the planner; users do not re-enter counts. The module does not add another API request and does not change the existing Open-Meteo, OSRM, Journey Intelligence, or report flow.

### Implemented

- **Traveller summary:** route, selected travel date, total/adult/child/senior-citizen counts, special-assistance note, and the Open-Meteo destination used for the forecast.
- **Personalized clothing preparation:** separate cards appear only for traveller categories with a positive count. Each includes base layers, insulation, jacket, gloves, socks, footwear, head/neck layers, and rain protection, with a reason for each recommendation. Children receive extra-clothing, supervision, and exposure guidance; senior citizens receive footwear, rest-break, and cold-care guidance; adults receive hydration and emergency-supply guidance.
- **Forecast basis:** uses the selected-date daily low and departure-hour feels-like temperature when available. The lower available temperature drives the clothing tier: at or below 5 °C recommends warm insulation; above 5 °C through 15 °C recommends a mid-weight layer; above 15 °C suggests a light adjustable layer. Missing temperature values are shown as **Not provided** and do not become invented readings.
- **Cold-weather awareness:** general guidance covers cold exposure, possible hypothermia/frostbite warning signs, staying dry, hydration, warming breaks, shelter, and emergency preparedness. This is not medical diagnosis or treatment; serious symptoms require urgent medical help.
- **Interactive checklist:** 11 items cover warm clothes, extra socks, gloves/cap, water, first aid, personal medicines, charged phone, power bank, emergency contacts, rain protection, and food/snacks. Completion count and percentage update interactively. Checklist state is in memory only, resets after a new successful analysis, and is included in the trip report.
- **Weather-aware preparation:** transparent prototype rules show the values behind each note: low/feels-like temperature at or below 5 °C (freezing at or below 0 °C), selected-date or departure-hour wind at or above 30 km/h, rain probability at or above 40% or non-zero precipitation/rain-related codes, snow weather codes, and selected-hour forecast visibility below 5 km. These are preparation heuristics, not official alerts; a rule not triggered is not an all-clear.
- **Report and responsive layout:** the downloadable trip report includes category-specific recommendations, their reasons, safety guidance, weather-rule evidence, and checklist completion. Cards adapt to tablet and mobile widths.

### Data and limitations

Traveller details come from the selected trip already held in page memory. Weather values come from the same Open-Meteo response used by Journey Intelligence: daily minimum/maximum and selected departure-hour apparent temperature, wind, and visibility. Units use the returned weather units (normally °C and km/h); visibility is rendered in kilometres. The forecast location is displayed so the user can see which destination was queried.

Forecast visibility is a model estimate at the destination and selected departure hour, not actual observed road visibility. The module cannot report road closures, road-surface ice, or local alerts. Rule thresholds are illustrative and are not validated medical or official safety advice. Recommendations are general rather than medical, age-specific clinical, or garment/specification advice. The checklist is not persisted across refreshes and is not an account or database feature. No Human Protection or AI API was added.

### Step 5 verification results

- `node --check app.js` passed.
- Browser end-to-end trip flow used controlled in-page Open-Meteo and OSRM response fixtures for Hyderabad → Ooty. The existing planner review, analysis-success path, route rendering, and Human Protection navigation completed; the mixed group rendered adult, child, and senior-citizen cards with the exact selected-date/selected-hour fixture values. No page JavaScript errors were observed in that flow.
- Adults-only and children-only rendering were checked; zero-count categories were absent. A mixed group showed all three categories and the special-assistance note. The latest successful re-analysis replaced the previous traveller group, updated warm-weather recommendations, and reset the checklist to 0 of 11.
- Cold/snow/wind/precipitation/visibility fixture values triggered the corresponding transparent advice. Missing temperature/precipitation/weather-code/visibility values displayed **Not provided** or **Data unavailable** rather than fabricated values. A warmer fixture did not trigger the cold/wind/rain/snow/visibility thresholds.
- The 11-item checklist was exercised: checking one item displayed 1 of 11; generated report text included the Human Protection section, child recommendations, checked checklist item, and forecast-visibility disclaimer.
- At the tested narrow mobile viewport, document and body scroll widths matched the layout client width (no horizontal overflow). Planner, route rendering, Journey Intelligence analysis, and the existing report generation code path remained functional in the mocked end-to-end flow.

These Step 5 browser checks used controlled API-shaped fixtures; they verify application behavior without claiming fresh live provider data. Existing Step 4 real-provider checks are recorded above. The project still has no automated test suite.

## Step 6: Vehicle Protection

The Vehicle Protection page now uses the vehicle selected in the latest successfully analyzed trip. Vehicle type, fuel/power type, brand, and model are read from the trip planner; the module never asks for those details again and does not infer a vehicle's technical specifications. It reuses the already-fetched Open-Meteo forecast and adds no weather or route requests.

### Implemented

- **Vehicle summary:** route, selected travel date, vehicle category, fuel/power type, brand/model, and actual forecast destination.
- **Fuel-specific preparation:** separate guidance for petrol, diesel, electric vehicles, CNG, and hybrids. LPG or other unclassified fuels receive general manual/qualified-service guidance rather than unsupported fuel-specific claims.
  - Petrol guidance explicitly notes that petrol does not freeze at ordinary hill-station winter temperatures.
  - Diesel guidance explains cold-flow/waxing/gelling only at sufficiently low temperatures for the fuel and vehicle, recommends manufacturer-approved winter-fuel guidance, and includes fuel-filter checks. It does not invent a temperature threshold or additive.
  - EV guidance covers possible cold-related range reduction without calculating range, supported battery preconditioning, charging planning, compatible cable protection/storage, tyres, and high-voltage service limits.
  - CNG guidance covers manufacturer cold-start instructions, qualified system service, battery/coolant checks, tyres, and emergency preparation.
  - Hybrid guidance covers high-voltage awareness, 12V battery condition, oil/coolant where applicable, and manufacturer-specific operating instructions.
- **Selected-trip weather:** displays destination, date, minimum/maximum temperature, departure feels-like temperature, and returned condition. Rule-based cards explain cold/freezing, snow code, precipitation, forecast visibility, and wind signals using their returned values; unavailable fields display **Not provided**/**Data unavailable**.
- **Readiness checklist:** 11 items cover battery, tyres/pressure, coolant, oil where applicable, fuel/charging plan, brakes, lights, wipers, emergency kit, and spare/tools where applicable. Progress is an in-memory checklist snapshot and resets after a new successful analysis. For a battery-electric vehicle, engine oil is marked not applicable and excluded from the applicable-item percentage.
- **Emergency kit:** first aid, torch, power bank, water, blanket, reflective warning triangle, basic tools, phone charger, and emergency contacts. EVs additionally receive compatible charging-cable guidance; CNG, hybrid, motorcycle, and commercial vehicle notes address relevant limitations without inventing required equipment.
- **Safety warnings and report:** includes owner's-manual, hot coolant, unsupported vehicle, unsafe roadside repair, and qualified-mechanic warnings. The downloadable report retains the earlier trip, weather, route, and Human Protection content, and now also includes Vehicle Protection recommendations, weather evidence, emergency kit, warnings, and checklist completion.

### Data and limitations

Weather values are the selected trip's existing Open-Meteo daily low/high, selected departure-hour apparent temperature, weather code, precipitation, wind, and visibility. Displayed units use the returned weather units (normally °C, km/h, and mm; visibility is presented in km). Thresholds (5 °C cold, 0 °C freezing, 30 km/h wind, 40% precipitation probability, and 5 km forecast visibility) are prototype awareness rules, not official alerts or mechanical diagnoses. Forecast visibility is not observed road visibility; the app does not show road closures, current traffic, or actual road-surface conditions.

Recommendations are general preparation prompts. Consult the specific owner's manual and qualified service for correct oil/coolant, tyre pressure, fuel compatibility, CNG or high-voltage procedures, and equipment. EV range and charging availability are not calculated. Checklist progress is kept only in the current page session; it is not saved to local storage, an account, or a database.

### Step 6 verification results

- `node --check app.js` passed.
- Browser-tested a mocked Hyderabad → Ooty planner/analysis flow with petrol, cold/snow fixture values, and OSRM route response. Vehicle Protection displayed the selected trip's vehicle and forecast; the cold/freezing signal was explained with the returned values. The existing Human Protection page and route/result flow remained available.
- Generated recommendation plans for petrol, diesel, electric, CNG, and hybrid vehicles. Confirmed diesel cold-flow/filter guidance, EV range/charging/cable guidance, CNG qualified-service guidance, and hybrid high-voltage/12V guidance. Petrol guidance explicitly states that petrol does not freeze at ordinary hill-station winter temperatures.
- Re-analyzed a warm-weather electric-vehicle trip: EV checklist showed engine oil as not applicable and counted 10 applicable items; checklist progress reset. Warm fixture values did not trigger cold, precipitation, wind, snow, or low-visibility rules.
- Tested missing weather fields: vehicle weather rules reported unavailable values instead of filling them with samples; the EV range note stated that temperature data was unavailable and gave no range estimate.
- Checked the readiness checklist at 1 of 11 and verified the report text included the checked item, fuel-specific recommendation, emergency kit, and safety warnings.
- At a narrow mobile viewport, document/body scroll widths matched the layout client width; no duplicate IDs or browser page errors were found.

Step 6 browser checks used controlled API-shaped fixtures, not fresh live Open-Meteo/OSRM data. The prototype still has no automated test suite.

## Step 7: Journey & Fog Safety Intelligence

Journey Intelligence now uses the successfully analyzed trip's existing OSRM route and Open-Meteo selected-date forecast. It does not issue duplicate weather or routing requests. The module refreshes with each successful trip analysis and is included in the downloadable text report.

### Implemented

- **Route summary:** starting location, destination, selected travel date, preferred departure time, one-way/round-trip type, total OSRM distance and estimated duration. Round trips also display each outbound and return leg. OSRM is an estimated route and duration only; it does not provide live traffic, road closures, or current road status.
- **Forecast visibility:** shows the selected destination/departure-hour forecast visibility in the response's unit (normally metres), also converted to kilometres, with a transparent category and thresholds:
  - Good: at least 10,000 m (10 km).
  - Reduced: at least 5,000 m and less than 10,000 m (5 km to under 10 km).
  - Poor: less than 5,000 m (5 km).
  - Unavailable: no value returned; the module does not treat missing data as good visibility.
- **Weather summary:** selected-date minimum/maximum temperatures, selected-hour feels-like temperature, rain probability, daily precipitation, WMO condition/code, daily maximum and departure-hour wind, and selected-hour forecast visibility. Missing values are explicitly listed in a data-quality section and remain **Not provided**.
- **Transparent concern rules:** cold awareness when the selected-date low or departure feels-like value is at or below 5 °C (freezing at or below 0 °C); rain/precipitation when probability is at least 40%, precipitation is non-zero, or a rain-related WMO code is returned; a separate higher-precipitation note at 10 mm/day; snow codes; fog codes 45/48; wind at or above 30 km/h; and reduced/poor forecast visibility. Each shown concern includes the returned evidence and a plain-language preparation note. These are prototype rules, not official alerts or validated risk scores.
- **Driving preparation:** practical guidance covers reducing speed when actual visibility is poor, increasing following distance, appropriate headlights and avoiding high beams in fog, avoiding sudden braking, stopping safely if conditions are unsafe, avoiding nonessential travel in severe conditions, and checking official road/weather advisories.
- **Readiness summary:** describes the route estimate, count of triggered prototype weather concerns, and unavailable fields. It explicitly states that no thresholds triggered is not an all-clear and does not create a combined risk score.
- **Railway information:** shown as unavailable because no supported railway status API is connected; no train delay or disruption claims are made.
- **Responsive layout:** route metadata, visibility, weather metrics, concern cards, readiness facts, and driving guidance adapt across desktop, tablet, and mobile layouts.

### Data sources and limitations

Open-Meteo supplies destination weather values, including daily minimum/maximum temperature, precipitation probability/total, weather code, maximum wind and the hourly visibility and feels-like/wind values selected for the requested departure hour. The application requires an exact matching forecast date and existing departure hour; it does not silently substitute another date or hour. OSRM supplies route geometry-derived distance and duration estimates, not live traffic or road status. Route and forecast information is destination/route-level planning context; no route-segment weather analysis is performed.

Forecast visibility is model-based at the selected destination and departure hour. It is not observed road visibility and the app does not detect real-time fog. A fog weather code is likewise a destination forecast condition, not a road observation. The listed visibility and weather thresholds are illustrative prototype rules, not official warning criteria. Forecast concerns do not confirm wet/slippery roads, snow or ice on the route, closures, or safe/unsafe travel. Follow current official advisories. Missing fields are surfaced as unavailable; they are not replaced with sample values. Railway monitoring is unavailable.

### Step 7 verification results

- `node --check .\FrostGuard360\app.js` passed from the workspace parent directory.
- Browser test used controlled Open-Meteo and OSRM-shaped responses for Hyderabad → Ooty. The one-way analysis succeeded with a 120 km / 2-hour route estimate. A 4,200 m visibility value displayed as `4200 m (4.2 km)` and was categorized Poor; cold/freezing, rain (75%), 12 mm precipitation, snow code 71, 38 km/h wind, and low-visibility concerns displayed with their fixture evidence.
- The generated report text included Journey & Fog findings, visibility category/threshold, snow concern, winter-driving guidance, OSRM limitation, and railway-unavailable status. Existing Human and Vehicle Protection route summaries remained populated after the analysis.
- Boundary fixtures categorized 10,000 m as Good, 5,000 m as Reduced, 4,999 m as Poor, and missing visibility as Unavailable. Fog code 45 and snow code 73 produced separate forecast concerns. Missing all nine checked weather metrics produced nine explicit data warnings and no false weather concerns. A warm, clear fixture triggered no configured concerns while retaining the explicit no-all-clear wording.
- A round-trip fixture rendered the Round trip label and separate 120 km / 2-hour outbound and return legs.
- At the browser's tested responsive widths, document, body, and app-shell scroll widths matched the client width; duplicate IDs were absent. Controlled fixture checks are not live provider data. At Step 7, no automated suite existed; Step 8 adds backend tests but not a full browser end-to-end suite.

## Step 8: AI Safety Assistant

The AI Assistant page is now a responsive chat interface. It uses only the latest successfully analyzed trip and sends a minimized context (route/date/time, route estimates, traveller counts, vehicle type/fuel, selected forecast values, existing protection/journey/risk findings, and unavailable-data notes) to the same-origin Express API. Traveller assistance notes, vehicle brand/model, and other unnecessary personal details are not included. Editing or resetting the planner marks that analysis stale; the assistant requires a successful re-analysis before sending another question. A newly analyzed trip clears the previous conversation.

The browser keeps the visible conversation in memory only for this page session. The Express service does not store or log chat content or trip context. Messages are rendered as text, request JSON is limited to 32 KB, and normalized trip context is limited to 10 KB. Backend validation enforces field types, sizes, date consistency, traveller totals, and one-way/round-trip route shape. The backend serves only the UI allowlist and API routes.

### Backend and Bedrock setup

Requirements: Node.js 20 or newer and npm.

1. In VS Code, open the nested `FrostGuard360` app folder that contains `package.json`.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Create a local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Set `AWS_REGION` to an enabled Bedrock region and `BEDROCK_MODEL_ID` to a model or inference profile available to your account in that region. The example uses `ap-south-1` and the existing `apac.amazon.nova-lite-v1:0` inference profile. That profile may route inference across its supported Asia-Pacific regions; confirm current availability and data-residency requirements before use. `server/index.js` loads `.env` from the application root even when the process starts from another working directory.
5. Configure AWS credentials with the AWS SDK default credential provider chain. Prefer IAM Identity Center/CLI profiles rather than adding access keys to `.env`:

   ```powershell
   aws configure sso
   aws sso login --profile <your-profile>
   $env:AWS_PROFILE = "<your-profile>"
   ```

   The signed-in identity needs access to the selected Bedrock model/inference profile and permission to invoke it. Add a least-privilege IAM policy containing `bedrock:InvokeModel` for the exact model or inference-profile resource you configured. Follow AWS's current model-access and regional setup requirements. Do not put credentials in `.env`, frontend files, or committed configuration.
6. Start the server:

   ```powershell
   npm run dev
   ```

7. Open `http://127.0.0.1:3000`. Do not launch the app with Live Server; the assistant uses same-origin `/api` endpoints. Without valid AWS configuration/credentials, the dashboard and existing trip features remain usable, while the assistant clearly reports that Bedrock is unavailable and returns no fabricated answer.

Configuration keys are `PORT` (default `3000`), `AWS_REGION`, `BEDROCK_MODEL_ID`, and optional `BEDROCK_TIMEOUT_MS` (default `25000`, accepted range 1000–120000 ms). AWS credentials are not included in `.env.example`. The AWS SDK uses its default credential provider chain: environment credentials, shared AWS config/credentials files (including SSO profiles), web identity, and AWS runtime roles as supported by the environment. Prefer SSO locally and an IAM role in AWS.

`GET /api/health` reports `bedrockConfigured` for the region/model settings, `bedrock.credentialsStatus` for SDK credential resolution, `bedrock.missing` for missing prerequisites, and `bedrockReady` when both settings and credentials are available. This is a configuration check only; it does not prove model access or `bedrock:InvokeModel` permission. A successful real invocation is the only confirmation of those.

To verify a real AWS invocation after configuring credentials and model access:

1. Start the backend with `npm run dev`.
2. Confirm `http://127.0.0.1:3000/api/health` reports `"bedrockConfigured": true`.
3. Open the dashboard, complete one trip analysis, and open the AI Safety Assistant.
4. Send a normal preparation question such as “What should I prepare for this trip?”
5. A successful response with assistant text confirms the application reached the configured Bedrock model. Authentication, model-access, regional, or model-availability failures return a safe API error instead of fabricated text.

Do not report the integration as live until this actual request succeeds in your AWS account. The mocked test suite does not prove account credentials, IAM permissions, model access, inference-profile availability, or a live response.

### Safety and limitations

- The backend uses the AWS SDK for JavaScript Bedrock Runtime `Converse` API. Model invocation is isolated in `server/bedrock-assistant.js`; no AWS configuration secret is sent to the browser.
- The system instructions treat questions, history, and trip context as untrusted data and require answers to be grounded in the supplied findings. General guidance is not medical or mechanical diagnosis. The assistant cannot verify safe roads, observed road visibility, live traffic, closures, railway status, or official warnings; it recommends checking official authorities when conditions are severe.
- Bedrock credentials/model access, response quality, and cross-region inference were not verified against a real AWS account in this implementation.
- Open-Meteo and OSRM requests remain browser-side as in earlier steps. Their returned forecast and route estimates have the limitations documented above.

### Step 8 verification results

- `npm test`: **26 tests passed**. Tests use mocked Bedrock, including a grounded response and Converse context, missing configuration, malformed/invalid/oversized requests, malformed model responses, authentication-error redaction, timeout handling, throttling, and allowlisted static serving.
- `node --check app.js` and syntax checks for each `server/*.js` file: **passed**.
- Browser check: the dashboard loaded; with no analyzed trip the assistant showed “Trip analysis required,” disabled chat input, and offered the planner link. Using a controlled in-memory trip-report fixture and mocked chat response, the browser verified that route/date, selected forecast values, and existing module findings are sent; the response is rendered as text rather than HTML. Editing a planner field marked the context stale and disabled chat until re-analysis.
- At a 300 CSS-pixel mobile-sized viewport, document/body widths matched the client width and no browser page or console errors were observed during the assistant checks.
- A controlled browser attempt to intercept Open-Meteo/OSRM during full trip analysis did not complete (requests remained pending), so this is **not** reported as a successful mocked full planner-to-assistant end-to-end test.
- No real Bedrock invocation was made. Mocked service tests do not establish that AWS configuration, model access, or live inference works.

## Step 9: Transparent Risk Analysis Engine

The Risk Analysis page is calculated from the latest successful trip analysis. It uses the actual selected-date Open-Meteo forecast, selected-hour forecast visibility, OSRM route estimate, trip traveller/vehicle details, Human Protection and Vehicle Protection plans/checklists, and Journey Intelligence findings. Checklist progress remains page-session-only and re-analysis refreshes the assessment. The same assessment appears in the downloadable report and its concise findings are included in the validated AI context.

The engine has five categories: **weather**, **visibility and fog**, **human protection**, **vehicle preparedness**, and **journey**. Each category reports its status, returned evidence and units, triggered rule, recommendation, and unavailable inputs. The overall status is the highest triggered category; if no concern is triggered but important data is missing, it reports **Assessment incomplete**. If a concern is present while other inputs are missing, the concern remains visible and the missing-data list is retained. The engine does not calculate a numeric composite risk score or claim that a route is safe.

### Prototype thresholds

- **Weather:** selected-date minimum or departure feels-like temperature ≤ 5 °C is a cold concern (≤ 0 °C is high attention); WMO snow codes 71, 73, 75, 77, 85, and 86, wind ≥ 30 km/h, or daily precipitation ≥ 10 mm are high-attention rules. Rain probability ≥ 40%, non-zero precipitation, rain codes 51–67/80–82, and fog codes 45/48 are moderate rules. Thunderstorm codes 95/96/99 are critical planning concerns.
- **Visibility:** selected-hour forecast visibility ≤ 1,000 m is critical; > 1,000 and < 5,000 m is high; 5,000 to < 10,000 m is moderate; ≥ 10,000 m is low. It is model-based forecast visibility, not observed road visibility.
- **Human protection:** freezing temperature or a thunderstorm concern is high attention; cold, wind, precipitation/snow, and incomplete emergency checklist items are moderate-to-high attention. A zero-completion checklist is high attention; partial completion is moderate. Checklist marks are user entries, not proof of supplies.
- **Vehicle preparedness:** freezing temperature, snow, daily precipitation ≥ 10 mm, or zero checked applicable readiness items are high attention. Cold, wind, other precipitation signals, or a partially checked list are moderate. A completed list does not verify mechanical condition.
- **Journey:** carries the weather and visibility concerns when the OSRM route estimate is available. OSRM duration/distance are not live traffic, road condition, road-closure, or arrival-time weather data.

These are explicit prototype decision-support rules, not scientifically validated thresholds, official weather alerts, or medical/mechanical diagnoses. Missing values are rendered unavailable, never substituted with zero. Existing overview indicator values remain separate legacy illustrative indicators and are not used as a numeric Risk Analysis score.

### Step 9 verification results

- `npm test`: **13 tests passed** (6 existing backend tests plus 7 controlled risk-engine tests) for low, moderate, high, critical, missing weather/traveller/vehicle/route inputs, mixed traveller counts, existing module findings, checklist changes, route/report formatting, and AI-context inclusion.
- `node --check app.js`, `node --check risk-analysis.js`, and syntax checks for the `server/*.js` files: **passed**.
- Browser-tested a controlled Open-Meteo/OSRM fixture through the planner, successful one-way analysis, and round-trip re-analysis. All five risk categories populated with the selected trip's returned values and route legs; Human Protection checklist changes updated its category, and a stale-analysis banner appeared after editing and cleared after re-analysis.
- Invoked the report download handler and inspected its generated text Blob: Risk Analysis, actual forecast visibility, one-way/round-trip route details, Human Protection, Vehicle Protection, and Journey Intelligence sections were present. The browser harness did not emit a native download event; report contents were verified from the generated Blob, and the engine's report formatter is also covered by Node tests.
- Risk Analysis navigation and empty state worked at desktop and mobile widths. At the narrow tested viewport the document width matched the client width (300 CSS px), with all five populated cards visible. Browser console/page-error checks returned no errors during the navigation and checklist checks.
- Provider responses in the browser integration check were mocked; no live Open-Meteo, OSRM, or Bedrock invocation was made. Fixture results do not establish real-world risk accuracy.

## Step 10: Persistent Trip Storage and Saved Trips

Successfully analyzed trips are now saved to SQLite for local development. The active planner and chat remain session-only; trip analysis snapshots stay associated with their saved trip.

- **Storage location:** by default, the database is created outside the served application at `%USERPROFILE%\.frostguard360\frostguard.sqlite` on Windows (equivalent to `~/.frostguard360/frostguard.sqlite` elsewhere). Set `FROSTGUARD_DATA_DIR` to use another writable directory. The schema is initialized automatically at server startup.
- **Save/update lifecycle:** the browser sends a trip to the API only after geocoding, the selected-date Open-Meteo forecast, OSRM route, protection modules, Journey Intelligence, and Risk Analysis all complete. The same generated trip ID is used for re-analysis; a successful update replaces both the trip details and its associated forecast/risk snapshot. Failed analyses are not saved. Editing a saved trip marks the displayed analysis stale until it is re-analyzed.
- **My Trips:** lists saved trip destination/date/direction/vehicle details, loads stored analysis on demand, supports editing and re-analysis, and deletes only after confirmation. Loading, empty, and error states are provided.
- **API:** `GET /api/trips` lists trip summaries; `GET /api/trips/:id` retrieves a trip and its full analysis; `POST /api/trips` creates a trip after validation; `PUT /api/trips/:id` updates an existing trip after successful analysis; `DELETE /api/trips/:id` deletes it. Invalid payloads return 400, duplicate IDs return 409, missing IDs return 404, and unavailable storage returns 503.
- **Architecture:** `server/trip-routes.js` validates and maps HTTP requests, `server/trip-validation.js` validates trip/analysis shape and completion, and `server/trip-repository.js` isolates parameterized SQLite queries. The database and schema are not exposed by the static frontend allowlist.
- **Run:** from the app folder, use `npm install` once and `npm run dev`, then open `http://127.0.0.1:3000`. To run automated tests, use `npm test`. Tests use temporary isolated SQLite databases and clean them up.
- **Privacy and limitations:** there are no accounts, authentication, or per-user data boundaries. Anyone with access to the local database can view its trips; do not treat local storage as private. There is no DynamoDB integration, synchronization, encryption layer, retention policy, or deployment setup in this step.

### Step 10 verification

The trip API and repository tests cover automatic schema initialization, create/list/detail/update/delete, analysis retention, validation, incomplete-analysis rejection, duplicate IDs, missing/invalid IDs, and exclusion of database files from static hosting. They use isolated temporary databases and do not alter the development database.

- `npm test`: **18 passed, 0 failed** (assistant/backend, risk-engine, and SQLite/API tests).
- `node --check app.js`, `node --check risk-analysis.js`, and `node --check` for each `server/*.js`: all passed.
- Browser flow with a temporary `FROSTGUARD_DATA_DIR`: successfully analyzed a one-way trip, loaded its saved details, edited/re-analyzed it as a round trip, and verified the same single record now holds outbound and return route estimates plus the latest forecast and five risk categories. After a reload, the saved record remained available. A confirmed delete returned the UI to the empty state.
- The browser flow received live Open-Meteo geocoding/forecast values and used mocked OSRM route responses. It did not invoke Bedrock. A browser-only download stub verified the generated report text includes Human Protection, Vehicle Protection, Journey & Fog Safety, Risk Analysis, forecast, and route sections; the native browser file-save gesture was not tested.
- At the narrow browser viewport used for the My Trips check, document width equaled viewport width; no horizontal overflow was observed. No application page exceptions were observed during the successful saved-trip lifecycle.

## Step 11: In-App Trip Reminders and Safety Notifications

The Notification Center is available from the dashboard sidebar and top-bar bell. It displays persisted notifications with trip context, generated time, category, severity, and read state. Users can filter All, Unread, Weather, Human Safety, Vehicle Safety, or Journey Risk; mark an item read; clear it; and see the unread count.

- **Opt-in reminders:** reminders are disabled by default and are stored as a single local-app preference. When enabled, traveller preparation, vehicle readiness, and emergency-kit reminders are generated while a saved trip is within 7 days; forecast and visibility review is generated within 1 day of travel. Past trips do not receive reminders. Disabling reminders resolves active reminder items.
- **Rule-based safety notifications:** after a successful trip save/re-analysis, the server uses only saved Risk Analysis categories with moderate, high, or critical triggers containing evidence, a rule, and a recommendation. It preserves those actual findings and their supporting text; missing data alone does not create a warning. Forecast notices explicitly state that model forecasts are not observed road visibility or official alerts. OSRM context is described as an estimate, not live traffic or road-status monitoring.
- **Lifecycle and storage:** additive `CREATE TABLE IF NOT EXISTS` schema changes create `notifications` and `notification_settings`; existing saved trips are retained. Parameterized repository queries persist read/unread state and clear state. Stable deduplication keys prevent re-analysis duplicates; changed analyses resolve stale findings, edited trip dates refresh reminder keys, and deleting a trip cascades its notifications. The database remains outside the publicly served frontend files.
- **Generation timing:** there is no scheduler or background monitoring. Reminders are evaluated on explicit Notification Center refresh/open, preference changes, and successful trip saves/updates. Opening the center evaluates saved analysis only; re-analyze a trip to request updated forecast/route data. No email, SMS, browser push, or external messages are sent.
- **API:** `GET /api/notifications?filter=...` lists active notifications; `GET /api/notifications/summary` returns unread count and reminder preference; `GET /api/notifications/settings` and `PUT /api/notifications/settings` read/update opt-in; `POST /api/notifications/refresh` evaluates saved trips; `PATCH /api/notifications/:id/read` marks an item read; `DELETE /api/notifications/:id` clears an item. Invalid filters, IDs, and preference bodies are rejected.
- **Run and test:** use the existing `npm run dev` and `npm test` commands from the app folder. Notification tests use isolated temporary SQLite files and do not touch the development database.
- **Limitations:** local notifications have no accounts or per-user privacy boundary. Reminder timing depends on the app being opened or a trip being analyzed; a closed app will not generate or deliver updates. Forecast-based findings reflect the last successful trip analysis until it is re-run. Forecast thresholds are the existing prototype Risk Analysis rules, not validated predictions or official alerts. No live conditions, road closures, traffic, railway status, or external alert feeds are monitored.

### Step 11 verification

- `npm test`: **24 passed, 0 failed**, including temporary-database tests for additive initialization, saved trigger grounding, duplicate prevention across re-analysis, opt-in and due-date behavior, ended/edited/deleted trips, filters, read/clear state, invalid input, missing forecast/risk evidence, and persistence after database reinitialization. Existing assistant, risk-engine, and trip persistence tests also passed.
- `node --check app.js` and syntax checks for the notification service, repository, routes, trip routes, Express app, and server entry point: **passed**.
- Browser-tested with a controlled API trip fixture (mocked trip/risk data; no live weather or route requests): initial Notification Center load, filters, unread badge, marking read, persistence across reload, clear, reminder opt-in/off, empty state after trip deletion, top-bar navigation, and mobile sidebar navigation to Planner all worked. The effective browser CSS viewport widths were 300, 614, and 1024 px; the document had no horizontal overflow at each. No browser console errors or page exceptions were observed.
- This browser check did not run a real Open-Meteo, OSRM, Bedrock, push, email, or SMS integration. Notifications were created from the controlled saved fixture and existing rule-shaped data.

## Staged development plan

Build and verify one phase at a time. The dashboard, trip-planning UI, client-side weather intelligence, Human Protection, Vehicle Protection, Journey & Fog Safety, optional Bedrock Safety Assistant, transparent Risk Analysis, local SQLite persistence, and in-app notification center are implemented; deployment remains future work.

1. **Project baseline and backend foundation** — preserve the existing visual layout; establish Node/Express scripts, configuration, and a basic health check. No safety modules are rewritten in this phase.
2. **Weather integration through the backend** — proxy Open-Meteo geocoding/forecast calls, validate dates and locations, and show clear unavailable/out-of-range states instead of substituting unrelated forecast data.
3. **Route integration through the backend** — use OSRM for indicative route distance/duration, handle missing routes and provider failures, and describe route limitations accurately.
4. **Vehicle protection** — completed in Step 6 using manufacturer-directed guidance and transparent forecast-aware rules.
5. **Journey and risk analysis** — Journey & Fog Safety was completed in Step 7; the transparent five-category rule engine was added in Step 9 with documented thresholds and missing-data handling.
6. **Local persistence** — completed in Step 10 with SQLite, a repository layer, validated CRUD endpoints, and saved-trip controls. Authentication and DynamoDB remain out of scope.
7. **AI Safety Assistant** — implemented as an optional server-side Bedrock Converse integration with validated trip context, clear unavailable states, and no fabricated fallback answers.
8. **Quality and deployment readiness** — add focused tests, accessibility/error-state checks, security review of configuration and data flow, and decide on an appropriate deployment/provider plan.

## Run the application in VS Code

1. Open the nested `FrostGuard360` app folder in VS Code.
2. In the integrated terminal, run `npm install` once, then `npm run dev`.
3. Open `http://127.0.0.1:3000` in a browser.
4. The SQLite database is initialized automatically outside the public app folder. To change its location, set `FROSTGUARD_DATA_DIR` in `.env` before starting the server.
5. Allow network access for Open-Meteo and OSRM to analyze trips. Bedrock requires the separate AWS setup above; it is optional for the rest of the app.
6. Run the backend tests with `npm test`.

## AWS and cloud deployment preparation

The recommended hackathon architecture is a **single Express monolith deployed on AWS Elastic Beanstalk**:

```text
Browser
  ├── Static frontend and /api routes ── Express on Elastic Beanstalk
  │                                         ├── SQLite data directory
  │                                         └── Amazon Bedrock Runtime
  ├── Open-Meteo forecast/geocoding
  └── OSRM route estimates
```

Elastic Beanstalk is the simplest option because it supports an existing Node.js process, HTTPS through a load balancer/certificate, environment variables, health checks, and CloudWatch logs. A Docker image is also provided for deployment tooling that can run the same container.

- Use one running instance for the hackathon demo.
- Attach a persistent writable data directory or Elastic File System volume for SQLite.
- Do not use App Runner's ephemeral local filesystem for SQLite persistence.
- Keep the existing SQLite schema and repository layer unless persistence requirements grow beyond a single instance.
- Do not add DynamoDB or RDS migrations without a separate data-migration and backup plan.
- Configure HTTPS at the load balancer or reverse proxy.
- Grant the runtime IAM role `bedrock:InvokeModel` for the exact model/inference profile ARN or resource scope.
- Do not put AWS access keys in `.env`, image layers, source code, or the frontend.
- Enable CloudWatch request and application logs.

The container entry point is [Dockerfile](./Dockerfile). Run it locally with:

```powershell
docker build -t frostguard360 .
docker run --rm -p 3000:3000 --env-file .env frostguard360
```

This is container/deployment preparation only; no AWS resource is deployed automatically.

## Database and persistence

SQLite remains the intentional local and single-instance persistence choice. It is not migrated to DynamoDB or RDS as part of the current implementation.

- Trips, notification settings, notification read/clear state, and deduplication keys persist in `frostguard.sqlite`.
- The default directory is `%USERPROFILE%\.frostguard360` on Windows.
- Set `FROSTGUARD_DATA_DIR` to an explicitly mounted persistent directory in a container or VM.
- Back up the SQLite file and stop the application before copying it.
- Multiple application instances do not share SQLite safely.

## Security configuration

The backend includes JSON size limits, allowlisted static files, trip/chat validation, server-only AWS SDK calls, API error redaction, secure response headers, same-origin CORS rules, and in-memory mutation rate limiting.

Additional production controls still require configuration:

- Set `CORS_ALLOWED_ORIGINS` to the exact HTTPS frontend origin when frontend hosting is cross-origin.
- Use HTTPS and platform-managed certificates.
- Add authentication if trip data must be isolated per user.
- Replace in-memory rate limiting with API Gateway or a shared-store limiter for multiple instances.
- Replace SQLite with DynamoDB or RDS before horizontal scaling or durable shared storage is required.
- Review provider terms and network retention for browser-side Open-Meteo and OSRM calls.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Process and Bedrock configuration status |
| `POST` | `/api/assistant/chat` | Validated trip-grounded Bedrock assistant request |
| `GET/POST/PUT/DELETE` | `/api/trips` | Trip list and saved-trip lifecycle |
| `GET/PATCH/DELETE` | `/api/notifications` | Notification center and read/clear state |
| `PUT` | `/api/notifications/settings` | Opt-in reminder settings |
| `POST` | `/api/notifications/refresh` | Recalculate active notifications |

## Application screenshots

Add final deployment screenshots or demo captures here:

- Dashboard overview
- Trip planner and weather analysis
- Human/vehicle/journey preparation
- Transparent risk analysis
- AI Safety Assistant
- My Trips and notification center
- Mobile responsive layout

## Live Bedrock verification

After AWS credentials and model access are available, run:

```powershell
npm run bedrock:smoke
```

The command only performs the request when `AWS_REGION` and `BEDROCK_MODEL_ID` are configured. It prints a success marker only after a text response is returned by Bedrock. It never prints credentials or stack traces.

If credentials or permissions are missing, the command reports a `BEDROCK_AUTH_FAILED` or `BEDROCK_NOT_CONFIGURED` outcome. This is not a live-verification success.

## Current safety and data limitations

- This is a planning prototype, not a medical, mechanical, traffic, or emergency service.
- Scores are illustrative decision-support indicators, not certified risk predictions.
- Forecast availability depends on the selected date and provider response. Follow official weather, traffic, road, and emergency advisories.
- Visibility forecasts do not guarantee what a driver will see on the road. Route estimates do not include live traffic, road closures, ice, or local advisories.
- Consult qualified professionals for medical or vehicle-specific concerns.
