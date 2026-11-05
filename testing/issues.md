# Wellness Companion Issue Register

Central issue register. Findings from `Issue.md` and Pass 0 are retained below, mapped to stable IDs; Pass 0 remains unchanged. Newly discovered concerns are added here before further investigation. Dates use the emulator/test environment's local date.

## Status Summary

- Confirmed runtime defects: 11 (BUG-001, 002, 003, 012, 016, 019, 021, 022, 023, 032, 033)
- Confirmed source-level validation/calculation/UI defects: 6 (BUG-024–027, 030, 034)
- Potential/data-integrity risks: 4 (BUG-020, 028, 029, 031)
- Investigating: 1 (BUG-018)
- Accepted / won't fix: 3 (BUG-004, 013, 014)
- Privacy/configuration observation: 1 (BUG-017)
- Inherited scope gaps / partial commitments: 7 (BUG-005–011)
- Total tracked issues: 34

## Issues

### BUG-001 — Energy 7-day bars overflow their card

- **Category:** UI/VISUAL DEFECT
- **Severity:** HIGH (as recorded in `Issue.md`; visual impact is high within the Energy view, not data loss)
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02 (pre-campaign; retained from `Issue.md`)
- **Testing pass:** Pass 0; Pass 2 runtime confirmation
- **Affected module:** Energy
- **Affected screen:** Energy, “Last 7 days” chart
- **Description:** Bar tracks and values extend above the rounded chart-card top edge. The saved screenshot shows the chart itself visibly overflowing; the current report attributes this to children sized to 100% of a 190 px card whose content area is shorter.
- **Preconditions:** Open Energy with the seven-day chart visible.
- **Exact reproduction steps:** 1. Open the Energy tab. 2. Scroll to “Last 7 days.” 3. Inspect the tops of the bar tracks against the card boundary.
- **Expected result:** Tracks and bars remain within the chart surface with headroom above the tallest value.
- **Actual result:** Reproduced live on 2026-11-02: the pale tracks and coral/ink bars extend above the chart card's rounded top; the today Out bar is especially oversized because its height exceeds the computed chart maximum.
- **Reproducibility:** Repeatable in the current build.
- **Evidence paths:** `testing/bars are flowing out of the pannel.png`; `testing/pass1-33-energy.png` through `testing/pass1-36-energy-next.png`; `testing/evidence/screenshots/pass2-energy-top.png`
- **Relevant logs:** None recorded.
- **Relevant source files/functions:** `mobile/app/(tabs)/energy.tsx`, chart styles `chartCard`, `chartColumn`, `barPair` (line references recorded in `Issue.md`, source not rechecked in this campaign yet).
- **Root cause:** Existing `Issue.md` attributes overflow to a 190 px fixed card with children using 100% height against the outer card, exceeding its padded plot region; verify source during Pass 5.
- **Suggested fix:** Size the plot within its own bounded region and clip tracks/bars to that plot; retain legend space.
- **Confidence level:** High for visible defect; medium for exact source cause until independently rechecked.

### BUG-002 — Chat intercepts unrelated questions mentioning height or weight

- **Category:** AI QUALITY ISSUE
- **Severity:** HIGH
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02 (pre-campaign; retained from `Issue.md`)
- **Testing pass:** Pass 0; Pass 1 AI recheck pending
- **Affected module:** Chat
- **Affected screen:** Chat conversation
- **Description:** A local saved-metric response intercepts any message containing the word “height” or “weight,” even if the user asks a broader question. The model is not called for those messages.
- **Preconditions:** Profile contains saved height/weight; open a chat.
- **Exact reproduction steps:** 1. Send “What exercise should I do for my given weight and height and what should be calorie target?” 2. Observe the reply and whether an AI-backed response is produced. A previously recorded second repro asks for an activity/recomposition calorie target while mentioning height.
- **Expected result:** Only a direct saved-metric lookup is answered locally; a multi-part training/calorie question reaches the assistant and addresses the entire request.
- **Actual result:** The app replies with a single saved-weight/height line and drops the other requested content.
- **Reproducibility:** Reproduced live again in Pass 2 with the prompt “What exercise should I do for my given weight and height and what should be calorie target”; it returned only the saved-height line.
- **Evidence paths:** `testing/Screenshot 2026-11-02 150924.png`; `testing/Screenshot 2026-11-02 150931.png`; `testing/pass1-14-chat-reply.png`; `testing/evidence/screenshots/pass2-chat-height-intercept.png`
- **Relevant logs:** None recorded; AI request should not be assumed to have reached the server.
- **Relevant source files/functions:** `mobile/app/(tabs)/chat.tsx`, `localMetricReply` and send handler (line references in `Issue.md`; verify during campaign).
- **Root cause:** Keyword matching runs before the network call and treats incidental mentions as metric lookups.
- **Suggested fix:** Match only a narrow direct-metric intent, allowing compound/general questions to proceed to the model.
- **Confidence level:** High.

### BUG-003 — Journal header has excess vertical spacing

- **Category:** UI/VISUAL DEFECT
- **Severity:** LOW
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02 (pre-campaign; retained from `Issue.md`)
- **Testing pass:** Pass 0; Pass 1 visual recheck pending
- **Affected module:** Food journal
- **Affected screen:** Journal header and date controls
- **Description:** The body/date row sits noticeably lower than the other tabs due to a dead vertical gap below the title/subtitle.
- **Preconditions:** Open Log/Journal in the Food view.
- **Exact reproduction steps:** 1. Open Log. 2. Compare the title/subtitle-to-date-row spacing with neighboring tab screens.
- **Expected result:** Header and body spacing is deliberate and consistent with the approved design hierarchy.
- **Actual result:** A reported 38 px dead gap separates the header from the date controls.
- **Reproducibility:** Reported repeatable; fresh measurement/recheck pending.
- **Evidence paths:** `testing/pass1-01-today.png`; `testing/pass1-02-log.png`; `testing/pass1-17-food-scroll.png`
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx`; shared `ScreenHeader` / `Page` spacing in `mobile/src/ui.tsx` (per `Issue.md`).
- **Root cause:** Header bottom margin plus body top spacing reportedly sum to the extra gap.
- **Suggested fix:** Reduce the journal-specific gap while preserving spacing tokens and other screens.
- **Confidence level:** Medium-high; fresh visual comparison pending.

### BUG-004 — Journal date arrows reset to today

- **Category:** UX/USABILITY ISSUE
- **Severity:** INFORMATIONAL
- **Status:** WONT FIX (accepted today-only behavior; misleading navigation remains an observation)
- **Date discovered:** 2026-11-02 (pre-campaign; retained from `Issue.md`)
- **Testing pass:** Pass 0; previously exercised in Pass 1
- **Affected module:** Food journal
- **Affected screen:** Journal date row
- **Description:** Previous/next arrows appear to navigate dates, but the data loader resets the selected date to today. The owner has accepted Journal as today-only for now; the visible arrows/date label remain a UX mismatch, not a commitment to historical logging.
- **Preconditions:** Open Journal on a date other than today or tap either date arrow.
- **Exact reproduction steps:** 1. Open Log. 2. Tap previous or next. 3. Observe the displayed/loaded date.
- **Expected result:** Under current accepted scope, Journal remains today-only and controls should not imply functional date navigation; if behavior remains as-is, “Today” is clearer than navigable arrows.
- **Actual result:** Arrow interaction returns/resets to today instead of selecting the adjacent day.
- **Reproducibility:** Previously reported repeatable.
- **Evidence paths:** `testing/pass1-25-log-date-arrow.png`; `testing/i cant move to another date is this intenstional.png`
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx`, `refresh` callback and focus loader (line references in `Issue.md`).
- **Root cause:** Loader identity depends on `dateKey` and focus handling resets it to today.
- **Suggested fix:** No change required under accepted scope; if the screen remains today-only, remove misleading arrows or label the date as “Today.”
- **Confidence level:** High for observed behavior and accepted scope; low that a code fix is currently desired.

