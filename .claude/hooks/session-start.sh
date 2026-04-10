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
echo "" >&2
echo -e "${GREEN}🛡️ Anti-Hallucination Protocol (AH):${NC}" >&2
echo -e "  AH-1. Verify-Before-Report (파일/함수 존재 확인 후 보고)" >&2
echo -e "  AH-2. Claim-Source-Binding (주장에 출처 바인딩)" >&2
echo -e "  AH-3. File-Existence-Check (phantom file 방지)" >&2
echo -e "  AH-4. No-Phantom-Features (없는 기능 보고 금지)" >&2
echo -e "  AH-5. Trust-Score-Footer (신뢰도 자체 평가)" >&2
echo -e "  → Commands: /nco-verify-claim, /nco-trust-score, /nco-report" >&2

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
CLAUDE_PLANS_DIR="$HOME/.claude/plans"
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

echo -e "${CYAN}═══════════════════════════════════════${NC}" >&2
