# Application Discovery Audit - Pass 0

Audit date: 2026-11-02  
Scope: repository documentation and implementation under `mobile/` and `server/`. The root HyperFrames project is an illustrative UI preview, not the functioning application. This is a code/documentation inspection, not a security penetration test or full runtime test.

## Executive Summary

Wellness Companion is a private, single-user, mobile-first wellness logger. The Expo/React Native client stores personal records in on-device SQLite. An optional Express service proxies chat and meal-photo estimation to OpenCode Go inference; it does not store or mutate application records. Users manually edit local records or review and confirm AI-proposed additions.

The implemented product covers Today, food/exercise logging, energy summaries, calendar events, profile metrics, and persistent chats. It is narrower than the MVP in several areas: there is no food catalog lookup, camera capture/context entry, calendar reminders, AI edits/deletes, arbitrary historical lookup, or sync. Known issues include chat keyword interception, an Energy chart overflow, and Journal date arrows that reset. See the gap register below.

## 1. Application Modules

| Module | Responsibility | Implementation |
| --- | --- | --- |
| HyperFrames preview | Static, timed concept walkthrough; explicitly not the app | Root `index.html`, `compositions/app-walkthrough.html`, `hyperframes.json`; original scope in `SPEC.md` |
| Mobile app shell | Expo Router, fonts, safe areas, SQLite provider, stack/tab navigation | `mobile/app/_layout.tsx`, `mobile/app/(tabs)/_layout.tsx` |
| Today dashboard | Selected/current day nutrition summary, progress, next event, shortcuts | `mobile/app/(tabs)/index.tsx` |
| Journal | Manual food and exercise entry, edit/delete, photo estimate review | `mobile/app/(tabs)/log.tsx` |
| Energy | Intake/output estimates, date selection, 7-day chart, BMI | `mobile/app/(tabs)/energy.tsx` |
| Calendar | Day/week/month presentation and one-off/weekly recurring event editing | `mobile/app/(tabs)/calendar.tsx` |
| Chat | Separate sessions, message history, local metric replies, AI proposals | `mobile/app/(tabs)/chat.tsx` |
| Profile | Personal metrics, units, goals, BMR method, export and deletion controls | `mobile/app/profile.tsx` |
| Shared UI/design system | Theme tokens, typography/components, date/metrics/types | `mobile/src/theme.ts`, `ui.tsx`, `date.ts`, `metrics.ts`, `types.ts` |
| Local persistence | SQLite schema, initialization, repository CRUD/queries/export | `mobile/src/database.ts`, `repository.ts` |
| AI API client | Configured base URL, optional bearer header, chat/meal/health requests | `mobile/src/api.ts` |
| AI proxy server | Input validation, prompt/context assembly, OpenCode Go model fallback, response validation | `server/src/index.ts`, `server/src/knowledge.ts` |
| Prompt/factual knowledge | Chat and meal instructions, nutrition and MET reference tables | `server/knowledge/*.md` |

The preview project has a separate root `package.json` for HyperFrames (`dev`, `check`, `render`, `publish`). It should not be mistaken for app screens or live API proof. `SPEC.md` says the film is illustrative and silent; `STORYLINES.md` also says the product had not been built at the time it was written, but newer `mobile/README.md` documents the implemented app.

## 2. Documented Features and Implementation Status

Status meanings: **Implemented** means visible code path found; **Partial** means a narrower implementation than described; **Not implemented** means no corresponding app/server path was found.