### BUG-005 — Calorie-target and training guidance is absent

- **Category:** SCOPE GAP
- **Severity:** MEDIUM
- **Status:** CONFIRMED (implementation gap; user-facing failure is confounded by BUG-002)
- **Date discovered:** 2026-11-02 (pre-campaign; retained from `Issue.md` / Pass 0)
- **Testing pass:** Pass 0; Pass 1 AI-backed reproduction pending
- **Affected module:** Chat / profile-derived guidance
- **Affected screen:** Chat conversation
- **Description:** The requested calorie-target/training guidance commitment is not supported by the available chat context/instructions; profile goal/activity context is absent. A direct runtime attempt may be intercepted by BUG-002, so the actual model pathway still needs a separate test.
- **Preconditions:** Ask the assistant for an appropriate calorie target or training guidance using current profile context.
- **Exact reproduction steps:** 1. Ask a target/training question without relying solely on a local saved-metric lookup. 2. Record the resulting answer and whether it is grounded in stored context.
- **Expected result:** If this MVP commitment remains in scope, a cautious, clearly estimated response grounded only in appropriate saved context; no claim of medical advice.
- **Actual result:** Pass 0 found no goal/activity fields in request context and no corresponding target guidance instructions. Runtime behavior is not yet independently isolated.
- **Reproducibility:** Source/documentation gap is repeatable; runtime model behavior pending.
- **Evidence paths:** `Issue.md` lines 45-53; Pass 0 `testing/pass 0.md` section 6; prior chat captures above.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/chat.tsx`; `server/src/index.ts`; `server/src/knowledge.ts`; `server/knowledge/instructions-chat.md` (verify actual files during Pass 1/8).
- **Root cause:** Goal and activity level are not represented in the request context and knowledge instructions do not define the guidance flow (Pass 0 finding).
- **Suggested fix:** First clarify exact MVP expectation and safe calculation contract; then add explicit optional inputs/context and bounded non-medical guidance if authorized.
- **Confidence level:** High for missing implementation path; medium for exact runtime impact.

### BUG-006 — Food catalog and nutrient lookup are not implemented

- **Category:** SCOPE GAP
- **Severity:** INFORMATIONAL
- **Status:** CONFIRMED (MVP/design commitment gap; do not treat as a defect in manual entry)
- **Date discovered:** 2026-11-02 (Pass 0)
- **Testing pass:** Pass 0; Pass 1 feature-list confirmation complete
- **Affected module:** Food journal / meal estimation
- **Affected screen:** Add food and photo estimate review
- **Description:** MVP/design describe food catalog lookup and a nutrition-data preference for estimates, but no catalog search or live nutrient lookup path was found. Manual food entry remains available and is not itself defective.
- **Preconditions:** Open manual food entry or photo-estimate review.
- **Exact reproduction steps:** 1. Inspect available food entry controls. 2. Search for catalog lookup or nutrient-data retrieval.
- **Expected result:** Per MVP, use a catalog when available and prefer nutrition data lookup when estimating item nutrients; actual product commitment should be clarified if still intended.
- **Actual result:** Manual nutrient entry/recent-food reuse and vision-provided estimates only; no catalog lookup integration found in Pass 0.
- **Reproducibility:** Source/documentation finding; runtime feature visibility was explored in prior Pass 1 screenshots.
- **Evidence paths:** `testing/pass1-03-food-modal.png`; `testing/pass1-26-photo-picker.png`; `testing/pass 0.md` sections 2 and 9.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx`; `mobile/src/api.ts`; `server/src/index.ts` (source recheck pending).
- **Root cause:** No catalog provider, endpoint, or search UI was identified in Pass 0.
- **Suggested fix:** Product owner to confirm commitment; if retained, define provider, offline behavior, source attribution, and privacy implications.
- **Confidence level:** High.

### BUG-007 — Photo flow lacks camera capture and portion/ingredient context

- **Category:** SCOPE GAP
- **Severity:** INFORMATIONAL
- **Status:** CONFIRMED (partial implementation)
- **Date discovered:** 2026-11-02 (Pass 0)
- **Testing pass:** Pass 0; Pass 1 photo-flow exploration pending
- **Affected module:** Food journal / AI meal estimation
- **Affected screen:** Photo picker and estimate request
- **Description:** Image-library selection is implemented; Pass 0 found no in-app camera capture or user-entered ingredient/portion context field, despite the MVP describing both. This is a scope gap, not an invalid-image defect.
- **Preconditions:** Start a photo estimate from Journal.
- **Exact reproduction steps:** 1. Open the photo-estimate flow. 2. Inspect capture options and pre-analysis context inputs. 3. Select an image and inspect the request flow.
- **Expected result:** MVP describes taking or uploading a photo and optionally adding context; confirm whether both remain required.
- **Actual result:** Prior exploration reached an image picker; context field was not observed (runtime request path pending).
- **Reproducibility:** Implementation gap reported by Pass 0; runtime recheck pending.
- **Evidence paths:** `testing/pass1-26-photo-picker.png`; `testing/pass 0.md` sections 2 and 9.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx`; `mobile/src/api.ts`.
- **Root cause:** Only library picker/UI request path was identified in Pass 0.
- **Suggested fix:** Clarify MVP; if retained, add explicit capture/context UX and pass bounded context to estimation.
- **Confidence level:** High for implementation gap; medium for current UI details.

### BUG-008 — Meal-photo estimation is synchronous and has no idempotency key

- **Category:** AI INTEGRATION ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED (implementation/design gap; duplicate-save risk requires runtime reproduction)
- **Date discovered:** 2026-11-02 (Pass 0)
- **Testing pass:** Pass 0; Pass 1 AI request testing pending
- **Affected module:** AI meal-photo estimation
- **Affected screen:** Photo estimate / editable confirmation flow
- **Description:** Pass 0 found a synchronous analysis request and no job/idempotency mechanism, despite the recommended MVP shape calling for asynchronous, idempotent analysis. This does not prove duplicate local records occur; local confirmation and retry paths require testing.
- **Preconditions:** Submit an image for estimation; optionally interrupt, retry, or double-submit if the app exposes safe controls.
- **Exact reproduction steps:** 1. Submit a valid image. 2. Observe loading and cancellation/retry behavior. 3. Interrupt/retry without confirming and inspect whether any record is written. 4. Confirm once and inspect local record count.
- **Expected result:** No record is created by analysis alone; retries should not create duplicate entries; long work should have clear pending/error recovery.
- **Actual result:** Pass 0 found synchronous request with no idempotency key; runtime behavior not yet verified.
- **Reproducibility:** Architectural finding; user-visible impact pending.
- **Evidence paths:** `testing/pass1-26-photo-picker.png`; `testing/pass 0.md` sections 2, 5, and 9.
- **Relevant logs:** None recorded.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx`; `mobile/src/api.ts`; `server/src/index.ts`.
- **Root cause:** No asynchronous job or idempotency protocol was found in Pass 0.
- **Suggested fix:** Define request identity/retry semantics and a cancellable or otherwise bounded UI state; retain explicit local confirmation gate.
- **Confidence level:** High for implementation shape; low-medium for practical duplicate risk.

