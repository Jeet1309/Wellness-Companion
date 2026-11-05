$ErrorActionPreference = "Stop"
$project = "C:\Users\jeetg\wellness-companion"
$source = Join-Path $project "mobile"
$buildRoot = "C:\wcapp"
$jdk = "C:\Users\jeetg\AppData\Local\Programs\Microsoft\jdk-17.0.10.7-hotspot"
$sdk = "C:\Users\jeetg\AppData\Local\Android\Sdk"

if (-not (Test-Path $buildRoot)) {
  New-Item -ItemType Directory -Path $buildRoot | Out-Null
  robocopy $source $buildRoot /E /NFL /NDL /NJH /NJS /NP /XD "$source\android\build" "$source\android\.gradle" "$source\.expo" "$source\dist" | Out-Null
}

robocopy "$source\app" "$buildRoot\app" /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
robocopy "$source\src" "$buildRoot\src" /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
Copy-Item "$source\package.json" "$buildRoot\package.json" -Force
Copy-Item "$source\package-lock.json" "$buildRoot\package-lock.json" -Force
Copy-Item "$source\app.json" "$buildRoot\app.json" -Force

Push-Location $buildRoot
npm install --ignore-scripts
Pop-Location

Push-Location $buildRoot
npx expo prebuild --platform android --no-install
Pop-Location

$wrapper = Join-Path $buildRoot "android\gradle\wrapper\gradle-wrapper.properties"
(Get-Content $wrapper -Raw).Replace(
  "https\://services.gradle.org/distributions/gradle-9.4.1-bin.zip",
  "https\://repo.huaweicloud.com/gradle/gradle-9.4.1-bin.zip"
) | Set-Content $wrapper -Encoding ASCII

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
Remove-Item Env:EXPO_PUBLIC_OPENCODE_API_KEY -ErrorAction SilentlyContinue

$log = Join-Path $env:TEMP "wellness-build.log"
Push-Location (Join-Path $buildRoot "android")
& .\gradlew.bat assembleRelease --no-daemon --console=plain *> $log
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) {
  Get-Content $log -Tail 60
  throw "Gradle build failed with exit code $code"
}

$apk = Join-Path $buildRoot "android\app\build\outputs\apk\release\app-release.apk"
$stamp = Get-Date -Format "yyyy-MM-dd"
$dest = Join-Path $project "wellness-companion-$stamp.apk"
Copy-Item $apk $dest -Force
Write-Output "APK: $dest"
Write-Output ("SizeMB: " + [math]::Round((Get-Item $dest).Length / 1MB, 1))
