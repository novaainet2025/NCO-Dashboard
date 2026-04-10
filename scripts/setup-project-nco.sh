#!/bin/bash
#
# NCO Project Setup Script
#
# 새로운 프로젝트에 NCO를 자동으로 설정합니다:
# 1. .claude/commands 심링크 생성
# 2. /nco-init 실행
# 3. 초기 설정 완료
#
# 사용법:
#   ./setup-project-nco.sh /path/to/project
#   또는
#   /mnt/d/NCO-Dashboard/scripts/setup-project-nco.sh .
#

set -euo pipefail

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# NCO Dashboard 경로 (자동 감지)
NCO_DASHBOARD_PATH="${NCO_DASHBOARD_PATH:-/mnt/d/NCO-Dashboard}"

# 사용 방법
usage() {
  echo -e "${BLUE}NCO 프로젝트 자동 설정${NC}"
  echo -e ""
  echo -e "사용법:"
  echo -e "  $0 /path/to/project"
  echo -e "  $0 .                    # 현재 디렉토리"
  echo -e ""
  echo -e "옵션:"
  echo -e "  --nco-path <path>       NCO Dashboard 경로 지정"
  echo -e "  --no-init               /nco-init 스킵"
  echo -e "  --help                  도움말 출력"
  echo -e ""
  echo -e "환경 변수:"
  echo -e "  NCO_DASHBOARD_PATH      NCO Dashboard 경로 (기본: $NCO_DASHBOARD_PATH)"
  exit 0
}

# 인자 파싱
PROJECT_PATH="${1:-.}"
SKIP_INIT=false

while [[ $# -gt 1 ]]; do
  case "${2}" in
    --nco-path)
      NCO_DASHBOARD_PATH="${3}"
      shift 2
      ;;
    --no-init)
      SKIP_INIT=true
      shift
      ;;
    --help)
      usage
      ;;
    *)
      echo "Unknown option: ${2}"
      usage
      ;;
  esac
done

# 경로 정규화
if [ "$PROJECT_PATH" = "." ]; then
  PROJECT_PATH=$(pwd)
fi

PROJECT_PATH=$(cd "$PROJECT_PATH" 2>/dev/null && pwd)
if [ -z "$PROJECT_PATH" ]; then
  echo -e "${RED}❌ 프로젝트 경로가 존재하지 않습니다: $1${NC}"
  exit 1
fi

PROJECT_NAME=$(basename "$PROJECT_PATH")

# NCO Dashboard 경로 검증
if [ ! -d "$NCO_DASHBOARD_PATH/.claude/commands" ]; then
  echo -e "${RED}❌ NCO Dashboard 경로가 올바르지 않습니다:${NC}"
  echo -e "   ${YELLOW}$NCO_DASHBOARD_PATH${NC}"
  echo -e ""
  echo -e "${BLUE}해결책:${NC}"
  echo -e "   NCO_DASHBOARD_PATH=/mnt/d/NCO-Dashboard $0 $PROJECT_PATH"
  exit 1
fi

