#!/bin/bash
# NCO Dashboard - FM Rules Validator (pre-commit hook)
# Enforces MANDATORY-FILE-MANAGEMENT-RULES.md (FM-1 ~ FM-6)
# Version: 2.0.0
# Source: .nco-rules/MANDATORY-FILE-MANAGEMENT-RULES.md

set -o pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}═══════════════════════════════════════${NC}"
echo -e "${BLUE}  NCO FM Rules Validator v2.0${NC}"
echo -e "${BLUE}═══════════════════════════════════════${NC}"
echo ""

VIOLATIONS=0
WARNINGS=0

# Get staged files (new or modified, excluding deleted)
STAGED_FILES=$(git diff --cached --diff-filter=d --name-only 2>/dev/null || true)

if [ -z "$STAGED_FILES" ]; then
    echo -e "${GREEN}No staged files to validate.${NC}"
    exit 0
fi

# ─────────────────────────────────────────────────
# FM-2: Root File Whitelist
# ─────────────────────────────────────────────────
echo -e "${YELLOW}[FM-2] Root File Whitelist check...${NC}"

# Whitelist patterns for root files
ROOT_WHITELIST=(
    # Package
    "package.json" "package-lock.json"
    # TypeScript
    "tsconfig.json" "tsconfig.*.json"
    # Build
    "vite.config.ts" "vite.config.js" "next.config.js" "next.config.mjs" "webpack.config.*"
    # Lint/Format
    "eslint.config.*" ".prettierrc" ".prettierrc.*" ".editorconfig"
    # Git
    ".gitignore" ".gitattributes"
    # Environment
    ".env.example"
    # Documentation (CLI rules)
    "README.md" "LICENSE" "CLAUDE.md" "AGENTS.md" "GEMINI.md" "ROUTES.md"
    # Container
    "Dockerfile" "docker-compose.yml" "docker-compose.*.yml"
    # Tailwind/PostCSS
    "tailwind.config.*" "postcss.config.*"
    # Generic configs
    "*.config.js" "*.config.ts" "*.config.mjs" "*.config.cjs"
    # Playwright
    "playwright.config.ts"
    # Vitest
    "vitest.config.ts"
    # Other
    ".npmrc" ".nvmrc" ".node-version"
)

is_root_whitelisted() {
    local file="$1"
    for pattern in "${ROOT_WHITELIST[@]}"; do
        # Convert glob pattern to regex
        local regex="^$(echo "$pattern" | sed 's/\./\\./g' | sed 's/\*/[^\/]*/g')$"
        if [[ "$file" =~ $regex ]]; then
            return 0
        fi
    done
    return 1
}

FM2_COUNT=0
while IFS= read -r file; do
    # Only check files directly in root (no / in path)
    if [[ "$file" != *"/"* ]]; then
        # Skip dotfiles/dotdirs that are config-like
        if [[ "$file" == .* ]]; then
            continue
        fi
        if ! is_root_whitelisted "$file"; then
            echo -e "  ${RED}VIOLATION [FM-2]: '$file' is not in root whitelist${NC}"
            # Suggest correct location
            case "$file" in
                *.md)
                    echo -e "  ${YELLOW}  → Move to docs/ or .nco-workspace/docs/${NC}" ;;
                *.ts|*.tsx|*.js|*.jsx)
                    echo -e "  ${YELLOW}  → Move to src/ or tests/debug/${NC}" ;;
                *.json)
                    echo -e "  ${YELLOW}  → Move to src/data/ or .nco-workspace/${NC}" ;;
                *.png|*.jpg|*.svg)
                    echo -e "  ${YELLOW}  → Move to public/ or .nco-workspace/archive/screenshots/${NC}" ;;
                *.log|*.tmp|*.bak)
                    echo -e "  ${YELLOW}  → Add to .gitignore${NC}" ;;
                *)
                    echo -e "  ${YELLOW}  → Move to appropriate subdirectory${NC}" ;;
            esac
            FM2_COUNT=$((FM2_COUNT + 1))
            VIOLATIONS=$((VIOLATIONS + 1))
        fi
    fi
done <<< "$STAGED_FILES"

if [ $FM2_COUNT -eq 0 ]; then
    echo -e "  ${GREEN}✓ All root files are whitelisted${NC}"
fi

# ─────────────────────────────────────────────────
# FM-3: No Auto-Generated .md
# ─────────────────────────────────────────────────
echo -e "${YELLOW}[FM-3] Auto-generated .md check...${NC}"