| Documented feature | Status | Notes |
| --- | --- | --- |
| Daily calorie total/target and protein, carbs, fat, fibre totals/targets | Implemented | Target-dependent display and local day totals on Today; profile targets are optional. |
| Meals/exercise for a date, upcoming events, quick actions | Implemented | Today dashboard and navigation shortcuts. |
| Create/edit/delete food; meal categories; manual portion/nutrient input | Implemented | Delete/edit are gesture-based (long-press/tap), not always obvious. |
| Food catalog search and nutrient lookup | Not implemented | Current flow is manual nutrient entry and recent-food reuse; there is no catalog provider or search UI. |
| Meal photo take/upload, optional ingredient/portion context | Partial | Image-library picker exists; no in-app camera path or context input was found; request note is empty from current UI. |
| Photo candidate foods, editable review, explicit confirmation, uncertainty note | Implemented | Server returns estimates; client presents editable review before local save. |
| Nutrition lookup preferred over vision estimates | Not implemented | No USDA/FoodData API integration; bundled nutrition facts inform prompts, while vision model supplies item estimates. |
| Discard image by default / optional retention preference | Partial | Image is sent for analysis and not stored in SQLite; no explicit retain-image preference exists. |
| Built-in/custom exercises and strength/cardio fields | Implemented | Exercise catalog and logs support sets/reps/weight and duration/distance. MET is inferred from names. |
| Edit/delete exercise, history and basic trends | Partial | Records can be edited/deleted and browsed by selected date; no dedicated history/trend screen. |
| Assistant lookup of saved history | Partial | Model receives bounded recent records, not a general query interface or complete history. |
| Energy in/out, net, separate resting/activity estimates, day/week view | Partial | Day and 7-day display exists; chart uses full BMR each day, diverging from selected-date prorating. |
| BMI/BMR and body-metric profile | Implemented | BMI is labeled screening estimate; BMR requires explicit coefficient/custom value. No medical diagnosis feature. |
| Day/week/month calendar; one-off and weekly recurring events | Implemented | Recurrence is weekly only. Occurrence cancellation/overrides are stored separately. |
| Event location/notes and occurrence-level changes | Implemented | Occurrence exception table supports edits/cancellation without rewriting the series. |
| Calendar reminders | Not implemented | No reminder columns, permission flow, notification scheduling, or reminders dependency. |
| External calendar synchronization | Explicitly excluded | No Google/Apple calendar integration. |
| Multiple named chat sessions, rename/reopen, separate histories | Implemented | Sessions/messages persist locally; list limited to 20 sessions and initial message page to 60. |
| Chat natural-language add food/exercise/event | Partial | Model can propose additions only; user confirms in the app. |
| Chat edit/delete requests for existing records | Not implemented | Proposed-action schema supports only `food`, `exercise`, and `event` creation. |
| Relative date interpretation using message sent time/timezone | Partial | Current message timestamp and device timezone are sent, but stored profile timezone is not used as the source of truth and per-message timezone is not persisted. |
| Confirmation before AI record writes | Implemented | Model does not write DB; local confirmation calls repository insert. Confirmation is not transactional/idempotent with status update. |
| Export and delete controls | Implemented | Profile provides JSON export/share and local data deletion. No sync/backup. |
| User-goal/activity-level-based calorie advice | Not implemented / known issue | Issue log reports missing goal/activity context and absent calorie target guidance. |
| Async/idempotent photo processing | Not implemented | Request is synchronous; no job or idempotency key. |
| Analytics beyond daily/basic history | Explicitly limited | Advanced analytics and adaptive TDEE are excluded. |
| Wearable/health-platform imports | Explicitly excluded | Exercise is manually logged. |
| Multi-user, sharing, social features | Explicitly excluded | Single local profile and no account system. |

Primary feature sources: `MVP.md` (product commitments and exclusions), `design.md` (screen/navigation behavior), `mobile/README.md` (implementation notes), `server/README.md` (AI API), and `Issue.md` (observed behavior/gaps).

## 3. User Roles and Permissions

- There is one product role: the device owner / single local user. There are no sign-up, account, team, administrator, coach, or shared-user roles.
- The owner can create/edit/delete local food and exercise records, manage calendar events/profile, create and rename chats, export data, and delete local app data.
- AI inference is a constrained service role: it receives a message plus bounded context and returns a reply/proposed action. It has no database credentials or record-write API. Only the user's explicit confirmation triggers a local write.
- The server API bearer token, when configured, is a deployment access gate, not user identity or per-user authorization. Loopback hosts bypass it. Non-loopback `/api` requests require the token; `/health` is not gated.
- There is no per-record ownership enforcement because all records belong to the one local profile. This model is not safe for multi-user hosting without an account/authorization redesign.
- Chat session creation and rename are available; session deletion is not implemented. Food/exercise deletion is gesture-based. Profile deletion clears local records and reinitializes defaults (see `mobile/app/profile.tsx`).

