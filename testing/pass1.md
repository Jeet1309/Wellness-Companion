# Pass 1 — Complete Application Exploration

Date: 2026-11-02  
Status: COMPLETE (unverified edge cases are carried into Pass 2 and later passes)  
Environment: Android emulator `emulator-5554`, Expo Go (`host.exp.exponent`); Android 16/API 36 per prior issue notes. `ExperienceActivity` was foreground and the live screen showed Today. The AI proxy health endpoint `http://127.0.0.1:4242/health` returned HTTP 200. Baseline inspection used read-only SQLite queries. One QA-only chat session and two messages were created for AI/persistence tests, verified across restart, then removed by exact session ID; final counts and personal records matched baseline.

## Scope Carried Forward

Do not restart the documented exploration: all five tabs, profile, main forms/dialogs/pickers, primary tab navigation, food add/edit/delete, exercise form/MET quick-pick, calendar views/recurring deletion, chat session switching/renaming/local metric reply, profile units, export, and delete confirmation were previously exercised. Prior artifacts are `testing/pass1-01-today.png` through `testing/pass1-43-calendar-edit.png`. As no written Pass 1 report exists, those are prior evidence rather than a complete result log; the inventory preserves that distinction.

Previously reported navigation observation was reproduced and clarified: both Today shortcuts push to the same `/log` route; the route preserves the Journal's last Food/Exercise selection. “Scan meal” from Exercise stayed in Exercise without opening the photo picker; “Log exercise” from Food stayed in Food without opening an exercise form. BUG-012 is now confirmed. See `P1-002` and `P1-003` in `test_inventory.md`.

## Results and Deferred Coverage

| Area | Status | Result / evidence |
|---|---|---|
| AI-backed chat | Non-metric test prompt reached an AI response after a visible loading state (~13 seconds). The response answered 2+2 and offered no proposal; SQLite shows user/assistant messages with no action and unchanged daily records. The earlier height/weight interception remains a confirmed prior repro; direct clean retest is pending. | `testing/evidence/screenshots/pass1-chat-ai-result.png`; `P1-020`; BUG-002 |
| AI meal-photo estimation | A public Pexels chicken/rice photo reached an editable five-item review, total 635 kcal (51P/79C/11F/3 fibre). No entry was saved before confirmation; Back dismissed review and SQLite remained 3 food rows/1,090 kcal today. Generic uncertainty caveat shown; model note is hidden and oil amount is inferential. | `testing/evidence/screenshots/pass1-estimate-review-bottom.png`; `pass1-photo-dismissed.png`; `P1-009`, `P1-024`, `P1-025`; BUG-018 |
| Form validation | Empty required names in both food and exercise forms produced explanatory alerts; no row was written. Numeric boundaries, whitespace-only submissions, and empty portions remain untested. | `P1-010` passed for required names; `P1-026` deferred to Pass 2 |
| + New chat and delete affordance | `+ New` created and selected a distinct empty session. Long-press opens “Rename conversation” with Cancel/Save name only; no delete control exists. Session deletion is not an MVP commitment. The QA session and two messages were removed by exact ID after persistence testing. | `testing/evidence/screenshots/pass1-chat-new-session.png`; `testing/evidence/screenshots/pass1-chat-session-longpress.png`; `P1-007`, `P1-008`, `P1-018`, `P1-019` |
| Unknown routes/deep links | Unknown `exp://.../--/not-a-route` showed `+not-found`; known `/calendar` opened Calendar. The “Go to home screen” link did not navigate after repeated touch or focus/Enter/DPAD activation; Android Back returned to Log. | `testing/evidence/screenshots/pass1-unknown-route.png`; `pass1-known-deep-link.png`; `pass1-notfound-back.png`; P1-011/P1-012/P1-022/P1-023; BUG-016 |
| Back and swipe paths | Back from photo-review closes the review; Back from not-found returns to Log. Back with Chat composer/IME active hid the IME and returned to Today; expected one-back behavior remains unisolated. Horizontal Chat session rail scrolls without changing active messages. | `testing/evidence/screenshots/pass1-photo-dismissed.png`; `pass1-chat-back-isolated.png`; `pass1-notfound-back.png`; `pass1-chat-rail-before.png`/`after.png`; BUG-015 |
| Existing data and persistence | Read-only baseline matched Today. Expo Go was force-stopped/reopened; Today totals and a QA chat session's two messages survived. The test-only session/messages were then removed by exact ID; final DB counts returned to 14 sessions/16 messages with unchanged food/exercise/calendar aggregates. No user records were intentionally changed. | `P1-015`, `P1-018`, `P1-019`, `P1-020`, `P1-025`; `testing/evidence/screenshots/pass1-chat-post-cleanup.png` |
| Today scroll reachability | Initial viewport clipped the lower active-calorie line; one swipe exposed the full row and local-date note above tabs. Not a defect. | `P1-017`; `testing/evidence/screenshots/pass1-today-bottom.png`; BUG-013 WONT FIX |

## Navigation Map

See `testing/navigation_map.md`. Pass 0 source map and previously captured tab screens establish candidate routes; every route will be labeled as runtime-verified, prior-run reported, source-only, or unverified.

## Known Issues and Scope Gaps

Central tracking: `testing/issues.md`. Existing Pass 0 findings are mapped to BUG-001 through BUG-011. Pass 1 confirms BUG-012 (state-dependent shortcut modes), BUG-016 (not-found recovery link does not activate), and the photo uncertainty concern BUG-018. BUG-013 and BUG-014 were investigated and remain WONT FIX (normal scrolling and emulator Gboard mode). The Journal date-arrow behavior remains accepted for today-only use (BUG-004), and no food catalog, external calendar sync, session deletion, or medical advice feature is inferred to be mandatory absent product-scope confirmation.

## Pass 1 Exit Criteria

- Completed: AI chat, a valid public meal-photo estimate, basic empty-name validation, new-session creation, delete-affordance investigation, unknown/known deep links, back paths, Chat rail swipe, local-data baseline, and restart persistence were exercised and recorded.
- Completed: `testing/navigation_map.md` and `testing/discovered_features.md` distinguish runtime-verified routes, prior-run evidence, source-only behavior, accepted limitations, scope gaps, and defects.
- Deferred: Numeric/date validation and calendar gesture edge cases are assigned to Pass 2; normal-keyboard Chat Back behavior and estimate-field edit/uncertainty cases remain open for Pass 2/5.
- Confirmed Pass 1 issues: BUG-012 state-dependent Today shortcuts; BUG-016 non-activating not-found link. BUG-018 remains an AI-quality investigation, not a confirmed nutrition error.
- Preserved: all prior screenshots and existing personal records; temporary test chat data was removed after restart verification.
