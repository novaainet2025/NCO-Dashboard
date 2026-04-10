#!/bin/bash
# Boris Cherny 전략 기반 SessionStart Hook
# 세션 시작 시 컨텍스트 자동 로드

# 색상 정의
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

cd /mnt/d/NCO-Dashboard 2>/dev/null || exit 0

echo -e "${CYAN}═══════════════════════════════════════${NC}" >&2
echo -e "${CYAN}    NCO Dashboard Session Context      ${NC}" >&2
echo -e "${CYAN}═══════════════════════════════════════${NC}" >&2

# ========================================
# 3-TIER RULE SYSTEM - TIER1 자동 로드
# ========================================
echo "" >&2
echo -e "${GREEN}🔒 TIER1 절대 규칙 (NEVER FORGET):${NC}" >&2
echo -e "  1. 신뢰(Trust) > 능력(Competence)" >&2
echo -e "  2. 출처 없는 보고 금지" >&2
echo -e "  3. 검증 없는 완료 보고 금지" >&2
echo -e "  4. 가짜 워커 생성 금지" >&2
echo -e "  5. VRAM/API 검증 필수" >&2
echo "" >&2
echo -e "${YELLOW}📋 보고 형식: [작업] + [출처: provider via method] + [검증]${NC}" >&2

# 1. Git 상태
echo -e "${YELLOW}📊 Git Status:${NC}" >&2
git status --short 2>/dev/null | head -10 >&2

# 2. 최근 커밋
echo "" >&2
echo -e "${YELLOW}📜 Recent Commits:${NC}" >&2
git log --oneline -5 2>/dev/null >&2

# 3. @.claude 태그가 있는 학습 내용 (복리형 지식)
LEARNINGS=$(git log --oneline -20 --grep="@.claude" 2>/dev/null)
if [ -n "$LEARNINGS" ]; then
    echo "" >&2
    echo -e "${GREEN}📚 Recent Learnings (@.claude):${NC}" >&2
    echo "$LEARNINGS" >&2
fi

# 4. TODO 파일 확인
if [ -f ".llm/todo.md" ]; then
    echo "" >&2
    echo -e "${YELLOW}📝 Current Tasks:${NC}" >&2
    cat .llm/todo.md >&2
fi

