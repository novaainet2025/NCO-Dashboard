import React, { useState, useEffect } from 'react';
import { X, Check, Undo2, FileText, FilePlus, FileX } from 'lucide-react';
import { DiffEditor } from '@monaco-editor/react';

import { componentLogger } from '@/lib/logger';
interface DiffViewerProps {
  taskId: string;
  onClose: () => void;
}

interface FileChange {
  filePath: string;
  changeType: 'modified' | 'created' | 'deleted';
  timestamp: number;
  filePathHash: string;
}

interface FileDiff {
  filePath: string;
  changeType: string;
  before: string;
  after: string;
  metadata: Record<string, any>;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({ taskId, onClose }) => {
  const [fileChanges, setFileChanges] = useState<FileChange[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileDiff, setFileDiff] = useState<FileDiff | null>(null);
  const [loading, setLoading] = useState(true);
  const [diffLoading, setDiffLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch file changes on mount
  useEffect(() => {
    fetchFileChanges();
  }, [taskId]);

  // Fetch diff when file is selected
  useEffect(() => {
    if (selectedFile) {
      fetchFileDiff(selectedFile);
    }
  }, [selectedFile]);

  const fetchFileChanges = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/file-tree/changes/${taskId}`);
      const data = await response.json();

      if (data.success) {
        setFileChanges(data.changes || []);
        if (data.changes.length > 0 && !selectedFile) {
          setSelectedFile(data.changes[0].filePath);
        }
      } else {
        setError(data.error || 'Failed to fetch file changes');
      }
    } catch (err) {
      setError('Network error');
      componentLogger.error('Error fetching file changes:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFileDiff = async (filePath: string) => {
    try {
      setDiffLoading(true);
      const response = await fetch(`/api/file-tree/diff/${taskId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }),
      });
      const data = await response.json();

      if (data.success) {
        setFileDiff(data.diff);
      } else {
        setError(data.error || 'Failed to fetch file diff');
      }
    } catch (err) {
      setError('Network error');
      componentLogger.error('Error fetching file diff:', err);
    } finally {
      setDiffLoading(false);
    }
  };

  const handleApplyChange = async (filePath: string) => {
    if (!confirm(`"${filePath}" 파일의 변경사항을 적용하시겠습니까?`)) {
      return;
    }

    try {
      const response = await fetch('/api/file-tree/apply-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, filePath }),
      });
      const data = await response.json();

      if (data.success) {
        alert('변경사항이 적용되었습니다');
        fetchFileChanges();
      } else {
        alert('변경사항 적용 실패: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      alert('네트워크 오류');
      componentLogger.error('Error applying changes:', err);
    }
  };

  const handleRevertChange = async (filePath: string) => {
    if (!confirm(`"${filePath}" 파일의 변경사항을 되돌리시겠습니까?`)) {
      return;
    }

    try {
      const response = await fetch('/api/file-tree/revert-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, filePath }),
      });
      const data = await response.json();

      if (data.success) {
        alert('변경사항이 되돌려졌습니다');
        fetchFileChanges();
      } else {
        alert('변경사항 되돌리기 실패: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      alert('네트워크 오류');
      componentLogger.error('Error reverting changes:', err);
    }
  };

  const handleApplyAll = async () => {
    if (!confirm(`모든 변경사항(${fileChanges.length}개 파일)을 적용하시겠습니까?`)) {
      return;
    }

    try {
      const response = await fetch('/api/file-tree/apply-all-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId }),
      });
      const data = await response.json();

      if (data.success) {
        alert(
          `적용 완료:\n성공: ${data.result.success}/${data.result.total}\n실패: ${data.result.failure}`
        );
        fetchFileChanges();
      } else {
        alert('변경사항 적용 실패: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      alert('네트워크 오류');
      componentLogger.error('Error applying all changes:', err);
    }
  };

  const handleRevertAll = async () => {
    if (!confirm(`모든 변경사항(${fileChanges.length}개 파일)을 되돌리시겠습니까?`)) {
      return;
    }

    try {
      const response = await fetch('/api/file-tree/revert-all-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId }),
      });
      const data = await response.json();

      if (data.success) {
        alert(
          `되돌리기 완료:\n성공: ${data.result.success}/${data.result.total}\n실패: ${data.result.failure}`
        );
        fetchFileChanges();
      } else {
        alert('변경사항 되돌리기 실패: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      alert('네트워크 오류');
      componentLogger.error('Error reverting all changes:', err);
    }
  };

  const getChangeIcon = (changeType: string) => {
    switch (changeType) {
      case 'created':
        return <FilePlus className="w-4 h-4 text-green-600" />;
      case 'deleted':
        return <FileX className="w-4 h-4 text-red-600" />;
      default:
        return <FileText className="w-4 h-4 text-blue-600" />;
    }
  };

  const getChangeColor = (changeType: string) => {
    switch (changeType) {
      case 'created':
        return 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
      case 'deleted':
        return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      default:
        return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
    }
  };

  const getChangeLabel = (changeType: string) => {
    switch (changeType) {
      case 'created':
        return '신규';
      case 'deleted':
        return '삭제';
      default:
        return '수정';
    }
  };

  const getFileLanguage = (filePath: string): string => {
    const ext = filePath.split('.').pop()?.toLowerCase() || '';
    const languageMap: Record<string, string> = {
      js: 'javascript',
      jsx: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      json: 'json',
      html: 'html',
      css: 'css',
      scss: 'scss',
      less: 'less',
      md: 'markdown',
      py: 'python',
      sh: 'shell',
      bash: 'shell',
      yaml: 'yaml',
      yml: 'yaml',
      xml: 'xml',
      sql: 'sql',
      rb: 'ruby',
      go: 'go',
      rs: 'rust',
      java: 'java',
      c: 'c',
      cpp: 'cpp',
      cs: 'csharp',
      php: 'php',
    };
    return languageMap[ext] || 'plaintext';
  };

  const renderDiffView = () => {
    if (!fileDiff) return null;

    const language = getFileLanguage(fileDiff.filePath);

    return (
      <div className="h-full flex flex-col">
        <DiffEditor
          height="100%"
          language={language}
          original={fileDiff.before}
          modified={fileDiff.after}
          theme="vs-dark"
          options={{
            readOnly: true,
            renderSideBySide: true,
            enableSplitViewResizing: true,
            renderOverviewRuler: true,
            scrollBeyondLastLine: false,
            minimap: { enabled: true },
            fontSize: 13,
            lineNumbers: 'on',
            glyphMargin: false,
            folding: true,
            lineDecorationsWidth: 10,
            lineNumbersMinChars: 3,
            renderLineHighlight: 'all',
            scrollbar: {
              vertical: 'visible',
              horizontal: 'visible',
              useShadows: false,
              verticalScrollbarSize: 10,
              horizontalScrollbarSize: 10,
            },
          }}
        />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-background rounded-lg p-8 max-w-md">
          <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
          <p className="mt-4 text-center text-gray-900 dark:text-white">파일 변경사항 로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-background rounded-lg max-w-[95vw] w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-200 dark:border-border">
        {/* Header */}
        <div className="flex-shrink-0 border-b border-gray-200 dark:border-border p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                파일 변경 추적 & Diff 뷰어
              </h2>
              <span className="px-3 py-1 text-xs bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-full font-semibold">
                {fileChanges.length}개 파일
              </span>
            </div>
            <div className="flex items-center gap-2">
              {fileChanges.length > 0 && (
                <>
                  <button
                    onClick={handleApplyAll}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm"
                  >
                    <Check className="w-4 h-4" />
                    전체 적용
                  </button>
                  <button
                    onClick={handleRevertAll}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors text-sm"
                  >
                    <Undo2 className="w-4 h-4" />
                    전체 되돌리기
                  </button>
                </>
              )}
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 dark:hover:bg-card rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-gray-600 dark:text-gray-300" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar - File List */}
          <div className="w-80 flex-shrink-0 border-r border-gray-200 dark:border-border overflow-y-auto bg-gray-50 dark:bg-card">
            <div className="p-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                변경된 파일
              </h3>

              {error && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                  <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                </div>
              )}

              {fileChanges.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    변경된 파일이 없습니다
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {fileChanges.map((change) => (
                    <button
                      key={change.filePath}
                      onClick={() => setSelectedFile(change.filePath)}
                      className={`w-full text-left p-3 rounded-md border transition-colors ${
                        selectedFile === change.filePath
                          ? 'bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700'
                          : 'bg-white dark:bg-background border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-card'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="flex-shrink-0 mt-0.5">
                          {getChangeIcon(change.changeType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-mono text-gray-900 dark:text-white truncate">
                            {change.filePath.split('/').pop()}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 truncate mt-1">
                            {change.filePath}
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <span
                              className={`text-xs px-2 py-0.5 rounded ${
                                change.changeType === 'created'
                                  ? 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                                  : change.changeType === 'deleted'
                                  ? 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                                  : 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                              }`}
                            >
                              {getChangeLabel(change.changeType)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Main - Diff View */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {selectedFile && fileDiff ? (
              <>
                {/* File Header */}
                <div className="flex-shrink-0 bg-gray-100 dark:bg-card border-b border-gray-200 dark:border-border p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {getChangeIcon(fileDiff.changeType)}
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          {fileDiff.filePath.split('/').pop()}
                        </h3>
                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                          {fileDiff.filePath}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleApplyChange(selectedFile)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm"
                      >
                        <Check className="w-4 h-4" />
                        적용
                      </button>
                      <button
                        onClick={() => handleRevertChange(selectedFile)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors text-sm"
                      >
                        <Undo2 className="w-4 h-4" />
                        되돌리기
                      </button>
                    </div>
                  </div>
                </div>

                {/* Diff Content */}
                <div className="flex-1 overflow-hidden">
                  {diffLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full" />
                      <p className="ml-3 text-gray-600 dark:text-gray-400">Diff 로딩 중...</p>
                    </div>
                  ) : (
                    renderDiffView()
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">
                    {fileChanges.length === 0
                      ? '변경된 파일이 없습니다'
                      : '파일을 선택하여 변경사항을 확인하세요'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
