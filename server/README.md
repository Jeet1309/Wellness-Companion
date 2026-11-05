# Wellness Companion — AI server

Express service that proxies two jobs to OpenCode Go inference:

- `POST /api/chat` — natural-language assistant that may propose a record.
- `POST /api/meal-estimate` — vision estimate of a photographed meal.

It stores nothing. Records only exist after the user confirms a proposal in the app. Credentials never leave this process.

## Endpoints

### `GET /health`

Returns `{ "ok": true }`. Use it before pointing the app at the server.

### `POST /api/chat`

```jsonc
{
  "sessionId": "food-today",
  "sessionTitle": "Food today",
  "localDate": "2026-11-02",
  "sentAt": "2026-11-02T15:09:00+05:30",
  "timezone": "Asia/Kolkata",
  "profile": { "calorieTarget": 2100, "proteinTarget": null, "carbsTarget": null, "fatTarget": null, "fibreTarget": null },
  "recentFood": [{ "dateKey": "2026-11-02", "name": "Oats", "calories": 340, "protein": 7, "carbs": 61, "fat": 7, "fibre": 10 }],
  "recentExercise": [{ "dateKey": "2026-11-02", "name": "Run", "durationMin": 20, "activeCalories": 65, "distanceKm": 3, "sets": null, "reps": null, "weightKg": null }],
  "nutritionByDay": [{ "dateKey": "2026-11-02", "calories": 1090, "protein": 55, "carbs": 121, "fat": 12, "fibre": 15 }],
  "upcomingCalendar": [{ "dateKey": "2026-11-03", "title": "Lecture", "startTime": "09:00", "endTime": "10:00", "location": "Hall B" }],
  "recentMessages": [{ "role": "user", "body": "…", "localDate": "2026-11-02" }],
  "userMessage": "What should my calorie target be?"
}
```

Response:

```jsonc
{
  "reply": "…",
  "proposedAction": null
}
```

`proposedAction` is `null` or one of:

- `{ "kind": "food", "name", "meal", "portion", "calories", "protein", "carbs", "fat", "fibre", "dateKey", "notes"? }`
- `{ "kind": "exercise", "name", "durationMin", "dateKey", "activeCalories"?, "notes"? }`
- `{ "kind": "event", "title", "dateKey", "startTime", "endTime", "location"?, "notes"? }`

Invalid input returns `400`. Model failures return `502`; a missing API key returns `503`.

### `POST /api/meal-estimate`

```jsonc
{
  "imageDataUrl": "data:image/jpeg;base64,…",
  "dateKey": "2026-11-02",
  "meal": "Lunch",
  "note": "sharing, two bowls",
  "timezone": "Asia/Kolkata",
  "sessionId": "meal-estimate-2026-11-02"
}
```

Response:

```jsonc
{
  "foods": [
    { "name": "Cooked oatmeal", "portion": "3/4 cup, ~175 g", "calories": 125, "protein": 4, "carbs": 21, "fat": 3, "fibre": 3 }
  ],
  "note": "Portions judged from bowl and spoon scale; hidden sugar is the main uncertainty."
}
```

Limits: body capped at 12 MB, image data URL at 10.5 MB, JPEG/PNG/WebP only. The image is not logged or stored.

## Estimation knowledge

At startup the server loads Markdown files from `knowledge/` once and appends them to the system prompts. Editing a file and restarting picks up the change.

| File | Used by | Contents |
| --- | --- | --- |
| `instructions-chat.md` | chat | behaviour, JSON contract, ambiguity handling |
| `instructions-meal.md` | vision | component splitting, portion anchors, uncertainty |
| `instructions-exercise.md` | chat | MET selection order, calorie formula |
| `reference/facts-nutrition.md` | not loaded | reference-only USDA table kept for maintenance |
| `reference/facts-exercise-met.md` | not loaded | reference-only Compendium table kept for maintenance |

Sources, retrieved 2026-11-02:

- **USDA FoodData Central, SR Legacy 2018-04** (public domain) for energy, protein, carbohydrate, fat, and fibre per 100 g.
- **2011 Compendium of Physical Activities** (pacompendium.com) for MET values and activity codes.
- **ACSM metabolic equations** for `1 MET = 3.5 mL O2/kg/min` and the kcal conversion.

Do not hand-edit numbers without checking those sources. The large reference tables are no longer sent to the models; instead the app sends the user's nearest saved presets with each request, and the prompts require the model to prefer a matched preset over its own guess.

## Configuration

`.env` (never commit):

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `OPENCODE_GO_CHAT_URL` | yes | Go chat-completions URL | OpenAI-compatible endpoint |
| `OPENCODE_API_KEY` | yes | — | OpenCode Go key; rotate if exposed |
| `OPENCODE_TEXT_MODEL` | no | `beam-free` | chat primary |
| `OPENCODE_TEXT_FALLBACK_MODELS` | no | `iceman-contributor-free,deepseek-v4.1-flash,muse-spark-1.3-contributor` | comma separated |
| `OPENCODE_VISION_MODEL` | no | `muse-spark-1.3-contributor` | photo primary |
| `OPENCODE_VISION_FALLBACK_MODELS` | no | `deepseek-v4.1-flash,mimo-v2.6-flash` | comma separated |
| `OPENCODE_ALLOW_TRAINING_MODELS` | no | `true` | owner-approved for this private app |
| `PORT` | no | `4242` | |
| `HOST` | no | `127.0.0.1` | `0.0.0.0` only with a token |
| `API_ACCESS_TOKEN` | LAN only | — | bearer gate when not bound to loopback |

Each lane tries the primary model, then fallbacks in order, and logs model, billing source, and allowance for every successful call.

## Security

- Loopback binding needs no token. Any other bind **requires** `API_ACCESS_TOKEN`; the server refuses to start serving without it.
- `cors()` is open because the server is personal and normally loopback-only. Do not expose it publicly without real auth, TLS, and a CORS allowlist.
- The server logs usage metadata only; it does not log prompts, images, or replies.

## Run

```powershell
npm install
npm run dev      # tsx watch
npm run start    # tsx, no watch
```

Health check: `http://127.0.0.1:4242/health`.

## Smoke tests

```powershell
# key must be in the environment for the standalone script
npm run smoke-model -- text
npm run smoke-model -- vision "C:\path\to\meal.jpg"
```

The script prints status, model, finish reason, whether text was returned, and billing metadata. Use it when a lane starts failing; the endpoint itself is unchanged.

## Known limitations

- One global model chain per lane; no per-request model selection.
- No streaming; replies arrive after the model finishes.
- No retry budget beyond the fallback list; a slow model delays the whole request.
- Prompt size grows with the knowledge files (~5k tokens). Small-context models may fail; the fallbacks usually cover it.
- No rate limiting or request queue. It is a personal service, not a public API.
