#!/bin/bash
# NCO CLI Wrapper v1.0
# Unified command-line interface for Neural CLI Orchestrator (NCO)
# Wraps IPC-Redis infrastructure with simplified NCO branding

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color

# IPC-Redis project root (adjust if needed)
IPC_REDIS_ROOT="${IPC_REDIS_ROOT:-/mnt/d/ipc-redis}"

# Validate IPC-Redis installation
if [ ! -d "$IPC_REDIS_ROOT" ]; then
    echo -e "${RED}❌ Error: IPC-Redis not found at $IPC_REDIS_ROOT${NC}"
    echo -e "${YELLOW}   Set IPC_REDIS_ROOT environment variable if installed elsewhere${NC}"
    exit 1
fi

# Source workspace utilities
if [ -f "$IPC_REDIS_ROOT/lib/workspace-utils.sh" ]; then
    source "$IPC_REDIS_ROOT/lib/workspace-utils.sh"
fi

# Supported AI agents
SUPPORTED_AIS=("gemini" "codex" "ollama" "claude-code" "copilot" "cursor-agent")

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Helper Functions
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

show_help() {
    cat << EOF
${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}
${CYAN}Neural CLI Orchestrator (NCO) - Command Line Interface${NC}
${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}

${GREEN}USAGE:${NC}
    nco <command> [arguments] [options]

${GREEN}COMMANDS:${NC}
    ${YELLOW}start <ai>${NC}              Start AI daemon
    ${YELLOW}stop <ai>${NC}               Stop AI daemon
    ${YELLOW}restart <ai>${NC}            Restart AI daemon
    ${YELLOW}status${NC}                  Show status of all AI daemons
    ${YELLOW}send <ai> <message>${NC}     Send message to specific AI
    ${YELLOW}broadcast <message>${NC}     Broadcast message to all AIs
    ${YELLOW}logs <ai>${NC}               View AI daemon logs (real-time)
    ${YELLOW}health${NC}                  Run comprehensive health check
    ${YELLOW}help${NC}                    Show this help message

${GREEN}SUPPORTED AIs:${NC}
    ${BLUE}gemini${NC}          Google Gemini
    ${BLUE}codex${NC}           OpenAI Codex
    ${BLUE}ollama${NC}          Local Ollama models
    ${BLUE}claude-code${NC}     Anthropic Claude Code
    ${BLUE}copilot${NC}         GitHub Copilot
    ${BLUE}cursor-agent${NC}    Cursor AI Agent

${GREEN}EXAMPLES:${NC}
    ${CYAN}# Start Gemini AI daemon${NC}
    nco start gemini

    ${CYAN}# Stop all AI daemons${NC}
    nco stop all

    ${CYAN}# Check status of all daemons${NC}
    nco status

    ${CYAN}# Send task to Gemini${NC}
    nco send gemini "Analyze the authentication system"

    ${CYAN}# Send task to all AIs (broadcast)${NC}
    nco broadcast "Review the code for security vulnerabilities"

    ${CYAN}# View Gemini logs in real-time${NC}
    nco logs gemini

    ${CYAN}# Run health check${NC}
    nco health

${GREEN}OPTIONS (for send/broadcast):${NC}
    ${YELLOW}--async${NC}        Use async mode (default)
    ${YELLOW}--sync${NC}         Use sync mode
    ${YELLOW}--no-wait${NC}      Fire-and-forget mode (with --async)

${GREEN}ENVIRONMENT:${NC}
    ${YELLOW}IPC_REDIS_ROOT${NC}   Path to IPC-Redis installation (default: /mnt/d/ipc-redis)

${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}
EOF
}

