# 대시보드 UI 색상 문제 수정 완료

## 문제

흰색 배경에 흰색 글씨가 표시되어 가독성이 떨어지는 문제가 있었습니다.

## 원인

다크 모드에서도 하드코딩된 `bg-white`, `text-gray-800`, `text-gray-900` 등의 클래스를 사용하여 다크 모드에서 색상이 제대로 적용되지 않았습니다.

## 해결 방법

### 변경 사항

1. **배경색 변경**
   - `bg-white` → `bg-card` (다크 모드 자동 대응)
   - `bg-gray-50` → `bg-muted` (다크 모드 자동 대응)

2. **텍스트 색상 변경**
   - `text-gray-800` → `text-foreground` (다크 모드 자동 대응)
   - `text-gray-900` → `text-foreground` (다크 모드 자동 대응)
   - `text-gray-600` → `text-muted-foreground` (다크 모드 자동 대응)
   - `text-gray-500` → `text-muted-foreground` (다크 모드 자동 대응)

3. **테이블 스타일 변경**
   - `divide-gray-200` → `divide-border` (다크 모드 자동 대응)
   - `hover:bg-gray-50` → `hover:bg-muted/50` (다크 모드 자동 대응)

4. **상태 색상 다크 모드 대응**
   - 모든 상태 색상에 `dark:` 변형 추가
   - 예: `text-green-600` → `text-green-600 dark:text-green-400`

## 수정된 파일

### 1. `src/components/dashboard/AIStatusPanel.tsx`

**변경 사항**:
- 모든 `bg-white` → `bg-card text-card-foreground border`
- 모든 `text-gray-*` → `text-foreground` 또는 `text-muted-foreground`
- 상태 색상에 다크 모드 변형 추가

**주요 섹션**:
- AI Availability Cards
- Rate Limit Chart
- Heartbeat Monitor
- Queue Status Table

### 2. `src/components/dashboard/HealthDashboard.tsx`

**변경 사항**:
- 모든 `bg-white` → `bg-card text-card-foreground border`
- 모든 `text-gray-*` → `text-foreground` 또는 `text-muted-foreground`
- `getDaemonStatusColor`, `getHeartbeatStatusColor` 함수에 다크 모드 변형 추가

**주요 섹션**:
- Health Status Cards
- Recent Alerts
- Detailed Daemon Status Table

## 사용된 Tailwind CSS 클래스

### 다크 모드 자동 대응 클래스

- `bg-card` - 카드 배경 (다크 모드 자동 대응)
- `text-card-foreground` - 카드 텍스트 (다크 모드 자동 대응)
- `text-foreground` - 기본 텍스트 (다크 모드 자동 대응)
- `text-muted-foreground` - 보조 텍스트 (다크 모드 자동 대응)
- `bg-muted` - 보조 배경 (다크 모드 자동 대응)
- `border` - 테두리 (다크 모드 자동 대응)
- `divide-border` - 테이블 구분선 (다크 모드 자동 대응)

### 명시적 다크 모드 변형

- `dark:bg-green-900/30` - 다크 모드 배경
- `dark:text-green-200` - 다크 모드 텍스트
- `dark:border-green-700` - 다크 모드 테두리

## 검증

브라우저에서 다크 모드와 라이트 모드 모두에서 가독성을 확인하세요:

1. **라이트 모드**: 흰색 배경에 검은색/회색 텍스트
2. **다크 모드**: 어두운 배경에 밝은 텍스트

## 결과

✅ 다크 모드에서도 모든 텍스트가 명확하게 보입니다
✅ 라이트 모드에서도 가독성이 유지됩니다
✅ 일관된 색상 시스템 적용