# Forbidden .md patterns in root
FORBIDDEN_ROOT_MD=(
    "PLAN.md" "NOTES.md" "TODO.md" "IMPLEMENTATION.md"
    "CHANGELOG.md" "DESIGN.md" "ANALYSIS.md" "REPORT.md"
    "SUMMARY.md" "STATUS.md" "PROGRESS.md"
)

FM3_COUNT=0
while IFS= read -r file; do
    # Check forbidden .md files in root
    if [[ "$file" != *"/"* ]] && [[ "$file" == *.md ]]; then
        basename_file=$(basename "$file")
        for forbidden in "${FORBIDDEN_ROOT_MD[@]}"; do
            if [[ "$basename_file" == "$forbidden" ]]; then
                echo -e "  ${RED}VIOLATION [FM-3]: '$file' is a forbidden root .md file${NC}"
                echo -e "  ${YELLOW}  → Move to docs/01-plan/, docs/02-design/, docs/03-analysis/, or docs/04-report/${NC}"
                FM3_COUNT=$((FM3_COUNT + 1))
                VIOLATIONS=$((VIOLATIONS + 1))
                break
            fi
        done
    fi

    # Check .md files directly in docs/ root (should be in subdirectories)
    if [[ "$file" == docs/*.md ]] && [[ "$file" != docs/*/*.md ]]; then
        echo -e "  ${YELLOW}WARNING [FM-3]: '$file' is in docs/ root, consider subdirectory${NC}"
        echo -e "  ${YELLOW}  → docs/01-plan/, docs/02-design/, docs/03-analysis/, docs/04-report/, or docs/features/${NC}"
        WARNINGS=$((WARNINGS + 1))
    fi
done <<< "$STAGED_FILES"

if [ $FM3_COUNT -eq 0 ]; then
    echo -e "  ${GREEN}✓ No forbidden auto-generated .md files${NC}"
fi

# ─────────────────────────────────────────────────
# FM-4: Temp & Config Isolation
# ─────────────────────────────────────────────────
echo -e "${YELLOW}[FM-4] Sensitive/temp file check...${NC}"

FM4_COUNT=0
while IFS= read -r file; do
    basename_file=$(basename "$file")
    case "$basename_file" in
        .env|.env.local|.env.*.local)
            echo -e "  ${RED}VIOLATION [FM-4]: '$file' contains secrets - must not be committed${NC}"
            echo -e "  ${YELLOW}  → Add to .gitignore, use .env.example for templates${NC}"
            FM4_COUNT=$((FM4_COUNT + 1))
            VIOLATIONS=$((VIOLATIONS + 1))
            ;;
        credentials.json|*.key|*.pem|*.p12|*.pfx)
            echo -e "  ${RED}VIOLATION [FM-4]: '$file' is a sensitive credential file${NC}"
            echo -e "  ${YELLOW}  → Add to .gitignore, use secret store${NC}"
            FM4_COUNT=$((FM4_COUNT + 1))
            VIOLATIONS=$((VIOLATIONS + 1))
            ;;
        dump.rdb)
            echo -e "  ${RED}VIOLATION [FM-4]: '$file' is a Redis dump - add to .gitignore${NC}"
            FM4_COUNT=$((FM4_COUNT + 1))
            VIOLATIONS=$((VIOLATIONS + 1))
            ;;
    esac
done <<< "$STAGED_FILES"

if [ $FM4_COUNT -eq 0 ]; then
    echo -e "  ${GREEN}✓ No sensitive/temp files staged${NC}"
fi

# ─────────────────────────────────────────────────
# FM-5: Directory Placement
# ─────────────────────────────────────────────────
echo -e "${YELLOW}[FM-5] Directory placement check...${NC}"

