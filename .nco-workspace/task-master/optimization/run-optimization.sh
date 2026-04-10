#!/bin/bash
#
# NCO Dashboard Optimization Master Plan - Runner Script
# 모든 AI와 병렬 협업으로 최적화 작업 자동 진행
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo ""
echo -e "${CYAN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║  NCO Dashboard Optimization Master Plan                     ║${NC}"
echo -e "${CYAN}║  모든 AI 병렬 협업 자동 실행                                ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check if NCO backend is running
check_nco_health() {
    echo -e "${BLUE}[1/4]${NC} NCO Backend 상태 확인 중..."

    if curl -s http://localhost:6200/health | grep -q "healthy"; then
        echo -e "${GREEN}✓${NC} NCO Backend is healthy"
        return 0
    else
        echo -e "${RED}✗${NC} NCO Backend is not running"
        return 1
    fi
}

# Check enabled AI providers
check_ai_providers() {
    echo -e "${BLUE}[2/4]${NC} AI Provider 상태 확인 중..."

    if [ -f "$PROJECT_ROOT/.nco-workspace/ai-providers.json" ]; then
        ENABLED=$(cat "$PROJECT_ROOT/.nco-workspace/ai-providers.json" | grep -c '"enabled": true' || echo "0")
        echo -e "${GREEN}✓${NC} $ENABLED개의 AI provider가 활성화됨"
    else
        echo -e "${YELLOW}!${NC} AI provider 설정 파일 없음, 기본값 사용"
    fi
}

# Compile and run the TypeScript runner
run_optimization() {
    echo -e "${BLUE}[3/4]${NC} 최적화 러너 컴파일 중..."

    cd "$PROJECT_ROOT"

    # Check if ts-node is available
    if command -v npx &> /dev/null; then
        echo -e "${GREEN}✓${NC} TypeScript 환경 준비됨"
    else
        echo -e "${RED}✗${NC} npx가 설치되어 있지 않습니다"
        exit 1
    fi

    echo -e "${BLUE}[4/4]${NC} 최적화 작업 시작..."
    echo ""
    echo -e "${YELLOW}═══════════════════════════════════════════════════════════════${NC}"
    echo ""

    # Run the TypeScript file with tsx or ts-node
    if command -v tsx &> /dev/null; then
        tsx "$SCRIPT_DIR/auto-runner.ts"
    else
        npx ts-node --esm "$SCRIPT_DIR/auto-runner.ts"
    fi
}

# Start NCO if not running
start_nco_if_needed() {
    if ! check_nco_health; then
        echo ""
        echo -e "${YELLOW}NCO Backend가 실행 중이 아닙니다.${NC}"
        echo -e "${YELLOW}시작하시겠습니까? (y/n)${NC}"
        read -r response

        if [[ "$response" =~ ^[Yy]$ ]]; then
            echo "NCO 시작 중..."
            cd "$PROJECT_ROOT"
            npm run nco:start &
            sleep 10

            if check_nco_health; then
                echo -e "${GREEN}NCO Backend 시작됨${NC}"
            else
                echo -e "${RED}NCO Backend 시작 실패${NC}"
                exit 1
            fi
        else
            echo -e "${RED}NCO Backend가 필요합니다. 종료합니다.${NC}"
            exit 1
        fi
    fi
}

# Print help
print_help() {
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  --help, -h     이 도움말 표시"
    echo "  --status       현재 상태 확인"
    echo "  --reset        상태 초기화 (처음부터 시작)"
    echo "  --report       마지막 리포트 표시"
    echo ""
    echo "Examples:"
    echo "  $0             최적화 작업 시작/재개"
    echo "  $0 --status    진행 상태 확인"
    echo "  $0 --reset     상태 초기화 후 처음부터 시작"
}

# Show current status
show_status() {
    STATE_FILE="$SCRIPT_DIR/runner-state.json"

    if [ -f "$STATE_FILE" ]; then
        echo -e "${CYAN}현재 최적화 상태:${NC}"
        echo ""

        STATUS=$(cat "$STATE_FILE" | grep -o '"status": *"[^"]*"' | cut -d'"' -f4)
        PHASE=$(cat "$STATE_FILE" | grep -o '"currentPhase": *"[^"]*"' | cut -d'"' -f4)
        COMPLETED=$(cat "$STATE_FILE" | grep -o '"completedTasks": *\[[^]]*\]' | grep -c '"' || echo "0")
        FAILED=$(cat "$STATE_FILE" | grep -o '"failedTasks": *\[[^]]*\]' | grep -c '"' || echo "0")

        COMPLETED=$((COMPLETED / 2))
        FAILED=$((FAILED / 2))

        echo -e "  상태: ${GREEN}$STATUS${NC}"
        echo -e "  현재 단계: $PHASE"
        echo -e "  완료된 작업: ${GREEN}$COMPLETED${NC}개"
        echo -e "  실패한 작업: ${RED}$FAILED${NC}개"
    else
        echo -e "${YELLOW}아직 실행된 기록이 없습니다.${NC}"
    fi
}

# Reset state
reset_state() {
    STATE_FILE="$SCRIPT_DIR/runner-state.json"

    if [ -f "$STATE_FILE" ]; then
        rm "$STATE_FILE"
        echo -e "${GREEN}상태가 초기화되었습니다.${NC}"
    else
        echo -e "${YELLOW}초기화할 상태가 없습니다.${NC}"
    fi
}

# Show latest report
show_report() {
    REPORT_DIR="$SCRIPT_DIR/reports"

    if [ -d "$REPORT_DIR" ]; then
        LATEST=$(ls -t "$REPORT_DIR"/*.md 2>/dev/null | head -1)

        if [ -n "$LATEST" ]; then
            echo -e "${CYAN}최신 리포트:${NC}"
            echo ""
            cat "$LATEST"
        else
            echo -e "${YELLOW}리포트가 없습니다.${NC}"
        fi
    else
        echo -e "${YELLOW}리포트 디렉토리가 없습니다.${NC}"
    fi
}

# Main
case "${1:-}" in
    --help|-h)
        print_help
        ;;
    --status)
        show_status
        ;;
    --reset)
        reset_state
        ;;
    --report)
        show_report
        ;;
    *)
        start_nco_if_needed
        check_ai_providers
        run_optimization
        ;;
esac

echo ""
