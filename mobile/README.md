# Wellness Companion — mobile app

Expo / React Native (SDK 58) app with a local-first SQLite store. Food, exercise, calendar, profile, and chat history live on the device. The optional AI service in `../server` only produces text and proposals; nothing is written until the user confirms.

## Features

- **Today** — calorie arc against the daily target, macro totals, today's events, active-calorie total, shortcuts to food/scan/exercise.
- **Log** — manual food entry with a searchable 80-food catalog, photo estimate (camera or library) with an optional context note, item-level editing, exercise entry with automatic intensity. Day arrows and a calendar picker move through history.
- **Energy** — intake vs. output for a chosen day, resting energy prorated to the time of day, activity burn, 7-day in/out chart, BMI.
- **Calendar** — day/week/month views; one-off events and recurring weekly classes; edit or cancel a single occurrence without touching the series.
- **Chat** — multiple sessions (create, rename, delete), date-aware context, confirmable proposals with Undo, older-message pagination. Sessions inactive for 30 days are removed.
- **Profile** — age, height, weight, metric/imperial, explicit BMR coefficient, optional daily targets, backups and JSON export.
- **Reminders** — local notifications for daily targets still open at 20:00, upcoming events, and category-aware lead times.

Bottom tabs: Today · Log · Energy · Calendar · Chat. Profile is pushed from the Today header.

## Project structure

```
app/
  _layout.tsx            fonts, safe-area provider, SQLite provider, stack
  (tabs)/_layout.tsx     five tabs with Material symbols
  (tabs)/index.tsx       Today
  (tabs)/log.tsx         food + exercise logging and photo review
  (tabs)/energy.tsx      energy balance, chart, BMI
  (tabs)/calendar.tsx    timetable
  (tabs)/chat.tsx        sessions, proposals, local metric replies
  profile.tsx            body metrics and targets
  +not-found.tsx
  +html.tsx              web shell (COOP/COEP for SQLite wasm)
src/
  theme.ts               colors, spacing, radii, shadows
  ui.tsx                 Page, ScreenHeader, Card, buttons, fields, segmented, empty states
  types.ts               shared types + defaultProfile
  database.ts            schema, PRAGMAs, seeds
  repository.ts          date-scoped queries and mutations
  metrics.ts             BMI, BMR, resting energy, MET inference, active calories
  date.ts                local date keys, shifts, formatting
  api.ts                 server client (chat, meal estimate, health)
```

## Data model

SQLite via `expo-sqlite`, WAL mode, `PRAGMA user_version = 1` for migrations.

| Table | Purpose | Notes |
| --- | --- | --- |
| `profile` | single row (`id = 1`) | age, height, weight, units, targets, BMR method/custom value, timezone |
| `food_entries` | meals | `local_date`, meal, name, portion, kcal, protein, carbs, fat, fibre, source (`manual` / `photo` / `chat`) |
| `exercise_entries` | workouts | `local_date`, name, duration, distance, sets, reps, load, MET, active kcal, source |
| `exercise_catalog` | quick picks | built-ins plus customs created on save |
| `calendar_events` | events/classes | `local_date`, start/end, location, notes, `recurrence_weekday` |
| `chat_sessions`, `chat_messages` | conversations | per-message `local_date`, `sent_at`, `timezone`; proposals stored as JSON with status and the created record id for Undo |
| `event_exceptions` | cancelled series occurrences | series id + skipped date |

Rules:

- Dates are **local calendar keys** (`YYYY-MM-DD`), never UTC timestamps.
- Day views use bounded queries by `local_date`; lists are capped (100) and chat history pages backwards.
- Totals are computed from the rows for the selected date only.
- Meal photos are never copied into SQLite.
- Chat conversations inactive for 30 days are deleted at startup, together with their messages.
- A JSON backup is written to the app's private `backups/` folder once per day (last 7 kept). Profile can create one on demand and restore any listed backup.

## Editing and deleting

- Journal keeps the day you were viewing; the header date opens a month picker, the arrows move one day, and “Today” jumps back.
- Food and exercise entries open their edit form on tap; the form has an explicit delete action, and long-press still deletes from the list.
- Calendar events edit on tap and delete on long-press, with a choice between one occurrence and the whole series.
- Confirmed chat proposals show Undo, which deletes the created record and marks the message dismissed in one transaction.
- Long-press a chat session tab for Rename or Delete; deleting a session removes its messages.

## Settings

The gear on Today opens `app/settings.tsx`:

- **AI service**: proxy URL, plus text and vision lanes each with endpoint, model, and API key. Blank fields fall back to the server environment. Keys are stored in the local SQLite `settings` table and sent only with that request.
- **Food presets**: 87 curated foods (Indian-focused list with household portions) are seeded into `food_presets`; add, edit, or delete entries. Journal search reads this table.
- **Exercise presets**: 39 exercises with MET values are seeded into `exercise_catalog`; add, edit, or delete entries. Quick picks and MET matching use it.
- **Chat retention**: days kept before inactive sessions are deleted (default 30).

## Reminders

Local notifications are scheduled by `src/notifications.ts` and refreshed when the app opens, returns to the foreground, every 10 minutes, and after scheduling is rebuilt:

