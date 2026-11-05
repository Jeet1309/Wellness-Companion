# Pass 4 - Adversarial and Edge-Case Testing

Date: 2026-11-02  
Status: PARTIAL (high-value cases executed; destructive/bulk cases deferred)

## Executed

| Test | Input | Result | Evidence |
|---|---|---|---|
| Empty required food name | blank | Rejected with "Food name needed"; no row. | `pass1-food-name-validation.png` |
| Empty required exercise name | blank | Rejected with "Exercise name needed"; no row. | `pass1-exercise-name-validation.png` |
| Impossible calendar time | start `98:99`, end `99:99` | Saved and displayed; invalid time not rejected. | `pass2-event-invalid.png`; `pass2-event-invalid-saved.png`; BUG-022 |
| Rapid repeated proposal confirmation | 3 taps | One record inserted; action confirmed; no duplicate in this timing. | `pass2-chat-proposal.png`; `pass2-chat-confirmed.png` |
| Invalid chat payload | empty `userMessage` | HTTP 400 `Invalid chat request.` | API command output (Pass 6) |
| Invalid meal image payload | non-data-URL | HTTP 400 `Invalid meal image request.` | API command output (Pass 6) |
| Negative/zero numeric form inputs | source review | `numberValue` converts non-positive/NaN to 0, with no field-level warning. Thousands separators are misread (`1,500` -> 1.5). | BUG-024 |
| AI-proposed date/time validity | source review | Shape-only date validation; AI event times not required to have end > start. | BUG-025 |
| MET substring false positives | source review | Unanchored patterns can match "throw"/"crow" as rowing and "compress" as press. | BUG-026 |
| Unit round-trip | 170 cm -> 66.9 in -> 169.9 cm | Rounding drift before save. | `pass2-profile-imperial.png`; `pass2-profile-roundtrip.png`; BUG-032 |
| Thousands separator | calories `1,500` | Saved as 1.5; Today total increased only 1.5 kcal. | `pass4-food-sep.png`; `pass4-food-sep-saved2.png`; read-only SQLite; BUG-024 |
| Calendar end-before-start | 10:00–09:00 | Rejected with “Check event details… end time must be later.” Equal/end-before-start share the same guard; overnight is therefore unsupported. | `pass4-order-alert.png` |
| Month/year navigation | Nov 2026 → Dec 2026 → Jan 2027 | PASSED; month grids rendered and selected dates stayed within the viewed month/year. | `pass4-month-collage.png` |
| Photo edit and confirm | edit estimate calories 625→700, confirm | PASSED. One photo entry saved at 700 kcal; Today total increased by exactly 700; row removed after verification. | `pass4-photo-edited.png`; `pass4-photo-confirmed.png`; read-only SQLite |
| Chat relative date/history | “What is on my calendar tomorrow and how much protein did I log this week?” | PASSED. Answered Nov 3 event and today’s 55 g protein, explicitly stating earlier days were outside context. | `pass4-chat-relative.png` |

## Not Executed

- Extremely long strings, emoji, Unicode normalization, and all numeric boundary combinations.
- Duplicate record creation via interrupted proposal status update.
- Date/time edge cases across real midnight and device timezone changes.
- Malformed/empty AI responses and provider timeout/fallback behavior.
- Large local datasets and long chat histories.

## Key Assessment

The most material adversarial findings are input normalization (BUG-024), semantic validation gaps for AI actions (BUG-025), impossible calendar times (BUG-022), and draft loss on Back (BUG-019). The double-confirmation shortcut did not duplicate in the tested timing, but the source still lacks a transactional/idempotent guard.
