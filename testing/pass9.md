# Pass 9 - Regression and Final Verification

Date: 2026-11-02  
Status: COMPLETE for regression assessment; no code fixes applied

## Regression Policy

No code modifications were authorized during this campaign. No issue is marked FIXED or VERIFIED merely because source was inspected. All runtime-confirmed issues remain OPEN/CONFIRMED with their original evidence.

## Confirmed Runtime Issues (current build)

| Issue | Current status | Evidence |
|---|---|---|
| BUG-001 Energy chart overflow | Still present | `pass5-ui-collage.png`; `pass2-energy-top.png` |
| BUG-002 Chat metric-keyword hijack | Reconfirmed live | `pass2-chat-height-intercept.png` |
| BUG-003 Journal header gap | Still present | `pass5-ui-collage.png` |
| BUG-004 Journal arrows reset | Accepted today-only behavior; still present | `pass1-25-log-date-arrow.png` |
| BUG-012 Today shortcuts preserve last Journal mode | Reconfirmed both directions | `pass1-scan-shortcut-target2.png`; `pass1-exercise-shortcut-target.png` |
| BUG-016 Not-found home link does not activate | Reconfirmed by touch and keyboard/DPAD | `pass1-notfound-keyboard-activate.png`; `pass1-notfound-center.png` |
| BUG-019 Back with keyboard loses draft | Reconfirmed | `pass2-exercise-typed3.png`; `pass2-exercise-preview2.png` |
| BUG-021 AI falsely claims missing weight | Confirmed once; saved note contradicts local 61 kcal | `pass2-chat-proposal.png`; SQLite |
| BUG-022 Impossible calendar times accepted | Confirmed | `pass2-event-invalid-saved.png` |
| BUG-023 Calendar date reset on tab focus | Confirmed | `pass2-calendar-wed4.png`; `pass2-calendar-refocus.png` |
| BUG-032 Unit round-trip drift | Confirmed 170→169.9 cm | `pass2-profile-roundtrip.png` |
| BUG-033 Load older messages dead | Confirmed with 120-message QA session | `pass7-long-chat3.png`; `pass7-long-chat5.png`; `pass7-longchat-uiautomator.xml` |
| BUG-034 Sub-44dp touch targets | Confirmed source/style audit | `pass5-ui-collage.png`; `ui.tsx`; `calendar.tsx`; `chat.tsx`; `profile.tsx` |

## Verified Non-Defects / Passed Behavior

- BUG-013: lower Today content is reachable by scrolling.
- BUG-014: floating Gboard strip is emulator IME state, not app UI.
- Recurring series occurrence edit/cancel/delete and FK cascade passed.
- Empty required-name validation passed.
- Photo estimate review did not write before confirmation; edit-and-confirm saved exactly one edited 700 kcal entry.
- Rapid repeated confirmation did not duplicate in the tested timing.
- App restart preserved local data and QA chat; QA-only data was cleaned up.
- Offline manual food logging saved locally; offline chat showed a clear service-unreachable message and preserved the user message.
- Export opened a JSON share sheet; delete cancel preserved data; confirmed delete reset local data under a controlled backup.
- Month/year calendar navigation passed.

## Test-Environment Recovery

A SQLite backup restore with `adb push` temporarily changed file ownership and produced a read-only database error. Ownership was corrected to the app UID and mode 600; the app reopened normally. This was not an application defect.

## Fix Recommendations (priority)

1. Fix Energy chart to use the same date-aware resting calculation as the selected-day summary; clip bars within the plot (BUG-001/BUG-011).
2. Narrow `localMetricReply` so only direct metric questions are intercepted (BUG-002).
3. Make Today shortcuts pass explicit action/mode intent (BUG-012).
4. Fix form Back handling so the first Back hides the IME and drafts are preserved or discarded only after confirmation (BUG-019).
5. Validate calendar/AI dates and times semantically; enforce end > start (BUG-022/BUG-025).
6. Make not-found recovery a native clickable target (BUG-016).
7. Normalize numeric parsing and reject ambiguous thousands separators (BUG-024).
8. Show/reconcile AI uncertainty and avoid contradictory weight/calorie notes (BUG-018/BUG-021).
9. Preserve date selection and handle midnight rollover (BUG-023/BUG-029).
10. Add item-level photo editing and session-race guards (BUG-030/BUG-031).

## Final Data State

Read-only verification after cleanup: profile age 21, height 170 cm, weight 62 kg, metric, male BMR, 2,100 kcal target; today 3 food entries/1,090 kcal (55P/121C/12F/15 fibre), 1 exercise entry/65 active kcal; 1 pre-existing calendar event, 0 exceptions, 14 chat sessions, 16 messages. No QA test rows or QA sessions remain.
