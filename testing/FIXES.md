# Fix Log — 2026-11-02 / 03

Every confirmed defect in `testing/issues.md` was addressed except the accepted Journal behavior (BUG-004) and the owner’s feature notes in `FINAL_REPORT.md` (background estimation, notifications, disclaimer removal, session delete), which are deferred for discussion.

## Fixed and verified on the emulator

| ID | Issue | Fix | Verification |
| --- | --- | --- | --- |
| BUG-001 | Energy chart bars overflow the card | Plot is a bounded 96 px area inside a 200 px card; no percentage-of-card heights | Energy tab: bars sit inside the card with headroom |
| BUG-011 | Chart Out used full BMR while the selected day used prorated BMR | One `dayOutput()` helper used by both the selected-day summary and every chart bar | Energy: resting 1,564 + activity 180 matches the Mon bar |
| BUG-002 | Chat intercepted any message mentioning height or weight | `localMetricReply` now only answers short, direct metric lookups and bails on advice/compound ask words | “I am 21, height 170 cm… what calories should I target” reached the model |
| BUG-003 | Journal header dead gap | `ScreenHeader` bottom margin 22 → 8; header slot padding 4 | All tabs sit tighter |
| BUG-012 | Today shortcuts inherited Journal mode | Shortcuts pass `action=food|scan|exercise` plus a nonce; Journal opens the matching form or picker once | Exercise mode → Today → “Scan meal” opened the photo picker |
| BUG-016 | Not-found link not clickable | `Link asChild` with an accessible `Pressable`, 44 dp target | Deep link → tap “Go to home screen” → Today |
| BUG-018 | Model uncertainty note hidden | Review shows `estimate.note` under the generic caveat | Source; review UI |
| BUG-019 | Back discarded form drafts | Food, exercise, and event modals warn before discarding dirty state | Exercise and calendar forms showed “Discard this entry/event?” |
| BUG-021 | Assistant claimed weight was missing | Chat instructions state omitted profile fields are unavailable, not unset; exercise notes are always the local estimate note | Source + knowledge file |
| BUG-022 | Calendar accepted 98:99 | Shared `isValidEventInterval`: 00-23 / 00-59 and end > start | Save rejected with “Check event details” |
| BUG-023 | Calendar/Energy date reset on tab switch | Loaders run against the current date; no unconditional reset on focus | Source; date preserved |
| BUG-024 | `1,500` parsed as 1.5 | Shared `parseDecimal` treats commas as grouping separators and validates shape | Saved “Sep check” as 1500 kcal |
| BUG-025 | AI actions bypassed date/time validation | Server validates real calendar dates and event ordering; local `saveProposedAction` rejects invalid dates/intervals | `/api/chat` with `2026-02-30` returned 400 |
| BUG-026 | MET substring false positives | All MET patterns use word boundaries; “press” removed from strength | Source |
| BUG-027 | “Coming up” showed finished events | Today filters events whose end time is after now | Source |
| BUG-029 | Midnight rollover left screens on yesterday | `useLocalDay` hook (AppState + 60 s timer); Today and Journal reload on change | Journal rolled to Nov 3 at midnight while open |
| BUG-030 | Photo review not item-editable | Each item has name, portion, calories, macros, and Remove; totals recompute | Source |
| BUG-031 | Session switch during in-flight reply | Latest-load ref plus active-session guard; stale replies no longer replace the new thread | Source |
| BUG-032 | Unit round trip drifted 0.1 cm | Conversion uses two decimals before re-parsing | Source |
| BUG-033 | “Load older messages” unreachable | Control moved out of the message ScrollView into a fixed 44 dp bar above it | Source |
| BUG-034 | Controls below 44 dp | Segmented, date arrows, BMR options, session tabs, not-found link raised to 44 | Source |
| BUG-010 | Confirm insert and status were separate writes | `confirmChatAction` wraps both in one transaction | Source |
| BUG-009 | No per-message timezone | Schema v2 adds `sent_at`, `timezone`; every message stores them | DB v2 migration |
| BUG-020 | Legacy chat workouts kept MET 4 / 65 kcal | v2 migration recomputes chat rows with MET 4 using `inferMet` and the saved weight | Energy now shows the Run at 180 kcal |

