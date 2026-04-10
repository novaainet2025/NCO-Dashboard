# NCO 이슈 로거 슬래시 명령어


## 사용 예시

```bash
# 필수: 이슈 설명을 입력합니다
/nco-issue "WebSocket 연결이 간헐적으로 끊김"

# 심각도를 지정할 수 있습니다
/nco-issue high "로그인 API가 500 에러를 반환"
/nco-issue critical "데이터베이스 연결 완전 실패"
/nco-issue low "UI 정렬이 약간 어긋남"
```

> **필수 인자: 이슈 설명(문자열), 옵션: 심각도** - 심각도(low/medium/high/critical)를 앞에 붙일 수 있습니다. 생략하면 medium입니다.

이슈를 NCO Dashboard Issue Log에 기록합니다.

## Usage

```
/nco-issue [severity] [title] [description]
```

## Parameters

- `severity`: low | medium | high | critical (default: medium)
- `title`: 이슈 제목
- `description`: 상세 설명

## Examples

```
/nco-issue high "API Timeout" "Chat API가 30초 이상 응답하지 않음"
/nco-issue critical "Daemon Crash" "Gemini daemon이 반복적으로 크래시됨"
/nco-issue low "Performance Tip" "Broadcast 모드에서는 3개 이상의 AI 동시 요청이 효율적"
```

## Auto-trigger Conditions

다음 패턴 감지 시 자동으로 이슈 로깅:

- `quota_exceeded`, `rate_limit`, `429` → Rate Limit (medium)
- `task failed`, `execution failed` → Task Failure (high)
- `connection refused`, `timeout`, `5xx` → Network Error (high)
- `daemon crash`, `SIGKILL` → Daemon Crash (critical)

## API Endpoint

```bash
curl -X POST http://localhost:6260/api/issue-log \
  -H "Content-Type: application/json" \
  -d '{
    "title": "$title",
    "description": "$description",
    "severity": "$severity",
    "category": "general",
    "reporter": "claude-code"
  }'
```

## View Issues

대시보드에서 확인: http://localhost:6260/monitoring?tab=issues
