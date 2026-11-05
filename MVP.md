# Personal Wellness Companion MVP

Status: visual direction approved, with the Energy tab and body-metrics profile added.

## Product

A private, mobile-first app for one person to track nutrition, exercise, and a personal timetable. Manual entry is always available. A chat assistant can find and create records, and meal photos can be used to produce editable nutrition estimates.

The HyperFrames preview is illustrative. The mobile application implementation lives in `mobile/` and uses locally stored personal records.

## MVP Features

### Today

- Daily calorie total and a user-configured target.
- Protein, carbohydrate, fat, and fibre totals and targets.
- Meals and exercise logged for the selected local day.
- Upcoming classes, workouts, or other calendar events.
- Shortcuts to add food, scan a meal, log exercise, and open chat.

### Nutrition

- Manually create, edit, and delete food entries.
- Pick a meal category: breakfast, lunch, dinner, or snack.
- Use a food catalog when available, or create a custom food with serving size and nutrient values.
- Track calories, protein, carbohydrates, fat, and fibre.
- Update daily totals immediately after a confirmed change.

### Photo Estimates

- Take or upload a meal photo and optionally add portion or ingredient context.
- Detect likely foods and estimate portions.
- Prefer nutrition data lookup for nutrient values; treat vision output as an estimate, not a fact.
- Show item-level portions and nutrient totals in an editable review step.
- Save only after the person confirms. Ask for clarification when the photo or portion is ambiguous.
- Explain uncertainty for hidden ingredients, cooking oil, mixed dishes, and obscured portions.
- Delete the uploaded image after analysis by default; keeping it is an explicit preference.

### Exercise

- Maintain an exercise list with built-in and user-created exercises.
- Create workout logs with date, exercise, notes, and relevant fields.
- Strength fields: sets, reps, and weight.
- Cardio fields: duration and distance.
- Edit or delete entries and review history and basic trends.
- Let the assistant look up saved records for progress questions.

### Energy and Health Metrics

- Add a dedicated Energy tab that compares calories in from food with calories out from resting energy and logged activity estimates.
- Show intake, resting energy estimate, activity burn estimate, total estimated output, and net balance as separate figures. Do not imply exercise calories are exact.
- Provide day and week views, with values traceable to their food and activity records.
- Profile stores age, height, weight, and display units. Calculate BMI as an estimate, not a diagnosis.
- BMR calculation is optional because common formulas use a sex coefficient. Let the person set an optional coefficient input or enter a custom resting-energy target; do not infer it.
- Exercise output may use activity MET values, duration, and current weight. Let the person edit an estimate.
- Keep BMR, active calories, and total estimated output distinct. Do not label active calories alone as total calories out.
- Do not present calculated metrics as medical advice.

### Calendar and Timetable

- In-app day, week, and month views, plus an upcoming list.
- One-time and recurring events, including classes and workout blocks.
- Support event title, start/end time, location, notes, and reminders.
- Allow one occurrence of a recurring event to be changed or cancelled without changing the whole series.
- No Google Calendar or other external calendar sync in the MVP.

### Assistant and Conversations

- Create, rename, and reopen separate chats, for example Food Today, Training Progress, and Meal Planning.
- Keep conversation histories separate, while allowing each chat to query relevant confirmed app records.
- Support natural-language add, edit, delete, and lookup requests for food, workouts, and events.
- Convert model output to a structured proposed action. The backend validates it; the chat model never writes directly to the database.
- Show the action and interpreted date before confirmation when information is estimated or ambiguous.
- Store confirmed records separately from chat transcripts so they remain searchable and editable.
- Answer energy and body-metric questions only from saved, date-scoped records and profile values.

### Time and Date Rules

- Save each chat message with its sent timestamp and the profile's local time zone.
- Resolve relative dates such as today, tomorrow, and yesterday using the time of the new message, not the chat creation date.
- A chat may span midnight. A Tuesday "today" entry must not append to Monday's log.
- Show the interpreted date in the proposed action and ask if it is unclear.
- Preserve the local calendar date and time-zone context for historical entries if the profile time zone changes.

## Approved Visual Direction

The initial visual direction is approved. Use the first Today dashboard from the HyperFrames preview as the canonical home screen; do not replace it with the later Tuesday summary screen from the preview.

- Mobile-first, warm and calm without looking like a generic wellness template.
- Light sage surface, deep forest ink, citrus accent, with restrained semantic colors for nutrient types.
- Outfit for display headings and Inter for interface labels and data.
- Strong typographic hierarchy, reduced chrome, deliberate spacing, asymmetric content weight, and clear date navigation.
- Use a custom calorie progress arc and nutrient rails rather than copying Apple Fitness rings.
- Design references: Linear's restrained interface hierarchy, Cron's precise calendar grid, and Apple Fitness' scannable progress summaries. Inspiration only; do not copy their brand or screens.
- Full design tokens and screen rules are locked in `design.md`.

## Recommended Implementation Shape

- Mobile: React Native with Expo for iOS and Android.
- Local-first storage: SQLite on device, with date-bounded queries, indexes, and pagination. Use a repository layer so cloud sync can be added later without replacing screens.
- Backend: a small server-side AI adapter for chat and meal-image analysis. Personal logs remain local in the first single-user build.
- Keep the AI provider behind a replaceable server-side adapter so model vendors can be changed without rewriting the app.
- Do not use the OpenCode coding-agent server API as the app's business backend. If using OpenCode Console inference or another model provider, call it from the server and protect all credentials there.
- Keep photo processing temporary by default; retain only the confirmed food record unless the person explicitly chooses to keep the image.
- Index common date lookups, request bounded ranges, and paginate long histories.
- Run photo analysis asynchronously and make retries idempotent so one photo cannot create duplicate meals.
- Keep the first version simple: no sharding or distributed service fleet. Add monitoring, backups, export, and deletion controls early.

## MVP Exclusions

- Multiple accounts, sharing, or social feeds.
- External calendar synchronization.
- Wearable integrations or automatic health-platform imports.
- Medical diagnosis, diet prescriptions, or claims that photo nutrition is exact.
- Advanced workout programming or coaching plans.
- Complex analytics beyond daily summaries and basic progress history.
- Medical diagnosis or treatment recommendations from BMI, BMR, or other calculated metrics.
