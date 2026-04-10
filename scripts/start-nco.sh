#!/bin/bash
# NCO Fast Stack Starter v4.2 (Interactive Menu)
# 병렬 실행 + 최적화된 health check + 스마트 재시작
# Usage: ./scripts/start-nco.sh [번호] 또는 메뉴에서 선택

set +e

# =====================================================
# Fast Node.js Setup (Direct Path Only)
# =====================================================
if [ -d "$HOME/.nvm/versions/node" ]; then
    LATEST_NODE=$(ls -1 "$HOME/.nvm/versions/node" 2>/dev/null | sort -V | tail -1)
    [ -n "$LATEST_NODE" ] && export PATH="$HOME/.nvm/versions/node/$LATEST_NODE/bin:$PATH"
fi

# Verify essentials
command -v node &>/dev/null || { echo "[ERROR] Node.js not found"; exit 1; }
command -v pm2 &>/dev/null || npm install -g pm2 2>/dev/null

# Colors (defined early for PM2 check)
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; CYAN='\033[0;36m'; MAGENTA='\033[0;35m'; NC='\033[0m'
BOLD='\033[1m'; DIM='\033[2m'

# =====================================================
# PM2 Daemon Version Check (Auto-fix node mismatch)
# =====================================================
check_pm2_node_version() {
    local current_node=$(node -v 2>/dev/null)
    local pm2_node=""

    # Check if PM2 daemon is running
    if pm2 ping &>/dev/null 2>&1; then
        # Get Node version from PM2 daemon
        pm2_node=$(pm2 show 0 2>/dev/null | grep "interpreter" | head -1 | grep -oP 'v\d+\.\d+\.\d+' || echo "")
    fi

    # If PM2 daemon exists and uses different Node version, update it
    if [ -n "$pm2_node" ] && [ "$pm2_node" != "$current_node" ]; then
        echo -e "${YELLOW}[!]${NC} PM2 daemon Node version mismatch detected"
        echo -e "    Current Node: ${GREEN}$current_node${NC}"
        echo -e "    PM2 daemon:   ${RED}$pm2_node${NC}"
        echo -e "${BLUE}[NCO]${NC} Updating PM2 daemon to match current Node..."

        pm2 save --force 2>/dev/null || true
        pm2 kill 2>/dev/null
        sleep 1
        pm2 resurrect 2>/dev/null || true

        echo -e "${GREEN}[✓]${NC} PM2 daemon updated to Node $current_node"
    fi
}

# Run PM2 version check at startup
check_pm2_node_version

# Spinner characters for progress display
SPINNER_CHARS="⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"
SPINNER_IDX=0

# Show spinner with elapsed time
show_spinner() {
    local msg="$1"
    local elapsed="$2"
    local char="${SPINNER_CHARS:$SPINNER_IDX:1}"
    SPINNER_IDX=$(( (SPINNER_IDX + 1) % ${#SPINNER_CHARS} ))
    printf "\r${BLUE}[NCO]${NC} ${char} ${msg} ${DIM}(${elapsed}s)${NC}    "
}

# Clear spinner line
clear_spinner() {
    printf "\r\033[K"
}

# Directories
NCO_BACKEND_DIR="/opt/neural-cli-orchestrator"
NCO_DASHBOARD_DIR="/mnt/d/NCO-Dashboard"
NCO_LLM_AGENT_DIR="/opt/nco-llm-agent"
LANGCHAIN_DIR="$NCO_DASHBOARD_DIR/langchain-service"

# Docker command detection
DOCKER_CMD=$(command -v docker 2>/dev/null || echo "")

print_status() { echo -e "${BLUE}[NCO]${NC} $1"; }
print_success() { echo -e "${GREEN}[✓]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[!]${NC} $1"; }

# =====================================================
# Fast Health Checks (0.2s interval) with Progress
# =====================================================
check_health() {
    local url=$1 max_wait=$2 name=$3
    local start_sec=$(date +%s)
    for i in $(seq 1 $max_wait); do
        if curl -s --connect-timeout 1 "$url" 2>/dev/null | grep -qE "healthy|ok|UP"; then
            clear_spinner
            return 0
        fi
        local now_sec=$(date +%s)
        local elapsed=$((now_sec - start_sec))
        show_spinner "Waiting for ${name}..." "$elapsed"
        sleep 0.2
    done
    clear_spinner
    return 1
}

check_port() {
    local port=$1
    curl -s --connect-timeout 0.5 "http://localhost:$port" -o /dev/null 2>/dev/null
}

is_service_healthy() {
    local name=$1
    case $name in
        redis) redis-cli ping &>/dev/null 2>&1 ;;
        api) check_port 6200 ;;
        websocket) check_port 6201 ;;
        llm-agent) check_port 6210 ;;
        langchain) check_port 6270 ;;
        dashboard)
            # Check if port responds (increased timeout for WSL2)
            curl -s --connect-timeout 2 --max-time 3 http://localhost:6260 -o /dev/null 2>/dev/null
            ;;
    esac
}

