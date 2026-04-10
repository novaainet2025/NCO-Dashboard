# Security Dashboard 미해결 취약점 UI 개발 계획

## 배경
- Overview 탭에 "미해결 11개"가 표시되지만, 이 항목들을 조회하거나 해결하는 UI가 없음
- 사용자가 어떤 취약점이 미해결인지 확인할 수 없음
- 해결/무시 처리 기능이 없음

## 개발 목표
1. 미해결 취약점 목록을 볼 수 있는 UI 추가
2. 개별 취약점 해결/무시 기능 추가
3. 일괄 해결 기능 추가

## 작업 분할 (병렬 실행 가능)

### Task 1: OpenFindingsPanel 컴포넌트 (UI)
- 위치: `src/components/security/OpenFindingsPanel.tsx`
- 기능:
  - 미해결 취약점 목록 표시
  - 심각도별 필터링
  - 개별 해결/무시 버튼
  - 일괄 처리 체크박스
- 담당 AI: Claude Code 또는 Cursor Agent

### Task 2: API 연동 훅 (Frontend Logic)
- 위치: `src/hooks/useSecurityFindings.ts`
- 기능:
  - GET /api/security/findings?status=open 호출
  - POST /api/security/workflow (개별 해결)
  - POST /api/security/batch-fix-vulns (일괄 해결)
  - 상태 관리 및 캐싱
- 담당 AI: Codex 또는 Gemini

### Task 3: Overview 탭 통합 (Integration)
- 위치: `src/pages/SecurityDashboard.tsx`
- 기능:
  - OverviewTab에 OpenFindingsPanel 추가
  - "미해결" 클릭 시 패널 토글
  - 해결 후 자동 새로고침
- 담당 AI: Copilot 또는 Ollama

### Task 4: 스타일 및 UX 개선
- Tailwind CSS 스타일링
- 애니메이션 효과
- 반응형 디자인
- 담당 AI: 병렬 리뷰

## API 엔드포인트 (이미 존재)
- `GET /api/security/findings?status=open` - 미해결 목록
- `POST /api/security/workflow` - 개별 처리
- `POST /api/security/batch-fix-vulns` - 일괄 처리

## 예상 결과물
```
Overview 탭
├── 보안 점수
├── 통계 카드
├── 수정 현황
│   └── [미해결 11개] ← 클릭 가능
│       └── OpenFindingsPanel (확장)
│           ├── 필터 (심각도)
│           ├── 체크박스 (일괄 선택)
│           ├── 취약점 목록
│           │   ├── 제목, 심각도
│           │   └── [해결] [무시] 버튼
│           └── [선택 항목 일괄 해결] 버튼
└── 권장 사항
```

## 실행 방식
- Task Master로 4개 작업 생성
- 병렬로 AI 할당하여 실행
- 완료 후 통합 및 테스트
