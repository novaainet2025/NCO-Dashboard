---
description: NCO 대시보드 개발 서버 시작
---

## 사용 예시

```bash
# 그냥 실행 - 개발 서버(localhost:6260)를 시작합니다
/nco-dashboard
```

> **옵션 없음** - `npm run dev`를 실행하여 대시보드 개발 서버를 시작합니다.



Start the NCO Dashboard development server:

```bash
cd /mnt/d/NCO-Dashboard
npm run dev
```

Dashboard will be available at http://localhost:6260

Vite proxies:
- `/api/*` → `http://localhost:6200` (NCO Engine)
- `/nco-ws` → `ws://localhost:6201` (WebSocket)
