# EzPDF Reader (`com.ezwebsol.pdfreader`)

Lightweight, offline, zero-permission Android PDF reader built with Kotlin, ViewBinding, Material Design 3, and Android's built-in `PdfRenderer`.

## 1. Run in Android Studio
1. Open the `EzPDFReader` folder in **Android Studio** (Ladybug / Meerkat or newer).
2. Let Gradle sync (`compileSdk 35`, `minSdk 24`, `targetSdk 35`, JDK 17).
3. Connect an Android device (API 24+) or start an emulator and click **Run** (`Shift+F10`).

## 2. Generate a Release Keystore
Run in terminal inside `EzPDFReader/`:
```bash
keytool -genkeypair -v \
  -keystore ezpdf-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias ezpdf_key
```
Copy `keystore.properties.example` to `keystore.properties` and fill in your passwords.

## 3. Build Signed Release APK & Play Store AAB
In Android Studio (`Build > Generate Signed Bundle / APK`) or via Gradle:
```bash
# Signed Android App Bundle (.aab) for Google Play Console
./gradlew bundleRelease

# Signed Release APK (R8 minified + resource shrunk, typically ~2.1 MB)
./gradlew assembleRelease
```
Outputs:
- AAB: `app/build/outputs/bundle/release/app-release.aab`
- APK: `app/build/outputs/apk/release/app-release.apk`

## 4. Google Play Console Data Safety Form
Paste this exact declaration when completing the Data Safety section:
> **No data collected, no data shared.**
