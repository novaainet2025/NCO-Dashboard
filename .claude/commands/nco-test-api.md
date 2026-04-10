---
description: NCO API 엔드포인트 테스트
---

Test all critical NCO API endpoints:

```bash
# Health check

## 사용 예시

```bash
# 그냥 실행 - 모든 NCO API 엔드포인트를 테스트합니다
/nco-test-api
```

> **옵션 없음** - health, AI 목록, 데몬, 큐, 스킬, 태스크 등 주요 엔드포인트를 자동으로 테스트합니다.

curl -s http://localhost:6200/health

# AI list
curl -s http://localhost:6200/api/chat/ais

# Daemon list
curl -s http://localhost:6200/api/daemons

# Queue status
curl -s http://localhost:6200/api/monitor/queues

# Skills list
curl -s http://localhost:6200/api/skills

# Task list
curl -s http://localhost:6200/api/task-master/tasks
```

Run all tests and report:
1. Passing endpoints (with response time)
2. Failing endpoints (with error details)
3. Overall health score
4. Recommendations for fixes
