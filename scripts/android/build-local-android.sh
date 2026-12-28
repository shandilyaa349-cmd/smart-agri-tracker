#!/usr/bin/env bash
set -euo pipefail

# Reproducible local Android build script for Farmer-to-World (/apps/mobile).
# Builds a standalone JS-bundled release APK (no Metro required) and/or a
# signed release AAB, verifies both, and records checksums.
#
# Signing credentials MUST live outside the git repository and be supplied via
# environment variables (or FTW_SIGNING_ENV pointing to an outside-repo file).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
MOBILE_DIR="${REPO_ROOT}/apps/mobile"
MODE="all"
SKIP_PREBUILD=0
RELEASE_DIR="${REPO_ROOT}/release-pack/local-build"
REQUIRE_HTTPS_API_URL="${REQUIRE_HTTPS_API_URL:-0}"

usage() {
  cat <<EOF
Usage: $(basename "$0") [--mode all|apk|aab|debug-apk] [--skip-prebuild] [--release-dir <dir>]

Environment variables:
  ANDROID_HOME             Android SDK path (default: /opt/android-sdk)
  FTW_SIGNING_ENV          Path to outside-repo signing env file
                           (default if present: ~/.android/ftw-local-test-upload.keystore.meta.env)
  FTW_KEYSTORE_PATH        Path to keystore OUTSIDE the repo
  FTW_KEY_ALIAS            Key alias
  FTW_KEYSTORE_PASSWORD    Keystore password
  FTW_KEY_PASSWORD         Key password (defaults to FTW_KEYSTORE_PASSWORD)
  EXPO_PUBLIC_API_BASE_URL HTTPS API URL for production builds
  REQUIRE_HTTPS_API_URL=1  Fail if EXPO_PUBLIC_API_BASE_URL is unset, http://, localhost, or private IP
  BUNDLETOOL_JAR           Path to bundletool JAR (default: /home/antigravity/tools/bundletool.jar)
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode) MODE="$2"; shift 2 ;;
    --skip-prebuild) SKIP_PREBUILD=1; shift ;;
    --release-dir) RELEASE_DIR="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "ERROR: Unknown argument: $1" >&2; usage; exit 2 ;;
  esac
done

export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
export ANDROID_SDK_ROOT="${ANDROID_HOME}"

if [[ ! -d "${MOBILE_DIR}" ]]; then
  echo "ERROR: Mobile workspace not found at ${MOBILE_DIR}" >&2
  exit 1
fi

