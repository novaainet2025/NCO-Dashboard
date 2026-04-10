#!/bin/bash
#
# Gemini (Vertex AI) Quota Check Script
#
# Google Cloud의 Vertex AI 할당량을 조회하는 스크립트
# gcloud auth login 후 사용 가능
#
# Usage:
#   ./check-gemini-quota.sh [region]
#
# Examples:
#   ./check-gemini-quota.sh                  # 기본 리전(us-central1) 사용
#   ./check-gemini-quota.sh asia-northeast3  # 특정 리전 지정
#

set -e

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 기본 리전 설정
REGION="${1:-us-central1}"

echo -e "${CYAN}============================================${NC}"
echo -e "${CYAN}     Gemini (Vertex AI) Quota Check${NC}"
echo -e "${CYAN}     $(date '+%Y-%m-%d %H:%M:%S')${NC}"
echo -e "${CYAN}============================================${NC}"
echo ""

# gcloud 설치 확인
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}[ERROR] gcloud CLI가 설치되어 있지 않습니다.${NC}"
    echo ""
    echo "설치 방법:"
    echo "  1. https://cloud.google.com/sdk/docs/install 에서 다운로드"
    echo "  2. 또는 apt-get install google-cloud-sdk (Ubuntu/Debian)"
    echo ""
    echo "설치 후:"
    echo "  gcloud auth login"
    echo "  gcloud config set project YOUR_PROJECT_ID"
    exit 1
fi

# 인증 상태 확인
ACTIVE_ACCOUNT=$(gcloud auth list --filter=status:ACTIVE --format="value(account)" 2>/dev/null | head -1)
if [ -z "$ACTIVE_ACCOUNT" ]; then
    echo -e "${RED}[ERROR] 활성화된 gcloud 계정이 없습니다.${NC}"
    echo ""
    echo "다음 명령어로 로그인하세요:"
    echo "  gcloud auth login"
    exit 1
fi

# 프로젝트 ID 확인
PROJECT_ID=$(gcloud config get-value project 2>/dev/null)
if [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" = "(unset)" ]; then
    echo -e "${RED}[ERROR] 프로젝트가 설정되어 있지 않습니다.${NC}"
    echo ""
    echo "다음 명령어로 프로젝트를 설정하세요:"
    echo "  gcloud config set project YOUR_PROJECT_ID"
    exit 1
fi

echo -e "${GREEN}[OK]${NC} 인증 계정: ${ACTIVE_ACCOUNT}"
echo -e "${GREEN}[OK]${NC} 프로젝트: ${PROJECT_ID}"
echo -e "${GREEN}[OK]${NC} 리전: ${REGION}"
echo ""

# ============================================================================
# 1. Vertex AI 서비스 활성화 상태 확인
# ============================================================================
echo -e "${BLUE}[1/4] Vertex AI 서비스 상태 확인...${NC}"
AI_SERVICE=$(gcloud services list --enabled --filter="name:aiplatform.googleapis.com" --format="value(name)" 2>/dev/null)
if [ -z "$AI_SERVICE" ]; then
    echo -e "${YELLOW}[WARN] Vertex AI가 활성화되어 있지 않습니다.${NC}"
    echo "활성화 명령어: gcloud services enable aiplatform.googleapis.com"
else
    echo -e "${GREEN}[OK]${NC} Vertex AI 활성화됨"
fi
echo ""

# ============================================================================
# 2. 할당량 조회 - RPM (Requests Per Minute)
# ============================================================================
echo -e "${BLUE}[2/4] 분당 요청 수(RPM) 할당량 조회...${NC}"

# Gemini/GenerateContent 관련 할당량 조회
QUOTA_RESULT=$(gcloud services quota list \
    --service=aiplatform.googleapis.com \
    --consumer="projects/${PROJECT_ID}" \
    --format="json" 2>/dev/null || echo "[]")

if [ "$QUOTA_RESULT" = "[]" ]; then
    echo -e "${YELLOW}[WARN] 할당량 정보를 가져올 수 없습니다.${NC}"
    echo "      프로젝트에 Vertex AI 권한이 있는지 확인하세요."
else
    # JSON 파싱하여 관련 할당량만 출력
    echo "$QUOTA_RESULT" | jq -r '
        .[] |
        select(.metric | contains("generate_content") or contains("prediction") or contains("gemini")) |
        "  \(.metric): \(.value // "N/A") / \(.limit // "N/A")"
    ' 2>/dev/null || echo "  (파싱 실패 - jq 설치 필요)"
fi
echo ""

# ============================================================================
# 3. 특정 리전의 Gemini 모델 할당량
# ============================================================================
echo -e "${BLUE}[3/4] 리전별 Gemini 모델 할당량 (${REGION})...${NC}"

# 리전별 할당량 조회
REGION_QUOTA=$(gcloud services quota list \
    --service=aiplatform.googleapis.com \
    --consumer="projects/${PROJECT_ID}" \
    --filter="dimensions.region:${REGION}" \
    --format="json" 2>/dev/null || echo "[]")

if [ "$REGION_QUOTA" = "[]" ]; then
    echo -e "  ${YELLOW}리전별 할당량 정보 없음${NC}"
else
    echo "$REGION_QUOTA" | jq -r '
        .[] |
        "  \(.metric): \(.value // 0) / \(.limit // "unlimited")"
    ' 2>/dev/null | head -10
fi
echo ""

# ============================================================================
# 4. 현재 사용량 조회 (Cloud Monitoring API 필요)
# ============================================================================
echo -e "${BLUE}[4/4] 최근 사용량 메트릭...${NC}"

# Cloud Monitoring에서 최근 사용량 조회 시도
USAGE_RESULT=$(gcloud monitoring read \
    "serviceruntime.googleapis.com/quota/rate/net_usage" \
    --resource-labels="quota_metric=aiplatform.googleapis.com/generate_content_requests" \
    --start-time=$(date -u -d '1 hour ago' '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || date -u -v-1H '+%Y-%m-%dT%H:%M:%SZ') \
    --format="json" 2>/dev/null || echo "")

if [ -z "$USAGE_RESULT" ]; then
    echo -e "  ${YELLOW}사용량 메트릭을 가져올 수 없습니다.${NC}"
    echo "  Cloud Monitoring API 활성화 필요: gcloud services enable monitoring.googleapis.com"
else
    echo "$USAGE_RESULT" | jq -r '.[] | "  \(.metric.labels.method // "unknown"): \(.points[0].value.int64Value // 0) requests"' 2>/dev/null
fi
echo ""

# ============================================================================
# 요약
# ============================================================================
echo -e "${CYAN}============================================${NC}"
echo -e "${CYAN}     할당량 상향 요청 방법${NC}"
echo -e "${CYAN}============================================${NC}"
echo ""
echo "1. Google Cloud Console에서:"
echo "   https://console.cloud.google.com/iam-admin/quotas?project=${PROJECT_ID}"
echo ""
echo "2. 필터링:"
echo "   - Service: Vertex AI API"
echo "   - Metric: generate_content_requests_per_minute"
echo ""
echo "3. 'EDIT QUOTAS' 버튼 클릭 후 상향 요청"
echo ""
echo -e "${CYAN}============================================${NC}"

# JSON 출력 모드 (--json 플래그)
if [ "$2" = "--json" ]; then
    echo ""
    echo '{"project":"'$PROJECT_ID'","region":"'$REGION'","account":"'$ACTIVE_ACCOUNT'","quotas":'$QUOTA_RESULT'}'
fi
