#!/bin/bash
# NCO System Status v3.1
# Usage: ./scripts/nco-status.sh [--frontend-only] [--backend-only]

set +e  # Don't exit on errors

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Status icons
OK="${GREEN}[OK]${NC}"
FAIL="${RED}[--]${NC}"

# Parse arguments
SHOW_FRONTEND=true
SHOW_BACKEND=true

case "${1:-}" in
    --frontend-only)
        SHOW_FRONTEND=true
        SHOW_BACKEND=false
        ;;
    --backend-only)
        SHOW_FRONTEND=false
        SHOW_BACKEND=true
        ;;
esac

# Check service function
check_service() {
    local name="$1"
    local port="$2"
    local check_cmd="$3"

    if eval "$check_cmd" &>/dev/null; then
        echo -e " $OK $name : ${GREEN}Running${NC} (:$port)"
        return 0
    else
        echo -e " $FAIL $name : ${RED}Not running${NC}"
        return 1
    fi
}

# Frontend Status
show_frontend_status() {
    echo -e " ${CYAN}Frontend Services:${NC}"
    echo " ─────────────────────────────────────────"

    # Dashboard (Vite)
    if curl -s -o /dev/null -w "" http://localhost:6260 2>/dev/null; then
        echo -e " $OK Vite Dashboard  : ${GREEN}Running${NC} (:6260)"

        # Check if Vite process exists
        local vite_pid=$(pgrep -f "vite.*6260" | head -1)
        if [ -n "$vite_pid" ]; then
            echo -e "     └─ PID: $vite_pid"
        fi
    else
        echo -e " $FAIL Vite Dashboard  : ${RED}Not running${NC}"
    fi

    echo ""
}

# Backend Status
show_backend_status() {
    echo -e " ${CYAN}Backend Services:${NC}"
    echo " ─────────────────────────────────────────"

    # Redis
    if redis-cli ping &>/dev/null 2>&1; then
        local redis_info=$(redis-cli info server 2>/dev/null | grep redis_version | cut -d: -f2 | tr -d '\r')
        echo -e " $OK Redis            : ${GREEN}Running${NC} (:6379) v$redis_info"
    else
        echo -e " $FAIL Redis            : ${RED}Not running${NC}"
    fi

    # NCO Gateway
    if curl -s -o /dev/null -w "" http://localhost:6200/health 2>/dev/null; then
        echo -e " $OK NCO Gateway      : ${GREEN}Running${NC} (:6200)"
    else
        echo -e " $FAIL NCO Gateway      : ${RED}Not running${NC}"
    fi

    # NCO WebSocket
    if lsof -ti:6201 &>/dev/null 2>&1; then
        echo -e " $OK NCO WebSocket    : ${GREEN}Running${NC} (:6201)"
    else
        echo -e " $FAIL NCO WebSocket    : ${RED}Not running${NC}"
    fi

    echo ""

    # PM2 Status
    if command -v pm2 &>/dev/null; then
        local pm2_count=$(pm2 jlist 2>/dev/null | jq length 2>/dev/null || echo "0")
        if [ "$pm2_count" != "0" ] && [ "$pm2_count" != "" ]; then
            echo -e " ${CYAN}PM2 Processes:${NC}"
            echo " ─────────────────────────────────────────"
            pm2 list --no-color 2>/dev/null | head -10
            echo ""
        fi
    fi

    # Docker Containers
    if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "nco-"; then
        echo -e " ${CYAN}Docker Containers:${NC}"
        echo " ─────────────────────────────────────────"
        docker ps --format " {{.Names}}: {{.Status}}" --filter "name=nco-" 2>/dev/null
        echo ""
    fi
}

# Main
if [ "$SHOW_FRONTEND" = true ] && [ "$SHOW_BACKEND" = true ]; then
    echo ""
    echo -e "${BLUE}╔═══════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║           NCO System Status v3.1                  ║${NC}"
    echo -e "${BLUE}╚═══════════════════════════════════════════════════╝${NC}"
    echo ""
fi

if [ "$SHOW_FRONTEND" = true ]; then
    show_frontend_status
fi

if [ "$SHOW_BACKEND" = true ]; then
    show_backend_status
fi

# Quick Links (only show for full status)
if [ "$SHOW_FRONTEND" = true ] && [ "$SHOW_BACKEND" = true ]; then
    echo -e " ${CYAN}Quick Links:${NC}"
    echo " ─────────────────────────────────────────"
    echo "   Dashboard     : http://localhost:6260"
    echo "   NCO API       : http://localhost:6200"
    echo ""
fi