# Validate EXPO_PUBLIC_API_BASE_URL when strict release guard is enabled
API_URL="${EXPO_PUBLIC_API_BASE_URL:-}"
if [[ "${REQUIRE_HTTPS_API_URL}" == "1" ]]; then
  if [[ -z "${API_URL}" ]]; then
    echo "ERROR: REQUIRE_HTTPS_API_URL=1 but EXPO_PUBLIC_API_BASE_URL is empty." >&2
    exit 1
  fi
  if [[ ! "${API_URL}" =~ ^https:// ]] || [[ "${API_URL}" =~ (localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.) ]]; then
    echo "ERROR: Invalid production EXPO_PUBLIC_API_BASE_URL: ${API_URL} (must be public https://)" >&2
    exit 1
  fi
elif [[ -z "${API_URL}" ]]; then
  echo "WARN: EXPO_PUBLIC_API_BASE_URL is unset. Release build will show the API Configuration Notice rather than silently calling localhost."
fi

# Load signing env file if present and outside repo
DEFAULT_ENV="${HOME}/.android/ftw-local-test-upload.keystore.meta.env"
SIGNING_ENV="${FTW_SIGNING_ENV:-${DEFAULT_ENV}}"
if [[ -z "${FTW_KEYSTORE_PATH:-}" && -f "${SIGNING_ENV}" ]]; then
  # shellcheck disable=SC1090
  source "${SIGNING_ENV}"
fi

# Safety check: refuse keystores inside repo
if [[ -n "${FTW_KEYSTORE_PATH:-}" ]]; then
  KS_ABS="$(cd "$(dirname "${FTW_KEYSTORE_PATH}")" && pwd)/$(basename "${FTW_KEYSTORE_PATH}")"
  REPO_ABS="$(cd "${REPO_ROOT}" && pwd)"
  if [[ "${KS_ABS}" == "${REPO_ABS}"/* ]]; then
    echo "ERROR: Refusing to sign with a keystore inside the git repository: ${KS_ABS}" >&2
    exit 1
  fi
  if [[ ! -f "${KS_ABS}" ]]; then
    echo "ERROR: Keystore file not found: ${KS_ABS}" >&2
    exit 1
  fi
  # Export via ORG_GRADLE_PROJECT_* env vars so passwords never appear on CLI
  export ORG_GRADLE_PROJECT_FTW_UPLOAD_STORE_FILE="${KS_ABS}"
  export ORG_GRADLE_PROJECT_FTW_UPLOAD_KEY_ALIAS="${FTW_KEY_ALIAS:-}"
  export ORG_GRADLE_PROJECT_FTW_UPLOAD_STORE_PASSWORD="${FTW_KEYSTORE_PASSWORD:-}"
  export ORG_GRADLE_PROJECT_FTW_UPLOAD_KEY_PASSWORD="${FTW_KEY_PASSWORD:-${FTW_KEYSTORE_PASSWORD:-}}"
  echo "Signing key loaded from outside repo: ${KS_ABS} (type: ${FTW_KEYSTORE_TYPE:-UNSPECIFIED})"
else
  if [[ "${MODE}" == "aab" || "${MODE}" == "all" ]]; then
    echo "ERROR: No signing keystore configured for release AAB build." >&2
    echo "Run scripts/android/generate-test-keystore.sh for a local test key, or export FTW_KEYSTORE_*." >&2
    exit 1
  fi
fi

mkdir -p "${RELEASE_DIR}"
LOGS_DIR="${RELEASE_DIR}/logs"
mkdir -p "${LOGS_DIR}"

echo "=== Toolchain ==="
java -version 2>&1 | head -n 1
echo "node: $(node -v) | npm: $(npm -v)"
echo "ANDROID_HOME: ${ANDROID_HOME}"
echo "GIT_COMMIT  : $(git -C "${REPO_ROOT}" rev-parse HEAD 2>/dev/null || echo 'uncommitted')"

if [[ "${SKIP_PREBUILD}" -ne 1 ]]; then
  echo "--- Running expo prebuild (android) ---"
  (
    cd "${MOBILE_DIR}"
    npx expo prebuild --platform android --no-install
  ) 2>&1 | tee "${LOGS_DIR}/expo-prebuild.log"
fi

if [[ ! -f "${MOBILE_DIR}/android/gradlew" ]]; then
  echo "ERROR: ${MOBILE_DIR}/android/gradlew not found." >&2
  exit 1
fi

chmod +x "${MOBILE_DIR}/android/gradlew"

run_gradle() {
  local task="$1"
  local logfile="$2"
  echo "--- Gradle: ${task} ---"
  (
    cd "${MOBILE_DIR}/android"
    ./gradlew "${task}" --no-daemon --stacktrace
  ) 2>&1 | tee "${logfile}"
}

if [[ "${MODE}" == "debug-apk" || "${MODE}" == "all" ]]; then
  if [[ "${MODE}" == "debug-apk" ]]; then
    run_gradle ":app:assembleDebug" "${LOGS_DIR}/gradle-assembleDebug.log"
    cp -f "${MOBILE_DIR}/android/app/build/outputs/apk/debug/app-debug.apk" "${RELEASE_DIR}/farmer-to-world-debug.apk"
  fi
fi

if [[ "${MODE}" == "apk" || "${MODE}" == "all" ]]; then
  run_gradle ":app:assembleRelease" "${LOGS_DIR}/gradle-assembleRelease.log"
  APK_SRC="${MOBILE_DIR}/android/app/build/outputs/apk/release/app-release.apk"
  if [[ ! -f "${APK_SRC}" ]]; then
    echo "ERROR: Expected release APK not produced: ${APK_SRC}" >&2
    exit 1
  fi
  cp -f "${APK_SRC}" "${RELEASE_DIR}/farmer-to-world-release-test.apk"
  "${SCRIPT_DIR}/verify-apk-16kb.sh" "${RELEASE_DIR}/farmer-to-world-release-test.apk" \
    2>&1 | tee "${LOGS_DIR}/verify-apk-16kb.log"
fi

if [[ "${MODE}" == "aab" || "${MODE}" == "all" ]]; then
  run_gradle ":app:bundleRelease" "${LOGS_DIR}/gradle-bundleRelease.log"
  AAB_SRC="${MOBILE_DIR}/android/app/build/outputs/bundle/release/app-release.aab"
  if [[ ! -f "${AAB_SRC}" ]]; then
    echo "ERROR: Expected release AAB not produced: ${AAB_SRC}" >&2
    exit 1
  fi
  cp -f "${AAB_SRC}" "${RELEASE_DIR}/farmer-to-world-release-local-test-signed.aab"
  "${SCRIPT_DIR}/verify-aab.sh" "${RELEASE_DIR}/farmer-to-world-release-local-test-signed.aab" \
    2>&1 | tee "${LOGS_DIR}/verify-aab.log"
fi

echo "--- Recording SHA256SUMS ---"
(
  cd "${RELEASE_DIR}"
  find . -maxdepth 1 -type f \( -name '*.apk' -o -name '*.aab' \) -print0 | sort -z | xargs -0 -r sha256sum > SHA256SUMS
)
cat "${RELEASE_DIR}/SHA256SUMS"
echo "Done. Outputs in: ${RELEASE_DIR}"
