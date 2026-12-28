#!/usr/bin/env bash
set -euo pipefail

# Generates an EPHEMERAL LOCAL TEST upload keystore OUTSIDE the git repository.
# DO NOT use this key to upload production builds to Google Play Store.
# For Play Store submission, the owner must generate and safely back up their
# own upload keystore offline (or in a password manager / encrypted vault).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

KEYSTORE_PATH="${FTW_KEYSTORE_PATH:-${HOME}/.android/ftw-local-test-upload.keystore}"
KEY_ALIAS="${FTW_KEY_ALIAS:-ftw-local-test-upload}"
VALIDITY_DAYS="${FTW_KEY_VALIDITY_DAYS:-365}"
FORCE=0

usage() {
  cat <<EOF
Usage: $(basename "$0") [--path <keystore-path>] [--alias <key-alias>] [--validity <days>] [--force]

Creates a local-only PKCS12 upload keystore OUTSIDE the git repository for
testing signed release APK/AAB builds.

WARNING:
  This generates a LOCAL TEST KEY ONLY. It MUST NOT be used as the owner's
  real Google Play upload key and MUST NEVER be committed to Git.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --path) KEYSTORE_PATH="$2"; shift 2 ;;
    --alias) KEY_ALIAS="$2"; shift 2 ;;
    --validity) VALIDITY_DAYS="$2"; shift 2 ;;
    --force) FORCE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "ERROR: Unknown argument: $1" >&2; usage; exit 2 ;;
  esac
done

# Resolve absolute path and refuse anything inside the repository.
KEYSTORE_DIR="$(mkdir -p "$(dirname "${KEYSTORE_PATH}")" && cd "$(dirname "${KEYSTORE_PATH}")" && pwd)"
KEYSTORE_ABS="${KEYSTORE_DIR}/$(basename "${KEYSTORE_PATH}")"
REPO_ABS="$(cd "${REPO_ROOT}" && pwd)"

if [[ "${KEYSTORE_ABS}" == "${REPO_ABS}"/* ]]; then
  echo "ERROR: Refusing to create keystore inside git repository (${REPO_ABS})." >&2
  echo "Choose a path outside the repo, e.g. ${HOME}/.android/ftw-local-test-upload.keystore" >&2
  exit 1
fi

META_FILE="${KEYSTORE_ABS}.meta.env"

if [[ -f "${KEYSTORE_ABS}" && "${FORCE}" -ne 1 ]]; then
  echo "Keystore already exists at: ${KEYSTORE_ABS}"
  echo "Use --force to overwrite (existing metadata file: ${META_FILE})."
  keytool -list -v -keystore "${KEYSTORE_ABS}" -storepass "$(grep -E '^FTW_KEYSTORE_PASSWORD=' "${META_FILE}" 2>/dev/null | cut -d= -f2- | tr -d "'\"")" 2>/dev/null \
    | grep -E 'Alias name:|Valid from:|SHA256:' || true
  exit 0
fi

command -v keytool >/dev/null 2>&1 || { echo "ERROR: keytool not found on PATH." >&2; exit 1; }

if [[ -n "${FTW_KEYSTORE_PASSWORD:-}" ]]; then
  STORE_PASS="${FTW_KEYSTORE_PASSWORD}"
else
  if command -v openssl >/dev/null 2>&1; then
    STORE_PASS="$(openssl rand -hex 20)"
  else
    STORE_PASS="$(python3 -c 'import secrets; print(secrets.token_hex(20))')"
  fi
fi

KEY_PASS="${FTW_KEY_PASSWORD:-${STORE_PASS}}"

chmod 700 "${KEYSTORE_DIR}"
rm -f "${KEYSTORE_ABS}" "${META_FILE}"

echo "================================================================="
echo "WARNING: Generating LOCAL TEST KEY — NOT FOR GOOGLE PLAY UPLOAD"
echo "Keystore path : ${KEYSTORE_ABS}"
echo "Key alias     : ${KEY_ALIAS}"
echo "Validity      : ${VALIDITY_DAYS} days"
echo "Metadata file : ${META_FILE} (chmod 600, outside repo)"
echo "================================================================="

keytool -genkeypair \
  -v \
  -keystore "${KEYSTORE_ABS}" \
  -storetype PKCS12 \
  -alias "${KEY_ALIAS}" \
  -keyalg RSA \
  -keysize 2048 \
  -validity "${VALIDITY_DAYS}" \
  -storepass "${STORE_PASS}" \
  -keypass "${KEY_PASS}" \
  -dname "CN=Farmer-to-World LOCAL TEST ONLY, OU=Local Dev Build, O=NOT FOR PLAY STORE, L=Local, ST=NA, C=IN"

chmod 600 "${KEYSTORE_ABS}"

cat > "${META_FILE}" <<EOF
# LOCAL TEST SIGNING KEY METADATA — DO NOT COMMIT OR USE FOR PLAY STORE
FTW_KEYSTORE_TYPE=LOCAL_TEST_ONLY
FTW_KEYSTORE_PATH='${KEYSTORE_ABS}'
FTW_KEY_ALIAS='${KEY_ALIAS}'
FTW_KEYSTORE_PASSWORD='${STORE_PASS}'
FTW_KEY_PASSWORD='${KEY_PASS}'
EOF
chmod 600 "${META_FILE}"

echo ""
echo "Generated local test keystore successfully."
echo "Public certificate fingerprint (safe to record in verification logs):"
keytool -list -v -keystore "${KEYSTORE_ABS}" -storepass "${STORE_PASS}" -alias "${KEY_ALIAS}" \
  | grep -E 'Alias name:|Owner:|Issuer:|Valid from:|SHA1:|SHA256:'
echo ""
echo "REMINDER: Never commit ${KEYSTORE_ABS} or ${META_FILE} to Git."
