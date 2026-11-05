---
name: wellness-companion-review
description: Review a Wellness Companion AI feedback pack, diagnose model vs preset-search failures, update prompts/aliases/presets, validate, and build the next APK. Use when the user drops a feedback ZIP into review_agent/inbox and asks to run the weekly AI review.
---

# Wellness Companion AI review

This skill turns a weekly feedback pack into concrete changes and, when asked, a new APK. It is for one personal app; never publish or upload the feedback pack.

## Inputs

The user exports the pack from the app:

**Settings â†’ AI service â†’ AI feedback â†’ Export feedback pack**

They place the `.zip` in:

```
review_agent/inbox/
```

The pack contains:

```
manifest.json     appVersion, promptVersion, sampling, preset counts
feedback.json     outputs + feedback + inferredGood
presets.json      current foods/exercises (including keywords/MET)
images/<output>.jpg   512 px photos for photo estimates
```

`feedback.json` records have:

- `output.source`: `chat` | `photo`
- `output.lane`: `text` | `vision`
- `output.model`, `output.prompt_version`
- `output.raw_json`: the model output before preset/local overrides
- `output.preset_json`: preset match decisions (name, confidence, used)
- `output.final_json`: values at save time
- `output.record_id` / `record_kind`
- `feedback[]`: per-record and per-photo-item ratings/reasons
- `inferredGood`: sampled without an explicit ðŸ‘

## Non-negotiable rules

- Do **not** treat chat proposal dismissal, deletion, or closing an estimate as negative signal.
- Only explicit feedback, saved edits, and the raw/preset/final diff are evidence.
- `inferredGood` is **not** an explicit ðŸ‘. Report it separately; never count it as a success metric.
- Do not send the pack, images, or health data anywhere.
- Do not auto-submit or publish anything.
- Keep the two prompt copies in sync:
  - `server/knowledge/instructions-*.md`
  - `mobile/src/knowledge.ts` (generated; do not hand-edit)
- If a change is ambiguous or would remove a valid behavior, report it instead of guessing.
- **No collateral damage:** every preset-search change must be regression-checked against other presets that share its words, aliases, keywords, or qualifiers. A fix for one item must not silently change or break another prediction. Prefer a targeted keyword/alias over a global qualifier or threshold change. If a global change is unavoidable, include an impact matrix and ask for approval.

## Step 1 â€” find and read the pack

1. Find the newest `.zip` in `review_agent/inbox/`.
2. If it is a zip, extract to `review_agent/inbox/<date>/`.
3. Read `manifest.json`, `feedback.json`, and `presets.json`.
4. If no pack exists, ask the user to export one from Settings.

## Step 2 â€” load current context

Read:

- `mobile/src/presetSearch.ts`
- `mobile/src/foodCatalog.ts`
- `mobile/src/exerciseCatalog.ts`
- `mobile/src/knowledge.ts` (generated prompt copy)
- `server/knowledge/instructions-chat.md`
- `server/knowledge/instructions-exercise.md`
- `server/knowledge/instructions-meal.md`

If a pack's `promptVersion` differs from the current `PROMPT_VERSION`, say so; do not mix results from different versions without labeling them.

## Step 3 â€” diagnose each failure

For every selected item, compare the three stages:

| Stage | Meaning |
|---|---|
| `raw_json` | what the model said |
| `preset_json` | what preset search matched and whether it was used |
| `final_json` | what was actually saved |

Classify each issue:

- **Vision/model ID**: model named the wrong food, missed an item, or invented an item.
- **Portion**: correct food, wrong grams/portion; check whether the user edited grams.
- **Preset search**: a preset existed but was not matched, or the wrong preset won.
- **Preset data**: correct preset, wrong nutrition/MET; compare saved values to preset values.
- **Alias/keyword**: the user's wording differed from the preset name and no keyword covered it.
- **Prompt/format**: reply/action shape, meal/date, ignored presets, or instructions not followed.
- **User correction**: the user edited the item; treat the edit as ground truth for name/portion/nutrition.

