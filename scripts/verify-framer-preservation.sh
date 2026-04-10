#!/bin/bash

# Framer Animation Preservation Verification Script
# Verifies that data-framer-appear-id attributes are preserved in downloaded HTML files

set -e

echo "🔍 Framer Animation Preservation Verification"
echo "=============================================="
echo ""

# Find all downloaded HTML files
DOWNLOAD_DIR="downloads"
HTML_FILES=$(find "$DOWNLOAD_DIR" -name "index.html" -o -name "*.html" 2>/dev/null || true)

if [ -z "$HTML_FILES" ]; then
  echo "❌ No HTML files found in $DOWNLOAD_DIR"
  echo "   Please download a Framer site first using the Web Downloader"
  exit 1
fi

echo "📁 Found HTML files in downloads directory:"
echo "$HTML_FILES" | head -5
echo ""

# Count total files
TOTAL_FILES=$(echo "$HTML_FILES" | wc -l)
echo "📊 Total HTML files: $TOTAL_FILES"
echo ""

# Analyze each file
TOTAL_FRAMER_ATTRS=0
TOTAL_ANIMATION_ATTRS=0
FILES_WITH_FRAMER=0

echo "🔬 Analyzing files..."
echo ""

for FILE in $HTML_FILES; do
  # Count data-framer-appear-id attributes
  FRAMER_COUNT=$(grep -o 'data-framer-appear-id="[^"]*"' "$FILE" 2>/dev/null | wc -l || echo "0")

  # Count data-animation-id attributes
  ANIMATION_COUNT=$(grep -o 'data-animation-id="[^"]*"' "$FILE" 2>/dev/null | wc -l || echo "0")

  if [ "$FRAMER_COUNT" -gt 0 ]; then
    FILES_WITH_FRAMER=$((FILES_WITH_FRAMER + 1))
    echo "  ✅ $FILE"
    echo "     - data-framer-appear-id: $FRAMER_COUNT"
    echo "     - data-animation-id: $ANIMATION_COUNT"

    if [ "$FRAMER_COUNT" -ne "$ANIMATION_COUNT" ]; then
      echo "     ⚠️  WARNING: Attribute counts don't match!"
    fi
    echo ""
  fi

  TOTAL_FRAMER_ATTRS=$((TOTAL_FRAMER_ATTRS + FRAMER_COUNT))
  TOTAL_ANIMATION_ATTRS=$((TOTAL_ANIMATION_ATTRS + ANIMATION_COUNT))
done

echo "=============================================="
echo "📈 Summary:"
echo "   Files analyzed: $TOTAL_FILES"
echo "   Files with Framer attributes: $FILES_WITH_FRAMER"
echo "   Total data-framer-appear-id: $TOTAL_FRAMER_ATTRS"
echo "   Total data-animation-id: $TOTAL_ANIMATION_ATTRS"
echo ""

# Verification checks
PASSED=true

if [ "$TOTAL_FRAMER_ATTRS" -eq 0 ]; then
  echo "❌ FAIL: No data-framer-appear-id attributes found"
  PASSED=false
else
  echo "✅ PASS: Found $TOTAL_FRAMER_ATTRS Framer animation attributes"
fi

if [ "$TOTAL_FRAMER_ATTRS" -ne "$TOTAL_ANIMATION_ATTRS" ]; then
  echo "❌ FAIL: Attribute counts don't match (should be equal)"
  PASSED=false
else
  echo "✅ PASS: Attribute mapping is correct (1:1 ratio)"
fi

# Check for polyfill script
echo ""
echo "🔬 Checking for NCO Framer polyfill..."
POLYFILL_COUNT=$(grep -r "nco-framer-polyfill" "$DOWNLOAD_DIR" 2>/dev/null | wc -l || echo "0")
if [ "$POLYFILL_COUNT" -gt 0 ]; then
  echo "✅ PASS: Found NCO Framer polyfill in $POLYFILL_COUNT files"
else
  echo "⚠️  WARNING: No polyfill script found"
fi

# Check for animations.css
echo ""
echo "🔬 Checking for animations.css..."
ANIM_CSS_COUNT=$(find "$DOWNLOAD_DIR" -name "animations.css" 2>/dev/null | wc -l || echo "0")
if [ "$ANIM_CSS_COUNT" -gt 0 ]; then
  echo "✅ PASS: Found $ANIM_CSS_COUNT animations.css files"
else
  echo "⚠️  WARNING: No animations.css files found"
fi

# Check for force-visible CSS
echo ""
echo "🔬 Checking for force-visible CSS..."
FORCE_CSS_COUNT=$(grep -r "nco-framer-force-visible" "$DOWNLOAD_DIR" 2>/dev/null | wc -l || echo "0")
if [ "$FORCE_CSS_COUNT" -gt 0 ]; then
  echo "✅ PASS: Found force-visible CSS in $FORCE_CSS_COUNT files"
else
  echo "⚠️  WARNING: No force-visible CSS found"
fi

echo ""
echo "=============================================="

if [ "$PASSED" = true ]; then
  echo "✅ All tests passed! Framer animation preservation is working correctly."
  exit 0
else
  echo "❌ Some tests failed. Please review the implementation."
  exit 1
fi
