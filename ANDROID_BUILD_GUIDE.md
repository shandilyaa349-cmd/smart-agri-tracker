# Android Build Guide — Farmer-to-World

**Last Updated:** 2026-12-27  
**Target SDK:** Android 16 (**API 36**) | **Min SDK:** Android 7.0 (**API 24**)  
**Java:** OpenJDK **21** | **Node.js:** **22**  
**Exact Versions / Build Scripts Status:** **SYNCED WITH `@mobile` (`#11`) & `@android-build` PHASE 2 (`#16`) — VERIFIED ON BASE COMMIT `f19c1de4ad0107e74589c3050e7987f9f3c2e7bd`**

---

## 1. Prerequisites & Toolchain Matrix

| Component | Exact Version (Verified in VM) | Verification Command | Notes |
|-----------|--------------------------------|----------------------|-------|
| **Java JDK** | **OpenJDK `21.0.13.0.3`** | `java -version` | Required for AGP / Gradle build. |
| **Node.js** | **`22.23.5`** | `node -v && npm -v` | Required for Expo / React Native Metro bundler. |
| **Gradle** | **`9.3.1`** (Wrapper) | `./gradlew --version` | Heap tuned via `gradle.properties`: `-Xmx3072m -XX:MaxMetaspaceSize=1024m`. |
| **Expo / React Native** | `expo@57.0.34`, `react@19.2.3`, `react-native@0.86.3` | `cat apps/mobile/package.json` | Hermes + New Arch enabled; `expo-build-properties@57.0.24` (`useLegacyPackaging: false`). |
| **AGP / Kotlin** | AGP **`8.12.0`**, Kotlin **`2.1.20`** | `cat apps/mobile/android/build.gradle` | AGP ≥ 8.5.1 satisfies 16 KB tooling requirement. |
| **Android SDK Platform** | **android-36** (API 36; `android-34`, `android-35` also present) | `sdkmanager --list_installed` | Required for Google Play submissions since Aug 31, 2026. |
| **Android Build-Tools** | **`36.0.0`** (`33.0.2`, `34.0.0`, `35.0.0` also present) | `ls $ANDROID_HOME/build-tools` | Includes `aapt2`, `zipalign`, `apksigner`. |
| **Android NDK** | **`28.2.13676358`** (pinned in `build.gradle` `ext.ndkVersion`) | `ls $ANDROID_HOME/ndk` | NDK r28 defaults to 16 KB ELF alignment. |
| **CMake** | **`3.22.1`** | `ls $ANDROID_HOME/cmake` | Needed for native RN/Expo C++ modules. |
| **bundletool** | **`1.18.3`** (`/home/antigravity/tools/bundletool.jar`, outside repo) | `java -jar ~/tools/bundletool.jar version` | Validates `.aab` and checks `PAGE_ALIGNMENT_16K`. |
| **binutils / llvm-readelf** | `readelf` or `llvm-readelf` | `command -v llvm-readelf readelf` | Checks ELF `LOAD` segment alignment on `.so` files. |

### Platform Setup Quick Notes
- **Linux (Ubuntu 24.04 — matches CI/build VM):**
  ```bash
  export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
  export ANDROID_HOME=/opt/android-sdk
  export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
  ```
- **macOS (Homebrew + Android Studio):**
  - Install Android Studio (includes SDK Manager + bundled JBR 21), `brew install node@22 temurin@21`.
  - `export ANDROID_HOME="$HOME/Library/Android/sdk"`
  - `export JAVA_HOME="$(/usr/libexec/java_home -v 21)"`
- **Windows (PowerShell + Android Studio):**
  - Install Android Studio + Node.js 22 LTS + Temurin JDK 21.
  - Set `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk` and `JAVA_HOME` to JDK 21 in System Environment Variables.
  - Run Gradle via `.\gradlew.bat` (or Git Bash / WSL2 to run `/scripts/android/*.sh`).
- **Android Studio:**
  - After running `npx expo prebuild --platform android`, open `apps/mobile/android/` directly in Android Studio.
  - Set **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK** to **Java 21**.
  - Use **SDK Manager** to install Android 16 (API 36), Build-Tools, NDK, and CMake.

---

## 2. Environment Variables (Zero Secrets in Git!)

For a **release** build targeting a live HTTPS backend:
```bash
export EXPO_PUBLIC_API_BASE_URL="https://api.<your-owner-domain>"
```
> [!WARNING]
> **Release Localhost Guard:** Release builds (`__DEV__ === false`) refuse to silently connect to `http://localhost`, `127.0.0.1`, or private LAN IPs. Always configure a valid `https://` API URL for Play Console / tester builds.

---

## 3. Signing Setup — STRICTLY OUTSIDE GIT

> [!CAUTION]
> **NEVER commit `*.jks`, `*.keystore`, passwords, or `key.properties` to Git!**

### A. Local Test Key (Development / CI Smoke ONLY — NOT for Play Store!)
Use the repository helper script to generate an ephemeral local-test keystore outside the repo (e.g., `~/.android/ftw-local-test-upload.keystore`):
```bash
./scripts/android/generate-test-keystore.sh
```
Artifacts signed with this key are **LOCAL TEST ONLY** and must **never** be uploaded to Google Play.

