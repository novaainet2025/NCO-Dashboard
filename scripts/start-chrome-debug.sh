#!/bin/bash
# ============================================================================
# start-chrome-debug.sh - Chrome 디버깅 모드 시작
# ============================================================================
#
# Chrome을 원격 디버깅 모드로 시작하여 Playwright/CDP 연결 가능하게 함
#
# 사용법:
#   ./scripts/start-chrome-debug.sh [옵션]
#
# 옵션:
#   --port PORT      디버깅 포트 (기본: 9222)
#   --profile PATH   사용자 프로필 경로
#   --url URL        시작 URL
#   --check          연결 확인만
#   --kill           기존 디버그 Chrome 종료
#
# ============================================================================

set -e

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# 기본 설정
DEBUG_PORT="${CHROME_DEBUG_PORT:-9222}"
PROFILE_DIR="${CHROME_DEBUG_PROFILE:-/tmp/chrome-debug-profile}"
START_URL=""
CHECK_ONLY=false
KILL_EXISTING=false

# 로그 함수
log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 도움말
show_help() {
    cat << EOF
Chrome 디버깅 모드 시작 스크립트

사용법:
  $0 [옵션]

옵션:
  --port PORT      디버깅 포트 (기본: 9222)
  --profile PATH   사용자 프로필 경로 (기본: /tmp/chrome-debug-profile)
  --url URL        시작 URL (기본: about:blank)
  --check          연결 상태 확인만
  --kill           기존 디버그 Chrome 종료
  --help, -h       이 도움말 표시

예시:
  $0                                    # 기본 설정으로 시작
  $0 --port 9223                        # 다른 포트 사용
  $0 --url http://localhost:6260        # 특정 URL로 시작
  $0 --check                            # 연결 상태만 확인
  $0 --kill                             # 기존 프로세스 종료

연결 확인:
  curl http://localhost:9222/json/version

Playwright 연결:
  const browser = await chromium.connectOverCDP('http://localhost:9222');

EOF
    exit 0
}

# Chrome 실행 파일 찾기
find_chrome() {
    local chrome_paths=(
        # WSL에서 Windows Chrome
        "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"
        "/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
        # Linux
        "/usr/bin/google-chrome"
        "/usr/bin/google-chrome-stable"
        "/usr/bin/chromium"
        "/usr/bin/chromium-browser"
        # Snap
        "/snap/bin/chromium"
        # macOS
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    )

    for path in "${chrome_paths[@]}"; do
        if [ -f "$path" ]; then
            echo "$path"
            return 0
        fi
    done

    # which로 찾기
    if command -v google-chrome &> /dev/null; then
        which google-chrome
        return 0
    fi

    if command -v chromium &> /dev/null; then
        which chromium
        return 0
    fi

    return 1
}

# 디버깅 포트 확인
check_debug_port() {
    local port="$1"
    log_info "디버깅 포트 확인 중: http://localhost:$port"

    if curl -s --max-time 3 "http://localhost:$port/json/version" > /dev/null 2>&1; then
        local version=$(curl -s "http://localhost:$port/json/version" | grep -o '"Browser":"[^"]*"' | cut -d'"' -f4)
        log_success "Chrome 디버깅 모드 활성화됨: $version"

        # 열린 탭 수
        local tab_count=$(curl -s "http://localhost:$port/json/list" | grep -c '"id"' || echo "0")
        log_info "열린 탭: ${tab_count}개"

        echo ""
        echo "═══════════════════════════════════════════════════════════"
        echo "Playwright 연결 코드:"
        echo "═══════════════════════════════════════════════════════════"
        echo ""
        echo "  import { chromium } from 'playwright';"
        echo "  const browser = await chromium.connectOverCDP('http://localhost:$port');"
        echo "  const page = browser.contexts()[0].pages()[0];"
        echo ""
        echo "═══════════════════════════════════════════════════════════"

        return 0
    else
        log_warn "Chrome 디버깅 모드가 활성화되지 않았습니다"
        return 1
    fi
}

