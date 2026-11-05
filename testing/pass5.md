# Pass 5 - UI/UX and Visual Testing

Date: 2026-11-02  
Status: PARTIAL (batched collage review + targeted checks)

## Evidence

`testing/evidence/screenshots/pass5-ui-collage.png` combines Energy, Journal, Calendar, and Profile for a single visual pass. Prior screenshots and current-state captures were also reviewed.

## Findings

| Area | Result |
|---|---|
| Five bottom tabs and order | Present: Today, Log, Energy, Calendar, Chat. |
| Energy “Last 7 days” chart | FAILED: pale tracks and the today Out bar extend above the rounded card; today Out is 126% of the computed chart maximum. See BUG-001/BUG-011. |
| Journal header spacing | FAILED: the date row sits below a noticeable dead gap under the subtitle. See BUG-003. |
| Today dashboard | Layout is otherwise clear; lower Calories out row requires scrolling but is fully reachable. See BUG-013 (WONT FIX). |
| Calendar | Day/week/month controls are clear; selected-date reset on tab focus is a UX defect (BUG-023). |
| Profile | Metric/imperial controls, BMI, BMR method, targets, export, and delete are visible; unit round-trip drift is minor (BUG-032). |
| Chat | Session rail, privacy disclosure, proposal cards, and composer are readable. Floating Gboard strip is emulator IME state, not app UI (BUG-014, WONT FIX). |
| Touch targets | Primary buttons are generally 46–48 dp, but date arrows, segmented controls, profile method options, and chat session tabs use 42 dp. Confirmed design-minimum violation; BUG-034. |
| Contrast | Light theme uses forest ink on sage/surface and accent labels; no obvious AA failure observed in reviewed screens. Dark mode is not supported (`userInterfaceStyle: light`). |
| Expo Go overlay | Gear/dev overlay is development-only and not an app defect. |

## Not Completed

- Full light/dark and orientation sweep (dark mode not supported; portrait locked).
- Pixel-level contrast measurement and every modal/empty/error state.
- Keyboard overlap on all forms; the floating IME limited reliable visual judgment.

## Assessment

The interface is coherent and calm, but the Energy chart overflow is the most visible defect and the Journal header gap is persistent. No additional blocking visual defects were found in the four-screen collage.