### B. Owner Production Play Upload Key (Aman Shandilya Only)
On your own secure machine (NOT in a shared/cloud dev VM):
```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore "$HOME/.android/ftw-play-upload.jks" \
  -alias ftw-upload \
  -keyalg RSA -keysize 4096 -validity 9125
```
1. Store the `.jks` file and passwords in an **encrypted password manager** + **offline encrypted backup**.
2. Export the public certificate (safe to upload to Play Console if ever needed for upload key reset):
   ```bash
   keytool -export -rfc \
     -keystore "$HOME/.android/ftw-play-upload.jks" \
     -alias ftw-upload \
     -file "$HOME/.android/ftw-upload-cert.pem"
   ```
3. Provide signing credentials at build time via environment variables (`ORG_GRADLE_PROJECT_FTW_UPLOAD_*` consumed by `apps/mobile/android/app/build.gradle`) or an untracked `~/.gradle/gradle.properties` (never committed).

---

## 4. Reproducible Build Commands

```bash
# 1. Install dependencies & run TypeScript/unit checks
cd apps/mobile
npm ci
npm run typecheck
npm test
npm run config:json > /dev/null

# 2. Generate native Android project (already generated in repo with NDK 28.2.13676358 pinned)
npx expo prebuild --platform android --no-install

# 3. Build standalone JS-bundled APK & signed AAB using repo script
cd ../..
./scripts/android/build-local-android.sh
```

> **Maven Central Rate-Limit Note:** If `repo.maven.apache.org` returns HTTP 429 on shared NAT IPs, configure Google's official Maven Central mirror outside the repo (e.g., `~/.gradle/init.d/maven-central-mirror.gradle` pointing to `https://maven-central.storage-download.googleapis.com/maven2/`). Do **not** commit mirror hacks into `build.gradle`.

---

## 5. Mandatory Verification Checks (API 36, 16 KB Page-Size, Signatures, Checksums)

### 1. Package, SDK Levels, Permissions & ABIs (`aapt2`)
```bash
$ANDROID_HOME/build-tools/<version>/aapt2 dump badging <path-to-apk>
```
Confirm:
- `package: name='com.farmertoworld.marketplace' versionCode='1' versionName='0.1.0'`
- `sdkVersion:'24'` and `targetSdkVersion:'36'`
- Minimal permissions only (`INTERNET`, `ACCESS_NETWORK_STATE` — verify no contacts/SMS/call-log/location/broad-storage!)

### 2. 16 KB Page-Size Compatibility Verification
Starting **February 1, 2027**, Google Play blocks app updates targeting API 35+ without 16 KB page-size support on 64-bit devices (`arm64-v8a`, `x86_64`).
```bash
./scripts/android/verify-apk-16kb.sh <path-to-apk>
```
Must confirm:
- `zipalign -c -P 16 -v 4 <apk>` passes.
- Every `.so` inside `lib/arm64-v8a/` and `lib/x86_64/` has ELF `LOAD` segment alignment ≥ `0x4000` (16384 bytes) and compliant `GNU_RELRO` alignment.
- For `.aab`: `bundletool dump config --bundle=<aab>` shows `PAGE_ALIGNMENT_16K`.

### 3. AAB Validation, Signature & SHA-256 Checksums
```bash
./scripts/android/verify-aab.sh <path-to-aab>
apksigner verify --print-certs <path-to-apk>
sha256sum <path-to-apk> <path-to-aab>
```
Confirm JS bundle (`assets/index.android.bundle`) is embedded inside the standalone APK so it runs without Metro.

### 4. Real-Device / 16 KB Emulator Smoke Script
Once a physical Android device or 16 KB emulator is attached via `adb`:
```bash
./scripts/android/run-device-smoke.sh release-pack/v0.1.0-alpha.2/farmer-to-world-v0.1.0-alpha.2-test.apk
```
Checks `adb devices`, `getconf PAGE_SIZE`, installs the APK, dumps package/permissions, captures `am start -W` cold-start timing, records `dumpsys meminfo` (Feb 15, 2027 Play memory baseline), and scans `logcat` for `FATAL EXCEPTION`/`ANR`/`SIGSEGV`/16 KB compatibility warnings.

---

## 6. Common Troubleshooting

| Issue | Likely Cause | Fix |
|-------|--------------|-----|
| `Unsupported class file major version` or Gradle Java error | Wrong `JAVA_HOME` (Java 17/25 instead of Java 21) | Set `JAVA_HOME` to OpenJDK 21 and restart Gradle daemon (`./gradlew --stop`). |
| `SDK location not found` | Missing `ANDROID_HOME` or `local.properties` | Export `ANDROID_HOME` or set `sdk.dir=<path>` in untracked `apps/mobile/android/local.properties`. |
| `16 KB alignment failed` on `.so` library | NDK < r28 without 16 KB linker flags, or old native npm dependency | Upgrade to NDK r28+, AGP ≥ 8.5.1, or pass `-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`; replace offending native dependency. |
| App shows API Configuration Notice on launch | `EXPO_PUBLIC_API_BASE_URL` unset or points to `localhost`/private IP in release build | Set `EXPO_PUBLIC_API_BASE_URL` to a reachable `https://` backend before bundling/building. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Installed APK signed with different key (e.g. local test key vs owner Play key) | Uninstall old app from device before installing newly signed build. |
| Out of memory during Gradle / CMake build | Insufficient heap on build machine | Adjust `org.gradle.jvmargs=-Xmx4g` or limit parallel CMake workers. |
| Prebuild/NDK version mismatch | Cached Expo template or stale build folders | Run `./gradlew clean`, check `expo-build-properties` config, and verify installed NDK/CMake versions. |
