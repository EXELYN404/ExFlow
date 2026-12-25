#!/usr/bin/env bash
# Registers the license worker as the Telegram bot webhook.
# Needs: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, and the worker URL as $1.
set -euo pipefail

URL="${1:-https://exflow-license.exelynbooks.workers.dev}"
: "${TELEGRAM_BOT_TOKEN:?TELEGRAM_BOT_TOKEN belum diisi}"
: "${TELEGRAM_WEBHOOK_SECRET:?TELEGRAM_WEBHOOK_SECRET belum diisi}"

curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H 'content-type: application/json' \
  -d "{\"url\":\"${URL}/api/telegram/webhook\",\"secret_token\":\"${TELEGRAM_WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"callback_query\"]}"
echo
curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"
echo
