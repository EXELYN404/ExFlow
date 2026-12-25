#!/usr/bin/env bash
# Registers the license worker as the Telegram bot webhook.
# Usage: set-telegram-webhook.sh [worker-url] [bot-token]
# Pass the bot token explicitly: the sandbox secret TELEGRAM_BOT_TOKEN may point
# at a different bot, and the sandbox re-injects it before every command.
set -euo pipefail

URL="${1:-https://exflow-license.exelynbooks.workers.dev}"
BOT_TOKEN="${2:-${TELEGRAM_BOT_TOKEN:?BOT_TOKEN belum diisi}}"
: "${TELEGRAM_WEBHOOK_SECRET:?TELEGRAM_WEBHOOK_SECRET belum diisi}"

curl -sS "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook" \
  -H 'content-type: application/json' \
  -d "{\"url\":\"${URL}/api/telegram/webhook\",\"secret_token\":\"${TELEGRAM_WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"callback_query\"]}"
echo
curl -sS "https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo"
echo
