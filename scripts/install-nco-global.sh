#!/bin/bash
#
# NCO 글로벌 스킬 설치 스크립트
#
# Claude Code의 글로벌 명령어로 NCO 스킬을 설치합니다.
# 설치 후 어떤 프로젝트에서든 /nco-init, /nco-status 등을 사용할 수 있습니다.
#
# 사용법:
#   ./scripts/install-nco-global.sh           # 설치
#   ./scripts/install-nco-global.sh --remove  # 제거
#   ./scripts/install-nco-global.sh --status  # 상태 확인
#

set -euo pipefail

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# 경로 설정
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NCO_DASHBOARD_PATH="$(cd "$SCRIPT_DIR/.." && pwd)"
GLOBAL_SKILLS_SRC="$SCRIPT_DIR/global-skills"
CLAUDE_GLOBAL_DIR="$HOME/.claude/commands"

# 설치할 스킬 목록
SKILLS=(
  "nco.md"
  "nco-init.md"
  "nco-status.md"
  "nco-task.md"
  "nco-parallel.md"
  "nco-discussion.md"
  "nco-consensus.md"
  "nco-providers.md"
)

# 옵션 파싱
ACTION="install"
while [[ $# -gt 0 ]]; do
  case $1 in
    --remove|--uninstall)
      ACTION="remove"
      shift
      ;;
    --status|--check)
      ACTION="status"
      shift
      ;;
    --help|-h)
      ACTION="help"
      shift
      ;;
    *)
      shift
      ;;
  esac
done

# 도움말
show_help() {
  echo -e "${BOLD}NCO 글로벌 스킬 설치${NC}"
  echo ""
  echo "사용법: $0 [옵션]"
  echo ""
  echo "옵션:"
  echo "  (없음)        스킬 설치"
  echo "  --remove      설치된 스킬 제거"
  echo "  --status      설치 상태 확인"
  echo "  --help        이 도움말 표시"
  echo ""
  echo "설치 위치: $CLAUDE_GLOBAL_DIR"
  echo ""
  echo "설치되는 스킬:"
  for skill in "${SKILLS[@]}"; do
    echo "  - /$(basename "$skill" .md)"
  done
}

