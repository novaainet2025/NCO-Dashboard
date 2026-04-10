#!/bin/bash
#
# NCO Global Configuration Verification Script
# Verifies that 9 AI providers are correctly configured across all layers
#

set -euo pipefail

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

NCO_DASHBOARD_PATH="${NCO_DASHBOARD_PATH:-/mnt/d/NCO-Dashboard}"
EXPECTED_PROVIDERS=9

echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   NCO Global Configuration Verification${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo ""

PASS_COUNT=0
FAIL_COUNT=0

check_result() {
  local name="$1"
  local count="$2"
  local expected="${3:-$EXPECTED_PROVIDERS}"
  
  if [ "$count" -eq "$expected" ] 2>/dev/null; then
    echo -e "${GREEN}✓${NC} $name: ${GREEN}$count${NC} providers"
    ((PASS_COUNT++))
  else
    echo -e "${RED}✗${NC} $name: ${RED}$count${NC} providers (expected $expected)"
    ((FAIL_COUNT++))
  fi
}

# 1. Global Config (config/nco-global.json)
echo -e "\n${CYAN}[1/7] Global Config${NC}"
if [ -f "$NCO_DASHBOARD_PATH/config/nco-global.json" ]; then
  count=$(jq '.providers.totalCount // 0' "$NCO_DASHBOARD_PATH/config/nco-global.json" 2>/dev/null || echo "0")
  check_result "config/nco-global.json" "$count"
else
  echo -e "${RED}✗${NC} config/nco-global.json not found"
  ((FAIL_COUNT++))
fi

# 2. Type Definition (src/types/ai-provider.ts)
echo -e "\n${CYAN}[2/7] Type Definition${NC}"
if [ -f "$NCO_DASHBOARD_PATH/src/types/ai-provider.ts" ]; then
  count=$(grep -o "'[a-z-]*'" "$NCO_DASHBOARD_PATH/src/types/ai-provider.ts" | grep -E "claude-code|gemini|gemini-api|codex|ollama|copilot|cursor-agent|aider|opencode" | sort -u | wc -l)
  check_result "src/types/ai-provider.ts" "$count"
else
  echo -e "${RED}✗${NC} src/types/ai-provider.ts not found"
  ((FAIL_COUNT++))
fi

# 3. CLI Statusline (scripts/claude-code/nco-statusline.sh)
echo -e "\n${CYAN}[3/7] CLI Statusline${NC}"
statusline_path="$NCO_DASHBOARD_PATH/scripts/claude-code/nco-statusline.sh"
if [ -f "$statusline_path" ]; then
  count=$(grep "^AI_ORDER=" "$statusline_path" | grep -o '"[^"]*"' | wc -l)
  check_result "scripts/claude-code/nco-statusline.sh" "$count"
else
  echo -e "${RED}✗${NC} scripts/claude-code/nco-statusline.sh not found"
  ((FAIL_COUNT++))
fi

# 4. Global Hook Symlink
echo -e "\n${CYAN}[4/7] Global Hook Symlink${NC}"
hook_path="${HOME}/.claude/hooks/nco-statusline.sh"
if [ -L "$hook_path" ]; then
  link_target=$(readlink "$hook_path")
  if [ "$link_target" = "$statusline_path" ]; then
    echo -e "${GREEN}✓${NC} ~/.claude/hooks/nco-statusline.sh → ${GREEN}correct symlink${NC}"
    ((PASS_COUNT++))
  else
    echo -e "${YELLOW}⚠${NC} ~/.claude/hooks/nco-statusline.sh → ${YELLOW}$link_target${NC} (different)"
    ((FAIL_COUNT++))
  fi
elif [ -f "$hook_path" ]; then
  count=$(grep "^AI_ORDER=" "$hook_path" | grep -o '"[^"]*"' | wc -l)
  check_result "~/.claude/hooks/nco-statusline.sh (file)" "$count"
else
  echo -e "${RED}✗${NC} ~/.claude/hooks/nco-statusline.sh not found"
  ((FAIL_COUNT++))
fi

# 5. Global Settings
echo -e "\n${CYAN}[5/7] Global Settings${NC}"
settings_path="${HOME}/.claude/settings.json"
if [ -f "$settings_path" ]; then
  cmd=$(jq -r '.statusLine.command // "not set"' "$settings_path" 2>/dev/null)
  if [[ "$cmd" == *"nco-statusline.sh"* ]]; then
    echo -e "${GREEN}✓${NC} ~/.claude/settings.json → ${GREEN}statusLine configured${NC}"
    ((PASS_COUNT++))
  else
    echo -e "${RED}✗${NC} ~/.claude/settings.json → ${RED}statusLine not configured${NC}"
    ((FAIL_COUNT++))
  fi
else
  echo -e "${RED}✗${NC} ~/.claude/settings.json not found"
  ((FAIL_COUNT++))
fi

# 6. NCO Backend API
echo -e "\n${CYAN}[6/7] NCO Backend API${NC}"
api_response=$(curl -s --connect-timeout 2 http://localhost:6200/api/ai-providers 2>/dev/null || echo "{}")
if echo "$api_response" | jq -e '.providers' > /dev/null 2>&1; then
  count=$(echo "$api_response" | jq '.providers | length' 2>/dev/null || echo "0")
  check_result "NCO API /api/ai-providers" "$count"
else
  echo -e "${YELLOW}⚠${NC} NCO API offline or unavailable"
fi

# 7. Global Commands
echo -e "\n${CYAN}[7/7] Global Commands${NC}"
global_cmds=$(ls ~/.claude/commands/nco*.md 2>/dev/null | wc -l)
dashboard_cmds=$(ls "$NCO_DASHBOARD_PATH/.claude/commands/nco"*.md 2>/dev/null | wc -l)
if [ "$global_cmds" -eq "$dashboard_cmds" ] && [ "$global_cmds" -gt 0 ]; then
  echo -e "${GREEN}✓${NC} Global commands: ${GREEN}$global_cmds${NC} synced"
  ((PASS_COUNT++))
else
  echo -e "${YELLOW}⚠${NC} Global commands: ${YELLOW}$global_cmds${NC}/$dashboard_cmds (run /nco-init to sync)"
fi

# Summary
echo ""
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
if [ $FAIL_COUNT -eq 0 ]; then
  echo -e "${GREEN}   ✓ All checks passed! ($PASS_COUNT/$((PASS_COUNT+FAIL_COUNT)))${NC}"
else
  echo -e "${YELLOW}   ⚠ $FAIL_COUNT checks failed, $PASS_COUNT passed${NC}"
  echo -e "${YELLOW}   Run '/nco-init' to fix configuration${NC}"
fi
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo ""

# Provider list
echo -e "${CYAN}9 AI Providers:${NC}"
echo -e "  Cla(Claude) Gem(Gemini) GmA(GeminiAPI) Cdx(Codex) Oll(Ollama)"
echo -e "  Cop(Copilot) Cur(Cursor) Aid(Aider) Opn(OpenCode)"
echo ""

exit $FAIL_COUNT
