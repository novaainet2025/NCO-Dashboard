#!/bin/bash
# Check project info for each Gemini API key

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

echo "Checking project numbers for each key..."
echo ""

KEY_NUM=0
for KEY in "${KEYS[@]}"; do
  KEY_NUM=$((KEY_NUM + 1))
  MASKED="${KEY:0:8}...${KEY: -4}"

  RESPONSE=$(curl -s --max-time 10 \
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${KEY}" \
    -H "Content-Type: application/json" \
    -d '{"contents": [{"parts": [{"text": "hi"}]}]}' 2>/dev/null)

  PROJECT=$(echo "$RESPONSE" | grep -o "project_number:[0-9]*" | head -1 | grep -o '[0-9]*')
  QUOTA_LIMIT=$(echo "$RESPONSE" | grep -o '"quota_limit_value": *"[^"]*"' | head -1 | sed 's/"quota_limit_value": *"//' | sed 's/"$//')
  REGION=$(echo "$RESPONSE" | grep -o '"quota_location": *"[^"]*"' | head -1 | sed 's/"quota_location": *"//' | sed 's/"$//')

  if [ -n "$PROJECT" ]; then
    echo "Key $KEY_NUM ($MASKED): Project=$PROJECT Region=$REGION Quota=${QUOTA_LIMIT:-N/A}/min"
  else
    # Check if it's successful
    if echo "$RESPONSE" | grep -q '"text"'; then
      echo "Key $KEY_NUM ($MASKED): ✅ WORKING!"
    else
      echo "Key $KEY_NUM ($MASKED): Unable to get project info"
    fi
  fi

  sleep 0.3
done
