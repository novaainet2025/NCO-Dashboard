#!/bin/bash
# ============================================================================
# NCO Installation Verification Script
# Checks all NCO components and dependencies
# Usage: ./scripts/recovery/nco-verify.sh [--json|--fix]
# ============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Paths
NCO_DASHBOARD="/mnt/d/NCO-Dashboard"
NCO_BACKEND="/opt/neural-cli-orchestrator"
DB_FILE="$NCO_DASHBOARD/db/nco.db"
BACKUP_LATEST="/mnt/d/NCO-Backups/latest"

# Counters
PASS_COUNT=0
FAIL_COUNT=0
WARN_COUNT=0

# Output mode
JSON_MODE=false
FIX_MODE=false

[[ "$1" == "--json" ]] && JSON_MODE=true
[[ "$1" == "--fix" ]] && FIX_MODE=true

# Result array for JSON output
declare -a RESULTS=()

print_header() {
    if ! $JSON_MODE; then
        echo -e "${CYAN}"
        echo "╔════════════════════════════════════════════════════════════════╗"
        echo "║            NCO Installation Verification                       ║"
        echo "║                 $(date '+%Y-%m-%d %H:%M:%S')                           ║"
        echo "╚════════════════════════════════════════════════════════════════╝"
        echo -e "${NC}"
    fi
}

check_pass() {
    ((PASS_COUNT++))
    if $JSON_MODE; then
        RESULTS+=("{\"check\":\"$1\",\"status\":\"pass\",\"value\":\"$2\"}")
    else
        echo -e "${GREEN}  ✓${NC} $1: $2"
    fi
}

check_fail() {
    ((FAIL_COUNT++))
    if $JSON_MODE; then
        RESULTS+=("{\"check\":\"$1\",\"status\":\"fail\",\"error\":\"$2\"}")
    else
        echo -e "${RED}  ✗${NC} $1: $2"
    fi
}

check_warn() {
    ((WARN_COUNT++))
    if $JSON_MODE; then
        RESULTS+=("{\"check\":\"$1\",\"status\":\"warn\",\"message\":\"$2\"}")
    else
        echo -e "${YELLOW}  !${NC} $1: $2"
    fi
}

section_header() {
    if ! $JSON_MODE; then
        echo ""
        echo -e "${BLUE}━━━ $1 ━━━${NC}"
    fi
}

# ============================================================================
# Core Dependencies
# ============================================================================
check_core_deps() {
    section_header "Core Dependencies"

    # Node.js
    if command -v node &> /dev/null; then
        local node_ver=$(node --version)
        local major_ver=$(echo $node_ver | cut -d'.' -f1 | tr -d 'v')
        if [ "$major_ver" -ge 18 ]; then
            check_pass "Node.js" "$node_ver"
        else
            check_warn "Node.js" "$node_ver (recommend v18+)"
        fi
    else
        check_fail "Node.js" "Not installed"
        $FIX_MODE && echo "  Fix: nvm install 20"
    fi

    # npm
    if command -v npm &> /dev/null; then
        check_pass "npm" "$(npm --version)"
    else
        check_fail "npm" "Not installed"
    fi

    # Redis
    if redis-cli ping &>/dev/null; then
        local redis_ver=$(redis-cli INFO server 2>/dev/null | grep redis_version | cut -d':' -f2 | tr -d '\r')
        check_pass "Redis" "Running (v$redis_ver)"
    else
        check_fail "Redis" "Not running"
        $FIX_MODE && echo "  Fix: sudo service redis-server start"
    fi

    # PM2
    if command -v pm2 &> /dev/null; then
        check_pass "PM2" "$(pm2 --version)"
    else
        check_fail "PM2" "Not installed"
        $FIX_MODE && echo "  Fix: npm install -g pm2"
    fi

    # SQLite
    if command -v sqlite3 &> /dev/null; then
        check_pass "SQLite" "$(sqlite3 --version | cut -d' ' -f1)"
    else
        check_fail "SQLite" "Not installed"
        $FIX_MODE && echo "  Fix: sudo apt-get install sqlite3"
    fi

    # Python
    if command -v python3 &> /dev/null; then
        check_pass "Python3" "$(python3 --version | cut -d' ' -f2)"
    else
        check_warn "Python3" "Not installed (optional)"
    fi
}

