#!/bin/bash

# UI Migration Analysis Script
# Analyzes i18n and theme compliance across the codebase

echo "=== NCO Dashboard UI Migration Analysis ==="
echo "Date: $(date)"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Count total files
TOTAL_TSX=$(find src -name "*.tsx" | wc -l)
echo "Total .tsx files: $TOTAL_TSX"
echo ""

# ============================================
# I18N ANALYSIS
# ============================================
echo "=== I18N ANALYSIS ==="
echo ""

# Pages without i18n
echo "📄 Pages WITHOUT i18n (useTranslation/useI18n):"
echo "------------------------------------------------"
PAGES_NO_I18N=$(grep -rL "useTranslation\|useI18n" src/pages/*.tsx 2>/dev/null | wc -l)
echo -e "${RED}Count: $PAGES_NO_I18N${NC}"
grep -rL "useTranslation\|useI18n" src/pages/*.tsx 2>/dev/null | while read file; do
  basename "$file"
done
echo ""

# Components without i18n (only count, list would be too long)
COMPONENTS_NO_I18N=$(grep -rL "useTranslation\|useI18n" src/components/**/*.tsx 2>/dev/null | wc -l)
echo "📦 Components WITHOUT i18n: $COMPONENTS_NO_I18N"
echo ""

# ============================================
# THEME ANALYSIS
# ============================================
echo "=== THEME ANALYSIS ==="
echo ""

# Files with hardcoded dark colors
echo "🌙 Files with hardcoded DARK colors (bg-gray-900/800):"
DARK_COLORS=$(grep -rl "bg-gray-900\|bg-gray-800" src --include="*.tsx" 2>/dev/null | wc -l)
echo -e "${RED}Count: $DARK_COLORS${NC}"
echo ""

# Files with hardcoded light colors
echo "☀️ Files with hardcoded LIGHT colors (bg-white):"
LIGHT_COLORS=$(grep -rl "bg-white" src --include="*.tsx" 2>/dev/null | wc -l)
echo -e "${YELLOW}Count: $LIGHT_COLORS${NC}"
echo ""

# Files using CSS variables (good)
echo "✅ Files using CSS variables (bg-background/text-foreground):"
CSS_VARS=$(grep -rl "bg-background\|text-foreground\|bg-card\|bg-muted" src --include="*.tsx" 2>/dev/null | wc -l)
echo -e "${GREEN}Count: $CSS_VARS${NC}"
echo ""

# Files with dark: prefix (good)
echo "✅ Files with dark: prefix (theme-aware):"
DARK_PREFIX=$(grep -rl "dark:" src --include="*.tsx" 2>/dev/null | wc -l)
echo -e "${GREEN}Count: $DARK_PREFIX${NC}"
echo ""

# ============================================
# DETAILED ISSUES
# ============================================
echo "=== DETAILED ISSUE LIST ==="
echo ""

echo "📋 Top 20 files with most hardcoded gray colors:"
echo "------------------------------------------------"
for file in $(find src -name "*.tsx" 2>/dev/null); do
  count=$(grep -c "bg-gray-\|text-gray-\|border-gray-" "$file" 2>/dev/null || echo 0)
  if [ "$count" -gt 0 ]; then
    echo "$count $file"
  fi
done | sort -rn | head -20

echo ""
echo "=== SUMMARY ==="
echo "------------------------------------------------"
echo "I18N Issues:"
echo "  - Pages without i18n: $PAGES_NO_I18N"
echo "  - Components without i18n: $COMPONENTS_NO_I18N"
echo ""
echo "Theme Issues:"
echo "  - Hardcoded dark colors: $DARK_COLORS files"
echo "  - Hardcoded light colors: $LIGHT_COLORS files"
echo "  - Already using CSS vars: $CSS_VARS files"
echo "  - Already using dark: prefix: $DARK_PREFIX files"
echo ""
echo "=== Analysis Complete ==="