- **Goals**: at 20:00 local, if calorie or protein targets are still open, with the remaining amount.
- **Events**: the next 14 days, at most 40 notifications, rebuilt on each sync.
- **Lead times by category** (matched from the event title):
  - test / exam / quiz / presentation / viva / demo: 2 days and 1 day before at 09:00
  - birthday / anniversary: 1 day before at 09:00 and 4 hours before the event
  - class / lecture / seminar / lab / tutorial / workshop: 1 hour before
  - appointment / interview / doctor / dentist / meeting: 1 day before at 09:00 and 1 hour before
  - anything else: 30 minutes before

Android 13+ asks for notification permission on the first sync.

## Photo context

After choosing a photo, a short sheet asks for optional context and shows a counter. The note is capped at 120 characters, sent once with the image, and never stored in SQLite.

## Estimation rules

- **BMI** = kg / m². Screening metric only.
- **BMR** = Mifflin–St Jeor. Requires an explicit coefficient (`male`, `female`, or a custom kcal value). Never auto-selected.
- **Resting energy for a day** = full BMR for past days, 0 for future days, prorated by minutes elapsed for today.
- **Activity calories are editable**: the form pre-fills the automatic estimate and lets you override it, with a one-tap return to auto.
- **Activity calories are net**: `(MET − 1) × 3.5 × kg / 200 × minutes` (ACSM equation, resting excluded because the Energy tab adds BMR separately).
- **MET is inferred automatically** from the exercise name: jump rope 11.0, stairs 6.8, Tabata 11.0, HIIT 7.0, boxing 7.8, swimming 5.8, rowing 7.0, cycling 7.0, running 9.3, elliptical 5.0, hiking 6.0, walking 3.8, basketball 7.5, soccer 7.0, tennis 6.8, badminton 5.5, volleyball 4.0, yoga 2.3, pilates 2.8, dance 4.8, strength 3.5, stretching 2.3, gardening 3.8, cleaning 3.3; default 3.5. The form shows the inferred value read-only, and the same inference is applied to chat-confirmed workouts.
- With no body weight, workouts save with 0 active calories and say so.

## AI integration

- `src/api.ts` posts to `EXPO_PUBLIC_API_URL` (Android emulator default `http://10.0.2.2:4242`, iOS/web `http://localhost:4242`).
- Chat sends the message, the message time/timezone, targets, **age/height/weight/BMR method** (owner consented), bounded recent context, recent messages, and **up to 8 matched food and exercise presets** from the local tables. The big USDA/Compendium reference files are no longer sent.
- The server returns `{ reply, proposedAction }`. The app renders a proposal card; nothing is written until **Confirm and add**.
- Photo estimate sends the image plus the local food presets; the image is discarded afterwards.
- When a reported food matches a preset with confidence >= 0.8, the app replaces the model's nutrition numbers with the preset values scaled to the portion (photo items and chat proposals). Below that threshold the model's estimate is kept.
- Without the server, manual entry, Energy, Calendar, and Profile keep working; chat and photo show a connection error.
- Photo estimate can use the camera or the library; the chosen image is sent once for analysis and discarded.
- The Add-food form searches a bundled catalog of 80 common foods with USDA per-100 g values and fills the macros for a typical portion.

## Layout rules

- Every screen root is `<Page header={...}>` from `src/ui.tsx`. The header lives in a fixed slot padded by the top safe-area inset; only the body scrolls. **Do not put interactive controls inside the scrolling body's top area** — they must stay in the fixed header so they can never slide under the status bar or notification shade.
- Chat uses its own fixed header block for the same reason.
- Bottom spacing assumes the tab bar owns the bottom safe area; the tab bar height is fixed at 72 with 1 px top border.
- Colors, spacing, radii, and shadows come from `src/theme.ts`. Do not hardcode palette values in screens.

## Run

```powershell
npm install
npx expo start
```

Environment (optional): copy `.env.example` to `.env`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | platform default | AI server base URL |
| `EXPO_PUBLIC_API_TOKEN` | unset | optional bearer gate for a LAN host |

### Android emulator on this machine

- SDK: `C:\Users\jeetg\AppData\Local\Android\Sdk`
- AVD: `WellnessPixel` (Android 16 / API 36, Pixel 7)
- Portable JDK for `avdmanager`/Gradle: `C:\Users\jeetg\AppData\Local\Temp\opencode\jdk\jdk-21.0.13+9`

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd WellnessPixel -no-snapshot -no-boot-anim
adb reverse tcp:8081 tcp:8081
npx expo start --android
```

The emulator reaches the API server at `http://10.0.2.2:4242`, so `HOST=127.0.0.1` in `server/.env` is enough. For a physical phone use `npx expo start --lan`, set `HOST=0.0.0.0` plus `API_ACCESS_TOKEN`, and use the LAN IP in `EXPO_PUBLIC_API_URL`.

## Testing

- `npm run typecheck` must pass after every change.
- Device checks run through adb: `adb shell input tap X Y`, `adb exec-out screencap -p > file.png`, `adb shell uiautomator dump` for exact bounds.
- Screenshots sent to `/data/local/tmp` are not indexed by the gallery; `screencap` into `/sdcard` pollutes the photo picker.
- Reproducible issues are collected in `../testing/` with a descriptive filename (e.g. `bars are flowing out of the pannel.png`).

## Known limitations

- Single user, single device; no sync, backup, or export beyond the JSON export in Profile.
- Calendar recurrence is weekly only; no external calendar sync or reminders.
- Energy "out" is an estimate: BMR formula plus net activity; no adaptive TDEE.
- Chat context is bounded (14 nutrition days, 30 workouts, 12 foods, 7 upcoming days).
- Photo estimates depend on the vision model and miss hidden oils, sauces, and exact portions.
