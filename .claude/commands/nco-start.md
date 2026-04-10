---
description: NCO 풀스택 시작 (Redis + n8n + 백엔드 + 대시보드)
---

## 사용 예시

```bash
# 그냥 실행 - NCO 풀스택(Redis + 백엔드 + 대시보드)을 시작합니다
/nco-start
```

> **옵션 없음** - 추가 인자 없이 실행하면 전체 스택이 순서대로 시작됩니다.



Start the complete NCO system with a single command:

```bash
cd /mnt/d/NCO-Dashboard
./scripts/start-nco.sh
```

This script automatically:
1. Starts Redis (if not running) with AOF persistence
2. Starts n8n workflow engine (Docker)
3. Starts NCO Backend via PM2 (API Gateway + Workers)
4. Waits for health check to pass
5. Starts Dashboard dev server
6. Verifies all services are responding

**Options:**
```bash
./scripts/start-nco.sh                  # Full stack (Redis + n8n + Backend + Dashboard)
./scripts/start-nco.sh --backend-only   # Redis + Backend only
./scripts/start-nco.sh --dashboard-only # Dashboard only
./scripts/start-nco.sh --no-n8n         # Full stack without n8n
```

**npm scripts:**
```bash
npm run nco:start     # Full stack
npm run nco:backend   # Backend only
npm run nco:stop      # Stop all
npm run nco:restart   # Restart all
npm run nco:status    # Check status
```

**Services after startup:**
- NCO API Gateway: http://localhost:6200
- NCO WebSocket: ws://localhost:6201
- Dashboard: http://localhost:6260
- n8n Workflow: http://localhost:5678
- Redis: localhost:6379
