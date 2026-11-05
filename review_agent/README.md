# Wellness Companion review agent

Weekly loop:

1. In the app: **Settings → AI service → AI feedback → Export feedback pack**.
2. Move the `.zip` into `review_agent/inbox/`.
3. Open opencode in `C:\Users\jeetg\wellness-companion`.
4. Run the `wellness-companion-review` skill.
5. The session reads the pack, writes a report in `review_agent/reports/`, applies approved changes, typechecks, and builds a new APK.

The review covers:

- all bad ratings,
- a sample of good ratings,
- if needed, unrated AI-created logs marked `inferredGood`,
- per-photo-item feedback and the raw → preset → final diff,
- 512 px photos for photo samples.

Never upload the pack or images.
