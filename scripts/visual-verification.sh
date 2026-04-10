#!/bin/bash
# ============================================================================
# visual-verification.sh - 시각검증 자동화 스크립트
# ============================================================================
#
# "시각검증" 키워드로 트리거되는 통합 UI 검증 도구
#
# 사용법:
#   ./scripts/visual-verification.sh [옵션] [URL]
#
# 옵션:
#   --api-only     API 테스트만 실행 (브라우저 없음)
#   --screenshot   스크린샷만 캡처
#   --full         전체 검증 (API + 스크린샷 + E2E)
#   --cleanup      기존 브라우저 프로세스 정리
#
# 예시:
#   ./scripts/visual-verification.sh http://localhost:6260/dashboard
#   ./scripts/visual-verification.sh --api-only
#   ./scripts/visual-verification.sh --screenshot /dashboard
#
# ============================================================================

set -e

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 기본 설정
BASE_URL="${VISUAL_VERIFY_BASE_URL:-http://localhost:6260}"
SCREENSHOT_DIR="${VISUAL_VERIFY_SCREENSHOT_DIR:-.playwright-mcp}"
TIMEOUT="${VISUAL_VERIFY_TIMEOUT:-5}"
MODE="full"
TARGET_URL=""

# 로그 함수
log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_step() { echo -e "${CYAN}[STEP]${NC} $1"; }

# Chrome 디버깅 설정
CHROME_DEBUG_PORT="${CHROME_DEBUG_PORT:-9222}"
CHROME_DEBUG_URL="http://localhost:$CHROME_DEBUG_PORT"

