#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -x build/exflow-server ]; then
  bash scripts/build-lyn.sh
fi

if [ -f .exflow-engine.pid ] && kill -0 "$(cat .exflow-engine.pid)" 2>/dev/null; then
  kill "$(cat .exflow-engine.pid)" || true
  sleep 0.3
fi

EXFLOW_PORT="${EXFLOW_PORT:-12001}" nohup ./build/exflow-server > .exflow-engine.log 2>&1 &
echo $! > .exflow-engine.pid
echo "Lyn engine pid $(cat .exflow-engine.pid) on :${EXFLOW_PORT:-12001}"

npm run dev -- --host
