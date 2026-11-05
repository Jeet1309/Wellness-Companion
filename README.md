# Wellness Companion

A personal, local-first wellness app: food and exercise logging, photo meal estimates, a journal, an energy view, a calendar, and an AI assistant.

## Structure

- `mobile/` — Expo / React Native app (Expo SDK 58, TypeScript, SQLite).
- `server/` — optional Express AI proxy. The app can also call OpenCode directly from Settings.
- `review_agent/` — weekly AI feedback review workflow (skill, scripts, reports).
- `testing/` — QA notes and curated preset CSVs.

## App setup

```powershell
cd mobile
npm install
npx expo start
```

See `mobile/AGENTS.md` for the emulator setup and data locations.

## AI

Open **Settings → AI service**.

- Direct mode (default): the app calls OpenCode itself; add your API key there.
- Proxy mode: run `server/` and point the app at it.

Server:

```powershell
cd server
copy .env.example .env
# fill OPENCODE_API_KEY
npm install
npm run dev
```

Do not commit `server/.env`.

## Build an APK

See `review_agent/BUILD.md`. The short-path build copy is `C:\wcapp`.

## Weekly AI review

1. In the app: **Settings → AI service → AI feedback → Export feedback pack**.
2. Put the `.zip` in `review_agent/inbox/`.
3. Open opencode in this repository and run the `wellness-companion-review` skill.
4. Review the generated report in `review_agent/reports/`, then approve changes and rebuild.

The pack contains all bad ratings, a sample of good ones, per-photo-item feedback, and raw → preset → final diagnostics.
