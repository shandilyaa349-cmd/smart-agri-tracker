#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL restore script from custom-format dump produced by backup_postgres.sh.
# Usage:
#   DATABASE_URL="postgresql://user:pass@host:5432/dbname" \
#   CONFIRM_RESTORE="YES_OVERWRITE_TARGET_DB" \
#   ./infra/scripts/restore_postgres.sh ./backups/ftw_pg_TIMESTAMP.dump

DUMP_FILE="${1:-}"
DB_URL="${DATABASE_URL:-}"

if [[ -z "${DUMP_FILE}" || ! -f "${DUMP_FILE}" ]]; then
  echo "ERROR: Provide path to an existing .dump backup file." >&2
  exit 1
fi

if [[ -z "${DB_URL}" ]]; then
  echo "ERROR: Set DATABASE_URL (postgresql://...) for the target database." >&2
  exit 1
fi

if [[ "${CONFIRM_RESTORE:-}" != "YES_OVERWRITE_TARGET_DB" ]]; then
  echo "REFUSED: Set CONFIRM_RESTORE=YES_OVERWRITE_TARGET_DB to proceed." >&2
  exit 1
fi

if ! command -v pg_restore >/dev/null 2>&1; then
  echo "ERROR: pg_restore not found. Install postgresql-client." >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "Verifying SHA-256 checksum..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

LIBPQ_URL="${DB_URL/+psycopg/}"
LIBPQ_URL="${LIBPQ_URL/+psycopg2/}"

echo "Restoring ${DUMP_FILE} into target database..."
pg_restore --clean --if-exists --no-owner --no-acl --dbname="${LIBPQ_URL}" "${DUMP_FILE}"
echo "Restore complete."
