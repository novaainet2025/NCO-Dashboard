/**
 * VibeEditor Component
 *
 * Monaco Editor wrapper for OpenVibe Studio.
 * Provides code editing with syntax highlighting and LSP support.
 */

import { memo, useRef, useEffect, useState, useCallback, lazy, Suspense } from 'react';
import {
  Code2,
  X,
  Circle,
  Save,
  Undo,
  Redo,
  Search,
  Settings,
  FileCode,
  FileJson,
  FileText,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVibeStore } from '@/stores/vibe-store';
import type { VibeFile } from '@/stores/vibe-store';

// Initialize Monaco with proper TypeScript/TSX support
import '@/lib/monaco-setup';

// Lazy load Monaco Editor
const MonacoEditor = lazy(() => import('@monaco-editor/react').then(mod => ({ default: mod.default })));

interface VibeEditorProps {
  files: VibeFile[];
  activeFile: VibeFile | null;
  onFileSelect: (path: string) => void;
  onFileClose: (path: string) => void;
  onContentChange: (content: string) => void;
  onSave: (path: string) => void;
  theme?: 'vs-dark' | 'light' | 'hc-black';
  fontSize?: number;
  wordWrap?: 'on' | 'off' | 'wordWrapColumn';
  minimap?: boolean;
}

