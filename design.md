---
status: approved
product: Personal Wellness Companion
platforms: [iOS, Android]
colors:
  ground: "#F1F5F0"
  surface: "#FCFDFC"
  ink: "#173D34"
  secondary: "#426057"
  muted: "#5B7066"
  accent: "#C9E76D"
  food: "#E98770"
  calendar: "#DDEBE2"
typography:
  display: { family: "Outfit", weight: 700 }
  body: { family: "Inter", weight: 400 }
  emphasis: { family: "Inter", weight: 600 }
spacing:
  screenInset: 24
  sectionGap: 24
  cardPadding: 20
  rowGap: 12
components:
  cardRadius: 24
  buttonRadius: 16
  minimumTouchTarget: 44
  navigation: "5 bottom tabs: Today, Log, Energy, Calendar, Chat"
---

# Approved App Design

## Direction

Use a calm, editorial wellness interface with precise productivity-style hierarchy. The visual direction is approved. Build from the first Today dashboard in the HyperFrames preview: the calorie progress ring, macro rails, and upcoming class card. The later Tuesday summary at the end of the preview is an example end-of-day state, not the canonical home screen.

References are inspiration, not templates to copy:

- Linear: quiet chrome, clear hierarchy, and reduced visual noise. https://linear.app/now/behind-the-latest-design-refresh
- Cron: readable calendar grid and precise date navigation. https://www.cron.com/changelog/2021-08-30-new-installer-and-next-level-grid-ux
- Apple Fitness: scannable progress and trends; use an original progress arc, not Apple's Activity rings. https://support.apple.com/en-euro/guide/iphone/iph4c34a8a95/ios

## Visual Rules

- Use the light sage ground, white-tinted surfaces, forest-green ink, and one citrus accent defined in the frontmatter.
- Reserve tomato for food-estimate context and pale mint for calendar events. Nutrient categories may use distinct restrained rails, always paired with labels and values.
- Use Outfit for short display headings and large totals. Use Inter for navigation, forms, dates, and data.
- Build hierarchy with typography, spacing, and alignment. Use a small number of surfaces with subtle shadows; avoid identical card grids.
- Keep separators soft but readable. All text and controls must meet WCAG AA contrast. Interactive targets are at least 44 dp.
- Avoid dark neon themes, glass cards, full-screen gradients, decorative rings, excessive pills, and copied brand marks.
- Use local date labels in the user's configured time zone. Do not hard-code sample dates in the actual app.
- Sample numbers in demos must be identified as sample data. Calorie-out, BMR, BMI, and photo values must be labeled estimates where applicable.

## Navigation

Use five persistent bottom tabs in this order:

1. **Today**: daily nutrition snapshot, custom calorie progress arc, macro rails, and the next class or event. This is the preferred first preview image and the canonical launch screen.
2. **Log**: Food and Exercise sections with manual entry, custom foods/exercises, and photo meal estimation.
3. **Energy**: calories in versus calories out, daily net, and the breakdown of resting and activity estimates.
4. **Calendar**: day, week, and month views; recurring classes and one-time plans.
5. **Chat**: separate named sessions with access to confirmed app records.

Profile, nutrition goals, body metrics, units, privacy, export, and deletion are reached from the profile control in the Today header.

## Screen Details

### Today

- Keep the first preview layout: greeting/date at the top, dark forest calorie hero with progress arc and consumed/target values, macro rails, and a compact "Coming up" event surface.
- Show calories consumed and remaining only when the daily target is configured. Do not imply the remaining value is a medical recommendation.
- Show protein, carbohydrates, fat, and fibre with values and targets.
- Keep quick actions available for adding food, scanning a meal, logging exercise, and opening chat without displacing the main hierarchy.

### Log

- Use an explicit Food / Exercise switch within the tab.
- Food supports breakfast, lunch, dinner, snack, catalog search, custom food, manual portion and nutrient entry, and edit/delete.
- Photo estimation displays the image, candidate foods, editable portions, nutrient totals, an estimate label, and a clear confirmation action before saving.
- Exercise supports built-in and custom exercise definitions. Strength logs use sets/reps/weight; cardio uses duration/distance; entries can be corrected later.

### Energy

- Put **Calories in** and **Calories out** side by side or in a clear vertical comparison, followed by the net balance for the selected date.
- Calories in is the sum of confirmed food entries for that local date.
- Calories out separates resting-energy (BMR) estimate from activity-calorie estimates. Total estimated output is their sum; show the calculation method and allow corrections.
- Show a simple day/week history with intake and output as distinct series. Never make the chart depend on color alone; include labels, values, or a legend.
- If BMR inputs are incomplete, show activity calories and explain what is needed for a resting-energy estimate rather than guessing.
- The initial build uses entered exercise records, not a wearable/device integration.

### Profile and Metrics

- Allow age, height, weight, and preferred units to be entered and edited. Show the last-updated date for weight.
- BMI can be derived from height and weight. Label it as a screening estimate, not a diagnosis or full health assessment.
- BMR requires an explicit formula coefficient choice or a custom value. The choice is optional; do not infer sex or silently use a default coefficient.
- Explain that formulas and activity burn are estimates and not medical advice.

### Calendar

- Support one-time events and recurring class schedules with local start/end times, location, notes, and reminders.
- Show recurrence on the event itself. Editing one occurrence must not alter the full series unless selected.
- External calendar sync is not part of this MVP.

### Chat

- Allow multiple named conversations such as Food Today, Training Progress, Meal Planning, and General.
- Keep conversation histories distinct, but let each session query confirmed food, exercise, calendar, and profile records as appropriate.
- Resolve relative dates using the time of each new message and the configured time zone, not the session creation date.
- Before a record is created or changed, show the interpreted date and proposed structured action. Confirm uncertain photo estimates and ambiguous requests.
- Persist confirmed records independently of chat transcripts.

## Data, Privacy, and Performance

- This is a private, single-user application initially.
- Store food, exercise, calendar, and profile records locally in SQLite for the first build. Keep data access behind repositories so future sync can replace the storage layer.
- Query bounded date ranges and paginate long histories. Index common date lookups. Never load all records to render one day.
- Run photo analysis through a server-side AI adapter, not with a provider secret embedded in the mobile app. Keep image processing temporary by default and save a photo only if the user opts in.
- Chat models return proposed structured actions. App/server validation and explicit user confirmation are required before local records change.
- The OpenCode coding-agent server API is not the app backend. OpenCode Console inference may be used only as a replaceable server-side model provider, with credentials in server environment variables.
- Provide data export and delete controls before relying on the app for long-term records.
