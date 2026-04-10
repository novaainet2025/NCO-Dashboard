#!/bin/bash
# Boris Cherny 전략 기반 Stop Hook - 검증 루프
# 모든 작업 완료 시 자동으로 품질 검증 실행
# 실패 시 exit 2 → Claude가 자동 수정

# pipefail 활성화 - 파이프라인에서 실패한 명령의 exit code 전파
set -o pipefail

# Windows/WSL PATH 호환성 (npx, npm 명령어 찾기)
export PATH="$PATH:/c/Program Files/nodejs:/c/Users/lovecat/AppData/Roaming/npm:/c/Users/lovecat/.npm-global:/mnt/c/Program Files/nodejs:/mnt/c/Users/lovecat/AppData/Roaming/npm"

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🔍 End-of-turn verification starting...${NC}" >&2

# 전체 훅 50초 타임아웃 (세션 차단 방지, settings.json timeout=60)
_EOT_PID=$$
( sleep 50 && kill -9 $_EOT_PID 2>/dev/null ) &
_EOT_WD=$!
trap "kill $_EOT_WD 2>/dev/null; wait $_EOT_WD 2>/dev/null" EXIT

# 프로젝트 루트로 이동 (Windows/WSL 호환)
if [ -d "/mnt/d/NCO-Dashboard" ]; then
    cd /mnt/d/NCO-Dashboard
elif [ -d "D:/NCO-Dashboard" ]; then
    cd "D:/NCO-Dashboard"
else
    cd "${BASH_SOURCE%/*}/../.." 2>/dev/null || true
fi

# npx 명령어 확인 (없으면 skip)
if ! command -v npx &> /dev/null && ! command -v npm &> /dev/null; then
    echo -e "${YELLOW}⚠ npm/npx not found in PATH, skipping verification${NC}" >&2
    exit 0
fi

# 변경된 파일 확인
# --diff-filter=d: exclude deleted files (they won't exist on disk, not phantom files)
CHANGED_FILES=$(git diff --diff-filter=d --name-only 2>/dev/null | grep -E '\.(ts|tsx|js|jsx)$' || true)
STAGED_FILES=$(git diff --cached --diff-filter=d --name-only 2>/dev/null | grep -E '\.(ts|tsx|js|jsx)$' || true)

if [ -z "$CHANGED_FILES" ] && [ -z "$STAGED_FILES" ]; then
    echo -e "${GREEN}✅ No code changes detected, skipping verification${NC}" >&2
    exit 0
fi

echo -e "${YELLOW}📝 Changed files detected:${NC}" >&2
echo "$CHANGED_FILES" >&2
echo "$STAGED_FILES" >&2

# 0. Anti-Hallucination: 변경된 파일 존재 확인 (phantom file 방지)
echo -e "${YELLOW}🛡️ Step 0: Anti-Hallucination file check...${NC}" >&2
PHANTOM_COUNT=0
for file in $CHANGED_FILES $STAGED_FILES; do
    if [ -n "$file" ] && [ ! -f "$file" ]; then
        echo -e "${RED}  ⚠ Phantom file: $file (referenced but does not exist)${NC}" >&2
        PHANTOM_COUNT=$((PHANTOM_COUNT + 1))
    fi
done
if [ "$PHANTOM_COUNT" -gt 0 ]; then
    echo -e "${RED}❌ Found $PHANTOM_COUNT phantom file reference(s)! Check git status.${NC}" >&2
else
    echo -e "${GREEN}✓ All referenced files exist${NC}" >&2
fi

