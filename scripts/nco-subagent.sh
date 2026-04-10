#!/bin/bash
#
# NCO Subagent CLI
# 모든 AI (Gemini, Ollama, Codex, Copilot, Claude, Cursor)가
# Claude Code 서브에이전트를 생성하고 제어할 수 있는 CLI 도구
#
# Usage:
#   nco-subagent spawn <type> <prompt> [--caller <ai>]
#   nco-subagent parallel <json-file>
#   nco-subagent list
#   nco-subagent status <id>
#   nco-subagent stop <id>
#   nco-subagent agents
#   nco-subagent register <name> <description> [--tools <tools>] [--model <model>]
#

NCO_API="${NCO_API_URL:-http://localhost:6260}"
CALLER="${NCO_CALLER:-unknown}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

print_header() {
    echo -e "${CYAN}╔════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║${NC}  ${BLUE}NCO Subagent Orchestration${NC}                               ${CYAN}║${NC}"
    echo -e "${CYAN}║${NC}  Multi-AI Claude Code Subagent Controller                  ${CYAN}║${NC}"
    echo -e "${CYAN}╚════════════════════════════════════════════════════════════╝${NC}"
}

print_usage() {
    print_header
    echo ""
    echo -e "${YELLOW}Usage:${NC}"
    echo "  nco-subagent spawn <type> \"<prompt>\" [--caller <ai>]"
    echo "  nco-subagent parallel <json-file>"
    echo "  nco-subagent list"
    echo "  nco-subagent status <id>"
    echo "  nco-subagent stop <id>"
    echo "  nco-subagent agents"
    echo "  nco-subagent register <name> \"<description>\" [--tools <tools>] [--model <model>]"
    echo ""
    echo -e "${YELLOW}Subagent Types:${NC}"
    echo "  Explore         - Fast codebase exploration (Haiku)"
    echo "  Plan            - Implementation planning (Sonnet)"
    echo "  general-purpose - Complex multi-step tasks (Sonnet)"
    echo ""
    echo -e "${YELLOW}Examples:${NC}"
    echo "  # Spawn an Explore subagent"
    echo "  nco-subagent spawn Explore \"Find all React hooks in src/\" --caller gemini"
    echo ""
    echo "  # Run parallel analysis"
    echo "  nco-subagent parallel ./agents.json"
    echo ""
    echo "  # List all running subagents"
    echo "  nco-subagent list"
    echo ""
    echo "  # Check subagent status"
    echo "  nco-subagent status abc123"
    echo ""
    echo "  # Register custom agent"
    echo "  nco-subagent register code-reviewer \"Review code quality\" --tools Read,Grep,Glob"
    echo ""
    echo -e "${YELLOW}Environment Variables:${NC}"
    echo "  NCO_API_URL  - NCO API endpoint (default: http://localhost:6260)"
    echo "  NCO_CALLER   - AI caller identifier (gemini, ollama, codex, copilot, etc.)"
}

# Spawn a subagent
spawn_subagent() {
    local type="$1"
    local prompt="$2"
    shift 2

    # Parse optional arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --caller)
                CALLER="$2"
                shift 2
                ;;
            *)
                shift
                ;;
        esac
    done

    if [ -z "$type" ] || [ -z "$prompt" ]; then
        echo -e "${RED}Error: type and prompt are required${NC}"
        echo "Usage: nco-subagent spawn <type> \"<prompt>\" [--caller <ai>]"
        exit 1
    fi

    echo -e "${BLUE}Spawning ${type} subagent...${NC}"
    echo -e "Caller: ${YELLOW}${CALLER}${NC}"
    echo -e "Prompt: ${prompt}"
    echo ""

    response=$(curl -s -X POST "${NCO_API}/api/subagent/spawn" \
        -H "Content-Type: application/json" \
        -d "{\"type\": \"${type}\", \"prompt\": \"${prompt}\", \"caller\": \"${CALLER}\"}")

    success=$(echo "$response" | grep -o '"success":true')

    if [ -n "$success" ]; then
        agent_id=$(echo "$response" | grep -o '"agentId":"[^"]*"' | cut -d'"' -f4)
        echo -e "${GREEN}✓ Subagent spawned successfully${NC}"
        echo -e "  Agent ID: ${CYAN}${agent_id}${NC}"
        echo ""
        echo -e "Check status: ${YELLOW}nco-subagent status ${agent_id}${NC}"
    else
        echo -e "${RED}✗ Failed to spawn subagent${NC}"
        echo "$response"
        exit 1
    fi
}