### BUG-009 — Chat history is not timezone-stable across device timezone changes

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED (MVP persistence gap; incorrect historical record association requires reproduction)
- **Date discovered:** 2026-11-02 (Pass 0)
- **Testing pass:** Pass 0; Pass 2/4 runtime testing pending
- **Affected module:** Chat / local date interpretation
- **Affected screen:** Chat session and proposed action confirmation
- **Description:** MVP requires each message's sent timestamp and profile timezone for historical relative-date interpretation. Pass 0 found that messages retain `created_at` and local date but not the timezone used at send time; chat sends current device timezone, while stored profile timezone is not the source of truth. This is a commitment gap; a wrong saved date needs a controlled runtime repro.
- **Preconditions:** A chat spans midnight or the device timezone changes between messages; a relative-date record is proposed.
- **Exact reproduction steps:** 1. Send a relative-date request. 2. Change device timezone or cross local midnight. 3. Reopen history and inspect proposal/date interpretation and persisted local date.
- **Expected result:** Historical context retains the original local date/timezone; new relative dates use the message send time and configured timezone.
- **Actual result:** Pass 0 found no per-message timezone persistence and device timezone is sent for requests; runtime date drift not yet reproduced.
- **Reproducibility:** Source gap repeatable; behavioral corruption pending.
- **Evidence paths:** `testing/pass 0.md` sections 2, 5, and 8; `MVP.md` lines 77-83.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/src/database.ts`; `mobile/src/repository.ts`; `mobile/app/(tabs)/chat.tsx`; `server/src/index.ts`.
- **Root cause:** Message schema omits timezone/sent-at context required by the requirement.
- **Suggested fix:** Persist the message's resolved timezone/offset (or equivalent immutable temporal context) and define profile-vs-device timezone precedence.
- **Confidence level:** High for schema gap; medium for resulting user-visible wrong-date behavior.

### BUG-010 — AI proposal insert and confirmation-status update are separate writes

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED (architectural duplicate-confirm risk; reproduction pending)
- **Date discovered:** 2026-11-02 (Pass 0)
- **Testing pass:** Pass 0; Pass 2/4 runtime testing pending
- **Affected module:** Chat / AI proposed actions
- **Affected screen:** Proposed record confirmation
- **Description:** Confirming an AI proposal inserts a local record and then separately updates message action status. An interruption between writes could leave the proposal looking unconfirmed after the record exists, creating a duplicate-confirm opportunity.
- **Preconditions:** An assistant message contains a valid proposed action.
- **Exact reproduction steps:** 1. Confirm a proposal. 2. Interrupt or force-stop between the record insertion and action-status update (only using disposable test data). 3. Reopen and inspect proposal status/records. 4. Attempt confirmation only if UI still allows it; count inserted records.
- **Expected result:** Confirmation and status transition behave atomically or idempotently; retrying confirmation produces exactly one record.
- **Actual result:** Pass 0 found two separate writes; no interrupted-write reproduction yet.
- **Reproducibility:** Architectural risk; runtime reproduction pending.
- **Evidence paths:** `testing/pass 0.md` sections 5 and 6.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/src/repository.ts`; `mobile/app/(tabs)/chat.tsx`; `mobile/src/database.ts`.
- **Root cause:** Local record insertion and message action-status update are not one transaction/idempotent operation.
- **Suggested fix:** Perform confirmation and state transition in a single SQLite transaction with a unique/idempotent action identity.
- **Confidence level:** High for risk path; medium for likelihood and current UI retry behavior.

### BUG-011 — Energy weekly chart BMR treatment differs from selected-day calculation

- **Category:** CALCULATION ERROR
- **Severity:** HIGH
- **Status:** CONFIRMED (runtime and independent calculation)
- **Date discovered:** 2026-11-02 (Pass 0)
- **Testing pass:** Pass 0; Pass 2 runtime/independent calculation
- **Affected module:** Energy
- **Affected screen:** Selected-day summary and “Last 7 days” chart
- **Description:** Pass 0 found the chart uses a full BMR for each chart day, while selected date uses date-aware prorating for today and zero for future days. Chart values may therefore disagree with the corresponding day's own energy summary.
- **Preconditions:** Configure profile BMR, compare a historical/today/future day in weekly chart with the same selected-day summary.
- **Exact reproduction steps:** 1. Record known BMR inputs and selected date. 2. Note selected-day resting/output value. 3. Compare the matching day in the weekly chart (including tooltip/value source if exposed). 4. Independently calculate expected date treatment.
- **Expected result:** A day has one consistently defined resting-energy value across the selected-day summary and week chart, respecting the product's explicit rules.
- **Actual result:** With profile age 21, height 170 cm, weight 62 kg, male coefficient, Mifflin-St Jeor BMR = 10(62) + 6.25(170) - 5(21) + 5 = 1,582.5 kcal/day. At 18:48 local (1,128 minutes elapsed), selected-day resting energy displayed 1,240 kcal (1,582.5 × 1128/1440 = 1,239.8), activity 65, out 1,305, net -215. The same day's chart uses full BMR: 1,582.5 + 65 = 1,647.5 kcal, exceeding the chart's 1,305 maximum and producing a bar over 100% of the plot. Future date 2026-11-03 displayed resting/out 0, while the chart draws only recorded days.
- **Reproducibility:** Runtime reproduced; arithmetic independently verified.
- **Evidence paths:** `testing/evidence/screenshots/pass2-energy-top.png`; `testing/evidence/screenshots/pass2-energy-future.png`; `testing/pass1-33-energy.png` to `testing/pass1-36-energy-next.png`; `testing/pass 0.md` sections 2, 8, and 9.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/energy.tsx`; `mobile/src/metrics.ts`.
- **Root cause:** Selected-day and chart series compute resting energy using inconsistent date rules (Pass 0 finding).
- **Suggested fix:** Share a single date-aware calculation for both views and display/verify values from the same daily data source; derive both bar height and selected-day total from the same `restingEnergyForDate` result.
- **Confidence level:** High.

### BUG-012 — Today shortcuts ignore their action intent and inherit the Journal's last mode

- **Category:** UX/USABILITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02 (navigation observation carried forward into Pass 1)
- **Testing pass:** Pass 1
- **Affected module:** Today dashboard / Journal navigation
- **Affected screen:** Today shortcut actions and Journal
- **Description:** The Today shortcuts all navigate to the same Journal route and do not pass the action intent. The Journal screen retains its last selected Food/Exercise mode. As a result, “Scan meal” can open the Exercise section instead of photo estimation. The reverse “Log exercise” to Food case is being verified separately.
- **Preconditions:** Open Today.
- **Exact reproduction steps:** 1. Open Log and select Exercise. 2. Open Today. 3. Tap “Scan meal.” 4. Observe that Log opens with Exercise still selected and no image picker. To verify the reverse path, select Food, return to Today, and tap “Log exercise.”
- **Expected result:** “Scan meal” opens the photo-estimate workflow; “Log exercise” opens the Exercise logging flow, regardless of the last Journal mode.
- **Actual result:** With Exercise selected before navigating to Today, tapping “Scan meal” returned to Journal with Exercise selected and no picker. With Food selected before navigating to Today, tapping “Log exercise” returned to Journal with Food selected and no exercise form.
- **Reproducibility:** Both shortcut mismatches reproduced once; result depends on the previously selected Journal mode.
- **Evidence paths:** `testing/pass1-38-today-scan-action.png`; `testing/pass1-39-today-exercise-action.png`; `testing/evidence/screenshots/pass1-scan-shortcut-target2.png`; `testing/evidence/screenshots/pass1-exercise-shortcut-target.png`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/index.tsx:113-116` routes all three shortcuts to `/(tabs)/log`; `mobile/app/(tabs)/log.tsx:42` initializes section to Food and keeps mode in local screen state.
- **Root cause:** Shortcuts carry no mode/action param; the mounted Log tab retains its last `section` value across navigation.
- **Suggested fix:** Give shortcut destinations explicit intent: navigate to Exercise mode for “Log exercise” and invoke photo selection (or show estimate picker state) for “Scan meal,” independent of prior Journal state.
- **Confidence level:** High.

### BUG-013 — Today lower content was clipped at the initial viewport, but is reachable by scrolling

