#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "${BACKUP_DIR}"

TARGET_FILE="${BACKUP_DIR}/enterprisex_${TIMESTAMP}.sql.gz"
CHECKSUM_FILE="${TARGET_FILE}.sha256"

if [[ -n "${DATABASE_URL:-}" ]]; then
  pg_dump "${DATABASE_URL}" --no-owner --no-privileges | gzip > "${TARGET_FILE}"
else
  : "${PGHOST:?PGHOST or DATABASE_URL must be set}"
  : "${PGUSER:?PGUSER or DATABASE_URL must be set}"
  : "${PGDATABASE:?PGDATABASE or DATABASE_URL must be set}"
  pg_dump -h "${PGHOST}" -U "${PGUSER}" -d "${PGDATABASE}" --no-owner --no-privileges | gzip > "${TARGET_FILE}"
fi

sha256sum "${TARGET_FILE}" > "${CHECKSUM_FILE}"
echo "Backup created: ${TARGET_FILE}"
echo "Checksum written: ${CHECKSUM_FILE}"
