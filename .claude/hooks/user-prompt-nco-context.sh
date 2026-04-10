#!/bin/bash
# UserPromptSubmit Hook: NCO 상태를 컨텍스트로 주입
# 사용자가 프롬프트를 제출할 때마다 실행되어 NCO 상태 정보를 Claude에게 전달
# exit 0 + JSON stdout → additionalContext가 Claude 컨텍스트에 주입됨

# stdin에서 hook input 읽기
INPUT=$(cat)

# NCO 상태 확인 (빠르게, 2초 이내)
NCO_HEALTH=$(curl -s --connect-timeout 1 --max-time 2 http://localhost:6200/health 2>/dev/null)

if [ -n "$NCO_HEALTH" ]; then
    # NCO 온라인: 사용 가능한 프로바이더 수 확인
    PROVIDER_COUNT=$(curl -s --connect-timeout 1 --max-time 2 http://localhost:6200/api/providers 2>/dev/null | grep -o '"name"' | wc -l 2>/dev/null || echo "?")

    # 현재 변경된 파일 수 확인
    cd /mnt/d/NCO-Dashboard 2>/dev/null
    CHANGED_COUNT=$(git diff --name-only 2>/dev/null | grep -cE '\.(ts|tsx|js|jsx)$' 2>/dev/null || true)
    CHANGED_COUNT=$(echo "$CHANGED_COUNT" | tr -d '[:space:]')
    CHANGED_COUNT=${CHANGED_COUNT:-0}
    STAGED_COUNT=$(git diff --cached --name-only 2>/dev/null | grep -cE '\.(ts|tsx|js|jsx)$' 2>/dev/null || true)
    STAGED_COUNT=$(echo "$STAGED_COUNT" | tr -d '[:space:]')
    STAGED_COUNT=${STAGED_COUNT:-0}
    TOTAL_CHANGED=$((CHANGED_COUNT + STAGED_COUNT))

    # NCO 사용 필수 여부 판단
    if [ "$TOTAL_CHANGED" -ge 3 ]; then
        NCO_REQUIREMENT="MANDATORY - ${TOTAL_CHANGED} files already changed. Use /nco-discussion or /nco-parallel before more edits. Stop hook WILL BLOCK if NCO not used."
    else
        NCO_REQUIREMENT="RECOMMENDED - ${TOTAL_CHANGED} files changed so far. NCO becomes mandatory at 3+ files."
    fi

    # JSON 출력 (additionalContext로 Claude에 주입)
    cat <<ENDJSON
{
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "[NCO STATUS] Online (${PROVIDER_COUNT} providers). Changed files: ${TOTAL_CHANGED}. NCO collaboration: ${NCO_REQUIREMENT} Commands: /nco-discussion, /nco-parallel, /nco-task <ai> 'prompt'"
  }
}
ENDJSON
else
    # NCO 오프라인
    cat <<ENDJSON
{
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "[NCO STATUS] Offline. Run /nco-start to enable AI collaboration. Without NCO, work alone but Stop hook may block at 3+ file changes if NCO comes online."
  }
}
ENDJSON
fi

exit 0
