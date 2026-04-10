#!/bin/bash
# Codex CLI NCO Features Verification Script
# Verifies that Codex CLI can access ALL NCO features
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
NCO_API_URL="${NCO_API_URL:-http://localhost:6200}"
NCO_API_TOKEN="${NCO_API_TOKEN:-nco_secret_key_change_me_in_production}"
CODEX_PROVIDER="codex"

# Statistics
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0
SKIPPED_TESTS=0

# Test result tracking
declare -A TEST_RESULTS

# Helper functions
log_test() {
  local test_name="$1"
  local status="$2"
  local message="${3:-}"
  
  TOTAL_TESTS=$((TOTAL_TESTS + 1))
  
  case "$status" in
    PASS)
      PASSED_TESTS=$((PASSED_TESTS + 1))
      TEST_RESULTS["$test_name"]="PASS"
      echo -e "${GREEN}✓${NC} $test_name${message:+: $message}"
      ;;
    FAIL)
      FAILED_TESTS=$((FAILED_TESTS + 1))
      TEST_RESULTS["$test_name"]="FAIL"
      echo -e "${RED}✗${NC} $test_name${message:+: $message}"
      ;;
    SKIP)
      SKIPPED_TESTS=$((SKIPPED_TESTS + 1))
      TEST_RESULTS["$test_name"]="SKIP"
      echo -e "${YELLOW}⊘${NC} $test_name${message:+: $message}"
      ;;
  esac
}

test_api_call() {
  local test_name="$1"
  local method="$2"
  local endpoint="$3"
  local data="${4:-}"
  local expected_status="${5:-200}"
  
  local curl_args=(
    -X "$method"
    -H "Content-Type: application/json"
    -H "Authorization: Bearer $NCO_API_TOKEN"
    --max-time 10
    -s
    -w "\n%{http_code}"
  )
  
  if [ -n "$data" ]; then
    curl_args+=(-d "$data")
  fi
  
  local response
  response=$(curl "${curl_args[@]}" "$NCO_API_URL$endpoint" 2>/dev/null || echo "000")
  local http_code=$(echo "$response" | tail -n1)
  local body=$(echo "$response" | sed '$d')
  
  if [ "$http_code" == "$expected_status" ] || ([ "$expected_status" == "200" ] && [ "$http_code" == "201" ]); then
    log_test "$test_name" "PASS" "HTTP $http_code"
    return 0
  else
    log_test "$test_name" "FAIL" "Expected HTTP $expected_status, got $http_code"
    return 1
  fi
}

# Feature Tests
test_health_check() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Health & Monitoring Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "Health Check" "GET" "/health" "" "200"
}

test_task_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Task Management Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  # Submit task
  local task_payload=$(jq -n \
    --arg ai "$CODEX_PROVIDER" \
    --arg prompt "Test task" \
    '{
      ai: $ai,
      prompt: $prompt,
      task_name: "Verification Test Task",
      metadata: { source: "codex-cli-verification" }
    }')
  
  local response
  response=$(curl -s -X POST \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $NCO_API_TOKEN" \
    --max-time 10 \
    -d "$task_payload" \
    "$NCO_API_URL/api/tasks" 2>/dev/null || echo '{}')
  
  local task_id=$(echo "$response" | jq -r '.taskId // empty' 2>/dev/null || echo "")
  
  if [ -n "$task_id" ]; then
    log_test "Task Submission" "PASS" "Task ID: $task_id"
    
    # Get task status
    sleep 1
    test_api_call "Task Status" "GET" "/api/tasks/$task_id?ai=$CODEX_PROVIDER" "" "200"
  else
    log_test "Task Submission" "FAIL" "No task ID returned"
  fi
  
  # Queue metrics
  test_api_call "Queue Metrics" "GET" "/api/queue/metrics?ai=$CODEX_PROVIDER" "" "200"
}

