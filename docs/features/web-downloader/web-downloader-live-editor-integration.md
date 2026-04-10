# Web Downloader Live Editor Integration Guide

이 가이드는 LiveEditor를 WebDownloaderPage에 통합하는 방법을 설명합니다.

## 개요

LiveEditor는 다운로드된 웹 페이지를 실시간으로 편집할 수 있는 고급 WYSIWYG 에디터입니다. WebDownloaderPage의 각 다운로드 작업에 "Live Edit" 버튼을 추가하여 사용자가 페이지를 직접 수정할 수 있도록 합니다.

## 통합 단계

### 1. Import 추가

`src/pages/WebDownloaderPage.tsx` 파일 상단에 LiveEditor를 import합니다:

```typescript
import LiveEditor from '@/components/web-downloader/LiveEditor';
// 또는
import { LiveEditor } from '@/components/web-downloader';
```

### 2. State 추가

WebDownloaderPage 컴포넌트에 LiveEditor 관련 state를 추가합니다:

```typescript
export default function WebDownloaderPage() {
  // ... 기존 state ...

  // LiveEditor 관련 state
  const [showLiveEditor, setShowLiveEditor] = useState(false);
  const [liveEditorTask, setLiveEditorTask] = useState<{
    taskId: string;
    htmlFiles: Array<{ name: string; path: string; size: number }>;
  } | null>(null);

  // ... 나머지 코드 ...
}
```

### 3. Live Edit 버튼 추가

각 다운로드 작업 카드에 "Live Edit" 버튼을 추가합니다:

```typescript
{/* 기존 버튼들 (Preview, Compare 등) */}
<button
  onClick={() => handleOpenLiveEditor(task)}
  disabled={task.status !== 'completed'}
  className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
  title="Live Edit"
>
  <Edit3 className="w-3.5 h-3.5" />
  <span>Live Edit</span>
</button>
```

### 4. Live Edit 핸들러 구현

Live Edit 버튼 클릭 시 HTML 파일을 로드하고 LiveEditor를 여는 핸들러를 구현합니다:

```typescript
const handleOpenLiveEditor = useCallback(async (task: DownloadTask) => {
  try {
    // HTML 파일 목록 가져오기
    const response = await fetch(
      `/api/web-downloader/tasks/${task.id}/files?type=html`
    );

    if (!response.ok) {
      throw new Error('Failed to fetch HTML files');
    }

    const files = await response.json();

    // HTML 파일이 없는 경우
    if (!files || files.length === 0) {
      alert('No HTML files found for this task');
      return;
    }

    // LiveEditor 열기
    setLiveEditorTask({
      taskId: task.id,
      htmlFiles: files,
    });
    setShowLiveEditor(true);
  } catch (error) {
    console.error('Failed to open live editor:', error);
    alert('Failed to open live editor. Please try again.');
  }
}, []);
```

### 5. LiveEditor 렌더링

WebDownloaderPage 컴포넌트의 return 부분에 LiveEditor를 추가합니다:

```typescript
return (
  <div className="p-8">
    {/* 기존 UI */}
    {/* ... */}

    {/* LiveEditor */}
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
  </div>
);
```

## 전체 통합 예제

```typescript
import React, { useState, useCallback } from 'react';
import { Edit3 } from 'lucide-react';
import LiveEditor from '@/components/web-downloader/LiveEditor';

interface DownloadTask {
  id: string;
  url: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  // ... other properties
}

export default function WebDownloaderPage() {
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [showLiveEditor, setShowLiveEditor] = useState(false);
  const [liveEditorTask, setLiveEditorTask] = useState<{
    taskId: string;
    htmlFiles: Array<{ name: string; path: string; size: number }>;
  } | null>(null);

  const handleOpenLiveEditor = useCallback(async (task: DownloadTask) => {
    try {
      const response = await fetch(
        `/api/web-downloader/tasks/${task.id}/files?type=html`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch HTML files');
      }

      const files = await response.json();

      if (!files || files.length === 0) {
        alert('No HTML files found for this task');
        return;
      }

      setLiveEditorTask({
        taskId: task.id,
        htmlFiles: files,
      });
      setShowLiveEditor(true);
    } catch (error) {
      console.error('Failed to open live editor:', error);
      alert('Failed to open live editor. Please try again.');
    }
  }, []);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-white mb-6">Web Downloader</h1>

      {/* Task list */}
      <div className="space-y-4">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="p-4 bg-card rounded-lg border border-gray-800"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-white font-medium">{task.url}</h3>
                <p className="text-sm text-gray-400">Status: {task.status}</p>
              </div>

              <div className="flex gap-2">
                {/* Other buttons */}

                {/* Live Edit button */}
                <button
                  onClick={() => handleOpenLiveEditor(task)}
                  disabled={task.status !== 'completed'}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Live Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Live Edit</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* LiveEditor */}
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
    </div>
  );
}
```

## API 엔드포인트 구현

LiveEditor가 작동하려면 다음 API 엔드포인트가 필요합니다:

### 1. HTML 파일 목록 가져오기

**Endpoint:** `GET /api/web-downloader/tasks/:taskId/files?type=html`

**Response:**
```json
[
  {
    "name": "index.html",
    "path": "index.html",
    "size": 12345
  },
  {
    "name": "about.html",
    "path": "about.html",
    "size": 6789
  }
]
```

