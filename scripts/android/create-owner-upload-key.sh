#!/usr/bin/env bash
# Offline owner helper to generate a PRODUCTION Google Play upload keystore.
# Run this on YOUR OWN trusted computer (NOT inside a Git repo, NOT in CI, NOT in public Drive).
set -euo pipefail

OUT_DIR="${1:-$HOME/farmer-to-world-signing-offline}"
KEYSTORE_PATH="$OUT_DIR/farmer-to-world-upload.jks"
ALIAS="ftw-upload"

# Safety check: refuse to create inside any Git repository
mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"
if git -C "$OUT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "ERROR: Refusing to create production keystore inside a Git repository: $OUT_DIR" >&2
  exit 1
fi

if [[ -e "$KEYSTORE_PATH" ]]; then
  echo "ERROR: Keystore already exists at $KEYSTORE_PATH (refusing to overwrite)." >&2
  exit 1
fi

if ! command -v keytool >/dev/null 2>&1; then
  echo "ERROR: JDK 'keytool' not found. Install Java 21 (or Android Studio JBR) first." >&2
  exit 1
fi

echo "=== Farmer-to-World Production Play Upload Key Generator ==="
echo "Output path: $KEYSTORE_PATH"
echo "Alias:       $ALIAS"
echo "You will be prompted to enter a STRONG password (stored nowhere by this script)."
echo "Back up BOTH the .jks file AND password in encrypted offline storage (e.g. password manager + encrypted USB)."
echo ""

keytool -genkeypair -v \
  -keystore "$KEYSTORE_PATH" \
  -alias "$ALIAS" \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000

chmod 600 "$KEYSTORE_PATH"

echo ""
echo "=== Public Upload Certificate Fingerprints (safe to share / register in Play Console) ==="
keytool -list -v -keystore "$KEYSTORE_PATH" -alias "$ALIAS" | grep -E "Owner:|Issuer:|Valid from:|SHA1:|SHA256:" || true

echo ""
echo "NEXT STEPS:"
echo "1. Copy $KEYSTORE_PATH to at least TWO encrypted offline backups."
echo "2. NEVER commit .jks/.keystore or passwords to Git or upload them to public Drive."
echo "3. When building the Play Store AAB locally, export:"
echo "   export ORG_GRADLE_PROJECT_FTW_UPLOAD_STORE_FILE=\"$KEYSTORE_PATH\""
echo "   export ORG_GRADLE_PROJECT_FTW_UPLOAD_KEY_ALIAS=\"$ALIAS\""
echo "   export ORG_GRADLE_PROJECT_FTW_UPLOAD_STORE_PASSWORD='<from password manager>'"
echo "   export ORG_GRADLE_PROJECT_FTW_UPLOAD_KEY_PASSWORD='<from password manager>'"
echo "   export EXPO_PUBLIC_API_BASE_URL='https://<your-live-api-domain>'"
