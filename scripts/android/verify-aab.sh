#!/usr/bin/env bash
set -euo pipefail

# Verifies an Android App Bundle (.aab):
#   1. bundletool validate --bundle=<aab>
#   2. bundletool dump config (checks PAGE_ALIGNMENT_16K)
#   3. bundletool dump manifest (package, versionCode, versionName, SDKs, permissions)
#   4. Signature & certificate SHA-256 fingerprint via jarsigner/keytool
#   5. 64-bit .so ELF PT_LOAD (>= 0x4000) & GNU_RELRO 16 KB alignment check
#   6. SHA-256 checksum & size

AAB_PATH=""
BUNDLETOOL_JAR="${BUNDLETOOL_JAR:-/home/antigravity/tools/bundletool.jar}"
CHECKSUM_OUT=""

usage() {
  cat <<EOF
Usage: $(basename "$0") <path-to-aab> [--bundletool <jar>] [--checksums <file>]
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --bundletool) BUNDLETOOL_JAR="$2"; shift 2 ;;
    --checksums) CHECKSUM_OUT="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "ERROR: Unknown option: $1" >&2; usage; exit 2 ;;
    *) AAB_PATH="$1"; shift ;;
  esac
done

if [[ -z "${AAB_PATH}" || ! -f "${AAB_PATH}" ]]; then
  echo "ERROR: AAB file not found: ${AAB_PATH}" >&2
  exit 1
fi

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
find_readelf() {
  local cand
  if [[ -d "${SDK_ROOT}/ndk" ]]; then
    cand="$(find "${SDK_ROOT}/ndk" -path '*/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf' -type f | sort -V | tail -n 1 || true)"
    if [[ -n "${cand}" && -x "${cand}" ]]; then
      echo "${cand}"
      return 0
    fi
  fi
  command -v llvm-readelf || command -v readelf || true
}

READELF_BIN="$(find_readelf)"
FAIL=0

echo "=== Android App Bundle Verification ==="
echo "AAB        : ${AAB_PATH}"
echo "Size bytes : $(stat -c%s "${AAB_PATH}")"
echo "bundletool : ${BUNDLETOOL_JAR}"
echo ""

if [[ -f "${BUNDLETOOL_JAR}" ]]; then
  BT=(java -jar "${BUNDLETOOL_JAR}")
elif command -v bundletool >/dev/null 2>&1; then
  BT=(bundletool)
else
  echo "ERROR: bundletool not found at ${BUNDLETOOL_JAR} or on PATH." >&2
  exit 1
fi

echo "--- [1/5] bundletool validate ---"
if "${BT[@]}" validate --bundle="${AAB_PATH}"; then
  echo "PASS: bundletool validate succeeded."
else
  echo "FAIL: bundletool validate failed!"
  FAIL=1
fi
echo ""

echo "--- [2/5] bundletool dump config (page alignment) ---"
CONFIG_OUT="$("${BT[@]}" dump config --bundle="${AAB_PATH}" 2>&1 || true)"
echo "${CONFIG_OUT}" | grep -iE 'alignment|compress|uncompressed|abi|sdk' || echo "${CONFIG_OUT}" | head -n 40
if echo "${CONFIG_OUT}" | grep -q 'PAGE_ALIGNMENT_16K'; then
  echo "PASS: Bundle config requests PAGE_ALIGNMENT_16K."
elif echo "${CONFIG_OUT}" | grep -q 'PAGE_ALIGNMENT_4K'; then
  echo "WARN: Bundle config specifies PAGE_ALIGNMENT_4K (check AGP >= 8.5.1 / bundle config)."
  FAIL=1
else
  echo "INFO: No explicit PAGE_ALIGNMENT_* field in dump config output (check AGP/bundletool version)."
fi
echo ""

echo "--- [3/5] bundletool dump manifest ---"
MANIFEST_XML="$(mktemp)"
JARSIGNER_LOG="$(mktemp)"
EXTRACT_DIR=""
trap 'rm -f "${MANIFEST_XML}" "${JARSIGNER_LOG}"; [[ -n "${EXTRACT_DIR}" ]] && rm -rf "${EXTRACT_DIR}"' EXIT
if ! "${BT[@]}" dump manifest --bundle="${AAB_PATH}" > "${MANIFEST_XML}" 2>&1; then
  echo "WARN: bundletool dump manifest exited non-zero:"
  head -n 20 "${MANIFEST_XML}"
fi
python3 - "${MANIFEST_XML}" <<'PY'
import sys, xml.etree.ElementTree as ET
with open(sys.argv[1], "r", encoding="utf-8", errors="replace") as fh:
    raw = fh.read()
try:
    root = ET.fromstring(raw)
except Exception as e:
    print(f"Could not parse manifest XML: {e}")
    print(raw[:1000])
    sys.exit(0)
ns = "{http://schemas.android.com/apk/res/android}"
print(f"package          : {root.attrib.get('package')}")
print(f"versionCode      : {root.attrib.get(ns + 'versionCode')}")
print(f"versionName      : {root.attrib.get(ns + 'versionName')}")
uses_sdk = root.find("uses-sdk")
if uses_sdk is not None:
    print(f"minSdkVersion    : {uses_sdk.attrib.get(ns + 'minSdkVersion')}")
    print(f"targetSdkVersion : {uses_sdk.attrib.get(ns + 'targetSdkVersion')}")
