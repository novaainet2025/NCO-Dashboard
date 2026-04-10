#!/bin/bash
# 3-Tier Rule Loading System
# 규칙을 티어별로 로드하여 토큰 효율 최적화

RULES_DIR="/mnt/d/NCO-Dashboard/.nco-rules"
REDIS_CLI="redis-cli"

# 색상 정의
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

load_tier1() {
    echo -e "${GREEN}=== TIER 1: ABSOLUTE RULES ===${NC}"
    if [ -f "$RULES_DIR/TIER1-ABSOLUTE-RULES.md" ]; then
        # Redis에 캐싱
        CONTENT=$(cat "$RULES_DIR/TIER1-ABSOLUTE-RULES.md")
        $REDIS_CLI SET "nco:rules:tier1" "$CONTENT" EX 86400 > /dev/null 2>&1

        # 핵심 규칙만 출력 (토큰 절약)
        echo "1. 신뢰(Trust) > 능력(Competence)"
        echo "2. 출처 없는 보고 금지"
        echo "3. 검증 없는 완료 보고 금지"
        echo "4. 가짜 워커 생성 금지"
        echo "5. VRAM/API 검증 필수"
    else
        echo "TIER1 규칙 파일 없음"
    fi
}

load_tier2() {
    local TASK_TYPE=$1
    echo -e "${YELLOW}=== TIER 2: SESSION RULES ($TASK_TYPE) ===${NC}"

    if [ -f "$RULES_DIR/TIER2-SESSION-RULES.md" ]; then
        # Redis에 캐싱
        CONTENT=$(cat "$RULES_DIR/TIER2-SESSION-RULES.md")
        $REDIS_CLI SET "nco:rules:tier2" "$CONTENT" EX 3600 > /dev/null 2>&1

        # 작업 유형에 따라 관련 섹션만 추출
        case "$TASK_TYPE" in
            code|implement|fix)
                echo "CODING-RULES 로드됨"
                grep -A 10 "CODING-RULES" "$RULES_DIR/TIER2-SESSION-RULES.md" 2>/dev/null
                ;;
            discuss|parallel|consensus)
                echo "COLLABORATION-RULES 로드됨"
                grep -A 10 "COLLABORATION-RULES" "$RULES_DIR/TIER2-SESSION-RULES.md" 2>/dev/null
                ;;
            kanban|task|plan)
                echo "TASK-MANAGEMENT-RULES 로드됨"
                grep -A 10 "TASK-MANAGEMENT-RULES" "$RULES_DIR/TIER2-SESSION-RULES.md" 2>/dev/null
                ;;
            security|vulnerability)
                echo "SECURITY-RULES 로드됨"
                grep -A 10 "SECURITY-RULES" "$RULES_DIR/TIER2-SESSION-RULES.md" 2>/dev/null
                ;;
            test|build|deploy)
                echo "VERIFICATION-RULES 로드됨"
                grep -A 10 "VERIFICATION-RULES" "$RULES_DIR/TIER2-SESSION-RULES.md" 2>/dev/null
                ;;
            *)
                echo "기본 규칙 적용"
                ;;
        esac
    else
        echo "TIER2 규칙 파일 없음"
    fi
}

load_tier3() {
    local KEYWORD=$1
    echo -e "${CYAN}=== TIER 3: REFERENCE RULES ($KEYWORD) ===${NC}"

    if [ -f "$RULES_DIR/TIER3-REFERENCE-INDEX.md" ]; then
        # 키워드에 맞는 규칙 파일 찾기
        RULE_FILE=$(grep -i "$KEYWORD" "$RULES_DIR/TIER3-REFERENCE-INDEX.md" | head -1 | grep -oE '[A-Z-]+\.md' | head -1)

        if [ -n "$RULE_FILE" ] && [ -f "$RULES_DIR/$RULE_FILE" ]; then
            echo "규칙 로드됨: $RULE_FILE"
            # Redis에 캐싱
            CONTENT=$(cat "$RULES_DIR/$RULE_FILE")
            $REDIS_CLI SET "nco:rules:$RULE_FILE" "$CONTENT" EX 1800 > /dev/null 2>&1
            echo "$CONTENT"
        else
            echo "관련 규칙 파일 없음"
        fi
    fi
}

cache_status() {
    echo -e "${CYAN}=== RULE CACHE STATUS ===${NC}"
    echo "TIER1: $($REDIS_CLI TTL "nco:rules:tier1" 2>/dev/null || echo 'N/A')s remaining"
    echo "TIER2: $($REDIS_CLI TTL "nco:rules:tier2" 2>/dev/null || echo 'N/A')s remaining"
}

# 메인 실행
case "$1" in
    tier1)
        load_tier1
        ;;
    tier2)
        load_tier2 "$2"
        ;;
    tier3)
        load_tier3 "$2"
        ;;
    status)
        cache_status
        ;;
    all)
        load_tier1
        echo ""
        load_tier2 "${2:-general}"
        ;;
    *)
        echo "Usage: $0 {tier1|tier2 <type>|tier3 <keyword>|status|all}"
        echo ""
        echo "Examples:"
        echo "  $0 tier1              # Load absolute rules"
        echo "  $0 tier2 code         # Load coding session rules"
        echo "  $0 tier2 discuss      # Load collaboration rules"
        echo "  $0 tier3 거짓보고     # Load false reporting rules"
        echo "  $0 status             # Show cache status"
        echo "  $0 all                # Load tier1 + tier2"
        ;;
esac
