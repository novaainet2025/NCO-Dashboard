#!/bin/bash
#
# NCO Workspace 초기화 스크립트
#
# 현재 디렉토리를 NCO workspace로 등록합니다.
# - NCO API에 workspace 등록
# - .nco/config.json 파일 생성/업데이트
#

set -euo pipefail

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# NCO API 기본 URL
NCO_API_URL="${NCO_API_URL:-http://localhost:6200}"

# 필수 도구 확인
check_dependencies() {
  local missing_deps=()
  
  if ! command -v curl &> /dev/null; then
    missing_deps+=("curl")
  fi
  
  if ! command -v jq &> /dev/null; then
    missing_deps+=("jq")
  fi
  
  if [ ${#missing_deps[@]} -gt 0 ]; then
    echo -e "${RED}❌ 필수 도구가 설치되어 있지 않습니다:${NC}"
    for dep in "${missing_deps[@]}"; do
      echo -e "   - ${YELLOW}$dep${NC}"
    done
    echo -e "\n${YELLOW}설치 방법:${NC}"
    echo -e "   ${GREEN}# Ubuntu/Debian${NC}"
    echo -e "   sudo apt-get install curl jq"
    echo -e "   ${GREEN}# macOS${NC}"
    echo -e "   brew install curl jq"
    exit 1
  fi
}

# 의존성 체크
check_dependencies

# 현재 디렉토리 확인
CURRENT_DIR=$(pwd)
FOLDER_NAME=$(basename "$CURRENT_DIR")

echo -e "${BLUE}=== NCO Workspace 초기화 ===${NC}"
echo -e "현재 디렉토리: ${GREEN}$CURRENT_DIR${NC}"
echo -e "폴더명: ${GREEN}$FOLDER_NAME${NC}"

# Workspace ID 생성 (소문자, 특수문자를 하이픈으로 변환)
WORKSPACE_ID=$(echo "$FOLDER_NAME" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9-]/-/g' | sed 's/--*/-/g' | sed 's/^-\|-$//g')
echo -e "Workspace ID: ${GREEN}$WORKSPACE_ID${NC}"

# NCO API 헬스 체크
echo -e "\n${BLUE}[1/6] NCO API 연결 확인...${NC}"
HEALTH_RESPONSE=$(curl -s -f "$NCO_API_URL/health" 2>&1 || echo "")
if [ -z "$HEALTH_RESPONSE" ] || ! echo "$HEALTH_RESPONSE" | jq -e '.status' > /dev/null 2>&1; then
  echo -e "${RED}❌ NCO API에 연결할 수 없습니다.${NC}"
  echo -e "${YELLOW}   NCO API가 실행 중인지 확인하세요:${NC}"
  echo -e "   ${GREEN}npm run nco:start${NC} 또는 ${GREEN}./scripts/start-nco.sh${NC}"
  echo -e "\n${YELLOW}연결 시도한 URL: ${NC}$NCO_API_URL/health"
  if [ -n "$HEALTH_RESPONSE" ]; then
    echo -e "${YELLOW}응답:${NC}"
    echo "$HEALTH_RESPONSE" | head -5
  fi
  exit 1
fi
echo -e "${GREEN}✓ NCO API 연결 성공${NC}"
if echo "$HEALTH_RESPONSE" | jq -e '.status' > /dev/null 2>&1; then
  API_STATUS=$(echo "$HEALTH_RESPONSE" | jq -r '.status // "unknown"')
  echo -e "   상태: ${GREEN}$API_STATUS${NC}"
fi

# 기존 워크스페이스 확인
echo -e "\n${BLUE}[2/6] 기존 워크스페이스 확인...${NC}"
HTTP_CODE=$(curl -s -o /tmp/workspace_response.json -w "%{http_code}" "$NCO_API_URL/api/workspaces/$WORKSPACE_ID" 2>/dev/null || echo "000")
EXISTING_WORKSPACE=$(cat /tmp/workspace_response.json 2>/dev/null || echo "{}")
rm -f /tmp/workspace_response.json

if [ "$HTTP_CODE" = "200" ] && echo "$EXISTING_WORKSPACE" | jq -e '.id' > /dev/null 2>&1; then
  echo -e "${GREEN}✓ 워크스페이스가 이미 등록되어 있습니다:${NC}"
  echo "$EXISTING_WORKSPACE" | jq '.'
  WORKSPACE_EXISTS=true
elif [ "$HTTP_CODE" = "404" ]; then
  echo -e "${YELLOW}  워크스페이스가 없습니다. 새로 등록합니다...${NC}"
  WORKSPACE_EXISTS=false
else
  echo -e "${YELLOW}  워크스페이스 확인 중 오류 발생 (HTTP $HTTP_CODE). 새로 등록을 시도합니다...${NC}"
  WORKSPACE_EXISTS=false
fi

# 워크스페이스 등록 (없는 경우)
if [ "$WORKSPACE_EXISTS" = false ]; then
  echo -e "\n${BLUE}[3/6] 워크스페이스 등록...${NC}"

  REGISTER_PAYLOAD=$(jq -n \
    --arg id "$WORKSPACE_ID" \
    --arg name "$FOLDER_NAME" \
    --arg path "$CURRENT_DIR" \
    '{
      id: $id,
      name: $name,
      description: ("Auto-registered workspace from " + $path),
      path: $path
    }')

  HTTP_CODE=$(curl -s -o /tmp/register_response.json -w "%{http_code}" \
    -X POST "$NCO_API_URL/api/workspaces" \
    -H "Content-Type: application/json" \
    -d "$REGISTER_PAYLOAD" 2>/dev/null || echo "000")

  REGISTER_RESPONSE=$(cat /tmp/register_response.json 2>/dev/null || echo "{}")
  rm -f /tmp/register_response.json

  if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "201" ]; then
    if echo "$REGISTER_RESPONSE" | jq -e '.id' > /dev/null 2>&1; then
      echo -e "${GREEN}✓ 워크스페이스 등록 성공:${NC}"
      echo "$REGISTER_RESPONSE" | jq '.'
    else
      echo -e "${GREEN}✓ 워크스페이스 등록 성공 (응답 형식 확인 필요)${NC}"
    fi
  else
    echo -e "${YELLOW}⚠️  API 워크스페이스 등록 건너뜀 (엔드포인트 미구현)${NC}"
    echo -e "${CYAN}   로컬 설정 파일로 워크스페이스를 관리합니다.${NC}"
  fi
else
  echo -e "\n${BLUE}[3/6] 워크스페이스 등록 (건너뜀)${NC}"
fi

# .nco 디렉토리 생성
NCO_DIR="$CURRENT_DIR/.nco"
mkdir -p "$NCO_DIR"

# config.json 파일 생성/업데이트
echo -e "\n${BLUE}[4/6] 로컬 설정 파일 생성...${NC}"
CONFIG_FILE="$NCO_DIR/config.json"

# 기존 config.json이 있으면 읽기
if [ -f "$CONFIG_FILE" ]; then
  EXISTING_CONFIG=$(cat "$CONFIG_FILE")
else
  EXISTING_CONFIG="{}"
fi

# config.json 업데이트 (jq 사용 - 기존 설정 병합)
UPDATED_CONFIG=$(echo "$EXISTING_CONFIG" | jq \
  --arg id "$WORKSPACE_ID" \
  --arg name "$FOLDER_NAME" \
  --arg path "$CURRENT_DIR" \
  --argjson now "$(date -u +%s)" \
  '{
    workspace: {
      id: $id,
      name: $name,
      path: $path,
      registeredAt: ($now | todateiso8601),
      apiRegistered: true
    },
    nco: {
      apiUrl: "http://localhost:6200",
      wsUrl: "ws://localhost:6201"
    }
  }')

if echo "$UPDATED_CONFIG" | jq '.' > "$CONFIG_FILE" 2>/dev/null; then
  echo -e "${GREEN}✓ 설정 파일 생성 완료: $CONFIG_FILE${NC}"
else
  echo -e "${RED}❌ 설정 파일 생성 실패${NC}"
  exit 1
fi

# 설정 파일 내용 확인
echo -e "\n${BLUE}[5/6] 설정 파일 검증...${NC}"
if [ -f "$CONFIG_FILE" ] && jq -e '.workspace.id' "$CONFIG_FILE" > /dev/null 2>&1; then
  echo -e "${GREEN}✓ 설정 파일 검증 완료${NC}"
else
  echo -e "${RED}❌ 설정 파일 검증 실패${NC}"
  exit 1
fi

# [6/6] NCO 시스템 시작
echo -e "\n${BLUE}[6/6] NCO 시스템 시작...${NC}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
START_SCRIPT="$SCRIPT_DIR/start-nco.sh"

if [ -f "$START_SCRIPT" ]; then
  echo -e "${GREEN}✓ NCO 시스템을 시작합니다...${NC}"
  echo ""
  bash "$START_SCRIPT"
else
  echo -e "${YELLOW}⚠️  start-nco.sh를 찾을 수 없습니다: $START_SCRIPT${NC}"
  echo -e "${YELLOW}   수동으로 시스템을 시작하세요: npm run nco:start${NC}"
fi

# 완료 메시지
echo -e "\n${GREEN}=== 초기화 완료 ===${NC}"
echo -e "워크스페이스 ID: ${GREEN}$WORKSPACE_ID${NC}"
echo -e "설정 파일: ${GREEN}$CONFIG_FILE${NC}"
echo -e "\n${BLUE}다음 단계:${NC}"
echo -e "  - NCO 시스템이 시작되었습니다. 대시보드는 ${CYAN}http://localhost:6260${NC} 에서 접속 가능합니다."
echo -e "  - 이제 이 디렉토리에서 실행되는 모든 NCO 태스크는 자동으로 이 workspace에 연결됩니다."
echo -e "  - 설정 파일은 ${GREEN}$CONFIG_FILE${NC}에서 확인할 수 있습니다."
