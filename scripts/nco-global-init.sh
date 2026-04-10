#!/bin/bash
#
# NCO Global Initialization Script
#
# 어떤 프로젝트 폴더에서든 실행 가능한 글로벌 초기화 스크립트
# 현재 디렉토리를 NCO workspace로 등록하고 설정 파일을 자동으로 생성합니다.
#
# 사용법:
#   - Claude Code: /nco-init
#   - 직접 실행: ./scripts/nco-global-init.sh
#   - 다른 프로젝트: /path/to/NCO-Dashboard/scripts/nco-global-init.sh
#

set -euo pipefail

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# NCO API 기본 URL (백엔드)
NCO_API_URL="${NCO_API_URL:-http://localhost:6200}"
# NCO 대시보드 URL (프론트엔드 - 워크스페이스 저장)
NCO_DASHBOARD_URL="${NCO_DASHBOARD_URL:-http://localhost:6260}"

# 9개 AI 프로바이더 목록 (CENTRALIZED - Single Source of Truth)
NCO_AI_PROVIDERS=("claude-code" "gemini" "gemini-api" "codex" "ollama" "copilot" "cursor-agent" "aider" "opencode")

# 함수: 필수 도구 확인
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

# 함수: 글로벌 명령어 설정 (선택사항)
setup_global_commands() {
  local current_dir="$1"

  echo -e "\n${BLUE}[선택사항] 글로벌 /nco 명령어 설정${NC}"
  echo -e "다른 프로젝트 폴더에서도 /nco 명령어를 사용하려면 다음 중 하나를 선택하세요:"
  echo -e ""
  echo -e "${CYAN}옵션 1: Claude Code 글로벌 설정 (권장)${NC}"
  echo -e "   ~/.claude/commands/ 에 NCO 명령어 복사"
  echo -e ""
  echo -e "${CYAN}옵션 2: 환경 변수 설정${NC}"
  echo -e "   ~/.bashrc 또는 ~/.zshrc 에 NCO_COMMANDS_PATH 설정"
  echo -e ""
  echo -e "${CYAN}옵션 3: 심링크 생성${NC}"
  echo -e "   /usr/local/nco-commands 에 명령어 심링크"
  echo -e ""

  # 현재 자동으로 설정하지 않음 (사용자 선택)
  return 0
}

# 함수: 환경 변수 자동 검출
detect_nco_dashboard_path() {
  # 1. 현재 스크립트의 위치에서 찾기
  local script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

  # 2. 부모 디렉토리에서 찾기
  if [ ! -d "$script_dir/.claude/commands" ]; then
    script_dir="$(dirname "$script_dir")"
  fi

  # 3. 환경 변수에서 찾기
  if [ -z "${NCO_DASHBOARD_PATH:-}" ] && [ -d "$script_dir/.claude/commands" ]; then
    NCO_DASHBOARD_PATH="$script_dir"
  fi

  # 4. 기본 경로에서 찾기
  if [ -z "${NCO_DASHBOARD_PATH:-}" ] && [ -d "/mnt/d/NCO-Dashboard/.claude/commands" ]; then
    NCO_DASHBOARD_PATH="/mnt/d/NCO-Dashboard"
  fi

  echo "$NCO_DASHBOARD_PATH"
}

# 함수: 네트워크 상태 확인
check_network_connectivity() {
  if ! command -v ping &> /dev/null; then
    return 0  # ping이 없으면 스킵
  fi

  if ! ping -c 1 localhost &> /dev/null; then
    echo -e "${YELLOW}⚠️  localhost에 연결할 수 없습니다.${NC}"
    echo -e "${YELLOW}WSL 또는 Docker 환경인 경우 정상입니다.${NC}"
  fi
}

