# Issues — Wellness Companion

Recorded 2026-11-02 from the Android emulator (`WellnessPixel`, Android 16 / API 36) running Expo Go SDK 58 against the local AI server.

Severity: **High** = blocks a core task, **Medium** = wrong or missing answer, **Low** = cosmetic.

Evidence screenshots live in `testing/`.

---

## Open

### 1. Energy “Last 7 days” chart overflows its card — High

**Repro:** Energy tab → Last 7 days. The pale bar tracks and the dark/coral bars start above the white card, cross its rounded top edge, and are visibly clipped by nothing.

**Expected:** bars stay inside the card with headroom above the tallest bar.

**Cause:** `mobile/app/(tabs)/energy.tsx:153` gives `chartCard` a fixed `height: 190` with `paddingTop: 18` and `paddingBottom: 42`, so the plot area is 130 px. `chartColumn` and `barPair` (`:154–155`) use `height: '100%'`, which resolves against 190 px. The pair is therefore about 60 px taller than the content box and draws above the card. Nothing clips it (`overflow` is not hidden on the card).

**Fix sketch:** give the column an explicit 130 px plot height (or move the fixed height onto an inner plot wrapper), keep `overflow: 'hidden'` on the plot, and let the legend keep its absolute position at `bottom: 14`.

**Evidence:** `testing/bars are flowing out of the pannel.png`.

---

### 2. Chat hijacks any message containing “height” or “weight” — High

**Repro A:** “I am 21 , height 170 cm and activity level is normal strength training goal is recomposition what calories should I target”
→ “Your saved height is 178 cm. This profile value stays on this device.”

**Repro B:** “What exercise should I do for my given weight and height and hat should be calorie target”
→ “Your saved weight is 62 kg. This profile value stays on this device.”

**Expected:** a direct metric question (“what is my height”) may be answered locally; anything else must reach the model and answer the actual question.

**Cause:** `localMetricReply` in `mobile/app/(tabs)/chat.tsx:25` runs before the network call (`:168`). It matches `/\bheight\b/` or `/\bweight\b/` anywhere in the sentence and returns a single canned line, so the model is never asked. Multi-part questions and incidental mentions are swallowed.

**Fix sketch:** only intercept when the whole message is a metric lookup (short message, interrogative or possessive, no other ask), and always let questions containing target, calories, exercise, plan, recomposition, or “should” reach the model.

**Evidence:** `testing/Screenshot 2026-11-02 150924.png`, `testing/Screenshot 2026-11-02 150931.png`.

---

### 3. Chat gives no calorie-target or training guidance — Medium

**Repro:** ask “what calories should I target” or “what exercise should I do for my weight and height”.

**Expected:** a grounded answer using the profile targets and the knowledge files, with the usual “not medical advice” framing and an offer to update the target as a proposed action.

**Actual:** deflected by issue 2, and even when the model is reached the prompt has no goal/activity fields, so it cannot reason about maintenance, deficit, or recomposition.

**Fix sketch:** add optional goal and activity-level fields to the chat request context, extend `instructions-chat.md` with target-estimate rules (maintenance = BMR × activity factor, conservative deficit/surplus, macro split), and return a `proposedAction` only for concrete record changes, not for advice.

---

### 4. Journal header leaves a 38 px dead gap — Low

The subtitle sits 22 px above the header slot bottom (`ScreenHeader` `marginBottom`), then the body adds 16 px, so the date row floats further down than the other tabs.

**Fix sketch:** when a header is passed to `Page`, reduce the header's bottom margin to 8–10 px.

---

## Accepted — no fix for now

### 5. Journal date arrows do not move the selected day

The arrows at the top of Journal reset to today. The owner considers Journal a today-only view and does not want it changed.

**Cause (for the record):** `mobile/app/(tabs)/log.tsx:72` builds `refresh` with `[db, dateKey]`. Changing the date recreates `refresh`, which re-runs the focus effect (`:87`), which sets the date back to today. Energy and Calendar do not show this because their loaders do not depend on `dateKey`.

**Open question:** the arrows and the “Mon, Nov 2” label imply navigation that does not exist. If Journal stays today-only, remove the arrows and the date label, or label it “Today” only. Revisit if multi-day logging is wanted.

---

## Not a bug

### Expo Go floating dev button

The gear button overlaps the title area and the Journal “Today” label in development. It is part of Expo Go and is absent from standalone builds.

### Profile values in screenshots

The 178 cm / 62 kg in the chat screenshots were the profile values at that moment. Current stored values are age 21, height 170 cm, weight 62 kg, male coefficient, 2,100 kcal target.

---

## Verified behavior — chat message history

Yes, chat history is stored and restored.

- Table `chat_messages` (schema v1) keeps every user and assistant message with `session_id`, `role`, `body`, `local_date`, `created_at`, and the proposal JSON plus status.
- Opening a session loads the **latest 60 messages** (`repository.ts:374`), oldest first on screen.
- If a full page came back, the “Load older messages” control fetches the next 60 before the oldest timestamp, repeatable back to the first message.
- Sessions persist across app restarts and emulator reboots (verified after force-stopping Expo Go). Sessions can be created and renamed by long-press; there is no delete UI yet.
- The AI receives only the **last 10 messages** plus the new one (`chat.tsx:179`), so old history is for the user, not for model context.
- Messages are scoped per session; switching sessions swaps the list.

Not implemented: search, export of a conversation, clear/delete session, and unread state.

---

## Repro environment

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd WellnessPixel -no-snapshot -no-boot-anim
adb reverse tcp:8081 tcp:8081
cd mobile; npx expo start --android
cd ..\server; npm run start
```

Screenshots for a new issue go in `testing/` with a descriptive filename.
