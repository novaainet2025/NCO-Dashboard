# 보안 대시보드 미해결 취약점 UI 개발 계획

## 📋 개요

보안 대시보드의 Overview 탭에 **미해결 취약점(Open Findings) 패널**을 추가하여 사용자가 현재 해결되지 않은 보안 취약점을 한눈에 확인하고 관리할 수 있도록 합니다.

## 🎯 목표

- Overview 탭에 미해결 취약점 목록 표시
- 심각도별 필터링 및 정렬 기능
- 각 취약점의 상세 정보 확인 및 수정 액션 제공
- 기존 SecurityDashboard 디자인 시스템과 일관성 유지

## 📦 작업 분할

### 작업 1: OpenFindingsPanel 컴포넌트 개발
**담당 AI: Claude Code**  
**우선순위: 높음**  
**예상 시간: 2-3시간**

**작업 내용:**
- `src/components/security/OpenFindingsPanel.tsx` 생성
- 미해결 취약점 목록 표시 UI 구현
- 취약점 카드 컴포넌트 (제목, 심각도, 카테고리, 위치, 설명)
- 필터링 UI (심각도, 카테고리)
- 정렬 기능 (심각도, 감지일시)
- 페이징 또는 가상 스크롤 (대량 데이터 처리)

**기술 요구사항:**
- TypeScript + React 19
- Tailwind CSS (기존 SecurityDashboard 스타일 일관성)
- lucide-react 아이콘
- 기존 `VulnerabilityCard` 컴포넌트 패턴 참고

**참고 파일:**
- `src/pages/SecurityDashboard.tsx` (VulnerabilityCard 컴포넌트)
- `src/components/security/` (기존 보안 컴포넌트들)

**API 인터페이스 (예상):**
```typescript
interface OpenFindingsPanelProps {
  findings: VulnerabilityFinding[];
  isLoading?: boolean;
  onFix?: (findingId: string) => void;
  onViewDetail?: (findingId: string) => void;
  filters?: {
    severity?: SecuritySeverity[];
    category?: VulnerabilityCategory[];
  };
}
```

**체크리스트:**
- [ ] 컴포넌트 파일 생성 및 기본 구조
- [ ] 취약점 카드 UI 구현
- [ ] 필터링 UI (심각도, 카테고리 드롭다운)
- [ ] 정렬 기능 구현
- [ ] 로딩 상태 처리
- [ ] 빈 상태 처리 (취약점 없을 때)
- [ ] 반응형 디자인 (모바일/태블릿/데스크톱)
- [ ] 접근성 (ARIA 라벨, 키보드 네비게이션)

---

### 작업 2: useSecurityFindings 훅 개발
**담당 AI: Codex**  
**우선순위: 높음**  
**예상 시간: 1-2시간**

**작업 내용:**
- `src/hooks/useSecurityFindings.ts` 생성
- `/api/security/findings?status=open` API 호출
- 필터링 및 정렬 로직
- 자동 새로고침 (폴링 또는 SSE)
- 에러 처리 및 로딩 상태 관리

**기술 요구사항:**
- React Query (TanStack Query) 활용 권장
- 기존 `useSecurity` 훅 패턴 참고
- TypeScript 타입 안전성

**참고 파일:**
- `src/hooks/useSecurity.ts`
- `src/lib/security/security-service.ts` (getFindings 메서드)

**API 엔드포인트:**
```
GET /api/security/findings?status=open&severity=critical,high&category=code,configuration
```

**반환 타입:**
```typescript
interface UseSecurityFindingsReturn {
  findings: VulnerabilityFinding[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  filters: {
    severity: SecuritySeverity[];
    category: VulnerabilityCategory[];
  };
  setFilters: (filters: Partial<Filters>) => void;
  sortBy: 'severity' | 'detectedAt' | 'category';
  setSortBy: (sortBy: SortOption) => void;
}
```

**체크리스트:**
- [ ] 훅 파일 생성 및 기본 구조
- [ ] API 호출 로직 (React Query 사용)
- [ ] 필터링 로직 구현
- [ ] 정렬 로직 구현
- [ ] 자동 새로고침 (옵션: 30초 간격)
- [ ] 에러 처리
- [ ] 타입 정의 완료
- [ ] 기존 useSecurity와의 통합 고려

