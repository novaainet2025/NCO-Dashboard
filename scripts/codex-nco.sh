#!/bin/bash
# Codex CLI NCO Integration Wrapper
# Provides unified access to all NCO features via NCO Gateway
# Version: 1.0.0

set -euo pipefail

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Configuration
CONFIG_FILE="${NCO_CONFIG_FILE:-.nco-workspace/codex-cli-config.json}"
NCO_API_URL="${NCO_API_URL:-http://localhost:6200}"
NCO_API_TOKEN="${NCO_API_TOKEN:-nco_secret_key_change_me_in_production}"
CODEX_PROVIDER="codex"
TIMEOUT="${NCO_TIMEOUT:-90}"

# Load configuration if exists
if [ -f "$CONFIG_FILE" ]; then
  NCO_API_URL=$(jq -r '.nco.apiBaseURL // empty' "$CONFIG_FILE" 2>/dev/null || echo "$NCO_API_URL")
  NCO_API_TOKEN=$(jq -r '.nco.apiToken // empty' "$CONFIG_FILE" 2>/dev/null || echo "$NCO_API_TOKEN")
  TIMEOUT=$(jq -r '.nco.timeout // 90000' "$CONFIG_FILE" 2>/dev/null | awk '{print int($1/1000)}' || echo "$TIMEOUT")
fi

# Helper functions
log_info() {
  echo -e "${CYAN}[INFO]${NC} $1" >&2
}

log_error() {
  echo -e "${RED}[ERROR]${NC} $1" >&2
}

log_success() {
  echo -e "${GREEN}[SUCCESS]${NC} $1" >&2
}

log_warn() {
  echo -e "${YELLOW}[WARN]${NC} $1" >&2
}

# Check NCO Gateway health
check_health() {
  local response
  response=$(curl -s -w "\n%{http_code}" --max-time 5 "$NCO_API_URL/health" 2>/dev/null || echo "000")
  local http_code=$(echo "$response" | tail -n1)
  
  if [ "$http_code" == "200" ]; then
    return 0
  else
    return 1
  fi
}

# Check rate limit before operation
check_rate_limit() {
  local ai="${1:-$CODEX_PROVIDER}"
  local response
  response=$(curl -s --max-time 5 \
    -H "Authorization: Bearer $NCO_API_TOKEN" \
    "$NCO_API_URL/api/rate-limits/check?ai=$ai" 2>/dev/null || echo '{"available":false}')
  
  local available=$(echo "$response" | jq -r '.available // false' 2>/dev/null || echo "false")
  
  if [ "$available" == "true" ]; then
    return 0
  else
    local retry_after=$(echo "$response" | jq -r '.retryAfter // 0' 2>/dev/null || echo "0")
    log_warn "Rate limited. Retry after ${retry_after}s"
    return 1
  fi
}

# Make API call with error handling
api_call() {
  local method="$1"
  local endpoint="$2"
  local data="${3:-}"
  local retries="${4:-3}"
  local retry_delay=1
  
  local url="$NCO_API_URL$endpoint"
  local curl_args=(
    -X "$method"
    -H "Content-Type: application/json"
    -H "Authorization: Bearer $NCO_API_TOKEN"
    --max-time "$TIMEOUT"
    -s
    -w "\n%{http_code}"
  )
  
  if [ -n "$data" ]; then
    curl_args+=(-d "$data")
  fi
  
  for i in $(seq 1 "$retries"); do
    local response
    response=$(curl "${curl_args[@]}" "$url" 2>/dev/null || echo "000")
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" == "200" ] || [ "$http_code" == "201" ]; then
      echo "$body"
      return 0
    elif [ "$http_code" == "429" ]; then
      log_error "Rate limited (HTTP 429)"
      local retry_after=$(echo "$body" | jq -r '.retryAfter // 60' 2>/dev/null || echo "60")
      log_info "Waiting ${retry_after}s before retry..."
      sleep "$retry_after"
      continue
    elif [ "$http_code" == "000" ]; then
      log_warn "Network error. Retry $i/$retries..."
      sleep "$retry_delay"
      retry_delay=$((retry_delay * 2))
      continue
    else
      log_error "HTTP $http_code: $body"
      return 1
    fi
  done
  
  log_error "Failed after $retries retries"
  return 1
}