- **Category:** UI/VISUAL DEFECT
- **Severity:** INFORMATIONAL
- **Status:** WONT FIX (not a defect after scroll verification)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 1 (initial live-state inspection); Pass 5 recheck planned
- **Affected module:** Today dashboard / shared page layout
- **Affected screen:** Today, lower “Calories out” summary
- **Description:** In the first live emulator screenshot, the bottom portion of the “65 active kcal estimated” line is below the viewport at the current scroll position. Scrolling to the bottom exposes the complete Calories out row and local-date note above the persistent tab bar. This is ordinary scroll clipping, not inaccessible content.
- **Preconditions:** Today dashboard displayed at its initial scroll position on the Android emulator.
- **Exact reproduction steps:** 1. Open Today. 2. Capture the screen at the top of the dashboard. 3. Inspect the “Calories out” row immediately above the tab bar. 4. Scroll the dashboard to its lower end and verify the full row/date note can be read.
- **Expected result:** Scrolling reveals all dashboard content above the tab bar.
- **Actual result:** `pass1-today-bottom.png` shows the full active-calorie line and date note clear of the tab bar.
- **Reproducibility:** Verified once by Android swipe.
- **Evidence paths:** `testing/evidence/screenshots/pass1-current-state.png`; `testing/evidence/screenshots/pass1-today-bottom.png`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/index.tsx`; shared `Page` component in `mobile/src/ui.tsx`.
- **Root cause:** Content extends below the initial viewport in a scrollable `Page`; shared `Page` content has bottom padding and the tab bar is a separate navigator region.
- **Suggested fix:** None.
- **Confidence level:** High that this is not a defect on the tested Android emulator.

### BUG-014 — Android input-method strip overlays Chat content after focusing the composer

- **Category:** UI/VISUAL DEFECT
- **Severity:** LOW
- **Status:** WONT FIX (emulator's floating Gboard mode, not attributed to app)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 1
- **Affected module:** Chat / Android input method
- **Affected screen:** Chat conversation while composing and after sending
- **Description:** After the composer was focused and text entered on the emulator, a vertical strip with microphone, delete, enter, emoji, and menu controls appeared on the left and overlaid conversation content. Android reports the active input method as `com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME`, with `mInputShown=true` while the strip was visible. The same strip is present in an older photo-picker screenshot, indicating persisted floating-keyboard state in this emulator. It disappeared when the IME was dismissed. No app defect is established.
- **Preconditions:** Android 16 emulator, Chat tab, composer focused.
- **Exact reproduction steps:** 1. Open a new Chat session. 2. Tap the message composer. 3. Enter text using the visible Android input path. 4. Send the message and inspect the conversation after the keyboard is dismissed.
- **Expected result:** Input remains usable; any keyboard/IME controls do not persist as an obstructing overlay over conversation content after send/dismissal.
- **Actual result:** The floating Gboard controls obscured conversation content while the input method was shown; one Back action hid the IME. The resulting route also returned to Today, tracked separately as BUG-015.
- **Reproducibility:** Reproduced during input. Platform origin is confirmed; a normal non-floating keyboard state was not tested.
- **Evidence paths:** `testing/evidence/screenshots/pass1-chat-keyboard.png`; `testing/evidence/screenshots/pass1-chat-draft.png`; `testing/evidence/screenshots/pass1-chat-ai-response.png`; `testing/evidence/screenshots/pass1-chat-ai-result.png`.
- **Relevant logs:** Android secure setting `enabled_accessibility_services` returned `null`; `accessibility_enabled` returned `0`. Input method source not yet identified.
- **Relevant source files/functions:** No app source cause established; `mobile/app/(tabs)/chat.tsx` composer; Android IME/emulator configuration.
- **Root cause:** Emulator Gboard is in floating-keyboard mode; the strip is part of the active IME.
- **Suggested fix:** None in app. Return emulator Gboard to full mode for future visual checks if needed.
- **Confidence level:** High that this is a platform IME overlay in the current emulator; no evidence of app responsibility.

### BUG-015 — Back from Chat with the composer focused returns to Today

- **Category:** UX/USABILITY ISSUE
- **Severity:** INFORMATIONAL
- **Status:** INVESTIGATING
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 1
- **Affected module:** Chat / Android back navigation
- **Affected screen:** Chat composer and tab navigation
- **Description:** In two emulator attempts, Android Back was issued after the Chat composer had focus and the floating IME was shown. The IME became hidden, but the app also returned to Today. This may be expected default bottom-tab back behavior or may indicate the IME dismissal and navigation back are both applied; it is not yet isolated on a normal keyboard state.
- **Preconditions:** Chat tab open; composer focused and input method visible.
- **Exact reproduction steps:** 1. Open Chat. 2. Focus the composer. 3. Confirm `mInputShown=true` in `adb shell dumpsys input_method`. 4. Press Android Back once. 5. Inspect both route and IME state.
- **Expected result:** First Back should ordinarily dismiss the keyboard while preserving the current Chat route; a later Back may return to the initial Today tab. Confirm expected app/platform behavior before treating this as a defect.
- **Actual result:** In the isolated attempt, one Back resulted in Today on screen and `mInputShown=false`. No unsent draft was present, so no user input was lost.
- **Reproducibility:** Observed twice with the floating IME; not tested with standard full keyboard or a non-empty unsent draft.
- **Evidence paths:** `testing/evidence/screenshots/pass1-chat-ai-result.png`; `testing/evidence/screenshots/pass1-chat-back-isolated.png`.
- **Relevant logs:** ADB input-method dump showed `mInputShown=true` before; `mInputShown=false` after. No app logs captured.
- **Relevant source files/functions:** `mobile/app/(tabs)/chat.tsx`; `mobile/app/(tabs)/_layout.tsx` (default tab back behavior not explicitly configured).
- **Root cause:** Unknown; possible interaction between default tab `backBehavior` and Android IME Back handling.
- **Suggested fix:** Reproduce with a standard keyboard and unsent draft. If one Back navigates away instead of only dismissing IME, explicitly choose/configure tab and keyboard back behavior.
- **Confidence level:** Medium that this specific emulator path returns to Today; low that it violates expected behavior.

### BUG-016 — Not-found “Go to home screen” link did not navigate on tested taps

- **Category:** UX/USABILITY ISSUE
- **Severity:** LOW
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 1
- **Affected module:** Expo Router fallback navigation
- **Affected screen:** `+not-found` unknown-route screen
- **Description:** An unknown Expo deep link correctly displays the not-found screen and a “Go to home screen” link, but the link does not navigate when tapped or keyboard-activated in the tested Android runtime. UIAutomator reports the text node as `focusable=true`, `clickable=false`. A known deep link to `/calendar` works, so the issue is isolated to the not-found recovery control.
- **Preconditions:** Open `exp://127.0.0.1:8081/--/not-a-route` in Expo Go.
- **Exact reproduction steps:** 1. Open the unmatched route. 2. Tap the visible “Go to home screen” text at approximately device coordinate (540, 1120), inside UIAutomator bounds `[192,1085][887,1154]`. 3. Wait and inspect current route.
- **Expected result:** Tapping the link navigates to the app's initial route (Today).
- **Actual result:** The not-found screen remained visible after repeated ADB taps at the inspected bounds and after focusing the link with Tab and sending Enter/DPAD Center. It was exited only by dispatching a known deep link.
- **Reproducibility:** Reproduced repeatedly by touch and focus/key activation.
- **Evidence paths:** `testing/evidence/screenshots/pass1-unknown-route.png`; `testing/evidence/screenshots/pass1-notfound-recovery-verified.png`; `testing/evidence/screenshots/pass1-notfound-keyboard-activate.png`; `testing/evidence/screenshots/pass1-notfound-center.png`; `testing/evidence/other/pass1-notfound-uiautomator.xml`.
- **Relevant logs:** None. Known Expo Go deep link to `/calendar` opened Calendar successfully.
- **Relevant source files/functions:** `mobile/app/+not-found.tsx:13-15` (`Link href="/"`); Expo Router's native Link rendering.
- **Root cause:** The native accessibility node is not clickable; likely the fallback `Link` is not producing a touchable native target as composed in `+not-found.tsx`.
- **Suggested fix:** Render the fallback as a native clickable target (`Link asChild` with an accessible `Pressable`, or equivalent) and verify touch and keyboard activation navigate to Today.
- **Confidence level:** High for the tested Android runtime behavior; medium for exact source cause.