export const VibeEditor = memo(function VibeEditor({
  files,
  activeFile,
  onFileSelect,
  onFileClose,
  onContentChange,
  onSave,
  theme = 'vs-dark',
  fontSize = 14,
  wordWrap = 'on',
  minimap = true
}: VibeEditorProps) {
  const editorRef = useRef<any>(null);
  const [isEditorReady, setIsEditorReady] = useState(false);
  const [showTabsMenu, setShowTabsMenu] = useState(false);
  const tabsContainerRef = useRef<HTMLDivElement>(null);

  // Handle editor mount
  const handleEditorDidMount = useCallback((editor: any, monaco: any) => {
    editorRef.current = editor;
    setIsEditorReady(true);

    // Add keyboard shortcuts
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (activeFile) {
        onSave(activeFile.path);
      }
    });

    // Focus editor
    editor.focus();
  }, [activeFile, onSave]);

  // Navigate to pending cursor position (from visual element selection)
  const pendingCursorPosition = useVibeStore(s => s.pendingCursorPosition);
  const setPendingCursorPosition = useVibeStore(s => s.setPendingCursorPosition);

  useEffect(() => {
    if (pendingCursorPosition && editorRef.current && isEditorReady) {
      const editor = editorRef.current;
      const { line, column } = pendingCursorPosition;
      editor.setPosition({ lineNumber: line, column });
      editor.revealLineInCenter(line);
      // Highlight the line briefly
      editor.setSelection({
        startLineNumber: line,
        startColumn: 1,
        endLineNumber: line,
        endColumn: 999,
      });
      editor.focus();
      // Clear pending position
      setPendingCursorPosition(null);
    }
  }, [pendingCursorPosition, isEditorReady, setPendingCursorPosition]);

  // Handle content change
  const handleContentChange = useCallback((value: string | undefined) => {
    if (value !== undefined) {
      onContentChange(value);
    }
  }, [onContentChange]);

  // Scroll tabs
  const scrollTabs = useCallback((direction: 'left' | 'right') => {
    if (tabsContainerRef.current) {
      const scrollAmount = 200;
      tabsContainerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  }, []);

  // Get file icon based on extension
  const getFileIcon = (file: VibeFile) => {
    switch (file.language) {
      case 'typescript':
      case 'typescriptreact':
      case 'javascript':
      case 'javascriptreact':
        return FileCode;
      case 'json':
        return FileJson;
      default:
        return FileText;
    }
  };

  // Get icon color based on language
  const getIconColor = (file: VibeFile) => {
    switch (file.language) {
      case 'typescript':
      case 'typescriptreact':
        return 'text-blue-500';
      case 'javascript':
      case 'javascriptreact':
        return 'text-yellow-400';
      case 'json':
        return 'text-yellow-500';
      case 'css':
      case 'scss':
        return 'text-pink-500';
      case 'html':
        return 'text-orange-500';
      default:
        return 'text-gray-400';
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e] min-h-0">
      {/* Tabs Bar */}
      <div className="flex items-center bg-[#252526] border-b border-[#3c3c3c]">
        {/* Scroll Left Button */}
        {files.length > 5 && (
          <button
            onClick={() => scrollTabs('left')}
            className="p-1.5 hover:bg-[#3c3c3c] transition-colors flex-shrink-0"
          >
            <ChevronLeft className="w-4 h-4 text-gray-400" />
          </button>
        )}

        {/* Tabs Container */}
        <div
          ref={tabsContainerRef}
          className="flex-1 flex overflow-x-auto scrollbar-hide"
        >
          {files.map((file) => {
            const Icon = getFileIcon(file);
            const isActive = activeFile?.path === file.path;

            return (
              <motion.div
                key={file.path}
                layout
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 cursor-pointer
                  border-r border-[#3c3c3c] min-w-0 flex-shrink-0
                  ${isActive ? 'bg-[#1e1e1e] border-t-2 border-t-primary' : 'bg-[#2d2d2d] hover:bg-[#3c3c3c]'}
                `}
                onClick={() => onFileSelect(file.path)}
              >
                <Icon className={`w-4 h-4 flex-shrink-0 ${getIconColor(file)}`} />
                <span className="text-xs text-gray-300 truncate max-w-[120px]">
                  {file.name}
                </span>
                {file.isModified && (
                  <Circle className="w-2 h-2 fill-current text-gray-400 flex-shrink-0" />
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onFileClose(file.path);
                  }}
                  className="p-0.5 hover:bg-[#4c4c4c] rounded transition-colors ml-1 flex-shrink-0"
                >
                  <X className="w-3 h-3 text-gray-400" />
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Scroll Right Button */}
        {files.length > 5 && (
          <button
            onClick={() => scrollTabs('right')}
            className="p-1.5 hover:bg-[#3c3c3c] transition-colors flex-shrink-0"
          >
            <ChevronRight className="w-4 h-4 text-gray-400" />
          </button>
        )}

        {/* More Tabs Menu */}
        {files.length > 0 && (
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowTabsMenu(!showTabsMenu)}
              className="p-1.5 hover:bg-[#3c3c3c] transition-colors"
            >
              <MoreHorizontal className="w-4 h-4 text-gray-400" />
            </button>

            <AnimatePresence>
              {showTabsMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="absolute right-0 top-full mt-1 z-50 bg-[#252526] border border-[#3c3c3c] rounded shadow-lg py-1 min-w-[200px]"
                >
                  {files.map((file) => {
                    const Icon = getFileIcon(file);
                    return (
                      <button
                        key={file.path}
                        onClick={() => {
                          onFileSelect(file.path);
                          setShowTabsMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-300 hover:bg-[#3c3c3c]"
                      >
                        <Icon className={`w-4 h-4 ${getIconColor(file)}`} />
                        <span className="truncate">{file.path}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Breadcrumb */}
      {activeFile && (
        <div className="flex items-center gap-1 px-3 py-1 bg-[#252526] border-b border-[#3c3c3c] text-xs text-gray-500">
          {activeFile.path.split('/').map((segment, index, arr) => (
            <span key={index} className="flex items-center gap-1">
              {index > 0 && <span>/</span>}
              <span className={index === arr.length - 1 ? 'text-gray-300' : ''}>
                {segment}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* Editor Content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeFile ? (
          <Suspense
            fallback={
              <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
              </div>
            }
          >
            <MonacoEditor
              height="100%"
              language={activeFile.language}
              value={activeFile.content}
              theme={theme}
              path={activeFile.path}
              onChange={handleContentChange}
              onMount={handleEditorDidMount}
              options={{
                fontSize,
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                wordWrap,
                minimap: { enabled: minimap },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 2,
                insertSpaces: true,
                formatOnPaste: true,
                formatOnType: true,
                cursorBlinking: 'smooth',
                cursorSmoothCaretAnimation: 'on',
                smoothScrolling: true,
                padding: { top: 10 },
                suggestOnTriggerCharacters: true,
                quickSuggestions: true,
                acceptSuggestionOnCommitCharacter: true,
                acceptSuggestionOnEnter: 'on',
                lineNumbers: 'on',
                renderLineHighlight: 'all',
                renderWhitespace: 'selection',
                bracketPairColorization: { enabled: true }
              }}
            />
          </Suspense>
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  );
});

// Empty State Component
const EmptyState = memo(function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-gray-500">
      <Code2 className="w-16 h-16 mb-4 opacity-30" />
      <p className="text-lg mb-2">선택된 파일 없음</p>
      <p className="text-sm opacity-70">
        사이드바에서 파일을 선택하여 편집을 시작하세요
      </p>
      <div className="mt-6 text-xs opacity-50">
        <p>키보드 단축키:</p>
        <p className="mt-2">Ctrl+S - 파일 저장</p>
        <p>Ctrl+Z - 실행 취소</p>
        <p>Ctrl+Shift+Z - 다시 실행</p>
        <p>Ctrl+F - 찾기</p>
        <p>Ctrl+H - 바꾸기</p>
      </div>
    </div>
  );
});

export default VibeEditor;
