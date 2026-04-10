---
description: 모든 NCO 서비스 중지 (대시보드 + 백엔드 + n8n + Redis 선택적)
---

## 사용 예시

```bash
# 그냥 실행 - 모든 NCO 서비스를 중지합니다
/nco-stop
```

> **옵션 없음** - 대시보드, 백엔드, n8n을 중지합니다. Redis는 선택적으로 유지됩니다.



Stop the NCO system:

```bash
cd /mnt/d/NCO-Dashboard
./scripts/stop-nco.sh
```

This stops:
1. Dashboard (port 6260)
2. NCO Backend PM2 processes
3. n8n Docker container (port 5678)

**Options:**
```bash
./scripts/stop-nco.sh                   # Stop all services (including n8n)
./scripts/stop-nco.sh --keep-n8n        # Stop all except n8n
./scripts/stop-nco.sh --all             # Stop all including Redis
```

**npm script:**
```bash
npm run nco:stop
```