### BUG-017 — Local AI configuration allows training-gated models

- **Category:** PRIVACY/SECURITY CONCERN
- **Severity:** INFORMATIONAL
- **Status:** CONFIRMED (configuration state; not classified as a defect because the UI discloses training eligibility)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 1 discovery; Pass 6 privacy review planned
- **Affected module:** AI proxy / provider model selection
- **Affected screen:** Chat and Journal photo-estimate disclosures
- **Description:** `server/.env` sets `OPENCODE_ALLOW_TRAINING_MODELS=true`. The server source uses that flag to retain training-gated providers in the candidate model chain. Chat and Journal screens disclose that Iceman/Muse may train on requests, but with this config the vision lane may try Muse Spark as its primary provider. This is a configuration/privacy observation, not proof that any specific request was used for training.
- **Preconditions:** Run the local server with the checked environment and make a Chat/photo request.
- **Exact reproduction steps:** 1. Inspect only the training-model setting in `server/.env`. 2. Compare with `trainingGatedModels` and provider candidate ordering in `server/src/index.ts`. 3. Inspect the mobile disclosures. 4. Use non-personal test input for AI QA while this setting is enabled.
- **Expected result:** Provider training policy matches product-owner expectations and is clearly disclosed before any personal context/image is sent.
- **Actual result:** Local configuration explicitly enables the models; in-app chat and photo notes disclose potential training, but no separate opt-in exists in the app.
- **Reproducibility:** Configuration and source condition are deterministic; provider use/training cannot be confirmed from the client.
- **Evidence paths:** `server/.env` (setting only; do not copy secrets into evidence); `server/src/index.ts`; `testing/pass1-40-chat-final.png`; `testing/pass1-01-today.png` / Journal/photo disclosure screenshot; Pexels test image `testing/evidence/other/pexels-chicken-rice-test.jpg` is non-personal.
- **Relevant logs:** Chat request completed; provider model was not logged/attributed in the UI. Server logs were not captured for the model name.
- **Relevant source files/functions:** `server/.env`; `server/src/index.ts`, `providerConfig` and `trainingGatedModels`; `mobile/app/(tabs)/chat.tsx`; `mobile/app/(tabs)/log.tsx`.
- **Root cause:** Environment opt-in is true; provider config includes those candidates, while UI only informs the user of possible training.
- **Suggested fix:** Confirm intended local/provider privacy policy; if training is not explicitly acceptable, set the flag false and ensure prompt/photo disclosure accurately reflects the active candidate chain.
- **Confidence level:** High for configuration and disclosure; low for whether any particular model received or trained on a request.

### BUG-018 — Photo review hides the model uncertainty note and presents inferred oil as a precise item

- **Category:** AI QUALITY ISSUE
- **Severity:** LOW
- **Status:** INVESTIGATING
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 1 photo-estimation exploration; Pass 2/5 follow-up planned
- **Affected module:** AI meal-photo estimation
- **Affected screen:** “Review estimate” dialog
- **Description:** A public chicken/rice photo produced five items totaling 635 kcal, including “Olive oil, 1 tsp, ~4.5 g / 40 kcal.” The image does not visibly establish oil use or amount. The review showed a generic warning about hidden ingredients and portions, but did not show the model-returned uncertainty note; source indicates that note is stored only in the draft's `note` field and passed to the food record on save. This can make an inferred ingredient appear more certain than the underlying image supports.
- **Preconditions:** Open the photo-estimate review for the documented chicken/rice test photo.
- **Exact reproduction steps:** 1. Select `testing/evidence/other/pexels-chicken-rice-test.jpg` in the photo picker. 2. Wait for the model response. 3. Inspect candidate items, portions, total macros, and visible caveat. 4. Compare with image-visible information and source handling of the response note.
- **Expected result:** User sees the uncertainty note and can distinguish visually observed foods from inferred ingredients/portions; exact hidden oil quantity is not represented as a visually confirmed fact.
- **Actual result:** Review displays the generic “Photo estimates can miss hidden ingredients and exact portions” warning. The model note is not visible in the review; olive oil is listed with a specific 1 tsp/~4.5 g amount. No confirmation was made.
- **Reproducibility:** One model response; image estimate variability means output may change on retry.
- **Evidence paths:** `testing/evidence/screenshots/pass1-photo-editor-check.png`; `testing/evidence/screenshots/pass1-estimate-review-bottom.png`; source image `testing/evidence/other/pexels-chicken-rice-test.jpg`.
- **Relevant logs:** Response surfaced through UI; raw note/provider trace not captured. Provider use/training is not attributed.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx`, `choosePhoto`, `EstimateDraft.note`, estimate review JSX, and `saveFood`.
- **Root cause:** The server note is kept in `estimate.note` for eventual `notes`, while the review renders a separate hard-coded generic warning rather than the response note. The estimated item list itself is model-generated.
- **Suggested fix:** Show the model's uncertainty note alongside the generic caveat and make inferred/unobservable additions easy to edit or remove before confirmation.
- **Confidence level:** High that raw note is not currently rendered; medium that the oil item is materially misleading (photo estimates may include unobservable cooking ingredients).

### BUG-019 — Android Back while typing closes the form modal and discards the draft

- **Category:** UX/USABILITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 2
- **Affected module:** Shared form modals / Android keyboard interaction
- **Affected screen:** Log exercise form (likely also food and calendar modals using pageSheet)
- **Description:** With the exercise name field focused and the Android IME visibly shown, one Back press closed the entire “Log exercise” page-sheet modal and returned to Journal. The entered exercise name was not saved. This happened during a test attempt; no record was written.
- **Preconditions:** Open “Log exercise,” focus a text field, and show the Android keyboard.
- **Exact reproduction steps:** 1. Open Log → Exercise → Log exercise. 2. Tap the Exercise name field (UIAutomator bounds `[63,764][1017,890]`) and type text. 3. Confirm the IME is visible. 4. Press Android Back once. 5. Observe whether only the keyboard closes or the form also disappears.
- **Expected result:** Back should first dismiss the keyboard, preserving the form and draft; a second Back may close the form with an explicit discard decision.
- **Actual result:** One Back removed the form and returned to Journal; typed draft was lost.
- **Reproducibility:** Reproduced twice in the exercise modal while typing. Food/calendar modal variants not yet checked.
- **Evidence paths:** `testing/evidence/screenshots/pass2-exercise-typed3.png` (IME shown with draft); `testing/evidence/screenshots/pass2-exercise-preview2.png` (form closed, no added row).
- **Relevant logs:** No crash. Read-only DB still showed one exercise row after the attempts.
- **Relevant source files/functions:** `mobile/app/(tabs)/log.tsx` exercise Modal `onRequestClose`; shared page-sheet modal patterns in `log.tsx`, `calendar.tsx`.
- **Root cause:** The modal treats Android Back as an unconditional close, and the IME/back event ordering does not preserve the draft.
- **Suggested fix:** Use `Keyboard.dismiss()`/keyboard-aware back handling so the first Back hides the IME; warn before discarding non-empty form state, or preserve drafts.
- **Confidence level:** High for the exercise modal on this emulator; medium for all other modals.

### BUG-020 — Chat-created exercise records can carry stale MET/calorie values

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** LOW
- **Status:** POTENTIAL BUG
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 2
- **Affected module:** Exercise / chat-confirmed records
- **Affected screen:** Journal Exercise and Energy
- **Description:** The existing chat-created "Run" entry (20 min, 3 km) stores MET 4.0 and 65 active kcal. The current `inferMet('Run')` rule returns 9.3, and the app preview for 20 min at 62 kg would show about 180 kcal. The row was not newly inserted in this campaign, so the root cause may be a previous app version rather than current code; however it demonstrates that stored estimates are not recalculated or migrated and can remain materially understated.
- **Preconditions:** Legacy or externally estimated exercise entry already in SQLite.
- **Exact reproduction steps:** 1. Query current exercise rows. 2. Compare the stored MET/active calories for the legacy Run with the current MET table/formula. 3. Optionally open the row and observe the preview before saving; do not save unless testing correction.
- **Expected result:** Stored exercise estimates use the same MET rules as the current app, or the app clearly identifies legacy estimates and offers recalculation.
- **Actual result:** Stored `Run` has MET 4.0 / 65 kcal while current Run inference is 9.3 and 20 min at 62 kg yields ~180 kcal.
- **Reproducibility:** Deterministic for the existing row; origin not established.
- **Evidence paths:** Read-only SQLite query in this session; `testing/evidence/screenshots/pass2-exercise-preview2.png` shows current Run preview behavior context.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/src/metrics.ts` (`inferMet`, `estimateActiveCalories`); `mobile/src/repository.ts` (`saveProposedAction`, exercise row fields).
- **Root cause:** Likely historical data created by an older rule or model-supplied `activeCalories`; no migration/recompute path identified.
- **Suggested fix:** Establish origin; if legacy support matters, add a one-time/metadata-aware recompute or clearly label legacy estimates.
- **Confidence level:** High for the stored discrepancy; low that current code created it.

