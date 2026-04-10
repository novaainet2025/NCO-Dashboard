#!/bin/bash
# CLI AI NCO 통합 테스트 스크립트
# 각 CLI의 설정 파일과 문서가 올바르게 생성되었는지 검증

set -euo pipefail

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Test results
PASSED=0
FAILED=0

test_file_exists() {
  local file="$1"
  local description="$2"
  
  if [ -f "$file" ]; then
    echo -e "${GREEN}✓${NC} $description: $file"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo -e "${RED}✗${NC} $description: $file (NOT FOUND)"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

test_json_valid() {
  local file="$1"
  local description="$2"
  
  if [ -f "$file" ] && jq empty "$file" 2>/dev/null; then
    echo -e "${GREEN}✓${NC} $description: Valid JSON"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo -e "${RED}✗${NC} $description: Invalid JSON or not found"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}CLI AI NCO 통합 테스트${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Test CLI Reference documents
echo -e "${CYAN}Testing CLI Reference Documents${NC}"
test_file_exists ".nco-workspace/docs/cli-ai/CODEX-CLI-REFERENCE.md" "Codex CLI Reference"
test_file_exists ".nco-workspace/docs/cli-ai/CLAUDE-CODE-CLI-REFERENCE.md" "Claude Code CLI Reference"
test_file_exists ".nco-workspace/docs/cli-ai/COPILOT-CLI-REFERENCE.md" "Copilot CLI Reference"
test_file_exists ".nco-workspace/docs/cli-ai/OLLAMA-CLI-REFERENCE.md" "Ollama CLI Reference"
test_file_exists ".nco-workspace/docs/cli-ai/CURSOR-CLI-REFERENCE.md" "Cursor CLI Reference"
echo ""

# Test NCO Integration guides
echo -e "${CYAN}Testing NCO Integration Guides${NC}"
test_file_exists ".nco-workspace/docs/cli-ai/CODEX-NCO-INTEGRATION.md" "Codex NCO Integration"
test_file_exists ".nco-workspace/docs/cli-ai/CLAUDE-CODE-NCO-INTEGRATION.md" "Claude Code NCO Integration"
echo ""

# Test Rules documents
echo -e "${CYAN}Testing Rules Documents${NC}"
test_file_exists ".nco-rules/cli-ai/CODEX-RULES.md" "Codex Rules"
test_file_exists ".nco-rules/cli-ai/CLAUDE-CODE-RULES.md" "Claude Code Rules"
echo ""

# Test Configuration files
echo -e "${CYAN}Testing Configuration Files${NC}"
test_json_valid ".nco-workspace/config/cli-ai/codex-config.json" "Codex Config"
test_json_valid ".nco-workspace/config/cli-ai/claude-code-config.json" "Claude Code Config"
test_json_valid ".nco-workspace/config/cli-ai/copilot-config.json" "Copilot Config"
test_json_valid ".nco-workspace/config/cli-ai/ollama-config.json" "Ollama Config"
echo ""

# Test Summary documents
echo -e "${CYAN}Testing Summary Documents${NC}"
test_file_exists ".nco-workspace/docs/CLI-AI-INTEGRATION-SUMMARY.md" "Integration Summary"
test_file_exists ".nco-workspace/docs/CLI-AI-VERIFICATION-CHECKLIST.md" "Verification Checklist"
test_file_exists ".nco-workspace/docs/FINAL-AGREEMENT.md" "Final Agreement"
echo ""

# Summary
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}Test Summary${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Passed:${NC} $PASSED"
echo -e "${RED}Failed:${NC} $FAILED"
echo ""

if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}✓ All tests passed!${NC}"
  exit 0
else
  echo -e "${RED}✗ Some tests failed${NC}"
  exit 1
fi
