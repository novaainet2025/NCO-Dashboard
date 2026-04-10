#!/bin/bash
# NCO AI Status Line for Claude Code (Enhanced - 9 AIs)
# Shows: Model, API/WS status, 9 AI daemons, Context %, Workspace, Tokens, Cost
#
# STRICT ANTI-FALSE-REPORTING POLICY (2026-01-10)
# ================================================
# This script NEVER displays unverified status as "working" (red).
# Only VERIFIED evidence triggers "working" status.
#
# Color Legend:
# - Green = ready (online, available for tasks)
# - Red = VERIFIED working (has REAL active job or VRAM in use)
# - Yellow = rate-limited
# - Gray = offline, unavailable, or UNVERIFIED
#
# VERIFIED Sources Only (Anti-False-Reporting):
# 1. BullMQ active jobs: redis-cli LLEN bull:nco-{provider}:active > 0
# 2. VRAM usage: nvidia-smi > 10GB (Ollama-specific)
# 3. NCO Tasks API: /api/tasks with provider filter (active status)
#
# FORBIDDEN Sources (cause false positives):
# - /api/commander/active-workers (returns stale/fake data)
# - Any heuristic-based "activity" detection
#
# 9 AI Providers:
#   Cla = Claude Code (Commander)
#   Gem = Gemini (Supervisor)
#   GmA = Gemini API (Supervisor)
#   Cdx = Codex (Worker)
#   Oll = Ollama (Worker)
#   Cop = Copilot (Worker)
#   Cur = Cursor Agent (Analyst)
#   Aid = Aider (Worker)
#   Opn = OpenCode (Super Provider - 75+ LLMs)

# ANSI Color Codes
GREEN='\033[32m'
CYAN='\033[36m'
RED='\033[31m'
YELLOW='\033[33m'
GRAY='\033[90m'
RESET='\033[0m'

# Read Claude Code JSON input from stdin
INPUT=$(cat)