perms = [el.attrib.get(ns + "name") for el in root.findall("uses-permission")]
print(f"permissions ({len(perms)}):")
for p in perms:
    print(f"  - {p}")
PY
echo ""

echo "--- [4/5] Signature & Certificate Fingerprint ---"
if jarsigner -verify "${AAB_PATH}" > "${JARSIGNER_LOG}" 2>&1; then
  tail -n 10 "${JARSIGNER_LOG}"
  echo "PASS: jarsigner verification passed."
else
  cat "${JARSIGNER_LOG}"
  echo "FAIL: jarsigner verification failed!"
  FAIL=1
fi
keytool -printcert -jarfile "${AAB_PATH}" 2>&1 | grep -E 'Owner:|Issuer:|Valid from:|SHA1:|SHA256:|Signature algorithm|Public Key' || true
echo ""

echo "--- [5/5] 64-bit native library 16 KB ELF & RELRO check inside AAB ---"
if [[ -n "${READELF_BIN}" ]]; then
  EXTRACT_DIR="$(mktemp -d)"
  unzip -q -o "${AAB_PATH}" 'base/lib/*' -d "${EXTRACT_DIR}" 2>/dev/null || true
  if python3 - "${EXTRACT_DIR}" "${READELF_BIN}" <<'PY'
import os, re, subprocess, sys
extract_dir, readelf_bin = sys.argv[1], sys.argv[2]
PAGE_16K = 0x4000
lib_root = os.path.join(extract_dir, "base", "lib")
if not os.path.isdir(lib_root):
    print("PASS: No base/lib/ directory inside AAB (no native libraries).")
    sys.exit(0)
target_64 = {"arm64-v8a", "x86_64"}
header_re = re.compile(
    r"^\s*(LOAD|GNU_RELRO)\s+"
    r"(0x[0-9a-fA-F]+)\s+(0x[0-9a-fA-F]+)\s+(0x[0-9a-fA-F]+)\s+"
    r"(0x[0-9a-fA-F]+)\s+(0x[0-9a-fA-F]+)\s+([RWE ]+?)\s+(0x[0-9a-fA-F]+)\s*$"
)
checked = 0
failures = []
abis = sorted(os.listdir(lib_root))
print(f"AAB native ABIs: {abis}")
for root, _, files in os.walk(lib_root):
    for f in sorted(files):
        if not f.endswith(".so"):
            continue
        full = os.path.join(root, f)
        rel = os.path.relpath(full, lib_root)
        abi = rel.split(os.sep)[0]
        if abi not in target_64:
            continue
        checked += 1
        proc = subprocess.run([readelf_bin, "-Wl", full], capture_output=True, text=True, check=False)
        loads, relros = [], []
        for line in proc.stdout.splitlines():
            m = header_re.match(line)
            if not m:
                continue
            st, _, va, _, _, ms, _, al = m.groups()
            rec = (int(va, 16), int(ms, 16), int(al, 16))
            (loads if st == "LOAD" else relros).append(rec)
        min_align = min((l[2] for l in loads), default=0)
        load_ok = bool(loads) and all(l[2] >= PAGE_16K for l in loads)
        relro_ok = True
        relro_note = "no GNU_RELRO"
        for r_va, r_ms, _ in relros:
            r_end = r_va + r_ms
            if r_end % PAGE_16K == 0:
                relro_note = f"RELRO end 0x{r_end:x} aligned"
            else:
                containing = [l for l in loads if l[0] <= r_va and (l[0] + l[1]) >= r_end]
                if containing and all((l[0] + l[1]) == r_end for l in containing):
                    relro_note = f"RELRO end 0x{r_end:x} fills LOAD"
                else:
                    relro_ok = False
                    relro_note = f"RELRO end 0x{r_end:x} UNALIGNED with trailing RW data"
        status = "PASS" if (load_ok and relro_ok) else "FAIL"
        print(f"{status} {rel}: min_LOAD_align=0x{min_align:x} | {relro_note}")
        if status == "FAIL":
            failures.append(rel)
print(f"64-bit .so files checked: {checked}")
if failures:
    print(f"FAIL: {len(failures)} non-compliant library(ies): {failures}")
    sys.exit(1)
print("PASS: All 64-bit native libraries inside AAB are 16 KB ELF & RELRO compliant.")
PY
  then
    :
  else
    FAIL=1
  fi
else
  echo "WARN: readelf not found; skipping native ELF check."
fi
echo ""

HASH_LINE="$(sha256sum "${AAB_PATH}")"
echo "SHA-256: ${HASH_LINE}"
if [[ -n "${CHECKSUM_OUT}" ]]; then
  mkdir -p "$(dirname "${CHECKSUM_OUT}")"
  echo "${HASH_LINE}" >> "${CHECKSUM_OUT}"
fi

echo ""
if [[ "${FAIL}" -ne 0 ]]; then
  echo "RESULT: FAIL (AAB verification failed)"
  exit 1
fi
echo "RESULT: PASS (AAB verification passed)"
