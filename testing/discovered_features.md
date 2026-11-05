# Discovered Features and Behavior

This inventory distinguishes prior observations from current verification. Items are not considered bugs solely because they are undocumented or absent; compare against `MVP.md` and `design.md` scope.

## Confirmed by Prior Pass 1 Notes / Evidence

| Feature or behavior | Evidence/status | Scope interpretation |
|---|---|---|
| Five persistent tabs: Today, Log, Energy, Calendar, Chat | Prior screenshots exist for each; `P1-001` needs final route reconciliation | Required navigation |
| Log has Food and Exercise modes, manual entry, photo estimate picker | Prior screenshots `pass1-02`, `03`, `21`, `26` | Manual logging required; picker path present |
| Food and exercise records expose edit/delete interactions | Prior screenshots `pass1-18` to `24` | Implemented; deletion gesture clarity requires functional testing |
| Calendar supports day/week/month and event edit flow | Prior screenshots `pass1-05` to `11`, `42`, `43` | Required; occurrence edge cases remain for Pass 2 |
| Chat has multiple sessions, rename/switching, and local metric response | Prior screenshots `pass1-14` to `16`, `40` to `41` | Sessions are implemented; session delete is not committed |
| Profile offers unit switching, export/share, and local delete confirmation | Prior screenshots `pass1-27` to `32` | Required; conversion/export contents need deeper validation |
| Today Scan meal and Log exercise shortcuts both push to Log and preserve the last selected Food/Exercise mode | Runtime verified: Scan meal from Exercise stayed in Exercise; Log exercise from Food stayed in Food | Confirmed state-dependent shortcut defect, BUG-012 |
| Journal date arrows reset to today | Existing `Issue.md` and `pass1-25` | Accepted today-only limitation, but controls can mislead; BUG-004 |
| Energy seven-day chart bars overflow the card | Existing `Issue.md`, image evidence, prior `pass1-33` to `36` | Confirmed visual defect; BUG-001 |
| Chat intercepts broad prompts with saved height/weight response | Existing `Issue.md` and screenshots | Confirmed AI quality defect; BUG-002 |

## Pass 1 Runtime Findings

| Feature or behavior | Evidence/status | Scope interpretation |
|---|---|---|
| Chat `+ New` creates a persisted independent session; long-press exposes rename only | Runtime verified; QA session survived force-stop/reopen and was then removed by exact ID | Session creation/history implemented; no delete control and no delete MVP commitment |
| AI chat prompt with no metric-keyword interception reaches model and returns a normal answer | Runtime verified; response took about 13 sec; no action proposal and no food/exercise/calendar write | AI-backed chat path available; previous broad height/weight interception remains separate BUG-002 |
| Meal photo estimate returns a multi-item editable review and does not write until confirmation | Runtime verified with a public Pexels chicken/rice image; dismissed via Android Back with no record change | Core confirmation gate works; model-specific note is not rendered and an oil amount was inferred (BUG-018) |
| Unmatched Expo deep link shows a safe not-found screen, but its home text did not respond to inspected ADB taps | Runtime verified; home-link activation unresolved | Potential fallback navigation issue; BUG-016 |
| Local server environment enables training-gated providers | `OPENCODE_ALLOW_TRAINING_MODELS=true`; UI discloses possible training; exact selected model for the request is unknown | Privacy/configuration observation for Pass 6, BUG-017 |

## Source-Audit Scope Gaps (Not Automatically Bugs)

| Feature/limitation | Finding | Classification |
|---|---|---|
| Food catalog/nutrient search | Not implemented despite MVP/design language; manual entry and recent reuse exist | Scope gap, BUG-006 |
| Camera capture and image context input | Library selection exists; Pass 0 found no camera/context controls | Scope gap, BUG-007 |
| Nutrition-data lookup for photo items | No catalog data integration identified | Scope gap (recorded with BUG-006) |
| Exercise history/trends | Date-scoped logs exist; no dedicated trend screen | Partial commitment; confirm product expectation before issue escalation |
| Chat historical lookup | Bounded recent context, not arbitrary full-history query | Partial implementation; test accuracy and document limits |
| Chat edit/delete actions | Only creation proposals supported | Scope gap relative to MVP; not part of explicitly excluded request scope |
| Chat session deletion/search/export | No delete/search/conversation export found; no delete UI in prior run | Known limitation; not a user-requested MVP commitment in this campaign |
| Calendar reminders | No reminder workflow identified, although MVP/design list reminders | Scope gap; external calendar sync remains excluded |
| Timezone-stable chat history | Device timezone sent; per-message timezone not stored | Data integrity/commitment risk; BUG-009 |
| AI proposal confirmation atomicity | Insert and status update are separate writes | Data integrity risk; BUG-010 |
| Meal estimation async/idempotency | Synchronous flow, no request idempotency mechanism found | Integration/design gap; BUG-008 |
| Energy chart BMR rules | Weekly series and selected date use different BMR treatment | Calculation risk; BUG-011 |
| Goal/activity-based calorie-target guidance | No goal/activity context or guidance path found | Scope gap; BUG-005 |
| No cloud sync, multi-user, wearables, external calendar sync, or medical diagnosis | Explicit product exclusions | Not bugs |

## New Discovery Log

Pass 1 added the runtime findings above. Continue with dated test IDs, runtime/source evidence, and scope classification as Passes 2–3 proceed.
