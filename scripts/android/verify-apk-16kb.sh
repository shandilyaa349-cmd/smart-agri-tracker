#!/usr/bin/env bash
set -euo pipefail

# Verifies an Android APK for Google Play 16 KB memory page-size compatibility:
#   1. zipalign -c -P 16 -v 4 (16 KB zip alignment of uncompressed .so entries)
#   2. ELF PT_LOAD segment alignment >= 0x4000 (16 KB / 2**14) for 64-bit .so libs
#   3. GNU_RELRO end address 16 KB alignment (or full LOAD segment coverage)
#   4. Reports embedded JS bundle presence (index.android.bundle) for RN/Expo APKs
#
# Ref: https://developer.android.com/guide/practices/page-sizes

if [[ $# -lt 1 ]]; then
  echo "Usage: $(basename "$0") <path-to-apk>" >&2
  exit 2
fi

APK_PATH="$1"
if [[ ! -f "${APK_PATH}" ]]; then
  echo "ERROR: APK not found: ${APK_PATH}" >&2
  exit 1
fi

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"

find_zipalign() {
  local cand
  for ver in 36.1.0 36.0.0 35.0.1 35.0.0; do
    cand="${SDK_ROOT}/build-tools/${ver}/zipalign"
    if [[ -x "${cand}" ]]; then
      echo "${cand}"
      return 0
    fi
  done
  if [[ -d "${SDK_ROOT}/build-tools" ]]; then
    cand="$(find "${SDK_ROOT}/build-tools" -maxdepth 2 -name zipalign -type f | sort -V | tail -n 1 || true)"
    if [[ -n "${cand}" && -x "${cand}" ]]; then
      echo "${cand}"
      return 0
    fi
  fi
  command -v zipalign || true
}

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

ZIPALIGN_BIN="$(find_zipalign)"
READELF_BIN="$(find_readelf)"

if [[ -z "${ZIPALIGN_BIN}" ]]; then
  echo "ERROR: zipalign not found (install Android SDK Build-Tools >= 35.0.0)." >&2
  exit 1
fi
if [[ -z "${READELF_BIN}" ]]; then
  echo "ERROR: llvm-readelf/readelf not found (install NDK or binutils)." >&2
  exit 1
fi

echo "=== 16 KB Page-Size Verification ==="
echo "APK      : ${APK_PATH}"
echo "zipalign : ${ZIPALIGN_BIN}"
echo "readelf  : ${READELF_BIN}"
echo ""

FAIL=0

echo "--- [1/3] zipalign -c -P 16 -v 4 ---"
ZIPALIGN_LOG="$(mktemp)"
EXTRACT_DIR="$(mktemp -d)"
trap 'rm -f "${ZIPALIGN_LOG}"; rm -rf "${EXTRACT_DIR}"' EXIT

if "${ZIPALIGN_BIN}" -c -P 16 -v 4 "${APK_PATH}" > "${ZIPALIGN_LOG}" 2>&1; then
  echo "PASS: zipalign 16 KB alignment check succeeded."
  grep -E '\.so \(|Verification' "${ZIPALIGN_LOG}" | head -n 40 || true
  SO_ZIPALIGN_COUNT="$(grep -c '\.so (' "${ZIPALIGN_LOG}" || true)"
  echo "(zipalign entries matching .so: ${SO_ZIPALIGN_COUNT})"
else
  echo "FAIL: zipalign 16 KB alignment check failed!"
  tail -n 30 "${ZIPALIGN_LOG}"
  FAIL=1
fi
echo ""

echo "--- [2/3] Embedded JS bundle & native lib inventory ---"
python3 - "${APK_PATH}" <<'PY'
import sys, zipfile
apk = sys.argv[1]
with zipfile.ZipFile(apk, 'r') as z:
    names = z.namelist()
    bundles = [n for n in names if 'index.android.bundle' in n or n.endswith('.hbc')]
    so_files = sorted(n for n in names if n.startswith('lib/') and n.endswith('.so'))
    abis = sorted({n.split('/')[1] for n in so_files if len(n.split('/')) >= 3})
    print(f"JS bundle entries : {bundles if bundles else 'NONE'}")
    print(f"Native ABIs       : {abis if abis else 'NONE (pure Java/Kotlin)'}")
    print(f"Total .so files   : {len(so_files)}")
    for abi in abis:
        cnt = sum(1 for s in so_files if s.startswith(f'lib/{abi}/'))
        uncomp = sum(1 for s in so_files if s.startswith(f'lib/{abi}/') and z.getinfo(s).compress_type == 0)
        print(f"  - {abi}: {cnt} .so file(s), {uncomp} uncompressed (STORED)")
PY
echo ""

echo "--- [3/3] ELF PT_LOAD (>= 0x4000) & GNU_RELRO 16 KB checks (64-bit ABIs) ---"
unzip -q -o "${APK_PATH}" 'lib/*' -d "${EXTRACT_DIR}" 2>/dev/null || true

if python3 - "${EXTRACT_DIR}" "${READELF_BIN}" <<'PY'
import os, re, subprocess, sys

extract_dir, readelf_bin = sys.argv[1], sys.argv[2]
PAGE_16K = 0x4000
lib_root = os.path.join(extract_dir, "lib")
if not os.path.isdir(lib_root):
    print("PASS: No lib/ directory found in APK (no native shared libraries).")
    sys.exit(0)

all_so = []
for root, _, files in os.walk(lib_root):
    for f in sorted(files):
        if f.endswith(".so"):
            full = os.path.join(root, f)
            rel = os.path.relpath(full, extract_dir)
            parts = rel.split(os.sep)
            abi = parts[1] if len(parts) >= 3 else "unknown"
            all_so.append((abi, rel, full))

if not all_so:
    print("PASS: No .so files present.")
    sys.exit(0)

target_64 = {"arm64-v8a", "x86_64"}
failures = []
checked_64 = 0

header_re = re.compile(
    r"^\s*(LOAD|GNU_RELRO)\s+"
    r"(0x[0-9a-fA-F]+)\s+"
    r"(0x[0-9a-fA-F]+)\s+"
    r"(0x[0-9a-fA-F]+)\s+"
    r"(0x[0-9a-fA-F]+)\s+"
    r"(0x[0-9a-fA-F]+)\s+"
    r"([RWE ]+?)\s+"
    r"(0x[0-9a-fA-F]+)\s*$"
)

for abi, rel, full in sorted(all_so):
    proc = subprocess.run([readelf_bin, "-Wl", full], capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        print(f"FAIL {rel}: readelf error: {proc.stderr.strip()}")
        if abi in target_64:
            failures.append(f"{rel}: readelf failed")
        continue
    loads = []
    relros = []
    for line in proc.stdout.splitlines():
        m = header_re.match(line)
        if not m:
            continue
        seg_type, off, vaddr, paddr, filesz, memsz, flags, align = m.groups()
        rec = (int(vaddr, 16), int(memsz, 16), flags.strip(), int(align, 16))
        if seg_type == "LOAD":
            loads.append(rec)
        elif seg_type == "GNU_RELRO":
            relros.append(rec)

    if abi not in target_64:
        min_align = min((l[3] for l in loads), default=0)
        print(f"INFO (32-bit) {rel}: min LOAD align=0x{min_align:x} (16 KB rule applies to 64-bit ABIs)")
        continue

    checked_64 += 1
    if not loads:
        print(f"FAIL {rel}: no PT_LOAD segments found")
        failures.append(f"{rel}: no PT_LOAD")
        continue

    min_align = min(l[3] for l in loads)
    load_ok = all(l[3] >= PAGE_16K for l in loads)

    relro_ok = True
    relro_note = "no GNU_RELRO"
    for r_va, r_ms, _, _ in relros:
        r_end = r_va + r_ms
        if r_end % PAGE_16K == 0:
            relro_note = f"RELRO end 0x{r_end:x} aligned"
            continue
        # Compliant if no writable data follows GNU_RELRO inside same LOAD segment
        containing = [l for l in loads if l[0] <= r_va and (l[0] + l[1]) >= r_end]
        if containing and all((l[0] + l[1]) == r_end for l in containing):
            relro_note = f"RELRO end 0x{r_end:x} fills LOAD segment (no trailing RW data)"
        else:
            relro_ok = False
            relro_note = f"RELRO end 0x{r_end:x} NOT 16 KB aligned and LOAD has trailing RW data"

    status = "PASS" if (load_ok and relro_ok) else "FAIL"
    print(f"{status} {rel}: min_LOAD_align=0x{min_align:x} | {relro_note}")
    if status == "FAIL":
        failures.append(f"{rel}: align=0x{min_align:x}, {relro_note}")

print("")
print(f"64-bit .so files checked: {checked_64}")
if failures:
    print(f"FAIL: {len(failures)} non-compliant 64-bit native library(ies):")
    for f in failures:
        print(f"  - {f}")
    sys.exit(1)
print("PASS: All 64-bit native libraries meet 16 KB ELF LOAD & GNU_RELRO alignment.")
PY
then
  :
else
  FAIL=1
fi

echo ""
if [[ "${FAIL}" -ne 0 ]]; then
  echo "RESULT: FAIL (16 KB page-size verification failed)"
  exit 1
fi
echo "RESULT: PASS (16 KB page-size verification passed)"
