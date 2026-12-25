#!/usr/bin/env bash
# One-shot deploy for the ExFlow Telegram admin bot on Cloudflare.
#
# Required env: CLOUDFLARE_API_TOKEN (Workers Scripts:Edit + D1:Edit),
#               TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT, TELEGRAM_ADMIN_PIN,
#               TELEGRAM_WEBHOOK_SECRET, GITHUB_ADMIN_TOKEN
# Optional:     WORKER_URL (defaults to the production worker host)
set -euo pipefail

cd "$(dirname "$0")/../cloud-license-server"

WORKER_URL="${WORKER_URL:-https://exflow-license.exelynbooks.workers.dev}"

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN belum ada}"
: "${TELEGRAM_BOT_TOKEN:?TELEGRAM_BOT_TOKEN belum ada}"
: "${TELEGRAM_ADMIN_CHAT:?TELEGRAM_ADMIN_CHAT belum ada}"
: "${TELEGRAM_ADMIN_PIN:?TELEGRAM_ADMIN_PIN belum ada}"
: "${TELEGRAM_WEBHOOK_SECRET:?TELEGRAM_WEBHOOK_SECRET belum ada}"
: "${GITHUB_ADMIN_TOKEN:?GITHUB_ADMIN_TOKEN belum ada}"

export CLOUDFLARE_API_TOKEN

echo "1/4 memastikan token Cloudflare"
npx wrangler whoami >/dev/null

echo "2/4 menerapkan skema admin (expires_at, app_flags, admin_audit)"
npx wrangler d1 execute exflow-license --remote --file=migrations/0002_admin.sql --yes

echo "3/4 memasang secret bot"
printf '%s' "$TELEGRAM_BOT_TOKEN" | npx wrangler secret put TELEGRAM_BOT_TOKEN
printf '%s' "$TELEGRAM_ADMIN_CHAT" | npx wrangler secret put TELEGRAM_ADMIN_CHAT
printf '%s' "$TELEGRAM_ADMIN_PIN" | npx wrangler secret put TELEGRAM_ADMIN_PIN
printf '%s' "$TELEGRAM_WEBHOOK_SECRET" | npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
printf '%s' "$GITHUB_ADMIN_TOKEN" | npx wrangler secret put GITHUB_ADMIN_TOKEN

echo "4/4 deploy worker dan daftarkan webhook"
npx wrangler deploy
bash ../scripts/set-telegram-webhook.sh "$WORKER_URL"
curl -sS "$WORKER_URL/api/app/notice"
echo
echo "selesai — kirim /help ke bot, lalu /status"
