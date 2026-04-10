#!/bin/bash
#
# NCO Task Master - Automated Test Runner
# 모든 AI와 협업하여 NCO 대시보드 종합 테스트 실행
#

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

NCO_API="http://localhost:6200"

echo -e "${CYAN}"
echo "╔══════════════════════════════════════════════════════════════════╗"
echo "║            NCO Dashboard Task Master Test Runner                 ║"
echo "║                  6 AI Collaborative Testing                      ║"
echo "╚══════════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# Check NCO health
echo -e "${YELLOW}[Stage 0] Checking NCO System Health...${NC}"
HEALTH=$(curl -s "$NCO_API/health" 2>/dev/null || echo '{"status":"error"}')
if echo "$HEALTH" | grep -q '"healthy"'; then
    echo -e "  ${GREEN}✓ NCO System is healthy${NC}"
else
    echo -e "  ${RED}✗ NCO System is not healthy. Please run: npm run nco:start${NC}"
    exit 1
fi

# Function to submit task and wait for result
submit_task() {
    local AI=$1
    local PROMPT=$2
    local TIMEOUT=${3:-90}

    # Submit task
    RESPONSE=$(curl -s -X POST "$NCO_API/api/tasks" \
        -H "Content-Type: application/json" \
        -d "{\"prompt\": \"$PROMPT\", \"ai\": \"$AI\", \"workspace_id\": \"task-master-cli\"}")

    TASK_ID=$(echo "$RESPONSE" | grep -o '"taskId":"[^"]*"' | cut -d'"' -f4)

    if [ -z "$TASK_ID" ]; then
        echo "ERROR"
        return 1
    fi

    # Wait for completion
    local COUNT=0
    while [ $COUNT -lt $TIMEOUT ]; do
        TASKS=$(curl -s "$NCO_API/api/tasks")
        STATUS=$(echo "$TASKS" | python3 -c "
import json, sys
data = json.load(sys.stdin)
for t in data.get('tasks', []):
    if t['id'] == '$TASK_ID':
        print(t['status'])
        break
" 2>/dev/null || echo "unknown")

        if [ "$STATUS" = "completed" ]; then
            echo "PASSED"
            return 0
        elif [ "$STATUS" = "failed" ]; then
            echo "FAILED"
            return 1
        fi

        sleep 2
        COUNT=$((COUNT + 2))
    done

    echo "TIMEOUT"
    return 1
}

# Stage 1: System Health Check
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 1/7] System Health Check${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

STAGE1_PASSED=0
STAGE1_TOTAL=3

echo -n "  [gemini] Health API Check... "
RESULT=$(submit_task "gemini" "NCO API health 상태 확인" 60)
echo -e "${RESULT}"
[ "$RESULT" = "PASSED" ] && STAGE1_PASSED=$((STAGE1_PASSED + 1))

echo -n "  [ollama] Redis Connection... "
RESULT=$(submit_task "ollama" "Redis 연결 상태 확인" 60)
echo -e "${RESULT}"
[ "$RESULT" = "PASSED" ] && STAGE1_PASSED=$((STAGE1_PASSED + 1))

echo -n "  [claude-code] PM2 Status... "
RESULT=$(submit_task "claude-code" "PM2 데몬 상태 분석" 60)
echo -e "${RESULT}"
[ "$RESULT" = "PASSED" ] && STAGE1_PASSED=$((STAGE1_PASSED + 1))

echo -e "  ${GREEN}Stage 1 Complete: $STAGE1_PASSED/$STAGE1_TOTAL passed${NC}"

# Stage 2: API Testing
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 2/7] API Functionality Testing${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

STAGE2_PASSED=0
STAGE2_TOTAL=3

echo -n "  [gemini] Tasks API... "
RESULT=$(submit_task "gemini" "Tasks API 테스트" 60)
echo -e "${RESULT}"
[ "$RESULT" = "PASSED" ] && STAGE2_PASSED=$((STAGE2_PASSED + 1))

echo -n "  [codex] AI Providers API... "
RESULT=$(submit_task "codex" "AI Providers API 테스트" 60)
echo -e "${RESULT}"
[ "$RESULT" = "PASSED" ] && STAGE2_PASSED=$((STAGE2_PASSED + 1))

echo -n "  [gemini] Queues API... "
RESULT=$(submit_task "gemini" "Queues API 테스트" 60)
echo -e "${RESULT}"
[ "$RESULT" = "PASSED" ] && STAGE2_PASSED=$((STAGE2_PASSED + 1))

echo -e "  ${GREEN}Stage 2 Complete: $STAGE2_PASSED/$STAGE2_TOTAL passed${NC}"

# Stage 3: Worker Testing (All 6 AIs)
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 3/7] Worker Testing (6 AIs in Parallel)${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

STAGE3_PASSED=0
STAGE3_TOTAL=6

# Submit all worker tests in parallel
echo "  Submitting parallel worker tests..."

for AI in gemini codex ollama claude-code copilot cursor-agent; do
    curl -s -X POST "$NCO_API/api/tasks" \
        -H "Content-Type: application/json" \
        -d "{\"prompt\": \"Worker 테스트: ${AI} Worker OK\", \"ai\": \"$AI\", \"workspace_id\": \"task-master-cli\"}" > /dev/null &
done

wait
echo "  Waiting for workers to complete..."
sleep 30

# Check results
for AI in gemini codex ollama claude-code copilot cursor-agent; do
    COMPLETED=$(curl -s "$NCO_API/api/tasks" | python3 -c "
import json, sys
data = json.load(sys.stdin)
for t in data.get('tasks', []):
    if t.get('to') == '$AI' and 'Worker' in t.get('description', ''):
        if t['status'] == 'completed':
            print('PASSED')
            break
else:
    print('PENDING')
" 2>/dev/null || echo "ERROR")
    echo -e "  [$AI] Worker Test... ${COMPLETED}"
    [ "$COMPLETED" = "PASSED" ] && STAGE3_PASSED=$((STAGE3_PASSED + 1))
done

echo -e "  ${GREEN}Stage 3 Complete: $STAGE3_PASSED/$STAGE3_TOTAL passed${NC}"

# Stage 4-7: Run remaining stages
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 4/7] WebSocket Testing${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

echo -n "  [ollama] WebSocket Connection... "
RESULT=$(submit_task "ollama" "WebSocket 연결 테스트" 60)
echo -e "${RESULT}"

echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 5/7] Integration Testing${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

echo -n "  [copilot] E2E Task Flow... "
RESULT=$(submit_task "copilot" "E2E Task 플로우 테스트" 90)
echo -e "${RESULT}"

echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 6/7] Performance Testing${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

echo -n "  [ollama] Response Latency... "
RESULT=$(submit_task "ollama" "API 응답 지연 시간 측정" 60)
echo -e "${RESULT}"

echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}[Stage 7/7] Analysis & Optimization${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════════════${NC}"

echo -n "  [claude-code] Error Analysis... "
RESULT=$(submit_task "claude-code" "테스트 결과 분석 및 에러 패턴 보고" 120)
echo -e "${RESULT}"

echo -n "  [claude-code] Optimization Suggestions... "
RESULT=$(submit_task "claude-code" "NCO 시스템 최적화 방안 제안" 120)
echo -e "${RESULT}"

# Final Summary
echo ""
echo -e "${CYAN}"
echo "╔══════════════════════════════════════════════════════════════════╗"
echo "║                    Task Master Complete!                         ║"
echo "╠══════════════════════════════════════════════════════════════════╣"
echo "║  View detailed results:                                          ║"
echo "║  • Web UI: http://localhost:6260/test-runner                     ║"
echo "║  • Tasks:  http://localhost:6260/tasks                           ║"
echo "╚══════════════════════════════════════════════════════════════════╝"
echo -e "${NC}"