# Run parallel subagents
parallel_subagents() {
    local json_file="$1"

    if [ -z "$json_file" ]; then
        echo -e "${RED}Error: JSON file is required${NC}"
        echo "Usage: nco-subagent parallel <json-file>"
        exit 1
    fi

    if [ ! -f "$json_file" ]; then
        echo -e "${RED}Error: File not found: ${json_file}${NC}"
        exit 1
    fi

    echo -e "${BLUE}Running parallel subagents...${NC}"

    response=$(curl -s -X POST "${NCO_API}/api/subagent/parallel" \
        -H "Content-Type: application/json" \
        -d @"$json_file")

    success=$(echo "$response" | grep -o '"success":true')

    if [ -n "$success" ]; then
        batch_id=$(echo "$response" | grep -o '"batchId":"[^"]*"' | cut -d'"' -f4)
        total=$(echo "$response" | grep -o '"total":[0-9]*' | cut -d':' -f2)
        echo -e "${GREEN}✓ Spawned ${total} parallel subagents${NC}"
        echo -e "  Batch ID: ${CYAN}${batch_id}${NC}"
    else
        echo -e "${RED}✗ Failed to spawn parallel subagents${NC}"
        echo "$response"
        exit 1
    fi
}

# List subagents
list_subagents() {
    echo -e "${BLUE}Listing subagents...${NC}"
    echo ""

    response=$(curl -s "${NCO_API}/api/subagent/list")

    total=$(echo "$response" | grep -o '"total":[0-9]*' | cut -d':' -f2)
    running=$(echo "$response" | grep -o '"running":[0-9]*' | cut -d':' -f2)
    completed=$(echo "$response" | grep -o '"completed":[0-9]*' | cut -d':' -f2)

    echo -e "Total: ${CYAN}${total:-0}${NC} | Running: ${YELLOW}${running:-0}${NC} | Completed: ${GREEN}${completed:-0}${NC}"
    echo ""

    # Pretty print agents
    echo "$response" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    for agent in data.get('agents', []):
        status_color = '\033[33m' if agent['status'] == 'running' else '\033[32m' if agent['status'] == 'completed' else '\033[31m'
        print(f\"  {agent['id']}: {status_color}{agent['status']}\033[0m ({agent['type']}) - {agent.get('caller', 'unknown')}\")
except:
    pass
" 2>/dev/null || echo "$response"
}

# Get subagent status
get_status() {
    local id="$1"

    if [ -z "$id" ]; then
        echo -e "${RED}Error: agent ID is required${NC}"
        echo "Usage: nco-subagent status <id>"
        exit 1
    fi

    echo -e "${BLUE}Getting status for ${id}...${NC}"
    echo ""

    response=$(curl -s "${NCO_API}/api/subagent/status?id=${id}")

    success=$(echo "$response" | grep -o '"success":true')

    if [ -n "$success" ]; then
        status=$(echo "$response" | grep -o '"status":"[^"]*"' | cut -d'"' -f4)
        progress=$(echo "$response" | grep -o '"progress":[0-9]*' | cut -d':' -f2)

        # Status color
        case "$status" in
            "running") status_color="${YELLOW}" ;;
            "completed") status_color="${GREEN}" ;;
            "failed"|"stopped") status_color="${RED}" ;;
            *) status_color="${NC}" ;;
        esac

        echo -e "Status: ${status_color}${status}${NC}"
        echo -e "Progress: ${progress}%"
        echo ""

        # Show result if completed
        if [ "$status" = "completed" ]; then
            echo -e "${GREEN}Result:${NC}"
            echo "$response" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    result = data.get('result', '')
    print(result)