## 4. Navigation Structure

```text
Expo Router stack
├── /(tabs) (initial route)
│   ├── / (index)       Today
│   ├── /log            Log (Food / Exercise switch)
│   ├── /energy         Energy
│   ├── /calendar       Calendar
│   └── /chat           Chat
├── /profile            Profile, pushed from Today header and Energy link
└── +not-found          Unknown route
```

The five persistent bottom tabs appear in the order Today, Log, Energy, Calendar, Chat (`mobile/app/(tabs)/_layout.tsx`). Profile is a stack route outside the tab bar. The preview-only navigation/story beats in `SPEC.md` are not an additional app route map.

## 5. APIs and External Dependencies

### Application API

The server implements only:

| Method/path | Purpose | Persistence |
| --- | --- | --- |
| `GET /health` | Health check `{ok:true}` | None |
| `POST /api/chat` | Text assistant; returns `{reply, proposedAction}` | None; local app owns all records |
| `POST /api/meal-estimate` | Analyze base64 JPEG/PNG/WebP; returns 1-10 food estimates plus uncertainty note | None; image not logged/stored by app server |

No server endpoints exist for profile, food, exercise, calendar, sessions, export, or sync. Requests are Zod-validated. Chat context limits include 12 food rows, 30 exercise rows, 14 nutrition days, 70 upcoming events, 12 recent messages, and 3,000 characters per message. Meal JSON body limit is 12 MB and image data URL limit is 10.5 MB. Model attempts time out after 45 seconds and fall through configured model chains.

### External services and data

- **OpenCode Go inference**: OpenAI-compatible chat-completions endpoint for text and vision. Endpoint and model names are configurable by environment; server defaults include `beam-free` for text and `muse-spark-1.3-contributor` for vision, with fallback lists. Server-side `OPENCODE_API_KEY` is required at request time.
- **Nutrition/MET references**: bundled Markdown knowledge claims USDA FoodData Central SR Legacy 2018-04 and 2011 Compendium of Physical Activities/ACSM sources. These are static files, not live API integrations.
- **No other application backend or cloud database** was found. No calendar sync, push notification, analytics, wearable, or health platform integration is documented as shipped.

### Runtime packages

- Mobile: Expo SDK 58, React Native 0.88, Expo Router, `expo-sqlite`, `expo-image-picker`, Expo fonts, Reanimated, safe-area context, SVG, and React Native Web (`mobile/package.json`).
- Server: Express 5, CORS, dotenv, Zod; Node `fetch` is used for model calls (`server/package.json`, `server/src/index.ts`).
- Root tooling: HyperFrames CLI pinned in root scripts for the preview only (`package.json`).

### Privacy/security boundary

- Food, exercise, calendar, profile, and chat history reside in on-device SQLite. Chat messages and bounded recent record context are transmitted to the external inference provider; meal images are transmitted as base64 for analysis.
- Chat UI disclosure states that messages/context go to OpenCode Go, Iceman/Muse fallbacks may train on prompts, and age/height/weight remain on device. Targets are included in chat context; profile age/height/weight are not.
- Server CORS is unrestricted. The README warns not to expose publicly without real auth, TLS, and an origin allowlist. Mobile `EXPO_PUBLIC_API_TOKEN` is bundled client configuration, not a durable secret in a distributed app. No rate limit or request queue exists.
- Documentation/source mismatch: `server/README.md` says non-loopback service refuses to start without `API_ACCESS_TOKEN`; source instead starts and returns 503 for `/api` calls when the token is missing. `/health` remains accessible.

## 6. Data Models and Relationships

Database: SQLite `wellness-companion.db`, WAL enabled, foreign keys enabled, `PRAGMA user_version = 1` (`mobile/src/database.ts`). Schema initialization creates version 1 but no later migration is currently present.

