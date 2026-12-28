#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL custom-format backup script with SHA-256 verification.
# Usage:
#   DATABASE_URL="postgresql://user:pass@host:5432/dbname" ./infra/scripts/backup_postgres.sh [output_dir]

BACKUP_DIR="${1:-./backups}"
DB_URL="${DATABASE_URL:-}"

if [[ -z "${DB_URL}" ]]; then
  echo "ERROR: Set DATABASE_URL (postgresql://...) before running backup." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "ERROR: pg_dump not found. Install postgresql-client." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/ftw_pg_${TIMESTAMP}.dump"

# Strip SQLAlchemy driver suffix if present (e.g. +psycopg)
LIBPQ_URL="${DB_URL/+psycopg/}"
LIBPQ_URL="${LIBPQ_URL/+psycopg2/}"

echo "Creating compressed PostgreSQL backup at ${OUT_FILE}..."
pg_dump --format=custom --no-owner --no-acl --dbname="${LIBPQ_URL}" --file="${OUT_FILE}"
sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"
echo "Backup complete. Checksum written to ${OUT_FILE}.sha256"