# 도움말
show_help() {
    cat << EOF
시각검증 (Visual Verification) - NCO Dashboard UI 검증 도구

사용법:
  $0 [옵션] [URL]

옵션:
  --api-only       API 테스트만 실행 (브라우저 없음, 가장 빠름)
  --screenshot     스크린샷만 캡처 (Playwright headless 사용)
  --full           전체 검증 (API + 스크린샷 + 상태 확인)
  --real-browser   실제 Chrome 브라우저 제어 (CDP 연결)
  --start-chrome   Chrome 디버깅 모드 시작
  --cleanup        기존 브라우저 프로세스 정리 후 종료
  --help, -h       이 도움말 표시

실제 브라우저 모드 (--real-browser):
  사용자가 보는 것과 동일한 실제 Chrome 브라우저를 제어합니다.
  Chrome을 먼저 디버깅 모드로 시작해야 합니다:
    $0 --start-chrome
  또는:
    chrome --remote-debugging-port=9222

환경 변수:
  VISUAL_VERIFY_BASE_URL      기본 URL (기본값: http://localhost:6260)
  VISUAL_VERIFY_SCREENSHOT_DIR 스크린샷 저장 디렉토리 (기본값: .playwright-mcp)
  VISUAL_VERIFY_TIMEOUT       타임아웃 초 (기본값: 5)
  CHROME_DEBUG_PORT           Chrome 디버깅 포트 (기본값: 9222)

예시:
  $0                                    # 전체 검증 (기본)
  $0 --api-only                         # API만 테스트
  $0 --screenshot /dashboard            # 대시보드 스크린샷
  $0 --real-browser /dashboard          # 실제 브라우저로 대시보드 검증
  $0 --start-chrome                     # Chrome 디버깅 모드 시작
  $0 http://localhost:6260/chat         # 특정 URL 전체 검증

EOF
    exit 0
}

# 브라우저 프로세스 정리
cleanup_browsers() {
    log_step "기존 브라우저 프로세스 정리 중..."

    # Playwright 브라우저 프로세스 종료
    pkill -f "chrome.*playwright" 2>/dev/null || true
    pkill -f "chromium.*playwright" 2>/dev/null || true
    pkill -f "firefox.*playwright" 2>/dev/null || true

    # MCP Playwright 프로세스 종료
    pkill -f "mcp-playwright" 2>/dev/null || true

    # 잠시 대기
    sleep 1

    log_success "브라우저 프로세스 정리 완료"
}

# 서버 상태 확인
check_server() {
    local url="$1"
    log_step "서버 상태 확인: $url"

    if curl -s --max-time "$TIMEOUT" "$url" > /dev/null 2>&1; then
        log_success "서버 응답 OK"
        return 0
    else
        log_error "서버 응답 없음: $url"
        return 1
    fi
}

# API 테스트 (브라우저 없음)
run_api_tests() {
    log_step "API 테스트 시작 (브라우저 없음)..."

    local results=()
    local failed=0

    # 1. 기본 상태 확인
    echo ""
    log_info "=== 1. 서버 상태 확인 ==="

    # Health check
    if curl -s --max-time "$TIMEOUT" "$BASE_URL/api/health" | grep -q "ok\|healthy"; then
        log_success "Health: OK"
        results+=("Health: ✅")
    else
        log_warn "Health: 응답 없음 (서버 미실행 가능)"
        results+=("Health: ⚠️")
    fi

    # 2. 실시간 세션 확인
    echo ""
    log_info "=== 2. 실시간 세션 확인 ==="

    local sessions_response=$(curl -s --max-time "$TIMEOUT" "$BASE_URL/api/realtime/sessions" 2>/dev/null)
    if [ -n "$sessions_response" ]; then
        local session_count=$(echo "$sessions_response" | jq -r '.sessions | length' 2>/dev/null || echo "0")
        local active_count=$(echo "$sessions_response" | jq -r '[.sessions[] | select(.status == "active")] | length' 2>/dev/null || echo "0")
        log_success "세션: 총 ${session_count}개, 활성 ${active_count}개"
        results+=("Sessions: ✅ (${session_count}개)")
    else
        log_warn "세션 API 응답 없음"
        results+=("Sessions: ⚠️")
    fi

    # 3. AI 상태 확인
    echo ""
    log_info "=== 3. AI 프로바이더 상태 확인 ==="

    local ai_response=$(curl -s --max-time "$TIMEOUT" "$BASE_URL/api/ai-live-status" 2>/dev/null)
    if [ -n "$ai_response" ]; then
        local idle_count=$(echo "$ai_response" | jq -r '.summary.idle // 0' 2>/dev/null || echo "0")
        local working_count=$(echo "$ai_response" | jq -r '.summary.working // 0' 2>/dev/null || echo "0")
        local offline_count=$(echo "$ai_response" | jq -r '.summary.offline // 0' 2>/dev/null || echo "0")
        log_success "AI 상태: 대기 ${idle_count}, 작업중 ${working_count}, 오프라인 ${offline_count}"
        results+=("AI Status: ✅ (${idle_count} idle, ${working_count} working)")

        # 작업 중인 AI 상세 정보
        if [ "$working_count" -gt 0 ]; then
            echo ""
            log_info "작업 중인 AI:"
            echo "$ai_response" | jq -r '.providers[] | select(.status == "working") | "  - \(.id): \(.activeTask.prompt // "작업 중..." | .[0:50])"' 2>/dev/null
        fi
    else
        log_warn "AI 상태 API 응답 없음"
        results+=("AI Status: ⚠️")
    fi

    # 4. NCO Gateway 상태 확인
    echo ""
    log_info "=== 4. NCO Gateway 상태 확인 ==="

    if curl -s --max-time "$TIMEOUT" "http://localhost:6200/health" | grep -q "healthy\|ok"; then
        log_success "NCO Gateway: 온라인"
        results+=("NCO Gateway: ✅")
    else
        log_warn "NCO Gateway: 오프라인"
        results+=("NCO Gateway: ⚠️")
    fi

    # 5. 요약
    echo ""
    echo "=================================================="
    log_info "시각검증 API 테스트 결과 요약"
    echo "=================================================="
    for result in "${results[@]}"; do
        echo "  $result"
    done
    echo "=================================================="

    return $failed
}

# 스크린샷 캡처 (여러 방법 시도)
capture_screenshot() {
    local url="${1:-$BASE_URL/dashboard}"
    local filename="${2:-visual-verify-$(date +%Y%m%d-%H%M%S).png}"
    local filepath="$SCREENSHOT_DIR/$filename"

    log_step "스크린샷 캡처: $url"

    # 디렉토리 생성
    mkdir -p "$SCREENSHOT_DIR"

    # 방법 1: curl로 페이지 상태 먼저 확인
    if ! check_server "$url"; then
        log_error "서버에 연결할 수 없어 스크린샷을 캡처할 수 없습니다"
        return 1
    fi

    # 방법 2: Playwright CLI (MCP 없이)
    if command -v npx &> /dev/null; then
        log_info "Playwright CLI로 스크린샷 시도..."

        # 임시 스크립트 생성
        local temp_script=$(mktemp /tmp/playwright-screenshot-XXXXXX.js)
        cat > "$temp_script" << 'PLAYWRIGHT_SCRIPT'
const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    try {
        await page.goto(process.argv[2], { waitUntil: 'networkidle', timeout: 30000 });
        await page.screenshot({ path: process.argv[3], type: 'jpeg', quality: 80 });
        console.log('Screenshot saved:', process.argv[3]);
    } catch (e) {
        console.error('Error:', e.message);
        process.exit(1);
    } finally {
        await browser.close();
    }
})();
PLAYWRIGHT_SCRIPT

        if npx playwright install chromium --with-deps 2>/dev/null && \
           node "$temp_script" "$url" "$filepath" 2>/dev/null; then
            rm -f "$temp_script"
            log_success "스크린샷 저장됨: $filepath"
            return 0
        fi
        rm -f "$temp_script"
    fi

    # 방법 3: wkhtmltoimage (설치된 경우)
    if command -v wkhtmltoimage &> /dev/null; then
        log_info "wkhtmltoimage로 스크린샷 시도..."
        if wkhtmltoimage --quality 80 "$url" "$filepath" 2>/dev/null; then
            log_success "스크린샷 저장됨: $filepath"
            return 0
        fi
    fi

    # 방법 4: cutycapt (설치된 경우)
    if command -v cutycapt &> /dev/null; then
        log_info "cutycapt로 스크린샷 시도..."
        if cutycapt --url="$url" --out="$filepath" 2>/dev/null; then
            log_success "스크린샷 저장됨: $filepath"
            return 0
        fi
    fi

    # 방법 5: API 응답을 텍스트로 저장
    log_warn "스크린샷 도구를 찾을 수 없습니다. API 응답을 텍스트로 저장합니다."
    local text_file="${filepath%.png}.txt"

    echo "=== 시각검증 텍스트 보고서 ===" > "$text_file"
    echo "URL: $url" >> "$text_file"
    echo "시간: $(date)" >> "$text_file"
    echo "" >> "$text_file"
    echo "=== 페이지 HTML (처음 500줄) ===" >> "$text_file"
    curl -s --max-time "$TIMEOUT" "$url" | head -500 >> "$text_file"

    log_success "텍스트 보고서 저장됨: $text_file"
    return 0
}