# ============================================================================
# AI CLI Tools
# ============================================================================
check_ai_clis() {
    section_header "AI CLI Tools"

    # Claude Code
    if command -v claude &> /dev/null; then
        local claude_ver=$(claude --version 2>/dev/null || echo "installed")
        check_pass "Claude Code" "$claude_ver"
    else
        check_warn "Claude Code" "Not installed"
        $FIX_MODE && echo "  Fix: npm install -g @anthropic-ai/claude-code"
    fi

    # Gemini
    if command -v gemini &> /dev/null; then
        check_pass "Gemini CLI" "Installed"
    else
        check_warn "Gemini CLI" "Not installed"
    fi

    # Codex
    if command -v codex &> /dev/null; then
        check_pass "Codex CLI" "Installed"
    else
        check_warn "Codex CLI" "Not installed"
    fi

    # GitHub Copilot
    if gh extension list 2>/dev/null | grep -q copilot; then
        check_pass "GitHub Copilot" "Installed"
    else
        check_warn "GitHub Copilot" "Not installed"
        $FIX_MODE && echo "  Fix: gh extension install github/gh-copilot"
    fi

    # Ollama (Windows)
    local ollama_path="/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe"
    if [ -f "$ollama_path" ]; then
        check_pass "Ollama (Windows)" "Found at $ollama_path"
    else
        check_warn "Ollama (Windows)" "Not found (check Windows installation)"
    fi
}

# ============================================================================
# NCO System
# ============================================================================
check_nco_system() {
    section_header "NCO System"

    # NCO Dashboard directory
    if [ -d "$NCO_DASHBOARD" ]; then
        check_pass "NCO Dashboard" "$NCO_DASHBOARD"
    else
        check_fail "NCO Dashboard" "Directory not found"
    fi

    # NCO Backend directory
    if [ -d "$NCO_BACKEND" ]; then
        check_pass "NCO Backend" "$NCO_BACKEND"
    else
        check_fail "NCO Backend" "Directory not found"
        $FIX_MODE && echo "  Fix: Run bootstrap script"
    fi

    # NCO API Gateway
    if curl -s http://localhost:6200/health 2>/dev/null | grep -q "healthy"; then
        check_pass "NCO API (6200)" "Healthy"
    else
        check_fail "NCO API (6200)" "Not responding"
        $FIX_MODE && echo "  Fix: cd $NCO_BACKEND && pm2 start ecosystem.config.cjs"
    fi

    # NCO WebSocket
    if timeout 2 bash -c '</dev/tcp/localhost/6201' 2>/dev/null; then
        check_pass "NCO WebSocket (6201)" "Open"
    else
        check_warn "NCO WebSocket (6201)" "Not listening"
    fi

    # Database
    if [ -f "$DB_FILE" ]; then
        if sqlite3 "$DB_FILE" "PRAGMA integrity_check;" 2>/dev/null | grep -q "ok"; then
            local db_size=$(du -h "$DB_FILE" | cut -f1)
            check_pass "Database" "OK ($db_size)"
        else
            check_fail "Database" "Integrity check failed"
        fi
    else
        check_fail "Database" "File not found"
        $FIX_MODE && echo "  Fix: cd $NCO_DASHBOARD/db && node init-db.cjs"
    fi

    # Workspace
    if [ -d "$NCO_DASHBOARD/.nco-workspace" ]; then
        local ws_files=$(find "$NCO_DASHBOARD/.nco-workspace" -type f | wc -l)
        check_pass "Workspace" "$ws_files files"
    else
        check_warn "Workspace" "Directory not found"
    fi
}

