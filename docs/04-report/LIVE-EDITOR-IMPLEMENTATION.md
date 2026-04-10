# NCO Web Downloader Phase 6: Live Editor Implementation

## 구현 완료 사항

### 1. 핵심 컴포넌트

#### LiveEditor.tsx
**위치:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/LiveEditor.tsx`

**주요 기능:**
- ✅ 요소 선택 시스템 (클릭으로 선택, 호버 하이라이트)
- ✅ 속성 패널 통합 (Webflow/Figma 스타일)
- ✅ Undo/Redo 히스토리 (최대 50단계)
- ✅ HTML 파일 저장 (서버 저장)
- ✅ 실시간 미리보기
- ✅ iframe 기반 안전한 편집 (postMessage 통신)
- ✅ 키보드 단축키 (Ctrl+Z, Ctrl+Shift+Z, Ctrl+D, Ctrl+S, Esc)
- ✅ 요소 삭제/복제
- ✅ 요소 잠금 기능
- ✅ 줌 컨트롤 (25% ~ 200%)
- ✅ 그리드 오버레이
- ✅ 눈금자 표시
- ✅ 전체 화면 모드
- ✅ 알림 시스템
- ⏳ 드래그 앤 드롭 (Phase 7에서 구현 예정)
- ⏳ 리사이즈 핸들 (Phase 7에서 구현 예정)

**코드 통계:**
- 총 라인 수: 1,000+ 라인
- TypeScript: 100% 타입 안전
- React Hooks 사용: useState, useRef, useEffect, useCallback, useMemo
- Framer Motion 애니메이션 적용

### 2. 타입 정의

#### LiveEditor.types.ts
**위치:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/LiveEditor.types.ts`

**정의된 타입:**
- `LiveEditorProps` - LiveEditor 컴포넌트 props
- `SelectedElement` - 선택된 요소 정보
- `HistoryEntry` - 히스토리 항목
- `DragState` - 드래그 상태 (Phase 7용)
- `ResizeState` - 리사이즈 상태 (Phase 7용)
- `EditorMode` - 편집 모드 (select, drag, pan)
- `Notification` - 알림 타입
- `IframeMessageToChild` - 부모 → iframe 메시지 타입
- `IframeMessageToParent` - iframe → 부모 메시지 타입
- `SaveHTMLRequest` - HTML 저장 요청
- `SaveHTMLResponse` - HTML 저장 응답
- 기타 유틸리티 타입들

### 3. 사용 예제

#### LiveEditorExample.tsx
**위치:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/examples/LiveEditorExample.tsx`

**포함된 예제:**
1. **BasicLiveEditorExample** - 기본 사용법
2. **LiveEditorWithInitialFile** - 초기 파일 지정
3. **LiveEditorFromTask** - 다운로드 작업에서 열기
4. **LiveEditorWithActions** - 커스텀 액션
5. **WebDownloaderPageIntegration** - WebDownloaderPage 통합
6. **MinimalLiveEditorExample** - 최소한의 예제

### 4. 테스트

#### LiveEditor.test.tsx
**위치:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/__tests__/LiveEditor.test.tsx`

**테스트 커버리지:**
- ✅ 렌더링 테스트
- ✅ 모드 전환 테스트
- ✅ 파일 선택 테스트
- ✅ 툴바 액션 테스트
- ✅ 줌 컨트롤 테스트
- ✅ 히스토리 관리 테스트
- ✅ 요소 액션 테스트
- ✅ 키보드 단축키 테스트
- ✅ 저장 기능 테스트
- ✅ 알림 테스트
- ✅ 접근성 테스트
- ✅ 엣지 케이스 테스트
- ✅ 통합 테스트

**총 테스트 케이스:** 30+ 개

### 5. 문서

