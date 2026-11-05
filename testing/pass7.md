# Pass 7 - Reliability and Performance

Date: 2026-11-02  
Status: PARTIAL

## Executed

| Test | Result | Evidence |
|---|---|---|
| App force-stop and reopen | PASSED. Today reopened with 1,090 kcal; QA chat session restored its two messages; DB counts stayed consistent. | `pass1-after-reopen-result.png`; `pass1-after-restart-qa-session.png` |
| Local manual logging with AI service healthy | PASSED for food/exercise creation, edit, delete, and validation. | `pass2-exercise-*`; `pass1-food-*` |
| AI chat latency | Single sample about 13 seconds from send to reply; visible loading indicator; no client crash. | `pass1-chat-ai-result.png` |
| Photo estimation latency | Single sample returned a five-item review after a visible busy overlay; no crash. Exact duration not measured. | `pass1-photo-editor-check.png` |
| Repeated confirmation taps | One record inserted; no duplicate observed in this timing. | `pass2-chat-confirmed.png` |
| Calendar series operations | Parent/exception/cancel/delete completed without crash or inconsistent child rows. | `pass2-series-deleted.png` |
| Offline manual food logging | PASSED. With Wi-Fi/data disabled, a manual `QAP2Offline` food entry saved locally at 10 kcal; DB confirmed; row deleted after reconnecting. | `pass7-offline-state.png`; `pass7-offline-saved.png`; read-only SQLite |
| Offline chat | PASSED (error handling). With network disabled, Chat saved the user message and displayed “I could not reach the assistant service… Failed to connect to /10.0.2.2:4242.” | `pass7-chat-offline.png` |
| Long chat history | FAILED. A 120-message QA session loaded the latest 60 and showed “Load older messages,” but the control was non-clickable and repeated taps did nothing. | `pass7-long-chat3.png`; `pass7-long-chat5.png`; `pass7-longchat-uiautomator.xml`; BUG-033 |

## Not Executed

- Offline photo estimation error path.
- Reconnect/provider-timeout/fallback and slow-network timing.
- Background/foreground across midnight.
- Very large food/calendar datasets and large exports.
- Memory/CPU/ANR measurement.

## Long-History Result

The pagination defect is material for long-term use: history is stored, but older messages are unreachable in the UI once a session exceeds 60 messages. The QA session was removed after evidence capture; baseline counts returned to 14 sessions/16 messages.

## Observations / Risks

- AI requests are synchronous from the app's perspective and have no visible cancel/retry control; a slow provider holds the loading state.
- Source-level race: switching chat sessions during an in-flight reply can reload the old session (BUG-031).
- Midnight rollover is not handled while foreground (BUG-029).
- No performance regression was observed in the small test dataset, but the dataset is not representative of long-term use.

## Assessment

Persistence and small-dataset reliability are good. Offline, long-history, and midnight performance remain material coverage gaps, not passed claims.
