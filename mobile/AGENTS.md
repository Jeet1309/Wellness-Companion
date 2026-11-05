# Mobile App

This subfolder is the Expo / React Native application. The parent project also contains a HyperFrames preview; do not modify its film files when working on the app unless explicitly asked.

- Use TypeScript and Expo Router.
- Personal records are stored locally in SQLite in the first single-user build.
- Query date-scoped, paginated records; do not load full history to render a day.
- Keep AI provider credentials on the server. Chat and photo results are proposals until the user confirms them.
- Run `npm run typecheck` after app changes.

## Layout rules

- Screen roots use `<Page header={...}>` from `src/ui.tsx`. The header is fixed above the scroll body and padded by the top safe-area inset.
- Never place buttons or interactive controls inside the scrolling body near the top. They scroll under the status bar and taps hit the system shade.
- Palette, spacing, radii, and shadows come only from `src/theme.ts`.

## Estimation rules

- MET is inferred from the exercise name (`inferMet` in `src/metrics.ts`); never ask the user for a MET value in the UI.
- Active calories are net of resting: `(MET - 1) * 3.5 * kg / 200 * minutes`. Resting energy is added separately by the Energy tab.
- BMR uses Mifflin-St Jeor and requires an explicit coefficient.
- `server/knowledge/facts-nutrition.md` and `facts-exercise-met.md` are the authoritative numbers for the models. Do not build a second food or MET table in the app.

## Test device on this machine

- Android SDK: `C:\Users\jeetg\AppData\Local\Android\Sdk`; AVD `WellnessPixel` (API 36, Pixel 7).
- Boot: `& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd WellnessPixel -no-snapshot -no-boot-anim`
- Then: `adb reverse tcp:8081 tcp:8081` and `npx expo start --android` from this folder.
- `avdmanager`/Gradle need a JDK; portable Temurin 21 lives at `C:\Users\jeetg\AppData\Local\Temp\opencode\jdk\jdk-21.0.13+9`.
- The emulator reaches the API at `http://10.0.2.2:4242`; `server/.env` with `HOST=127.0.0.1` is sufficient.
- Controls: `adb shell input tap X Y`, `screencap -p` to `/data/local/tmp` (never `/sdcard`, it pollutes the photo picker), `uiautomator dump` for exact bounds (screens 1080x2400).
- The app's DB is at `/data/data/host.exp.exponent/files/SQLite/wellness-companion.db`; `adb root` then pull it to inspect rows.
- Reproducible issues live in `../testing/` with a descriptive filename.