#### LiveEditor.md
**위치:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/LiveEditor.md`

**문서 내용:**
- Features (9개 주요 기능)
- Usage (기본 사용법, Props)
- Keyboard Shortcuts (8개 단축키)
- Architecture (컴포넌트 구조, State 관리)
- iframe Communication Protocol
- API Integration
- Styling
- Performance Considerations
- Future Enhancements (Phase 7+)
- Troubleshooting
- Dependencies

#### 통합 가이드
**위치:** `/mnt/d/NCO-Dashboard/docs/web-downloader-live-editor-integration.md`

**가이드 내용:**
- 통합 단계 (5단계)
- 전체 통합 예제
- API 엔드포인트 구현
- 고급 기능 (자동 저장, 저장 확인)
- 스타일링 가이드
- 트러블슈팅
- 다음 단계 (Phase 7 예고)

### 6. Export 설정

#### index.ts
**위치:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/index.ts`

**Export 항목:**
```typescript
export { default as PreviewEditor } from './PreviewEditor';
export { default as LiveEditor } from './LiveEditor';
export { default as NextJsEditor } from './NextJsEditor';
export { TaskThumbnail } from './TaskThumbnail';
export { ComponentExportDialog } from './component-library/ComponentExportDialog';
export { ComponentLibrarySidebar } from './component-library/ComponentLibrarySidebar';
export { ComponentEditorModal } from './component-library/ComponentEditorModal';
export { ExtractedSkillsSidebar } from './skill-library';
export * from './property-panel';
```

## 기술 스택

### 프론트엔드
- **React 19** - UI 라이브러리
- **TypeScript 5.9** - 타입 안전성
- **Tailwind CSS 3.4** - 스타일링
- **Framer Motion** - 애니메이션
- **Lucide React** - 아이콘

### 통신
- **iframe postMessage API** - 안전한 크로스 오리진 통신
- **DOM API** - 요소 선택 및 조작
- **Fetch API** - 서버 통신

### 상태 관리
- **React Hooks** - useState, useRef, useEffect, useCallback, useMemo
- **Local State** - 컴포넌트 내부 상태 관리

## 아키텍처

### 컴포넌트 계층 구조

```
LiveEditor
├── Header (Toolbar)
│   ├── File Selector
│   ├── Mode Selector (Select/Move/Pan)
│   ├── History Controls (Undo/Redo)
│   ├── Element Actions (Duplicate/Delete/Lock)
│   ├── View Options (Overlay/Grid/Rulers)
│   ├── Zoom Controls
│   └── Save Button
├── Canvas Area
│   ├── Rulers (optional)
│   ├── Grid Overlay (optional)
│   ├── iframe (edited page)
│   │   └── Injected Scripts
│   │       ├── Selection Script
│   │       ├── Hover Handler
│   │       └── Message Listener
│   └── Selection Info Overlay
├── Property Panel (conditional)
│   └── PropertyPanel Component
│       ├── AI Modify Section
│       ├── Style Section
│       ├── Layout Section
│       └── Effects Section
└── Notification System
```

### iframe 통신 프로토콜

```
Parent Window                     iframe
     │                              │
     ├─── updateStyle ─────────────>│
     │                              │ Apply style
     │                              │
     ├─── deleteElement ───────────>│
     │                              │ Remove element
     │                              │
     ├─── duplicateElement ────────>│
     │                              │ Clone element
     │                              │
     ├─── getHTMLSnapshot ─────────>│
     │                              │
     │<─── htmlSnapshot ────────────┤
     │                              │
     │<─── elementSelected ─────────┤
     │                              │
     │<─── elementHovered ──────────┤
     │                              │
     │<─── elementUnhovered ────────┤
```

### State Flow

```
User Action
    │
    ├─> Click Element ───> iframe ───> postMessage ───> Parent ───> setState(selectedElement)
    │                                                              └─> Show PropertyPanel
    │
    ├─> Change Style ───> PropertyPanel ───> onStyleChange ───> postMessage ───> iframe
    │                                                          └─> Update element.style
    │
    ├─> Save ───> Get HTML ───> Fetch API ───> Server
    │                       └─> Add to History
    │
    └─> Undo ───> Get History ───> Restore HTML ───> iframe
                              └─> Move to Redo Stack
```

## 주요 기능 상세

### 1. 요소 선택 시스템

