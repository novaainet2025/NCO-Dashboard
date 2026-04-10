#!/bin/bash
# CLI AI 이해도 확인 스크립트
# 각 CLI AI가 자신의 문서를 이해하고 있는지 확인

set -euo pipefail

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BLUE='\033[0;34m'
NC='\033[0m'

CLI_NAME="${1:-}"

if [ -z "$CLI_NAME" ]; then
  echo -e "${RED}Usage: $0 <cli-name>${NC}"
  echo -e "${YELLOW}Available CLIs: codex, claude-code, copilot, ollama, cursor-agent${NC}"
  exit 1
fi

# CLI별 문서 경로
declare -A CLI_DOCS
CLI_DOCS[codex]="CODEX"
CLI_DOCS[claude-code]="CLAUDE-CODE"
CLI_DOCS[copilot]="COPILOT"
CLI_DOCS[ollama]="OLLAMA"
CLI_DOCS[cursor-agent]="CURSOR"

DOC_PREFIX="${CLI_DOCS[$CLI_NAME]}"

if [ -z "$DOC_PREFIX" ]; then
  echo -e "${RED}Unknown CLI: $CLI_NAME${NC}"
  exit 1
fi

echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}CLI AI 이해도 확인: $CLI_NAME${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

PASSED=0
FAILED=0

check_file() {
  local file="$1"
  local description="$2"
  
  if [ -f "$file" ]; then
    echo -e "${GREEN}✓${NC} $description: 존재함"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo -e "${RED}✗${NC} $description: 존재하지 않음"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

check_content() {
  local file="$1"
  local pattern="$2"
  local description="$3"
  
  if [ -f "$file" ] && grep -q "$pattern" "$file" 2>/dev/null; then
    echo -e "${GREEN}✓${NC} $description: 확인됨"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo -e "${RED}✗${NC} $description: 확인되지 않음"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

# 1. CLI Reference 문서 확인
echo -e "${BLUE}1. CLI Reference 문서 확인${NC}"
check_file ".nco-workspace/docs/cli-ai/${DOC_PREFIX}-CLI-REFERENCE.md" "CLI Reference 문서"
check_content ".nco-workspace/docs/cli-ai/${DOC_PREFIX}-CLI-REFERENCE.md" "기본 사용법" "기본 사용법 설명"
check_content ".nco-workspace/docs/cli-ai/${DOC_PREFIX}-CLI-REFERENCE.md" "주요 옵션" "주요 옵션 설명"
echo ""

# 2. NCO 통합 가이드 확인
echo -e "${BLUE}2. NCO 통합 가이드 확인${NC}"
INTEGRATION_FILE=".nco-workspace/docs/cli-ai/${DOC_PREFIX}-NCO-INTEGRATION.md"
if [ -f "$INTEGRATION_FILE" ]; then
  check_file "$INTEGRATION_FILE" "NCO 통합 가이드"
  check_content "$INTEGRATION_FILE" "NCO Worker 통합" "NCO Worker 통합 방법"
  check_content "$INTEGRATION_FILE" "실행 패턴" "실행 패턴 설명"
else
  echo -e "${YELLOW}⚠${NC} NCO 통합 가이드가 아직 생성되지 않았습니다"
  FAILED=$((FAILED + 1))
fi
echo ""

# 2.5. Rate Limit 문서 확인 (CRITICAL)
echo -e "${BLUE}2.5. Rate Limit 문서 확인${NC} ${RED}(CRITICAL)${NC}"
RATE_LIMIT_FILE=".nco-workspace/docs/cli-ai/${DOC_PREFIX}-RATE-LIMIT.md"
if [ -f "$RATE_LIMIT_FILE" ]; then
  check_file "$RATE_LIMIT_FILE" "Rate Limit 문서"
  check_content "$RATE_LIMIT_FILE" "Rate Limit 정책" "Rate Limit 정책 설명"
  check_content "$RATE_LIMIT_FILE" "체크 방법" "Rate Limit 체크 방법"
else
  echo -e "${RED}✗${NC} Rate Limit 문서가 존재하지 않습니다 (CRITICAL)"
  FAILED=$((FAILED + 1))
fi
echo ""

# 3. 규칙 문서 확인
echo -e "${BLUE}3. 규칙 문서 확인${NC}"
RULES_FILE=".nco-rules/cli-ai/${DOC_PREFIX}-RULES.md"
if [ -f "$RULES_FILE" ]; then
  check_file "$RULES_FILE" "규칙 문서"
  check_content "$RULES_FILE" "절대 규칙" "절대 규칙 정의"
  check_content "$RULES_FILE" "금지 사항" "금지 사항 정의"
else
  echo -e "${YELLOW}⚠${NC} 규칙 문서가 아직 생성되지 않았습니다"
  FAILED=$((FAILED + 1))
fi
echo ""

# 4. 설정 파일 확인
echo -e "${BLUE}4. 설정 파일 확인${NC}"
CONFIG_FILE=".nco-workspace/config/cli-ai/${CLI_NAME}-config.json"
if [ "$CLI_NAME" == "cursor-agent" ]; then
  echo -e "${YELLOW}⚠${NC} Cursor는 IDE CLI로 설정 파일이 없습니다"
else
  if [ -f "$CONFIG_FILE" ]; then
    check_file "$CONFIG_FILE" "설정 파일"
    if jq empty "$CONFIG_FILE" 2>/dev/null; then
      echo -e "${GREEN}✓${NC} 설정 파일: 유효한 JSON"
      PASSED=$((PASSED + 1))
    else
      echo -e "${RED}✗${NC} 설정 파일: 유효하지 않은 JSON"
      FAILED=$((FAILED + 1))
    fi
  else
    echo -e "${RED}✗${NC} 설정 파일: 존재하지 않음"
    FAILED=$((FAILED + 1))
  fi
fi
echo ""

# 5. 이해도 확인 질문
echo -e "${BLUE}5. 이해도 확인 질문${NC}"
echo -e "${CYAN}다음 질문에 답할 수 있어야 합니다:${NC}"
echo ""
echo "1. 자신의 CLI 기본 명령어는 무엇인가?"
echo "2. 비대화형 실행 옵션은 무엇인가?"
echo "3. NCO Worker에서 실행하는 기본 패턴은 무엇인가?"
echo "4. Rate Limit 정책은 무엇인가? (CRITICAL)"
echo "5. Rate Limit 체크 방법은 무엇인가? (CRITICAL)"
echo "6. 기본 쿨다운 시간은 얼마인가? (CRITICAL)"
echo "7. 절대 규칙은 무엇인가?"
echo ""

# Summary
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}검증 결과${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Passed:${NC} $PASSED"
echo -e "${RED}Failed:${NC} $FAILED"
echo ""

if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}✓ 모든 문서가 확인되었습니다.${NC}"
  echo -e "${GREEN}✓ 이제 작업을 시작할 수 있습니다.${NC}"
  exit 0
else
  echo -e "${RED}✗ 일부 문서가 누락되었거나 확인되지 않았습니다.${NC}"
  echo -e "${YELLOW}⚠ 작업 시작 전 반드시 모든 문서를 확인하세요.${NC}"
  exit 1
fi