# 헤더 출력
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   🚀 NCO 프로젝트 자동 설정${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "프로젝트 경로: ${GREEN}$PROJECT_PATH${NC}"
echo -e "프로젝트명: ${GREEN}$PROJECT_NAME${NC}"
echo -e "NCO Dashboard: ${GREEN}$NCO_DASHBOARD_PATH${NC}"
echo ""

# Step 1: .claude/commands 디렉토리 생성
echo -e "${BLUE}[Step 1/3] .claude/commands 디렉토리 설정${NC}"
COMMANDS_DIR="$PROJECT_PATH/.claude/commands"

if [ -d "$COMMANDS_DIR" ]; then
  echo -e "${YELLOW}  디렉토리가 이미 존재합니다: $COMMANDS_DIR${NC}"
else
  mkdir -p "$COMMANDS_DIR"
  echo -e "${GREEN}✓ 디렉토리 생성 완료:${NC}"
  echo -e "   ${CYAN}$COMMANDS_DIR${NC}"
fi
echo ""

# Step 2: 심링크 또는 복사 생성
echo -e "${BLUE}[Step 2/3] NCO 명령어 심링크 생성${NC}"

# 기존 파일 백업 (선택)
if [ -f "$COMMANDS_DIR/nco-init.md" ] && [ ! -L "$COMMANDS_DIR/nco-init.md" ]; then
  echo -e "${YELLOW}  기존 파일 감지. 백업 생성 중...${NC}"
  mv "$COMMANDS_DIR/nco-init.md" "$COMMANDS_DIR/nco-init.md.bak"
fi

# 심링크 생성 시도
cd "$COMMANDS_DIR"
SYMLINK_FAILED=false

for cmd_file in "$NCO_DASHBOARD_PATH/.claude/commands/nco"*.md; do
  cmd_name=$(basename "$cmd_file")

  if [ -L "$cmd_name" ]; then
    echo -e "${YELLOW}  심링크가 이미 존재: $cmd_name${NC}"
  elif [ -f "$cmd_name" ]; then
    echo -e "${YELLOW}  파일이 이미 존재: $cmd_name (덮어쓰기 중...)${NC}"
    rm -f "$cmd_name"
    ln -s "$cmd_file" "$cmd_name" || SYMLINK_FAILED=true
  else
    ln -s "$cmd_file" "$cmd_name" || SYMLINK_FAILED=true
  fi
done

if [ "$SYMLINK_FAILED" = true ]; then
  echo -e "${YELLOW}⚠️  일부 심링크 생성 실패. 파일 복사로 대체...${NC}"
  cp "$NCO_DASHBOARD_PATH/.claude/commands/nco"*.md .
fi

echo -e "${GREEN}✓ NCO 명령어 설정 완료:${NC}"
echo -e "   ${CYAN}$(ls -1 $COMMANDS_DIR | grep '^nco' | wc -l) 개 파일 링크됨${NC}"
echo ""

# Step 3: /nco-init 실행 (선택)
if [ "$SKIP_INIT" = false ]; then
  echo -e "${BLUE}[Step 3/3] 워크스페이스 초기화 (/nco-init)${NC}"
  echo ""

  cd "$PROJECT_PATH"

  if command -v /nco-init &> /dev/null; then
    /nco-init
  elif [ -f "$NCO_DASHBOARD_PATH/scripts/nco-global-init.sh" ]; then
    "$NCO_DASHBOARD_PATH/scripts/nco-global-init.sh"
  else
    echo -e "${RED}❌ /nco-init 명령어를 찾을 수 없습니다.${NC}"
    echo -e "${YELLOW}   직접 실행해주세요:${NC}"
    echo -e "   ${GREEN}cd $PROJECT_PATH${NC}"
    echo -e "   ${GREEN}/nco-init${NC}"
  fi
else
  echo -e "${BLUE}[Step 3/3] 워크스페이스 초기화 (스킵)${NC}"
  echo -e "${YELLOW}  나중에 다음 명령어로 초기화하세요:${NC}"
  echo -e "   ${GREEN}cd $PROJECT_PATH${NC}"
  echo -e "   ${GREEN}/nco-init${NC}"
fi
echo ""

# 완료 메시지
echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}   ✓ NCO 프로젝트 설정 완료${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
echo ""

# 설정 확인
echo -e "${BLUE}✨ 생성된 파일/디렉토리:${NC}"
echo ""

if [ -d "$PROJECT_PATH/.claude" ]; then
  echo -e "  ${CYAN}.claude/${NC}"
  echo -e "  ├── commands/           ← 심링크된 NCO 명령어"
  echo -e "  │   ├── nco.md"
  echo -e "  │   ├── nco-init.md"
  echo -e "  │   └── ... ($(ls -1 $COMMANDS_DIR | grep '^nco' | wc -l) 개)"
  [ -f "$PROJECT_PATH/.claude/settings.local.json" ] && echo -e "  └── settings.local.json"
fi

if [ -d "$PROJECT_PATH/.nco" ]; then
  echo -e "  ${CYAN}.nco/${NC}"
  echo -e "  └── config.json         ← 워크스페이스 설정"
fi

if [ -d "$PROJECT_PATH/.nco-workspace" ]; then
  echo -e "  ${CYAN}.nco-workspace/${NC}"
  echo -e "  ├── docs/"
  echo -e "  ├── reports/"
  echo -e "  ├── tasks/"
  echo -e "  └── ..."
fi

echo ""

# 다음 단계
echo -e "${BLUE}📋 다음 단계:${NC}"
echo ""
echo -e "1️⃣  ${CYAN}현재 프로젝트에서 NCO 사용${NC}"
echo -e "   ${GREEN}cd $PROJECT_PATH${NC}"
echo -e "   ${GREEN}/nco-status${NC}"
echo -e "   ${GREEN}/nco-task gemini \"프롬프트\"${NC}"
echo ""
echo -e "2️⃣  ${CYAN}모든 NCO 명령어 확인${NC}"
echo -e "   ${GREEN}/nco${NC}"
echo ""
echo -e "3️⃣  ${CYAN}다른 프로젝트에서 반복${NC}"
echo -e "   ${GREEN}$0 /path/to/other-project${NC}"
echo ""

echo -e "${BLUE}💡 팁:${NC}"
echo -e "   - NCO API가 실행 중이어야 합니다: ${GREEN}npm run nco:start${NC}"
echo -e "   - 모든 /nco-* 명령어는 현재 프로젝트의 workspace에 연결됩니다"
echo -e "   - 설정 파일: ${GREEN}$PROJECT_PATH/.nco/config.json${NC}"
echo ""