| Table | Main fields / purpose | Relationships and constraints |
| --- | --- | --- |
| `profile` | Singleton age, height_cm, weight_kg, units, nutrient/calorie targets, BMR choice/custom value, timezone | Primary key constrained to `id=1`; no record foreign keys to profile |
| `food_entries` | Date key, created timestamp, meal, name, portion, kcal/macros/fibre, source, notes | Indexed by `(date_key, created_at DESC)`; no FK to catalog/profile |
| `exercise_entries` | Date key, name, duration, distance, sets/reps/load, MET, active kcal, source, notes | Indexed by `(date_key, created_at DESC)`; no FK to exercise catalog/profile |
| `exercise_catalog` | Built-in/custom name, MET, custom flag | Unique exercise name; logs are not linked by FK |
| `calendar_events` | Date key, title, start/end, location, notes, optional recurrence weekday | Weekly recurrence represented by weekday; indexed by date/start |
| `calendar_event_exceptions` | Series event ID + occurrence date, cancellation flag and nullable overrides | Composite primary key; FK to calendar event with cascade delete |
| `chat_sessions` | ID, title, created/updated timestamps | Parent of chat messages |
| `chat_messages` | Session ID, role, body, created timestamp, local date, serialized proposal, action status | FK to session with cascade delete; indexed by session/timestamp |

Relationships: one profile row is used globally; food/exercise rows are independent date-keyed records; calendar exceptions reference recurring series; messages belong to a chat session; action proposals are JSON embedded in assistant messages until confirmed, after which a new independent food/exercise/event row is inserted.

Important implementation details/constraints:

- Day queries are date-bounded; list limits and backward chat pagination are used. Chat starts with latest 60 messages and model context uses only the last 10 prior messages plus the new message. Chat session picker is capped at 20.
- Dates use local `YYYY-MM-DD` keys, while `created_at` is an ISO UTC timestamp. Message records retain local date but do not retain the message's timezone/sentAt separately.
- Profile timezone exists in schema/defaults, but chat sends `currentTimezone()` from the device. The Profile UI does not expose timezone editing.
- App-level types constrain meal/source/status values; SQLite schema generally does not add CHECK constraints for numeric ranges, enums, or valid date/time values.
- Confirming an AI proposal inserts the record and then updates message status as separate writes, leaving a possible duplicate-confirm window if interrupted between operations.
- The README schema names differ from current SQL in places: README describes `local_date` for food/exercise/calendar and `event_exceptions`; implementation uses `date_key` and `calendar_event_exceptions`.

## 7. Authentication and Authorization

- Mobile application: no login, password, identity provider, app-level auth, or remote user account. Access is possession of the device/app and its local database.
- Server deployment gate: middleware on `/api` skips auth when configured host is `127.0.0.1` or `localhost`; otherwise requires exact `Authorization: Bearer <API_ACCESS_TOKEN>`. Missing token gives 503; bad/missing request token gives 401. Health route bypasses this middleware.
- Model-provider auth: server attaches `OPENCODE_API_KEY` as bearer credential to outbound inference calls; key is not intended for mobile bundle.
- There are no role-based permissions, scopes, user-specific token records, or authorization checks on data objects. This matches a local single-user tool but must not be read as multi-user security.
- CORS uses `cors()` globally with no allowlist. With loopback API access intentionally unauthenticated, browser-origin protections are not a substitute for auth.

## 8. Expected Behavior and Constraints

Product-level expectations recorded in `MVP.md` and `design.md`:

- Manual logging remains available without the AI server. Chat and photo estimation require the service.
- AI outputs are suggestions only. Explicit user confirmation is required before a record is inserted; estimates are labeled as estimates and not medical advice.
- Relative dates should resolve from the new message's local send time, not chat creation time; a chat can span midnight without writing Tuesday records onto Monday.
- Local date, not UTC date, scopes daily totals. Intended timezone should be retained for historical context when timezone changes.
- BMR must use an explicitly chosen coefficient or custom value; do not infer it. Activity calories are net of resting calories; display BMR/resting and activity output separately. BMI is a screening estimate, not diagnosis.
- Weekly recurring events and occurrence-level exceptions should avoid mutating a whole series when one occurrence changes. No external calendar sync in MVP.
- No multi-account, social, wearable imports, medical diagnosis/treatment, advanced coaching/programming, or complex analytics.
- Photos should be temporary by default, with retention only by explicit preference; analysis should be asynchronous/idempotent according to recommended implementation shape.
- UI design requires five bottom tabs, local dates, >=44dp touch targets, AA contrast, and no copied Apple/Cron branding (`design.md`).