# Get service status icon
get_status_icon() {
    if is_service_healthy "$1"; then
        echo -e "${GREEN}●${NC}"
    else
        echo -e "${DIM}○${NC}"
    fi
}

# =====================================================
# Service Start Functions
# =====================================================
FORCE_RESTART=false

start_redis() {
    if ! $FORCE_RESTART && is_service_healthy redis; then
        print_success "Redis already running (skipped)"
        return 0
    fi
    print_status "Starting Redis..."
    redis-server --daemonize yes --appendonly yes --dir "$NCO_DASHBOARD_DIR" 2>/dev/null
    sleep 0.3
    redis-cli ping &>/dev/null && print_success "Redis started" || print_error "Redis failed"
}

start_backend_parallel() {
    print_status "Starting NCO Backend (parallel)..."

    if ! $FORCE_RESTART && is_service_healthy api && is_service_healthy websocket; then
        print_success "NCO Backend already running (skipped)"
        return 0
    fi

    if $FORCE_RESTART; then
        pm2 delete nco-api-gateway nco-websocket nco-worker 2>/dev/null || true
        sleep 0.3
    fi

    cd "$NCO_BACKEND_DIR"
    pm2 start ecosystem.config.cjs --silent 2>/dev/null

    if check_health "http://localhost:6200/health" 25 "API"; then
        print_success "NCO API Gateway (6200) + WebSocket (6201)"
    else
        print_error "NCO Backend health check failed"
        return 1
    fi
}

start_llm_agent_async() {
    if ! [ -d "$NCO_LLM_AGENT_DIR" ]; then
        return 0
    fi
    if ! $FORCE_RESTART && is_service_healthy llm-agent; then
        print_success "LLM Agent already running (skipped)"
        return 0
    fi

    print_status "Starting LLM Agent (async)..."
    cd "$NCO_LLM_AGENT_DIR"
    pm2 delete nco-llm-agent 2>/dev/null || true
    pm2 start ecosystem.config.cjs --silent 2>/dev/null &
}

start_langchain_async() {
    if ! [ -d "$LANGCHAIN_DIR" ]; then
        return 0
    fi

    # Check feature flag (auto-start setting from dashboard)
    local FEATURE_FLAGS="$NCO_DASHBOARD_DIR/.nco-workspace/feature-flags.json"
    if [ -f "$FEATURE_FLAGS" ]; then
        local LLM_ENABLED=$(cat "$FEATURE_FLAGS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(str(d.get('advanced',{}).get('llmAgent',True)).lower())" 2>/dev/null || echo "true")
        if [ "$LLM_ENABLED" = "false" ]; then
            print_warning "LangChain disabled in Settings > Features (skipped)"
            return 0
        fi
    fi

    if ! $FORCE_RESTART && is_service_healthy langchain; then
        print_success "LangChain already running (skipped)"
        return 0
    fi

    print_status "Starting LangChain RAG Service (async)..."
    cd "$LANGCHAIN_DIR"
    pm2 delete nco-langchain 2>/dev/null || true

    if [ -f "venv/.installed" ]; then
        pm2 start "$LANGCHAIN_DIR/venv/bin/python" \
            --name "nco-langchain" --cwd "$LANGCHAIN_DIR" --silent \
            -- -m uvicorn src.main:app --host 0.0.0.0 --port 6270 &
    elif [ -f "venv/bin/python" ]; then
        # venv exists but .installed marker missing - try anyway
        pm2 start "$LANGCHAIN_DIR/venv/bin/python" \
            --name "nco-langchain" --cwd "$LANGCHAIN_DIR" --silent \
            -- -m uvicorn src.main:app --host 0.0.0.0 --port 6270 &
    else
        print_warning "LangChain venv not found. Run: cd langchain-service && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt"
    fi
}