# Commands
cmd_task_submit() {
  local prompt="$1"
  local task_name="${2:-$(echo "$prompt" | cut -c1-50)}"
  
  # Check rate limit first
  if ! check_rate_limit "$CODEX_PROVIDER"; then
    log_error "Cannot submit task: rate limited"
    return 1
  fi
  
  # Sanitize prompt (remove newlines, trim)
  local sanitized_prompt=$(echo "$prompt" | tr '\n' ' ' | sed 's/  */ /g' | xargs)
  
  local payload=$(jq -n \
    --arg ai "$CODEX_PROVIDER" \
    --arg prompt "$sanitized_prompt" \
    --arg task_name "$task_name" \
    '{
      ai: $ai,
      prompt: $prompt,
      task_name: $task_name,
      metadata: {
        source: "codex-cli",
        workspace: "/mnt/d/NCO-Dashboard"
      }
    }')
  
  log_info "Submitting task to Codex..."
  local response
  response=$(api_call "POST" "/api/tasks" "$payload")
  
  if [ $? -eq 0 ]; then
    local task_id=$(echo "$response" | jq -r '.taskId // empty' 2>/dev/null || echo "")
    log_success "Task submitted: $task_id"
    echo "$task_id"
    return 0
  else
    return 1
  fi
}

cmd_task_status() {
  local task_id="$1"
  
  log_info "Getting task status: $task_id"
  local response
  response=$(api_call "GET" "/api/tasks/$task_id?ai=$CODEX_PROVIDER")
  
  if [ $? -eq 0 ]; then
    echo "$response" | jq '.'
    return 0
  else
    return 1
  fi
}

cmd_chat_send() {
  local message="$1"
  
  # Check rate limit first
  if ! check_rate_limit "$CODEX_PROVIDER"; then
    log_error "Cannot send message: rate limited"
    return 1
  fi
  
  local payload=$(jq -n \
    --arg message "$message" \
    --arg ai "$CODEX_PROVIDER" \
    '{
      message: $message,
      ai: $ai,
      workspace: "default"
    }')
  
  log_info "Sending message to Codex..."
  local response
  response=$(api_call "POST" "/api/chat/messages" "$payload")
  
  if [ $? -eq 0 ]; then
    echo "$response" | jq -r '.response // .message // empty' 2>/dev/null || echo "$response"
    return 0
  else
    return 1
  fi
}

cmd_parallel_chat() {
  local message="$1"
  local ais="${2:-codex,gemini,claude-code}"
  
  local payload=$(jq -n \
    --arg message "$message" \
    --arg ais "$ais" \
    '{
      message: $message,
      ais: ($ais | split(",")),
      timeout: 60000
    }')
  
  log_info "Sending parallel message to: $ais"
  local response
  response=$(api_call "POST" "/api/chat/parallel" "$payload")
  
  if [ $? -eq 0 ]; then
    echo "$response" | jq '.'
    return 0
  else
    return 1
  fi
}

cmd_daemon_status() {
  log_info "Getting daemon status..."
  local response
  response=$(api_call "GET" "/api/daemons")
  
  if [ $? -eq 0 ]; then
    echo "$response" | jq '.[] | select(.name=="codex")'
    return 0
  else
    return 1
  fi
}

cmd_daemon_start() {
  log_info "Starting Codex daemon..."
  local response
  response=$(api_call "POST" "/api/daemons/$CODEX_PROVIDER/start")
  
  if [ $? -eq 0 ]; then
    log_success "Codex daemon started"
    echo "$response" | jq '.'
    return 0
  else
    return 1
  fi
}

cmd_daemon_stop() {
  log_info "Stopping Codex daemon..."
  local response
  response=$(api_call "POST" "/api/daemons/$CODEX_PROVIDER/stop")
  
  if [ $? -eq 0 ]; then
    log_success "Codex daemon stopped"
    echo "$response" | jq '.'
    return 0
  else
    return 1
  fi
}

