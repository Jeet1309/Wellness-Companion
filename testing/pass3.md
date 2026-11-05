# Pass 3 - Exploratory and Undocumented Testing

Date: 2026-11-02  
Status: PARTIAL (time-boxed after high-value discoveries)

## Executed Explorations

| Test | Result | Evidence |
|---|---|---|
| Switch tabs after selecting a non-today Calendar date | FAILED: selected Wed Nov 4 reset to today on return. Same focus-reset pattern exists in Energy and Journal source. | `pass2-calendar-wed4.png`; `pass2-calendar-refocus.png`; BUG-023 |
| Press Android Back with keyboard open and an exercise draft | FAILED: form closed and draft was discarded instead of only hiding the IME. | `pass2-exercise-typed3.png`; `pass2-exercise-preview2.png`; BUG-019 |
| Rapid horizontal Chat session rail swipe | PASSED: rail scrolled; active conversation and messages did not change until a session was tapped. | `pass1-chat-rail-before.png`; `pass1-chat-rail-after.png` |
| Delete a QA event directly in SQLite while Calendar is open | Observed normal cache behavior: event remained until Calendar refocused, then disappeared. No app crash. | `pass2-calendar-nov4.png`; `pass2-calendar-after-cleanup-focus.png` |
| Unknown Expo deep link, known `/calendar` deep link, Android Back | Unknown path showed `+not-found`; known path opened Calendar; Back returned to prior Journal screen. The fallback home link did not activate. | `pass1-unknown-route.png`; `pass1-known-deep-link.png`; `pass1-notfound-back.png`; BUG-016 |
| Repeated chat confirmation taps | PASSED for rapid taps: one record, confirmed status. Interrupted status-update window remains a source-level risk. | `pass2-chat-proposal.png`; `pass2-chat-confirmed.png`; BUG-010 |

## Discovered Behavior and Risks

- Session and record data persist across Expo Go force-stop/reopen.
- The Journal date arrows are accepted as today-only behavior but still imply navigation (BUG-004).
- Calendar/Energy date state is not preserved across tab focus (BUG-023).
- Modal Back handling loses drafts (BUG-019).
- Not-found recovery link is not activatable by touch or keyboard in the tested runtime (BUG-016).
- AI actions can create records for dates the Journal cannot navigate to (source-level, BUG-028).
- Today can show an already-ended event as "Coming up" (source-level, BUG-027).
- The app remains usable after malformed/unknown routes via known deep links or Back.

## Not Completed

- No systematic interruption of photo estimation during loading.
- No long-running background/foreground sequence across midnight.
- No destructive delete-all execution; deletion was limited to exact QA IDs.

These gaps are carried into Pass 7/9 and the final coverage report.
