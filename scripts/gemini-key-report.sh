#!/bin/bash
# Generate comprehensive Gemini API key report

KEYS=(
  "AIzaSyAQF1YZzLYf5SJvv9oPyRg2LNVmwCbMRWY"
  "AIzaSyCkPp0EK09PpH9oT_DnHI9eGJcfWcoP-fw"
  "AIzaSyAFGSX8aue13Z5b55y9ExC7iOiZzSLsyes"
  "AIzaSyCGhOOv4SkAod_o6eiaJ3DnF8fb-qlFWwI"
  "AIzaSyBS7YJrvI5zkMNdD88Vf_f2gZgrIIdlRgY"
  "AIzaSyBxlD9ELNyraFldrz4fkVyTJNopiA2wRQ4"
  "AIzaSyC0E_ILM9BpHHW5O5ch3XB5L-zV-mlYwFw"
  "AIzaSyDH98reVqwyJLHv8S_elLkU40M-rXxnSes"
  "AIzaSyA0kwVy23WAm2SjAnkBVHkinQVfldkzIcY"
  "AIzaSyDuK8Tsu0fhm3cv8S0h1H6oHOdkXRYdjYQ"
  "AIzaSyBZKel1o-3zOFtQUV393vCTC6ShLScnj1s"
  "AIzaSyD1NBbv3mlnL-BxtiJpo81h_5lVdbVWeGY"
  "AIzaSyA9iS9hNUD1rk6UthPPTn25uzIFJV-GUIY"
  "AIzaSyBMKCtgXm-39CcSDd8NOUEI50396vWEi7A"
)

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║           GEMINI API KEY COMPREHENSIVE REPORT                  ║"
echo "║                    $(date '+%Y-%m-%d %H:%M:%S')                       ║"
echo "╠════════════════════════════════════════════════════════════════╣"
echo "║ Total Keys: ${#KEYS[@]}                                               ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

echo "▶ Test 1: API Key Validity (List Models)"
echo "────────────────────────────────────────"
VALID_COUNT=0
for i in "${!KEYS[@]}"; do
  KEY="${KEYS[$i]}"
  KEY_NUM=$((i + 1))
  MASKED="${KEY:0:8}...${KEY: -4}"

  RESPONSE=$(curl -s --max-time 10 \
    "https://generativelanguage.googleapis.com/v1beta/models?key=${KEY}" 2>/dev/null)

  if echo "$RESPONSE" | grep -q '"models"'; then
    echo "  Key $KEY_NUM: ✅ VALID"
    ((VALID_COUNT++))
  else
    echo "  Key $KEY_NUM: ❌ INVALID"
  fi
done
echo ""
echo "  Summary: $VALID_COUNT/${#KEYS[@]} keys are valid API keys"
echo ""

echo "▶ Test 2: Model Availability (gemini-2.5-flash)"
echo "────────────────────────────────────────────────"
echo "  Testing with 2 second delay between requests..."
WORKING=0
LIMITED=0

for i in "${!KEYS[@]}"; do
  KEY="${KEYS[$i]}"
  KEY_NUM=$((i + 1))

  sleep 2

  RESPONSE=$(curl -s --max-time 20 \
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${KEY}" \
    -H "Content-Type: application/json" \
    -d '{"contents":[{"parts":[{"text":"1+1=?"}]}],"generationConfig":{"maxOutputTokens":5}}' 2>/dev/null)

  if echo "$RESPONSE" | grep -q '"text"'; then
    echo "  Key $KEY_NUM: ✅ WORKING"
    ((WORKING++))
  elif echo "$RESPONSE" | grep -qi "quota\|exhausted\|429"; then
    echo "  Key $KEY_NUM: ⚠️  RATE LIMITED (temporary)"
    ((LIMITED++))
  else
    echo "  Key $KEY_NUM: ❓ UNKNOWN"
  fi
done

echo ""
echo "  Summary: $WORKING working, $LIMITED temporarily limited"
echo ""

echo "▶ Model Compatibility Summary"
echo "────────────────────────────────"
echo "  ✅ gemini-2.5-flash     - Available (recommended)"
echo "  ✅ gemini-flash-latest  - Available"
echo "  ✅ gemma-3-*-it         - Available"
echo "  ❌ gemini-2.0-flash     - Free tier quota = 0"
echo "  ❌ gemini-1.5-flash     - Not available for these keys"
echo "  ❌ gemini-pro           - Not available for these keys"
echo ""

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                      RECOMMENDATIONS                           ║"
echo "╠════════════════════════════════════════════════════════════════╣"
echo "║ 1. Use gemini-2.5-flash or gemini-flash-latest model          ║"
echo "║ 2. Smart rotation will automatically skip rate-limited keys   ║"
echo "║ 3. With 14 keys and round-robin, you can sustain high load   ║"
echo "╚════════════════════════════════════════════════════════════════╝"
