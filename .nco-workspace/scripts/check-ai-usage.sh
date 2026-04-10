#!/bin/bash
#
# AI CLI Rate Limit & Quota Check Script
#
# 모든 AI 서비스의 Rate Limit 상태와 사용량을 확인하는 통합 스크립트
# NCO Dashboard와 연동하여 사용
#
# Usage:
#   ./check-ai-usage.sh           # 기본 체크
#   ./check-ai-usage.sh --json    # JSON 출력
#   ./check-ai-usage.sh --verbose # 상세 출력
#

set -e

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color

# 옵션 파싱
JSON_MODE=false
VERBOSE=false
for arg in "$@"; do
    case $arg in
        --json) JSON_MODE=true ;;
        --verbose) VERBOSE=true ;;
    esac
done

# JSON 결과 저장용
declare -A RESULTS

if [ "$JSON_MODE" = false ]; then
    echo -e "${CYAN}==========================================${NC}"
    echo -e "${CYAN}     AI CLI Rate Limit & Quota Check${NC}"
    echo -e "${CYAN}     $(date '+%Y-%m-%d %H:%M:%S')${NC}"
    echo -e "${CYAN}==========================================${NC}"
    echo ""
fi

# ============================================================================
# 1. NCO Redis Rate Limit Store 확인
# ============================================================================
check_nco_redis() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[NCO Redis Rate Limit Store]${NC}"
    fi

    # Redis 연결 확인
    if ! command -v redis-cli &> /dev/null; then
        if [ "$JSON_MODE" = false ]; then
            echo -e "  ${YELLOW}redis-cli not installed${NC}"
        fi
        return
    fi

    # BULLMQ_PREFIX 환경변수 확인 (기본값: nco)
    PREFIX="${BULLMQ_PREFIX:-nco}"

    for ai in claude-code copilot codex gemini cursor-agent ollama; do
        limit_key="${PREFIX}:rate-limit:$ai"
        failure_key="nco:failure-count:$ai"

        limit=$(redis-cli GET "$limit_key" 2>/dev/null)
        failures=$(redis-cli GET "$failure_key" 2>/dev/null)

        if [ -n "$limit" ]; then
            ttl=$(redis-cli TTL "$limit_key" 2>/dev/null)
            if [ "$JSON_MODE" = false ]; then
                echo -e "  $ai: ${RED}RATE LIMITED${NC} (해제까지 ${ttl}초)"
            fi
            RESULTS["$ai"]="rate_limited"
        elif [ -n "$failures" ] && [ "$failures" != "0" ]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  $ai: ${YELLOW}WARNING${NC} (연속 실패 $failures/3)"
            fi
            RESULTS["$ai"]="warning"
        else
            if [ "$JSON_MODE" = false ]; then
                echo -e "  $ai: ${GREEN}OK${NC}"
            fi
            RESULTS["$ai"]="ok"
        fi
    done

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 2. Claude Code
# ============================================================================
check_claude() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[Claude Code]${NC}"
    fi

    if command -v claude &> /dev/null; then
        # Claude Code는 /usage 명령어 지원
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${GREEN}INSTALLED${NC}"
            echo "  Usage cmd: claude /usage 또는 claude /cost"
        fi
        RESULTS["claude-code"]="${RESULTS["claude-code"]:-available}"
    else
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${YELLOW}NOT INSTALLED${NC}"
        fi
    fi

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 3. Copilot CLI
# ============================================================================
check_copilot() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[GitHub Copilot CLI]${NC}"
    fi

    if command -v copilot &> /dev/null; then
        # Quick test - 타임아웃 5초
        result=$(timeout 5s copilot -p "/usage" 2>&1 || echo "TIMEOUT_OR_ERROR")

        if [[ "$result" == *"quota"* ]] || [[ "$result" == *"limit"* ]] || [[ "$result" == *"exceeded"* ]] || [[ "$result" == *"no quota"* ]]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${RED}RATE LIMITED${NC}"
                echo "  Detail: $(echo "$result" | head -3)"
            fi
            RESULTS["copilot"]="rate_limited"
        elif [[ "$result" == *"TIMEOUT_OR_ERROR"* ]]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${YELLOW}CHECK FAILED${NC}"
            fi
            RESULTS["copilot"]="unknown"
        else
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${GREEN}OK${NC}"
            fi
            RESULTS["copilot"]="${RESULTS["copilot"]:-ok}"
        fi
    else
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${YELLOW}NOT INSTALLED${NC}"
        fi
    fi

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 4. Gemini (Vertex AI) - gcloud 기반
# ============================================================================
check_gemini_vertex_ai() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[Gemini (Vertex AI)]${NC}"
    fi

    # gcloud 설치 확인
    if ! command -v gcloud &> /dev/null; then
        if [ "$JSON_MODE" = false ]; then
            echo -e "  gcloud: ${YELLOW}NOT INSTALLED${NC}"
            echo "  Install: https://cloud.google.com/sdk/docs/install"
        fi
    else
        # 인증 상태 확인
        ACTIVE_ACCOUNT=$(gcloud auth list --filter=status:ACTIVE --format="value(account)" 2>/dev/null | head -1)

        if [ -z "$ACTIVE_ACCOUNT" ]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Auth: ${YELLOW}NOT LOGGED IN${NC}"
                echo "  Login: gcloud auth login"
            fi
        else
            PROJECT_ID=$(gcloud config get-value project 2>/dev/null)

            if [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" = "(unset)" ]; then
                if [ "$JSON_MODE" = false ]; then
                    echo -e "  Project: ${YELLOW}NOT SET${NC}"
                    echo "  Set: gcloud config set project YOUR_PROJECT_ID"
                fi
            else
                if [ "$JSON_MODE" = false ]; then
                    echo -e "  Account: ${GREEN}$ACTIVE_ACCOUNT${NC}"
                    echo -e "  Project: ${GREEN}$PROJECT_ID${NC}"
                fi

                # 할당량 조회 시도
                if [ "$VERBOSE" = true ]; then
                    echo ""
                    echo "  Fetching quota info..."

                    QUOTA_RESULT=$(gcloud services quota list \
                        --service=aiplatform.googleapis.com \
                        --consumer="projects/${PROJECT_ID}" \
                        --format="table(metric,value,limit)" 2>/dev/null | head -15 || echo "Failed to fetch")

                    if [ "$QUOTA_RESULT" != "Failed to fetch" ]; then
                        echo "$QUOTA_RESULT" | sed 's/^/  /'
                    fi
                fi

                RESULTS["gemini"]="${RESULTS["gemini"]:-ok}"
            fi
        fi
    fi

    # Gemini CLI도 체크
    if command -v gemini &> /dev/null; then
        result=$(timeout 5s gemini -p "/stats" 2>&1 || echo "TIMEOUT_OR_ERROR")

        if [[ "$result" == *"quota"* ]] || [[ "$result" == *"RESOURCE_EXHAUSTED"* ]] || [[ "$result" == *"exceeded"* ]]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  CLI Status: ${RED}RATE LIMITED${NC}"
            fi
            RESULTS["gemini"]="rate_limited"
        elif [[ "$result" != *"TIMEOUT_OR_ERROR"* ]]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  CLI Status: ${GREEN}OK${NC}"
            fi
        fi
    fi

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 5. OpenAI Codex
# ============================================================================
check_codex() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[OpenAI Codex]${NC}"
    fi

    if command -v codex &> /dev/null; then
        result=$(timeout 5s codex -p "/status" 2>&1 || echo "TIMEOUT_OR_ERROR")

        if [[ "$result" == *"rate"* ]] || [[ "$result" == *"limit"* ]] || [[ "$result" == *"429"* ]]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${RED}RATE LIMITED${NC}"
            fi
            RESULTS["codex"]="rate_limited"
        elif [[ "$result" == *"TIMEOUT_OR_ERROR"* ]]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${YELLOW}CHECK FAILED${NC}"
            fi
            RESULTS["codex"]="unknown"
        else
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${GREEN}OK${NC}"
            fi
            RESULTS["codex"]="${RESULTS["codex"]:-ok}"
        fi
    else
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${YELLOW}NOT INSTALLED${NC}"
        fi
    fi

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 6. Cursor Agent
# ============================================================================
check_cursor() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[Cursor Agent]${NC}"
    fi

    if command -v cursor-agent &> /dev/null || command -v cursor &> /dev/null; then
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${YELLOW}WEB DASHBOARD ONLY${NC}"
            echo "  Check: https://cursor.com 대시보드에서 확인"
        fi
        RESULTS["cursor-agent"]="${RESULTS["cursor-agent"]:-web_only}"
    else
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${YELLOW}NOT INSTALLED${NC}"
        fi
    fi

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 7. Ollama (Local)
# ============================================================================
check_ollama() {
    if [ "$JSON_MODE" = false ]; then
        echo -e "${BLUE}[Ollama (Local)]${NC}"
    fi

    if command -v ollama &> /dev/null; then
        running=$(ollama ps 2>/dev/null | tail -n +2)

        if [ -n "$running" ]; then
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${GREEN}RUNNING${NC} (로컬 - Rate Limit 없음)"
                echo "  Active: $running"
            fi
        else
            if [ "$JSON_MODE" = false ]; then
                echo -e "  Status: ${GREEN}AVAILABLE${NC} (로컬 - Rate Limit 없음)"
            fi
        fi
        RESULTS["ollama"]="ok"
    else
        if [ "$JSON_MODE" = false ]; then
            echo -e "  Status: ${YELLOW}NOT INSTALLED${NC}"
        fi
    fi

    if [ "$JSON_MODE" = false ]; then
        echo ""
    fi
}

# ============================================================================
# 실행
# ============================================================================
check_nco_redis
check_claude
check_copilot
check_gemini_vertex_ai
check_codex
check_cursor
check_ollama

# ============================================================================
# 요약
# ============================================================================
if [ "$JSON_MODE" = false ]; then
    echo -e "${CYAN}==========================================${NC}"
    echo -e "${CYAN}     Quick Reference - Usage Commands${NC}"
    echo -e "${CYAN}==========================================${NC}"
    echo ""
    echo "  Claude Code: /usage, /cost"
    echo "  Copilot:     /usage"
    echo "  Codex:       /status"
    echo "  Gemini:      /stats (CLI), gcloud services quota list (Vertex AI)"
    echo "  Cursor:      웹 대시보드 (https://cursor.com)"
    echo "  Ollama:      ollama ps (로컬 - 제한 없음)"
    echo ""
    echo -e "${CYAN}  Vertex AI 할당량 상향 요청:${NC}"
    echo "  https://console.cloud.google.com/iam-admin/quotas"
    echo ""
    echo -e "${CYAN}==========================================${NC}"
fi

# JSON 출력
if [ "$JSON_MODE" = true ]; then
    echo "{"
    echo "  \"timestamp\": $(date +%s),"
    echo "  \"results\": {"
    first=true
    for ai in claude-code copilot codex gemini cursor-agent ollama; do
        status="${RESULTS[$ai]:-unknown}"
        if [ "$first" = true ]; then
            first=false
        else
            echo ","
        fi
        echo -n "    \"$ai\": \"$status\""
    done
    echo ""
    echo "  }"
    echo "}"
fi