---

### 작업 3: Overview 탭 통합
**담당 AI: Cursor Agent**  
**우선순위: 중간**  
**예상 시간: 1-2시간**  
**의존성: 작업 1, 2 완료 필요**

**작업 내용:**
- `OverviewTab` 컴포넌트에 `OpenFindingsPanel` 통합
- `useSecurityFindings` 훅 연결
- 기존 Overview 레이아웃과 조화로운 배치
- 취약점 수정 액션 연동 (기존 fix 기능 활용)

**기술 요구사항:**
- 기존 `OverviewTab` 구조 유지
- 미해결 취약점 섹션을 "수정 현황" 아래 또는 별도 섹션으로 배치
- 기존 `applyFix` 함수와 연동

**참고 파일:**
- `src/pages/SecurityDashboard.tsx` (OverviewTab, 290-432줄)
- `src/pages/SecurityDashboard.tsx` (applyFix 함수, 1379-1403줄)

**통합 위치:**
```typescript
// OverviewTab 내부, "Recent Fixes" 섹션 아래에 추가
{/* Open Findings Panel */}
<OpenFindingsPanel
  findings={openFindings}
  isLoading={isLoadingFindings}
  onFix={handleFixFinding}
  onViewDetail={handleViewDetail}
/>
```

**체크리스트:**
- [ ] OpenFindingsPanel import 및 통합
- [ ] useSecurityFindings 훅 연결
- [ ] 레이아웃 배치 (기존 섹션과 조화)
- [ ] 취약점 수정 액션 연동
- [ ] 상세 보기 모달 연동 (선택사항)
- [ ] 새로고침 시 findings도 함께 갱신
- [ ] 반응형 레이아웃 확인

---

### 작업 4: 스타일/UX 개선
**담당 AI: Gemini**  
**우선순위: 낮음**  
**예상 시간: 1시간**  
**의존성: 작업 1, 2, 3 완료 필요**

**작업 내용:**
- 디자인 일관성 검토 및 개선
- 애니메이션 및 트랜지션 추가
- 사용자 경험 개선 (툴팁, 배지, 상태 표시)
- 접근성 향상
- 다크 모드 대응 확인

**기술 요구사항:**
- Tailwind CSS 유틸리티 클래스
- Framer Motion (선택사항, 기존 프로젝트 사용 여부 확인)
- 기존 SecurityDashboard 디자인 시스템 준수

**개선 항목:**
- 취약점 카드 호버 효과
- 심각도별 색상 일관성 (기존 SEVERITY_COLORS 활용)
- 로딩 스켈레톤 UI
- 빈 상태 일러스트/메시지
- 필터/정렬 UI 개선
- 모바일 터치 제스처 (스와이프 등)

**체크리스트:**
- [ ] 디자인 일관성 검토
- [ ] 애니메이션 추가 (페이드인, 슬라이드 등)
- [ ] 툴팁 및 도움말 추가
- [ ] 접근성 검토 (키보드 네비게이션, 스크린 리더)
- [ ] 다크 모드 테스트
- [ ] 모바일 반응형 최적화
- [ ] 성능 최적화 (가상 스크롤, 메모이제이션)

---

## 🔄 작업 순서 및 의존성

```
작업 1 (컴포넌트) ──┐
                    ├──> 작업 3 (통합) ──> 작업 4 (스타일/UX)
작업 2 (훅) ───────┘
```

**권장 순서:**
1. **병렬 진행**: 작업 1 (Claude Code) + 작업 2 (Codex) 동시 시작
2. **통합**: 작업 1, 2 완료 후 작업 3 (Cursor Agent) 시작
3. **마무리**: 작업 3 완료 후 작업 4 (Gemini) 시작

---

## 📊 API 스펙

### GET /api/security/findings