# 함수: Claude Code 글로벌 상태바 훅 설정 (9개 프로바이더 지원)
setup_claude_code_statusline() {
  local nco_dashboard_path="$1"
  local claude_home="${HOME}/.claude"
  local claude_hooks="${claude_home}/hooks"
  local claude_settings="${claude_home}/settings.json"
  local statusline_source="${nco_dashboard_path}/scripts/claude-code/nco-statusline.sh"
  local statusline_target="${claude_hooks}/nco-statusline.sh"

  echo -e "\n${BLUE}[Claude Code 상태바 설정]${NC}"

  # 디렉토리 생성
  mkdir -p "$claude_hooks"

  # 소스 파일 존재 확인
  if [ ! -f "$statusline_source" ]; then
    echo -e "${YELLOW}⚠️  상태바 스크립트를 찾을 수 없습니다: $statusline_source${NC}"
    return 1
  fi

  # 현재 상태바 확인
  local current_providers=0
  if [ -f "$statusline_target" ] || [ -L "$statusline_target" ]; then
    current_providers=$(grep -c 'AI_ORDER\|AI_NAMES' "$statusline_target" 2>/dev/null | head -1 || echo "0")
  fi

  # 심링크 생성/업데이트 (항상 최신 NCO Dashboard 스크립트 사용)
  rm -f "$statusline_target"
  ln -sf "$statusline_source" "$statusline_target"
  echo -e "${GREEN}✓ 상태바 심링크 생성: $statusline_target${NC}"
  echo -e "   → ${CYAN}$statusline_source${NC}"

  # Claude Code 설정 업데이트
  if [ -f "$claude_settings" ]; then
    # 기존 설정 백업 및 업데이트
    local temp_settings=$(mktemp)
    jq '.statusLine = {
        "type": "command",
        "command": "bash ~/.claude/hooks/nco-statusline.sh",
        "_parent": "/mnt/d/NCO-Dashboard/config/nco-global.json",
        "_inheritedFrom": "NCO Dashboard",
        "_providers": 9,
        "_version": "2.0"
    }' "$claude_settings" > "$temp_settings" 2>/dev/null

    if [ -s "$temp_settings" ]; then
      mv "$temp_settings" "$claude_settings"
      echo -e "${GREEN}✓ Claude Code 설정 업데이트 완료${NC}"
    else
      rm -f "$temp_settings"
      echo -e "${YELLOW}⚠️  설정 업데이트 실패, 기존 설정 유지${NC}"
    fi
  else
    # 새 설정 파일 생성
    cat > "$claude_settings" << 'EOF'
{
  "statusLine": {
    "type": "command",
    "command": "bash ~/.claude/hooks/nco-statusline.sh",
    "_parent": "/mnt/d/NCO-Dashboard/config/nco-global.json",
    "_inheritedFrom": "NCO Dashboard",
    "_providers": 9,
    "_version": "2.0"
  }
}
EOF
    echo -e "${GREEN}✓ Claude Code 설정 파일 생성${NC}"
  fi

  # 프로바이더 수 확인
  local provider_count=$(grep -o '".*"' "$statusline_source" | grep -E "claude-code|gemini|gemini-api|codex|ollama|copilot|cursor-agent|aider|opencode" | sort -u | wc -l || echo "0")
  echo -e "${GREEN}✓ Claude Code 설정 업데이트 완료${NC}"
  echo -e "   프로바이더 수: ${GREEN}${#NCO_AI_PROVIDERS[@]}개${NC} (claude-code,gemini,gemini-api,codex,ollama,copilot,cursor-agent,aider,opencode)"

  return 0
}

# 함수: 글로벌 NCO 명령어 설치 (심링크 방식 - 즉시 반영)
setup_global_nco_commands() {
  local nco_dashboard_path="$1"
  local claude_commands="${HOME}/.claude/commands"
  local nco_commands="${nco_dashboard_path}/.claude/commands"

  echo -e "\n${BLUE}[글로벌 NCO 명령어 설치 (심링크)]${NC}"

  if [ ! -d "$nco_commands" ]; then
    echo -e "${YELLOW}⚠️  NCO 명령어 디렉토리를 찾을 수 없습니다${NC}"
    return 1
  fi

  mkdir -p "$claude_commands"

  # NCO 관련 명령어를 심링크로 설치 (nco-*.md)
  # 심링크 방식: 원본 수정 시 즉시 반영됨
  local updated=0
  local already_linked=0
  for cmd in "$nco_commands"/nco*.md; do
    if [ -f "$cmd" ]; then
      local basename=$(basename "$cmd")
      local target="${claude_commands}/${basename}"

      # 이미 올바른 심링크인지 확인
      if [ -L "$target" ] && [ "$(readlink "$target")" = "$cmd" ]; then
        ((already_linked++))
        continue
      fi

      # 기존 파일/심링크 제거 후 새 심링크 생성
      rm -f "$target"
      ln -s "$cmd" "$target"
      ((updated++))
    fi
  done

  if [ $updated -gt 0 ]; then
    echo -e "${GREEN}✓ $updated개 NCO 명령어 심링크 생성${NC}"
  fi
  if [ $already_linked -gt 0 ]; then
    echo -e "${GREEN}✓ $already_linked개 심링크 이미 최신${NC}"
  fi

  echo -e "   위치: ${CYAN}~/.claude/commands/${NC}"
  echo -e "   방식: ${CYAN}심링크 → 원본 수정 즉시 반영${NC}"

  return 0
}