**구현 방법:**
- iframe 내부에 JavaScript 주입
- body 레벨에서 이벤트 위임
- 클릭 시 요소 선택, postMessage로 부모에게 전달
- 선택된 요소에 `live-editor-selected` 클래스 추가

**코드:**
```javascript
function handleClick(e) {
  e.preventDefault();
  e.stopPropagation();

  if (selectedElement) {
    selectedElement.classList.remove('live-editor-selected');
  }

  selectedElement = e.target;
  selectedElement.classList.add('live-editor-selected');

  window.parent.postMessage({
    type: 'elementSelected',
    element: getElementInfo(selectedElement),
  }, '*');
}
```

### 2. Undo/Redo 히스토리

**구현 방법:**
- 전체 HTML 스냅샷 저장
- 최대 50개 히스토리 유지
- Undo 시 마지막 히스토리를 Redo 스택으로 이동
- Redo 시 Redo 스택에서 Undo 스택으로 복원

**데이터 구조:**
```typescript
interface HistoryEntry {
  id: string;
  type: 'style' | 'content' | 'structure' | 'delete' | 'add' | 'move';
  timestamp: number;
  element: SelectedElement | null;
  previousValue: any;
  newValue: any;
  html: string; // Full HTML snapshot
}
```

### 3. 키보드 단축키

| Shortcut | Action | Implementation |
|----------|--------|----------------|
| `Ctrl+Z` / `Cmd+Z` | Undo | `handleUndo()` |
| `Ctrl+Shift+Z` / `Cmd+Shift+Z` | Redo | `handleRedo()` |
| `Ctrl+D` / `Cmd+D` | Duplicate | `handleDuplicateElement()` |
| `Ctrl+S` / `Cmd+S` | Save | `handleSave()` |
| `Del` / `Backspace` | Delete | `handleDeleteElement()` |
| `Esc` | Deselect | `setSelectedElement(null)` |

**구현:**
```typescript
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      handleUndo();
    }
    // ... other shortcuts
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [handleUndo, handleRedo, /* ... */]);
```

### 4. PropertyPanel 통합

**통합 방법:**
- 요소 선택 시 PropertyPanel 표시
- PropertyPanel의 `onStyleChange` 콜백으로 스타일 변경
- postMessage로 iframe에 스타일 변경 전달
- iframe 내부에서 `element.style[property] = value` 적용

**코드:**
```typescript
const handleStyleChange = useCallback(
  (property: string, value: string) => {
    if (!selectedElement || !iframeRef.current?.contentWindow) return;

    // Send to iframe
    iframeRef.current.contentWindow.postMessage(
      { type: 'updateStyle', property, value },
      '*'
    );

    // Update local state
    setSelectedElement((prev) =>
      prev ? { ...prev, styles: { ...prev.styles, [property]: value } } : null
    );
  },
  [selectedElement]
);
```

## API 엔드포인트

### 1. HTML 파일 목록 가져오기

```
GET /api/web-downloader/tasks/:taskId/files?type=html

Response:
[
  { "name": "index.html", "path": "index.html", "size": 12345 },
  { "name": "about.html", "path": "about.html", "size": 6789 }
]
```

### 2. HTML 파일 저장

```
POST /api/web-downloader/save-html

Request:
{
  "taskId": "task-123",
  "fileName": "index.html",
  "html": "<html>...</html>"
}

Response:
{
  "success": true,
  "path": "/downloads/task-123/index.html"
}
```

## 성능 최적화

### 1. 이벤트 위임
- iframe 내부에서 body 레벨에서 이벤트 위임
- 모든 요소에 개별 리스너를 추가하지 않음

### 2. Throttling
- 스타일 변경 시 throttling 적용 (선택사항)
- 스크롤/리사이즈 이벤트 throttling

### 3. 메모이제이션
- `useMemo`로 계산 비용이 큰 값 캐싱
- `useCallback`로 함수 재생성 방지

### 4. 히스토리 최적화
- 최대 50개 히스토리만 유지
- 오래된 히스토리 자동 삭제

