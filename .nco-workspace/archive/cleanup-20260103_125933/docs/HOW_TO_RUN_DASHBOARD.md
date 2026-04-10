# 대시보드 실행 방법

## ✅ 현재 상태

대시보드가 **실행 중**입니다!

## 실행 확인

### 1. 프로세스 확인
```bash
ps aux | grep vite
```

### 2. 포트 확인
```bash
curl http://localhost:6260
```

### 3. 브라우저 접속
**http://localhost:6260**

## 실행 방법

### 방법 1: 포그라운드 실행 (권장)
```bash
cd /mnt/d/NCO-Dashboard
npm run dev
```

### 방법 2: 백그라운드 실행
```bash
cd /mnt/d/NCO-Dashboard
nohup npm run dev > dashboard.log 2>&1 &
```

로그 확인:
```bash
tail -f dashboard.log
```

## Rate Limit 감지 기능

✅ 수정 완료:
- Task의 `response` 필드에서 rate limit 메시지 자동 감지
- Claude Code "Limit reached" 메시지 감지 가능
- 대시보드에 자동 표시

## 문제 해결

만약 실행이 안 되면:
1. 기존 프로세스 종료: `pkill -f vite`
2. 캐시 삭제: `rm -rf node_modules/.vite`
3. 다시 실행: `npm run dev`
