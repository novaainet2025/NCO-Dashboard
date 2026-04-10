#!/bin/bash
# Auto Issue Logger Hook for Claude Code
# Automatically logs issues, errors, and knowledge to NCO Dashboard Issue Log
#
# Usage: This hook is triggered after tool execution to detect and log issues
# API Endpoint: http://localhost:5173/api/issue-log

API_URL="${NCO_DASHBOARD_URL:-http://localhost:5173}/api/issue-log"
LOG_FILE="/tmp/nco-issue-hook.log"
DEDUPE_FILE="/tmp/nco-issue-dedupe.json"
DEDUPE_MINUTES=5

# Initialize dedupe file if not exists
if [ ! -f "$DEDUPE_FILE" ]; then
  echo '{}' > "$DEDUPE_FILE"
fi

# Function to check if issue was logged recently (deduplication)
is_duplicate() {
  local title_hash=$(echo -n "$1" | md5sum | cut -d' ' -f1)
  local now=$(date +%s)
  local dedupe_window=$((DEDUPE_MINUTES * 60))

  if [ -f "$DEDUPE_FILE" ]; then
    local last_logged=$(cat "$DEDUPE_FILE" | jq -r ".[\"$title_hash\"] // 0" 2>/dev/null || echo "0")
    if [ $((now - last_logged)) -lt $dedupe_window ]; then
      return 0  # Is duplicate
    fi
  fi
  return 1  # Not duplicate
}

# Function to mark issue as logged
mark_logged() {
  local title_hash=$(echo -n "$1" | md5sum | cut -d' ' -f1)
  local now=$(date +%s)

  if [ -f "$DEDUPE_FILE" ]; then
    local temp_file=$(mktemp)
    cat "$DEDUPE_FILE" | jq ". + {\"$title_hash\": $now}" > "$temp_file" 2>/dev/null && mv "$temp_file" "$DEDUPE_FILE"
  fi
}

# Function to log issue to Dashboard
log_issue() {
  local title="$1"
  local description="$2"
  local severity="${3:-medium}"
  local category="${4:-general}"
  local tags="$5"
  local reporter="${6:-claude-code-hook}"

  # Check for duplicates
  if is_duplicate "$title"; then
    echo "[$(date)] Skipped duplicate issue: $title" >> "$LOG_FILE"
    return 0
  fi

  # Build JSON payload
  local payload=$(cat <<EOF
{
  "title": $(echo "$title" | jq -R .),
  "description": $(echo "$description" | jq -R .),
  "severity": "$severity",
  "category": "$category",
  "tags": $tags,
  "reporter": "$reporter",
  "affectedComponents": ["claude-code"],
  "source": "auto-hook"
}
EOF
)

  # Send to API
  local response=$(curl -s -X POST "$API_URL" \
    -H "Content-Type: application/json" \
    -d "$payload" 2>/dev/null)

  local success=$(echo "$response" | jq -r '.success // false' 2>/dev/null)

  if [ "$success" = "true" ]; then
    mark_logged "$title"
    local issue_id=$(echo "$response" | jq -r '.issue.id // "unknown"' 2>/dev/null)
    echo "[$(date)] Logged issue #$issue_id: $title" >> "$LOG_FILE"
    echo "Issue logged: #$issue_id - $title"
    return 0
  else
    echo "[$(date)] Failed to log issue: $title - $response" >> "$LOG_FILE"
    return 1
  fi
}

# Parse input for error patterns
detect_and_log_issues() {
  local input="$1"
  local context="$2"

  # Pattern: Rate limit / Quota exceeded
  if echo "$input" | grep -qiE 'quota.?exceeded|rate.?limit|429|too.?many.?requests|resource.?exhausted'; then
    local ai_match=$(echo "$input" | grep -oiE 'gemini|codex|ollama|claude|copilot|cursor' | head -1)
    log_issue \
      "Rate Limit: ${ai_match:-Unknown AI}" \
      "Rate limit or quota exceeded detected. Context: ${context:-auto-detected}" \
      "medium" \
      "rate_limit" \
      '["rate-limit", "auto-detected"]'
  fi

  # Pattern: Task failure
  if echo "$input" | grep -qiE 'task.?failed|error.*failed|failed.*error|execution.?failed'; then
    log_issue \
      "Task Failure Detected" \
      "Task failure detected during execution. Context: ${context:-auto-detected}" \
      "high" \
      "general" \
      '["task-failure", "auto-detected"]'
  fi

  # Pattern: Network error
  if echo "$input" | grep -qiE '5[0-9][0-9].*error|connection.?refused|timeout|ECONNREFUSED|network.?error'; then
    log_issue \
      "Network Error Detected" \
      "Network or connection error. Context: ${context:-auto-detected}" \
      "high" \
      "network" \
      '["network", "auto-detected"]'
  fi

  # Pattern: Daemon crash
  if echo "$input" | grep -qiE 'daemon.?crash|process.?died|unexpected.?termination|SIGKILL|SIGTERM'; then
    log_issue \
      "Daemon Crash Detected" \
      "Daemon process crash or unexpected termination. Context: ${context:-auto-detected}" \
      "critical" \
      "daemon_crash" \
      '["daemon", "crash", "auto-detected"]'
  fi

  # Pattern: Validation error
  if echo "$input" | grep -qiE 'validation.?error|invalid.*field|required.*field|forbidden.*char'; then
    log_issue \
      "Validation Error" \
      "Input validation error detected. Context: ${context:-auto-detected}" \
      "medium" \
      "general" \
      '["validation", "auto-detected"]'
  fi
}

# Main execution
case "$1" in
  --log)
    # Direct logging: auto-issue-logger.sh --log "Title" "Description" [severity] [category] [tags_json]
    shift
    log_issue "$1" "$2" "${3:-medium}" "${4:-general}" "${5:-'[\"manual\"]'}" "${6:-claude-code}"
    ;;
  --detect)
    # Auto-detect from input: auto-issue-logger.sh --detect "error output" "context"
    shift
    detect_and_log_issues "$1" "$2"
    ;;
  --knowledge)
    # Log knowledge: auto-issue-logger.sh --knowledge "Title" "Content"
    shift
    log_issue "$1" "$2" "low" "general" '["knowledge", "tip"]' "claude-code"
    ;;
  --critical)
    # Log critical: auto-issue-logger.sh --critical "Title" "Description"
    shift
    log_issue "$1" "$2" "critical" "general" '["critical"]' "claude-code"
    ;;
  --check-dedupe)
    # Clean old deduplication entries
    if [ -f "$DEDUPE_FILE" ]; then
      now=$(date +%s)
      temp_file=$(mktemp)
      cat "$DEDUPE_FILE" | jq --argjson now "$now" --argjson window "$((DEDUPE_MINUTES * 60))" \
        'to_entries | map(select(.value > ($now - $window))) | from_entries' > "$temp_file" 2>/dev/null && \
        mv "$temp_file" "$DEDUPE_FILE"
    fi
    ;;
  *)
    echo "Usage: $0 [--log|--detect|--knowledge|--critical|--check-dedupe] [args...]"
    echo ""
    echo "Options:"
    echo "  --log TITLE DESC [SEVERITY] [CATEGORY] [TAGS_JSON]  Log an issue"
    echo "  --detect OUTPUT [CONTEXT]                           Auto-detect issues from output"
    echo "  --knowledge TITLE CONTENT                           Log knowledge/tip"
    echo "  --critical TITLE DESC                               Log critical issue"
    echo "  --check-dedupe                                      Clean old dedupe entries"
    ;;
esac
