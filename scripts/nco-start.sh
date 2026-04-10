#!/bin/bash
# NCO Full Stack Starter (WSL)

set -e

echo ""
echo "============================================================"
echo " NCO Full Stack Starter"
echo "============================================================"
echo ""

# Load nvm
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

echo "[1/5] Stopping existing services..."
pkill -f vite 2>/dev/null || true
pkill -f "npm run dev" 2>/dev/null || true
pkill -f "uvicorn src.server:app" 2>/dev/null || true
pm2 delete all 2>/dev/null || true
sleep 2
echo "      Done."
echo ""

echo "[2/5] Starting Redis..."
redis-server --daemonize yes 2>/dev/null || true
# Wait for Redis to be fully ready before starting other services
REDIS_RETRIES=0
while [ $REDIS_RETRIES -lt 10 ]; do
  if redis-cli ping 2>/dev/null | grep -q PONG; then
    echo "      Redis is ready."
    break
  fi
  REDIS_RETRIES=$((REDIS_RETRIES + 1))
  echo "      Waiting for Redis... (attempt $REDIS_RETRIES/10)"
  sleep 1
done
if [ $REDIS_RETRIES -eq 10 ]; then
  echo "      WARNING: Redis may not be ready. Proceeding anyway..."
fi
echo ""

echo "[3/5] Starting NCO Backend (pm2)..."
cd /opt/neural-cli-orchestrator
pm2 start ecosystem.config.cjs
sleep 3
echo ""

echo "[4/4] Starting Dashboard..."
echo ""
echo "============================================================"
echo " Services:"
echo "   Redis            : localhost:6379"
echo "   NCO Gateway      : http://localhost:6200"
echo "   NCO WebSocket    : ws://localhost:6201"
echo "   Dashboard        : http://localhost:6260"
echo ""
echo " Press Ctrl+C to stop"
echo "============================================================"
echo ""

cd /mnt/d/NCO-Dashboard
npm run dev
