# Backup & Khôi phục Mã hóa MongoDB Lên Google Drive (MemoStack)

> **Mục tiêu:** Sao lưu toàn bộ database MongoDB (`noteapp`) trong container `memostack-db` (`mongo:4.4`) qua streaming pipeline `mongodump --archive --gzip | age -r PUBLIC_KEY` rồi đồng bộ GFS lên **Google Drive (`MemoStack-Backups`)** mà **không lưu file thô và không lưu Private Key trên VPS**.

---

## 1. Lịch Backup & Vị trí Lưu trữ

* **Lịch Cron (`stephen`):** Chạy hằng ngày lúc **`03:15 ICT`** (`15 20 * * *` UTC trên VPS) — lệch 15 phút sau WaveLink để tránh tranh chấp I/O đĩa.
* **Script triển khai trên VPS (`/home/stephen/memostack/deploy/scripts/`):**
  * Sao lưu: [backup-mongo-gdrive.sh](../deploy/scripts/backup-mongo-gdrive.sh)
  * Khôi phục: [restore-mongo-gdrive.sh](../deploy/scripts/restore-mongo-gdrive.sh)
* **Public Key mã hóa:** Cấu hình qua `AGE_PUBLIC_KEY` trong `/home/stephen/memostack/env.backup` (hoặc dùng chung fallback từ `/home/stephen/wavelink-audio-app/env.backup`).
* **Thư mục đích:**
  * Google Drive: `gdrive:MemoStack-Backups/{daily,weekly,monthly}` (giữ 7 ngày / 4 tuần / 6 tháng) kèm file `.sha256`.
  * Cache cục bộ trên VPS: `/var/backups/memostack/` (giữ tối đa 2 bản `.archive.gz.age` gần nhất).

---

## 2. Lệnh Khôi phục Nhanh từ Windows (Không lưu Private Key lên VPS)

Cờ `--key-stdin` nhận `AGE-SECRET-KEY-1...` trực tiếp qua SSH `stdin` vào `/dev/shm` (`0600`) và **xóa hủy (`shred -u`) ngay khi hoàn tất**, đảm bảo Private Key không bao giờ tồn tại trên ổ đĩa VPS.

```powershell
# 1. Xem danh sách bản backup MemoStack đang có trên Google Drive
ssh homeserver "/home/stephen/memostack/deploy/scripts/restore-mongo-gdrive.sh --list all"

# 2. Kiểm tra toàn vẹn SHA256 của bản mới nhất trên Drive (chưa cần Private Key)
ssh homeserver "/home/stephen/memostack/deploy/scripts/restore-mongo-gdrive.sh --from-gdrive latest --tier daily --verify-checksum"

# 3. Trỏ tới file Private Key Age trên máy Windows
$KEY = "F:\Build\wavelink-audio-app\.secrets\gdrive-backup\wavelink-backup-age-private.key"

# 4A. Kiểm thử giải mã archive an toàn (không tác động container memostack-db)
Get-Content $KEY -Raw | ssh homeserver "/home/stephen/memostack/deploy/scripts/restore-mongo-gdrive.sh --from-gdrive latest --tier daily --key-stdin --verify-only"

# 4B. Khôi phục toàn bộ DB noteapp (tự tạo pre-backup trước khi --drop & mongorestore)
Get-Content $KEY -Raw | ssh homeserver "/home/stephen/memostack/deploy/scripts/restore-mongo-gdrive.sh --from-gdrive latest --tier daily --key-stdin --drop"

# 4C. Khôi phục một file cụ thể trong weekly/ hoặc monthly/
Get-Content $KEY -Raw | ssh homeserver "/home/stephen/memostack/deploy/scripts/restore-mongo-gdrive.sh --from-gdrive weekly/memostack_noteapp_2026-12-08_201500.archive.gz.age --key-stdin --drop"
```

---

## 3. Khôi phục Nhanh qua Discord Không Cần Gõ Lệnh (Bắt buộc OTP Gmail)

Tại kênh `#check-server`, `#lệnh`, hoặc `#memostack`, hệ thống hỗ trợ thao tác trực tiếp bằng Slash Command + Popup ẩn (tốn **0 token LLM**, mã hóa AES-256-GCM giữa `picoclaw` và `webhook-bridge`):

1. `/backup-list target:memostack tier:daily` — Xem danh sách bản backup MemoStack trên Google Drive.
2. `/backup-set-key` *(tùy chọn, làm 1 lần)* — Lưu mã hóa Private Key Age vào Vault (yêu cầu **PIN Root 6 số**).
3. `/backup-restore target:memostack send_otp:true` — Gửi **mã OTP 6 số** (hiệu lực **5 phút**, khóa 15 phút nếu sai 3 lần) từ OxMail về Gmail cá nhân.
4. `/backup-restore target:memostack mode:restore drop:true` *(hoặc `mode:verify_only`)* — Mở **popup ẩn** nhập:
   - **Mã OTP 6 số** từ Gmail.
   - Gõ xác nhận **`RESTORE`** (hoặc `VERIFY` nếu chạy `verify_only`).
   - Dán khóa `AGE-SECRET-KEY-1...` *(bỏ trống nếu đã lưu ở Bước `/backup-set-key`)*.
