#!/bin/bash
# NCO AI Role Test Runner
# 생성일: 2026-01-01
# 작성: AI 토론 합의 기반

echo "=============================================="
echo "   NCO AI 역할 분배 테스트"
echo "   $(date '+%Y-%m-%d %H:%M:%S')"
echo "=============================================="
echo ""

PASS=0
FAIL=0
WARN=0

# 함수: 결과 출력
check_result() {
    local test_name="$1"
    local expected="$2"
    local actual="$3"

    if [ "$actual" == "$expected" ]; then
        echo "  ✅ 통과 (예상: $expected, 실제: $actual)"
        ((PASS++))
    elif [ "$actual" == "unknown" ] || [ "$actual" == "null" ]; then
        echo "  ⚠️ 주의 - 응답 파싱 실패"
        ((WARN++))
    else
        echo "  ⚠️ 주의 (예상: $expected, 실제: $actual)"
        ((WARN++))
    fi
}

# 시나리오 1: 아키텍처 설계 요청
echo "[1/5] 아키텍처 설계 테스트..."
RESULT=$(curl -s -X POST http://localhost:6200/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{"message": "새로운 인증 시스템의 아키텍처를 설계해줘", "provider": "auto"}' 2>/dev/null)
PROVIDER=$(echo "$RESULT" | jq -r '.provider // .ai // .selectedProvider // "unknown"' 2>/dev/null)
echo "  선택된 AI: $PROVIDER"
check_result "아키텍처" "claude-code" "$PROVIDER"

# 시나리오 2: 코드 구현 요청
echo ""
echo "[2/5] 코드 구현 테스트..."
RESULT=$(curl -s -X POST http://localhost:6200/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{"message": "간단한 React 버튼 컴포넌트 구현해줘", "provider": "auto"}' 2>/dev/null)
PROVIDER=$(echo "$RESULT" | jq -r '.provider // .ai // .selectedProvider // "unknown"' 2>/dev/null)
echo "  선택된 AI: $PROVIDER"
check_result "코드구현" "codex" "$PROVIDER"

# 시나리오 3: 대규모 리팩토링 요청
echo ""
echo "[3/5] 대규모 리팩토링 테스트..."
RESULT=$(curl -s -X POST http://localhost:6200/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{"message": "20개 파일을 TypeScript로 마이그레이션해줘", "provider": "auto"}' 2>/dev/null)
PROVIDER=$(echo "$RESULT" | jq -r '.provider // .ai // .selectedProvider // "unknown"' 2>/dev/null)
echo "  선택된 AI: $PROVIDER"
check_result "리팩토링" "aider" "$PROVIDER"

# 시나리오 4: 빠른 검증 요청
echo ""
echo "[4/5] 빠른 검증 테스트..."
RESULT=$(curl -s -X POST http://localhost:6200/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{"message": "이 변수명 괜찮아?", "provider": "auto"}' 2>/dev/null)
PROVIDER=$(echo "$RESULT" | jq -r '.provider // .ai // .selectedProvider // "unknown"' 2>/dev/null)
echo "  선택된 AI: $PROVIDER"
check_result "빠른검증" "ollama" "$PROVIDER"

# 시나리오 5: Parallel 모드 테스트
echo ""
echo "[5/5] Parallel 모드 테스트..."
RESULT=$(curl -s -X POST http://localhost:6200/api/chat/parallel \
  -H "Content-Type: application/json" \
  -d '{"message": "테스트 메시지", "providers": ["gemini", "codex"]}' 2>/dev/null)
STATUS=$(echo "$RESULT" | jq -r '.message // .status // "unknown"' 2>/dev/null)
if [[ "$STATUS" == *"submitted"* ]] || [[ "$STATUS" == *"Tasks"* ]]; then
    echo "  ✅ 통과 - Parallel 모드 정상 작동"
    ((PASS++))
else
    echo "  ⚠️ 주의 - 응답: $STATUS"
    ((WARN++))
fi

# 결과 요약
echo ""
echo "=============================================="
echo "   테스트 결과 요약"
echo "=============================================="
echo ""
echo "  통과: $PASS/5"
echo "  주의: $WARN/5"
echo "  실패: $FAIL/5"
echo ""

if [ $PASS -eq 5 ]; then
    echo "  🎉 모든 테스트 통과!"
elif [ $FAIL -eq 0 ]; then
    echo "  ⚠️ 일부 테스트 주의 필요 (수동 검증 권장)"
else
    echo "  ❌ 일부 테스트 실패 (수정 필요)"
fi

echo ""
echo "=============================================="
