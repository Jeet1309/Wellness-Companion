# Wellness Companion - Final QA Report

Date: 2026-11-02  
Scope: local Android emulator, Expo Go SDK 58, local Express AI proxy. Pass 0 preserved unchanged.

## Executive Summary

The app is a coherent, usable local wellness logger. Core manual logging, local persistence, photo-estimate review before save, recurring-calendar exceptions, and basic AI chat work. The most material defects are the Energy chart calculation/overflow, chat metric-keyword hijacking, state-dependent Today shortcuts, impossible calendar times, draft loss on Android Back, and a non-activating not-found recovery link. Several source-level validation and cross-module risks remain unverified at runtime.
## my notes 
the discailer and the header in chat takes up too much sapce remove the disclamer  also remove other thingsd in the heder in other tabs that tell you want this is like pitch we dotn need those lines also add feature to remove the meal , action or char session as well 

while estimating meal the screen gets stuck it should estimate it in the bg and let the user use the app when its done give notification or a pop up also add notification for certain things like  if there is goal its not hit yet like caliores or protien if there is a event or class that notification if the   also add that if the even is certain category like a test or a presentation give reminder a day or two before for prepration make and assume such categories and add give notifaction reminder before the certain time this certain time  is diffrentr for each catorgory like borthday it can need to be a day before or atleast 4-5 hrs before the birth day ,etc 
## Coverage

| Pass | Coverage | Status |
|---|---|---|
| 0 | Application discovery/audit | Complete (pre-existing, preserved) |
| 1 | Exploration, navigation, AI chat/photo, forms, routes, persistence | Complete with deferred edge cases |
| 2 | Today, food/exercise basics, Energy calculations, Calendar recurrence, Chat confirmation, Profile units | Partial; numeric/photo-edit/export/delete confirm not fully executed |
| 3 | Exploratory state/sequence tests | Partial |
| 4 | Adversarial input/API/validation | Partial; high-value cases only |
| 5 | Batched UI/visual review | Partial |
| 6 | SQLite/service/privacy review | Partial; local-only, no destructive attacks |
| 7 | Reliability/performance | Partial; restart/latency only, offline/bulk not executed |
| 8 | Independent source review | Complete; findings evaluated |
| 9 | Regression assessment | Complete; no fixes authorized |

## Issue Counts

- Confirmed runtime defects: BUG-001, BUG-002, BUG-003, BUG-012, BUG-016, BUG-019, BUG-021, BUG-022, BUG-023, BUG-032, BUG-033
- Confirmed source-level/validation/UI defects: BUG-024, BUG-025, BUG-026, BUG-027, BUG-030, BUG-034
- Potential/data-integrity risks: BUG-020, BUG-028, BUG-029, BUG-031
- Accepted/WONT FIX: BUG-004 (today-only Journal), BUG-013 (normal scroll), BUG-014 (emulator Gboard)
- Privacy/configuration observation: BUG-017
- Confirmed prior/Pass 0 issues retained: BUG-005 through BUG-011 where applicable

## Highest-Priority Findings

1. **Energy math is internally inconsistent.** Selected-day today uses prorated BMR (1,240 kcal at 18:48); the same chart day uses full BMR (1,583), making the Out bar 126% of the plot and causing the visible overflow. This is both BUG-001 and BUG-011.
2. **Chat answers the wrong question.** Any message containing “height” or “weight” returns a saved metric and never reaches the model. A compound training/calorie question returned only the height line.
3. **Today shortcuts depend on prior Journal mode.** “Scan meal” from Exercise stayed in Exercise with no picker; “Log exercise” from Food stayed in Food with no form.
4. **Calendar accepts impossible times.** 98:99–99:99 saved and displayed.
5. **Android Back discards drafts.** With the IME open, one Back closed the form and lost typed exercise data.
6. **Not-found recovery link is dead.** Touch and keyboard/DPAD activation did not navigate; only a known deep link escaped.
7. **AI/local weight contradiction.** The assistant claimed no weight and wrote “calories omitted because profile weight is missing,” while the app stored 61 kcal from the saved 62 kg.
8. **Input parsing is unsafe for grouping separators.** `1,500` is treated as 1.5 (runtime confirmed).
9. **Long chat history cannot page backward.** The “Load older messages” control is non-clickable for a 120-message session.

## Scope Gaps (not automatically defects)

- No food catalog/live nutrient lookup.
- No camera capture or pre-estimate context input.
- No item-level photo-edit controls.
- No calendar reminders.
- No session delete/search/export.
- No sync, wearables, multi-user, or medical advice (explicit exclusions).
- AI actions support creation only, not edit/delete.

## Remaining Test Gaps

- Full Unicode/long-text boundary matrix and negative/zero combinations across all forms.
- Reconnect/provider-timeout/fallback and slow-network timing; offline photo error.
- Very large food/calendar datasets, large export payload inspection, memory/CPU/ANR measurement.
- Real midnight/timezone/DST transitions.
- Malformed/empty model responses and in-flight session-switch race.
- Full accessibility/contrast sweep; touch-target findings are source-confirmed but not exhaustively measured.
- Export JSON was launched but not copied/inspected in full.

## Evidence

All new evidence is under `testing/evidence/screenshots`, `testing/evidence/other`, and `testing/evidence/logs`. The four-screen visual batch is `testing/evidence/screenshots/pass5-ui-collage.png`. Existing screenshots and `testing/pass 0.md` were not overwritten.

## Final Data Preservation

After cleanup, the local DB returned to baseline: today 3 food entries/1,090 kcal (55P/121C/12F/15 fibre), 1 exercise entry/65 active kcal, 1 pre-existing event/0 exceptions, 14 chat sessions/16 messages; profile 21/170/62 metric male, 2,100 kcal target. QA-only sessions/rows were removed by exact ID. A controlled delete-all test was backed up and restored; file ownership was corrected after restore and the app recovered.

## Recommendation

Treat this as a promising local MVP with real correctness defects, not a release-ready build. Fix the Energy calculation/visualization, chat intent routing, shortcut intent, form Back behavior, calendar validation, and not-found recovery first. Then close the numeric parsing and AI-action validation gaps before relying on the app for long-term records.