# 기존 디버그 Chrome 종료
kill_debug_chrome() {
    log_info "기존 디버그 Chrome 프로세스 종료 중..."

    # 디버깅 포트를 사용하는 프로세스 찾기
    if command -v lsof &> /dev/null; then
        local pids=$(lsof -ti:$DEBUG_PORT 2>/dev/null || true)
        if [ -n "$pids" ]; then
            echo "$pids" | xargs kill -9 2>/dev/null || true
            log_success "프로세스 종료됨"
        else
            log_info "종료할 프로세스 없음"
        fi
    else
        # WSL에서 Windows Chrome 종료
        pkill -f "chrome.*remote-debugging-port=$DEBUG_PORT" 2>/dev/null || true
        log_info "종료 시도 완료"
    fi

    sleep 1
}

# Chrome 시작
start_chrome() {
    local chrome_path=$(find_chrome)

    if [ -z "$chrome_path" ]; then
        log_error "Chrome을 찾을 수 없습니다"
        log_info "설치 경로를 확인하거나 CHROME_PATH 환경변수를 설정하세요"
        exit 1
    fi

    log_info "Chrome 경로: $chrome_path"
    log_info "디버깅 포트: $DEBUG_PORT"
    log_info "프로필 경로: $PROFILE_DIR"

    # 프로필 디렉토리 생성
    mkdir -p "$PROFILE_DIR"

    # Chrome 실행 인자
    local chrome_args=(
        "--remote-debugging-port=$DEBUG_PORT"
        "--user-data-dir=$PROFILE_DIR"
        "--no-first-run"
        "--no-default-browser-check"
        "--disable-default-apps"
        "--disable-popup-blocking"
        "--disable-translate"
        "--disable-background-timer-throttling"
        "--disable-backgrounding-occluded-windows"
        "--disable-renderer-backgrounding"
        "--disable-device-discovery-notifications"
    )

    # 시작 URL
    if [ -n "$START_URL" ]; then
        chrome_args+=("$START_URL")
    fi

    log_info "Chrome 시작 중..."

    # 백그라운드로 실행
    if [[ "$chrome_path" == /mnt/* ]]; then
        # WSL에서 Windows Chrome 실행
        "$chrome_path" "${chrome_args[@]}" &
    else
        # Linux/macOS에서 실행
        nohup "$chrome_path" "${chrome_args[@]}" > /dev/null 2>&1 &
    fi

    # 시작 대기
    log_info "Chrome 시작 대기 중..."
    for i in {1..10}; do
        sleep 1
        if check_debug_port "$DEBUG_PORT" > /dev/null 2>&1; then
            echo ""
            log_success "Chrome 디버깅 모드 시작 완료!"
            check_debug_port "$DEBUG_PORT"
            return 0
        fi
        echo -n "."
    done

    echo ""
    log_error "Chrome 시작 타임아웃"
    log_info "수동으로 Chrome을 시작해보세요:"
    echo ""
    echo "  $chrome_path --remote-debugging-port=$DEBUG_PORT --user-data-dir=$PROFILE_DIR"
    echo ""
    return 1
}

# 인수 파싱
while [[ $# -gt 0 ]]; do
    case $1 in
        --port)
            DEBUG_PORT="$2"
            shift 2
            ;;
        --profile)
            PROFILE_DIR="$2"
            shift 2
            ;;
        --url)
            START_URL="$2"
            shift 2
            ;;
        --check)
            CHECK_ONLY=true
            shift
            ;;
        --kill)
            KILL_EXISTING=true
            shift
            ;;
        --help|-h)
            show_help
            ;;
        *)
            log_error "알 수 없는 옵션: $1"
            show_help
            ;;
    esac
done

# 메인 로직
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  Chrome 디버깅 모드 관리"
echo "═══════════════════════════════════════════════════════════"
echo ""

if [ "$KILL_EXISTING" = true ]; then
    kill_debug_chrome
    exit 0
fi

if [ "$CHECK_ONLY" = true ]; then
    if check_debug_port "$DEBUG_PORT"; then
        exit 0
    else
        exit 1
    fi
fi

# 이미 실행 중인지 확인
if check_debug_port "$DEBUG_PORT" > /dev/null 2>&1; then
    log_info "Chrome 디버깅 모드가 이미 실행 중입니다"
    check_debug_port "$DEBUG_PORT"
    exit 0
fi

# Chrome 시작
start_chrome
