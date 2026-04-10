---
description: NCO 엔진 로그 조회
---

View NCO logs from /opt/neural-cli-orchestrator/logs/

```bash
# Recent logs

## 사용 예시

```bash
# 그냥 실행 - NCO 엔진 로그를 표시합니다
/nco-logs
```

> **옵션 없음** - /opt/neural-cli-orchestrator/logs/ 경로의 최신 로그를 조회합니다.

tail -50 /opt/neural-cli-orchestrator/logs/combined.log

# Errors only
tail -30 /opt/neural-cli-orchestrator/logs/error.log

# Real-time
tail -f /opt/neural-cli-orchestrator/logs/combined.log
```
