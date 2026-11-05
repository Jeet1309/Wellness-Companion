# HyperFrames Preview Spec

Status: this is the original concept preview. The application design is now approved and locked in `design.md`; the Energy tab and body-metrics profile were added after this film was made and will be implemented in the mobile app.

GOAL: Introduce the original proposed mobile UI for nutrition, exercise, calendar, and date-aware chat. This film is an illustrative concept, not a functional app demo.

OUTPUT: HyperFrames portrait composition, 1080 x 1920, 30 fps, 48 seconds (1440 frames).

TIME: Six interface beats across one connected day. Example data is fixed and labeled; do not use a live clock.

LOOK: Full-frame mobile UI, not a floating phone. Ground #F1F5F0 (cool sage), surface #FCFDFC, ink #173D34, secondary ink #426057, muted #5B7066, citrus accent #C9E76D. Food estimate uses restrained tomato #E98770; calendar uses pale mint #DDEBE2. Outfit 700 for display; Inter 400/600/700 for app UI. UI labels and body >= 28 px, main numerals >= 86 px at 1080 x 1920. Card radius 32 px, primary button radius 22 px, separators 2 px, card shadow 0 16px 42px rgba(23,61,52,.08). No full-screen gradient, no film grain, no serif display, no device tilt.

MEDIUM: A real-feeling, light mobile interface with native spacing, clear type, full-width surfaces, and focused data. The preview's photo area is an explicitly illustrative food drawing, not a real captured meal. Every screen carries a small "CONCEPT / SAMPLE DATA" indicator.

OBJECTS: Status bar and bottom navigation; calorie progress arc; food-photo review; editable ingredient rows; exercise set log; weekly class calendar with recurring marker; named chat sessions; local-date divider; confirmed action row; updated Today summary.

MOTION: GSAP paused timeline. Screen changes are caused by a visible tab/action, using 0.35-0.50 s horizontal or vertical movement. Vary entrances by role: number arc draws, ingredient rows reveal in reading order, set confirmation checks in place, class blocks settle on the time grid, date divider expands before the next-day message appears. UI labels stop moving before the hold. No looping ambient animation, no bounce on data, no cursor hovering. All scene timings fixed; no clock or random state.

SHOTS:

| Time | Interface action | Readable proof | Handoff |
| --- | --- | --- | --- |
| 0-7.5 s | Today dashboard; calorie arc resolves and macro rails fill | Monday, Oct 12; calories, protein, carbs, fat, fibre; next class | Tap Food in the bottom navigation |
| 7.1-14.8 s | Lunch photo estimate opens; food items and portions populate; confirm the editable meal | "Estimate - review before saving"; illustrative chicken, rice, vegetables; item and total nutrients | Saved meal total becomes the next Today value |
| 14.4-22.1 s | Strength workout opens; custom exercise and sets are visible; one set is logged | Exercise list and example sets/reps/weight; all values marked sample | Tap Calendar |
| 21.7-29.4 s | Tuesday calendar view; recurring class blocks and one workout block appear | Weekly timetable; one class clearly marked weekly | Tap Chat |
| 29.0-39.1 s | Separate chat sessions are shown; active thread continues over the local date boundary | Monday workout stays Monday; a new Tuesday message proposes a Tuesday entry and asks to confirm | Return to Today |
| 38.7-48.0 s | Updated day summary separates Tuesday's run from Monday's saved meal | Tue, Oct 13 run and totals; Mon, Oct 12 photo meal; next class; sample-data status | Hold on the app screen; no invented app logo or download claim |

The 0.4 s scene overlaps are intentional mobile screen transitions, not competing panels. App content remains within the canvas and legible at phone width.

BANNED: claims of a functioning backend; exact-looking photo nutrition without an estimate label; unsaved AI actions; repeated entries on one date after midnight; copied Apple rings; copied Google/Cron calendar; generic three-card feature slide; gradients, glow, floating device mockups, serif-and-cream template look, decorative particles, fake brand mark, external calendar-sync claim.

QA: Check the first frame, the calorie dashboard, estimate review before and after confirmation, workout sample, weekly timetable, Monday/Tuesday chat boundary, updated Today screen, all transitions at their midpoints, and phone-width text. All figures must be tagged sample or estimate. The preview is intentionally silent because it is for UI design review.

INSPIRATION:

- Linear UI refresh: subdued navigation, clear hierarchy, and structure that does not overwhelm the work area. https://linear.app/now/behind-the-latest-design-refresh
- Cron calendar interaction: readable grids and precise day/time navigation. https://www.cron.com/changelog/2021-08-30-new-installer-and-next-level-grid-ux
- Apple Fitness summary: scannable daily progress and trends, adapted into an original progress arc rather than copied rings. https://support.apple.com/en-euro/guide/iphone/iph4c34a8a95/ios