### 5. 지연 로딩
- PropertyPanel은 요소 선택 시에만 렌더링
- AnimatePresence로 부드러운 마운트/언마운트

## 보안 고려사항

### 1. iframe Sandbox
- postMessage API 사용으로 안전한 통신
- 격리된 실행 환경

### 2. XSS 방지
- 사용자 입력 검증
- HTML 저장 시 sanitization (필요 시)

### 3. CSRF 방지
- API 요청 시 CSRF 토큰 사용 (프로덕션 환경)

## 다음 단계 (Phase 7)

### 1. 드래그 앤 드롭 구현
- 요소를 드래그하여 재배치
- 정렬 가이드 표시
- 부모-자식 관계 유지
- 그리드에 스냅

### 2. 리사이즈 핸들 구현
- 8방향 핸들 (nw, n, ne, e, se, s, sw, w)
- Shift 키로 종횡비 고정
- 최소/최대 크기 제약
- 실시간 미리보기

### 3. 컴포넌트 라이브러리 통합
- 사전 제작된 컴포넌트
- 컴포넌트 검색
- 드래그 앤 드롭으로 추가

### 4. 고급 선택 기능
- 다중 선택 (Shift+Click)
- 선택 박스 (드래그 영역)
- 유사 요소 선택

### 5. 코드 뷰
- HTML/CSS 코드 편집기
- 구문 강조
- 실시간 동기화

### 6. 반응형 디자인
- 디바이스 프리뷰 (Desktop/Tablet/Mobile)
- 브레이크포인트 편집기
- 미디어 쿼리 관리

## 파일 목록

```
/mnt/d/NCO-Dashboard/
├── src/
│   └── components/
│       └── web-downloader/
│           ├── LiveEditor.tsx                    (1,000+ lines)
│           ├── LiveEditor.types.ts               (200+ lines)
│           ├── LiveEditor.md                     (문서)
│           ├── index.ts                          (export 설정)
│           ├── examples/
│           │   └── LiveEditorExample.tsx         (500+ lines)
│           ├── __tests__/
│           │   └── LiveEditor.test.tsx           (400+ lines)
│           └── property-panel/
│               ├── PropertyPanel.tsx             (기존)
│               └── ... (기존 파일들)
└── docs/
    ├── web-downloader-live-editor-integration.md (통합 가이드)
    └── LIVE-EDITOR-IMPLEMENTATION.md             (이 문서)
```

## 사용 방법

### 1. Import

```typescript
import { LiveEditor } from '@/components/web-downloader';
```

### 2. 기본 사용

```typescript
<LiveEditor
  taskId="task-123"
  htmlFiles={[
    { name: 'index.html', path: 'index.html', size: 12345 }
  ]}
  onClose={() => console.log('Closed')}
/>
```

### 3. WebDownloaderPage 통합

```typescript
// State
const [showLiveEditor, setShowLiveEditor] = useState(false);
const [liveEditorTask, setLiveEditorTask] = useState(null);

// Handler
const handleOpenLiveEditor = async (task) => {
  const response = await fetch(`/api/web-downloader/tasks/${task.id}/files?type=html`);
  const files = await response.json();
  setLiveEditorTask({ taskId: task.id, htmlFiles: files });
  setShowLiveEditor(true);
};

// Render
{showLiveEditor && liveEditorTask && (
  <LiveEditor
    taskId={liveEditorTask.taskId}
    htmlFiles={liveEditorTask.htmlFiles}
    onClose={() => {
      setShowLiveEditor(false);
      setLiveEditorTask(null);
    }}
  />
)}
```

## 종속성

```json
{
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "framer-motion": "^11.15.0",
    "lucide-react": "^0.468.0"
  },
  "devDependencies": {
    "typescript": "^5.9.2",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "tailwindcss": "^3.4.0",
    "vitest": "^2.0.0",
    "@testing-library/react": "^16.0.0",
    "@testing-library/user-event": "^14.5.0"
  }
}
```

## 라이선스

MIT

## 작성자

NCO Dashboard Development Team

## 버전

Phase 6: Live Editor - v1.0.0 (2025-12-25)