# ===== Claude Code Metrics =====
MODEL=$(echo "$INPUT" | jq -r '.model.display_name // "?"')
PROJECT_DIR=$(echo "$INPUT" | jq -r '.workspace.project_dir // "."')
PROJECT_NAME=${PROJECT_DIR##*/}

# Token usage (with fallback defaults)
INPUT_TOKENS=$(echo "$INPUT" | jq -r '.context_window.total_input_tokens // 0' | grep -E '^[0-9]+$' || echo "0")
OUTPUT_TOKENS=$(echo "$INPUT" | jq -r '.context_window.total_output_tokens // 0' | grep -E '^[0-9]+$' || echo "0")
CONTEXT_SIZE=$(echo "$INPUT" | jq -r '.context_window.context_window_size // 200000' | grep -E '^[0-9]+$' || echo "200000")
COST_RAW=$(echo "$INPUT" | jq -r '.cost.total_cost_usd // 0')
COST=$(printf "%.2f" "$COST_RAW" 2>/dev/null || echo "0.00")

# Ensure numeric values
INPUT_TOKENS=${INPUT_TOKENS:-0}
OUTPUT_TOKENS=${OUTPUT_TOKENS:-0}
CONTEXT_SIZE=${CONTEXT_SIZE:-200000}

# Calculate context usage percentage
TOTAL_TOKENS=$((INPUT_TOKENS + OUTPUT_TOKENS))
if [ "$CONTEXT_SIZE" -gt 0 ] 2>/dev/null; then
    PERCENT_USED=$((TOTAL_TOKENS * 100 / CONTEXT_SIZE))
else
    PERCENT_USED=0
fi

# Format tokens (K for thousands)
format_tokens() {
    local n=${1:-0}
    if [ "$n" -ge 1000 ] 2>/dev/null; then
        echo "$((n / 1000))k"
    else
        echo "$n"
    fi
}

IN_FMT=$(format_tokens $INPUT_TOKENS)
OUT_FMT=$(format_tokens $OUTPUT_TOKENS)

# ===== NCO Backend & WebSocket Status =====
API_STATUS="✗"
WS_STATUS="✗"

# Check NCO API (Backend)
API_HEALTH=$(curl -s --connect-timeout 1 http://localhost:6200/health 2>/dev/null)
if echo "$API_HEALTH" | grep -q '"status".*"healthy"'; then
    API_STATUS="✓"
fi

# Check NCO WebSocket
WS_CHECK=$(curl -s --connect-timeout 1 http://localhost:6201 2>/dev/null)
if [ -n "$WS_CHECK" ]; then
    WS_STATUS="✓"
fi

# ===== Redis Connection Check (Required for BullMQ verification) =====
REDIS_CONNECTED="false"
if redis-cli ping 2>/dev/null | grep -q "PONG"; then
    REDIS_CONNECTED="true"
fi

# ===== AI Provider Status from NCO API =====
PROVIDERS=$(curl -s --connect-timeout 1 http://localhost:6200/api/ai-providers 2>/dev/null)

# ===== NCO Daemons API (PRIMARY: tasks.active per provider) =====
NCO_DAEMONS=$(curl -s --connect-timeout 1 http://localhost:6200/api/daemons 2>/dev/null)

# ===== NCO Tasks API (SECONDARY: active tasks per provider) =====
NCO_TASKS=$(curl -s --connect-timeout 1 http://localhost:6200/api/tasks 2>/dev/null)

# ===== VERIFIED Status Check (Anti-False-Reporting) =====
# Check VRAM for Ollama verification (30B model uses ~17GB)
VRAM_USED=$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits 2>/dev/null | head -1 || echo "0")
VRAM_USED=${VRAM_USED:-0}
# Ollama is VERIFIED working if VRAM > 10GB (model loaded and processing)
OLLAMA_VERIFIED_WORKING="false"
if [ "$VRAM_USED" -gt 10000 ] 2>/dev/null; then
    OLLAMA_VERIFIED_WORKING="true"
fi

# ===== REMOVED: Commander Activity API (FORBIDDEN - returns false data) =====
# NEVER use /api/commander/active-workers - it returns unverified, stale data
# that causes FALSE POSITIVE "working" status display.

if [ -z "$PROVIDERS" ] || echo "$PROVIDERS" | grep -q '"error"'; then
    # NCO offline - show minimal status (all gray)
    echo -e "${CYAN}[${MODEL}]${RESET} API:${GRAY}✗${RESET} WS:${GRAY}✗${RESET} [${GRAY}Cla Gem GmA Cdx Oll Cop Cur Aid Opn${RESET}] | Ctx:${PERCENT_USED}% | 📁 ${PROJECT_NAME} | \$${COST}"
    exit 0
fi

# AI short names mapping (9 providers)
declare -A AI_NAMES=(
    ["claude-code"]="Cla"
    ["gemini"]="Gem"
    ["gemini-api"]="GmA"
    ["codex"]="Cdx"
    ["ollama"]="Oll"
    ["copilot"]="Cop"
    ["cursor-agent"]="Cur"
    ["aider"]="Aid"
    ["opencode"]="Opn"
)

# AI display order (Commander first, then Supervisors, Workers, Analyst, Super Provider)
AI_ORDER=("claude-code" "gemini" "gemini-api" "codex" "ollama" "copilot" "cursor-agent" "aider" "opencode")

# Build AI status string with colors
# Green = online/ready, Red = working, Yellow = rate-limited, Gray = offline
AI_STATUS=""
ONLINE_COUNT=0

for ai in "${AI_ORDER[@]}"; do
    # Get provider status from API
    PROVIDER_STATUS=$(echo "$PROVIDERS" | jq -r ".providers[] | select(.id == \"$ai\") | .status" 2>/dev/null)
    PROVIDER_ENABLED=$(echo "$PROVIDERS" | jq -r ".providers[] | select(.id == \"$ai\") | .enabled" 2>/dev/null)
    SHORT="${AI_NAMES[$ai]}"

    # ===== VERIFIED Working Status Check =====
    # Priority order (first match wins):
    # 1. NCO Daemons API tasks.active (most accurate, from worker process)
    # 2. BullMQ active queue (redis-cli LLEN)
    # 3. NCO Tasks API running/in_progress/realtime status
    # 4. VRAM > 10GB (Ollama only, hardware verification)

    VERIFIED_WORKING="false"
    WORK_SOURCE=""

    # Check 1: NCO Daemons API - tasks.active from worker process (PRIMARY)
    if [ -n "$NCO_DAEMONS" ] && ! echo "$NCO_DAEMONS" | grep -q '"error"'; then
        DAEMON_ACTIVE=$(echo "$NCO_DAEMONS" | jq -r ".daemons[] | select(.id == \"$ai\") | .tasks.active // 0" 2>/dev/null)
        if [ "$DAEMON_ACTIVE" -gt 0 ] 2>/dev/null; then
            VERIFIED_WORKING="true"
            WORK_SOURCE="daemons"
        fi
    fi

    # Check 2: BullMQ active jobs (only if Redis is connected)
    if [ "$VERIFIED_WORKING" = "false" ] && [ "$REDIS_CONNECTED" = "true" ]; then
        ACTIVE_JOBS=$(redis-cli LLEN "bull:nco-${ai}:active" 2>/dev/null || echo "0")
        if [ "$ACTIVE_JOBS" -gt 0 ] 2>/dev/null; then
            VERIFIED_WORKING="true"
            WORK_SOURCE="bullmq"
        fi
    fi

    # Check 3: NCO Tasks API - look for active tasks assigned to this provider
    if [ "$VERIFIED_WORKING" = "false" ] && [ -n "$NCO_TASKS" ]; then
        ACTIVE_TASK_COUNT=$(echo "$NCO_TASKS" | jq -r "[.tasks[]? | select((.ai == \"$ai\" or .provider == \"$ai\") and (.status == \"running\" or .status == \"in_progress\" or .status == \"realtime\"))] | length" 2>/dev/null)
        if [ "$ACTIVE_TASK_COUNT" -gt 0 ] 2>/dev/null; then
            VERIFIED_WORKING="true"
            WORK_SOURCE="tasks"
        fi
    fi

    # Check 4: Ollama-specific VRAM check (hardware verification)
    if [ "$ai" = "ollama" ]; then
        if [ "$OLLAMA_VERIFIED_WORKING" = "true" ]; then
            VERIFIED_WORKING="true"
            WORK_SOURCE="vram"
        elif [ "$WORK_SOURCE" != "daemons" ]; then
            # VRAM < 10GB means NOT working, unless daemons API confirms
            VERIFIED_WORKING="false"
        fi
    fi

    # ===== Determine Display Color =====
    if [ "$PROVIDER_STATUS" = "online" ] && [ "$PROVIDER_ENABLED" = "true" ]; then
        ((ONLINE_COUNT++))

        if [ "$VERIFIED_WORKING" = "true" ]; then
            # VERIFIED working - Red
            AI_STATUS="${AI_STATUS}${RED}${SHORT}${RESET} "
        else
            # Online/Ready - Green
            AI_STATUS="${AI_STATUS}${GREEN}${SHORT}${RESET} "
        fi
    elif [ "$PROVIDER_STATUS" = "rate_limited" ]; then
        # Rate limited - Yellow
        AI_STATUS="${AI_STATUS}${YELLOW}${SHORT}${RESET} "
    else
        # Offline or disabled - Gray
        AI_STATUS="${AI_STATUS}${GRAY}${SHORT}${RESET} "
    fi
done

# ===== Final Status Line =====
# Format: [Model] API:✓ WS:✓ [9 AI status] | Ctx:X% | 📁 Project | $Cost
echo -e "${CYAN}[${MODEL}]${RESET} API:${GREEN}${API_STATUS}${RESET} WS:${GREEN}${WS_STATUS}${RESET} [${AI_STATUS}] ${ONLINE_COUNT}/9 | Ctx:${PERCENT_USED}% | 📁 ${PROJECT_NAME} | \$${COST}"
