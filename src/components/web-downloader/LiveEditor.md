# LiveEditor - Real-time Page Editor

실시간 웹 페이지 편집 기능을 제공하는 고급 WYSIWYG 에디터입니다.

## Features

### 1. Element Selection System
- **Click to select**: 요소를 클릭하여 선택
- **Hover highlight**: 마우스 오버 시 요소 하이라이트
- **Visual feedback**: 선택된 요소는 보라색 아웃라인, 호버된 요소는 파란색 점선 표시
- **Element info display**: 선택된 요소의 태그명, 클래스, 크기 정보 표시

### 2. Drag & Drop (Phase 6 - Coming Soon)
- **Element repositioning**: 요소를 드래그하여 재배치
- **Visual guides**: 드래그 중 정렬 가이드 표시
- **Snap to grid**: 그리드에 스냅
- **Constraints**: 부모 요소 경계 제약

### 3. Resize Handles (Phase 6 - Coming Soon)
- **8-direction handles**: 북서, 북, 북동, 동, 남동, 남, 남서, 서
- **Aspect ratio lock**: Shift 키로 비율 고정
- **Min/max constraints**: 최소/최대 크기 제약
- **Live preview**: 리사이즈 중 실시간 미리보기

### 4. Property Panel
- **Webflow/Figma style**: 전문적인 속성 편집 패널
- **Category-based sections**:
  - **Layout**: Display, Flexbox, Grid, Position
  - **Spacing**: Margin, Padding (visual box model)
  - **Size**: Width, Height, Min/Max, Overflow
  - **Typography**: Font, Text properties
  - **Background**: Color, Gradient, Image
  - **Border**: Width, Style, Color, Radius
  - **Effects**: Shadow, Opacity, Transform, Filter
  - **AI Modify**: AI 기반 요소 수정
- **Element-specific properties**: 요소 타입에 따라 관련 속성만 표시
- **Real-time updates**: 변경 즉시 반영

### 5. Element Operations
- **Delete**: 요소 삭제 (Del/Backspace 키)
- **Duplicate**: 요소 복제 (Ctrl+D / Cmd+D)
- **Add**: 새 요소 추가 (Coming soon)
- **Lock**: 요소 잠금으로 실수로 인한 수정 방지

### 6. History Management
- **Undo**: 되돌리기 (Ctrl+Z / Cmd+Z)
- **Redo**: 다시 실행 (Ctrl+Shift+Z / Cmd+Shift+Z)
- **50-step history**: 최대 50단계 히스토리 저장
- **Full HTML snapshots**: 전체 HTML 상태 저장

### 7. File Management
- **Save**: HTML 파일 저장 (Ctrl+S / Cmd+S)
- **Server sync**: 서버와 동기화
- **Auto-save**: 자동 저장 (Coming soon)
- **Export**: HTML/CSS 내보내기 (Coming soon)

### 8. Preview & Canvas
- **Zoom**: 25% ~ 200% 줌 레벨
- **Grid overlay**: 그리드 오버레이 표시
- **Rulers**: 눈금자 표시
- **Fullscreen**: 전체 화면 모드
- **Responsive preview**: 반응형 미리보기 (Coming soon)

### 9. iframe Communication
- **postMessage API**: 안전한 iframe 통신
- **Isolated context**: 격리된 실행 환경
- **Event delegation**: 효율적인 이벤트 처리
- **DOM traversal**: 정확한 요소 선택을 위한 DOM 경로 추적

## Usage

### Basic Usage

```tsx
import { LiveEditor } from '@/components/web-downloader';

function MyComponent() {
  const htmlFiles = [
    { name: 'index.html', path: '/path/to/index.html', size: 12345 },
    { name: 'about.html', path: '/path/to/about.html', size: 6789 },
  ];

  return (
    <LiveEditor
      taskId="task-123"
      htmlFiles={htmlFiles}
      onClose={() => console.log('Editor closed')}
      initialFile="index.html"
    />
  );
}
```

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `taskId` | `string` | Yes | 다운로드 작업 ID |
| `htmlFiles` | `Array<{ name, path, size }>` | Yes | 편집할 HTML 파일 목록 |
| `onClose` | `() => void` | Yes | 에디터 닫기 콜백 |
| `initialFile` | `string` | No | 초기 선택 파일 |

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `V` | Select mode |
| `M` | Move mode |
| `H` | Pan mode |
| `Ctrl+Z` / `Cmd+Z` | Undo |
| `Ctrl+Shift+Z` / `Cmd+Shift+Z` | Redo |
| `Ctrl+D` / `Cmd+D` | Duplicate element |
| `Del` / `Backspace` | Delete element |
| `Ctrl+S` / `Cmd+S` | Save |
| `Esc` | Deselect |

## Architecture

### Component Structure