**Implementation:**
```typescript
// vite-web-downloader-plugin.ts에 추가
app.get('/api/web-downloader/tasks/:taskId/files', async (req, res) => {
  const { taskId } = req.params;
  const { type } = req.query;

  try {
    const taskDir = path.join(DOWNLOADS_DIR, taskId);

    if (!fs.existsSync(taskDir)) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // HTML 파일 목록 가져오기
    const files = fs
      .readdirSync(taskDir, { recursive: true })
      .filter((file) => {
        if (type === 'html') {
          return file.endsWith('.html');
        }
        return true;
      })
      .map((file) => {
        const filePath = path.join(taskDir, file);
        const stats = fs.statSync(filePath);
        return {
          name: file,
          path: file,
          size: stats.size,
        };
      });

    res.json(files);
  } catch (error) {
    console.error('Error fetching files:', error);
    res.status(500).json({ error: 'Failed to fetch files' });
  }
});
```

### 2. HTML 파일 저장

**Endpoint:** `POST /api/web-downloader/save-html`

**Request:**
```json
{
  "taskId": "task-123",
  "fileName": "index.html",
  "html": "<html>...</html>"
}
```

**Response:**
```json
{
  "success": true,
  "path": "/downloads/task-123/index.html"
}
```

**Implementation:**
```typescript
// vite-web-downloader-plugin.ts에 추가
app.post('/api/web-downloader/save-html', async (req, res) => {
  const { taskId, fileName, html } = req.body;

  try {
    const filePath = path.join(DOWNLOADS_DIR, taskId, fileName);

    // 백업 생성
    if (fs.existsSync(filePath)) {
      const backupPath = `${filePath}.backup.${Date.now()}`;
      fs.copyFileSync(filePath, backupPath);
    }

    // HTML 저장
    fs.writeFileSync(filePath, html, 'utf-8');

    res.json({
      success: true,
      path: filePath,
    });
  } catch (error) {
    console.error('Error saving HTML:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save HTML',
    });
  }
});
```

## 고급 기능

### 1. 자동 저장

자동 저장 기능을 활성화하려면:

```typescript
<LiveEditor
  taskId={liveEditorTask.taskId}
  htmlFiles={liveEditorTask.htmlFiles}
  onClose={() => {
    setShowLiveEditor(false);
    setLiveEditorTask(null);
  }}
  enableAutoSave={true}
  autoSaveInterval={30000} // 30초마다 자동 저장
  onSaveSuccess={(fileName) => {
    console.log('Auto-saved:', fileName);
  }}
  onSaveError={(error) => {
    console.error('Auto-save failed:', error);
  }}
/>
```

### 2. 저장 확인 다이얼로그

LiveEditor를 닫을 때 저장 확인 다이얼로그를 표시:

```typescript
const handleCloseLiveEditor = useCallback(() => {
  if (confirm('Close editor? Any unsaved changes will be lost.')) {
    setShowLiveEditor(false);
    setLiveEditorTask(null);
  }
}, []);

<LiveEditor
  // ... other props
  onClose={handleCloseLiveEditor}
/>
```

### 3. 다운로드 작업 새로고침

LiveEditor에서 변경 사항을 저장한 후 다운로드 작업 목록을 새로고침:

```typescript
<LiveEditor
  // ... other props
  onSaveSuccess={(fileName) => {
    console.log('Saved:', fileName);
    // 작업 목록 새로고침
    fetchTasks();
  }}
/>
```

## 스타일링

LiveEditor는 전체 화면 모드로 동작하며 `z-index: 50`을 사용합니다. WebDownloaderPage의 다른 요소들이 LiveEditor 위에 표시되지 않도록 주의하세요.

```css
/* LiveEditor가 다른 요소들 위에 표시됨 */
.live-editor {
  z-index: 50;
}

/* WebDownloaderPage의 다른 요소들 */
.page-content {
  z-index: 1;
}
```

## 트러블슈팅

### iframe이 로드되지 않음

1. 파일 경로 확인: `/downloads/{taskId}/{fileName}`
2. 서버가 정적 파일을 제공하는지 확인
3. CORS 설정 확인

### 요소 선택이 작동하지 않음

1. iframe이 로드되었는지 확인 (`iframeLoaded` state)
2. 선택 스크립트가 주입되었는지 확인
3. postMessage 통신 확인

### 스타일이 업데이트되지 않음

1. PropertyPanel이 올바른 `onStyleChange` 콜백을 받는지 확인
2. iframe이 `updateStyle` 메시지를 받는지 확인
3. 요소 선택자가 여전히 유효한지 확인

## 다음 단계

Phase 7에서는 다음 기능들이 추가될 예정입니다:

1. **드래그 앤 드롭**: 요소를 드래그하여 재배치
2. **리사이즈 핸들**: 8방향 크기 조절 핸들
3. **컴포넌트 라이브러리**: 사전 제작된 컴포넌트 드래그 앤 드롭
4. **다중 선택**: Shift+Click으로 여러 요소 선택
5. **코드 뷰**: HTML/CSS 코드 편집기
6. **반응형 디자인**: 디바이스 프리뷰 및 미디어 쿼리 관리

## 관련 문서

- [LiveEditor.md](../src/components/web-downloader/LiveEditor.md) - LiveEditor 상세 문서
- [PropertyPanel 문서](../src/components/web-downloader/property-panel/README.md) - 속성 패널 문서
- [Web Downloader API](./web-downloader-api.md) - API 엔드포인트 문서

## 라이선스

MIT