test_chat_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Chat Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  # List AIs
  test_api_call "List AIs" "GET" "/api/chat/ais" "" "200"
  
  # Send message
  local chat_payload=$(jq -n \
    --arg message "Test message" \
    --arg ai "$CODEX_PROVIDER" \
    '{
      message: $message,
      ai: $ai,
      workspace: "default"
    }')
  
  test_api_call "Send Message" "POST" "/api/chat/messages" "$chat_payload" "200"
  
  # Parallel chat
  local parallel_payload=$(jq -n \
    --arg message "Test parallel" \
    '{
      message: $message,
      ais: ["codex"],
      timeout: 30000
    }')
  
  test_api_call "Parallel Chat" "POST" "/api/chat/parallel" "$parallel_payload" "200"
  
  # Discussion mode
  local discussion_payload=$(jq -n \
    --arg message "Test discussion" \
    '{
      message: $message,
      ais: ["codex"],
      maxRounds: 2
    }')
  
  test_api_call "Discussion Mode" "POST" "/api/chat/discussion" "$discussion_payload" "200"
  
  # Consensus mode
  local consensus_payload=$(jq -n \
    --arg message "Test consensus" \
    '{
      message: $message,
      ais: ["codex"],
      timeout: 30000
    }')
  
  test_api_call "Consensus Mode" "POST" "/api/chat/consensus" "$consensus_payload" "200"
  
  # Broadcast
  local broadcast_payload=$(jq -n \
    --arg message "Test broadcast" \
    '{
      message: $message,
      timeout: 30000
    }')
  
  test_api_call "Broadcast" "POST" "/api/chat/broadcast" "$broadcast_payload" "200"
}

test_daemon_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Daemon Management Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "List Daemons" "GET" "/api/daemons" "" "200"
  test_api_call "Daemon Status" "GET" "/api/daemons/$CODEX_PROVIDER/status" "" "200"
}

test_rate_limit_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Rate Limit Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "Rate Limit Check" "GET" "/api/rate-limits/check?ai=$CODEX_PROVIDER" "" "200"
  test_api_call "Rate Limit State" "GET" "/api/rate-limits/state" "" "200"
  test_api_call "Rate Limit History" "GET" "/api/rate-limits/history" "" "200"
}

test_provider_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing AI Provider Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "List Providers" "GET" "/api/ai-providers" "" "200"
  test_api_call "Enabled Providers" "GET" "/api/ai-providers/enabled" "" "200"
  test_api_call "Provider Config" "GET" "/api/ai-providers/config" "" "200"
}

test_collaboration_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Collaboration Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "List Collaboration Sessions" "GET" "/api/collaboration/sessions" "" "200"
}

test_workspace_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Workspace Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "List Workspaces" "GET" "/api/workspaces" "" "200"
}

test_taskmaster_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Task Master Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "List Task Master Projects" "GET" "/api/task-master/projects" "" "200"
  test_api_call "List Task Master Tasks" "GET" "/api/task-master/tasks" "" "200"
}

test_cache_features() {
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Testing Cache Features${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  
  test_api_call "Cache Operations" "GET" "/api/cache" "" "200"
}

# Main execution
main() {
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Codex CLI NCO Features Verification${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${BLUE}NCO Gateway:${NC} $NCO_API_URL"
  echo -e "${BLUE}Provider:${NC} $CODEX_PROVIDER"
  echo ""
  
  # Check NCO Gateway is accessible
  if ! curl -s --max-time 5 "$NCO_API_URL/health" >/dev/null 2>&1; then
    echo -e "${RED}✗${NC} NCO Gateway is not accessible at $NCO_API_URL"
    echo -e "${YELLOW}Please start NCO: npm run nco:start${NC}"
    exit 1
  fi
  
  # Run all tests
  test_health_check
  test_task_features
  test_chat_features
  test_daemon_features
  test_rate_limit_features
  test_provider_features
  test_collaboration_features
  test_workspace_features
  test_taskmaster_features
  test_cache_features
  
  # Summary
  echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${CYAN}Test Summary${NC}"
  echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${GREEN}Passed:${NC} $PASSED_TESTS"
  echo -e "${RED}Failed:${NC} $FAILED_TESTS"
  echo -e "${YELLOW}Skipped:${NC} $SKIPPED_TESTS"
  echo -e "${BLUE}Total:${NC} $TOTAL_TESTS"
  
  local success_rate=0
  if [ $TOTAL_TESTS -gt 0 ]; then
    success_rate=$((PASSED_TESTS * 100 / TOTAL_TESTS))
  fi
  
  echo -e "${BLUE}Success Rate:${NC} ${success_rate}%"
  
  if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "\n${GREEN}✓ All tests passed! Codex CLI has full access to all NCO features.${NC}"
    exit 0
  else
    echo -e "\n${RED}✗ Some tests failed. Please check the errors above.${NC}"
    exit 1
  fi
}

main "$@"
