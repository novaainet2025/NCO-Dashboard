#!/bin/bash
# Test actual text generation with each Gemini API key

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

MODEL="gemini-2.0-flash-exp"
API_URL="https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent"

echo "=========================================="
echo "Gemini API Text Generation Test"
echo "Model: $MODEL"
echo "Testing ${#KEYS[@]} keys..."
echo "=========================================="
echo ""

PASSED=0
FAILED=0
RATE_LIMITED=0
RESULTS=()

for i in "${!KEYS[@]}"; do
  KEY="${KEYS[$i]}"
  KEY_NUM=$((i + 1))
  MASKED_KEY="${KEY:0:8}...${KEY: -4}"

  echo -n "Key $KEY_NUM ($MASKED_KEY): "

  # Simple generation request
  RESPONSE=$(curl -s --max-time 30 \
    "${API_URL}?key=${KEY}" \
    -H "Content-Type: application/json" \
    -d '{
      "contents": [{
        "parts": [{"text": "Say hello in one word."}]
      }],
      "generationConfig": {
        "maxOutputTokens": 10
      }
    }' 2>/dev/null)

  if echo "$RESPONSE" | grep -q '"text"'; then
    # Extract the generated text
    TEXT=$(echo "$RESPONSE" | grep -o '"text": *"[^"]*"' | head -1 | sed 's/"text": *"//' | sed 's/"$//')
    echo "✅ OK - Response: \"$TEXT\""
    ((PASSED++))
    RESULTS+=("$KEY_NUM:OK")
  elif echo "$RESPONSE" | grep -qi "quota"; then
    echo "⚠️  QUOTA EXCEEDED"
    ((RATE_LIMITED++))
    RESULTS+=("$KEY_NUM:QUOTA")
  elif echo "$RESPONSE" | grep -qi "RESOURCE_EXHAUSTED"; then
    echo "⚠️  RESOURCE EXHAUSTED (rate limit)"
    ((RATE_LIMITED++))
    RESULTS+=("$KEY_NUM:EXHAUSTED")
  elif echo "$RESPONSE" | grep -qi "429"; then
    echo "⚠️  429 TOO MANY REQUESTS"
    ((RATE_LIMITED++))
    RESULTS+=("$KEY_NUM:429")
  elif echo "$RESPONSE" | grep -qi "invalid"; then
    echo "❌ INVALID KEY"
    ((FAILED++))
    RESULTS+=("$KEY_NUM:INVALID")
  elif echo "$RESPONSE" | grep -qi "error"; then
    ERROR=$(echo "$RESPONSE" | grep -o '"message": *"[^"]*"' | head -1 | sed 's/"message": *"//' | sed 's/"$//' | head -c 60)
    echo "❌ ERROR: $ERROR"
    ((FAILED++))
    RESULTS+=("$KEY_NUM:ERROR")
  else
    echo "❓ UNKNOWN RESPONSE"
    ((FAILED++))
    RESULTS+=("$KEY_NUM:UNKNOWN")
  fi

  # Delay between requests to avoid rate limiting
  sleep 1
done

echo ""
echo "=========================================="
echo "Generation Test Results"
echo "=========================================="
echo "✅ Successful:   $PASSED"
echo "⚠️  Rate Limited: $RATE_LIMITED"
echo "❌ Failed:       $FAILED"
echo "Total:          ${#KEYS[@]}"
echo "=========================================="
echo ""
echo "Detailed Results:"
for result in "${RESULTS[@]}"; do
  echo "  Key ${result%%:*}: ${result##*:}"
done
echo "=========================================="

if [ $PASSED -eq ${#KEYS[@]} ]; then
  echo "🎉 All keys can generate text!"
  exit 0
elif [ $((PASSED + RATE_LIMITED)) -eq ${#KEYS[@]} ]; then
  echo "✅ All keys valid ($RATE_LIMITED temporarily rate limited)"
  exit 0
else
  echo "⚠️  Some keys have issues"
  exit 1
fi