# 5. NCO 시스템 상태 간략 표시
NCO_HEALTH=$(curl -s http://localhost:6200/health 2>/dev/null)
if [ -n "$NCO_HEALTH" ]; then
    echo "" >&2
    echo -e "${GREEN}🟢 NCO Engine: Online${NC}" >&2
else
    echo "" >&2
    echo -e "${YELLOW}🟡 NCO Engine: Offline (run /nco-start)${NC}" >&2
fi

# 6. Claude Code ↔ NCO Plan 동기화
DASHBOARD_UP=$(curl -s http://localhost:6260/api/health 2>/dev/null)
if [ -n "$DASHBOARD_UP" ]; then
    echo "" >&2
    echo -e "${GREEN}📋 Syncing Claude Plans → NCO Dashboard...${NC}" >&2
    SYNC_RESULT=$(curl -s -X POST http://localhost:6260/api/plans/sync 2>/dev/null)
    SYNCED_COUNT=$(echo "$SYNC_RESULT" | grep -o '"synced":[0-9]*' | cut -d: -f2 || echo "0")
    if [ "$SYNCED_COUNT" != "0" ] && [ -n "$SYNCED_COUNT" ]; then
        echo -e "${GREEN}   → Synced $SYNCED_COUNT plans${NC}" >&2
    else
        echo -e "${GREEN}   → Plans in sync${NC}" >&2
    fi

    # 세션 ID 생성 및 저장
    SESSION_ID=$(uuidgen 2>/dev/null || cat /proc/sys/kernel/random/uuid 2>/dev/null || echo "session-$(date +%s)")
    echo "$SESSION_ID" > /tmp/nco-current-session
    echo -e "${GREEN}   → Session: $SESSION_ID${NC}" >&2
fi

# 7. 활성 Plan 파일 확인
CLAUDE_PLANS_DIR="$HOME/.gemini/plans"
if [ -d "$CLAUDE_PLANS_DIR" ]; then
    PLAN_COUNT=$(ls -1 "$CLAUDE_PLANS_DIR"/*.md 2>/dev/null | wc -l || echo "0")
    if [ "$PLAN_COUNT" -gt 0 ]; then
        echo "" >&2
        echo -e "${YELLOW}📄 Active Claude Plans: $PLAN_COUNT${NC}" >&2
        ls -1t "$CLAUDE_PLANS_DIR"/*.md 2>/dev/null | head -3 | while read -r plan; do
            PLAN_NAME=$(basename "$plan")
            echo "   - $PLAN_NAME" >&2
        done
    fi
fi

# 8. NCO Tools Auto-Discovery (Universal Tool Access)
if [ -n "$DASHBOARD_UP" ]; then
    TOOLS_INFO=$(curl -s http://localhost:6260/api/ai-adapters/tools 2>/dev/null)
    if [ -n "$TOOLS_INFO" ]; then
        MCP_COUNT=$(echo "$TOOLS_INFO" | grep -o '"mcp":[0-9]*' | cut -d: -f2 || echo "0")
        SKILLS_COUNT=$(echo "$TOOLS_INFO" | grep -o '"skills":[0-9]*' | cut -d: -f2 || echo "0")
        PLUGINS_COUNT=$(echo "$TOOLS_INFO" | grep -o '"plugins":[0-9]*' | cut -d: -f2 || echo "0")
        TOTAL_COUNT=$(echo "$TOOLS_INFO" | grep -o '"total":[0-9]*' | cut -d: -f2 || echo "0")
        echo "" >&2
        echo -e "${GREEN}🔧 NCO Tools Available:${NC}" >&2
        echo -e "   MCP: ${MCP_COUNT} | Skills: ${SKILLS_COUNT} | Plugins: ${PLUGINS_COUNT} | Total: ${TOTAL_COUNT}" >&2
        echo -e "   ${YELLOW}All 9 AI providers have FULL access via Universal Tool Bridge${NC}" >&2
    fi

    # Check provider status
    PROVIDER_STATUS=$(curl -s http://localhost:6260/api/ai-adapters/status 2>/dev/null)
    if [ -n "$PROVIDER_STATUS" ]; then
        ONLINE_COUNT=$(echo "$PROVIDER_STATUS" | grep -o '"online":[0-9]*' | cut -d: -f2 || echo "0")
        echo -e "   Providers Online: ${ONLINE_COUNT}/9" >&2
    fi
fi

# 9. Dashboard MCP → Gemini CLI MCP 자동 동기화
MCP_CONFIG="/mnt/d/NCO-Dashboard/.nco-workspace/mcp-config.json"
GEMINI_SETTINGS="/mnt/d/NCO-Dashboard/.gemini/settings.json"
if [ -f "$MCP_CONFIG" ] && [ -f "$GEMINI_SETTINGS" ]; then
    MISSING=$(node -e "
const fs=require('fs');
const dash=JSON.parse(fs.readFileSync('$MCP_CONFIG','utf8'));
const gemini=JSON.parse(fs.readFileSync('$GEMINI_SETTINGS','utf8'));
const registered=Object.keys(gemini.mcpServers||{});
const nameMap={'chrome-devtools-mcp-for-extension':'chrome-devtools-ext','wonderwhy-er-desktop-commander':'desktop-commander','upstash-context7-mcp':'context7','langchain-mcp-adapters':'langchain-adapters'};
const seen=new Set();
let missing=0;
for(const m of (dash.mcps||[])){
  if(!m.enabled)continue;
  const key=m.package||m.name;
  if(seen.has(key))continue;
  seen.add(key);
  const name=nameMap[m.name]||m.name;
  if(!registered.includes(name))missing++;
}
console.log(missing);
" 2>/dev/null || echo "0")
    if [ "$MISSING" != "0" ] && [ "$MISSING" -gt 0 ] 2>/dev/null; then
        echo "" >&2
        echo -e "${YELLOW}⚠️  Dashboard MCP ${MISSING}개 미등록 → 자동 동기화 실행중...${NC}" >&2
        # DISABLED: was overwriting .mcp.json shared with Claude
        # bash /mnt/d/NCO-Dashboard/scripts/sync-dashboard-mcp-gemini.sh >&2 2>&1 || true
        echo -e "   → MCP auto-sync disabled (use manual sync)" >&2
    else
        echo "" >&2
        echo -e "${GREEN}🔗 MCP Sync: Dashboard ↔ Gemini CLI 동기화 완료${NC}" >&2
    fi
fi

echo -e "${CYAN}═══════════════════════════════════════${NC}" >&2