# 상태 확인
check_status() {
  echo -e "${BOLD}${BLUE}NCO 글로벌 스킬 상태${NC}"
  echo ""
  echo -e "Claude Code 글로벌 디렉토리: ${CYAN}$CLAUDE_GLOBAL_DIR${NC}"
  echo ""

  if [ ! -d "$CLAUDE_GLOBAL_DIR" ]; then
    echo -e "${YELLOW}⚠️  글로벌 명령어 디렉토리가 없습니다${NC}"
    echo -e "   설치를 실행하세요: ${GREEN}$0${NC}"
    return 1
  fi

  echo -e "${BOLD}설치된 NCO 스킬:${NC}"
  local installed=0
  for skill in "${SKILLS[@]}"; do
    local skill_path="$CLAUDE_GLOBAL_DIR/$skill"
    if [ -f "$skill_path" ]; then
      echo -e "  ${GREEN}✓${NC} /$(basename "$skill" .md)"
      installed=$((installed + 1))
    else
      echo -e "  ${RED}✗${NC} /$(basename "$skill" .md) (미설치)"
    fi
  done

  echo ""
  echo -e "설치됨: ${GREEN}$installed${NC} / ${#SKILLS[@]}"

  if [ $installed -eq ${#SKILLS[@]} ]; then
    echo ""
    echo -e "${GREEN}✓ 모든 NCO 글로벌 스킬이 설치되어 있습니다${NC}"
    return 0
  else
    return 1
  fi
}

# 설치
install_skills() {
  echo -e "${BOLD}${BLUE}╔════════════════════════════════════════════════════════╗${NC}"
  echo -e "${BOLD}${BLUE}║       NCO 글로벌 스킬 설치                               ║${NC}"
  echo -e "${BOLD}${BLUE}╚════════════════════════════════════════════════════════╝${NC}"
  echo ""

  # 소스 디렉토리 확인
  if [ ! -d "$GLOBAL_SKILLS_SRC" ]; then
    echo -e "${RED}❌ 스킬 소스 디렉토리를 찾을 수 없습니다: $GLOBAL_SKILLS_SRC${NC}"
    exit 1
  fi

  # 글로벌 디렉토리 생성
  echo -e "${BLUE}[1/3] 글로벌 명령어 디렉토리 생성...${NC}"
  mkdir -p "$CLAUDE_GLOBAL_DIR"
  echo -e "${GREEN}✓ $CLAUDE_GLOBAL_DIR${NC}"

  # 스킬 복사
  echo -e "\n${BLUE}[2/3] NCO 스킬 설치...${NC}"
  local installed=0
  for skill in "${SKILLS[@]}"; do
    local src="$GLOBAL_SKILLS_SRC/$skill"
    local dst="$CLAUDE_GLOBAL_DIR/$skill"

    if [ -f "$src" ]; then
      cp "$src" "$dst"
      echo -e "  ${GREEN}✓${NC} /$(basename "$skill" .md)"
      installed=$((installed + 1))
    else
      echo -e "  ${YELLOW}⚠️${NC} 소스 없음: $skill"
    fi
  done

  # bashrc에 환경변수 추가 (선택적)
  echo -e "\n${BLUE}[3/3] 환경 설정...${NC}"

  local BASHRC="$HOME/.bashrc"
  local NCO_ENV_LINE="export NCO_DASHBOARD_PATH=\"$NCO_DASHBOARD_PATH\""
  local NCO_ALIAS_LINE="alias nco-init='$NCO_DASHBOARD_PATH/scripts/nco-global-init.sh'"

  if [ -f "$BASHRC" ]; then
    # NCO_DASHBOARD_PATH 환경변수 추가
    if ! grep -q "NCO_DASHBOARD_PATH" "$BASHRC" 2>/dev/null; then
      echo "" >> "$BASHRC"
      echo "# NCO (Neural CLI Orchestrator) 환경 설정" >> "$BASHRC"
      echo "$NCO_ENV_LINE" >> "$BASHRC"
      echo "$NCO_ALIAS_LINE" >> "$BASHRC"
      echo -e "${GREEN}✓ ~/.bashrc에 NCO 환경변수 추가됨${NC}"
    else
      echo -e "${CYAN}  ~/.bashrc에 이미 NCO 설정이 있습니다${NC}"
    fi
  fi

  # 완료 메시지
  echo ""
  echo -e "${BOLD}${GREEN}╔════════════════════════════════════════════════════════╗${NC}"
  echo -e "${BOLD}${GREEN}║                    설치 완료!                            ║${NC}"
  echo -e "${BOLD}${GREEN}╚════════════════════════════════════════════════════════╝${NC}"
  echo ""
  echo -e "설치된 스킬: ${GREEN}$installed${NC}개"
  echo -e "설치 위치: ${CYAN}$CLAUDE_GLOBAL_DIR${NC}"
  echo ""
  echo -e "${BOLD}${CYAN}사용 방법:${NC}"
  echo ""
  echo -e "  ${BOLD}1. 새 프로젝트에서 NCO 초기화${NC}"
  echo -e "     ${GREEN}cd /path/to/any-project${NC}"
  echo -e "     ${GREEN}/nco-init${NC}"
  echo ""
  echo -e "  ${BOLD}2. NCO 명령어 사용${NC}"
  echo -e "     ${GREEN}/nco-status${NC}    # 상태 확인"
  echo -e "     ${GREEN}/nco-task${NC}      # AI 작업 요청"
  echo -e "     ${GREEN}/nco${NC}           # 전체 메뉴"
  echo ""
  echo -e "${YELLOW}참고: Claude Code를 재시작하면 글로벌 스킬이 적용됩니다.${NC}"
}

# 제거
remove_skills() {
  echo -e "${BOLD}${BLUE}NCO 글로벌 스킬 제거${NC}"
  echo ""

  if [ ! -d "$CLAUDE_GLOBAL_DIR" ]; then
    echo -e "${YELLOW}글로벌 명령어 디렉토리가 없습니다${NC}"
    return 0
  fi

  local removed=0
  for skill in "${SKILLS[@]}"; do
    local skill_path="$CLAUDE_GLOBAL_DIR/$skill"
    if [ -f "$skill_path" ]; then
      rm "$skill_path"
      echo -e "  ${GREEN}✓${NC} 제거됨: /$(basename "$skill" .md)"
      removed=$((removed + 1))
    fi
  done

  echo ""
  echo -e "제거된 스킬: ${GREEN}$removed${NC}개"
  echo -e "${GREEN}✓ NCO 글로벌 스킬이 제거되었습니다${NC}"
}

# 메인
case "$ACTION" in
  install)
    install_skills
    ;;
  remove)
    remove_skills
    ;;
  status)
    check_status
    ;;
  help)
    show_help
    ;;
esac