# 의존성 체크
check_dependencies

# 현재 디렉토리 정보 수집
CURRENT_DIR=$(pwd)
FOLDER_NAME=$(basename "$CURRENT_DIR")

echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   🌐 NCO 글로벌 Workspace 초기화${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "현재 디렉토리: ${GREEN}$CURRENT_DIR${NC}"
echo -e "폴더명: ${GREEN}$FOLDER_NAME${NC}"

# Workspace ID 생성 (소문자, 특수문자를 하이픈으로 변환)
WORKSPACE_ID=$(echo "$FOLDER_NAME" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9-]/-/g' | sed 's/--*/-/g' | sed 's/^-\|-$//g')
echo -e "Workspace ID: ${GREEN}$WORKSPACE_ID${NC}"
echo ""

# NCO API 헬스 체크
echo -e "\n${BLUE}[1/9] NCO API 연결 확인...${NC}"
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

# 기존 워크스페이스 확인 (대시보드 API 사용 - 영구 저장)
echo -e "\n${BLUE}[2/9] 기존 워크스페이스 확인...${NC}"
HTTP_CODE=$(curl -s -o /tmp/workspace_response.json -w "%{http_code}" "$NCO_DASHBOARD_URL/api/workspaces/$WORKSPACE_ID" 2>/dev/null || echo "000")
EXISTING_WORKSPACE=$(cat /tmp/workspace_response.json 2>/dev/null || echo "{}")
rm -f /tmp/workspace_response.json

if [ "$HTTP_CODE" = "200" ] && echo "$EXISTING_WORKSPACE" | jq -e '.id' > /dev/null 2>&1; then
  echo -e "${GREEN}✓ 워크스페이스가 이미 등록되어 있습니다:${NC}"
  echo "$EXISTING_WORKSPACE" | jq '.' | sed 's/^/   /'
  WORKSPACE_EXISTS=true
elif [ "$HTTP_CODE" = "404" ]; then
  echo -e "${YELLOW}  워크스페이스가 없습니다. 새로 등록합니다...${NC}"
  WORKSPACE_EXISTS=false
else
  echo -e "${YELLOW}  워크스페이스 확인 중 오류 발생 (HTTP $HTTP_CODE). 새로 등록을 시도합니다...${NC}"
  WORKSPACE_EXISTS=false
fi

# 워크스페이스 등록 (대시보드 API - 영구 저장)
if [ "$WORKSPACE_EXISTS" = false ]; then
  echo -e "\n${BLUE}[3/9] 워크스페이스 등록...${NC}"

  REGISTER_PAYLOAD=$(jq -n \
    --arg id "$WORKSPACE_ID" \
    --arg name "$FOLDER_NAME" \
    --arg path "$CURRENT_DIR" \
    --arg desc "Auto-registered workspace from $CURRENT_DIR" \
    '{
      id: $id,
      name: $name,
      description: $desc,
      path: $path
    }')

  HTTP_CODE=$(curl -s -o /tmp/register_response.json -w "%{http_code}" \
    -X POST "$NCO_DASHBOARD_URL/api/workspaces" \
    -H "Content-Type: application/json" \
    -d "$REGISTER_PAYLOAD" 2>/dev/null || echo "000")

  REGISTER_RESPONSE=$(cat /tmp/register_response.json 2>/dev/null || echo "{}")
  rm -f /tmp/register_response.json

  if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "201" ]; then
    if echo "$REGISTER_RESPONSE" | jq -e '.id' > /dev/null 2>&1; then
      echo -e "${GREEN}✓ 워크스페이스 등록 성공:${NC}"
      echo "$REGISTER_RESPONSE" | jq '.' | sed 's/^/   /'
    else
      echo -e "${GREEN}✓ 워크스페이스 등록 성공${NC}"
    fi
  else
    echo -e "${RED}❌ 워크스페이스 등록 실패 (HTTP $HTTP_CODE)${NC}"
    echo -e "${YELLOW}   응답:${NC}"
    echo "$REGISTER_RESPONSE" | jq '.' 2>/dev/null || echo "$REGISTER_RESPONSE" | sed 's/^/   /'
    exit 1
  fi
