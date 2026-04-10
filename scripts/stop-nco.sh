#!/bin/bash
# NCO Full Stack Stopper v3.2
# Usage: ./scripts/stop-nco.sh [--all] [--frontend-only] [--backend-only]

set +e  # Don't exit on errors

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

NCO_DASHBOARD_DIR="/mnt/d/NCO-Dashboard"

print_status() { echo -e "${BLUE}[NCO]${NC} $1"; }
print_success() { echo -e "${GREEN}[✓]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[!]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }

# Parse arguments
STOP_FRONTEND=false
STOP_BACKEND=false
STOP_REDIS=false

case "${1:-}" in
    --frontend-only)
        STOP_FRONTEND=true
        ;;
    --backend-only)
        STOP_BACKEND=true
        ;;
    --all)
        STOP_FRONTEND=true
        STOP_BACKEND=true
        STOP_REDIS=true
        ;;
    *)
        # Default: stop frontend and backend, keep Redis
        STOP_FRONTEND=true
        STOP_BACKEND=true
        ;;
esac

echo ""
echo -e "${RED}╔═══════════════════════════════════════════════════╗${NC}"
echo -e "${RED}║       NCO Full Stack Stopper v3.2                 ║${NC}"
echo -e "${RED}╚═══════════════════════════════════════════════════╝${NC}"
echo ""

# Stop Dashboard (Frontend)
if [ "$STOP_FRONTEND" = true ]; then
    print_status "Stopping Frontend (Vite Dashboard)..."

    # Kill Vite process
    if pgrep -f "vite.*6260" > /dev/null 2>&1; then
        pkill -f "vite.*6260" 2>/dev/null || true
        sleep 1
    fi

    # Force kill if port still in use
    if lsof -ti:6260 > /dev/null 2>&1; then
        lsof -ti:6260 | xargs kill -9 2>/dev/null || true
    fi

    print_success "Frontend stopped (port 6260)"
fi

# Stop Backend (PM2)
if [ "$STOP_BACKEND" = true ]; then
    # Stop PM2 processes
    print_status "Stopping Backend (NCO Gateway)..."
    if command -v pm2 &>/dev/null; then
        pm2 stop all 2>/dev/null || true
        pm2 delete all 2>/dev/null || true
    fi

    # Force kill if port still in use
    if lsof -ti:6200 > /dev/null 2>&1; then
        lsof -ti:6200 | xargs kill -9 2>/dev/null || true
    fi
    if lsof -ti:6201 > /dev/null 2>&1; then
        lsof -ti:6201 | xargs kill -9 2>/dev/null || true
    fi
    if lsof -ti:6270 > /dev/null 2>&1; then
        lsof -ti:6270 | xargs kill -9 2>/dev/null || true
    fi
    if lsof -ti:6280 > /dev/null 2>&1; then
        lsof -ti:6280 | xargs kill -9 2>/dev/null || true
    fi

    print_success "Backend stopped (ports 6200, 6201, 6270, 6280)"
fi

# Stop Redis
if [ "$STOP_REDIS" = true ]; then
    print_status "Stopping Redis..."
    if redis-cli ping &>/dev/null 2>&1; then
        redis-cli shutdown 2>/dev/null || true
        print_success "Redis stopped"
    else
        print_warning "Redis not running"
    fi
fi

echo ""
if [ "$STOP_FRONTEND" = true ] && [ "$STOP_BACKEND" = true ]; then
    print_success "NCO System stopped"
elif [ "$STOP_FRONTEND" = true ]; then
    print_success "Frontend stopped (Backend still running)"
elif [ "$STOP_BACKEND" = true ]; then
    print_success "Backend stopped (Frontend may still be running)"
fi
echo ""
