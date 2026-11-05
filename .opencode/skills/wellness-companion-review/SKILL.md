---
name: wellness-companion-review
description: Weekly Wellness Companion AI feedback review. Use when a feedback ZIP is in wellness-companion/review_agent/inbox and the user asks to analyze it, improve prompts/presets, and build the next APK.
---

# Wellness Companion weekly review

The full procedure lives in:

```
review_agent/SKILL.md
```

Read it first, then follow it. Work from the project root:

`C:\Users\jeetg\wellness-companion`

Key folders:

- `review_agent/inbox/` — weekly exported ZIPs
- `review_agent/reports/` — generated Markdown reports
- `review_agent/scripts/` — sync and regression helpers
- `mobile/` — Expo app
- `server/knowledge/` — source prompts

Do not upload the pack or images. Do not treat dismissals, deletions, or closed estimates as negative feedback. `inferredGood` is not an explicit thumbs-up.