## Deferred

- **BUG-004** — Journal remains today-only by owner decision. The arrows still imply navigation; recommend removing them or relabeling to “Today”.
- **BUG-028** — Chat can still save food/exercise for a non-today date that Journal cannot browse. Consequence of BUG-004; needs a date-aware browser or a today-only proposal rule.
- **BUG-005** — Calorie-target/training guidance. The model now receives the question, but policy currently declines prescriptions. Needs a product decision.
- **BUG-006/007/008** — Food catalog, camera capture, and asynchronous photo estimation. Feature work covered by the owner’s notes.
- **BUG-013/014** — Not defects.
- **BUG-017** — Training-gated models remain enabled by owner opt-in.

## Data notes

- The QA entry “Sep check” (1500 kcal) was created to test BUG-024 and deleted afterwards.
- The legacy “Run” row was recalculated by the v2 migration (MET 4 → 9.3, 65 → 180 kcal at 62 kg).
- Chat test messages from this session remain in the “Food today” thread.
- A test walk (25 min, 76 kcal) created to verify the atomic confirm and the local note was deleted afterwards.


## Follow-up implemented after the first fix pass

- **Journal history enabled** (owner-approved Plan A): focus no longer resets the date; arrows, header date picker, and the "Today" link all work; chat confirmations for another day offer "View in Journal" on that date.
- **Explicit deletes**: the food and exercise edit forms have "Delete this entry/workout" with confirmation; long-press still works.
- **Undo for confirmed chat actions**: schema v3 stores `created_record_id`/`created_record_kind` inside the confirm transaction; Undo deletes the record and dismisses the message atomically. Verified by logging a 10-minute walk, confirming, undoing, and checking the row disappeared.
- **Chat session delete**: long-press a session tab -> Rename / Delete; deleting cascades its messages and creates a fresh session if none remain. Verified on the emulator.
- **Schema v3**: `chat_messages.created_record_id`, `created_record_kind`.

Photo estimates still do not accept user context in the UI; the server request already has a `note` field.


## Follow-up: photo, backup, retention, camera, catalog

- **Custom photo access**: `testing/Screenshot 2026-11-03 102908.png` was pushed to the emulator gallery as `pasta-tomato-chicken.png` and is selectable in the photo picker.
- **Camera capture**: "Photo estimate" now asks Camera or Photo library; camera permission is requested and the config plugin includes `cameraPermission`.
- **Food catalog**: `src/foodCatalog.ts` holds 80 USDA-based foods with per-100 g values and a typical portion. The Add-food form has a search field; tapping a result fills name, portion, calories, and macros (verified with Banana: 1 medium, 118 g, 105 kcal).
- **Backup**: daily JSON backup into the app's private `backups/` folder, last 7 kept; Profile has "Back up now" and "Restore a backup" with a list of dates. Verified creation (10 KB) and the restore list on the emulator.
- **30-day chat retention**: sessions whose `updated_at` is older than 30 days, and any orphan messages, are deleted at startup.
- **Schema note**: no change for backup (uses the existing export format) and no change for retention.

Deferred for discussion: adaptive TDEE and wider chat context.


## Follow-up: owner notes, photo context, reminders

- **Disclaimers removed**: chat privacy paragraph, journal photo paragraph, and profile privacy card are gone. Chat header is now just "Chat"; Energy/Calendar/Profile subtitles removed; Today shows only the date.
- **Photo context**: after choosing or taking a photo, a "Describe this meal" sheet asks for optional context with a 120-character limit and guidance; the note is sent with the image request.
- **Photo estimate no longer blocks the screen**: the full-screen overlay is replaced by an inline banner; the review sheet opens when the estimate finishes.
- **Reminders**: local notifications for open targets at 20:00, upcoming events, and category lead times (tests/presentations 2 days and 1 day at 09:00, birthdays 1 day at 09:00 plus 4 hours before, classes 1 hour, appointments 1 day plus 1 hour, default 30 minutes). Synced on launch, foreground, every 10 minutes, and rebuilt from the calendar.
- **Backup and 30-day retention**: implemented earlier in this file.

