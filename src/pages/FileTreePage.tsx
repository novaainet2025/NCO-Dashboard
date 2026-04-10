import { ChevronDown, ChevronUp, Code2, Columns, Component, Edit3, Eye, EyeOff, File, FilePlus, FolderPlus, FolderTree, GitBranch, Globe, GripHorizontal, GripVertical, Home, Keyboard, Link, PanelLeft, PanelRight, RefreshCw, RotateCw, Save, Send, Settings, Terminal, TerminalIcon, Trash2, X } from 'lucide-react';

import React, { useState, useCallback, useEffect, Suspense, lazy, useRef, useMemo } from 'react';
import {
  Panel,
  PanelGroup,
  PanelResizeHandle,
} from 'react-resizable-panels';
// 🔥 PERFORMANCE FIX: Use VirtualizedFileTree instead of FileTree
// VirtualizedFileTree uses react-window to render only visible items (not all 13,000+ DOM nodes)
import { VirtualizedFileTree as FileTree } from '@/components/filetree/VirtualizedFileTree';
import { DiagramPanel } from '@/components/diagram';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useFileEditor } from '@/hooks/useFileEditor';
import { useFileTreeDialogs } from '@/hooks/useFileTreeDialogs';
import { useTerminalConnection } from '@/hooks/useTerminalConnection';
import { useTranslation } from '@/lib/i18n';

import { componentLogger } from '@/lib/logger';
// Lazy load Monaco Editor
const MonacoEditor = lazy(() => import('@/components/editor/MonacoEditor'));

type EditorLanguage = 'typescript' | 'javascript' | 'json' | 'markdown' | 'css' | 'html';

/**
 * Get Monaco language from filename
 */
function getLanguageFromFilename(filename: string): EditorLanguage {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const languageMap: Record<string, EditorLanguage> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    json: 'json',
    md: 'markdown',
    mdx: 'markdown',
    css: 'css',
    scss: 'css',
    less: 'css',
    html: 'html',
    htm: 'html',
    vue: 'html',
    svelte: 'html',
  };
  return languageMap[ext] || 'typescript';
}