else
  echo -e "\n${BLUE}[3/9] 워크스페이스 등록 (건너뜀)${NC}"
fi

# .nco 디렉토리 생성
NCO_DIR="$CURRENT_DIR/.nco"
mkdir -p "$NCO_DIR"

# config.json 파일 생성/업데이트
echo -e "\n${BLUE}[4/9] 로컬 설정 파일 생성...${NC}"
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
    },
    settings: {
      autoInit: true
    }
  }')

if echo "$UPDATED_CONFIG" | jq '.' > "$CONFIG_FILE" 2>/dev/null; then
  echo -e "${GREEN}✓ 설정 파일 생성 완료: $CONFIG_FILE${NC}"
else
  echo -e "${RED}❌ 설정 파일 생성 실패${NC}"
  exit 1
fi

# 자동으로 .nco-workspace 디렉토리 구조 생성
echo -e "\n${BLUE}[5/9] 프로젝트별 Workspace 디렉토리 생성...${NC}"
WORKSPACE_DIR="$CURRENT_DIR/.nco-workspace"
mkdir -p "$WORKSPACE_DIR/docs"
mkdir -p "$WORKSPACE_DIR/reports"
mkdir -p "$WORKSPACE_DIR/tasks"
mkdir -p "$WORKSPACE_DIR/plugins"
mkdir -p "$WORKSPACE_DIR/checkpoints"

# 초기 메타파일 생성
cat > "$WORKSPACE_DIR/README.md" << 'EOF'
# .nco-workspace

이 디렉토리는 NCO (Neural CLI Orchestrator)에서 생성한 프로젝트별 워크스페이스 디렉토리입니다.

## 디렉토리 구조

- `docs/` - 프로젝트별 문서
- `reports/` - 생성된 보고서
- `tasks/` - 태스크 히스토리
- `plugins/` - 커스텀 플러그인
- `checkpoints/` - 체크포인트 저장

## 설정 파일

워크스페이스 설정은 `../.nco/config.json` 에서 확인할 수 있습니다.

## 글로벌 설정

NCO 글로벌 설정은 `/opt/neural-cli-orchestrator/` 에 있습니다.
EOF

echo -e "${GREEN}✓ Workspace 디렉토리 생성 완료: $WORKSPACE_DIR${NC}"

# 설정 파일 검증
echo -e "\n${BLUE}[6/9] 설정 파일 검증...${NC}"
if [ -f "$CONFIG_FILE" ] && jq -e '.workspace.id' "$CONFIG_FILE" > /dev/null 2>&1; then
  echo -e "${GREEN}✓ 설정 파일 검증 완료${NC}"
else
  echo -e "${RED}❌ 설정 파일 검증 실패${NC}"
  exit 1
fi

# NCO Dashboard 경로 검색 (이후 단계에서 사용)
NCO_DASHBOARD_PATH=$(detect_nco_dashboard_path)

# [7/9] Claude Code 글로벌 상태바 설정 (9개 프로바이더)
echo -e "\n${BLUE}[7/9] Claude Code 상태바 설정 (9개 AI 프로바이더)...${NC}"
echo ""
if [ -n "$NCO_DASHBOARD_PATH" ]; then
  setup_claude_code_statusline "$NCO_DASHBOARD_PATH" || echo -e "${YELLOW}⚠️  상태바 설정 실패 (선택사항)${NC}"
else
  echo -e "${YELLOW}⚠️  NCO Dashboard 경로를 찾을 수 없어 상태바 설정을 건너뜁니다.${NC}"