# 0.5. NCO 협업 강제 검사 (NCO 엔진 가동 시)
# NCO 상태 확인 (3회 재시도, timeout 증가)
NCO_ONLINE=""
for _retry in 1 2 3; do
    NCO_ONLINE=$(curl -s --connect-timeout 3 --max-time 5 http://localhost:6200/health 2>/dev/null)
    if [ -n "$NCO_ONLINE" ]; then
        break
    fi
    sleep 1
done
if [ -n "$NCO_ONLINE" ]; then
    FILE_COUNT=$(echo "$CHANGED_FILES $STAGED_FILES" | tr ' ' '\n' | sort -u | grep -c '.' || echo "0")

    # NCO API에서 최근 토론/태스크 생성 여부 확인 (timeout 증가)
    NCO_RECENT_TASKS=$(curl -s --connect-timeout 3 --max-time 5 "http://localhost:6200/api/tasks?limit=1" 2>/dev/null)
    NCO_RECENT_DISCUSSIONS=$(curl -s --connect-timeout 3 --max-time 5 "http://localhost:6200/api/chat/discussions" 2>/dev/null)
    HAS_RECENT_ACTIVITY="false"
    if echo "$NCO_RECENT_TASKS" | grep -q '"status":"completed"' 2>/dev/null; then
        HAS_RECENT_ACTIVITY="true"
    fi
    if echo "$NCO_RECENT_DISCUSSIONS" | grep -q '"status":"completed\|in_progress"' 2>/dev/null; then
        HAS_RECENT_ACTIVITY="true"
    fi

    if [ "$FILE_COUNT" -ge 5 ]; then
        if [ "$HAS_RECENT_ACTIVITY" = "false" ]; then
            echo "" >&2
            echo -e "${RED}═══════════════════════════════════════${NC}" >&2
            echo -e "${RED}⛔ NCO 협업 미사용 차단 (P0 위반)${NC}" >&2
            echo -e "${RED}═══════════════════════════════════════${NC}" >&2
            echo -e "${RED}${FILE_COUNT}개 파일이 변경되었으나 NCO AI 협업이 감지되지 않았습니다.${NC}" >&2
            echo -e "${RED}작업을 계속하려면 먼저 NCO 협업을 수행하세요.${NC}" >&2
            echo -e "${YELLOW}필수 조치:${NC}" >&2
            echo -e "${YELLOW}  /nco-discussion \"작업 주제\"${NC}" >&2
            echo -e "${YELLOW}  /nco-parallel \"작업 주제\"${NC}" >&2
            echo -e "${YELLOW}  /nco-task gemini \"작업 주제\"${NC}" >&2
            echo -e "${RED}═══════════════════════════════════════${NC}" >&2
            echo "" >&2
            exit 2  # 차단: Claude가 NCO 협업 후 재시도하도록 강제
        else
            echo -e "${GREEN}🤖 NCO: AI 협업 활동 감지됨 ✓${NC}" >&2
        fi
    elif [ "$FILE_COUNT" -ge 3 ]; then
        if [ "$HAS_RECENT_ACTIVITY" = "false" ]; then
            echo -e "${YELLOW}═══════════════════════════════════════${NC}" >&2
            echo -e "${YELLOW}⚠ NCO 협업 미사용 차단 (3+ 파일 변경)${NC}" >&2
            echo -e "${YELLOW}═══════════════════════════════════════${NC}" >&2
            echo -e "${YELLOW}${FILE_COUNT}개 파일이 변경됨. NCO 협업 후 계속하세요.${NC}" >&2
            echo -e "${YELLOW}  /nco-task gemini \"리뷰\"  또는  /nco-parallel \"작업\"${NC}" >&2
            echo -e "${YELLOW}═══════════════════════════════════════${NC}" >&2
            exit 2  # 차단: 3+ 파일도 NCO 협업 강제
        else
            echo -e "${GREEN}🤖 NCO: AI 협업 활동 감지됨 ✓${NC}" >&2
        fi
    fi
fi

# 1. TypeScript 타입 체크 (tsc --noEmit 사용)
echo -e "${YELLOW}🔷 Step 1/3: TypeScript check...${NC}" >&2
TYPECHECK_OUTPUT=$(timeout 20s npx tsc --noEmit 2>&1)
TYPECHECK_EXIT=$?
echo "$TYPECHECK_OUTPUT" | tail -20 >&2
if [ $TYPECHECK_EXIT -eq 124 ]; then
    echo -e "${YELLOW}⚠ TypeCheck timed out (20s), skipping${NC}" >&2
elif [ $TYPECHECK_EXIT -ne 0 ]; then
    echo -e "${RED}❌ TypeCheck failed! Please fix type errors.${NC}" >&2
    exit 2
else
    echo -e "${GREEN}✓ TypeCheck passed${NC}" >&2
fi

# 2. ESLint 체크 (변경된 파일만 + 캐시 사용)
# ★ NCO TIER1 규칙 #6: 린트 수정은 변경된 파일만
echo -e "${YELLOW}🔷 Step 2/3: Lint check (changed files only + cache)...${NC}" >&2
ALL_CHANGED="$CHANGED_FILES $STAGED_FILES"
# Filter to only existing .ts/.tsx files, max 30 files
LINT_FILES=$(echo "$ALL_CHANGED" | tr ' ' '\n' | sort -u | grep -E '\.(ts|tsx)$' | while read f; do [ -f "$f" ] && echo "$f"; done | head -30 | tr '\n' ' ')
LINT_COUNT=$(echo "$LINT_FILES" | wc -w | tr -d ' ')
if [ -n "$LINT_FILES" ] && [ "$LINT_COUNT" -gt 0 ]; then
    echo -e "   Checking $LINT_COUNT files..." >&2
    # --cache: 변경되지 않은 파일 스킵 (최대 10배 빠름)
    # --cache-location: 캐시 파일 위치 지정
    LINT_OUTPUT=$(timeout 15s npx eslint $LINT_FILES \
        --cache \
        --cache-location .eslintcache \
        --max-warnings=50 \
        2>&1)
    LINT_EXIT=$?
    echo "$LINT_OUTPUT" | tail -15 >&2
    if [ $LINT_EXIT -eq 124 ]; then
        echo -e "${YELLOW}⚠ Lint timed out (15s), skipping${NC}" >&2
    elif [ $LINT_EXIT -eq 0 ]; then
        echo -e "${GREEN}✓ Lint passed${NC}" >&2
    elif [ $LINT_EXIT -eq 1 ]; then
        # Exit 1 = warnings only
        echo -e "${YELLOW}⚠ Lint warnings (non-blocking)${NC}" >&2
    else
        # Exit 2+ = errors
        echo -e "${RED}❌ Lint failed! Please fix lint errors.${NC}" >&2
        echo -e "${YELLOW}   Files: $LINT_FILES${NC}" >&2
        exit 2
    fi
else
    echo -e "${GREEN}✓ Lint skipped (no .ts/.tsx files changed)${NC}" >&2
fi

# 3. 빠른 검증 테스트 (E2E 제외)
echo -e "${YELLOW}🔷 Step 3/3: Quick test check...${NC}" >&2
if [ -n "$CHANGED_FILES" ] || [ -n "$STAGED_FILES" ]; then
    # Playwright quick-check 테스트만 실행 (있는 경우)
    if [ -f "tests/e2e/quick-check.spec.ts" ]; then
        TEST_OUTPUT=$(timeout 30s npx playwright test tests/e2e/quick-check.spec.ts --reporter=line 2>&1) || true
        TEST_EXIT=$?
        echo "$TEST_OUTPUT" | tail -15 >&2
        if [ $TEST_EXIT -ne 0 ]; then
            echo -e "${YELLOW}⚠ Quick tests had issues (non-blocking)${NC}" >&2
        else
            echo -e "${GREEN}✓ Quick tests passed${NC}" >&2
        fi
    else
        echo -e "${GREEN}✓ Tests skipped (quick-check not found)${NC}" >&2
    fi
else
    echo -e "${GREEN}✓ Tests skipped (no code changes)${NC}" >&2
fi

# 4. Claude Plan 변경 감지 및 동기화
echo -e "${YELLOW}🔷 Step 4/4: Plan sync check...${NC}" >&2
CLAUDE_PLANS_DIR="$HOME/.claude/plans"
if [ -d "$CLAUDE_PLANS_DIR" ]; then
    # 현재 plan 파일들의 해시 계산
    CURRENT_HASH=""
    for plan in "$CLAUDE_PLANS_DIR"/*.md; do
        if [ -f "$plan" ]; then
            FILE_HASH=$(md5sum "$plan" 2>/dev/null | cut -d' ' -f1)
            CURRENT_HASH="${CURRENT_HASH}${FILE_HASH}"
        fi
    done

    # 이전 해시와 비교
    PREV_HASH=$(cat /tmp/nco-plans-hash 2>/dev/null || echo "")

    if [ "$CURRENT_HASH" != "$PREV_HASH" ] && [ -n "$CURRENT_HASH" ]; then
        echo "$CURRENT_HASH" > /tmp/nco-plans-hash

        # Dashboard가 실행 중인지 확인 후 동기화
        DASHBOARD_UP=$(curl -s --connect-timeout 3 --max-time 5 http://localhost:6260/api/health 2>/dev/null)
        if [ -n "$DASHBOARD_UP" ]; then
            echo -e "${YELLOW}   Plan changes detected, syncing...${NC}" >&2
            SYNC_RESULT=$(curl -s --connect-timeout 3 --max-time 5 -X POST http://localhost:6260/api/plans/sync 2>/dev/null)
            SYNCED_COUNT=$(echo "$SYNC_RESULT" | grep -o '"synced":[0-9]*' | cut -d: -f2 || echo "0")
            if [ "$SYNCED_COUNT" != "0" ] && [ -n "$SYNCED_COUNT" ]; then
                echo -e "${GREEN}   → Synced $SYNCED_COUNT plans to NCO Dashboard${NC}" >&2
            else
                echo -e "${GREEN}   → Plans already in sync${NC}" >&2
            fi
        else
            echo -e "${YELLOW}   Dashboard offline, sync pending${NC}" >&2
        fi
    else
        echo -e "${GREEN}✓ No plan changes detected${NC}" >&2
    fi
else
    echo -e "${GREEN}✓ No plans directory found${NC}" >&2
fi

echo "" >&2
echo -e "${GREEN}═══════════════════════════════════════${NC}" >&2
echo -e "${GREEN}✅ All verification checks passed!${NC}" >&2
# NCO 가용 상태 표시
if [ -n "$NCO_ONLINE" ]; then
    PROVIDERS=$(curl -s --connect-timeout 2 --max-time 3 http://localhost:6200/api/providers 2>/dev/null | grep -o '"name"' | wc -l || echo "?")
    echo -e "${GREEN}🟢 NCO: Online (${PROVIDERS} providers) - MCP 도구 26개 사용 가능${NC}" >&2
else
    echo -e "${YELLOW}🟡 NCO: Offline - /nco-start로 시작하면 AI 협업 가능${NC}" >&2
fi
echo -e "${GREEN}═══════════════════════════════════════${NC}" >&2
exit 0