validate_ai_name() {
    local ai="$1"

    # Special cases
    if [ "$ai" == "all" ]; then
        return 0
    fi

    # Check if AI is supported
    for supported in "${SUPPORTED_AIS[@]}"; do
        if [ "$ai" == "$supported" ]; then
            return 0
        fi
    done

    echo -e "${RED}❌ Error: Unknown AI '${ai}'${NC}"
    echo -e "${YELLOW}   Supported AIs: ${SUPPORTED_AIS[*]} all${NC}"
    return 1
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Command Implementations
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

cmd_start() {
    local ai="$1"

    if [ -z "$ai" ]; then
        echo -e "${RED}❌ Error: AI name required${NC}"
        echo -e "${YELLOW}   Usage: nco start <ai>${NC}"
        return 1
    fi

    if [ "$ai" == "all" ]; then
        echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo -e "${CYAN}🚀 Starting all AI daemons...${NC}"
        echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo ""

        for daemon in "${SUPPORTED_AIS[@]}"; do
            echo -e "${BLUE}Starting $daemon...${NC}"
            bash "$IPC_REDIS_ROOT/src/start-ai.sh" "$daemon" || true
            echo ""
        done

        echo -e "${GREEN}✅ All daemons started${NC}"
    else
        validate_ai_name "$ai" || return 1
        bash "$IPC_REDIS_ROOT/src/start-ai.sh" "$ai"
    fi
}

cmd_stop() {
    local ai="$1"

    if [ -z "$ai" ]; then
        echo -e "${RED}❌ Error: AI name required${NC}"
        echo -e "${YELLOW}   Usage: nco stop <ai|all>${NC}"
        return 1
    fi

    if [ "$ai" == "all" ]; then
        echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo -e "${CYAN}⏹️  Stopping all AI daemons...${NC}"
        echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo ""

        for daemon in "${SUPPORTED_AIS[@]}"; do
            echo -e "${BLUE}Stopping $daemon...${NC}"
            bash "$IPC_REDIS_ROOT/src/stop-ai.sh" "$daemon" 2>/dev/null || true
            echo ""
        done

        echo -e "${GREEN}✅ All daemons stopped${NC}"
    else
        validate_ai_name "$ai" || return 1
        bash "$IPC_REDIS_ROOT/src/stop-ai.sh" "$ai"
    fi
}

cmd_restart() {
    local ai="$1"

    if [ -z "$ai" ]; then
        echo -e "${RED}❌ Error: AI name required${NC}"
        echo -e "${YELLOW}   Usage: nco restart <ai|all>${NC}"
        return 1
    fi

    echo -e "${CYAN}🔄 Restarting $ai...${NC}"
    echo ""

    cmd_stop "$ai"
    sleep 2
    cmd_start "$ai"
}

cmd_status() {
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}📊 NCO System Status${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""

    # Get workspace ID if available
    local workspace_id="global"
    if command -v get_workspace_id_with_env >/dev/null 2>&1; then
        workspace_id=$(get_workspace_id_with_env)
    fi

    if [ "$workspace_id" != "global" ]; then
        echo -e "${BLUE}📁 Workspace: ${workspace_id}${NC}"
        echo ""
    fi

    # Check Redis
    echo -e "${BLUE}📦 Redis:${NC}"
    if redis-cli PING >/dev/null 2>&1; then
        echo -e "   ${GREEN}✅ Running${NC}"
    else
        echo -e "   ${RED}❌ Not running${NC}"
    fi
    echo ""

    # Check each AI daemon
    echo -e "${BLUE}🤖 AI Daemons:${NC}"
    for ai in "${SUPPORTED_AIS[@]}"; do
        local pid_file="/tmp/ai-daemon-${ai}.pid"

        # Check workspace-specific PID if available
        if command -v get_pid_file >/dev/null 2>&1 && [ "$workspace_id" != "global" ]; then
            pid_file=$(get_pid_file "$ai" "$workspace_id")
        fi

        if [ -f "$pid_file" ]; then
            local pid=$(cat "$pid_file")
            if ps -p "$pid" > /dev/null 2>&1; then
                local uptime=$(ps -p "$pid" -o etime= | tr -d " ")
                echo -e "   ${GREEN}✅ ${ai}${NC} (PID: $pid, Uptime: $uptime)"
            else
                echo -e "   ${YELLOW}⚠️  ${ai}${NC} (stale PID file)"
            fi
        else
            echo -e "   ${RED}❌ ${ai}${NC} (not running)"
        fi
    done

    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

cmd_send() {
    local ai="$1"
    shift

    if [ -z "$ai" ]; then
        echo -e "${RED}❌ Error: AI name and message required${NC}"
        echo -e "${YELLOW}   Usage: nco send <ai> <message> [--async|--sync] [--no-wait]${NC}"
        return 1
    fi

    validate_ai_name "$ai" || return 1

    # Collect message and flags
    local message=""
    local flags=()

    while [ $# -gt 0 ]; do
        case "$1" in
            --async|--sync|--no-wait)
                flags+=("$1")
                ;;
            *)
                if [ -z "$message" ]; then
                    message="$1"
                else
                    message="$message $1"
                fi
                ;;
        esac
        shift
    done

    if [ -z "$message" ]; then
        echo -e "${RED}❌ Error: Message required${NC}"
        echo -e "${YELLOW}   Usage: nco send <ai> <message> [--async|--sync] [--no-wait]${NC}"
        return 1
    fi

    bash "$IPC_REDIS_ROOT/src/send.sh" "$ai" "$message" "${flags[@]}"
}

cmd_broadcast() {
    shift # Remove 'broadcast' from args

    local message=""
    local flags=()

    while [ $# -gt 0 ]; do
        case "$1" in
            --async|--sync|--no-wait)
                flags+=("$1")
                ;;
            *)
                if [ -z "$message" ]; then
                    message="$1"
                else
                    message="$message $1"
                fi
                ;;
        esac
        shift
    done

    if [ -z "$message" ]; then
        echo -e "${RED}❌ Error: Message required${NC}"
        echo -e "${YELLOW}   Usage: nco broadcast <message> [--async|--sync]${NC}"
        return 1
    fi

    if [ -f "$IPC_REDIS_ROOT/scripts/broadcast.sh" ]; then
        bash "$IPC_REDIS_ROOT/scripts/broadcast.sh" "$message" "${flags[@]}"
    else
        echo -e "${RED}❌ Error: broadcast.sh not found${NC}"
        return 1
    fi
}

