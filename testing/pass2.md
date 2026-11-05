# Pass 2 - Complete Functional Testing

Date: 2026-11-02
Status: PARTIAL (major functional paths complete; Unicode/long-text boundaries and a few destructive/edge cases remain)
Environment: Android emulator `emulator-5554`, Expo Go SDK 58, local server `127.0.0.1:4242`. Baseline personal records were preserved. Test records use the `QAP2` prefix and are removed by exact ID/name after verification.

## A. Today Dashboard

| Test ID | Result | Evidence |
|---|---|---|
| P2-001 | PASSED. Baseline Today totals matched SQLite: 3 food entries, 1,090 kcal, 55g protein, 121g carbs, 12g fat, 15g fibre; 1 exercise/65 active kcal; 0 events today; target 2,100 kcal. | `testing/evidence/screenshots/pass1-current-state.png`; read-only SQLite |

## B. Food Journal

| Test ID | Result | Evidence |
|---|---|---|
| P2-002 | PASSED. Empty food name blocked with "Food name needed" alert; no row inserted. | `pass1-food-name-validation.png` |
| P2-003 | NOT TESTED. Decimal/zero/negative/large/unicode/long-name nutrient boundaries, edit/date association, recent-food reuse. | - |

## C. Exercise

| Test ID | Result | Evidence |
|---|---|---|
| P2-004 | PASSED. Empty exercise name blocked with "Exercise name needed" alert; no row inserted. | `pass1-exercise-name-validation.png` |
| P2-005 | PASSED. `QAP2Run`, 30 min: preview 9.3 MET / 270 kcal; DB stored 9.3/270/manual. Edited to 60 min: preview and DB updated to 540 kcal. Long-press delete prompt removed only the QA row; baseline 1 exercise/65 kcal restored. | `pass2-exercise-beforesave.png`; `pass2-exercise-saved3.png`; `pass2-exercise-edit60.png`; `pass2-exercise-edited.png`; `pass2-exercise-delete-prompt.png`; `pass2-exercise-deleted.png`; read-only SQLite |
| P2-016 | FAILED. One Android Back with the IME shown and a draft present closed the form and discarded the draft; no row was written. | `pass2-exercise-typed3.png`; `pass2-exercise-preview2.png` |
| P2-017 | NEEDS INVESTIGATION. Legacy Run row stores MET 4.0 / 65 kcal, while current Run inference is 9.3 and a 20-min/62kg preview is ~180 kcal. Origin unknown. | read-only SQLite; BUG-020 |

### Independent Exercise Calculation

`inferMet('QAP2Run')` matched `Run` → MET 9.3. For 30 minutes at 62 kg:
`(9.3 - 1) * 3.5 * 62 / 200 * 30 = 270.165`, displayed/stored 270. At 60 minutes the same formula yields 540.33, displayed/stored 540. Formula and persistence are consistent.

## D. Energy

| Test ID | Result | Evidence |
|---|---|---|
| P2-006 | PASSED for selected-day arithmetic. Profile 21/170/62 male → BMR 1,582.5. At 18:48, resting = 1,582.5 × 1,128/1,440 = 1,239.8 → 1,240; Out = 1,240 + 65 = 1,305; Net = 1,090 − 1,305 = −215. | `pass2-energy-top.png` |
| P2-007 | FAILED. The chart uses full BMR for today: 1,583 + 65 = 1,648, while selected-day Out is 1,305; today's Out bar is 126% of the chart maximum and overflows the card. Future date shows 0/0 with "Full-day formula estimate." | `pass2-energy-top.png`; `pass2-energy-future.png` |

## E. Calendar

| Test ID | Result | Evidence |
|---|---|---|
| P2-011 | PASSED. Weekly series `QAP2Recur` Monday 12:00–13:00. Editing the Nov 9 occurrence as "Edit only this occurrence" to 14:00–15:00 left the parent series unchanged and created an exception. Cancelling Nov 16 added `cancelled=1` and hid only that date; Nov 23 still showed the original 12:00 occurrence. Deleting the entire series removed the parent and both exceptions. | `pass2-recur-saved.png`; `pass2-recur-next-monday.png`; `pass2-occurrence-edited-saved.png`; `pass2-recur-nov16b.png`; `pass2-occurrence-delete-prompt.png`; `pass2-occurrence-cancelled.png`; `pass2-recur-nov23.png`; `pass2-series-deleted.png`; read-only SQLite |
| P2-012 | FAILED. Start 98:99 and end 99:99 saved and displayed; no range validation exists. | `pass2-event-invalid.png`; `pass2-event-invalid-saved.png`; BUG-022 |
| P2-020 | FAILED. Selecting Wed Nov 4 and switching tabs reset the view to today (Nov 2) on return. | `pass2-calendar-wed4.png`; `pass2-calendar-refocus.png`; BUG-023 |