except:
    pass
" 2>/dev/null
        fi
    else
        echo -e "${RED}✗ Agent not found or error occurred${NC}"
        echo "$response"
        exit 1
    fi
}

# Stop subagent
stop_subagent() {
    local id="$1"

    if [ -z "$id" ]; then
        echo -e "${RED}Error: agent ID is required${NC}"
        echo "Usage: nco-subagent stop <id>"
        exit 1
    fi

    echo -e "${BLUE}Stopping subagent ${id}...${NC}"

    response=$(curl -s -X POST "${NCO_API}/api/subagent/stop" \
        -H "Content-Type: application/json" \
        -d "{\"id\": \"${id}\"}")

    success=$(echo "$response" | grep -o '"success":true')

    if [ -n "$success" ]; then
        echo -e "${GREEN}✓ Subagent stopped${NC}"
    else
        echo -e "${RED}✗ Failed to stop subagent${NC}"
        echo "$response"
        exit 1
    fi
}

# List available agents
list_agents() {
    echo -e "${BLUE}Available Agents:${NC}"
    echo ""

    response=$(curl -s "${NCO_API}/api/agents")

    echo "$response" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    for agent in data.get('agents', []):
        scope = agent.get('scope', 'custom')
        scope_color = '\033[36m' if scope == 'builtin' else '\033[33m'
        print(f\"  {scope_color}[{scope}]\033[0m {agent['name']}\")
        print(f\"         {agent['description']}\")
        tools = agent.get('tools', [])
        if tools:
            print(f\"         Tools: {', '.join(tools)}\")
        print(f\"         Model: {agent.get('model', 'sonnet')}\")
        print()
except Exception as e:
    print(str(e))
" 2>/dev/null || echo "$response"
}

# Register custom agent
register_agent() {
    local name="$1"
    local description="$2"
    shift 2

    local tools=""
    local model="sonnet"

    # Parse optional arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --tools)
                tools="$2"
                shift 2
                ;;
            --model)
                model="$2"
                shift 2
                ;;
            *)
                shift
                ;;
        esac
    done

    if [ -z "$name" ] || [ -z "$description" ]; then
        echo -e "${RED}Error: name and description are required${NC}"
        echo "Usage: nco-subagent register <name> \"<description>\" [--tools <tools>] [--model <model>]"
        exit 1
    fi

    echo -e "${BLUE}Registering agent: ${name}...${NC}"

    # Build tools array
    tools_json="[]"
    if [ -n "$tools" ]; then
        tools_json=$(echo "$tools" | tr ',' '\n' | sed 's/^/"/;s/$/"/' | tr '\n' ',' | sed 's/,$//' | sed 's/^/[/;s/$/]/')
    fi

    response=$(curl -s -X POST "${NCO_API}/api/agents/register" \
        -H "Content-Type: application/json" \
        -d "{\"name\": \"${name}\", \"description\": \"${description}\", \"tools\": ${tools_json}, \"model\": \"${model}\"}")

    success=$(echo "$response" | grep -o '"success":true')

    if [ -n "$success" ]; then
        echo -e "${GREEN}✓ Agent registered successfully${NC}"
        echo -e "  Name: ${CYAN}${name}${NC}"
        echo -e "  Description: ${description}"
        [ -n "$tools" ] && echo -e "  Tools: ${tools}"
        echo -e "  Model: ${model}"
    else
        echo -e "${RED}✗ Failed to register agent${NC}"
        echo "$response"
        exit 1
    fi
}

# Main command handler
case "$1" in
    spawn)
        shift
        spawn_subagent "$@"
        ;;
    parallel)
        shift
        parallel_subagents "$@"
        ;;
    list)
        list_subagents
        ;;
    status)
        shift
        get_status "$@"
        ;;
    stop)
        shift
        stop_subagent "$@"
        ;;
    agents)
        list_agents
        ;;
    register)
        shift
        register_agent "$@"
        ;;
    help|--help|-h)
        print_usage
        ;;
    *)
        print_usage
        exit 1
        ;;
esac