fi

# [8/9] 글로벌 NCO 명령어 동기화
echo -e "\n${BLUE}[8/9] 글로벌 NCO 명령어 동기화...${NC}"
if [ -n "$NCO_DASHBOARD_PATH" ]; then
  setup_global_nco_commands "$NCO_DASHBOARD_PATH" || echo -e "${YELLOW}⚠️  명령어 동기화 실패 (선택사항)${NC}"
else
  echo -e "${YELLOW}⚠️  NCO Dashboard 경로를 찾을 수 없어 명령어 동기화를 건너뜁니다.${NC}"
fi

# [9/9] NCO 시스템 시작
echo -e "\n${BLUE}[9/9] NCO 시스템 시작...${NC}"

if [ -n "$NCO_DASHBOARD_PATH" ]; then
  # nco-start.sh 또는 start-nco.sh 확인
  START_SCRIPT=""
  if [ -f "$NCO_DASHBOARD_PATH/scripts/nco-start.sh" ]; then
    START_SCRIPT="$NCO_DASHBOARD_PATH/scripts/nco-start.sh"
  elif [ -f "$NCO_DASHBOARD_PATH/scripts/start-nco.sh" ]; then
    START_SCRIPT="$NCO_DASHBOARD_PATH/scripts/start-nco.sh"
  fi
  
  if [ -n "$START_SCRIPT" ]; then
    echo -e "${GREEN}✓ NCO 시스템을 시작합니다...${NC}"
    echo ""
    # NCO 시스템 시작 (백그라운드로 실행하여 출력 형식 유지)
    cd "$NCO_DASHBOARD_PATH"
    bash "$START_SCRIPT" > /tmp/nco-start.log 2>&1 &
    START_PID=$!
    
    # 시스템 시작 대기 (최대 10초)
    for i in {1..10}; do
      sleep 1
      if curl -s --connect-timeout 1 http://localhost:6200/health > /dev/null 2>&1; then
        break
      fi
    done
    
    # 시스템 시작 결과 확인
    if curl -s --connect-timeout 1 http://localhost:6200/health > /dev/null 2>&1; then
      echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
      echo -e "${GREEN}  NCO System Started Successfully${NC}"
      echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
      echo ""
      echo -e "  Services:"
      echo -e "    • NCO API Gateway    → ${CYAN}http://localhost:6200${NC}"
      echo -e "    • NCO WebSocket      → ${CYAN}ws://localhost:6201${NC}"
      echo -e "    • Dashboard          → ${CYAN}http://localhost:6260${NC}"
      echo -e "    • Redis              → ${CYAN}localhost:6379${NC}"
      echo ""
    else
      echo -e "${YELLOW}⚠️  NCO 시스템 시작 중... (백그라운드 실행 중)${NC}"
      echo -e "${YELLOW}   잠시 후 상태를 확인하세요:${NC}"
      echo -e "   ${GREEN}curl http://localhost:6200/health${NC}"
    fi
  else
    echo -e "${YELLOW}⚠️  NCO 시작 스크립트를 찾을 수 없습니다.${NC}"
    echo -e "${YELLOW}   수동으로 시스템을 시작하세요:${NC}"
    echo -e "   ${GREEN}cd $NCO_DASHBOARD_PATH && npm run nco:start${NC}"
  fi
else
  echo -e "${YELLOW}⚠️  NCO Dashboard를 찾을 수 없습니다.${NC}"
  echo -e "${YELLOW}   수동으로 시스템을 시작하세요:${NC}"
  echo -e "   ${GREEN}cd /path/to/NCO-Dashboard && npm run nco:start${NC}"
fi

# 최종 완료 메시지
echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}   ✓ NCO Workspace 초기화 및 시스템 시작 완료${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "🤖 AI 프로바이더 (9개):"
echo -e "   Cla(Claude) Gem(Gemini) GmA(GeminiAPI) Cdx(Codex) Oll(Ollama)"
echo -e "   Cop(Copilot) Cur(Cursor) Aid(Aider) Opn(OpenCode)"
echo -e "   상태바에서 모든 프로바이더 상태를 확인할 수 있습니다."
echo ""
