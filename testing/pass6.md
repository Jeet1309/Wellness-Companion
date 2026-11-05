# Pass 6 - Local Data, Privacy, and Service Security

Date: 2026-11-02  
Status: PARTIAL (local/owned environment only; no destructive attacks)

## SQLite and Local Data

- Database opened read-only for inspection; emulator `sqlite3 -readonly` used for evidence.
- `PRAGMA user_version=1`; WAL and foreign keys enabled by initialization.
- Calendar recurrence parent + exception rows were created, edited, cancelled, and deleted through the app. Deleting the parent left 0 exceptions, confirming `ON DELETE CASCADE` behavior.
- QA chat sessions/messages were created, survived a force-stop/reopen, then removed by exact session ID. Final counts returned to 14 sessions/16 messages.
- Existing personal food, exercise, event, profile, and chat records were preserved; the only profile change made during testing (BMR method) was restored to `male` via a targeted update.
- No schema migration exists beyond version 1; no backup/recovery mechanism beyond manual JSON export.

## AI Service

Executed against the local owned service only:

| Case | Result |
|---|---|
| `POST /api/chat` with empty `userMessage` | 400 `Invalid chat request.` |
| `POST /api/meal-estimate` with non-data-URL | 400 `Invalid meal image request.` |
| `GET /health` | 200; CORS `Access-Control-Allow-Origin: *` |
| Loopback access | `/api` auth bypass active when `HOST=127.0.0.1`/`localhost`; intended for local use, not safe for public exposure. |
| Bearer-token configuration | Source requires token only for non-loopback host; mobile `EXPO_PUBLIC_API_TOKEN` is bundled client configuration, not a durable secret. |
| Request bounds | Chat message max 3,000 chars; image data URL max 10.5 MB; JSON body max 12 MB; model timeout 45s. |
| Training-gated providers | `OPENCODE_ALLOW_TRAINING_MODELS=true` locally; UI discloses that Iceman/Muse may train. No separate in-app opt-in. See BUG-017. |
| Sensitive data | Source sends bounded chat context (foods, exercise, nutrition days, upcoming calendar, recent messages) and photos for analysis; profile age/height/weight are not in the chat payload. No server record persistence endpoint was found. |
| Export | PASSED (launch). “Export my data” opened the Android share sheet with a JSON text payload; export source includes profile, foods, exercises, catalog, events, exceptions, sessions, and messages. Full JSON was not copied into evidence. | `pass6-export.png`; `server`/mobile export source |
| Delete cancel | PASSED. Cancel preserved baseline counts: 3 foods, 1 exercise, 1 event, 14 sessions/16 messages. | `pass6-delete-confirm.png`; read-only SQLite |
| Delete confirm | PASSED with a controlled backup. Confirmation reset profile to blank/unset, foods 0, exercises 0, events 0, chat sessions 3, messages 0, built-in exercise catalog 4. Backup was restored; ownership/permissions were corrected after restore, and the app reopened normally. | `pass6-deleted-all.png`; `pass9-recovered.png`; read-only SQLite |

## Test-Environment Note

Restoring the SQLite backup with `adb push` initially changed file ownership, causing a read-only database render error. Ownership was restored to `u0_a216:u0_a216` with mode 600, and the app recovered. This was a test-environment restore mistake, not an application defect.

## Risks / Gaps

- Unrestricted CORS plus loopback bypass is acceptable only for a local single-user deployment; public exposure would need TLS, auth, origin allowlist, and rate limiting.
- Server logs usage metadata/model failures; no evidence of image retention by the app server, but provider retention/training policy cannot be verified from the client.
- No rate limiting/queue; repeated requests can hit provider limits.
- No destructive public-network testing was performed.

## Assessment

Local data integrity and cascade behavior passed the tested cases. The main privacy concern is the deliberate training-model enablement and the absence of a separate opt-in; the main deployment concern is that the current CORS/auth posture is local-only by design.
