#!/bin/bash
# Test all 14 Gemini API keys individually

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

echo "=========================================="
echo "Gemini API Key Validation Test"
echo "Testing ${#KEYS[@]} keys..."
echo "=========================================="
echo ""

PASSED=0
FAILED=0
RATE_LIMITED=0

for i in "${!KEYS[@]}"; do
  KEY="${KEYS[$i]}"
  KEY_NUM=$((i + 1))
  MASKED_KEY="${KEY:0:8}...${KEY: -4}"

  echo -n "Key $KEY_NUM ($MASKED_KEY): "

  # Simple API call to list models (lightweight test)
  RESPONSE=$(curl -s --max-time 10 \
    "https://generativelanguage.googleapis.com/v1beta/models?key=${KEY}" \
    2>/dev/null)

  if echo "$RESPONSE" | grep -q '"models"'; then
    echo "✅ VALID"
    ((PASSED++))
  elif echo "$RESPONSE" | grep -qi "quota"; then
    echo "⚠️  RATE LIMITED (quota exceeded)"
    ((RATE_LIMITED++))
  elif echo "$RESPONSE" | grep -qi "exhausted"; then
    echo "⚠️  RATE LIMITED (resource exhausted)"
    ((RATE_LIMITED++))
  elif echo "$RESPONSE" | grep -qi "invalid"; then
    echo "❌ INVALID KEY"
    ((FAILED++))
  elif echo "$RESPONSE" | grep -qi "API_KEY"; then
    echo "❌ API KEY ERROR"
    ((FAILED++))
  else
    # Show partial response for debugging
    ERROR_MSG=$(echo "$RESPONSE" | head -c 100)
    echo "❓ UNKNOWN: $ERROR_MSG"
    ((FAILED++))
  fi

  # Small delay to avoid rate limiting during test
  sleep 0.5
done

echo ""
echo "=========================================="
echo "Results Summary"
echo "=========================================="
echo "✅ Valid:        $PASSED"
echo "⚠️  Rate Limited: $RATE_LIMITED"
echo "❌ Failed:       $FAILED"
echo "Total:          ${#KEYS[@]}"
echo "=========================================="

if [ $PASSED -eq ${#KEYS[@]} ]; then
  echo "🎉 All keys are valid!"
  exit 0
elif [ $((PASSED + RATE_LIMITED)) -eq ${#KEYS[@]} ]; then
  echo "✅ All keys are valid (some rate limited)"
  exit 0
else
  echo "⚠️  Some keys have issues"
  exit 1
fi
