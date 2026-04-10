# MANDATORY-VISUAL-VERIFICATION-RULES.md

**Version:** 1.0.0
**Last Updated:** 2026-01-16
**Priority:** P0 - ABSOLUTE

---

## Overview

"시각검증" (Visual Verification) is an automated UI verification system that provides browser-free alternatives to Playwright MCP when browser bottlenecks occur.

### Problem Solved

| Issue | Solution |
|-------|----------|
| "Browser is already in use" error | API-only verification mode |
| Screenshot token overflow | Text-based fallback reports |
| Browser state management | Automatic cleanup utility |
| MCP bottleneck | Multiple fallback approaches |

---

## Keyword Trigger (MANDATORY)

**When ANY AI encounters the keyword "시각검증"**, the visual verification script MUST be executed:

```bash
# Automatic trigger
./scripts/visual-verification.sh

# Or with specific mode
./scripts/visual-verification.sh --api-only    # Fastest, no browser
./scripts/visual-verification.sh --screenshot  # With screenshot
./scripts/visual-verification.sh --full        # Complete verification
```

### Trigger Keywords

| Keyword | Action | Mode |
|---------|--------|------|
| `시각검증` | Execute visual-verification.sh | Full |
| `visual verification` | Execute visual-verification.sh | Full |
| `UI 검증` | Execute visual-verification.sh | Full |
| `API 검증` | Execute visual-verification.sh | API-only |
| `스크린샷 검증` | Execute visual-verification.sh | Screenshot |

---

## Verification Modes

### 1. API-Only Mode (`--api-only`)

**Fastest option - No browser required**

Checks:
- Server health (`/api/health`)
- Real-time sessions (`/api/realtime/sessions`)
- AI provider status (`/api/ai-live-status`)
- NCO Gateway health (`localhost:6200/health`)

```bash
./scripts/visual-verification.sh --api-only
```

### 2. Screenshot Mode (`--screenshot`)

**Visual capture with fallback chain**

Priority order:
1. Playwright CLI (npx playwright)
2. wkhtmltoimage
3. cutycapt
4. Text-based HTML capture

```bash
./scripts/visual-verification.sh --screenshot /dashboard
./scripts/visual-verification.sh --screenshot http://localhost:6260/chat
```

### 3. Full Mode (`--full`)

**Complete verification (API + Screenshot + Status)**

```bash
./scripts/visual-verification.sh --full
./scripts/visual-verification.sh  # Default mode
```

### 4. Cleanup Mode (`--cleanup`)

**Browser process cleanup**

```bash
./scripts/visual-verification.sh --cleanup
```

---

## Fallback Chain (MANDATORY)

When Playwright MCP fails, use this fallback order:

```
┌─────────────────────────────────────────────────────────────┐
│  Level 1: API-Only Verification (No Browser)               │
│  ───────────────────────────────────────────────            │
│  curl + jq for JSON responses                              │
│  Server health, sessions, AI status checks                 │
├─────────────────────────────────────────────────────────────┤
│  Level 2: Playwright CLI (Direct, without MCP)             │
│  ───────────────────────────────────────────────            │
│  npx playwright screenshot                                  │
│  Bypasses MCP browser management                           │
├─────────────────────────────────────────────────────────────┤
│  Level 3: Alternative Screenshot Tools                      │
│  ───────────────────────────────────────────────            │
│  wkhtmltoimage, cutycapt, gnome-screenshot                 │
├─────────────────────────────────────────────────────────────┤
│  Level 4: Text-Based Report                                │
│  ───────────────────────────────────────────────            │
│  HTML source capture (first 500 lines)                     │
│  curl output to .txt file                                  │
└─────────────────────────────────────────────────────────────┘
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VISUAL_VERIFY_BASE_URL` | `http://localhost:6260` | Dashboard base URL |
| `VISUAL_VERIFY_SCREENSHOT_DIR` | `.playwright-mcp` | Screenshot save directory |
| `VISUAL_VERIFY_TIMEOUT` | `5` | Request timeout in seconds |

---

## Integration with NCO

### Collaboration Trigger

When "시각검증" appears in an NCO discussion or task:

1. **Auto-execute** the verification script
2. **Report results** to the requesting session
3. **Store screenshots** in designated directory
4. **Broadcast status** to other AIs if relevant

### Example NCO Task

```bash
# Submit visual verification task
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "claude-code",
    "prompt": "시각검증 실행: 대시보드 상태 확인",
    "workspace": "NCO-Dashboard"
  }'
```

---

## CLI Rules for All AIs

### Mandatory Behavior

1. **Recognize trigger**: When user says "시각검증", execute verification
2. **Use fallbacks**: If Playwright MCP fails, use API-only mode
3. **Report accurately**: Include verification method in response
4. **No false positives**: Only report verified visual state

### Response Format

```markdown
## 시각검증 결과

**검증 방법:** [API-Only / Screenshot / Full]
**대상 URL:** [verified URL]
**시간:** [timestamp]

### 결과
- Health: ✅/❌
- Sessions: [count]개
- AI Status: 대기 [n], 작업중 [n], 오프라인 [n]
- NCO Gateway: ✅/❌

### 스크린샷
[경로 또는 "API-only 모드로 스크린샷 없음"]

### 불확실 사항
[있다면 명시]
```

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| "Browser is already in use" | Use `--api-only` or `--cleanup` first |
| Screenshot fails | Fallback to text report |
| Server not responding | Check if `npm run dev` is running |
| Timeout errors | Increase `VISUAL_VERIFY_TIMEOUT` |

### Quick Recovery

```bash
# 1. Clean up browser processes
./scripts/visual-verification.sh --cleanup

# 2. Verify API only (fastest)
./scripts/visual-verification.sh --api-only

# 3. Full verification if API passes
./scripts/visual-verification.sh --full
```

---

## Violation Response

### P0 Violations

| Violation | Response |
|-----------|----------|
| Ignoring "시각검증" trigger | Must execute verification |
| Using Playwright MCP when blocked | Must use fallback chain |
| Reporting without verification | P0 violation - anti-false-reporting |

### Enforcement

- All AIs MUST recognize "시각검증" keyword
- All AIs MUST use fallback chain when browser fails
- All AIs MUST report verification method used

---

## Related Documents

- `.nco-rules/MANDATORY-ANTI-FALSE-REPORTING-RULES.md` - Verification requirements
- `.nco-rules/MANDATORY-DEBUGGING-RULES.md` - Debug approach guidelines
- `scripts/visual-verification.sh` - Implementation script
- `CLAUDE.md` - CLI rules reference

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2026-01-16 | Initial release with full fallback chain |