### BUG-021 — Assistant claims profile weight is missing and omits exercise calories despite local weight

- **Category:** AI QUALITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 2
- **Affected module:** Chat / proposed exercise actions
- **Affected screen:** Chat proposal confirmation and saved Journal note
- **Description:** With profile weight 62 kg, asking "Log a 20 minute walk today" produced a proposal whose reply said "Your profile has no body weight, so I left calories out; adding weight unlocks the estimate." On confirmation, the local app correctly estimated 61 active kcal from the stored 62 kg, but persisted the assistant's false note "calories omitted because profile weight is missing." This is contradictory user-visible information about a local profile value.
- **Preconditions:** Profile weight is set on device; chat is reachable.
- **Exact reproduction steps:** 1. Create a fresh chat session. 2. Send "Log a 20 minute walk today." 3. Observe the assistant reply. 4. Confirm the proposed workout. 5. Inspect the saved Journal note and exercise calories.
- **Expected result:** The assistant should not assert a profile value is missing when it is saved locally; it should either omit claims about weight or state that local estimation will fill calories after confirmation.
- **Actual result:** Assistant claimed no body weight; saved note repeated the false claim, while `active_calories=61` was computed from 62 kg.
- **Reproducibility:** One successful AI reproduction; model output may vary.
- **Evidence paths:** `testing/evidence/screenshots/pass2-chat-proposal.png`; `testing/evidence/screenshots/pass2-chat-confirmed.png`; read-only SQLite query showing Walk row with 61 kcal and the false note.
- **Relevant logs:** Provider model not captured; request context intentionally includes targets only, not height/weight.
- **Relevant source files/functions:** `mobile/app/(tabs)/chat.tsx` request `profile` payload; `server/src/index.ts` chat context; `mobile/src/repository.ts` `saveProposedAction` note fallback.
- **Root cause:** The server context excludes local body weight by privacy design, while the prompt/assistant treats absence as "not set" instead of "not sent." The app later estimates from local weight but preserves the model-provided note without contradiction checks.
- **Suggested fix:** Instruct the model that omitted profile fields are unavailable to it and must not be described as unset; avoid writing model notes that contradict locally computed values, or append a clear local-estimate note.
- **Confidence level:** High.

### BUG-022 — Calendar accepts impossible clock times

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 2
- **Affected module:** Calendar
- **Affected screen:** Add/Edit event form and day schedule
- **Description:** The event form accepts values matching any two digits plus a colon plus two digits, without validating hours 00-23 or minutes 00-59. A test event with start `98:99` and end `99:99` saved successfully and appeared in the day schedule. Because the invalid strings sort after valid times, they also corrupt ordering assumptions.
- **Preconditions:** Calendar add-event form open.
- **Exact reproduction steps:** 1. Open Calendar → Add an event. 2. Enter a title. 3. Set start `98:99` and end `99:99`. 4. Tap Save event. 5. Inspect the schedule and SQLite.
- **Expected result:** Impossible hours/minutes are rejected with a clear validation message; no event is saved.
- **Actual result:** Event saved with `start_time=98:99`, `end_time=99:99`, displayed in the schedule; DB row confirmed.
- **Reproducibility:** Reproduced once with exact invalid values.
- **Evidence paths:** `testing/evidence/screenshots/pass2-event-invalid.png`; `testing/evidence/screenshots/pass2-event-invalid-saved.png`; read-only SQLite query.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/calendar.tsx:87-91` uses only `/^\d{2}:\d{2}$/` plus lexical `endTime <= startTime`; no range validation.
- **Root cause:** Regex checks shape only; unrelated to date validity. The server's AI-action validator enforces real ranges, but the manual form does not.
- **Suggested fix:** Parse hours/minutes and validate `0<=hour<=23`, `0<=minute<=59` for both fields; enforce end > start after normalized parsing, with an explicit overnight policy.
- **Confidence level:** High.

### BUG-023 — Calendar loses the selected date when leaving and returning to the tab

- **Category:** UX/USABILITY ISSUE
- **Severity:** LOW
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 2
- **Affected module:** Calendar (and likely Energy, same focus pattern)
- **Affected screen:** Calendar day view date selection
- **Description:** After selecting Wednesday, Nov 4 and switching to Today and back to Calendar, the view reset to Monday, Nov 2. The calendar is explicitly a date-navigation screen, so losing the viewed date on a tab switch is surprising and makes checking a future occurrence require re-navigation.
- **Preconditions:** Calendar day view; select a non-today date.
- **Exact reproduction steps:** 1. Open Calendar. 2. Tap day 4 (Wednesday, Nov 4). 3. Switch to Today. 4. Return to Calendar. 5. Inspect selected date.
- **Expected result:** The screen preserves the date the user was viewing across tab switches, or clearly resets only with an explicit Today control.
- **Actual result:** Date reset from Nov 4 to Nov 2 (today) on refocus.
- **Reproducibility:** Reproduced once; source confirms `useFocusEffect` sets today on each focus.
- **Evidence paths:** `testing/evidence/screenshots/pass2-calendar-wed4.png`; `testing/evidence/screenshots/pass2-calendar-refocus.png`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/calendar.tsx:65-69` resets `dateKey` and reloads today in `useFocusEffect`; the Energy screen uses the same pattern.
- **Root cause:** Focus loaders unconditionally set the selected date to today.
- **Suggested fix:** Initialize to today only on first mount, preserve the user's selected date on refocus, or provide a clear Today reset control.
- **Confidence level:** High.

### BUG-024 — Thousands separators are misread as decimal points