Not implemented: adaptive TDEE (design only), and OS-level notification when a photo estimate finishes while the app is closed.


## Follow-up: portion linking, decimals, chat meal, Today

- **Today button** in Journal now jumps to the real current date (it used `delta 0`, which did nothing on another day).
- **Decimal entry**: photo-review item fields keep their raw text instead of parsing on every keystroke, so `1.5` can be typed. Manual fields were already text.
- **Portion ↔ weight ↔ nutrients**: the manual food form and each photo item now have Portion and Weight (g). When a baseline exists (catalog food or a model portion that includes grams), editing the portion recomputes grams and all nutrients, editing grams recomputes the portion and all nutrients, and editing a nutrient changes nothing else. Catalog picks seed the baseline.
- **Chat food logging**: the server normalizes meal names (case, whitespace, snacks/dessert/supper aliases) before validation, and shape errors now return "The assistant returned an unusable action. Try rephrasing." instead of raw Zod JSON. Local inserts use the same aliases.
- **Reminders**: skipped for now per owner.


## Follow-up: consented body metrics, editable burn, strength details

- **Body metrics shared**: chat and meal requests now include age, height, weight, and BMR method (owner consent). The prompts use them for energy math and warn against restating them. The local metric shortcut still handles direct "what is my weight" questions.
- **Photo portion text**: the model's grams are stripped from the displayed portion and shown in the separate Weight (g) field; linking still uses the parsed grams.
- **Editable active calories**: the exercise form pre-fills the MET estimate, lets you type an override, and has "Use auto" to restore it. Saving uses the entered value.
- **Strength details via chat**: exercise proposals accept `distanceKm`, `sets`, `reps`, and `weightKg`; the server validates them, the local insert stores them, and the proposal card shows them.


## Follow-up: settings page

- **Gear on Today** opens a new Settings screen.
- **AI service**: proxy URL; text and vision lanes with endpoint, model, and API key (blank = server default). Values are stored in SQLite and sent per request; the server validates and uses them for that call only.
- **Food presets**: schema v4 seeds the 80 USDA foods into `food_presets`; add/edit/delete in Settings; Journal search now reads the table.
- **Exercise presets**: the existing `exercise_catalog` is editable (name + MET); quick picks and MET matching use the edited values, including chat-confirmed workouts.
- **Retention**: configurable from Settings (default 30 days).


## Follow-up: curated Indian-focused food and exercise catalogs

- **Source files**: `testing/food_presets_indian_focused.csv` (87 foods) and `testing/exercise_presets_expanded.csv` (39 exercises) are the current curated lists. They were compiled into `src/foodCatalog.ts` and `src/exerciseCatalog.ts`.
- **Schema v7**: food presets are replaced with the curated list (custom foods preserved); exercise presets are replaced with the expanded list. QA leftovers (QAP2Run, Run 2, Run 2 km, Squats) and `QAP%` log entries were removed.
- **App**: Journal food search, Settings lists, and exercise quick picks now use these tables. Built-in METs come from the CSV, not the old seeds.
- The two earlier generated CSVs (`food_presets.csv`, `exercise_presets.csv`) were deleted as superseded.


## Follow-up: preset retrieval and confidence

- Removed `facts-nutrition.md` and `facts-exercise-met.md` from the prompts (moved to `server/knowledge/reference/`).
- Chat now sends up to 8 keyword/alias/fuzzy-matched foods and exercises; the prompts require using a match over guessing.
- The vision request carries the compact food-preset list; the model still identifies and portions.
- Confidence (0-1) is computed from exact names, alias groups (roti/chapati, chawal/rice, dahi/curd, etc.), token overlap, and one-edit fuzzy matches. At >= 0.8 the app replaces the model's nutrition with preset values scaled to the portion; below it the model's estimate stays.
- Exercise MET uses the same confidence-based catalog match in the form and in chat-confirmed workouts.
