# Navigation Map

Status vocabulary: **Prior-run reported** = described in `Issue.md`/campaign handoff; **Evidence captured** = matching screenshot exists; **Runtime verified** = observed in this campaign; **Source-only** = route/code exists but not yet exercised; **Unverified** = no reliable observation yet.

## Route Structure (Pass 0 Source Audit)

```text
Expo Router stack
├── /(tabs) (initial route)
│   ├── / (index)       Today
│   ├── /log            Log (Food / Exercise switch)
│   ├── /energy         Energy
│   ├── /calendar       Calendar
│   └── /chat           Chat
├── /profile            Profile, pushed from Today and Energy
└── +not-found          Unknown route
```

The five bottom tabs are specified in `design.md` as Today, Log, Energy, Calendar, Chat. The HyperFrames root project is an illustrative preview, not the mobile app.

## Observed Entry Points and Paths

| From | Control / gesture | Destination | Evidence status | Notes |
|---|---|---|---|---|
| App launch | Initial route / Expo Go project reopen | Today | Runtime verified on initial state and after app restart | `testing/evidence/screenshots/pass1-current-state.png`; `pass1-after-reopen-result.png` |
| Bottom tab | Today | Today | Runtime verified | `testing/evidence/screenshots/pass1-current-state.png`; `pass1-today-bottom.png` |
| Bottom tab | Log | Journal Food/Exercise selector | Runtime verified | `testing/evidence/screenshots/pass1-log-photo.png`; `pass1-exercise-tab.png` |
| Bottom tab | Energy | Energy summary/chart | Evidence captured | `testing/pass1-33-energy.png` |
| Bottom tab | Calendar | Calendar day view | Evidence captured | `testing/pass1-05-calendar.png` |
| Bottom tab | Chat | Chat sessions/conversation | Evidence captured | `testing/pass1-12-chat.png` |
| Today | Profile control | Profile stack screen | Prior-run reported; evidence captured | `testing/pass1-27-profile.png` |
| Energy | Edit profile/link | Profile | Prior-run reported; evidence captured | `testing/pass1-37-energy-back.png`; exact originating control needs confirmation |
| Today | Scan meal | Journal with last-selected mode | Runtime verified | From Exercise mode, opened Exercise with no photo picker; BUG-012 |
| Today | Log exercise | Journal with last-selected mode | Runtime verified | From Food mode, opened Food with no exercise form; BUG-012 |
| Journal | Add food manually | Food entry dialog | Evidence captured | `testing/pass1-03-food-modal.png` |
| Journal | Photo estimate | System image picker → crop editor → editable estimate review | Runtime verified through review and dismiss-without-save | `testing/evidence/screenshots/pass1-photo-picker-live.png`; `pass1-estimate-review-bottom.png`; P1-009/P1-025 |
| Journal | Exercise switch/action | Exercise form | Runtime verified | `testing/evidence/screenshots/pass1-exercise-tab.png`; `pass1-exercise-empty-form.png` |
| Calendar | Event press/action | Edit event dialog | Evidence captured | `testing/pass1-43-calendar-edit.png`; recurrence scope/back paths pending |
| Chat | + New | New empty session selected; empty state displayed | Runtime verified | `testing/evidence/screenshots/pass1-chat-new-session.png`; P1-007 |
| Chat | Session rail swipe/select | Switch session | Prior-run reported; evidence captured | `testing/pass1-41-chat-sessions-swipe.png` |
| Chat | Session long press/action | Rename session | Prior-run reported; evidence captured | `testing/pass1-15-chat-rename.png` |
| Chat | Session deletion | No delete control; long-press opens Rename dialog only | Runtime verified | `testing/evidence/screenshots/pass1-chat-session-longpress.png`; P1-008; deletion is not an MVP feature |
| Android system | Back button/gesture | Photo-review modal closes; Chat with focused composer returned to Today after hiding IME | Partially verified | `testing/evidence/screenshots/pass1-photo-dismissed.png`; `pass1-chat-back-isolated.png`; P1-013; BUG-015 |
| External route | Unknown path | `+not-found` fallback | Runtime verified; home-link activation unresolved | `testing/evidence/screenshots/pass1-unknown-route.png`; P1-022/P1-023; BUG-016 |
| External URI | Deep link | `/calendar` known route; unknown route fallback | Runtime verified via Expo Go `exp://.../--/` links | `testing/evidence/screenshots/pass1-known-deep-link.png`; P1-023 |

## Verification Notes

- This map does not claim current runtime verification based solely on route files or screenshots of static states.
- Emulator `emulator-5554` was detected, with Expo Go's `ExperienceActivity` resumed. ADB was found at `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`; initial PATH lookup failed but the SDK path works.
- Test IDs: `P1-001` through `P1-027` in `testing/test_inventory.md`.