FM5_COUNT=0
while IFS= read -r file; do
    # Check: React components should be in src/components/
    if [[ "$file" == src/*.tsx ]] && [[ "$file" != src/pages/* ]] && [[ "$file" != src/components/* ]] && [[ "$file" != src/App.tsx ]] && [[ "$file" != src/main.tsx ]]; then
        # Allow files in known src subdirectories
        if [[ "$file" != src/hooks/* ]] && [[ "$file" != src/lib/* ]] && [[ "$file" != src/types/* ]] && \
           [[ "$file" != src/stores/* ]] && [[ "$file" != src/context/* ]] && [[ "$file" != src/core/* ]]; then
            echo -e "  ${YELLOW}WARNING [FM-5]: '$file' - .tsx file outside standard src/ subdirectory${NC}"
            echo -e "  ${YELLOW}  → Expected in src/components/, src/pages/, src/hooks/, etc.${NC}"
            WARNINGS=$((WARNINGS + 1))
        fi
    fi

    # Check: Vite plugins should be in plugins/
    if [[ "$file" == vite-*.ts ]] && [[ "$file" != plugins/* ]]; then
        echo -e "  ${RED}VIOLATION [FM-5]: '$file' is a Vite plugin outside plugins/${NC}"
        echo -e "  ${YELLOW}  → Move to plugins/${NC}"
        FM5_COUNT=$((FM5_COUNT + 1))
        VIOLATIONS=$((VIOLATIONS + 1))
    fi

    # Check: Test files - unit tests allowed in src/__tests__/, E2E in tests/
    if [[ "$file" == *.spec.ts ]] || [[ "$file" == *.test.ts ]] || [[ "$file" == *.test.tsx ]]; then
        if [[ "$file" != tests/* ]] && [[ "$file" != src/* ]]; then
            echo -e "  ${YELLOW}WARNING [FM-5]: '$file' - test file outside tests/ or src/__tests__/${NC}"
            WARNINGS=$((WARNINGS + 1))
        fi
    fi

    # Check: Scripts should be in scripts/
    if [[ "$file" == *.sh ]] && [[ "$file" != scripts/* ]] && [[ "$file" != .claude/* ]] && \
       [[ "$file" != .gemini/* ]] && [[ "$file" != .git/* ]] && [[ "$file" != node_modules/* ]]; then
        echo -e "  ${YELLOW}WARNING [FM-5]: '$file' - shell script outside scripts/ or .claude/${NC}"
        WARNINGS=$((WARNINGS + 1))
    fi

    # Check: debug/test files should not be in root
    if [[ "$file" != *"/"* ]]; then
        case "$file" in
            test-*|debug-*|tmp-*|temp-*)
                echo -e "  ${RED}VIOLATION [FM-5]: '$file' is a debug/test file in root${NC}"
                echo -e "  ${YELLOW}  → Move to tests/debug/${NC}"
                FM5_COUNT=$((FM5_COUNT + 1))
                VIOLATIONS=$((VIOLATIONS + 1))
                ;;
        esac
    fi
done <<< "$STAGED_FILES"

if [ $FM5_COUNT -eq 0 ]; then
    echo -e "  ${GREEN}✓ All files in correct directories${NC}"
fi

# ─────────────────────────────────────────────────
# FM-1: Edit > Create (duplicate detection)
# ─────────────────────────────────────────────────
echo -e "${YELLOW}[FM-1] Duplicate file pattern check...${NC}"

FM1_COUNT=0
while IFS= read -r file; do
    basename_file=$(basename "$file")
    # Check for -v2, -new, -final, -copy patterns
    if [[ "$basename_file" =~ -v[0-9]+\. ]] || [[ "$basename_file" =~ -new\. ]] || \
       [[ "$basename_file" =~ -final\. ]] || [[ "$basename_file" =~ -copy\. ]] || \
       [[ "$basename_file" =~ -backup\. ]] || [[ "$basename_file" =~ -old\. ]]; then
        echo -e "  ${RED}VIOLATION [FM-1]: '$file' has versioning suffix - edit the original instead${NC}"
        echo -e "  ${YELLOW}  → Modify the original file, do not create copies${NC}"
        FM1_COUNT=$((FM1_COUNT + 1))
        VIOLATIONS=$((VIOLATIONS + 1))
    fi
done <<< "$STAGED_FILES"

if [ $FM1_COUNT -eq 0 ]; then
    echo -e "  ${GREEN}✓ No duplicate file patterns detected${NC}"
fi

# ─────────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────────
echo ""
echo -e "${BLUE}═══════════════════════════════════════${NC}"
if [ $VIOLATIONS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
    echo -e "${GREEN}✅ FM Rules: All checks passed (0 violations, 0 warnings)${NC}"
elif [ $VIOLATIONS -eq 0 ]; then
    echo -e "${YELLOW}⚠ FM Rules: ${WARNINGS} warning(s), 0 violations (commit allowed)${NC}"
else
    echo -e "${RED}❌ FM Rules: ${VIOLATIONS} violation(s), ${WARNINGS} warning(s)${NC}"
    echo -e "${RED}   Commit blocked. Fix violations per .nco-rules/MANDATORY-FILE-MANAGEMENT-RULES.md${NC}"
fi
echo -e "${BLUE}═══════════════════════════════════════${NC}"

# Violations block commit, warnings are advisory
if [ $VIOLATIONS -gt 0 ]; then
    exit 1
fi
exit 0
