# LiveEditor Quick Start Guide

NCO Web Downloader Phase 6: 실시간 페이지 편집기 빠른 시작 가이드

## 30초 시작

### 1. Import
```typescript
import { LiveEditor } from '@/components/web-downloader';
```

### 2. 사용
```typescript
<LiveEditor
  taskId="task-123"
  htmlFiles={[{ name: 'index.html', path: 'index.html', size: 12345 }]}
  onClose={() => console.log('Closed')}
/>
```

## 주요 기능

| 기능 | 키보드 단축키 | 설명 |
|------|--------------|------|
| 선택 | 클릭 | 요소를 클릭하여 선택 |
| 되돌리기 | `Ctrl+Z` / `Cmd+Z` | 마지막 변경 취소 |
| 다시 실행 | `Ctrl+Shift+Z` / `Cmd+Shift+Z` | 취소한 변경 다시 실행 |
| 복제 | `Ctrl+D` / `Cmd+D` | 선택한 요소 복제 |
| 삭제 | `Del` / `Backspace` | 선택한 요소 삭제 |
| 저장 | `Ctrl+S` / `Cmd+S` | 변경사항 저장 |
| 선택 해제 | `Esc` | 요소 선택 해제 |

## 인터페이스

```
┌─────────────────────────────────────────────────────────────┐
│ Live Editor │ [index.html ▼] │ [□ ↔ ✋] │ [↶ ↷] │ [Zoom] │ │
├─────────────────────────────────────────┬───────────────────┤
│                                         │                   │
│                                         │  Properties       │
│                                         │  ┌─────────────┐  │
│         Canvas (iframe)                 │  │ AI  Style   │  │
│                                         │  │ Layout Fx   │  │
│         [Selected: DIV.container]       │  ├─────────────┤  │
│         [100×50px]                      │  │             │  │
│                                         │  │  Controls   │  │
│                                         │  │             │  │
│                                         │  └─────────────┘  │
│                                         │                   │
└─────────────────────────────────────────┴───────────────────┘
```

## Toolbar

| 아이콘 | 기능 | 단축키 |
|-------|------|--------|
| 🖱️ | Select mode | `V` |
| ↔️ | Move mode | `M` |
| ✋ | Pan mode | `H` |
| ↶ | Undo | `Ctrl+Z` |
| ↷ | Redo | `Ctrl+Shift+Z` |
| 📋 | Duplicate | `Ctrl+D` |
| 🗑️ | Delete | `Del` |
| 🔒 | Lock element | - |
| 👁️ | Toggle overlay | - |
| ▦ | Toggle grid | - |
| 📏 | Toggle rulers | - |
| 🔍 | Zoom controls | - |
| 💾 | Save | `Ctrl+S` |

## Props

```typescript
interface LiveEditorProps {
  taskId: string;                    // 필수: 작업 ID
  htmlFiles: Array<{                 // 필수: HTML 파일 목록
    name: string;
    path: string;
    size: number;
  }>;
  onClose: () => void;               // 필수: 닫기 콜백
  initialFile?: string;              // 선택: 초기 파일
  enableAutoSave?: boolean;          // 선택: 자동 저장
  autoSaveInterval?: number;         // 선택: 자동 저장 간격 (ms)
  onSaveSuccess?: (fileName: string) => void;  // 선택: 저장 성공 콜백
  onSaveError?: (error: Error) => void;        // 선택: 저장 실패 콜백
}
```

## 사용 예제

### 기본
```typescript
function MyComponent() {
  const [show, setShow] = useState(false);

  return (
    <>
      <button onClick={() => setShow(true)}>Edit Page</button>
      {show && (
        <LiveEditor
          taskId="task-123"
          htmlFiles={[{ name: 'index.html', path: 'index.html', size: 0 }]}
          onClose={() => setShow(false)}
        />
      )}
    </>
  );
}
```

### 자동 저장
```typescript
<LiveEditor
  taskId="task-123"
  htmlFiles={files}
  onClose={handleClose}
  enableAutoSave={true}
  autoSaveInterval={30000}  // 30초
  onSaveSuccess={(fileName) => console.log('Saved:', fileName)}
  onSaveError={(error) => console.error('Error:', error)}
/>
```

### 다운로드 작업에서 열기
```typescript
const handleLiveEdit = async (task) => {
  const response = await fetch(`/api/web-downloader/tasks/${task.id}/files?type=html`);
  const files = await response.json();

  setEditorData({ taskId: task.id, htmlFiles: files });
  setShowEditor(true);
};
```

## API 엔드포인트

### 1. HTML 파일 목록
```
GET /api/web-downloader/tasks/:taskId/files?type=html
```

### 2. HTML 저장
```
POST /api/web-downloader/save-html
{
  "taskId": "task-123",
  "fileName": "index.html",
  "html": "<html>...</html>"
}
```

## 워크플로우

```
1. 사용자 클릭 "Live Edit" 버튼
   ↓
2. HTML 파일 목록 로드 (API 호출)
   ↓
3. LiveEditor 열기
   ↓
4. iframe에 HTML 로드
   ↓
5. 사용자가 요소 클릭
   ↓
6. 요소 정보가 PropertyPanel에 표시
   ↓
7. 사용자가 스타일 변경
   ↓
8. 변경사항이 실시간으로 적용
   ↓
9. 사용자가 저장 (Ctrl+S)
   ↓
10. HTML이 서버에 저장
```

## 문제 해결

### iframe이 로드되지 않음
```
✓ 파일 경로 확인: /downloads/{taskId}/{fileName}
✓ 서버가 정적 파일 제공 확인
✓ CORS 설정 확인
```

### 요소 선택이 작동하지 않음
```
✓ iframe 로드 완료 확인
✓ 선택 스크립트 주입 확인
✓ postMessage 통신 확인
```

### 스타일이 업데이트되지 않음
```
✓ PropertyPanel 콜백 확인
✓ iframe 메시지 수신 확인
✓ 요소 선택자 유효성 확인
```

## 다음 단계

Phase 7에서 추가될 기능:
- ✨ 드래그 앤 드롭
- ✨ 리사이즈 핸들
- ✨ 컴포넌트 라이브러리
- ✨ 다중 선택
- ✨ 코드 뷰
- ✨ 반응형 디자인

## 관련 문서

- [상세 문서](src/components/web-downloader/LiveEditor.md)
- [통합 가이드](docs/web-downloader-live-editor-integration.md)
- [구현 문서](docs/LIVE-EDITOR-IMPLEMENTATION.md)
- [사용 예제](src/components/web-downloader/examples/LiveEditorExample.tsx)

## 지원

문제가 발생하면:
1. 브라우저 콘솔 확인
2. Network 탭에서 API 호출 확인
3. React DevTools로 state 확인
4. 문서 참조

---

**Version:** 1.0.0 (Phase 6)
**Last Updated:** 2025-12-25
**License:** MIT