- **Category:** CALCULATION ERROR
- **Severity:** MEDIUM
- **Status:** CONFIRMED (runtime)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 4 runtime + Pass 8 independent review
- **Affected module:** Food, exercise, profile numeric input
- **Affected screen:** Add/Edit food, exercise duration, profile targets/body metrics
- **Description:** `numberValue` and `numeric` replace the first comma with a period. A value such as `1,500` becomes `1.5`; multiple separators or locale formats are not handled. The UI offers no warning, so calorie/macro/target values can be stored 1,000× too low.
- **Preconditions:** Any numeric field accepting free text.
- **Exact reproduction steps:** 1. Open Add food. 2. Enter name and `1,500` in Calories. 3. Save. 4. Inspect stored/displayed calories.
- **Expected result:** `1,500` is accepted as 1500 or rejected with a clear format message.
- **Actual result:** Runtime saved `QAP2Sep` with calories `1.5` and Today total increased from 1,090 to 1,091.5; no validation error. Source uses `Number(value.replace(',', '.'))`.
- **Reproducibility:** Runtime reproduced.
- **Evidence paths:** `testing/evidence/screenshots/pass4-food-sep.png`; `testing/evidence/screenshots/pass4-food-sep-saved2.png`; `mobile/app/(tabs)/log.tsx:30-33`; `mobile/app/profile.tsx:49-52`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `numberValue`, `numeric`.
- **Root cause:** Comma is always treated as a decimal separator, regardless of grouping/position.
- **Suggested fix:** Reject separators, accept only a single decimal point, or use a locale-aware parser; show field-level validation.
- **Confidence level:** High.

### BUG-025 — AI-proposed actions bypass calendar/date validity checks

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** MEDIUM
- **Status:** CONFIRMED (source-level; AI path not forced at runtime)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** Chat proposals / local writes
- **Affected screen:** Proposed action confirmation; Calendar; daily queries
- **Description:** Server `dateKeySchema` checks only `YYYY-MM-DD` shape, and AI event times are format-checked without requiring end > start. `saveProposedAction` inserts directly. A confirmed proposal can therefore create an impossible date or inverted event that manual forms would reject and that may not appear in real-day queries.
- **Preconditions:** Chat proposal contains an invalid date or inverted event interval.
- **Exact reproduction steps:** 1. Prompt chat to add an event “tomorrow 15:00 to 14:00” or a record on an impossible date. 2. Confirm the proposal. 3. Inspect Calendar/SQLite.
- **Expected result:** Proposal is rejected or corrected before insertion; no invalid local record is created.
- **Actual result:** Source permits shape-valid but nonexistent dates and does not compare event times in the action validator or local save path.
- **Reproducibility:** Source-level deterministic; model output required for runtime repro.
- **Evidence paths:** `server/src/index.ts:21,51-52`; `mobile/src/repository.ts:420-462`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `dateKeySchema`, `actionSchema`, `saveProposedAction`.
- **Root cause:** Validation is split: manual calendar form checks ordering, but AI proposal schema/local insert do not.
- **Suggested fix:** Use shared semantic date/time validators for manual and AI paths; reject nonexistent dates and non-positive intervals before confirmation.
- **Confidence level:** High.

### BUG-026 — Exercise MET inference has substring false positives

- **Category:** CALCULATION ERROR
- **Severity:** MEDIUM
- **Status:** CONFIRMED (source-level; runtime values not executed)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** Exercise
- **Affected screen:** Log exercise preview and saved calories
- **Description:** MET patterns are unanchored. `/row(ing)?\s?(machine|erg)?/` matches “throw”, “crow”, and “arrow”; `/press/` matches “compress”. Such names can be assigned rowing or strength MET values unrelated to the activity, changing active-calorie estimates.
- **Preconditions:** Exercise name containing a false-positive substring.
- **Exact reproduction steps:** 1. Open Log exercise. 2. Enter “Throw medicine ball” or “Crow pose.” 3. Observe inferred MET/calories.
- **Expected result:** Unrelated names fall back to a neutral default or use word-boundary/explicit matching.
- **Actual result:** Source would match “throw”/“crow” to rowing (7.0) and “compress” to press/strength (3.5).
- **Reproducibility:** Deterministic for matching names; runtime UI check pending.
- **Evidence paths:** `mobile/src/metrics.ts:55,69`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `inferMet`, `MET_PATTERNS`.
- **Root cause:** Unanchored substring regexes.
- **Suggested fix:** Use word boundaries or a structured exercise catalog; keep unknown names at the documented fallback.
- **Confidence level:** High.

### BUG-027 — Today “Coming up” can show an already-finished event

- **Category:** UX/USABILITY ISSUE
- **Severity:** LOW
- **Status:** CONFIRMED (source-level)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** Today dashboard
- **Affected screen:** Today, “Coming up”
- **Description:** `firstEvent = events[0]` selects the earliest event of the day, with no filter against current time. After an early event ends, Today can still call it upcoming and hide a later event.
- **Preconditions:** Multiple events today, first already ended.
- **Exact reproduction steps:** 1. Create 09:00–10:00 and 20:00–21:00 events today. 2. Open Today after noon. 3. Inspect “Coming up.”
- **Expected result:** Shows the next not-yet-ended event, or a clear no-upcoming state.
- **Actual result:** Earliest event is shown regardless of current time.
- **Reproducibility:** Source-level deterministic.
- **Evidence paths:** `mobile/app/(tabs)/index.tsx:93`; `mobile/src/repository.ts:232-253`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `TodayScreen`, `firstEvent`, `listEventsForDate`.
- **Root cause:** No “now” filtering/ordering.
- **Suggested fix:** Filter to events whose end time is after the current local time, then choose the earliest.
- **Confidence level:** High.

### BUG-028 — AI-created records outside today may be unreachable in Journal

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** MEDIUM
- **Status:** POTENTIAL BUG (source/behavior combination)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** Chat-confirmed food/exercise / Journal
- **Affected screen:** Journal and Today
- **Description:** Chat accepts relative dates and writes food/exercise to the proposed `dateKey`, but Journal resets to today on focus and its arrows do not retain a changed date. A confirmed “yesterday” or “tomorrow” record can be saved yet not reachable in the Journal UI for correction/deletion.
- **Preconditions:** AI proposes food/exercise for a non-today date; user confirms.
- **Exact reproduction steps:** 1. Ask chat to log a banana yesterday. 2. Confirm. 3. Open Journal and attempt to reach yesterday’s record.
- **Expected result:** Confirmed records remain searchable/editable as MVP describes.
- **Actual result:** Record is inserted for the non-today key, but Journal is today-only and date arrows reset.
- **Reproducibility:** Source and accepted Journal behavior; runtime AI repro pending.
- **Evidence paths:** `mobile/app/(tabs)/log.tsx:87-91`; `mobile/src/repository.ts:420-451`; BUG-004.
- **Relevant logs:** None.
- **Relevant source files/functions:** `saveProposedAction`, Journal focus loader.
- **Root cause:** Cross-module date-navigation limitation plus AI writes outside today.
- **Suggested fix:** Add a date-aware record browser or restrict AI proposals to reachable dates until history is supported.
- **Confidence level:** Medium-high.

### BUG-029 — Foreground midnight rollover leaves screens on the previous date

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** MEDIUM
- **Status:** POTENTIAL BUG (source-level)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** All date-scoped screens
- **Affected screen:** Today, Journal, Energy, Calendar, Chat local date
- **Description:** Date keys are set only in `useFocusEffect`. If the app remains foreground across midnight, headers/totals can stay on yesterday and a new Journal entry can be saved with yesterday’s `date_key`, contrary to the MVP midnight rule.
- **Preconditions:** App remains open/foreground across local midnight.
- **Exact reproduction steps:** 1. Leave Journal open before midnight. 2. Cross midnight without refocusing. 3. Add food. 4. Inspect header and stored date_key.
- **Expected result:** New entry uses the new local day and the UI updates.
- **Actual result:** No timer/app-state listener updates `dateKey`; source retains previous date until refocus.
- **Reproducibility:** Source-level; midnight runtime test not executed.
- **Evidence paths:** `mobile/app/(tabs)/index.tsx:73-91`; `log.tsx:87-91`; `energy.tsx:54-58`; `calendar.tsx:65-69`.
- **Relevant logs:** None.
- **Relevant source files/functions:** focus loaders and date state.
- **Root cause:** No midnight rollover/app-state refresh.
- **Suggested fix:** Recompute local date on app foreground and on a midnight timer; re-run the active screen’s loader.
- **Confidence level:** High for source behavior.

