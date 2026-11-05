# Pass 8 - Independent Review

Date: 2026-11-02  
Reviewer: DeepSeek V4.1 Flash general subagent (source/documentation review only; no emulator run, no file changes)

## Review Scope

`testing/pass0.md`, `pass1.md`, `pass2.md`, `issues.md`, `test_inventory.md`, mobile source under `mobile/src` and `mobile/app`, `server/src/index.ts`, and the product/design requirements.

## Findings and Independent Evaluation

| Reviewer finding | Evaluation | Action |
|---|---|---|
| AI `dateKey` is shape-validated only; impossible dates can be saved | Credible. Source regex and direct local insert support it; not forced through the model at runtime. | Promoted to BUG-025. |
| AI-created events are not checked for end > start | Credible. Manual form checks ordering; AI schema/local insert do not. | Included in BUG-025. |
| Confirmed exercise can mix model-supplied calories with locally inferred MET | Credible. Source prefers `activeCalories` but derives MET locally. Related to observed BUG-021. | Covered by BUG-020/BUG-021; no separate ID. |
| Photo review is not item-level editable | Credible and visible in the review UI; aggregate fields only. MVP asks for editable item portions. | Promoted to BUG-030 (scope gap). |
| `inferMet` substring false positives | Credible from regex. Examples like "throw"/"crow" can match rowing; runtime not executed. | Promoted to BUG-026. |
| Thousands separators misparsed as decimals | Credible from `replace(',', '.')`; high impact for calories/targets. | Promoted to BUG-024. |
| Switching sessions during in-flight reply can show wrong thread | Credible closure/race risk; not reproduced. | Promoted to BUG-031 (potential). |
| Today "Coming up" can show a finished event | Credible from `events[0]` with no now filter. | Promoted to BUG-027. |
| AI-created non-today records may be unreachable in Journal | Credible cross-module risk; Journal is today-only by accepted behavior. | Promoted to BUG-028. |
| Foreground midnight rollover leaves stale dates | Credible from focus-only date initialization. | Promoted to BUG-029. |

## Reviewer Items Not Promoted

- General code style/refactoring observations: not quality defects under this campaign.
- Speculative provider retention: cannot be verified from the client; captured under BUG-017.

## Assessment

The review added valuable cross-module and validation risks that were not reachable through the small runtime sample. None of the new source-level findings are marked VERIFIED; they require targeted runtime reproductions or fixes.
