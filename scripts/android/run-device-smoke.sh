#!/usr/bin/env bash
set -euo pipefail

# Reproducible real-device / 16 KB Android emulator smoke test script for Farmer-to-World.
# Checks:
#   1. adb availability & connected device/emulator status (reports kernel page size via getconf PAGE_SIZE)
#   2. Installs APK (with --reinstall / -r)
#   3. Verifies installed package name, versionCode/versionName, requested/granted permissions
#   4. Launches MainActivity via `am start -W` and records cold-start timing
#   5. Captures `adb shell dumpsys meminfo <pkg>` (for Feb 15, 2027 Play memory threshold baseline)
#   6. Captures `adb logcat -d` and flags any FATAL EXCEPTION / ANR / SIGSEGV / 16 KB compat warnings
#
# Ref: https://developer.android.com/guide/practices/page-sizes
# Ref: https://support.google.com/googleplay/android-developer/answer/17492799

APK_PATH="release-pack/v0.1.0-alpha.2/farmer-to-world-v0.1.0-alpha.2-test.apk"
PKG_NAME="com.farmertoworld.marketplace"
ACTIVITY=".MainActivity"
OUT_DIR="release-pack/device-smoke-$(date -u +%Y%m%dT%H%M%SZ)"
SKIP_INSTALL=0
WAIT_SECS=5

usage() {
  cat <<EOF
Usage: $(basename "$0") [--apk <path>] [--package <pkg>] [--out-dir <dir>] [--wait <sec>] [--skip-install]

Runs an automated smoke check on a connected Android device or 16 KB emulator:
  - Checks adb & device page size (getconf PAGE_SIZE)
  - Installs APK (unless --skip-install)
  - Measures cold start timing (am start -W)
  - Captures dumpsys package / permissions & dumpsys meminfo
  - Scans logcat for FATAL EXCEPTION, ANR, SIGSEGV, and 16 KB backcompat warnings
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apk) APK_PATH="$2"; shift 2 ;;
    --package) PKG_NAME="$2"; shift 2 ;;
    --activity) ACTIVITY="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --wait) WAIT_SECS="$2"; shift 2 ;;
    --skip-install) SKIP_INSTALL=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "ERROR: Unknown argument: $1" >&2; usage; exit 2 ;;
  esac
done

if ! command -v adb >/dev/null 2>&1; then
  echo "ERROR: adb not found on PATH. Install Android SDK platform-tools." >&2
  exit 1
fi

echo "=== Checking adb devices ==="
DEVICES_OUT="$(adb devices -l)"
echo "${DEVICES_OUT}"
ONLINE_COUNT="$(echo "${DEVICES_OUT}" | awk 'NR>1 && $2=="device" {c++} END {print c+0}')"
if [[ "${ONLINE_COUNT}" -eq 0 ]]; then
  echo "BLOCKED: No online Android device or emulator detected via adb." >&2
  echo "Connect a USB device (USB debugging enabled) or start an Android 15/16 16 KB emulator first." >&2
  exit 2
fi

mkdir -p "${OUT_DIR}"
echo "Outputs will be saved to: ${OUT_DIR}"

echo ""
echo "=== [1/6] Device metadata & memory page size ==="
{
  echo "device_model=$(adb shell getprop ro.product.model | tr -d '\r')"
  echo "manufacturer=$(adb shell getprop ro.product.manufacturer | tr -d '\r')"
  echo "android_release=$(adb shell getprop ro.build.version.release | tr -d '\r')"
  echo "api_level=$(adb shell getprop ro.build.version.sdk | tr -d '\r')"
  echo "cpu_abi=$(adb shell getprop ro.product.cpu.abi | tr -d '\r')"
  echo "page_size_bytes=$(adb shell getconf PAGE_SIZE | tr -d '\r')"
  echo "compat_16kb_prop=$(adb shell getprop bionic.linker.16kb.app_compat.enabled | tr -d '\r')"
} | tee "${OUT_DIR}/device-info.txt"

PAGE_SZ="$(grep '^page_size_bytes=' "${OUT_DIR}/device-info.txt" | cut -d= -f2)"
if [[ "${PAGE_SZ}" == "16384" ]]; then
  echo "PASS: Running on a 16 KB page-size kernel (${PAGE_SZ} bytes)."
else
  echo "INFO: Running on ${PAGE_SZ}-byte page-size kernel (run on a 16384-byte emulator/device for full 16 KB runtime test)."
fi

echo ""
echo "=== [2/6] Install APK ==="
if [[ "${SKIP_INSTALL}" -eq 0 ]]; then
  if [[ ! -f "${APK_PATH}" ]]; then
    echo "ERROR: APK not found: ${APK_PATH}" >&2
    exit 1
  fi
  adb install -r "${APK_PATH}" | tee "${OUT_DIR}/install.log"
else
  echo "Skipping install (--skip-install)."
fi

echo ""
echo "=== [3/6] Package & permission inspection ==="
adb shell dumpsys package "${PKG_NAME}" > "${OUT_DIR}/dumpsys-package.txt"
grep -E 'versionCode=|versionName=|minSdk=|targetSdk=|requested permissions:|runtime permissions:|android\.permission\.' \
  "${OUT_DIR}/dumpsys-package.txt" | head -n 50 | tee "${OUT_DIR}/permissions-summary.txt"

echo ""
echo "=== [4/6] Cold-start launch timing (am start -W) ==="
adb shell am force-stop "${PKG_NAME}"
adb logcat -c || true
adb shell am start -W -n "${PKG_NAME}/${ACTIVITY}" | tee "${OUT_DIR}/startup-timing.txt"
echo "Waiting ${WAIT_SECS}s for app settle..."
sleep "${WAIT_SECS}"

echo ""
echo "=== [5/6] Memory baseline (dumpsys meminfo) ==="
adb shell dumpsys meminfo "${PKG_NAME}" | tee "${OUT_DIR}/meminfo.txt"
grep -E 'TOTAL PSS:|TOTAL RSS:|TOTAL SWAP|Java Heap:|Native Heap:|Graphics:|Code:|Stack:' \
  "${OUT_DIR}/meminfo.txt" | head -n 20 || true

echo ""
echo "=== [6/6] Crash / ANR / 16 KB compat logcat scan ==="
adb logcat -d -v time > "${OUT_DIR}/logcat-full.txt"
FAIL=0
if grep -E 'FATAL EXCEPTION|ANR in |SIGSEGV|Fatal signal|page size compat' "${OUT_DIR}/logcat-full.txt" > "${OUT_DIR}/logcat-issues.txt"; then
  echo "WARN/FAIL: Detected crash, ANR, or 16 KB compat warning lines in logcat:"
  head -n 40 "${OUT_DIR}/logcat-issues.txt"
  if grep -Eq "FATAL EXCEPTION|ANR in ${PKG_NAME}|Fatal signal|SIGSEGV" "${OUT_DIR}/logcat-issues.txt"; then
    FAIL=1
  fi
else
  echo "PASS: No FATAL EXCEPTION, ANR, SIGSEGV, or 16 KB compat warnings found in logcat."
fi

echo ""
echo "Done. Smoke test artifacts saved to: ${OUT_DIR}"
if [[ "${FAIL}" -ne 0 ]]; then
  echo "RESULT: FAIL"
  exit 1
fi
echo "RESULT: PASS"