The QA series, event, and exceptions were deleted after verification. No existing calendar events were modified. The one pre-existing event on 2026-11-03 was left intact.

## F. Chat

| Test ID | Result | Evidence |
|---|---|---|
| P2-008 | FAILED. The compound height/weight/training/calorie prompt returned only the saved-height sentence. | `pass2-chat-height-intercept.png` |
| P2-018 | PASSED for rapid repeat taps: “Log a 20 minute walk today” created exactly one Walk record (61 kcal), action status became confirmed; repeated taps did not duplicate. | `pass2-chat-proposal.png`; `pass2-chat-confirmed.png`; read-only SQLite |
| P2-019 | FAILED. AI said the profile had no body weight and omitted calories; the local save still calculated 61 kcal from the stored 62 kg, and persisted the false "weight is missing" note. | `pass2-chat-proposal.png`; read-only SQLite; BUG-021 |

## G. AI Meal Photo Estimation

| Test ID | Result | Evidence |
|---|---|---|
| P2-009 | NEEDS INVESTIGATION. Five-item chicken/rice estimate, 635 kcal total; editable review shown; dismissal before confirmation left DB unchanged. Raw model note not rendered; olive-oil amount inferred (BUG-018). | `pass1-photo-editor-check.png`; `pass1-estimate-review-bottom.png`; `pass1-photo-dismissed.png` |
| P2-010 | NOT TESTED. Edit fields before confirm; confirm exactly once; malformed/timeout behavior. | - |

## H. Profile and Data Management

| Test ID | Result | Evidence |
|---|---|---|
| P2-013 | NEEDS INVESTIGATION. Metric 170 cm/62 kg → imperial 66.9 in/136.7 lb (BMI 21.5) → metric 169.9 cm. The 0.1 cm drift is unsaved; DB stayed 170. BMR “Not set” preview showed “Not calculated”; DB was restored to male after testing. | `pass2-profile-metric2.png`; `pass2-profile-imperial.png`; `pass2-profile-roundtrip.png`; `pass2-profile-unset2.png`; read-only SQLite; BUG-032 |
| P2-014 | PASSED (launch/shape). Export opened the share sheet with JSON; source includes profile, foods, exercises, catalog, events, exceptions, sessions, messages. Full payload not copied into evidence. | `pass6-export.png` |
| P2-015 | PASSED with controlled backup. Cancel preserved all records; confirmed delete reset profile and local tables, then the backup was restored and verified. | `pass6-delete-confirm.png`; `pass6-deleted-all.png`; `pass9-recovered.png`; read-only SQLite |
| P2-021 | NEEDS INVESTIGATION. Missing-BMR Profile state is clear, but Energy fallback was not rechecked before restoring the profile. | `pass2-profile-unset2.png` |

## Cleanup

The QA chat sessions, test Walk row, separator food, offline food, photo estimate, and recurrence/event fixtures were deleted by exact ID/name after evidence capture. Final verification returned 3 food entries/1,090 kcal, 1 exercise/65 active kcal, 1 pre-existing event, 14 chat sessions/16 messages, and the original profile 21/170/62 metric male. No existing user record was intentionally modified.

## Additional Results

- Numeric separator: `1,500` calories saved as 1.5 (BUG-024).
- Calendar ordering: end-before-start rejected; overnight intervals are not supported.
- Month/year navigation: Nov 2026 → Dec 2026 → Jan 2027 passed.
- Photo edit-and-confirm: one entry saved with edited 700 kcal; no duplicate.
- Chat relative date/history: answered tomorrow’s event and today’s protein with bounded-context caveat.
- Export launched a JSON share sheet; delete cancel preserved data; confirmed delete reset local data under a controlled backup.

## Open Work

- Finish food numeric/unicode/long-name boundaries and lifecycle checks.
- Test calendar event creation, invalid times, recurrence, occurrence override/cancel, and deletion.
- Verify estimate-field editing and confirmation, invalid/image failure paths.
- Verify profile unit conversion, missing-BMR state, export contents, and delete cancellation.
- Continue to Pass 3 exploratory state/sequence testing.