Current behavior narrower than expectations:

- App is effectively single-device; no sync, backup, or recovery mechanism. JSON export is available but not automatic backup.
- Weekly recurrence only; no reminders. Calendar dates/times are local strings rather than timezone-aware instants.
- Server date validation checks a `YYYY-MM-DD` pattern, not calendar validity. Proposed event times are format-checked but server does not require end > start; app calendar form has basic lexicographic end-time validation and does not handle overnight events.
- Log, Energy, and Calendar focus loaders reset selected date to today; Journal arrows therefore appear navigable but do not retain a changed date (documented accepted issue).
- Model calls are synchronous; no app-side timeout/retry and no server rate limit/queue. A slow provider can hold the UI request.
- Inference model defaults/training gates differ between source, `.env.example`, and README; resolve configuration from actual environment, not README alone.

## 9. Documented but Potentially Incomplete / Open Gaps

### Known issues recorded in `Issue.md`

1. **High - Energy 7-day chart overflows its card.** `Issue.md` attributes this to `mobile/app/(tabs)/energy.tsx` fixed sizing (`chartCard` 190 px while child bars use 100% height); screenshot evidence is in `testing/bars are flowing out of the pannel.png`.
2. **High - Chat intercepts incidental mentions of height/weight.** `localMetricReply` checks for those words anywhere before calling the server. Multi-part calorie/training questions can be answered with only a saved metric and never reach the model (`mobile/app/(tabs)/chat.tsx`; repros in `Issue.md`).
3. **Medium - No calorie-target/training guidance.** Issue log says request context lacks goal/activity fields and knowledge instructions do not support this recommendation flow.
4. **Low - Journal header spacing gap.** Cosmetic dead space documented in `Issue.md`.
5. **Accepted behavior / UX mismatch - Journal date arrows reset to today.** Owner considers Journal today-only, but arrows/date label imply navigation. Remove misleading controls or implement history if scope changes.

### Additional scope gaps found in code/documentation comparison

- Food catalog and nutrient lookup are absent, despite MVP describing catalog use when available and nutrition lookup preference for photo items.
- Photo flow is library upload only; no camera capture or user-provided portion/ingredient context. Image retention preference is absent even though discard-by-default exists.
- Exercise history/basic trends are not a distinct feature screen; only date-based logs and recent quick picks are visible.
- AI proposals only add records. Editing/deleting through chat is not supported; lookups are bounded snapshots and not arbitrary full-history searches.
- Calendar reminders are specified but absent from schema/UI/dependencies.
- Meal estimation is synchronous and has no idempotency mechanism; the MVP's async/idempotent recommendation is unmet.
- Profile stores timezone but does not expose it; chat uses device timezone and message persistence only keeps local date. The documented historical timezone guarantee is therefore not met.
- A proposal confirmation write and message status update are separate, not transactionally/idempotently coupled.
- Energy seven-day chart uses full BMR for chart days while selected date uses date-aware prorating (today) and zero for future days; the series can disagree with stated rules.
- `server/README.md` and `.env.example` disagree with source defaults for vision fallbacks and training-gated models. README marks model URL required although source provides a default. Confirm deployed environment explicitly.
- Session search, deletion, conversation export, and unread state are explicitly not implemented in `Issue.md`.
- No test suite for the mobile app/server is listed in package scripts; available automated commands are typecheck/smoke-model and HyperFrames preview checks. This audit did not run them.

## Sources Consulted

- Product and design: `MVP.md`, `design.md`, `SPEC.md`, `STORYLINES.md`, `REVIEW.md`.
- Implementation notes: `mobile/README.md`, `server/README.md`, `Issue.md`.
- Mobile routes/modules: `mobile/app/**`, `mobile/src/**`, `mobile/package.json`.
- Server API/config: `server/src/index.ts`, `server/src/knowledge.ts`, `server/knowledge/**`, `server/package.json`, `server/.env.example`.