start_dashboard_fast() {
    print_status "Starting Dashboard..."

    # Safety Check 1: Is dashboard already responding?
    if ! $FORCE_RESTART && is_service_healthy dashboard; then
        print_success "Dashboard already running (skipped)"
        echo -e "    ${DIM}HMR active - code changes auto-refresh${NC}"
        return 0
    fi

    # Safety Check 2: Is Vite process running? (even if not responding yet)
    if ! $FORCE_RESTART && pgrep -f "vite.*6260" > /dev/null 2>&1; then
        print_warning "Vite process detected (may be starting)"

        # Wait up to 60s for existing Vite to respond with progress
        local start_sec=$(date +%s)
        for i in $(seq 1 60); do
            if is_service_healthy dashboard; then
                clear_spinner
                print_success "Dashboard ready (existing process)"
                echo -e "    ${DIM}HMR active - code changes auto-refresh${NC}"
                return 0
            fi
            local now_sec=$(date +%s)
            local elapsed=$((now_sec - start_sec))
            show_spinner "Waiting for existing Vite..." "$elapsed"
            sleep 1
        done

        clear_spinner
        print_warning "Existing Vite not responding, will restart"
    fi

    # Safety Check 3: Is PM2 nco-dashboard process online?
    if ! $FORCE_RESTART && pm2 list 2>/dev/null | grep -q "nco-dashboard.*online"; then
        local pm2_uptime=$(pm2 list 2>/dev/null | grep "nco-dashboard" | awk '{print $10}')
        print_warning "PM2 dashboard process exists (uptime: $pm2_uptime)"
        echo -e "    ${YELLOW}Use option 6 (Force Restart) to restart${NC}"
        return 0
    fi

    cd "$NCO_DASHBOARD_DIR"

    # Only kill if force restart or no existing process
    if $FORCE_RESTART; then
        print_status "Force restart: stopping existing processes..."
        pm2 delete nco-dashboard 2>/dev/null || true
        pkill -f "vite.*6260" 2>/dev/null || true
        lsof -ti:6260 | xargs kill -9 2>/dev/null || true
        sleep 0.5
    else
        # Clean up only if port is stuck (no process but port in use)
        if lsof -ti:6260 > /dev/null 2>&1 && ! pgrep -f "vite.*6260" > /dev/null 2>&1; then
            print_status "Cleaning stuck port 6260..."
            lsof -ti:6260 | xargs kill -9 2>/dev/null || true
            sleep 0.3
        fi
    fi

    pm2 start npm --name "nco-dashboard" -- run dev --silent 2>/dev/null

    # Wait for Dashboard with animated progress
    local start_sec=$(date +%s)
    local max_wait=120
    local last_status=""

    for i in $(seq 1 $max_wait); do
        local now_sec=$(date +%s)
        local elapsed=$((now_sec - start_sec))

        # Check port status
        local port_open=$(lsof -ti:6260 2>/dev/null)
        local vite_running=$(pgrep -f "vite" 2>/dev/null)

        # Determine current status
        if [ -n "$vite_running" ] && [ -z "$port_open" ]; then
            last_status="Starting Vite..."
        elif [ -n "$port_open" ]; then
            last_status="Building... (port open)"
        else
            last_status="Initializing..."
        fi

        # Check if ready
        local resp=$(curl -s --connect-timeout 1 http://localhost:6260 2>/dev/null | head -c 50)
        if [[ "$resp" == *"<!DOCTYPE"* ]] || [[ "$resp" == *"<html"* ]]; then
            clear_spinner
            print_success "Dashboard ready (6260) - ${elapsed}s"
            echo -e "    ${DIM}HMR active - code changes auto-refresh${NC}"
            return 0
        fi

        # Show animated progress with status
        show_spinner "Dashboard: ${last_status}" "$elapsed"

        # Show milestone messages
        if [ $elapsed -eq 30 ]; then
            clear_spinner
            echo -e "${YELLOW}[!]${NC} Still building... (30s) - Vite is compiling TypeScript"
        elif [ $elapsed -eq 60 ]; then
            clear_spinner
            echo -e "${YELLOW}[!]${NC} Still building... (60s) - This may take longer on first run"
        elif [ $elapsed -eq 90 ]; then
            clear_spinner
            echo -e "${YELLOW}[!]${NC} Still building... (90s) - Check: pm2 logs nco-dashboard"
        fi

        sleep 0.5
    done

    clear_spinner
    print_warning "Dashboard timeout after ${max_wait}s (check: pm2 logs nco-dashboard)"
}

# Production mode dashboard (serve static files)
start_dashboard_prod() {
    print_status "Starting Dashboard (Production Mode)..."

    # Safety Check: Is dashboard already responding?
    if ! $FORCE_RESTART && is_service_healthy dashboard; then
        print_success "Dashboard already running (skipped)"
        echo -e "    ${DIM}Production mode - fast response${NC}"
        return 0
    fi

    cd "$NCO_DASHBOARD_DIR"

    # Check if build exists
    if [ ! -f "dist/index.html" ]; then
        print_warning "Production build not found. Building..."
        npm run build 2>&1 | tail -5
        if [ ! -f "dist/index.html" ]; then
            print_error "Build failed. Falling back to dev mode."
            start_dashboard_fast
            return
        fi
    fi

    # Kill existing dashboard process
    pm2 delete nco-dashboard 2>/dev/null || true
    lsof -ti:6260 | xargs kill -9 2>/dev/null || true
    sleep 0.5

    # Check if serve is installed
    if ! command -v serve &>/dev/null; then
        print_status "Installing serve..."
        npm install -g serve 2>/dev/null
    fi

    # Start with serve
    pm2 start "npx serve dist -l 6260 -s" --name "nco-dashboard" --cwd "$NCO_DASHBOARD_DIR" --silent 2>/dev/null

    # Wait for production server (should be fast)
    local start_sec=$(date +%s)
    for i in $(seq 1 10); do
        if is_service_healthy dashboard; then
            local now_sec=$(date +%s)
            local elapsed=$((now_sec - start_sec))
            clear_spinner
            print_success "Dashboard ready (6260) - ${elapsed}s [PRODUCTION]"
            echo -e "    ${DIM}Fast mode - rebuild needed for code changes${NC}"
            return 0
        fi
        show_spinner "Starting production server..." "$i"
        sleep 0.5
    done

    clear_spinner
    print_warning "Dashboard may still be starting (check: pm2 logs nco-dashboard)"
}

run_dashboard_prod() {
    start_dashboard_prod
    print_success "Dashboard started (Production Mode)"
}

# Rebuild and restart dashboard (for code changes in prod mode)
run_dashboard_rebuild() {
    print_status "Rebuilding Dashboard..."
    cd "$NCO_DASHBOARD_DIR"

    # Stop existing dashboard
    pm2 delete nco-dashboard 2>/dev/null || true
    lsof -ti:6260 | xargs kill -9 2>/dev/null || true

    # Build
    print_status "Running npm build..."
    local build_start=$(date +%s)
    npm run build 2>&1 | tail -10

    if [ ! -f "dist/index.html" ]; then
        print_error "Build failed!"
        return 1
    fi

    local build_end=$(date +%s)
    local build_time=$((build_end - build_start))
    print_success "Build completed (${build_time}s)"

    # Start production server
    start_dashboard_prod
}

wait_async_services() {
    print_status "Checking async services..."
    sleep 1

    if [ -d "$NCO_LLM_AGENT_DIR" ]; then
        if check_health "http://localhost:6210/health" 15 "LLM Agent"; then
            print_success "LLM Agent (6210)"
        else
            print_warning "LLM Agent timeout (may still be starting)"
        fi
    fi

    if [ -d "$LANGCHAIN_DIR" ]; then
        if check_health "http://localhost:6270/health" 15 "LangChain"; then
            print_success "LangChain (6270)"
        else
            print_warning "LangChain timeout (may still be starting)"
        fi
    fi

}

show_summary() {
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  NCO System Started${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  ${CYAN}Services:${NC}"
    is_service_healthy api && echo -e "    • API Gateway    → http://localhost:6200 ${GREEN}✓${NC}"
    is_service_healthy websocket && echo -e "    • WebSocket      → ws://localhost:6201 ${GREEN}✓${NC}"
    is_service_healthy llm-agent && echo -e "    • LLM Agent      → http://localhost:6210 ${GREEN}✓${NC}"
    is_service_healthy langchain && echo -e "    • LangChain      → http://localhost:6270 ${GREEN}✓${NC}"
    is_service_healthy dashboard && echo -e "    • Dashboard      → http://localhost:6260 ${GREEN}✓${NC}"
    is_service_healthy redis && echo -e "    • Redis          → localhost:6379 ${GREEN}✓${NC}"
    echo ""
}

# =====================================================
# Execution Modes
# =====================================================
run_full_stack() {
    start_redis
    start_llm_agent_async &
    start_langchain_async &
    start_backend_parallel
    start_dashboard_fast
    wait
    wait_async_services
    show_summary
}

run_quick() {
    print_status "Quick mode: Redis + Backend + Dashboard only"
    start_redis
    start_backend_parallel
    start_dashboard_fast
    show_summary
}

run_backend_only() {
    start_redis
    start_backend_parallel
    start_llm_agent_async &
    start_langchain_async &
    wait
    wait_async_services
    print_success "Backend started (Frontend not started)"
}

run_dashboard_only() {
    start_dashboard_fast
    print_success "Dashboard started"
}

run_health_check() {
    print_status "Health Check (no restart)"
    echo ""
    local all_healthy=true

    echo -e "  ${CYAN}Service Status:${NC}"

    if is_service_healthy redis; then
        echo -e "    ${GREEN}✓${NC} Redis          → localhost:6379"
    else
        echo -e "    ${RED}✗${NC} Redis          → NOT RUNNING"
        all_healthy=false
    fi

    if is_service_healthy api; then
        echo -e "    ${GREEN}✓${NC} API Gateway    → http://localhost:6200"
    else
        echo -e "    ${RED}✗${NC} API Gateway    → NOT RUNNING"
        all_healthy=false
    fi

    if is_service_healthy websocket; then
        echo -e "    ${GREEN}✓${NC} WebSocket      → ws://localhost:6201"
    else
        echo -e "    ${RED}✗${NC} WebSocket      → NOT RUNNING"
        all_healthy=false
    fi

    if is_service_healthy dashboard; then
        echo -e "    ${GREEN}✓${NC} Dashboard      → http://localhost:6260"
    else
        echo -e "    ${RED}✗${NC} Dashboard      → NOT RUNNING"
        all_healthy=false
    fi

    if is_service_healthy llm-agent; then
        echo -e "    ${GREEN}✓${NC} LLM Agent      → http://localhost:6210"
    else
        echo -e "    ${YELLOW}○${NC} LLM Agent      → not running"
    fi

    if is_service_healthy langchain; then
        echo -e "    ${GREEN}✓${NC} LangChain      → http://localhost:6270"
    else
        echo -e "    ${YELLOW}○${NC} LangChain      → not running"
    fi

    echo ""
    if $all_healthy; then
        print_success "All core services healthy"
    else
        print_warning "Some services not running. Use option 1 to start."
    fi
}

run_pm2_resurrect() {
    print_status "Restoring saved PM2 processes..."
    pm2 resurrect 2>/dev/null
    sleep 2

    print_status "Checking services..."
    sleep 1

    # Quick health verification
    local count=0
    is_service_healthy api && ((count++))
    is_service_healthy websocket && ((count++))
    is_service_healthy dashboard && ((count++))

    if [ $count -ge 2 ]; then
        print_success "PM2 processes restored ($count core services)"
        show_summary
    else
        print_warning "Some services may need manual start"
        run_health_check
    fi
}

# =====================================================
# Interactive Menu
# =====================================================
show_menu() {
    clear
    echo ""
    echo -e "${BLUE}╔═══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║          ${BOLD}NCO Fast Stack Starter v4.2${NC}${BLUE}                         ║${NC}"
    echo -e "${BLUE}╚═══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "  ${CYAN}Current Status:${NC}"
    echo -e "    $(get_status_icon redis) Redis        $(get_status_icon api) API Gateway   $(get_status_icon websocket) WebSocket"
    echo -e "    $(get_status_icon dashboard) Dashboard    $(get_status_icon llm-agent) LLM Agent     $(get_status_icon langchain) LangChain"
    echo ""
    echo -e "  ${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "  ${BOLD}Select an option:${NC}"
    echo ""
    echo -e "    ${GREEN}1${NC}) ${BOLD}Smart Start${NC}        - Full stack (skip healthy services)  ${DIM}~5s${NC}"
    echo -e "    ${GREEN}2${NC}) ${BOLD}Quick Start${NC}        - Redis + Backend + Dashboard only    ${DIM}~3min${NC}"
    echo -e "    ${GREEN}3${NC}) ${BOLD}Backend Only${NC}       - All backend services (no dashboard) ${DIM}~20s${NC}"
    echo -e "    ${GREEN}4${NC}) ${BOLD}Dashboard (Dev)${NC}    - Development mode (HMR, slow start)  ${DIM}~2min${NC}"
    echo -e "    ${GREEN}5${NC}) ${BOLD}Force Restart${NC}      - Restart all (ignore health check)   ${DIM}~3min${NC}"
    echo ""
    echo -e "    ${CYAN}6${NC}) ${BOLD}Health Check${NC}       - Check status only (no restart)      ${DIM}~1s${NC}"
    echo -e "    ${CYAN}7${NC}) ${BOLD}PM2 Resurrect${NC}      - Restore saved PM2 processes         ${DIM}~2s${NC}"
    echo -e "    ${MAGENTA}8${NC}) ${BOLD}Dashboard (Prod)${NC}   - Production mode (fast, no HMR)      ${DIM}~3s${NC}"
    echo -e "    ${MAGENTA}9${NC}) ${BOLD}Rebuild & Restart${NC}  - Build + restart (after code change) ${DIM}~2min${NC}"
    echo ""
    echo -e "    ${RED}0${NC}) Exit"
    echo ""
    echo -e "  ${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "  ${DIM}TIP: Use 8 (Prod) for service, 9 to apply code changes${NC}"
    echo ""
}

# =====================================================
# Main
# =====================================================
main() {
    local start_time=$(date +%s.%N)
    local choice="${1:-}"

    # If no argument, show interactive menu
    if [ -z "$choice" ]; then
        show_menu
        echo -ne "  ${CYAN}Enter choice [1-9, 0 to exit]:${NC} "
        read -r choice
    fi

    echo ""
    echo -e "${BLUE}╔═══════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║    NCO Fast Stack Starter v4.2                    ║${NC}"
    echo -e "${BLUE}╚═══════════════════════════════════════════════════╝${NC}"
    echo ""

    case "$choice" in
        1|"")
            # Default: Smart Start
            run_full_stack
            ;;
        2)
            run_quick
            ;;
        3)
            run_backend_only
            ;;
        4)
            # Dashboard development mode (HMR)
            run_dashboard_only
            ;;
        5)
            FORCE_RESTART=true
            run_full_stack
            ;;
        6)
            # Health check only - no restart
            run_health_check
            ;;
        7)
            # PM2 resurrect - restore saved processes
            run_pm2_resurrect
            ;;
        8)
            # Dashboard production mode (fast, no HMR)
            run_dashboard_prod
            ;;
        9)
            # Rebuild and restart (after code changes)
            run_dashboard_rebuild
            ;;
        0)
            echo -e "  ${YELLOW}Exiting...${NC}"
            exit 0
            ;;
        # Legacy argument support
        --backend-only)
            run_backend_only
            ;;
        --dashboard-only)
            run_dashboard_only
            ;;
        --dashboard-prod)
            run_dashboard_prod
            ;;
        --rebuild)
            run_dashboard_rebuild
            ;;
        --quick)
            run_quick
            ;;
        --force)
            FORCE_RESTART=true
            run_full_stack
            ;;
        *)
            print_error "Invalid option: $choice"
            echo -e "  Usage: $0 [1-9] or run without arguments for menu"
            exit 1
            ;;
    esac

    local end_time=$(date +%s.%N)
    local elapsed=$(echo "$end_time - $start_time" | bc)
    echo -e "  ${CYAN}Total startup time: ${GREEN}${elapsed}s${NC}"
    echo ""
}

main "$@"