**Query Parameters:**
- `status` (optional): `open` | `fixed` | `all` (default: `all`)
- `severity` (optional): 쉼표로 구분된 심각도 목록 (`critical,high,medium`)
- `category` (optional): 쉼표로 구분된 카테고리 목록 (`code,configuration`)

**Response:**
```json
{
  "success": true,
  "findings": [
    {
      "id": "finding-123",
      "title": "Console Log in Code",
      "severity": "low",
      "category": "configuration",
      "status": "open",
      "description": "프로덕션 코드에 콘솔 로그가 남아있음",
      "location": "vite-security-plugin.ts:2480",
      "evidence": "console.log(...)",
      "detectedAt": 1765253954020,
      "fixedAt": null,
      "fixSuggestion": "console.log 제거 또는 logger로 교체"
    }
  ],
  "total": 42,
  "open": 15,
  "fixed": 27
}
```

---

## 🎨 디자인 가이드라인

### 색상 시스템 (기존 유지)
```typescript
const SEVERITY_COLORS = {
  critical: 'bg-red-500/20 text-red-400 border-red-500/30',
  high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  info: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
};
```

### 레이아웃
- 기존 Overview 탭의 그리드 레이아웃 유지
- OpenFindingsPanel은 전체 너비 또는 2열 그리드 내 배치
- 모바일: 세로 스택 레이아웃

### 타이포그래피
- 제목: `text-2xl font-bold`
- 부제목: `text-muted-foreground`
- 본문: `text-sm`

---

## ✅ 완료 기준

### 작업 1 완료 기준
- [ ] OpenFindingsPanel 컴포넌트가 독립적으로 렌더링 가능
- [ ] 필터링 및 정렬 기능 동작
- [ ] 반응형 디자인 적용
- [ ] TypeScript 타입 에러 없음

### 작업 2 완료 기준
- [ ] useSecurityFindings 훅이 API에서 데이터 로드
- [ ] 필터링 및 정렬 로직 동작
- [ ] 에러 처리 및 로딩 상태 관리
- [ ] 기존 코드와 타입 호환

### 작업 3 완료 기준
- [ ] Overview 탭에 OpenFindingsPanel 통합 완료
- [ ] 취약점 수정 액션 연동
- [ ] 새로고침 시 데이터 갱신
- [ ] 기존 기능에 영향 없음

### 작업 4 완료 기준
- [ ] 디자인 일관성 확인 완료
- [ ] 애니메이션 및 UX 개선 적용
- [ ] 접근성 검토 완료
- [ ] 모든 화면 크기에서 정상 동작

---

## 🧪 테스트 계획

### 단위 테스트
- OpenFindingsPanel 렌더링 테스트
- useSecurityFindings 훅 로직 테스트
- 필터링/정렬 로직 테스트

### 통합 테스트
- Overview 탭 통합 테스트
- API 연동 테스트
- 취약점 수정 플로우 테스트

### E2E 테스트 (Playwright)
- 미해결 취약점 목록 표시 확인
- 필터링 동작 확인
- 취약점 수정 버튼 클릭 플로우

---

## 📝 참고 사항

1. **기존 코드 패턴 준수**: SecurityDashboard의 기존 컴포넌트 패턴을 최대한 따를 것
2. **타입 안전성**: 모든 타입은 `src/lib/security/index.ts`에서 import
3. **성능**: 대량 데이터 처리를 위해 가상 스크롤 또는 페이징 고려
4. **에러 처리**: 네트워크 오류, API 오류 등 모든 에러 케이스 처리
5. **국제화**: 하드코딩된 텍스트는 i18n 시스템 활용 (선택사항)

---

## 🚀 시작하기

각 AI는 담당 작업을 시작하기 전에:
1. 관련 파일 읽기 및 구조 이해
2. 기존 코드 패턴 분석
3. 작업 체크리스트 확인
4. 개발 시작

**작업 완료 후:**
- PR 생성 또는 작업 완료 알림
- 다른 작업과의 통합 지점 확인
- 테스트 실행 및 버그 수정

---

**작성일**: 2025-01-28  
**작성자**: Claude Code (계획 수립)  
**상태**: 계획 완료, 작업 대기 중
