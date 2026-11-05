# Building the Wellness Companion APK

The Windows long-path issue requires building from a short path copy:

`C:\wcapp`

The source of truth remains:

`C:\Users\jeetg\wellness-companion\mobile`

## Prerequisites

- JDK 17: `C:\Users\jeetg\AppData\Local\Programs\Microsoft\jdk-17.0.10.7-hotspot`
- Android SDK: `C:\Users\jeetg\AppData\Local\Android\Sdk`
- Gradle mirror: `https://repo.huaweicloud.com/gradle/gradle-9.4.1-bin.zip`
- Do **not** set `EXPO_PUBLIC_OPENCODE_API_KEY` unless the user explicitly asks for a baked key.

## Standard build

```powershell
powershell -ExecutionPolicy Bypass -File review_agent/scripts/build_apk.ps1
```

The script:

1. Syncs `mobile/app`, `mobile/src`, `package.json`, `package-lock.json`, `app.json` to `C:\wcapp`.
2. Runs `npm install --ignore-scripts` in `C:\wcapp`.
3. Runs Expo prebuild for Android if native config changed.
4. Re-applies the Gradle mirror URL.
5. Builds `assembleRelease` with JDK 17.
6. Copies the APK to `wellness-companion-YYYY-MM-DD.apk` in the project root.

Manual fallback:

```powershell
$env:JAVA_HOME = "C:\Users\jeetg\AppData\Local\Programs\Microsoft\jdk-17.0.10.7-hotspot"
$env:ANDROID_HOME = "C:\Users\jeetg\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
Remove-Item Env:EXPO_PUBLIC_OPENCODE_API_KEY -ErrorAction SilentlyContinue
cd C:\wcapp\android
.\gradlew.bat assembleRelease --no-daemon --console=plain
```

APK output:

`C:\wcapp\android\app\build\outputs\apk\release\app-release.apk`

The APK is signed with the local debug keystore, which is fine for personal installs. A Play Store release needs a dedicated keystore.
