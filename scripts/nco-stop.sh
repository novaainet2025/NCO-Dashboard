#!/bin/bash
# NCO Service Stopper (WSL)

echo ""
echo "============================================================"
echo " NCO Service Stopper"
echo "============================================================"
echo ""

# Load nvm
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

echo "[1/4] Stopping Dashboard and Node..."
pkill -f vite 2>/dev/null || true
pkill -f "npm run dev" 2>/dev/null || true
pkill -f "uvicorn src.server:app" 2>/dev/null || true
fuser -k 6260/tcp 2>/dev/null || true
fuser -k 6280/tcp 2>/dev/null || true
echo "      Done."
echo ""

echo "[2/4] Stopping PM2..."
pm2 delete all 2>/dev/null || true
echo "      Done."
echo ""

echo "[3/4] Stopping Docker containers..."
docker stop nco-n8n nco-n8n-proxy 2>/dev/null || true
echo "      Done."
echo ""

echo "[4/4] Redis..."
if [ "$1" == "--all" ]; then
    redis-cli shutdown 2>/dev/null || true
    echo "      Redis stopped."
else
    echo "      Redis kept running. Use --all to stop."
fi
echo ""

echo "============================================================"
echo " All NCO Services Stopped"
echo "============================================================"
echo ""