```
LiveEditor
├── Header (Toolbar)
│   ├── File selector
│   ├── Mode selector (Select/Move/Pan)
│   ├── History controls (Undo/Redo)
│   ├── Element actions (Duplicate/Delete/Lock)
│   ├── View options (Overlay/Grid/Rulers)
│   ├── Zoom controls
│   └── Save button
├── Canvas area
│   ├── Rulers (optional)
│   ├── Grid overlay (optional)
│   ├── Iframe (edited page)
│   └── Selection info overlay
├── Property Panel (conditional)
│   └── PropertyPanel component
└── Notifications
```

### State Management

```typescript
// Element selection
const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
const [hoveredElement, setHoveredElement] = useState<SelectedElement | null>(null);

// History
const [undoHistory, setUndoHistory] = useState<HistoryEntry[]>([]);
const [redoHistory, setRedoHistory] = useState<HistoryEntry[]>([]);

// Drag & Drop (Coming soon)
const [dragState, setDragState] = useState<DragState>({ ... });
const [resizeState, setResizeState] = useState<ResizeState>({ ... });

// UI
const [mode, setMode] = useState<EditorMode>('select');
const [zoom, setZoom] = useState(100);
const [showPropertyPanel, setShowPropertyPanel] = useState(true);
```

### iframe Communication Protocol

#### Parent → iframe

```typescript
// Update element style
window.postMessage({
  type: 'updateStyle',
  property: 'color',
  value: 'red',
}, '*');

// Delete element
window.postMessage({
  type: 'deleteElement',
}, '*');

// Duplicate element
window.postMessage({
  type: 'duplicateElement',
}, '*');

// Restore HTML
window.postMessage({
  type: 'restoreHTML',
  html: '<html>...</html>',
}, '*');

// Request HTML snapshot
window.postMessage({
  type: 'getHTMLSnapshot',
}, '*');
```

#### iframe → Parent

```typescript
// Element selected
window.parent.postMessage({
  type: 'elementSelected',
  element: { ... },
}, '*');

// Element hovered
window.parent.postMessage({
  type: 'elementHovered',
  element: { ... },
}, '*');

// Element unhovered
window.parent.postMessage({
  type: 'elementUnhovered',
}, '*');

// HTML snapshot
window.parent.postMessage({
  type: 'htmlSnapshot',
  html: '<html>...</html>',
}, '*');
```

## API Integration

### Save HTML

```typescript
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

## Styling

### Tailwind Classes

```css
/* Selection highlights (injected into iframe) */
.live-editor-hover {
  outline: 2px dashed #3b82f6 !important;
  outline-offset: 2px !important;
  cursor: pointer !important;
}

.live-editor-selected {
  outline: 2px solid #8b5cf6 !important;
  outline-offset: 2px !important;
}

.live-editor-dragging {
  opacity: 0.5 !important;
  cursor: move !important;
}
```

## Performance Considerations

1. **Event delegation**: iframe 내부에서 body 레벨에서 이벤트 위임
2. **Throttled updates**: 스타일 변경 시 throttling 적용
3. **Lazy loading**: PropertyPanel은 요소 선택 시에만 렌더링
4. **Memoization**: useMemo/useCallback로 불필요한 리렌더 방지
5. **History optimization**: 최대 50개 히스토리만 유지

## Future Enhancements (Phase 7+)

1. **Full drag & drop implementation**
   - Element repositioning
   - Parent-child relationships
   - Alignment guides
   - Snap to grid

2. **Resize handles**
   - 8-direction handles
   - Aspect ratio lock
   - Constraints

3. **Component library integration**
   - Pre-built components
   - Component search
   - Drag & drop from library

4. **Advanced selection**
   - Multi-selection (Shift+Click)
   - Selection box (drag area)
   - Select similar elements

5. **Code view**
   - HTML/CSS code editor
   - Syntax highlighting
   - Real-time sync

6. **Responsive design**
   - Device preview (Desktop/Tablet/Mobile)
   - Breakpoint editor
   - Media query management

7. **Collaboration**
   - Real-time multi-user editing
   - Cursor tracking
   - Change notifications

## Troubleshooting

### iframe not loading
- Check if file exists at `/downloads/{taskId}/{fileName}`
- Verify server is serving static files correctly
- Check browser console for CORS errors

### Selection not working
- Ensure iframe has loaded (`iframeLoaded` state)
- Check if selection script was injected
- Verify postMessage communication

### Styles not updating
- Check PropertyPanel is receiving correct `onStyleChange` callback
- Verify iframe is receiving `updateStyle` messages
- Check element selector is still valid

### History not working
- Ensure HTML snapshots are being captured
- Check history array limits (max 50)
- Verify undo/redo state updates

## Dependencies

- React 19
- TypeScript 5.9
- Framer Motion (animations)
- Lucide React (icons)
- Tailwind CSS 3.4

## Related Components

- `PropertyPanel` - Advanced property editing panel
- `PreviewEditor` - Original preview editor with skill extraction
- `NextJsEditor` - Next.js migration editor
- `ComponentLibrarySidebar` - Component library

## License

MIT