/**
 * Format file size in human-readable format
 */
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${units[i]}`;
}

/**
 * Dialog Overlay Component
 */
const DialogOverlay: React.FC<{ children: React.ReactNode; onClose: () => void }> = ({ children, onClose }) => (
  <div
    className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    {children}
  </div>
);

/**
 * Dialog Content Component
 */
const DialogContent: React.FC<{
  children: React.ReactNode;
  title: string;
  icon?: React.ReactNode;
}> = ({ children, title, icon }) => (
  <div className="bg-card rounded-lg shadow-xl w-96 p-4 border border-border">
    <div className="flex items-center gap-2 mb-4">
      {icon}
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
    </div>
    {children}
  </div>
);

/**
 * FileTreePage - VS Code Style File Explorer
 * Refactored with custom hooks for maintainability
 */
const FileTreePage: React.FC = () => {
  // i18n
  const { t, language } = useTranslation();

  // Workspace context
  const {
    currentWorkspace,
    workspaces,
    setCurrentWorkspace,
    setShowWorkspaceManager,
  } = useWorkspace();

  // File tree state
  const rootPath = currentWorkspace?.path || '/mnt/d/NCO-Dashboard';
  const [showHidden, setShowHidden] = useState(false);
  const [selectedFile, setSelectedFile] = useState<FileSystemEntry | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showDiagram, setShowDiagram] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>('');

  // Panel visibility states
  const [showFileTree, setShowFileTree] = useState(true);
  const [showEditor, setShowEditor] = useState(true);

  // Layout key for forcing re-render when visibility changes
  const [layoutKey, setLayoutKey] = useState(0);
  useEffect(() => {
    setLayoutKey(prev => prev + 1);
  }, [showFileTree, showEditor, showDiagram, showPreview]);

  // Update preview URL when file is selected
  useEffect(() => {
    if (selectedFile && selectedFile.type === 'file') {
      const ext = selectedFile.name.split('.').pop()?.toLowerCase();
      // Only update URL for previewable static files to avoid overwriting localhost dev server URL
      if (['html', 'htm', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'pdf', 'mp4', 'webm', 'mp3', 'wav', 'txt', 'md', 'xml'].includes(ext || '')) {
        setPreviewUrl(`/api/file-tree/serve/${currentWorkspace?.name || 'default'}/${selectedFile.path}`);
      }
    }
  }, [selectedFile, currentWorkspace]);

  // File editor hook
  const editor = useFileEditor();

  // File tree dialogs hook
  const dialogs = useFileTreeDialogs({
    onRefresh: () => setRefreshKey(prev => prev + 1),
    onError: editor.setError,
  });

  // Terminal connection hook (now returns callback ref)
  const terminal = useTerminalConnection({
    rootPath,
  });

  /**
   * Handle file selection
   */
  const handleFileSelect = useCallback(async (file: FileSystemEntry) => {
    if (!editor.confirmUnsavedChanges()) return;

    setSelectedFile(file);
    await editor.loadFile(file);
  }, [editor]);

  /**
   * Handle save
   */
  const handleSave = useCallback(async () => {
    if (!selectedFile || selectedFile.type !== 'file') return;
    await editor.handleSave(selectedFile.path);
    
    // Reload preview if open
    if (showPreview) {
      const iframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
      if (iframe) {
        const currentSrc = iframe.src;
        iframe.src = currentSrc;
      }
    }
  }, [selectedFile, editor, showPreview]);

  /**
   * Close file
   */
  const handleCloseFile = useCallback(() => {
    if (!editor.confirmUnsavedChanges()) return;
    setSelectedFile(null);
    editor.closeFile();
  }, [editor]);

  /**
   * Handle context menu actions
   */
  const handleContextMenu = useCallback((action: string, node: FileSystemEntry) => {
    switch (action) {
      case 'newFile':
        dialogs.openNewFileDialog(node);
        break;
      case 'newFolder':
        dialogs.openNewFolderDialog(node);
        break;
      case 'rename':
        dialogs.openRenameDialog(node);
        break;
      case 'delete':
        dialogs.openDeleteDialog(node);
        break;
      case 'copy':
        dialogs.handleCopy(node);
        break;
      case 'cut':
        dialogs.handleCut(node);
        break;
      case 'paste':
      case 'move':
        dialogs.handlePaste(node);
        break;
      case 'sendToChat':
        handleSendToChat(node);
        break;
      case 'sendToTerminal':
        handleSendToTerminal(node);
        break;
      case 'revealInExplorer':
        handleRevealInExplorer(node);
        break;
    }
  }, [dialogs]);

  /**
   * Send file reference to Chat
   */
  const handleSendToChat = useCallback((node: FileSystemEntry) => {
    const getLanguageFromPath = (path: string): string | undefined => {
      const ext = path.split('.').pop()?.toLowerCase();
      const languageMap: Record<string, string> = {
        ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
        py: 'python', go: 'go', rs: 'rust', java: 'java', json: 'json',
        md: 'markdown', css: 'css', html: 'html', yml: 'yaml', yaml: 'yaml',
        sh: 'shell', bash: 'shell',
      };
      return ext ? languageMap[ext] : undefined;
    };

    window.dispatchEvent(new CustomEvent('nco:file-to-chat', {
      detail: {
        filePath: node.path,
        fileName: node.name,
        language: getLanguageFromPath(node.path),
      }
    }));

    navigator.clipboard.writeText(node.path).catch(() => {});

    const toast = document.createElement('div');
    toast.className = 'fixed bottom-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg z-[100] animate-pulse';
    toast.textContent = `File reference: ${node.name} - Path copied!`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }, []);

  /**
   * Send file path to Terminal
   */
  const handleSendToTerminal = useCallback((node: FileSystemEntry) => {
    const command = node.type === 'directory'
      ? `cd "${node.path}"\n`
      : `echo "${node.path}"\n`;
    terminal.sendCommand(command);
    terminal.setShowTerminal(true);
  }, [terminal]);

  /**
   * Reveal file/folder in system file manager (Explorer/Finder)
   */
  const handleRevealInExplorer = useCallback(async (node: FileSystemEntry) => {
    try {
      const res = await fetch('/api/file-tree/open-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: node.path }),
      });
      const data = await res.json();
      if (!data.success) {
        componentLogger.error('[FileTree] Failed to open folder:', data.error);
      }
    } catch (err) {
      componentLogger.error('[FileTree] Reveal in explorer failed:', err);
    }
  }, []);

  /**
   * Handle rename with selected file update
   */
  const handleRename = useCallback(async () => {
    const result = await dialogs.handleRename();
    if (result.success && result.newPath && selectedFile?.path === dialogs.dialogTarget?.path) {
      setSelectedFile(prev => prev ? {
        ...prev,
        path: result.newPath!,
        name: dialogs.dialogInput.trim()
      } : null);
    }
  }, [dialogs, selectedFile]);

  /**
   * Handle delete with file close
   */
  const handleDelete = useCallback(async () => {
    const wasDeleted = await dialogs.handleDelete();
    if (wasDeleted && selectedFile?.path === dialogs.dialogTarget?.path) {
      handleCloseFile();
    }
  }, [dialogs, selectedFile, handleCloseFile]);

  /**
   * Handle workspace change
   */
  const handleWorkspaceChange = useCallback((workspace: string) => {
    setCurrentWorkspace(workspace);
    setSelectedFile(null);
    editor.closeFile();
    setRefreshKey(prev => prev + 1);
  }, [setCurrentWorkspace, editor]);

  /**
   * Keyboard shortcuts
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (selectedFile?.type === 'file' && editor.hasUnsavedChanges) {
          handleSave();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        terminal.toggleTerminal();
      }
      if (e.key === 'Escape') {
        dialogs.closeAllDialogs();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFile, editor.hasUnsavedChanges, handleSave, terminal, dialogs]);

  return (
    <div className="h-full flex flex-col bg-background text-foreground">
      {/* Header */}
      <div className="flex-shrink-0 p-3 border-b border-border bg-card">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <FolderTree className="h-5 w-5 text-blue-400" />
            <h1 className="text-lg font-semibold">{t('fileTree.explorer')}</h1>
          </div>
          <div className="flex items-center gap-1">
            {/* Workspace selector */}
            <select
              value={currentWorkspace?.name || ''}
              onChange={(e) => handleWorkspaceChange(e.target.value)}
              className="px-2 py-1 text-sm bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {workspaces.map(ws => (
                <option key={ws.name} value={ws.name}>{ws.name}</option>
              ))}
            </select>
            <button
              onClick={() => setShowWorkspaceManager(true)}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
              title={t('fileTree.manageWorkspaces')}
            >
              <Settings className="h-4 w-4" />
            </button>

            {/* Divider */}
            <div className="w-px h-5 bg-gray-600 mx-1" />

            {/* Panel Toggle Buttons */}
            <div className="flex items-center bg-gray-700/50 rounded-lg p-0.5 gap-0.5">
              <button
                onClick={() => setShowFileTree(!showFileTree)}
                className={`p-1.5 rounded transition-all flex items-center gap-1 ${
                  showFileTree
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'hover:bg-gray-600 text-gray-400'
                }`}
                title={showFileTree ? (language === 'ko' ? '파일 트리 숨기기' : 'Hide File Tree') : (language === 'ko' ? '파일 트리 보기' : 'Show File Tree')}
              >
                <PanelLeft className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">{language === 'ko' ? '파일' : 'Files'}</span>
              </button>
              <button
                onClick={() => setShowEditor(!showEditor)}
                className={`p-1.5 rounded transition-all flex items-center gap-1 ${
                  showEditor
                    ? 'bg-green-600 text-white shadow-sm'
                    : 'hover:bg-gray-600 text-gray-400'
                }`}
                title={showEditor ? (language === 'ko' ? '에디터 숨기기' : 'Hide Editor') : (language === 'ko' ? '에디터 보기' : 'Show Editor')}
              >
                <Code2 className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">{language === 'ko' ? '편집기' : 'Editor'}</span>
              </button>
              <button
                onClick={terminal.toggleTerminal}
                className={`p-1.5 rounded transition-all flex items-center gap-1 ${
                  terminal.showTerminal
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'hover:bg-gray-600 text-gray-400'
                }`}
                title={t('fileTree.toggleTerminal')}
              >
                <TerminalIcon className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">{language === 'ko' ? '터미널' : 'Terminal'}</span>
              </button>
              <button
                onClick={() => setShowDiagram(!showDiagram)}
                className={`p-1.5 rounded transition-all flex items-center gap-1 ${
                  showDiagram
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'hover:bg-gray-600 text-gray-400'
                }`}
                title={language === 'ko' ? '다이어그램' : 'Diagrams'}
              >
                <GitBranch className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">{language === 'ko' ? '다이어그램' : 'Diagram'}</span>
              </button>
              <button
                onClick={() => setShowPreview(!showPreview)}
                className={`p-1.5 rounded transition-all flex items-center gap-1 ${
                  showPreview
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'hover:bg-gray-600 text-gray-400'
                }`}
                title={language === 'ko' ? '미리보기' : 'Preview'}
              >
                <Globe className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">{language === 'ko' ? '미리보기' : 'Preview'}</span>
              </button>
            </div>

            {/* Divider */}
            <div className="w-px h-5 bg-gray-600 mx-1" />

            {/* Utility buttons */}
            <button
              onClick={() => setShowHidden(!showHidden)}
              className={`p-1.5 rounded transition-colors ${
                showHidden ? 'bg-blue-600 text-white' : 'hover:bg-gray-700 text-gray-400'
              }`}
              title={showHidden ? t('fileTree.hideHidden') : t('fileTree.showHidden')}
            >
              {showHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setRefreshKey(prev => prev + 1)}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
              title={t('fileTree.refresh')}
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Path Bar */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => currentWorkspace && handleWorkspaceChange(currentWorkspace.name)}
            className="p-1 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title={t('fileTree.goToRoot')}
          >
            <Home className="h-4 w-4" />
          </button>
          <div className="flex-1 px-2 py-1 bg-gray-700 rounded text-xs font-mono text-gray-300 truncate">
            {rootPath}
          </div>
        </div>
      </div>

      {/* Main Content - Resizable Panels */}
      <div key={layoutKey} className="flex-1 overflow-hidden min-h-0 h-full">
        {/* No panels visible message */}
        {!showFileTree && !showEditor && !showDiagram && !terminal.showTerminal && !showPreview ? (
          <div className="h-full flex items-center justify-center bg-background">
            <div className="text-center text-gray-500">
              <Columns className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg">{language === 'ko' ? '패널을 선택하세요' : 'Select a panel to display'}</p>
              <p className="text-sm mt-2">{language === 'ko' ? '상단 토글 버튼을 사용하세요' : 'Use toggle buttons above'}</p>
            </div>
          </div>
        ) : (
          <PanelGroup direction="horizontal" autoSaveId="filetree-layout">
            {/* File Tree Panel */}
            {showFileTree && (
              <>
                <Panel
                  defaultSize={20}
                  minSize={12}
                  maxSize={40}
                  className="bg-card"
                >
                  <div className="h-full overflow-hidden">
                    <FileTree
                      key={`${currentWorkspace?.name || 'default'}-${refreshKey}`}
                      rootPath={rootPath}
                      workspaceName={currentWorkspace?.name}
                      showHidden={showHidden}
                      onFileSelect={handleFileSelect}
                      onContextMenu={handleContextMenu}
                      onSendToChat={handleSendToChat}
                      onSendToTerminal={handleSendToTerminal}
                    />
                  </div>
                </Panel>
                {(showEditor || showDiagram || terminal.showTerminal || showPreview) && (
                  <PanelResizeHandle className="w-1.5 bg-border hover:bg-blue-500 transition-colors group flex items-center justify-center">
                    <GripVertical className="h-6 w-6 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </PanelResizeHandle>
                )}
              </>
            )}

            {/* Editor/Terminal Panel (center) */}
            {(showEditor || (terminal.showTerminal && !showEditor)) && (
              <>
                <Panel defaultSize={showDiagram ? 50 : 80} minSize={30}>
                  {showEditor ? (
                    /* Editor with optional Terminal */
                    <PanelGroup direction="vertical" autoSaveId="filetree-editor-terminal">
                      <Panel defaultSize={terminal.showTerminal ? 70 : 100} minSize={20}>
                        <div className="h-full flex flex-col overflow-hidden">
                          {selectedFile ? (
                            <>
                              {/* File Tab Bar */}
                              <div className="flex-shrink-0 flex items-center justify-between px-3 py-2 bg-card border-b border-border">
                                <div className="flex items-center gap-2">
                                  <span className={`text-sm font-medium ${editor.hasUnsavedChanges ? 'text-yellow-400' : 'text-foreground'}`}>
                                    {editor.hasUnsavedChanges ? '● ' : ''}{selectedFile.name}
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {selectedFile.type === 'file' && selectedFile.size !== undefined
                                      ? formatFileSize(selectedFile.size)
                                      : selectedFile.type}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  {editor.saveMessage && (
                                    <span className="text-xs text-green-400 mr-2">{editor.saveMessage}</span>
                                  )}
                                  {selectedFile.type === 'file' && (
                                    <button
                                      onClick={handleSave}
                                      disabled={!editor.hasUnsavedChanges || editor.isSaving}
                                      className={`p-1 rounded transition-colors ${
                                        editor.hasUnsavedChanges
                                          ? 'hover:bg-gray-700 text-blue-400'
                                          : 'text-gray-600 cursor-not-allowed'
                                      }`}
                                      title={`${t('fileTree.save')} (Ctrl+S)`}
                                    >
                                      <Save className="h-4 w-4" />
                                    </button>
                                  )}
                                  <button
                                    onClick={handleCloseFile}
                                    className="p-1 hover:bg-gray-700 rounded transition-colors text-gray-400"
                                    title={t('fileTree.close')}
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              {/* Editor Area */}
                              <div className="flex-1 overflow-hidden min-h-0">
                                {editor.isLoading ? (
                                  <div className="flex items-center justify-center h-full bg-background">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                                  </div>
                                ) : editor.error ? (
                                  <div className="flex items-center justify-center h-full bg-background">
                                    <div className="text-center">
                                      <p className="text-red-400 mb-2">{editor.error}</p>
                                      <button
                                        onClick={() => editor.setError(null)}
                                        className="text-sm text-blue-400 hover:underline"
                                      >
                                        {t('fileTree.dismiss')}
                                      </button>
                                    </div>
                                  </div>
                                ) : selectedFile.type === 'file' ? (
                                  <Suspense fallback={
                                    <div className="flex items-center justify-center h-full bg-background">
                                      <div className="text-gray-400">{t('fileTree.loadingEditor')}</div>
                                    </div>
                                  }>
                                    <MonacoEditor
                                      value={editor.fileContent}
                                      language={getLanguageFromFilename(selectedFile.name)}
                                      onChange={editor.handleEditorChange}
                                      onSave={handleSave}
                                      theme="dark"
                                      height="100%"
                                      minimap={true}
                                    />
                                  </Suspense>
                                ) : (
                                  <div className="flex items-center justify-center h-full bg-background text-gray-500">
                                    <p>Select a file to edit</p>
                                  </div>
                                )}
                              </div>
                            </>
                          ) : (
                            <div className="flex-1 flex items-center justify-center bg-background text-gray-500">
                              <div className="text-center">
                                <FolderTree className="h-16 w-16 mx-auto mb-4 opacity-30" />
                                <p className="text-lg">{t('fileTree.selectToView')}</p>
                                <p className="text-sm mt-2">{t('fileTree.rightClick')}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </Panel>

                      {/* Terminal Panel (below editor) */}
                      {terminal.showTerminal && (
                        <>
                          <PanelResizeHandle className="h-1.5 bg-border hover:bg-purple-500 transition-colors group flex items-center justify-center">
                            <GripHorizontal className="h-4 w-8 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                          </PanelResizeHandle>
                          <Panel defaultSize={30} minSize={15} maxSize={60}>
                            <div
                              className={`h-full flex flex-col relative ${
                                terminal.isTerminalDragOver ? 'ring-2 ring-blue-500 ring-inset' : ''
                              }`}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (e.dataTransfer.types.includes('application/json')) {
                                  e.dataTransfer.dropEffect = 'copy';
                                  terminal.setIsTerminalDragOver(true);
                                }
                              }}
                              onDragLeave={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                terminal.setIsTerminalDragOver(false);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                terminal.setIsTerminalDragOver(false);
                                try {
                                  const jsonData = e.dataTransfer.getData('application/json');
                                  if (jsonData) {
                                    const data = JSON.parse(jsonData);
                                    if (data.type === 'file-tree-item') {
                                      const cmd = data.fileType === 'directory'
                                        ? `cd "${data.path}"\n`
                                        : `echo "${data.path}"\n`;
                                      terminal.sendCommand(cmd);
                                    }
                                  }
                                } catch {
                                  // Ignore parse errors
                                }
                              }}
                            >
                              {/* Drop overlay */}
                              {terminal.isTerminalDragOver && (
                                <div className="absolute inset-0 bg-blue-500/10 z-10 flex items-center justify-center pointer-events-none">
                                  <div className="bg-card border-2 border-dashed border-blue-500 rounded-lg px-4 py-3 text-center">
                                    <TerminalIcon className="h-8 w-8 mx-auto mb-1 text-blue-400" />
                                    <p className="text-sm font-medium text-blue-400">{t('fileTree.dropToSend')}</p>
                                  </div>
                                </div>
                              )}
                              {/* Terminal Header */}
                              <div className="flex items-center justify-between px-3 py-1.5 bg-card border-b border-border flex-shrink-0">
                                <div className="flex items-center gap-2">
                                  <TerminalIcon className="h-4 w-4 text-purple-400" />
                                  <span className="text-xs font-medium text-foreground">{t('fileTree.terminal')}</span>
                                  <span className={`h-2 w-2 rounded-full ${terminal.terminalConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                                  <span className="text-xs text-gray-500 ml-1">{t('fileTree.dropFileHere')}</span>
                                </div>
                                <button
                                  onClick={() => terminal.setShowTerminal(false)}
                                  className="p-0.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
                                  title={language === 'ko' ? '터미널 닫기' : 'Close Terminal'}
                                >
                                  <ChevronDown className="h-4 w-4" />
                                </button>
                              </div>
                              {/* Terminal Content */}
                              <div
                                ref={terminal.terminalContainerRef}
                                className="flex-1 bg-[#1a1a1a] min-h-0 overflow-hidden"
                              />
                            </div>
                          </Panel>
                        </>
                      )}
                    </PanelGroup>
                  ) : (
                    /* Standalone Terminal (when Editor is hidden) */
                    <div
                      className={`h-full flex flex-col relative ${
                        terminal.isTerminalDragOver ? 'ring-2 ring-blue-500 ring-inset' : ''
                      }`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (e.dataTransfer.types.includes('application/json')) {
                          e.dataTransfer.dropEffect = 'copy';
                          terminal.setIsTerminalDragOver(true);
                        }
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        terminal.setIsTerminalDragOver(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        terminal.setIsTerminalDragOver(false);
                        try {
                          const jsonData = e.dataTransfer.getData('application/json');
                          if (jsonData) {
                            const data = JSON.parse(jsonData);
                            if (data.type === 'file-tree-item') {
                              const cmd = data.fileType === 'directory'
                                ? `cd "${data.path}"\n`
                                : `echo "${data.path}"\n`;
                              terminal.sendCommand(cmd);
                            }
                          }
                        } catch {
                          // Ignore parse errors
                        }
                      }}
                    >
                      {/* Drop overlay */}
                      {terminal.isTerminalDragOver && (
                        <div className="absolute inset-0 bg-blue-500/10 z-10 flex items-center justify-center pointer-events-none">
                          <div className="bg-card border-2 border-dashed border-blue-500 rounded-lg px-4 py-3 text-center">
                            <TerminalIcon className="h-8 w-8 mx-auto mb-1 text-blue-400" />
                            <p className="text-sm font-medium text-blue-400">{t('fileTree.dropToSend')}</p>
                          </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between px-3 py-2 bg-card border-b border-border flex-shrink-0">
                        <div className="flex items-center gap-2">
                          <TerminalIcon className="h-4 w-4 text-purple-400" />
                          <span className="text-sm font-medium text-foreground">{t('fileTree.terminal')}</span>
                          <span className={`h-2 w-2 rounded-full ${terminal.terminalConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                        </div>
                        <button
                          onClick={() => terminal.setShowTerminal(false)}
                          className="p-1 hover:bg-gray-700 rounded transition-colors text-gray-400"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div
                        ref={terminal.terminalContainerRef}
                        className="flex-1 bg-[#1a1a1a] min-h-0 overflow-hidden"
                      />
                    </div>
                  )}
                </Panel>
                {(showPreview || showDiagram) && (
                  <PanelResizeHandle className="w-1.5 bg-border hover:bg-indigo-500 transition-colors group flex items-center justify-center">
                    <GripVertical className="h-6 w-6 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </PanelResizeHandle>
                )}
              </>
            )}

            {/* Preview Panel */}
            {showPreview && (
              <>
                <Panel defaultSize={30} minSize={20}>
                  <div className="h-full flex flex-col bg-card border-l border-border">
                    <div className="flex items-center justify-between px-2 py-2 border-b border-border bg-card gap-2">
                       <div className="flex-1 flex items-center bg-gray-800 rounded px-2 py-1 border border-gray-700">
                         <Globe className="h-3 w-3 text-gray-400 mr-2 flex-shrink-0" />
                         <input 
                           type="text" 
                           value={previewUrl}
                           onChange={(e) => setPreviewUrl(e.target.value)}
                           onKeyDown={(e) => {
                             if (e.key === 'Enter') {
                               const iframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
                               if (iframe) iframe.src = previewUrl;
                             }
                           }}
                           placeholder="http://localhost:3000"
                           className="bg-transparent border-none text-xs text-foreground w-full focus:outline-none"
                         />
                       </div>
                       <div className="flex items-center gap-1 flex-shrink-0">
                         <button
                           onClick={() => {
                             const iframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
                             if (iframe) {
                              const currentSrc = iframe.src;
                              iframe.src = currentSrc;
                            }
                           }}
                           className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                           title={language === 'ko' ? '새로고침' : 'Reload'}
                         >
                           <RotateCw className="h-3 w-3" />
                         </button>
                         <button
                           onClick={() => {
                             if (previewUrl) {
                               window.open(previewUrl, '_blank');
                             }
                           }}
                           className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                           title={language === 'ko' ? '새 탭에서 열기' : 'Open in New Tab'}
                         >
                           <Send className="h-3 w-3" />
                         </button>
                         <button onClick={() => setShowPreview(false)} className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"><X className="h-4 w-4" /></button>
                       </div>
                    </div>
                    <div className="flex-1 bg-white overflow-hidden relative">
                         <iframe
                           src={previewUrl}
                           className="w-full h-full border-none"
                           title="Preview"
                           sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-modals"
                         />
                         {!previewUrl && (
                           <div className="absolute inset-0 flex items-center justify-center text-gray-500 bg-gray-100 pointer-events-none">
                             {language === 'ko' ? '파일을 선택하거나 URL을 입력하세요' : 'Select a file or enter a URL'}
                           </div>
                         )}
                    </div>
                  </div>
                </Panel>
                {showDiagram && (
                  <PanelResizeHandle className="w-1.5 bg-border hover:bg-indigo-500 transition-colors group flex items-center justify-center">
                    <GripVertical className="h-6 w-6 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </PanelResizeHandle>
                )}
              </>
            )}

            {/* Diagram Panel */}
            {showDiagram && (
              <Panel
                defaultSize={showEditor || showFileTree || terminal.showTerminal ? 30 : 100}
                minSize={20}
                maxSize={60}
              >
                <DiagramPanel
                  rootPath={rootPath}
                  isOpen={showDiagram}
                  onClose={() => setShowDiagram(false)}
                />
              </Panel>
            )}
          </PanelGroup>
        )}
      </div>

      {/* Dialogs */}
      {dialogs.showNewFileDialog && (
        <DialogOverlay onClose={() => dialogs.closeAllDialogs()}>
          <DialogContent title={t('fileTree.newFile')} icon={<FilePlus className="h-5 w-5 text-blue-400" />}>
            <input
              type="text"
              value={dialogs.dialogInput}
              onChange={(e) => dialogs.setDialogInput(e.target.value)}
              placeholder="filename.ts"
              className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && dialogs.handleCreateFile()}
            />
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={dialogs.closeAllDialogs} className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded transition-colors">
                {t('fileTree.cancel')}
              </button>
              <button onClick={dialogs.handleCreateFile} className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 rounded transition-colors">
                {t('fileTree.create')}
              </button>
            </div>
          </DialogContent>
        </DialogOverlay>
      )}

      {dialogs.showNewFolderDialog && (
        <DialogOverlay onClose={() => dialogs.closeAllDialogs()}>
          <DialogContent title={t('fileTree.newFolder')} icon={<FolderPlus className="h-5 w-5 text-yellow-400" />}>
            <input
              type="text"
              value={dialogs.dialogInput}
              onChange={(e) => dialogs.setDialogInput(e.target.value)}
              placeholder="folder-name"
              className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && dialogs.handleCreateFolder()}
            />
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={dialogs.closeAllDialogs} className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded transition-colors">
                {t('fileTree.cancel')}
              </button>
              <button onClick={dialogs.handleCreateFolder} className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 rounded transition-colors">
                {t('fileTree.create')}
              </button>
            </div>
          </DialogContent>
        </DialogOverlay>
      )}

      {dialogs.showRenameDialog && (
        <DialogOverlay onClose={() => dialogs.closeAllDialogs()}>
          <DialogContent title={t('fileTree.rename')} icon={<Edit3 className="h-5 w-5 text-green-400" />}>
            <input
              type="text"
              value={dialogs.dialogInput}
              onChange={(e) => dialogs.setDialogInput(e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            />
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={dialogs.closeAllDialogs} className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded transition-colors">
                {t('fileTree.cancel')}
              </button>
              <button onClick={handleRename} className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 rounded transition-colors">
                {t('fileTree.rename')}
              </button>
            </div>
          </DialogContent>
        </DialogOverlay>
      )}

      {dialogs.showDeleteConfirm && dialogs.dialogTarget && (
        <DialogOverlay onClose={() => dialogs.closeAllDialogs()}>
          <DialogContent title={t('fileTree.delete')} icon={<Trash2 className="h-5 w-5 text-red-400" />}>
            <p className="text-gray-300">
              {t('fileTree.deleteConfirm')}{' '}
              <span className="font-semibold text-red-400">{dialogs.dialogTarget.name}</span>?
            </p>
            {dialogs.dialogTarget.type === 'directory' && (
              <p className="text-yellow-400 text-sm mt-2">
                {t('fileTree.deleteWarning')}
              </p>
            )}
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={dialogs.closeAllDialogs} className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded transition-colors">
                {t('fileTree.cancel')}
              </button>
              <button onClick={handleDelete} className="px-3 py-1.5 text-sm bg-red-600 hover:bg-red-500 rounded transition-colors">
                {t('fileTree.delete')}
              </button>
            </div>
          </DialogContent>
        </DialogOverlay>
      )}
    </div>
  );
};

export default FileTreePage;
