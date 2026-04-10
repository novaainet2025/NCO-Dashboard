# UI 중앙화 마이그레이션 계획

**작성일**: 2025-12-24
**상태**: 진행 중

---

## 1. 현황 분석

### 1.1 다국어 (i18n) 현황
| 항목 | 수량 |
|------|------|
| i18n 미적용 페이지 | 29개 |
| i18n 적용 페이지 | 32개 |
| 번역 키 수 | 1,025+ |
| 지원 언어 | 영어, 한국어 |

### 1.2 테마 현황
| 항목 | 수량 |
|------|------|
| 하드코딩된 다크 색상 파일 | 104개 |
| 하드코딩된 라이트 색상 파일 | 50개 |
| CSS 변수 사용 파일 | 다수 (OK) |

---

## 2. 색상 마이그레이션 매핑

### 2.1 배경색 (Background)
| 하드코딩 | CSS 변수 대체 |
|----------|---------------|
| `bg-gray-900` | `bg-background` |
| `bg-gray-800` | `bg-card` 또는 `bg-muted` |
| `bg-gray-700` | `bg-muted` |
| `bg-white` | `bg-background` (라이트에서) |
| `bg-slate-900` | `bg-background` |
| `bg-slate-800` | `bg-card` |

### 2.2 텍스트색 (Text)
| 하드코딩 | CSS 변수 대체 |
|----------|---------------|
| `text-gray-100` | `text-foreground` |
| `text-gray-200` | `text-foreground` |
| `text-gray-300` | `text-muted-foreground` |
| `text-gray-400` | `text-muted-foreground` |
| `text-gray-500` | `text-muted-foreground` |
| `text-white` | `text-foreground` |
| `text-black` | `text-foreground` |

### 2.3 테두리색 (Border)
| 하드코딩 | CSS 변수 대체 |
|----------|---------------|
| `border-gray-700` | `border-border` |
| `border-gray-600` | `border-border` |
| `border-gray-200` | `border-border` |

### 2.4 dark: 접두사 패턴
일부 컴포넌트는 라이트/다크 모두 지원해야 함:
```
bg-white dark:bg-gray-900  →  bg-background
bg-gray-100 dark:bg-gray-800  →  bg-muted
text-gray-900 dark:text-gray-100  →  text-foreground
```

---

## 3. 우선순위별 수정 목록

### P0: 핵심 레이아웃 (즉시 수정)
1. `src/components/layout/MainLayout.tsx`
2. `src/components/layout/Header.tsx`
3. `src/components/layout/Sidebar.tsx`
4. `src/App.tsx`

### P1: 메인 페이지 (높은 우선순위)
1. `src/pages/DashboardPage.tsx`
2. `src/pages/TaskManagerPage.tsx`
3. `src/pages/FileTreePage.tsx`
4. `src/pages/AISettingsPage.tsx`
5. `src/pages/MCPManagement.tsx`

### P2: 채팅 관련 (중간 우선순위)
1. `src/components/chat/*.tsx` (전체)
2. `src/components/collaboration/*.tsx`

### P3: 모니터링/분석 (낮은 우선순위)
1. `src/pages/HealthMonitoringPage.tsx`
2. `src/pages/EventMonitoringPage.tsx`
3. `src/components/analyzer/*.tsx`

---

## 4. 다국어 마이그레이션

### 4.1 i18n 미적용 페이지 목록
```
src/pages/AIPersonasDashboard.tsx
src/pages/AISettingsPage.tsx
src/pages/CheckpointsPage.tsx
src/pages/CollaborationPage.tsx
src/pages/DaemonTasksPage.tsx
src/pages/EventMonitoringPage.tsx
src/pages/HealthMonitoringPage.tsx
src/pages/HistoryLearningPage.tsx
src/pages/IssueLogPage.tsx
src/pages/MatrixViewPage.tsx
src/pages/MessageMonitorPage.tsx
src/pages/N8nControlDashboard.tsx
src/pages/N8nIntegrationPage.tsx
src/pages/PersonaManagementPage.tsx
src/pages/RateLimitAnalyticsPage.tsx
src/pages/RecoveryDashboard.tsx
src/pages/SecurityDashboard.tsx
src/pages/SelfEvolvingPage.tsx
src/pages/SkillsManagement.tsx
src/pages/SkillsMarketplace.tsx
src/pages/StreamingMarketplacePage.tsx
src/pages/TaskManagerPage.tsx
src/pages/TaskMasterAIPage.tsx
src/pages/TaskMasterTestRunner.tsx
src/pages/ToolUsagePage.tsx
src/pages/WebDownloaderPage.tsx
src/pages/WorkflowEditorPage.tsx
src/pages/WorkspaceAnalyzerPage.tsx
src/pages/WorkspaceTest.tsx
```

### 4.2 i18n 적용 방법
1. 파일 상단에 import 추가:
   ```typescript
   import { useTranslation } from '@/lib/i18n';
   ```

2. 컴포넌트 내부에서 훅 사용:
   ```typescript
   const { t } = useTranslation();
   ```

3. 하드코딩된 텍스트를 번역 키로 대체:
   ```typescript
   // Before
   <h1>Dashboard</h1>

   // After
   <h1>{t('nav.dashboard')}</h1>
   ```

4. 필요시 번역 키 추가 (src/lib/i18n/index.ts)

---

## 5. 자동화 스크립트

### 5.1 색상 마이그레이션 스크립트
```bash
# bg-gray-900 → bg-background
find src -name "*.tsx" -exec sed -i 's/bg-gray-900/bg-background/g' {} \;

# text-gray-100 → text-foreground
find src -name "*.tsx" -exec sed -i 's/text-gray-100/text-foreground/g' {} \;
```

### 5.2 검증 스크립트
```bash
# 하드코딩된 색상 검색
grep -r "bg-gray-\|text-gray-" src/ --include="*.tsx"
```

---

## 6. 테스트 계획

### 6.1 시각적 테스트
- [ ] 라이트 모드에서 모든 페이지 확인
- [ ] 다크 모드에서 모든 페이지 확인
- [ ] 영어 모드에서 모든 페이지 확인
- [ ] 한국어 모드에서 모든 페이지 확인

### 6.2 Playwright E2E 테스트
```bash
npx playwright test tests/e2e/i18n-visual-test.spec.ts
npx playwright test tests/e2e/theme-visual-test.spec.ts
```

---

## 7. 진행 상황

| 단계 | 상태 | 완료일 |
|------|------|--------|
| 분석 | ✅ 완료 | 2025-12-24 |
| 계획 수립 | ✅ 완료 | 2025-12-24 |
| P0 수정 | 🔄 진행 중 | - |
| P1 수정 | ⏳ 대기 | - |
| P2 수정 | ⏳ 대기 | - |
| P3 수정 | ⏳ 대기 | - |
| 테스트 | ⏳ 대기 | - |

---

**최종 수정**: 2025-12-24