For photo items, use the per-item feedback and the original vs edited values. One 512 px image is attached per estimate, not per item.

## Step 4 â€” write the report

Create:

```
review_agent/reports/YYYY-MM-DD.md
```

Include:

1. **Summary** â€” pack date, prompt version, models, counts (explicit bad, explicit good, inferred good, photos/chats).
2. **Metrics** â€” bad rate by lane/model; most common reasons; photo edit rate.
3. **Top failures** â€” grouped, with concrete examples and raw â†’ preset â†’ final values.
4. **Preset-search issues** â€” missing aliases/keywords, wrong winners, thresholds; propose exact entries.
5. **Preset-data issues** â€” foods/exercises needing corrected values; cite source/evidence.
6. **Prompt issues** â€” exact instruction lines to add/change/remove; explain the failure each fixes.
7. **Changes to apply** â€” ordered list, with files.
8. **Open questions / low-confidence items**.

Do not paste the 512 px images into the report; reference `images/<id>.jpg` for the user to inspect.

## Step 5 â€” apply approved changes

When the user says to apply:

### Prompt changes
- Edit `server/knowledge/instructions-*.md`.
- Regenerate the mobile copy:
  ```powershell
  python -X utf8 review_agent/scripts/sync_knowledge.py
  ```
- This updates `mobile/src/knowledge.ts` and its `PROMPT_VERSION` hash. Never hand-edit that generated file.
- The vision prompt lives in `directAi.ts` / server `index.ts`; keep the two in sync.

### Preset search changes
- Edit `mobile/src/presetSearch.ts` for aliases, qualifiers, thresholds, or keyword scoring.
- Prefer keywords/aliases over lowering the global confidence threshold.
- Before changing `QUALIFIERS`, a threshold, or a global alias/scoring rule, list every preset that shares the affected tokens (for example `tikka` affects Chicken tikka, Paneer tikka, and any other tikka dish). Check each one.
- Add regression cases in `review_agent/scripts/preset_regression.ts` for:
  - the fixed item — it must now match the intended preset;
  - sibling presets that must still match correctly (e.g. Paneer tikka → Paneer tikka, Egg bhurji → Egg bhurji, Masala dosa → Masala dosa);
  - a negative case that must not match (e.g. Butter naan must not become Butter).
- Never make a broad qualifier removal just to fix one dish. If the narrow fix is not possible, report the trade-off instead of applying it.
- Run the regression script before and after the change; report both results.

### Preset data changes
- Prefer adding keywords to an existing preset over creating a new one.
- If changing nutrition/MET, state the source. Do not invent values.
- Seeded catalogs are compiled into `mobile/src/foodCatalog.ts` / `exerciseCatalog.ts`; new user presets live in SQLite and are exported in the pack.
- If the change belongs to the seeded catalog, edit the catalog and bump the seed/migration path as needed.

## Step 6 â€” validate

From `mobile/`:

```powershell
npm run typecheck
```

Run the regression script if present:

```powershell
& server\node_modules\.bin\tsx.cmd review_agent/scripts/preset_regression.ts
```

The build is not ready if:
- any existing regression case fails,
- a sibling preset changed behavior without an explicit, approved reason,
- or the report cannot explain why the change is safe.

Record the regression result in the report before building.

## Step 7 â€” build the APK

Use the documented build workflow in `review_agent/BUILD.md`. In short:

- Sync `mobile/` source to `C:\wcapp` (the short-path build copy).
- Build from `C:\wcapp\android` with JDK 17 and the Android SDK.
- **Do not bake an API key** unless the user explicitly asks.
- Copy the signed release APK to:
  `wellness-companion-YYYY-MM-DD.apk`
- Report the path, size, prompt version, and a one-line summary of changes.

## Output to the user

After analysis only:

- Report path.
- Counts and top 3 issues.
- Proposed changes, with the exact files.
- Ask for approval before editing/building.

After applying and building:

- What changed (prompt version, aliases, presets).
- APK path.
- What to retest (specific examples from the pack).
- Expected improvement metric for the next weekly pack.


