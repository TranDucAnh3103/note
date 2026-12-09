#!/usr/bin/env bash
set -euo pipefail

# MemoStack Encrypted MongoDB Backup to Google Drive (Streaming Pipeline)
# - Zero unencrypted dump files touch disk
# - Streams mongodump (--archive --gzip) -> age encryption -> rclone Google Drive

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${REPO_DIR}/.env"
ENV_BACKUP="${REPO_DIR}/env.backup"
FALLBACK_ENV_BACKUP="/home/stephen/wavelink-audio-app/env.backup"

LOCAL_ONLY=false
if [[ "${1:-}" == "--local-only" ]]; then
  LOCAL_ONLY=true
fi

load_env_file() {
  local f="$1"
  [[ -f "$f" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
    if [[ "$line" =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
      local key="${BASH_REMATCH[1]}"
      local val="${BASH_REMATCH[2]}"
      if [[ -z "${!key:-}" ]]; then
        export "${key}=${val}"
      fi
    fi
  done < "$f"
}

load_env_file "${ENV_BACKUP}"
load_env_file "${ENV_FILE}"
load_env_file "${FALLBACK_ENV_BACKUP}"

CONTAINER_NAME="${MEMOSTACK_DB_CONTAINER:-memostack-db}"
DB_NAME="${MEMOSTACK_DB_NAME:-noteapp}"
DB_USER="${DB_USER:-memouser}"
DB_PASS="${DB_PASSWORD:-securepassword123}"
BACKUP_DIR="${MEMOSTACK_BACKUP_DIR:-/var/backups/memostack}"
RCLONE_REMOTE="${RCLONE_REMOTE:-gdrive}"
GDRIVE_FOLDER="${MEMOSTACK_GDRIVE_FOLDER:-MemoStack-Backups}"
AGE_PUBLIC_KEY="${AGE_PUBLIC_KEY:-}"

if [[ -z "${AGE_PUBLIC_KEY}" ]]; then
  echo "ERROR: AGE_PUBLIC_KEY chưa được cấu hình (checked ${ENV_BACKUP} and ${FALLBACK_ENV_BACKUP})" >&2
  exit 1
fi

for bin in docker age sha256sum; do
  command -v "$bin" >/dev/null 2>&1 || { echo "ERROR: Thiếu công cụ '$bin'." >&2; exit 1; }
done
if [[ "${LOCAL_ONLY}" == "false" ]] && ! command -v rclone >/dev/null 2>&1; then
  echo "ERROR: Thiếu 'rclone'." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

TIMESTAMP="$(date +%Y-%m-%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/memostack_${DB_NAME}_${TIMESTAMP}.archive.gz.age"
TMP_FILE="${OUT_FILE}.tmp"

cleanup_on_error() {
  rm -f "${TMP_FILE}"
}
trap cleanup_on_error ERR

docker exec -e MONGO_PWD="${DB_PASS}" "${CONTAINER_NAME}" sh -c \
  'mongodump --username="$1" --password="$MONGO_PWD" --authenticationDatabase=admin --db="$2" --archive --gzip --quiet' \
  -- "${DB_USER}" "${DB_NAME}" \
  | age -r "${AGE_PUBLIC_KEY}" -o "${TMP_FILE}"

mv "${TMP_FILE}" "${OUT_FILE}"
chmod 600 "${OUT_FILE}"

FILE_BYTES="$(wc -c < "${OUT_FILE}")"
if [[ "${FILE_BYTES}" -lt 256 ]]; then
  echo "ERROR: File backup quá nhỏ (${FILE_BYTES} bytes), mongodump có thể thất bại." >&2
  rm -f "${OUT_FILE}"
  exit 1
fi

(cd "${BACKUP_DIR}" && sha256sum "$(basename "${OUT_FILE}")" > "$(basename "${OUT_FILE}").sha256")
chmod 600 "${OUT_FILE}.sha256"

echo "Encrypted MemoStack backup created: ${OUT_FILE} (${FILE_BYTES} bytes)"

if [[ "${LOCAL_ONLY}" == "true" ]]; then
  echo "LOCAL_ONLY mode: Bỏ qua bước upload Google Drive."
  exit 0
fi

rclone mkdir "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/daily"
rclone mkdir "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/weekly"
rclone mkdir "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/monthly"

rclone copy "${OUT_FILE}" "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/daily/" --retries 3 --low-level-retries 5
rclone copy "${OUT_FILE}.sha256" "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/daily/" --retries 3

if [[ "$(date +%u)" -eq 7 ]]; then
  rclone copy "${OUT_FILE}" "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/weekly/" --retries 3
fi
if [[ "$(date +%d)" == "01" ]]; then
  rclone copy "${OUT_FILE}" "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/monthly/" --retries 3
fi

rclone delete "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/daily/" --min-age 7d || true
rclone delete "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/weekly/" --min-age 28d || true
rclone delete "${RCLONE_REMOTE}:${GDRIVE_FOLDER}/monthly/" --min-age 180d || true

ls -1t "${BACKUP_DIR}"/*.archive.gz.age 2>/dev/null | tail -n +3 | while IFS= read -r old; do
  rm -f "${old}" "${old}.sha256"
done

echo "MemoStack backup & Google Drive sync completed successfully."