# ============================================================================
# Backup System
# ============================================================================
check_backup_system() {
    section_header "Backup System"

    # Backup directory
    if [ -d "/mnt/d/NCO-Backups" ]; then
        check_pass "Backup Directory" "/mnt/d/NCO-Backups"
    else
        check_warn "Backup Directory" "Not created"
        $FIX_MODE && echo "  Fix: mkdir -p /mnt/d/NCO-Backups"
    fi

    # Latest backup
    if [ -f "$BACKUP_LATEST/MANIFEST.json" ]; then
        local backup_time=$(jq -r '.backupTime' "$BACKUP_LATEST/MANIFEST.json" 2>/dev/null)
        check_pass "Latest Backup" "$backup_time"
    else
        check_warn "Latest Backup" "No backup found"
        $FIX_MODE && echo "  Fix: ./scripts/recovery/nco-backup.sh"
    fi

    # Cron job
    if crontab -l 2>/dev/null | grep -q "nco-auto-backup"; then
        check_pass "Auto-backup Cron" "Configured"
    else
        check_warn "Auto-backup Cron" "Not configured"
        $FIX_MODE && echo "  Fix: (crontab -l; echo '0 3 * * * /mnt/d/NCO-Dashboard/scripts/recovery/nco-auto-backup.sh --quiet') | crontab -"
    fi
}

# ============================================================================
# Network Ports
# ============================================================================
check_network() {
    section_header "Network Ports"

    local ports=(6200 6201 6260 6379)
    local names=("NCO API" "NCO WebSocket" "Dashboard" "Redis")

    for i in "${!ports[@]}"; do
        local port=${ports[$i]}
        local name=${names[$i]}

        if lsof -i :$port &>/dev/null || ss -tlnp | grep -q ":$port "; then
            check_pass "Port $port ($name)" "In use"
        else
            check_warn "Port $port ($name)" "Not listening"
        fi
    done
}

# ============================================================================
# PM2 Processes
# ============================================================================
check_pm2_processes() {
    section_header "PM2 Processes"

    if ! command -v pm2 &> /dev/null; then
        check_fail "PM2" "Not installed"
        return
    fi

    local pm2_list=$(pm2 jlist 2>/dev/null)
    if [ -n "$pm2_list" ] && [ "$pm2_list" != "[]" ]; then
        echo "$pm2_list" | jq -r '.[] | "\(.name): \(.pm2_env.status)"' 2>/dev/null | while read line; do
            local name=$(echo "$line" | cut -d':' -f1)
            local status=$(echo "$line" | cut -d':' -f2 | tr -d ' ')

            if [ "$status" == "online" ]; then
                check_pass "PM2: $name" "Online"
            else
                check_warn "PM2: $name" "$status"
            fi
        done
    else
        check_warn "PM2 Processes" "No processes running"
    fi
}

# ============================================================================
# Summary
# ============================================================================
show_summary() {
    if $JSON_MODE; then
        echo "{"
        echo "  \"timestamp\": \"$(date -Iseconds)\","
        echo "  \"summary\": {"
        echo "    \"pass\": $PASS_COUNT,"
        echo "    \"fail\": $FAIL_COUNT,"
        echo "    \"warn\": $WARN_COUNT"
        echo "  },"
        echo "  \"results\": ["
        local first=true
        for result in "${RESULTS[@]}"; do
            if $first; then
                echo "    $result"
                first=false
            else
                echo "    ,$result"
            fi
        done
        echo "  ]"
        echo "}"
    else
        echo ""
        echo -e "${CYAN}═══════════════════════════════════════════════════════════════${NC}"
        echo -e "                         Summary"
        echo -e "${CYAN}═══════════════════════════════════════════════════════════════${NC}"
        echo ""
        echo -e "  ${GREEN}Passed:${NC}   $PASS_COUNT"
        echo -e "  ${RED}Failed:${NC}   $FAIL_COUNT"
        echo -e "  ${YELLOW}Warnings:${NC} $WARN_COUNT"
        echo ""

        if [ $FAIL_COUNT -eq 0 ]; then
            echo -e "  ${GREEN}Status: All critical checks passed!${NC}"
        else
            echo -e "  ${RED}Status: Some checks failed - run with --fix for suggestions${NC}"
        fi
        echo ""

        if [ $WARN_COUNT -gt 0 ] && ! $FIX_MODE; then
            echo -e "  ${YELLOW}Tip: Run with --fix to see fix suggestions${NC}"
            echo ""
        fi
    fi
}

# Main
main() {
    print_header

    check_core_deps
    check_ai_clis
    check_nco_system
    check_backup_system
    check_network
    check_pm2_processes

    show_summary

    # Exit code based on failures
    [ $FAIL_COUNT -eq 0 ]
}

main
