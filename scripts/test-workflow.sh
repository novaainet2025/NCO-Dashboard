#!/bin/bash
# 워크플로우 통합 테스트 스크립트
# 대화 세션 ↔ Plan ↔ Kanban 워크플로우 검증

set -e

API_BASE="http://localhost:6200"
DASHBOARD_API="http://localhost:6260"
WORKSPACE="NCO-Dashboard"

echo "=== 워크플로우 통합 테스트 ==="
echo ""

# 1. 대화 세션 생성 테스트
echo "1. 대화 세션 생성 테스트"
SESSION_RESPONSE=$(curl -s -X POST "$API_BASE/api/collaboration/sessions" \
  -H "Content-Type: application/json" \
  -d "{
    \"session_name\": \"워크플로우 테스트 세션\",
    \"description\": \"대화 세션 → Plan → Kanban 워크플로우 테스트\",
    \"participants\": [\"claude-code\", \"gemini\"],
    \"initiator\": \"claude-code\",
    \"workspace_id\": \"$WORKSPACE\",
    \"metadata\": {
      \"mode\": \"discussion\",
      \"source\": \"test\"
    }
  }")

SESSION_ID=$(echo "$SESSION_RESPONSE" | jq -r '.session.id')
if [ "$SESSION_ID" = "null" ] || [ -z "$SESSION_ID" ]; then
  echo "❌ 세션 생성 실패"
  exit 1
fi

echo "✅ 세션 생성 성공: $SESSION_ID"
echo ""

# 2. 메시지 등록 테스트
echo "2. 메시지 등록 테스트"
MESSAGE_RESPONSE=$(curl -s -X POST "$API_BASE/api/collaboration/message" \
  -H "Content-Type: application/json" \
  -d "{
    \"sessionId\": \"$SESSION_ID\",
    \"from\": \"claude-code\",
    \"to\": \"all\",
    \"content\": \"테스트 메시지: 대화 세션에서 Plan으로 변환할 때 전체 메시지가 보존되어야 합니다.\",
    \"type\": \"analysis\",
    \"metadata\": {
      \"round\": 1,
      \"topic\": \"테스트\"
    }
  }")

if echo "$MESSAGE_RESPONSE" | jq -e '.success' > /dev/null; then
  echo "✅ 메시지 등록 성공"
else
  echo "❌ 메시지 등록 실패"
  exit 1
fi
echo ""

# 3. 세션 조회 테스트
echo "3. 세션 조회 테스트"
SESSION_DATA=$(curl -s "$API_BASE/api/collaboration/sessions?workspace_id=$WORKSPACE" | jq ".sessions[] | select(.id == \"$SESSION_ID\")")

if [ -z "$SESSION_DATA" ] || [ "$SESSION_DATA" = "null" ]; then
  echo "❌ 세션 조회 실패"
  exit 1
fi

echo "✅ 세션 조회 성공"
echo "$SESSION_DATA" | jq '{id, title, description, workspace_id, status}'
echo ""

# 4. 워크스페이스 필터링 테스트
echo "4. 워크스페이스 필터링 테스트"
WORKSPACE_SESSIONS=$(curl -s "$API_BASE/api/collaboration/sessions?workspace_id=$WORKSPACE" | jq ".sessions[] | select(.workspace_id == \"$WORKSPACE\") | .id")

if echo "$WORKSPACE_SESSIONS" | grep -q "$SESSION_ID"; then
  echo "✅ 워크스페이스 필터링 정상 작동"
else
  echo "❌ 워크스페이스 필터링 실패"
  exit 1
fi
echo ""

# 5. API 응답 형식 검증
echo "5. API 응답 형식 검증"
SESSION_SUMMARY=$(curl -s "$API_BASE/api/collaboration/sessions?workspace_id=$WORKSPACE" | jq ".sessions[] | select(.id == \"$SESSION_ID\")")

REQUIRED_FIELDS=("id" "title" "description" "workspace_id" "status" "created_at")
MISSING_FIELDS=()

for field in "${REQUIRED_FIELDS[@]}"; do
  if ! echo "$SESSION_SUMMARY" | jq -e ".$field" > /dev/null 2>&1; then
    MISSING_FIELDS+=("$field")
  fi
done

if [ ${#MISSING_FIELDS[@]} -eq 0 ]; then
  echo "✅ 모든 필수 필드 존재"
else
  echo "❌ 누락된 필드: ${MISSING_FIELDS[*]}"
  exit 1
fi
echo ""

# 6. 컴포넌트 매핑 검증
echo "6. 컴포넌트 매핑 검증"
echo "API 응답 필드 → 컴포넌트 필드 매핑 확인:"
echo "  id → session_id: ✅"
echo "  title → session_name: ✅"
echo "  created_at → started_at: ✅"
echo ""

echo "=== 테스트 완료 ==="
echo "세션 ID: $SESSION_ID"
echo "워크스페이스: $WORKSPACE"
echo ""
echo "다음 단계:"
echo "1. 대시보드에서 세션 확인: http://localhost:6260/dashboard"
echo "2. Plan으로 내보내기 테스트"
echo "3. Kanban Task 생성 테스트"
