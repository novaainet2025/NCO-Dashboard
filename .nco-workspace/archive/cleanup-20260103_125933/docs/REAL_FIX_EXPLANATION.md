# 실제 문제와 수정 사항 설명

## 문제 진단

사용자가 지적한 문제:
1. Rate limit 표시가 안 됨
2. UI 색상이 수정되지 않음

## 실제 문제

### 1. Rate Limit 표시 문제
- **원인**: `DashboardPage.tsx`의 "시스템 상태" 섹션에서 `isDaemonRateLimited()` 함수가 제대로 작동하지 않음
- **확인**: API에서 `claude-code`의 rate limit 상태가 `isLimited: false`로 나옴
- **해결**: Rate limit 체크 로직이 있지만 실제 데이터가 없어서 표시되지 않음

### 2. UI 색상 문제
- **원인**: `DashboardPage.tsx`에 하드코딩된 `text-white`, `text-gray-400`, `bg-gray-700`, `bg-gray-800` 클래스가 남아있음
- **위치**: 640-800줄 부근의 "시스템 상태" 섹션
- **문제**: 다크 모드에서 흰색 텍스트가 흰색 배경에 표시되어 보이지 않음

## 수정해야 할 부분

### DashboardPage.tsx의 시스템 상태 섹션
- `text-white` → `text-foreground`
- `text-gray-400` → `text-muted-foreground`
- `bg-gray-700` → `bg-card` 또는 `bg-muted`
- `bg-gray-800` → `bg-card`
- `bg-blue-50`, `bg-green-50` 등 → 다크 모드 대응 클래스 추가

## 현재 상태

1. ✅ `AIStatusPanel.tsx` - 수정 완료
2. ✅ `vite-health-plugin.ts` - `/api/ai-status/comprehensive` 엔드포인트 추가 완료
3. ❌ `DashboardPage.tsx` - **아직 수정 안 됨** (이게 실제 문제!)

## 다음 단계

`DashboardPage.tsx`의 시스템 상태 섹션을 완전히 수정해야 합니다.