cmd_logs() {
    local ai="$1"

    if [ -z "$ai" ]; then
        echo -e "${RED}❌ Error: AI name required${NC}"
        echo -e "${YELLOW}   Usage: nco logs <ai>${NC}"
        return 1
    fi

    validate_ai_name "$ai" || return 1

    local log_file="/tmp/ai-daemon-${ai}-console.log"

    if [ ! -f "$log_file" ]; then
        echo -e "${YELLOW}⚠️  Warning: Log file not found: $log_file${NC}"
        echo -e "${YELLOW}   Daemon may not be running or no logs generated yet${NC}"
        return 1
    fi

    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}📝 Logs for ${ai} (Press Ctrl+C to exit)${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""

    tail -f "$log_file"
}

cmd_health() {
    if [ -f "$IPC_REDIS_ROOT/src/health-check.sh" ]; then
        bash "$IPC_REDIS_ROOT/src/health-check.sh"
    else
        echo -e "${RED}❌ Error: health-check.sh not found${NC}"
        return 1
    fi
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Main Entry Point
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [ $# -eq 0 ]; then
    show_help
    exit 0
fi

COMMAND="$1"
shift

case "$COMMAND" in
    start)
        cmd_start "$@"
        ;;
    stop)
        cmd_stop "$@"
        ;;
    restart)
        cmd_restart "$@"
        ;;
    status)
        cmd_status "$@"
        ;;
    send)
        cmd_send "$@"
        ;;
    broadcast)
        cmd_broadcast "$@"
        ;;
    logs)
        cmd_logs "$@"
        ;;
    health)
        cmd_health "$@"
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        echo -e "${RED}❌ Error: Unknown command '${COMMAND}'${NC}"
        echo ""
        show_help
        exit 1
        ;;
esac
