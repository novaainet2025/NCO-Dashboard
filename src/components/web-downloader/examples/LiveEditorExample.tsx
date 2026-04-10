/**
 * LiveEditor Usage Example
 *
 * LiveEditor 컴포넌트 사용 예제
 * WebDownloaderPage에서 "Live Edit" 버튼 클릭 시 표시
 */

import React, { useState } from 'react';
import { Play, Edit3, X } from 'lucide-react';
import LiveEditor from '../LiveEditor';

import { systemLogger } from '@/lib/logger';
/**
 * Example 1: Basic Usage
 * 가장 기본적인 사용 방법
 */
export function BasicLiveEditorExample() {
  const [showEditor, setShowEditor] = useState(false);

  const htmlFiles = [
    { name: 'index.html', path: 'index.html', size: 12345 },
    { name: 'about.html', path: 'about.html', size: 6789 },
  ];

  return (
    <div className="p-4">
      <button
        onClick={() => setShowEditor(true)}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
      >
        <Edit3 className="w-4 h-4" />
        Open Live Editor
      </button>

      {showEditor && (
        <LiveEditor
          taskId="example-task-1"
          htmlFiles={htmlFiles}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}

/**
 * Example 2: With Initial File
 * 초기 파일 지정
 */
export function LiveEditorWithInitialFile() {
  const [showEditor, setShowEditor] = useState(false);

  const htmlFiles = [
    { name: 'index.html', path: 'index.html', size: 12345 },
    { name: 'about.html', path: 'about.html', size: 6789 },
    { name: 'contact.html', path: 'contact.html', size: 4567 },
  ];

  return (
    <div className="p-4">
      <button
        onClick={() => setShowEditor(true)}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
      >
        <Edit3 className="w-4 h-4" />
        Edit About Page
      </button>

      {showEditor && (
        <LiveEditor
          taskId="example-task-2"
          htmlFiles={htmlFiles}
          onClose={() => setShowEditor(false)}
          initialFile="about.html"
        />
      )}
    </div>
  );
}

/**
 * Example 3: From Download Task
 * 다운로드 작업으로부터 LiveEditor 열기
 */
interface DownloadTask {
  id: string;
  url: string;
  status: string;
  saveDir: string;
}

export function LiveEditorFromTask({ task }: { task: DownloadTask }) {
  const [showEditor, setShowEditor] = useState(false);
  const [htmlFiles, setHtmlFiles] = useState<
    Array<{ name: string; path: string; size: number }>
  >([]);
  const [loading, setLoading] = useState(false);

  const handleOpenEditor = async () => {
    setLoading(true);
    try {
      // Fetch HTML files from the task
      const response = await fetch(
        `/api/web-downloader/tasks/${task.id}/files?type=html`
      );
      const files = await response.json();
      setHtmlFiles(files);
      setShowEditor(true);
    } catch (error) {
      systemLogger.error('Failed to load HTML files:', error);
      alert('Failed to load HTML files');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4">
      <button
        onClick={handleOpenEditor}
        disabled={loading || task.status !== 'completed'}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Loading...
          </>
        ) : (
          <>
            <Edit3 className="w-4 h-4" />
            Live Edit
          </>
        )}
      </button>

      {showEditor && (
        <LiveEditor
          taskId={task.id}
          htmlFiles={htmlFiles}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}

/**
 * Example 4: With Custom Actions
 * 커스텀 액션을 포함한 사용
 */
export function LiveEditorWithActions({ taskId }: { taskId: string }) {
  const [showEditor, setShowEditor] = useState(false);
  const [saving, setSaving] = useState(false);

  const htmlFiles = [
    { name: 'index.html', path: 'index.html', size: 12345 },
  ];

  const handleClose = async () => {
    if (
      confirm(
        'Are you sure you want to close? Any unsaved changes will be lost.'
      )
    ) {
      setShowEditor(false);
    }
  };

  const handleSaveAndExport = async () => {
    setSaving(true);
    try {
      // Custom save logic
      const response = await fetch(`/api/web-downloader/tasks/${taskId}/export`, {
        method: 'POST',
      });

      if (response.ok) {
        alert('Saved and exported successfully!');
      }
    } catch (error) {
      systemLogger.error('Export failed:', error);
      alert('Export failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <button
        onClick={() => setShowEditor(true)}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
      >
        <Edit3 className="w-4 h-4" />
        Open Live Editor
      </button>

      {showEditor && (
        <>
          <LiveEditor
            taskId={taskId}
            htmlFiles={htmlFiles}
            onClose={handleClose}
          />

          {/* Custom floating action button */}
          <div className="fixed bottom-8 right-8 z-50 flex gap-2">
            <button
              onClick={handleSaveAndExport}
              disabled={saving}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg shadow-lg transition disabled:opacity-50"
            >
              {saving ? 'Exporting...' : 'Save & Export'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Example 5: Integration with WebDownloaderPage
 * WebDownloaderPage에 통합하는 방법
 */
export function WebDownloaderPageIntegration() {
  const [showEditor, setShowEditor] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);

  // Mock tasks
  const tasks = [
    {
      id: 'task-1',
      url: 'https://example.com',
      status: 'completed',
      saveDir: '/downloads/task-1',
    },
    {
      id: 'task-2',
      url: 'https://another.com',
      status: 'completed',
      saveDir: '/downloads/task-2',
    },
  ];

  const handleLiveEdit = async (task: any) => {
    // Fetch HTML files
    const response = await fetch(
      `/api/web-downloader/tasks/${task.id}/files?type=html`
    );
    const files = await response.json();

    setSelectedTask({ ...task, htmlFiles: files });
    setShowEditor(true);
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-white mb-6">Web Downloader</h1>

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
                <button
                  onClick={() => handleLiveEdit(task)}
                  disabled={task.status !== 'completed'}
                  className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded transition disabled:opacity-50"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Live Edit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showEditor && selectedTask && (
        <LiveEditor
          taskId={selectedTask.id}
          htmlFiles={selectedTask.htmlFiles}
          onClose={() => {
            setShowEditor(false);
            setSelectedTask(null);
          }}
        />
      )}
    </div>
  );
}

/**
 * Example 6: Minimal Example
 * 최소한의 예제
 */
export function MinimalLiveEditorExample() {
  const [show, setShow] = useState(false);

  return (
    <>
      <button onClick={() => setShow(true)}>Open Editor</button>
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

/**
 * Export all examples
 */
export default {
  BasicLiveEditorExample,
  LiveEditorWithInitialFile,
  LiveEditorFromTask,
  LiveEditorWithActions,
  WebDownloaderPageIntegration,
  MinimalLiveEditorExample,
};
