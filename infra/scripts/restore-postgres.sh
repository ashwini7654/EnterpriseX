#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:?Usage: restore-postgres.sh <backup.sql.gz>}"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "Backup file not found: ${BACKUP_FILE}" >&2
  exit 1
fi

if [[ ! -f "${CHECKSUM_FILE}" ]]; then
  echo "Checksum file missing: ${CHECKSUM_FILE}" >&2
  exit 1
fi

sha256sum -c "${CHECKSUM_FILE}"

if [[ -n "${DATABASE_URL:-}" ]]; then
  gunzip -c "${BACKUP_FILE}" | psql "${DATABASE_URL}" -v ON_ERROR_STOP=1
else
  : "${PGHOST:?PGHOST or DATABASE_URL must be set}"
  : "${PGUSER:?PGUSER or DATABASE_URL must be set}"
  : "${PGDATABASE:?PGDATABASE or DATABASE_URL must be set}"
  gunzip -c "${BACKUP_FILE}" | psql -h "${PGHOST}" -U "${PGUSER}" -d "${PGDATABASE}" -v ON_ERROR_STOP=1
fi

echo "Restore completed and verified from ${BACKUP_FILE}"