# 전체 검증
run_full_verification() {
    local url="${1:-$BASE_URL/dashboard}"

    echo ""
    echo "========================================================"
    log_info "시각검증 전체 검증 시작"
    log_info "대상: $url"
    log_info "시간: $(date)"
    echo "========================================================"

    # 1. 브라우저 정리
    cleanup_browsers

    # 2. API 테스트
    echo ""
    run_api_tests

    # 3. 스크린샷 (가능한 경우)
    echo ""
    capture_screenshot "$url"

    echo ""
    echo "========================================================"
    log_success "시각검증 완료"
    echo "========================================================"
}

# Chrome 디버깅 모드 확인
check_chrome_debug() {
    log_step "Chrome 디버깅 모드 확인 중..."

    if curl -s --max-time 3 "$CHROME_DEBUG_URL/json/version" > /dev/null 2>&1; then
        local version=$(curl -s "$CHROME_DEBUG_URL/json/version" | grep -o '"Browser":"[^"]*"' | cut -d'"' -f4)
        log_success "Chrome 디버깅 모드 활성화: $version"
        return 0
    else
        log_warn "Chrome 디버깅 모드가 활성화되지 않았습니다"
        log_info "Chrome 시작: ./scripts/start-chrome-debug.sh"
        return 1
    fi
}

# Chrome 디버깅 모드 시작
start_chrome_debug() {
    log_step "Chrome 디버깅 모드 시작..."

    if [ -f "./scripts/start-chrome-debug.sh" ]; then
        ./scripts/start-chrome-debug.sh
    else
        log_error "start-chrome-debug.sh 스크립트를 찾을 수 없습니다"
        log_info "수동으로 Chrome을 시작하세요:"
        echo ""
        echo "  chrome --remote-debugging-port=$CHROME_DEBUG_PORT --user-data-dir=/tmp/chrome-debug"
        echo ""
        exit 1
    fi
}