cmd_providers_list() {
  log_info "Listing AI providers..."
  local response
  response=$(api_call "GET" "/api/ai-providers/enabled")
  
  if [ $? -eq 0 ]; then
    echo "$response" | jq '.'
    return 0
  else
    return 1
  fi
}

cmd_rate_limit_check() {
  log_info "Checking rate limit for Codex..."
  if check_rate_limit "$CODEX_PROVIDER"; then
    log_success "Codex is available (not rate limited)"
    return 0
  else
    log_error "Codex is rate limited"
    return 1
  fi
}

cmd_health_check() {
  log_info "Checking NCO Gateway health..."
  if check_health; then
    log_success "NCO Gateway is healthy"
    local response
    response=$(curl -s --max-time 5 "$NCO_API_URL/health" 2>/dev/null || echo '{}')
    echo "$response" | jq '.'
    return 0
  else
    log_error "NCO Gateway is not responding"
    return 1
  fi
}

# Show help
show_help() {
  cat << EOF
${CYAN}Codex CLI NCO Integration${NC}

${GREEN}USAGE:${NC}
  codex-nco <command> [arguments]

${GREEN}COMMANDS:${NC}
  ${YELLOW}health${NC}                    Check NCO Gateway health
  ${YELLOW}task-submit <prompt>${NC}      Submit task to Codex
  ${YELLOW}task-status <task-id>${NC}    Get task status
  ${YELLOW}chat-send <message>${NC}      Send chat message to Codex
  ${YELLOW}parallel <message> [ais]${NC} Send parallel message (default: codex,gemini,claude-code)
  ${YELLOW}daemon-status${NC}            Get Codex daemon status
  ${YELLOW}daemon-start${NC}             Start Codex daemon
  ${YELLOW}daemon-stop${NC}              Stop Codex daemon
  ${YELLOW}providers${NC}                List enabled AI providers
  ${YELLOW}rate-limit${NC}               Check rate limit status

${GREEN}ENVIRONMENT:${NC}
  NCO_API_URL          NCO Gateway URL (default: http://localhost:6200)
  NCO_API_TOKEN       API token (default: from config file)
  NCO_CONFIG_FILE      Config file path (default: .nco-workspace/codex-cli-config.json)

${GREEN}EXAMPLES:${NC}
  codex-nco health
  codex-nco task-submit "Analyze this code"
  codex-nco chat-send "Hello, Codex!"
  codex-nco parallel "Review this PR" "codex,gemini"
  codex-nco daemon-status
  codex-nco rate-limit

EOF
}

# Main entry point
if [ $# -eq 0 ]; then
  show_help
  exit 0
fi

COMMAND="$1"
shift

# Verify NCO Gateway is accessible
if ! check_health >/dev/null 2>&1; then
  log_error "NCO Gateway is not accessible at $NCO_API_URL"
  log_info "Make sure NCO is running: npm run nco:start"
  exit 1
fi

case "$COMMAND" in
  health)
    cmd_health_check
    ;;
  task-submit)
    if [ $# -lt 1 ]; then
      log_error "Usage: codex-nco task-submit <prompt> [task-name]"
      exit 1
    fi
    cmd_task_submit "$1" "${2:-}"
    ;;
  task-status)
    if [ $# -lt 1 ]; then
      log_error "Usage: codex-nco task-status <task-id>"
      exit 1
    fi
    cmd_task_status "$1"
    ;;
  chat-send)
    if [ $# -lt 1 ]; then
      log_error "Usage: codex-nco chat-send <message>"
      exit 1
    fi
    cmd_chat_send "$1"
    ;;
  parallel)
    if [ $# -lt 1 ]; then
      log_error "Usage: codex-nco parallel <message> [ais]"
      exit 1
    fi
    cmd_parallel_chat "$1" "${2:-}"
    ;;
  daemon-status)
    cmd_daemon_status
    ;;
  daemon-start)
    cmd_daemon_start
    ;;
  daemon-stop)
    cmd_daemon_stop
    ;;
  providers)
    cmd_providers_list
    ;;
  rate-limit)
    cmd_rate_limit_check
    ;;
  help|--help|-h)
    show_help
    ;;
  *)
    log_error "Unknown command: $COMMAND"
    show_help
    exit 1
    ;;
esac
