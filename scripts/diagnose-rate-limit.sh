#!/bin/bash
#
# Rate Limit 표시 문제 진단 스크립트
# AI 협업으로 문제를 파악합니다
#

set -euo pipefail

echo "=== Rate Limit 표시 문제 진단 ==="
echo ""

# 1. 백엔드 API 확인
echo "[1/4] 백엔드 API 확인..."
echo ""

echo "  - /api/rate-limits/state 확인:"
curl -s http://localhost:6260/api/rate-limits/state | jq '.' || echo "  ❌ API 호출 실패"
echo ""

echo "  - /api/chat/ais 확인:"
curl -s http://localhost:6260/api/chat/ais | jq '.ais[] | {id, isRateLimited, rateLimitInfo}' || echo "  ❌ API 호출 실패"
echo ""

echo "  - /api/daemons 확인:"
curl -s http://localhost:6260/api/daemons | jq '.[] | {name, ai_status, rate_limit_info}' || echo "  ❌ API 호출 실패"
echo ""

# 2. SQLite 데이터베이스 확인
echo "[2/4] SQLite 데이터베이스 확인..."
if [ -f "db/nco.db" ]; then
  echo "  - RateLimitHistory 테이블 확인:"
  sqlite3 db/nco.db "SELECT provider, timestamp, cooldownMs, errorMessage FROM RateLimitHistory ORDER BY timestamp DESC LIMIT 5;" 2>/dev/null || echo "  ⚠️ 테이블이 없거나 데이터가 없습니다"
  echo ""
else
  echo "  ⚠️ 데이터베이스 파일이 없습니다"
  echo ""
fi

# 3. Rate Limit Store 상태 파일 확인
echo "[3/4] Rate Limit Store 상태 파일 확인..."
if [ -f ".nco-workspace/rate-limits/state.json" ]; then
  echo "  - state.json 내용:"
  cat .nco-workspace/rate-limits/state.json | jq '.' || echo "  ⚠️ JSON 파싱 실패"
  echo ""
else
  echo "  ⚠️ state.json 파일이 없습니다"
  echo ""
fi

# 4. Rate Limit Manager 플러그인 확인
echo "[4/4] Rate Limit Manager 플러그인 확인..."
if [ -f ".nco-workspace/plugins/rate-limits/lib/rate-limit-manager.ts" ]; then
  echo "  ✓ Rate Limit Manager 플러그인 존재"
else
  echo "  ⚠️ Rate Limit Manager 플러그인을 찾을 수 없습니다"
fi
echo ""

echo "=== 진단 완료 ==="