### BUG-030 — Photo review is not item-level editable

- **Category:** SCOPE GAP
- **Severity:** LOW
- **Status:** CONFIRMED (requirement gap)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** AI meal-photo estimation
- **Affected screen:** “Review estimate”
- **Description:** Candidate foods are static cards; only aggregate Foods, Portions, calories, and macros are editable. The MVP/design call for editable item-level portions and nutrient totals, so a wrong item (e.g. inferred olive oil) cannot be corrected individually.
- **Preconditions:** A photo estimate with multiple items.
- **Exact reproduction steps:** 1. Generate an estimate. 2. Attempt to edit one candidate item’s portion or calories. 3. Inspect whether totals recompute.
- **Expected result:** Each candidate is editable and totals update; user can remove an item.
- **Actual result:** Cards are display-only; only aggregate fields are inputs.
- **Reproducibility:** Observed in review UI and source.
- **Evidence paths:** `testing/evidence/screenshots/pass1-estimate-review-bottom.png`; `mobile/app/(tabs)/log.tsx:365-377`.
- **Relevant logs:** None.
- **Relevant source files/functions:** estimate review JSX.
- **Root cause:** Item-level editor not implemented.
- **Suggested fix:** Make candidate cards editable/removable and recompute aggregate totals.
- **Confidence level:** High.

### BUG-031 — Switching chat sessions during an in-flight AI reply can show the wrong thread

- **Category:** UX/USABILITY ISSUE
- **Severity:** LOW
- **Status:** POTENTIAL BUG (source-level race)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 8 independent review
- **Affected module:** Chat
- **Affected screen:** Chat conversation/session rail
- **Description:** `sendMessage` captures the old session and message list in a closure; after a slow request, its `finally` calls `load()` and can update messages for the old session after the user has selected a different one. The visible selected tab and messages can temporarily disagree.
- **Preconditions:** Slow AI response; user switches sessions before completion.
- **Exact reproduction steps:** 1. Send a slow prompt. 2. Immediately select another session. 3. Wait for completion and compare active tab/messages.
- **Expected result:** In-flight reply stays associated with its origin session and never replaces the newly selected thread.
- **Actual result:** Source has no session guard/cancellation; closure can reload the old session.
- **Reproducibility:** Source-level; runtime race not executed.
- **Evidence paths:** `mobile/app/(tabs)/chat.tsx:154-222`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `sendMessage`, `load`, `activeSessionId`.
- **Root cause:** No request/session identity check after await.
- **Suggested fix:** Capture session ID, ignore stale responses, or cancel/reassign state if active session changed.
- **Confidence level:** Medium.

### BUG-032 — Unit switching can drift values by rounding

- **Category:** DATA INTEGRITY ISSUE
- **Severity:** LOW
- **Status:** CONFIRMED (runtime UI observation)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 2
- **Affected module:** Profile
- **Affected screen:** Body metrics unit switch
- **Description:** Switching 170 cm to imperial shows 66.9 in, and switching back shows 169.9 cm. If the user saves after the round trip, the stored metric height drifts by 0.1 cm. Weight round-tripped exactly in this test.
- **Preconditions:** Profile height 170 cm.
- **Exact reproduction steps:** 1. Open Profile. 2. Switch Metric→Imperial→Metric. 3. Compare height.
- **Expected result:** Round trip preserves the original stored value or avoids destructive conversion until save.
- **Actual result:** Height becomes 169.9 cm before saving; saving would persist drift.
- **Reproducibility:** Reproduced once.
- **Evidence paths:** `testing/evidence/screenshots/pass2-profile-imperial.png`; `testing/evidence/screenshots/pass2-profile-roundtrip.png`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/profile.tsx:91-98`.
- **Root cause:** One-decimal conversion and re-conversion without preserving original metric value.
- **Suggested fix:** Keep canonical metric values internally; convert only for display, or retain more precision.
- **Confidence level:** High.

### BUG-033 — “Load older messages” does not activate for long chat histories

- **Category:** CONFIRMED BUG
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 7
- **Affected module:** Chat history pagination
- **Affected screen:** Chat conversation with more than 60 messages
- **Description:** A QA session with 120 messages loaded the latest 60 and displayed “Load older messages,” but the control did not respond to repeated taps. UIAutomator shows the control as non-clickable and no clickable parent for it; the visible button is effectively dead, so older messages cannot be reached.
- **Preconditions:** A chat session with more than 60 messages.
- **Exact reproduction steps:** 1. Create a session with 120 messages. 2. Open it; latest 60 load. 3. Tap “Load older messages.” 4. Inspect message list and UIAutomator clickable bounds.
- **Expected result:** Tapping loads the next 60 older messages and eventually hides the control at the first message.
- **Actual result:** Tap had no effect; button remained; UIAutomator reports no clickable node for it.
- **Reproducibility:** Reproduced twice on the same session.
- **Evidence paths:** `testing/evidence/screenshots/pass7-long-chat3.png`; `testing/evidence/screenshots/pass7-long-chat5.png`; `testing/evidence/other/pass7-longchat-uiautomator.xml`.
- **Relevant logs:** None.
- **Relevant source files/functions:** `mobile/app/(tabs)/chat.tsx` older-message `Pressable` and `loadOlderMessages`.
- **Root cause:** Not established; likely the Pressable is not producing a touchable native target in this list composition (similar symptom class to BUG-016).
- **Suggested fix:** Render the control as a native button/Pressable with an accessible clickable target; verify it loads older pages and disappears at the start.
- **Confidence level:** High.

### BUG-034 — Several interactive controls are below the 44 dp touch-target minimum

- **Category:** UI/VISUAL DEFECT
- **Severity:** LOW
- **Status:** CONFIRMED (source/style audit)
- **Date discovered:** 2026-11-02
- **Testing pass:** Pass 5
- **Affected module:** Shared controls and date navigation
- **Affected screen:** Calendar/Energy/Journal date arrows, segmented controls, profile method options, chat session tabs
- **Description:** `design.md` requires interactive targets of at least 44 dp. Several controls use 42 dp or `minHeight: 42`: date arrows (`width/height: 42`), `Segmented` segments (`minHeight: 42`), profile BMR method options (`minHeight: 42`), and Chat session tabs (`minHeight: 42`).
- **Preconditions:** Any of those screens.
- **Exact reproduction steps:** 1. Inspect source styles and on-screen bounds. 2. Compare to the 44 dp design minimum.
- **Expected result:** Every interactive target is at least 44 dp.
- **Actual result:** Multiple controls are 42 dp in source; the difference is small but violates the stated design requirement.
- **Reproducibility:** Deterministic style values.
- **Evidence paths:** `testing/evidence/screenshots/pass5-ui-collage.png`; `mobile/src/ui.tsx`; `mobile/app/(tabs)/calendar.tsx`; `mobile/app/(tabs)/chat.tsx`; `mobile/app/profile.tsx`.
- **Relevant logs:** None.
- **Relevant source files/functions:** shared `Segmented`; date-arrow styles; method/session option styles.
- **Root cause:** 42 dp values used instead of the 44 dp minimum.
- **Suggested fix:** Raise the affected controls to at least 44 dp and recheck spacing.
- **Confidence level:** High for source values; low user impact.

## Testing Gaps

Issues BUG-001 through BUG-011 are inherited from the discovery audit and prior test notes. BUG-012, BUG-016, BUG-019, BUG-021, BUG-022, BUG-023, BUG-032, BUG-033, and BUG-034 are confirmed findings. BUG-013 and BUG-014 are WONT FIX (normal scrolling and emulator Gboard mode). BUG-020 and BUG-028 through BUG-031 are source-level/potential risks; BUG-024 through BUG-027 are confirmed source-level validation/calculation defects. BUG-017 records the training-gated provider configuration. See `testing/test_inventory.md` for execution status and `testing/pass8.md` for independent-review evaluation.