# 실제 브라우저 모드 검증
run_real_browser_verification() {
    local url="${1:-$BASE_URL/dashboard}"

    echo ""
    echo "========================================================"
    log_info "실제 브라우저 시각검증 시작"
    log_info "대상: $url"
    log_info "Chrome 디버깅 포트: $CHROME_DEBUG_PORT"
    log_info "시간: $(date)"
    echo "========================================================"

    # 1. Chrome 디버깅 모드 확인
    echo ""
    if ! check_chrome_debug; then
        log_error "Chrome 디버깅 모드가 필요합니다"
        echo ""
        echo "다음 명령으로 Chrome을 시작하세요:"
        echo "  ./scripts/start-chrome-debug.sh"
        echo ""
        echo "또는:"
        echo "  chrome --remote-debugging-port=$CHROME_DEBUG_PORT"
        echo ""
        exit 1
    fi

    # 2. 열린 탭 정보
    echo ""
    log_info "=== 열린 탭 목록 ==="
    local tabs=$(curl -s "$CHROME_DEBUG_URL/json/list" 2>/dev/null)
    echo "$tabs" | grep -o '"title":"[^"]*"' | cut -d'"' -f4 | head -5 | while read title; do
        echo "  - $title"
    done

    # 3. Node.js 스크립트로 실제 브라우저 제어
    echo ""
    log_step "실제 브라우저에서 스크린샷 캡처 중..."

    local temp_script=$(mktemp /tmp/real-browser-verify-XXXXXX.mjs)
    cat > "$temp_script" << 'REAL_BROWSER_SCRIPT'
import { chromium } from 'playwright';
import { writeFileSync } from 'fs';

const debugUrl = process.argv[2] || 'http://localhost:9222';
const targetUrl = process.argv[3] || 'http://localhost:6260/dashboard';
const outputPath = process.argv[4] || '/tmp/real-browser-screenshot.png';

async function main() {
    console.log(`[RealBrowser] Connecting to Chrome at ${debugUrl}...`);

    const browser = await chromium.connectOverCDP(debugUrl, { timeout: 10000 });
    console.log('[RealBrowser] Connected to Chrome');

    const contexts = browser.contexts();
    if (contexts.length === 0) {
        console.error('[RealBrowser] No browser contexts found');
        process.exit(1);
    }

    // 기존 페이지 사용 또는 새 페이지 생성
    let page = contexts[0].pages()[0];
    if (!page) {
        page = await contexts[0].newPage();
    }

    console.log(`[RealBrowser] Navigating to ${targetUrl}...`);
    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 });

    // 애니메이션 안정화 대기
    await page.waitForTimeout(2000);

    // 페이지 정보
    const title = await page.title();
    const url = page.url();
    console.log(`[RealBrowser] Page: ${title}`);
    console.log(`[RealBrowser] URL: ${url}`);

    // 스크린샷
    const screenshot = await page.screenshot({ fullPage: false });
    writeFileSync(outputPath, screenshot);
    console.log(`[RealBrowser] Screenshot saved: ${outputPath}`);

    // 연결 해제 (브라우저는 계속 실행됨)
    await browser.close();
    console.log('[RealBrowser] Disconnected');
}

main().catch(err => {
    console.error('[RealBrowser] Error:', err.message);
    process.exit(1);
});
REAL_BROWSER_SCRIPT

    local screenshot_path="$SCREENSHOT_DIR/real-browser-$(date +%Y%m%d-%H%M%S).png"
    mkdir -p "$SCREENSHOT_DIR"

    if node "$temp_script" "$CHROME_DEBUG_URL" "$url" "$screenshot_path" 2>&1; then
        rm -f "$temp_script"
        log_success "실제 브라우저 스크린샷 저장됨: $screenshot_path"
    else
        rm -f "$temp_script"
        log_error "실제 브라우저 스크린샷 실패"
        return 1
    fi

    # 4. API 테스트도 실행
    echo ""
    run_api_tests

    echo ""
    echo "========================================================"
    log_success "실제 브라우저 시각검증 완료"
    echo "========================================================"
}

# 인수 파싱
while [[ $# -gt 0 ]]; do
    case $1 in
        --api-only)
            MODE="api"
            shift
            ;;
        --screenshot)
            MODE="screenshot"
            shift
            ;;
        --full)
            MODE="full"
            shift
            ;;
        --cleanup)
            cleanup_browsers
            exit 0
            ;;
        --real-browser)
            MODE="real-browser"
            shift
            ;;
        --start-chrome)
            start_chrome_debug
            exit $?
            ;;
        --check-chrome)
            check_chrome_debug
            exit $?
            ;;
        --help|-h)
            show_help
            ;;
        *)
            if [[ $1 == http* ]]; then
                TARGET_URL="$1"
            elif [[ $1 == /* ]]; then
                TARGET_URL="$BASE_URL$1"
            else
                log_error "알 수 없는 옵션: $1"
                show_help
            fi
            shift
            ;;
    esac
done

# 기본 URL 설정
if [ -z "$TARGET_URL" ]; then
    TARGET_URL="$BASE_URL/dashboard"
fi

# 모드별 실행
case $MODE in
    api)
        run_api_tests
        ;;
    screenshot)
        capture_screenshot "$TARGET_URL"
        ;;
    full)
        run_full_verification "$TARGET_URL"
        ;;
    real-browser)
        run_real_browser_verification "$TARGET_URL"
        ;;
esac
