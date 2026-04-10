/**
 * VibeCodingPage - OpenVibe Studio: NCO-based Vibe Coding Platform
 *
 * Project Prometheus: Next-generation 'Vibe Coding' platform using
 * NCO (Neural CLI Orchestrator) and open-source technologies.
 *
 * Features:
 * - WebContainer-powered browser-based development
 * - NCO Cognitive Loop (OODAR pattern) for AI-driven development
 * - Search-Replace Block code modification (Aider-style)
 * - MCP (Model Context Protocol) for external tool integration
 * - Real-time preview with device simulation
 * - Integrated terminal with PTY support
 * - Monaco Editor with full LSP support
 */

import { useState, useEffect, useCallback, memo, Suspense, lazy, useMemo } from 'react';
import {
  Sparkles,
  Code2,
  Eye,
  LayoutGrid,
  Settings,
  Monitor,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelRightClose,
  PanelBottomClose,
  Terminal as TerminalIcon,
  Play,
  Square,
  RotateCw,
  Plus,
  FolderPlus,
  Download,
  Upload,
  Moon,
  Sun,
  Loader2,
  AlertCircle,
  Trash2,
  FolderOpen,
  History,
  Save,
  Undo2,
  Clock,
  ChevronDown,
  Copy,
  GitBranch,
  Shield,
  Layers,
  MessageSquare,
  Wifi,
  WifiOff,
  FileCode2,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { GripVertical, GripHorizontal } from 'lucide-react';

// Import hooks and store
import { useVibeStore, type LayoutMode, type VibeProject, type PanelState, type VibeElementInfo } from '@/stores/vibe-store';
import { sendToVibeEditorBridge } from '@/lib/vibe/vibe-editor-bridge';
import { processStyleChange, type StyleChange } from '@/lib/vibe/style-sync-engine';
import { camelToKebab } from '@/lib/vibe/css-to-tailwind';
import { reorderJSXChildren, changeJSXProp } from '@/lib/vibe/vibe-ast-engine';
import { VibeTransaction } from '@/lib/vibe/vibe-transaction';
import { vibePerfMonitor, PerfOps } from '@/lib/vibe/vibe-perf-monitor';
import { useVibeProject } from '@/hooks/useVibeProject';
import { useVibeKeyboard } from '@/hooks/useVibeKeyboard';
import { useVibeAutoRecovery } from '@/hooks/useVibeAutoRecovery';
import { useVibeGit } from '@/hooks/useVibeGit';
import { useVibePipeline } from '@/hooks/useVibePipeline';
import { useVibeDeploy } from '@/hooks/useVibeDeploy';
import { useVibeWebImport } from '@/hooks/useVibeWebImport';
import { useVibeImageToCode } from '@/hooks/useVibeImageToCode';

// Lazy load heavy components
const VibeChat = lazy(() => import('@/components/vibe/VibeChat'));
const VibeEditor = lazy(() => import('@/components/vibe/VibeEditor'));
const VibeFileTree = lazy(() => import('@/components/vibe/VibeFileTree'));
const VibePreview = lazy(() => import('@/components/vibe/VibePreview'));
const VibeTerminal = lazy(() => import('@/components/vibe/VibeTerminal'));
const VibeSettings = lazy(() => import('@/components/vibe/VibeSettings'));
const VibeElementPropertyPanel = lazy(() => import('@/components/vibe/VibeElementPropertyPanel'));
const VibeComponentTree = lazy(() => import('@/components/vibe/VibeComponentTree'));
const VibeBoxModelOverlay = lazy(() => import('@/components/vibe/VibeBoxModelOverlay'));
const VibeArtifactPanel = lazy(() => import('@/components/vibe/VibeArtifactPanel'));
const VibeBranchManager = lazy(() => import('@/components/vibe/VibeBranchManager'));
const VibeVersionHistory = lazy(() => import('@/components/vibe/VibeVersionHistory'));
const VibeDualPreview = lazy(() => import('@/components/vibe/VibeDualPreview'));
const VibeResponsiveRuler = lazy(() => import('@/components/vibe/VibeResponsiveRuler'));
const VibeCloneDialog = lazy(() => import('@/components/vibe/VibeCloneDialog'));
const VibeDeployDialog = lazy(() => import('@/components/vibe/VibeDeployDialog'));
const VibeLayerPanel = lazy(() => import('@/components/vibe/VibeLayerPanel'));
const VibeSecurityPanel = lazy(() => import('@/components/vibe/VibeSecurityPanel'));
const VibeBreadcrumb = lazy(() => import('@/components/vibe/VibeBreadcrumb'));
const VibeGitPanel = lazy(() => import('@/components/vibe/VibeGitPanel'));
const VibeContextTab = lazy(() => import('@/components/vibe/VibeContextTab'));
import { parseDomPath } from '@/components/vibe/VibeBreadcrumb';

// Error Boundary with auto-fix
import { VibeErrorBoundary } from '@/components/vibe/VibeErrorBoundary';

import { componentLogger } from '@/lib/logger';
// Layout keyboard shortcut hints
const LAYOUT_SHORTCUTS: Record<string, { key: string; label: string }> = {
  fileTree: { key: 'Cmd+B', label: 'Toggle Sidebar' },
  terminal: { key: 'Cmd+`', label: 'Toggle Terminal' },
  preview: { key: 'Cmd+Shift+P', label: 'Toggle Preview' },
  chat: { key: 'Cmd+Shift+C', label: 'Toggle Chat' },
};

// Loading fallback component
const LoadingSpinner = memo(function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center h-full">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );
});

// Main Component
export function VibeCodingPage() {
  // Store state
  const {
    currentProject,
    recentProjects, // Get recent projects
    isProjectLoading,
    loadingStage,
    loadingMessage,
    fileTree,
    openFiles,
    activeFile,
    terminalSessions,
    previewUrl,
    previewPort,
    isPreviewLoading,
    previewError,
    messages,
    isAIThinking,
    cognitiveState,
    layoutMode,
    panels,
    panelAnimationEnabled,
    sidebarWidth,
    terminalHeight,
    chatWidth,
    editorTheme,
    fontSize,
    wordWrap,
    minimap,
    setLayoutMode,
    togglePanel,
    setPanelAnimationEnabled,
    setSidebarWidth,
    setTerminalHeight,
    setEditorTheme,
    openFile: storeOpenFile,
    closeFile: storeCloseFile,
    setActiveFile,
    updateFileContent,
    addMessage,
    setAIThinking,
    setCognitiveState,
    appendTerminalOutput,
    setPreviewLoading,
    createNewProject,
    loadRecentProjects,
    // Element selection state
    selectedElement,
    hoveredElement,
    isEditMode,
    setSelectedElement,
    setHoveredElement,
    setEditMode,
    clearElementSelection,
    pushElementHistory,
    undoElementChange,
    redoElementChange,
    toggleElementSelection,
    pushBatchHistory,
    selectedElements,
    setComponentTree,
    // Source navigation
    setPendingCursorPosition,
    // Checkpoint state
    checkpoints,
    createCheckpoint,
    restoreCheckpoint,
    deleteCheckpoint,
    loadCheckpoints,
    // Auto-recovery state
    autoRecoveryStatus,
    autoRecoveryMessage,
    setPreviewError,
    // Artifact state (bolt.diy pattern)
    artifacts,
    activeArtifact,
    fileLocks,
  } = useVibeStore();

  // Load recent projects from localStorage on mount
  useEffect(() => {
    loadRecentProjects();
  }, [loadRecentProjects]);

  // Load checkpoints when project changes
  useEffect(() => {
    if (currentProject?.id) {
      loadCheckpoints();
    }
  }, [currentProject?.id, loadCheckpoints]);

  // Panel transition animation config
  const panelTransition = useMemo(() => ({
    initial: { opacity: 0, scale: 0.98 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.98 },
    transition: { duration: 0.15, ease: 'easeOut' }
  }), []);

  // Checkpoint dropdown state
  const [showCheckpointDropdown, setShowCheckpointDropdown] = useState(false);
  const [checkpointDescription, setCheckpointDescription] = useState('');
  const [isCreatingCheckpoint, setIsCreatingCheckpoint] = useState(false);

  // Confirmation dialog state (replaces window.confirm)
  const [confirmDialog, setConfirmDialog] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);
  // Toast notification state (replaces alert)
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-dismiss toast after 5 seconds
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Checkpoint handlers
  const handleCreateCheckpoint = useCallback(async () => {
    if (!checkpointDescription.trim()) return;
    setIsCreatingCheckpoint(true);
    try {
      await createCheckpoint(checkpointDescription, 'manual');
      setCheckpointDescription('');
      setShowCheckpointDropdown(false);
    } catch (err) {
      componentLogger.error('Checkpoint creation failed:', err);
    } finally {
      setIsCreatingCheckpoint(false);
    }
  }, [checkpointDescription, createCheckpoint]);

  const handleRestoreCheckpoint = useCallback((id: string) => {
    setConfirmDialog({
      message: '현재 작업 상태를 이 체크포인트로 복원하시겠습니까?',
      onConfirm: async () => {
        await restoreCheckpoint(id);
        setShowCheckpointDropdown(false);
        setConfirmDialog(null);
      },
    });
  }, [restoreCheckpoint]);

  const handleDeleteCheckpoint = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDialog({
      message: '이 체크포인트를 삭제하시겠습니까?',
      onConfirm: async () => {
        await deleteCheckpoint(id);
        setConfirmDialog(null);
      },
    });
  }, [deleteCheckpoint]);

  // CrossOriginIsolated check for WebContainer
  const [isCrossOriginIsolated, setIsCrossOriginIsolated] = useState<boolean | null>(null);
  const [webContainerError, setWebContainerError] = useState<string | null>(null);

  // Check crossOriginIsolated status on mount
  useEffect(() => {
    const isolated = typeof window !== 'undefined' && window.crossOriginIsolated;
    setIsCrossOriginIsolated(isolated);
    componentLogger.info('[OpenVibe] crossOriginIsolated:', isolated);

    if (!isolated) {
      setWebContainerError(
        'WebContainer requires crossOriginIsolated context. ' +
        'Please hard refresh (Ctrl+Shift+R) to reload with proper headers.'
      );
      componentLogger.warn('[OpenVibe] crossOriginIsolated is false - WebContainer will not work');
      componentLogger.warn('[OpenVibe] Required headers: COEP: credentialless, COOP: same-origin');
    }
  }, []);

  // Project hook - autoStart ENABLED for better UX
  // Dev server starts automatically when:
  // 1. Project opens (after npm install completes)
  // 2. AI completes coding task (if autoPreviewAfterCoding is true)
  const project = useVibeProject({
    autoStartDevServer: true, // FIX: Auto-start dev server for immediate preview
    autoPreviewAfterCoding: true, // Auto-preview after AI coding completes
  });

  // NOTE: Auto-restore logic is now handled in useVibeProject hook

  // Auto-recovery hook - orchestrates fully automatic error fixing
  const autoRecovery = useVibeAutoRecovery({
    sendMessage: project.sendMessage,
    refreshPreview: () => project.restartDevServer(),
    restartDevServer: () => project.restartDevServer(),
    autoFixMissingFile: project.autoFixMissingFile,
    autoFixAvailable: project.autoFixAvailable,
    enabled: true,
    maxAttempts: 5,
  });

  // Phase C hooks: connect Phase B UI to backend libs
  const vibeGit = useVibeGit({ enabled: !!currentProject, autoRefreshMs: 30000 });
  const vibePipeline = useVibePipeline();
  const vibeDeploy = useVibeDeploy();
  const vibeWebImport = useVibeWebImport(currentProject?.name ?? '');
  const vibeImageToCode = useVibeImageToCode();

  // Local state
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectFramework, setNewProjectFramework] = useState<'react' | 'vue' | 'svelte' | 'next' | 'node'>('react');
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDeployDialog, setShowDeployDialog] = useState(false);
  const [showCloneDialog, setShowCloneDialog] = useState(false);
  const [showBranchManager, setShowBranchManager] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);

  // Handle new project creation
  const handleCreateProject = useCallback(async () => {
    if (!newProjectName.trim()) return;

    setIsCreatingProject(true);
    try {
      await project.createProject(newProjectName, newProjectFramework);
      setShowNewProjectDialog(false);
      setNewProjectName('');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create project';
      componentLogger.error('[VibeCodingPage] Failed to create project:', error);
      setToastMessage(`프로젝트 생성 실패: ${errorMessage}`);
    } finally {
      setIsCreatingProject(false);
    }
  }, [newProjectName, newProjectFramework, project]);

  // Handle file operations
  const handleFileSelect = useCallback((path: string) => {
    project.openFile(path);
  }, [project]);

  const handleFileClose = useCallback((path: string) => {
    project.closeFile(path);
  }, [project]);

  const handleFileContentChange = useCallback((content: string) => {
    project.updateContent(content);
  }, [project]);

  const handleFileSave = useCallback((path: string) => {
    project.saveFile(path);
  }, [project]);

  const handleFileCreate = useCallback((path: string) => {
    project.createFile(path);
  }, [project]);

  const handleFileDelete = useCallback((path: string) => {
    project.deleteFile(path);
  }, [project]);

  const handleFileRename = useCallback((oldPath: string, newPath: string) => {
    project.renameFile(oldPath, newPath);
  }, [project]);

  // Handle terminal
  const handleTerminalCommand = useCallback((command: string) => {
    project.runCommand(command);
  }, [project]);

  const handleTerminalKill = useCallback(() => {
    project.killProcess();
  }, [project]);

  const handleTerminalClear = useCallback(() => {
    project.clearTerminalOutput();
  }, [project]);

  // Handle Bug Fix - route through auto-recovery system first
  const handleBugFix = useCallback((errorMessage: string) => {
    // Auto-recovery system handles the full pipeline
    autoRecovery.onTerminalError(errorMessage);
  }, [autoRecovery]);

  // Handle preview
  const handlePreviewRefresh = useCallback(() => {
    project.restartDevServer();
  }, [project]);

  // Handle element editing
  const handleEditModeChange = useCallback((enabled: boolean) => {
    setEditMode(enabled);
  }, [setEditMode]);

  const handleElementSelected = useCallback((element: VibeElementInfo) => {
    setSelectedElement(element);
    componentLogger.info('[VibeCodingPage] Element selected:', element.selector);

    // Navigate to source code if source location available
    if (element.sourceLocation) {
      const { file, line, column } = element.sourceLocation;
      componentLogger.info(`[VibeCodingPage] Source: ${file}:${line}:${column}`);

      // Find or create file entry and open it
      const existingFile = openFiles.find(f => f.path === file || f.path.endsWith(file));
      if (existingFile) {
        setActiveFile(existingFile.path);
        setPendingCursorPosition({ line, column });
      } else {
        // Open the file via project if available, then set cursor
        if (project) {
          project.openFile(file);
          setPendingCursorPosition({ line, column });
        }
      }
    }
  }, [setSelectedElement, openFiles, setActiveFile, setPendingCursorPosition, project]);

  const handleElementHovered = useCallback((element: VibeElementInfo | null) => {
    setHoveredElement(element);
  }, [setHoveredElement]);

  // Breadcrumb: parse selected element's DOM path
  const breadcrumbPath = useMemo(
    () => (selectedElement?.path ? parseDomPath(selectedElement.path) : []),
    [selectedElement?.path]
  );

  const handleBreadcrumbSelect = useCallback((selector: string, _depth: number) => {
    // Send message to preview iframe to select the parent element
    const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
    if (previewIframe) {
      sendToVibeEditorBridge(previewIframe, {
        type: 'vibe-select-element',
        selector,
      });
    }
  }, []);

  const styleSyncMode = useVibeStore(s => s.styleSyncMode);
  const setStyleSyncMode = useVibeStore(s => s.setStyleSyncMode);
  const boxModelVisible = useVibeStore(s => s.boxModelVisible);
  const toggleBoxModel = useVibeStore(s => s.toggleBoxModel);
  const canUndo = useVibeStore(s => s.elementHistory.length > 0);
  const canRedo = useVibeStore(s => s.redoHistory.length > 0);

  // Undo handler - restores previous style value
  const handleUndo = useCallback(() => {
    const entry = undoElementChange();
    if (!entry || entry.type !== 'single') return;
    if (entry.action !== 'style' || !entry.previousValue) return;
    // Apply reverted style to iframe
    const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
    if (previewIframe && entry.element.selector) {
      const [prop] = (entry.newValue || '').split(':').length > 1
        ? [entry.newValue!.split(':')[0]?.trim()]
        : [entry.action];
      // previousValue stores "property:oldValue" format from pushElementHistory
      sendToVibeEditorBridge(previewIframe, {
        type: 'vibe-update-style',
        selector: entry.element.selector,
        property: prop || '',
        value: entry.previousValue
      });
    }
  }, [undoElementChange]);

  // Redo handler - re-applies the undone change
  const handleRedo = useCallback(() => {
    const entry = redoElementChange();
    if (!entry || entry.type !== 'single') return;
    if (entry.action !== 'style' || !entry.newValue) return;
    const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
    if (previewIframe && entry.element.selector) {
      sendToVibeEditorBridge(previewIframe, {
        type: 'vibe-update-style',
        selector: entry.element.selector,
        property: entry.action,
        value: entry.newValue
      });
    }
  }, [redoElementChange]);

  // Batch style change for multi-selected elements
  const handleBatchStyleChange = useCallback((property: string, value: string) => {
    const elements = selectedElements;
    if (elements.length === 0) return;
    const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
    const tx = new VibeTransaction();
    for (const el of elements) {
      const oldValue = el.styles?.[property] || '';
      tx.addChange(el, property, oldValue, value);
      if (previewIframe) {
        sendToVibeEditorBridge(previewIframe, {
          type: 'vibe-update-style',
          selector: el.selector,
          property,
          value,
        });
      }
    }
    tx.commit(pushBatchHistory);
  }, [selectedElements, pushBatchHistory]);

  // Prop change via AST engine
  const handlePropChange = useCallback(async (propName: string, value: string, type: string) => {
    if (!selectedElement?.sourceLocation?.file || !project) return;
    try {
      const sourceFile = selectedElement.sourceLocation.file;
      const fileContent = await project.readFile(sourceFile);
      if (!fileContent) return;
      const result = await changeJSXProp({
        filePath: sourceFile,
        sourceLocation: {
          line: selectedElement.sourceLocation.line || 1,
          column: selectedElement.sourceLocation.column || 0,
        },
        propName,
        propValue: value,
        propType: type as 'string' | 'number' | 'boolean' | 'expression',
      }, fileContent);
      if (result.success) {
        project.applyCodeChange(sourceFile, fileContent, result.newCode);
      }
    } catch (err) {
      componentLogger.warn('[VibeCoding] Prop change failed:', err);
    }
  }, [selectedElement, project]);

  // Keyboard shortcuts for undo/redo in edit mode
  useEffect(() => {
    if (!isEditMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditMode, handleUndo, handleRedo]);

  // Global Escape key handler for closing dialogs
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showSettings) { setShowSettings(false); return; }
      if (showDeployDialog) { setShowDeployDialog(false); return; }
      if (showCloneDialog) { setShowCloneDialog(false); return; }
      if (showBranchManager) { setShowBranchManager(false); return; }
      if (showVersionHistory) { setShowVersionHistory(false); return; }
      if (showSecurityPanel) { setShowSecurityPanel(false); return; }
      if (showLayerPanel) { setShowLayerPanel(false); return; }
      if (showNewProjectDialog) { setShowNewProjectDialog(false); return; }
      if (showCheckpointDropdown) { setShowCheckpointDropdown(false); return; }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showSettings, showDeployDialog, showCloneDialog, showBranchManager, showVersionHistory, showSecurityPanel, showLayerPanel, showNewProjectDialog, showCheckpointDropdown]);

  const handleElementStyleChange = useCallback((property: string, value: string) => {
    if (!selectedElement) return;

    // 1. Send live style update to preview iframe (instant visual feedback)
    const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
    if (previewIframe) {
      sendToVibeEditorBridge(previewIframe, {
        type: 'vibe-update-style',
        selector: selectedElement.selector,
        property,
        value
      });
    }

    // Record in history for undo
    pushElementHistory({
      action: 'style',
      element: selectedElement,
      previousValue: selectedElement.styles[property as keyof typeof selectedElement.styles],
      newValue: value
    });

    // 2. Apply style change to source code via Style Sync Engine
    if (selectedElement.sourceLocation && project) {
      const sourceFile = selectedElement.sourceLocation.file;
      const kebabProperty = property.includes('-') ? property : camelToKebab(property);

      // Read file content and apply code change
      const stopRead = vibePerfMonitor.start(PerfOps.FILE_READ, { file: sourceFile });
      project.readFile(sourceFile).then((fileContent: string | null) => {
        stopRead();
        if (!fileContent) return;

        const styleChange: StyleChange = {
          selector: selectedElement.selector,
          property: kebabProperty,
          value,
          sourceLocation: {
            ...selectedElement.sourceLocation!,
            elementType: selectedElement.tagName || 'div',
          },
        };

        const result = processStyleChange(fileContent, styleChange, styleSyncMode);

        if (result.success && result.searchReplace) {
          // Apply the search-replace block to the source file
          const stopWrite = vibePerfMonitor.start(PerfOps.FILE_WRITE, { file: sourceFile });
          project.applyCodeChange(sourceFile, result.searchReplace.searchBlock, result.searchReplace.replaceBlock);
          stopWrite();
          componentLogger.info('[VibeCodingPage] Style synced to code:', result.description);
        }
      }).catch((err: Error) => {
        stopRead();
        componentLogger.warn('[VibeCodingPage] Style sync failed:', err.message);
      });
    }

    componentLogger.info('[VibeCodingPage] Style updated:', selectedElement.selector, property, value);
  }, [selectedElement, pushElementHistory, project, styleSyncMode]);

  const handleElementTextChange = useCallback((newText: string) => {
    if (!selectedElement) return;

    const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
    if (previewIframe) {
      sendToVibeEditorBridge(previewIframe, {
        type: 'vibe-update-text',
        selector: selectedElement.selector,
        newText
      });

      pushElementHistory({
        action: 'text',
        element: selectedElement,
        previousValue: selectedElement.text,
        newValue: newText
      });

      componentLogger.info('[VibeCodingPage] Text updated:', selectedElement.selector, newText);
    }
  }, [selectedElement, pushElementHistory]);

  const handleAIAssistElement = useCallback((prompt: string) => {
    // Send element context to AI for assistance
    if (selectedElement) {
      const fullPrompt = `[시각 편집 모드]\n선택된 요소: ${selectedElement.selector}\n태그: ${selectedElement.tagName}\n현재 스타일: ${JSON.stringify(selectedElement.styles, null, 2)}\n\n요청: ${prompt}`;
      project.sendMessage(fullPrompt);
    }
  }, [selectedElement, project]);

  const handleClosePropertyPanel = useCallback(() => {
    clearElementSelection();
  }, [clearElementSelection]);

  // Listen for drag & drop events from the preview iframe
  useEffect(() => {
    function handleDragMessages(event: MessageEvent) {
      const { data } = event;
      if (!data?.type) return;

      if (data.type === 'vibe-element-positioned' && data.source && project) {
        // Absolute position change: apply top/left via Style Sync Engine
        const sourceFile = data.source.file;
        project.readFile(sourceFile).then((content: string | null) => {
          if (!content) return;
          // Apply top change
          const topResult = processStyleChange(content, {
            selector: '', property: 'top', value: `${data.top}px`,
            sourceLocation: data.source,
          }, styleSyncMode);
          if (topResult.success && topResult.searchReplace) {
            project.applyCodeChange(sourceFile, topResult.searchReplace.searchBlock, topResult.searchReplace.replaceBlock);
          }
          // Apply left change (read fresh content)
          project.readFile(sourceFile).then((content2: string | null) => {
            if (!content2) return;
            const leftResult = processStyleChange(content2, {
              selector: '', property: 'left', value: `${data.left}px`,
              sourceLocation: data.source,
            }, styleSyncMode);
            if (leftResult.success && leftResult.searchReplace) {
              project.applyCodeChange(sourceFile, leftResult.searchReplace.searchBlock, leftResult.searchReplace.replaceBlock);
            }
          });
        }).catch((err: Error) => componentLogger.warn('[VibeCodingPage] Drag position sync failed:', err.message));
      }

      if (data.type === 'vibe-element-shift-click' && data.element) {
        toggleElementSelection(data.element);
      }

      if (data.type === 'vibe-component-tree' && data.tree) {
        setComponentTree(Array.isArray(data.tree) ? data.tree : [data.tree]);
      }

      if (data.type === 'vibe-element-moved') {
        const { sourceFile, sourceLine, sourceColumn, targetFile, targetLine, targetColumn, position } = data;
        if (sourceFile && targetFile && sourceFile === targetFile && project) {
          project.readFile(sourceFile).then(async (fileContent: string | null) => {
            if (!fileContent) return;
            const result = await reorderJSXChildren({
              filePath: sourceFile,
              sourceSelector: `${sourceFile}:${sourceLine}:${sourceColumn}`,
              targetSelector: `${targetFile}:${targetLine}:${targetColumn}`,
              position: position || 'before',
            }, fileContent);
            if (result.success) {
              project.applyCodeChange(sourceFile, fileContent, result.newCode);
              componentLogger.info('[VibeCodingPage] JSX reorder applied:', sourceFile);
            } else {
              componentLogger.warn('[VibeCodingPage] JSX reorder failed:', result.error);
            }
          });
        }
      }
    }

    window.addEventListener('message', handleDragMessages);
    return () => window.removeEventListener('message', handleDragMessages);
  }, [project, styleSyncMode]);

  const handlePreviewStart = useCallback(async () => {
    try {
      // Check if WebContainer is available
      if (isCrossOriginIsolated === false) {
        componentLogger.error('[OpenVibe] Cannot start dev server: crossOriginIsolated is false');
        alert('WebContainer unavailable. Please hard refresh (Ctrl+Shift+R) to enable crossOriginIsolated.');
        return;
      }
      await project.startDevServer();
    } catch (error) {
      componentLogger.error('[OpenVibe] Failed to start dev server:', error);
      const message = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to start dev server: ${message}`);
    }
  }, [project, isCrossOriginIsolated]);

  const handlePreviewStop = useCallback(() => {
    project.stopDevServer();
  }, [project]);

  // Handle AI-generated project from Welcome screen (Lovable-style)
  const handleAIGenerate = useCallback(async (prompt: string) => {
    try {
      // Auto-create a React project with a name derived from the prompt
      const projectName = prompt.slice(0, 30).replace(/[^a-zA-Z0-9가-힣\s]/g, '').trim() || 'AI Project';
      await project.createProject(projectName, 'react');
      // After project loads, send the prompt to AI chat
      setTimeout(() => {
        project.sendMessage(prompt);
      }, 2000);
    } catch (error) {
      componentLogger.error('[VibeCoding] AI generate failed:', error);
      setToastMessage('프로젝트 생성 실패');
    }
  }, [project]);

  // Handle AI chat
  const handleSendMessage = useCallback((content: string) => {
    project.sendMessage(content);
  }, [project]);

  const handleAbortAI = useCallback(() => {
    project.abortAI();
  }, [project]);

  // Toggle theme
  const handleToggleTheme = useCallback(() => {
    setEditorTheme(editorTheme === 'vs-dark' ? 'light' : 'vs-dark');
  }, [editorTheme, setEditorTheme]);

  // Toggle settings
  const handleToggleSettings = useCallback(() => {
    setShowSettings(prev => !prev);
  }, []);

  // Keyboard shortcuts handler (must be after all handlers are defined)
  useVibeKeyboard({
    enabled: true,
    onSave: handleFileSave,
    onNewFile: () => handleFileCreate('/untitled.ts'),
    onToggleSidebar: () => togglePanel('fileTree'),
    onToggleTerminal: () => togglePanel('terminal'),
    onTogglePreview: () => togglePanel('preview'),
    onToggleChat: () => togglePanel('chat'),
    onAbortAI: handleAbortAI,
    onZenMode: () => setLayoutMode(layoutMode === 'zen' ? 'default' : 'zen')
  });

  // Get active terminal output
  const activeTerminal = useMemo(() => terminalSessions.find(s => s.id === 'main') || null, [terminalSessions]);
  const terminalOutput = useMemo(() => activeTerminal?.output || project.terminalOutput || [], [activeTerminal, project.terminalOutput]);

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <Header
        project={currentProject}
        layoutMode={layoutMode}
        panels={panels}
        editorTheme={editorTheme}
        isServerRunning={project.isServerRunning}
        isProjectLoading={isProjectLoading}
        loadingStage={loadingStage}
        loadingMessage={loadingMessage}
        onLayoutChange={setLayoutMode}
        onTogglePanel={togglePanel}
        onToggleTheme={handleToggleTheme}
        onNewProject={() => setShowNewProjectDialog(true)}
        onStartServer={handlePreviewStart}
        onStopServer={handlePreviewStop}
        onToggleSettings={handleToggleSettings}
        onCloseProject={project.closeProject}
        onDeploy={currentProject ? () => setShowDeployDialog(true) : undefined}
        onBranchManager={currentProject ? () => togglePanel('git') : undefined}
        onVersionHistory={currentProject ? () => setShowVersionHistory(true) : undefined}
        onSecurityScan={currentProject ? () => setShowSecurityPanel(true) : undefined}
        onExportZip={currentProject ? () => {
          import('@/lib/vibe/export-utils').then(({ exportProjectAsZip }) => {
            const files: Record<string, string> = {};
            const flatten = (nodes: typeof fileTree) => {
              for (const node of nodes) {
                if (node.type === 'file' && node.content) {
                  files[node.path] = node.content;
                }
                if (node.children) flatten(node.children);
              }
            };
            flatten(fileTree);
            exportProjectAsZip(currentProject.name, files);
          });
        } : undefined}
        checkpoints={checkpoints}
        showCheckpointDropdown={showCheckpointDropdown}
        setShowCheckpointDropdown={setShowCheckpointDropdown}
        checkpointDescription={checkpointDescription}
        setCheckpointDescription={setCheckpointDescription}
        isCreatingCheckpoint={isCreatingCheckpoint}
        onCreateCheckpoint={handleCreateCheckpoint}
        onRestoreCheckpoint={handleRestoreCheckpoint}
        onDeleteCheckpoint={handleDeleteCheckpoint}
      />

      {/* WebContainer Warning Banner */}
      {isCrossOriginIsolated === false && (
        <div className="bg-yellow-500/20 border-b border-yellow-500/30 px-4 py-2 flex items-center gap-2 text-yellow-200 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>
            WebContainer unavailable: crossOriginIsolated is false.
            Please <button onClick={() => window.location.reload()} className="underline font-medium">hard refresh</button> (Ctrl+Shift+R) to reload with proper headers.
          </span>
        </div>
      )}

      {/* Main Content Wrapper - relative for WelcomeOverlay positioning */}
      <div className="relative flex-1 overflow-hidden">
        {/* Slide-in Chat Sidebar (bolt.diy pattern) */}
        <AnimatePresence>
          {panels.chat && (
            <motion.div
              key="chat-sidebar"
              initial={panelAnimationEnabled ? { x: -340, opacity: 0 } : { x: 0, opacity: 1 }}
              animate={panelAnimationEnabled ? { x: 0, opacity: 1 } : { x: 0, opacity: 1 }}
              exit={panelAnimationEnabled ? { x: -340, opacity: 0 } : { x: -340, opacity: 0 }}
              transition={panelAnimationEnabled ? { type: 'spring', stiffness: 300, damping: 30 } : { duration: 0 }}
              className="absolute left-0 top-0 bottom-0 w-[340px] z-30 bg-card border-r border-border flex flex-col shadow-xl"
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeChat
                  messages={messages}
                  isThinking={isAIThinking}
                  cognitiveState={cognitiveState}
                  onSendMessage={handleSendMessage}
                  onAbort={handleAbortAI}
                />
              </Suspense>
              {/* Artifact Panel - shows during/after AI code generation */}
              {(activeArtifact || artifacts.length > 0) && (
                <div className="h-44 flex-shrink-0 border-t border-border">
                  <Suspense fallback={<LoadingSpinner />}>
                    <VibeArtifactPanel
                      artifacts={artifacts}
                      activeArtifact={activeArtifact}
                      fileLocks={fileLocks}
                      pipelineStages={vibePipeline.pipelineStages}
                      qualityGates={vibePipeline.qualityGates}
                      onRetryStage={vibePipeline.retryStage}
                    />
                  </Suspense>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content - Using react-resizable-panels */}
        <div
          className="h-full w-full transition-[margin] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{ marginLeft: panels.chat ? 340 : 0 }}
        >
        {layoutMode === 'preview-focus' ? (
          /* Preview-focus mode: full-width preview without PanelGroup constraints */
          <div className="h-full w-full overflow-hidden relative flex flex-col">
            {isEditMode && breadcrumbPath.length > 0 && (
              <Suspense fallback={null}>
                <VibeBreadcrumb elementPath={breadcrumbPath} onSelectElement={handleBreadcrumbSelect} />
              </Suspense>
            )}
            <Suspense fallback={<LoadingSpinner />}>
              <div className="flex-1 flex min-w-0 min-h-0">
                <div className="flex-1 min-w-0 relative">
                  <VibePreview
                    url={previewUrl}
                    port={previewPort}
                    isLoading={isPreviewLoading || isProjectLoading}
                    loadingStage={loadingStage}
                    loadingMessage={loadingMessage}
                    isServerRunning={project.isServerRunning}
                    error={previewError || webContainerError}
                    onRefresh={handlePreviewRefresh}
                    onStart={handlePreviewStart}
                    onStop={handlePreviewStop}
                    isEditMode={isEditMode}
                    selectedElement={selectedElement}
                    onEditModeChange={handleEditModeChange}
                    onElementSelected={handleElementSelected}
                    onElementHovered={handleElementHovered}
                    autoFixAvailable={project.autoFixAvailable}
                    onAutoFix={project.autoFixMissingFile}
                    onPreviewError={(errorMsg: string) => {
                      setPreviewError(errorMsg);
                      autoRecovery.onIframeError(errorMsg);
                    }}
                    fileTree={fileTree}
                    openFiles={openFiles as Array<{ path: string; name: string; content?: string }>}
                  />
                </div>
              </div>
            </Suspense>
          </div>
        ) : (
        <PanelGroup direction="horizontal" className="h-full w-full" autoSaveId="vibe-main-layout-v4">

        {/* Center: File Tree + Editor + Terminal */}
        <Panel id="center" defaultSize={panels.preview ? 65 : 100} minSize={25}>
          <PanelGroup direction="horizontal" autoSaveId="vibe-center-layout">
            {/* File Tree Sidebar */}
            {panels.fileTree && (
              <>
                <Panel
                  id="filetree"
                  defaultSize={20}
                  minSize={10}
                  maxSize={35}
                  collapsible
                  className="border-r border-border"
                >
                  <Suspense fallback={<LoadingSpinner />}>
                    <VibeFileTree
                      tree={fileTree}
                      activeFilePath={activeFile?.path || null}
                      projectId={currentProject?.id}
                      onFileSelect={handleFileSelect}
                      onFileCreate={handleFileCreate}
                      onFileDelete={handleFileDelete}
                      onFileRename={handleFileRename}
                      isLoading={isProjectLoading}
                    />
                  </Suspense>
                </Panel>
                <PanelResizeHandle className="w-1 bg-border hover:bg-primary/50 transition-colors group flex items-center justify-center">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <GripVertical className="w-3 h-6 text-muted-foreground" />
                  </div>
                </PanelResizeHandle>
              </>
            )}

            {/* Editor + Terminal */}
            <Panel id="editor-terminal" defaultSize={80} minSize={40}>
              <PanelGroup direction="vertical" autoSaveId="vibe-editor-terminal">
                {/* Editor */}
                <Panel id="editor" defaultSize={panels.terminal ? 70 : 100} minSize={30}>
                  <Suspense fallback={<LoadingSpinner />}>
                    <VibeEditor
                      files={openFiles}
                      activeFile={activeFile}
                      onFileSelect={(path) => setActiveFile(path)}
                      onFileClose={handleFileClose}
                      onContentChange={handleFileContentChange}
                      onSave={handleFileSave}
                      theme={editorTheme}
                      fontSize={fontSize}
                      wordWrap={wordWrap}
                      minimap={minimap}
                    />
                  </Suspense>
                </Panel>

                {/* Terminal */}
                {panels.terminal && (
                  <>
                    <PanelResizeHandle className="h-1 bg-border hover:bg-primary/50 transition-colors group flex items-center justify-center">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <GripHorizontal className="w-6 h-3 text-muted-foreground" />
                      </div>
                    </PanelResizeHandle>
                    <Panel
                      id="terminal"
                      defaultSize={30}
                      minSize={10}
                      maxSize={60}
                      collapsible
                    >
                      <Suspense fallback={<LoadingSpinner />}>
                        <VibeTerminal
                          output={terminalOutput}
                          isRunning={project.isCommandRunning}
                          onCommand={handleTerminalCommand}
                          onKill={handleTerminalKill}
                          onClear={handleTerminalClear}
                          onResize={setTerminalHeight}
                          onBugFix={handleBugFix}
                          height={terminalHeight}
                          fillContainer={true}
                        />
                      </Suspense>
                    </Panel>
                  </>
                )}
              </PanelGroup>
            </Panel>
          </PanelGroup>
        </Panel>

        {/* Right Panel: Preview */}
        {panels.preview && (
          <>
            <PanelResizeHandle className="w-1 bg-border hover:bg-primary/50 transition-colors group flex items-center justify-center">
              <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="w-3 h-6 text-muted-foreground" />
              </div>
            </PanelResizeHandle>
            <Panel
              id="preview"
              defaultSize={35}
              minSize={22}
              maxSize={60}
              collapsible
              className="border-l border-border overflow-hidden relative flex flex-col"
            >
              {isEditMode && breadcrumbPath.length > 0 && (
                <Suspense fallback={null}>
                  <VibeBreadcrumb elementPath={breadcrumbPath} onSelectElement={handleBreadcrumbSelect} />
                </Suspense>
              )}
              <Suspense fallback={<LoadingSpinner />}>
                <div className="flex-1 flex min-w-0 min-h-0">
                  <div className={`flex-1 min-w-0 relative ${selectedElement && isEditMode ? 'border-r border-border' : ''}`}>
                    <VibePreview
                      url={previewUrl}
                      port={previewPort}
                      isLoading={isPreviewLoading || isProjectLoading}
                      loadingStage={loadingStage}
                      loadingMessage={loadingMessage}
                      isServerRunning={project.isServerRunning}
                      error={previewError || webContainerError}
                      onRefresh={handlePreviewRefresh}
                      onStart={handlePreviewStart}
                      onStop={handlePreviewStop}
                      isEditMode={isEditMode}
                      selectedElement={selectedElement}
                      onEditModeChange={handleEditModeChange}
                      onElementSelected={handleElementSelected}
                      onElementHovered={handleElementHovered}
                      // Auto-fix functionality
                      autoFixAvailable={project.autoFixAvailable}
                      onAutoFix={project.autoFixMissingFile}
                      // Auto-recovery system callback + store error for continuation loop
                      onPreviewError={(errorMsg: string) => {
                        setPreviewError(errorMsg);
                        autoRecovery.onIframeError(errorMsg);
                      }}
                      // Pass file tree for component connection detection
                      fileTree={fileTree}
                      openFiles={openFiles as Array<{ path: string; name: string; content?: string }>}
                    />
                    {/* Box Model Overlay */}
                    {boxModelVisible && isEditMode && selectedElement?.boxModel && (
                      <Suspense fallback={null}>
                        <VibeBoxModelOverlay
                          rect={selectedElement.rect}
                          boxModel={selectedElement.boxModel}
                          iframeOffset={(() => {
                            const iframe = document.querySelector('iframe[title="Preview"]');
                            if (!iframe) return { x: 0, y: 0 };
                            const r = iframe.getBoundingClientRect();
                            return { x: r.x, y: r.y };
                          })()}
                        />
                      </Suspense>
                    )}
                    {/* Box Model Toggle Button */}
                    {isEditMode && selectedElement && (
                      <button
                        onClick={toggleBoxModel}
                        className={`absolute bottom-2 right-2 z-50 px-2 py-1 text-[10px] rounded border transition-colors ${boxModelVisible ? 'bg-purple-100 border-purple-300 text-purple-700' : 'bg-white/80 border-gray-200 text-gray-500 hover:bg-gray-100'}`}
                        title="Toggle Box Model overlay"
                      >
                        {boxModelVisible ? 'Box Model ON' : 'Box Model'}
                      </button>
                    )}
                  </div>
                  {/* Right side panel: Property Panel or Component Tree in edit mode */}
                  {isEditMode && (
                    <div className="w-64 flex-shrink-0 flex flex-col">
                      {selectedElement ? (
                        <Suspense fallback={<LoadingSpinner />}>
                          <VibeElementPropertyPanel
                            element={selectedElement}
                            onClose={handleClosePropertyPanel}
                            onStyleChange={handleElementStyleChange}
                            onTextChange={handleElementTextChange}
                            onAIAssist={handleAIAssistElement}
                            styleSyncMode={styleSyncMode}
                            onStyleSyncModeChange={setStyleSyncMode}
                            onUndo={handleUndo}
                            onRedo={handleRedo}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            selectedCount={selectedElements.length}
                            onBatchStyleChange={handleBatchStyleChange}
                            onPropChange={handlePropChange}
                          />
                        </Suspense>
                      ) : (
                        <Suspense fallback={<LoadingSpinner />}>
                          <VibeComponentTree
                            onOpenFile={(file, line) => {
                              const existing = openFiles.find(f => f.path === file || f.path.endsWith(file));
                              if (existing) {
                                setActiveFile(existing.path);
                              } else if (project) {
                                project.openFile(file);
                              }
                              if (line) {
                                setPendingCursorPosition({ line, column: 1 });
                              }
                            }}
                            onHighlightComponent={(name) => {
                              const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
                              if (previewIframe) {
                                sendToVibeEditorBridge(previewIframe, {
                                  type: 'vibe-highlight-component',
                                  componentName: name,
                                });
                              }
                            }}
                            iframeRef={(() => {
                              const iframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement | null;
                              return iframe ? { current: iframe } : undefined;
                            })()}
                          />
                        </Suspense>
                      )}
                    </div>
                  )}
                </div>
              </Suspense>
            </Panel>
          </>
        )}
        </PanelGroup>
        )}
        </div>

        {/* Git Panel (right side slide-in) */}
        <AnimatePresence>
          {panels.git && currentProject && (
            <motion.div
              initial={{ x: 288, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 288, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute right-0 top-0 bottom-0 z-30 w-72"
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeGitPanel
                  branch={vibeGit.branch}
                  changes={vibeGit.changes}
                  recentCommits={vibeGit.commits}
                  branches={vibeGit.branches}
                  isLoading={vibeGit.isLoading}
                  onRefresh={vibeGit.refresh}
                  onToggleStage={vibeGit.toggleStage}
                  onStageAll={vibeGit.stageAll}
                  onDiscardAll={vibeGit.discardAll}
                  onCommit={vibeGit.commit}
                  onPush={vibeGit.push}
                  onSwitchBranch={vibeGit.switchBranch}
                  onCreateBranch={vibeGit.createBranch}
                  onOpenFile={(filePath) => {
                    const existing = openFiles.find(f => f.path === filePath);
                    if (existing) {
                      setActiveFile(existing.path);
                    } else if (project) {
                      project.openFile(filePath);
                    }
                  }}
                  onClose={() => togglePanel('git')}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Welcome Screen (when no project) - positioned inside wrapper */}
        {!currentProject && !showNewProjectDialog && (
          <WelcomeOverlay
            onNewProject={() => setShowNewProjectDialog(true)}
            recentProjects={recentProjects}
            onOpenProject={project.openProject}
            onDeleteProject={project.deleteProject}
            onDeleteMultipleProjects={project.deleteMultipleProjects}
            onDeleteAllProjects={project.deleteAllProjects}
            isProjectLoading={isProjectLoading}
            loadingMessage={loadingMessage}
            onAIGenerate={handleAIGenerate}
          />
        )}
      </div>

      {/* Bottom Status Bar */}
      {currentProject && (
        <div className="h-6 bg-card/80 border-t border-border flex items-center justify-between px-3 text-[11px] text-muted-foreground flex-shrink-0">
          {/* Left: Connection status */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              {project.isServerRunning ? (
                <><Wifi className="w-3 h-3 text-green-400" /><span className="text-green-400">Connected</span></>
              ) : (
                <><WifiOff className="w-3 h-3 text-red-400" /><span className="text-red-400">Disconnected</span></>
              )}
            </div>
            {previewPort && (
              <span className="text-muted-foreground">:{previewPort}</span>
            )}
          </div>
          {/* Center: AI & Cognitive state */}
          <div className="flex items-center gap-3">
            {isAIThinking && cognitiveState && (
              <div className="flex items-center gap-1.5">
                <Zap className="w-3 h-3 text-purple-400 animate-pulse" />
                <span className="text-purple-400 font-medium">{String(cognitiveState.phase).toUpperCase()}</span>
                {cognitiveState.plan?.steps && (
                  <span className="text-muted-foreground">
                    {cognitiveState.plan.steps.filter(s => String(s.status) === 'completed').length}/{cognitiveState.plan.steps.length}
                  </span>
                )}
              </div>
            )}
            {!isAIThinking && <span>NCO AI Ready</span>}
          </div>
          {/* Right: File info */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <FileCode2 className="w-3 h-3" />
              <span>{openFiles.length} files</span>
            </div>
            {activeFile && (
              <span className="truncate max-w-[150px]">{activeFile.path.split('/').pop()}</span>
            )}
          </div>
        </div>
      )}

      {/* New Project Dialog */}
      <AnimatePresence>
        {showNewProjectDialog && (
          <NewProjectDialog
            name={newProjectName}
            framework={newProjectFramework}
            isCreating={isCreatingProject}
            onNameChange={setNewProjectName}
            onFrameworkChange={setNewProjectFramework}
            onCreate={handleCreateProject}
            onClose={() => setShowNewProjectDialog(false)}
          />
        )}
      </AnimatePresence>

      {/* Settings Dialog */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-3xl h-[80vh] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeSettings isOpen={showSettings} onClose={() => setShowSettings(false)} />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Deploy Dialog */}
      <AnimatePresence>
        {showDeployDialog && currentProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
            onClick={() => setShowDeployDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeDeployDialog
                  isOpen={showDeployDialog}
                  onClose={() => setShowDeployDialog(false)}
                  onDeploy={async (target, config) => {
                    const { getDeployManager } = await import('@/lib/vibe/deploy-manager');
                    const manager = getDeployManager();
                    const files: Record<string, string> = {};
                    const flatten = (nodes: typeof fileTree) => {
                      for (const node of nodes) {
                        if (node.type === 'file' && node.content) files[node.path] = node.content;
                        if (node.children) flatten(node.children);
                      }
                    };
                    flatten(fileTree);
                    return manager.deploy(files, { target: target as any, token: config?.token, siteName: config?.siteName || currentProject.name });
                  }}
                  projectName={currentProject.name}
                  onGenerateDockerfile={() => {}}
                  onDockerBuild={(config) => vibeDeploy.dockerBuild(config)}
                  dockerBuildLog={vibeDeploy.dockerBuildLog}
                  onGitHubPush={(repo, branch) => vibeDeploy.githubPush(repo, branch)}
                  onCreatePR={(title, body) => vibeDeploy.createPR(title, body)}
                  deployHistory={vibeDeploy.deployHistory}
                />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clone Dialog */}
      <AnimatePresence>
        {showCloneDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowCloneDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeCloneDialog
                  isOpen={showCloneDialog}
                  onClose={() => setShowCloneDialog(false)}
                  onClone={(url) => {
                    project.sendMessage(`Clone and recreate this website: ${url}`);
                    setShowCloneDialog(false);
                  }}
                />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Branch Manager Dialog */}
      <AnimatePresence>
        {showBranchManager && currentProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowBranchManager(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeBranchManager />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Version History Dialog */}
      <AnimatePresence>
        {showVersionHistory && currentProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowVersionHistory(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-2xl max-h-[80vh] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeVersionHistory />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Security Panel Dialog */}
      <AnimatePresence>
        {showSecurityPanel && currentProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowSecurityPanel(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-2xl max-h-[80vh] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeSecurityPanel />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Layer Panel Dialog */}
      <AnimatePresence>
        {showLayerPanel && currentProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowLayerPanel(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md max-h-[70vh] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <Suspense fallback={<LoadingSpinner />}>
                <VibeLayerPanel />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Generation Progress Overlay */}
      <AnimatePresence>
        {currentProject && isAIThinking && cognitiveState && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[90] w-[420px] max-w-[90vw]"
          >
            <div className="rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-purple-500/30 shadow-2xl shadow-purple-500/10 overflow-hidden">
              {/* Progress Header */}
              <div className="px-4 py-3 bg-gradient-to-r from-purple-600/20 to-pink-600/20 border-b border-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    >
                      <Sparkles className="w-4 h-4 text-purple-400" />
                    </motion.div>
                    <span className="text-sm font-semibold text-white">AI 코드 생성 중</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-purple-300 font-mono">
                      {String(cognitiveState.phase).toUpperCase()}
                    </span>
                    {cognitiveState.plan?.steps && (
                      <span className="text-[10px] text-slate-400">
                        {cognitiveState.plan.steps.filter(s => String(s.status) === 'completed').length}/{cognitiveState.plan.steps.length}
                      </span>
                    )}
                  </div>
                </div>
                {/* Progress Bar */}
                {cognitiveState.plan?.steps && (
                  <div className="mt-2 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full"
                      initial={{ width: '0%' }}
                      animate={{
                        width: `${Math.round((cognitiveState.plan.steps.filter(s => String(s.status) === 'completed').length / Math.max(cognitiveState.plan.steps.length, 1)) * 100)}%`
                      }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                )}
              </div>
              {/* Current Step */}
              {cognitiveState.plan?.steps && (
                <div className="px-4 py-2.5 max-h-[120px] overflow-y-auto">
                  {cognitiveState.plan.steps.slice(-4).map((step, i) => {
                    const status = String(step.status);
                    const args = step.args as Record<string, unknown> | undefined;
                    const fileName = args?.path ? String(args.path).split('/').pop() : null;
                    return (
                      <motion.div
                        key={String(step.id)}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`flex items-center gap-2 py-1 text-xs ${
                          status === 'executing' ? 'text-amber-400' :
                          status === 'completed' ? 'text-emerald-400' :
                          'text-slate-500'
                        }`}
                      >
                        {status === 'executing' ? (
                          <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" />
                        ) : status === 'completed' ? (
                          <div className="w-3 h-3 rounded-full bg-emerald-500/30 flex items-center justify-center flex-shrink-0">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          </div>
                        ) : (
                          <div className="w-3 h-3 rounded-full border border-slate-600 flex-shrink-0" />
                        )}
                        <span className="truncate">{String(step.description)}</span>
                        {fileName && (
                          <span className="text-[9px] font-mono text-slate-500 truncate ml-auto">{fileName}</span>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Auto-Recovery Status Toast (non-blocking) */}
      <AnimatePresence>
        {autoRecoveryStatus !== 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className={`fixed bottom-4 right-4 z-[100] flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl backdrop-blur-xl border ${
              autoRecoveryStatus === 'recovering'
                ? 'bg-blue-950/90 border-blue-500/30 shadow-blue-500/10'
                : autoRecoveryStatus === 'resolved'
                ? 'bg-green-950/90 border-green-500/30 shadow-green-500/10'
                : 'bg-red-950/90 border-red-500/30 shadow-red-500/10'
            }`}
          >
            {autoRecoveryStatus === 'recovering' && (
              <Loader2 className="w-4 h-4 text-blue-400 animate-spin flex-shrink-0" />
            )}
            {autoRecoveryStatus === 'resolved' && (
              <div className="w-4 h-4 rounded-full bg-green-500 flex-shrink-0" />
            )}
            {autoRecoveryStatus === 'failed' && (
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            )}
            <span className={`text-sm ${
              autoRecoveryStatus === 'recovering' ? 'text-blue-300'
                : autoRecoveryStatus === 'resolved' ? 'text-green-300'
                : 'text-red-300'
            }`}>
              {autoRecoveryMessage}
            </span>
            {autoRecovery.showManualRecoveryUI && (
              <div className="flex items-center gap-2 ml-2">
                <button
                  onClick={autoRecovery.retryRecovery}
                  className="px-3 py-1 text-xs font-medium rounded-lg bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 transition-colors"
                >
                  Retry
                </button>
                <button
                  onClick={autoRecovery.dismissRecoveryUI}
                  className="px-3 py-1 text-xs font-medium rounded-lg bg-slate-500/20 text-slate-300 hover:bg-slate-500/30 transition-colors"
                >
                  Dismiss
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation Dialog (replaces window.confirm) */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-slate-800 border border-slate-600 rounded-xl p-6 max-w-sm mx-4 shadow-2xl">
            <p className="text-slate-200 text-sm mb-4">{confirmDialog.message}</p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-600 text-slate-300 hover:bg-slate-500 transition-colors"
              >
                취소
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification (replaces alert) */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] bg-red-900/90 border border-red-700 text-red-100 px-4 py-3 rounded-xl text-sm shadow-2xl flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="ml-2 text-red-300 hover:text-white">✕</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// Header Component
// ============================================================================

interface HeaderProps {
  project: VibeProject | null;
  layoutMode: LayoutMode;
  panels: PanelState;
  editorTheme: 'vs-dark' | 'light' | 'hc-black';
  isServerRunning: boolean;
  isProjectLoading: boolean;
  loadingStage: string;
  loadingMessage: string;
  onLayoutChange: (mode: LayoutMode) => void;
  onTogglePanel: (panel: 'fileTree' | 'terminal' | 'preview' | 'chat') => void;
  onToggleTheme: () => void;
  onNewProject: () => void;
  onStartServer: () => void;
  onStopServer: () => void;
  onToggleSettings: () => void;
  onCloseProject: () => void;
  // Deploy/Export props
  onDeploy?: () => void;
  onExportZip?: () => void;
  // Feature dialogs
  onBranchManager?: () => void;
  onVersionHistory?: () => void;
  onSecurityScan?: () => void;
  // Checkpoint props
  checkpoints: Array<{ id: string; description: string; timestamp: number; fileCount?: number }>;
  showCheckpointDropdown: boolean;
  setShowCheckpointDropdown: (show: boolean) => void;
  checkpointDescription: string;
  setCheckpointDescription: (desc: string) => void;
  isCreatingCheckpoint: boolean;
  onCreateCheckpoint: () => void;
  onRestoreCheckpoint: (id: string) => void;
  onDeleteCheckpoint: (id: string, e: React.MouseEvent) => void;
}

const Header = memo(function Header({
  project,
  layoutMode,
  panels,
  editorTheme,
  isServerRunning,
  isProjectLoading,
  loadingStage,
  loadingMessage,
  onLayoutChange,
  onTogglePanel,
  onToggleTheme,
  onNewProject,
  onStartServer,
  onStopServer,
  onToggleSettings,
  onCloseProject,
  onDeploy,
  onExportZip,
  onBranchManager,
  onVersionHistory,
  onSecurityScan,
  checkpoints,
  showCheckpointDropdown,
  setShowCheckpointDropdown,
  checkpointDescription,
  setCheckpointDescription,
  isCreatingCheckpoint,
  onCreateCheckpoint,
  onRestoreCheckpoint,
  onDeleteCheckpoint
}: HeaderProps) {
  // Project menu dropdown
  const [showProjectMenu, setShowProjectMenu] = useState(false);

  return (
    <header className="h-12 flex items-center justify-between px-3 border-b border-border bg-card/80 backdrop-blur-sm min-w-0 flex-shrink-0">
      {/* LEFT: Logo + Project */}
      <div className="flex items-center gap-2 min-w-0 flex-shrink">
        {/* Logo */}
        <div className="flex items-center gap-1.5 cursor-pointer flex-shrink-0" onClick={onCloseProject} title="홈으로 돌아가기">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent hidden lg:inline">
            OpenVibe
          </span>
        </div>

        {/* Project Info */}
        {project && (
          <div className="flex items-center gap-1.5 ml-1 pl-2 border-l border-border min-w-0">
            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
              isProjectLoading ? 'bg-blue-500 animate-pulse' :
              project.status === 'running' ? 'bg-green-500' :
              project.status === 'error' ? 'bg-red-500' :
              'bg-yellow-500'
            }`} />
            <span className="text-xs font-medium truncate max-w-[120px]">{project.name}</span>
            <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 bg-muted rounded hidden sm:inline">
              {project.framework}
            </span>
            {/* Project menu */}
            <div className="relative">
              <button
                onClick={() => setShowProjectMenu(!showProjectMenu)}
                className="p-0.5 hover:bg-muted rounded transition-colors"
              >
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              </button>
              {showProjectMenu && (
                <div className="absolute left-0 top-full mt-1 w-48 bg-card border border-border rounded-lg shadow-xl z-50 py-1">
                  <button
                    onClick={() => { navigator.clipboard.writeText(project.id); setShowProjectMenu(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  >
                    <Copy className="w-3 h-3" /> 프로젝트 ID 복사
                  </button>
                  <button
                    onClick={() => { onCloseProject(); setShowProjectMenu(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  >
                    <FolderOpen className="w-3 h-3" /> 프로젝트 목록
                  </button>
                  <button
                    onClick={() => { onNewProject(); setShowProjectMenu(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  >
                    <Plus className="w-3 h-3" /> 새 프로젝트
                  </button>
                  <div className="border-t border-border my-1" />
                  <button
                    onClick={() => { onCloseProject(); setShowProjectMenu(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted text-red-400 transition-colors"
                  >
                    <PanelLeftClose className="w-3 h-3" /> 프로젝트 닫기
                  </button>
                </div>
              )}
            </div>
            {/* Loading indicator */}
            {isProjectLoading && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 bg-blue-500/20 rounded text-blue-400">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="text-[10px]">{loadingMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* New project if no project */}
        {!project && (
          <button
            onClick={onNewProject}
            className="ml-1 px-2 py-1 rounded-lg hover:bg-muted text-xs flex items-center gap-1 transition-colors"
            title="새 프로젝트"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">새 프로젝트</span>
          </button>
        )}
      </div>

      {/* CENTER: Panel toggles + Layout modes + Server */}
      <div className="flex items-center gap-0.5">
        {/* Panel Toggles Group */}
        <div className="flex items-center bg-muted/50 rounded-lg p-0.5 gap-0.5">
          <button
            onClick={() => onTogglePanel('chat')}
            disabled={isProjectLoading}
            className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${panels.chat ? 'bg-primary/20 text-primary' : 'hover:bg-muted text-muted-foreground'}`}
            title={`채팅 (${LAYOUT_SHORTCUTS.chat.key})`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onTogglePanel('fileTree')}
            disabled={isProjectLoading}
            className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${panels.fileTree ? 'bg-primary/20 text-primary' : 'hover:bg-muted text-muted-foreground'}`}
            title={`${LAYOUT_SHORTCUTS.fileTree.label} (${LAYOUT_SHORTCUTS.fileTree.key})`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onTogglePanel('terminal')}
            disabled={isProjectLoading}
            className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${panels.terminal ? 'bg-primary/20 text-primary' : 'hover:bg-muted text-muted-foreground'}`}
            title={`터미널 (${LAYOUT_SHORTCUTS.terminal.key})`}
          >
            <TerminalIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onTogglePanel('preview')}
            disabled={isProjectLoading}
            className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${panels.preview ? 'bg-primary/20 text-primary' : 'hover:bg-muted text-muted-foreground'}`}
            title={`미리보기 (${LAYOUT_SHORTCUTS.preview.key})`}
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-px h-5 bg-border mx-1" />

        {/* Layout Modes Group */}
        <div className="flex items-center bg-muted/50 rounded-lg p-0.5 gap-0.5">
          {[
            { mode: 'default' as const, icon: LayoutGrid, title: '기본 (Cmd+1)' },
            { mode: 'editor-focus' as const, icon: Code2, title: '에디터 (Cmd+2)' },
            { mode: 'preview-focus' as const, icon: Eye, title: '미리보기 (Cmd+3)' },
            { mode: 'zen' as const, icon: Maximize2, title: '젠 (Cmd+4)' },
          ].map(({ mode, icon: Icon, title }) => (
            <button
              key={mode}
              onClick={() => onLayoutChange(mode)}
              disabled={isProjectLoading}
              className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${layoutMode === mode ? 'bg-primary/20 text-primary' : 'hover:bg-muted text-muted-foreground'}`}
              title={title}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-border mx-1" />

        {/* Server Control */}
        {isProjectLoading ? (
          <div className="flex items-center gap-1 px-2 py-1 bg-blue-500/15 text-blue-400 rounded-lg">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span className="text-[10px] font-medium">로딩...</span>
          </div>
        ) : isServerRunning ? (
          <button
            onClick={onStopServer}
            className="flex items-center gap-1 px-2 py-1 bg-red-500/15 text-red-400 rounded-lg hover:bg-red-500/25 transition-colors"
            title="서버 정지"
          >
            <Square className="w-3 h-3" />
            <span className="text-[10px] font-medium">Stop</span>
          </button>
        ) : (
          <button
            onClick={onStartServer}
            className="flex items-center gap-1 px-2 py-1 bg-green-500/15 text-green-400 rounded-lg hover:bg-green-500/25 transition-colors"
            title="서버 시작"
          >
            <Play className="w-3 h-3" />
            <span className="text-[10px] font-medium">Start</span>
          </button>
        )}
      </div>

      {/* RIGHT: Features + Actions */}
      <div className="flex items-center gap-0.5 flex-shrink-0">
        {/* Feature Buttons Group */}
        {project && (
          <div className="flex items-center bg-muted/50 rounded-lg p-0.5 gap-0.5">
            {/* Branch Manager */}
            {onBranchManager && (
              <button
                onClick={onBranchManager}
                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground transition-colors"
                title="브랜치 관리"
              >
                <GitBranch className="w-3.5 h-3.5" />
              </button>
            )}
            {/* Version History */}
            {onVersionHistory && (
              <button
                onClick={onVersionHistory}
                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground transition-colors"
                title="버전 히스토리"
              >
                <History className="w-3.5 h-3.5" />
              </button>
            )}
            {/* Security Scan */}
            {onSecurityScan && (
              <button
                onClick={onSecurityScan}
                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground transition-colors"
                title="보안 스캔"
              >
                <Shield className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {project && <div className="w-px h-5 bg-border mx-1" />}

        {/* Checkpoint */}
        <div className="relative">
          <button
            onClick={() => setShowCheckpointDropdown(!showCheckpointDropdown)}
            className="flex items-center gap-1 px-2 py-1 bg-purple-500/15 text-purple-400 rounded-lg hover:bg-purple-500/25 transition-colors"
            title="체크포인트"
          >
            <Save className="w-3 h-3" />
            <span className="text-[10px] font-medium hidden sm:inline">백업</span>
            <ChevronDown className={`w-2.5 h-2.5 transition-transform ${showCheckpointDropdown ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence>
            {showCheckpointDropdown && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute right-0 top-full mt-1 w-72 bg-card border border-border rounded-lg shadow-xl z-50 overflow-hidden"
              >
                <div className="p-2.5 border-b border-border">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={checkpointDescription}
                      onChange={(e) => setCheckpointDescription(e.target.value)}
                      placeholder="체크포인트 설명..."
                      className="flex-1 px-2 py-1 text-xs bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-purple-500"
                      onKeyDown={(e) => e.key === 'Enter' && onCreateCheckpoint()}
                    />
                    <button
                      onClick={onCreateCheckpoint}
                      disabled={!checkpointDescription.trim() || isCreatingCheckpoint}
                      className="px-2 py-1 bg-purple-500 text-white text-xs rounded hover:bg-purple-600 disabled:opacity-50 flex items-center gap-1"
                    >
                      {isCreatingCheckpoint ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {checkpoints.length === 0 ? (
                    <div className="p-3 text-center text-[10px] text-muted-foreground">체크포인트 없음</div>
                  ) : (
                    checkpoints.map((cp) => (
                      <div
                        key={cp.id}
                        onClick={() => onRestoreCheckpoint(cp.id)}
                        className="flex items-center justify-between px-2.5 py-1.5 hover:bg-muted cursor-pointer group"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-medium truncate">{cp.description || '체크포인트'}</div>
                          <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                            <Clock className="w-2.5 h-2.5" />
                            {new Date(cp.timestamp).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            {cp.fileCount !== undefined && <span>| {cp.fileCount}f</span>}
                          </div>
                        </div>
                        <button
                          onClick={(e) => onDeleteCheckpoint(cp.id, e)}
                          className="p-0.5 hover:bg-red-500/20 rounded text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Deploy & Export */}
        {onExportZip && (
          <button onClick={onExportZip} className="p-1.5 rounded-lg hover:bg-muted transition-colors" title="ZIP 내보내기">
            <Download className="w-3.5 h-3.5" />
          </button>
        )}
        {onDeploy && (
          <button
            onClick={onDeploy}
            className="flex items-center gap-1 px-2 py-1 bg-cyan-500/15 text-cyan-400 rounded-lg hover:bg-cyan-500/25 transition-colors"
            title="배포"
          >
            <Upload className="w-3 h-3" />
            <span className="text-[10px] font-medium">Deploy</span>
          </button>
        )}

        <div className="w-px h-5 bg-border mx-1" />

        {/* Theme + Settings */}
        <button onClick={onToggleTheme} className="p-1.5 rounded-lg hover:bg-muted transition-colors" title="테마 전환">
          {editorTheme === 'vs-dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
        <button onClick={onToggleSettings} className="p-1.5 rounded-lg hover:bg-muted transition-colors" title="설정">
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
});

// ============================================================================
// New Project Dialog
// ============================================================================

interface NewProjectDialogProps {
  name: string;
  framework: 'react' | 'vue' | 'svelte' | 'next' | 'node';
  isCreating: boolean;
  onNameChange: (name: string) => void;
  onFrameworkChange: (framework: 'react' | 'vue' | 'svelte' | 'next' | 'node') => void;
  onCreate: () => void;
  onClose: () => void;
}

// Framework icons mapping
const frameworkIcons: Record<string, string> = {
  react: '⚛️',
  next: '▲',
  vue: '💚',
  svelte: '🔥',
  node: '🟢'
};

const NewProjectDialog = memo(function NewProjectDialog({
  name,
  framework,
  isCreating,
  onNameChange,
  onFrameworkChange,
  onCreate,
  onClose
}: NewProjectDialogProps) {
  const frameworks = [
    { id: 'react', label: 'React', description: 'React + Vite + TypeScript', color: 'from-cyan-500 to-blue-500' },
    { id: 'next', label: 'Next.js', description: 'Next.js + TypeScript + App Router', color: 'from-slate-600 to-slate-800' },
    { id: 'vue', label: 'Vue', description: 'Vue 3 + Vite + TypeScript', color: 'from-emerald-500 to-green-600' },
    { id: 'svelte', label: 'Svelte', description: 'SvelteKit + TypeScript', color: 'from-orange-500 to-red-500' },
    { id: 'node', label: 'Node.js', description: 'Node.js + Express + TypeScript', color: 'from-green-500 to-emerald-600' }
  ] as const;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Backdrop with blur */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Dialog */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="relative w-full max-w-xl mx-4"
        onClick={e => e.stopPropagation()}
      >
        {/* Glow effect */}
        <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-purple-500/30 via-pink-500/30 to-orange-500/30 blur-xl opacity-70" />

        {/* Card */}
        <div className="relative bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
          {/* Header gradient bar */}
          <div className="h-1 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500" />

          <div className="p-8">
            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
              <motion.div
                initial={{ rotate: -10 }}
                animate={{ rotate: 0 }}
                className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 p-[2px] shadow-lg shadow-purple-500/25"
              >
                <div className="w-full h-full rounded-2xl bg-slate-900/90 flex items-center justify-center">
                  <Sparkles className="w-7 h-7 text-white" />
                </div>
              </motion.div>
              <div>
                <h2 className="text-2xl font-bold text-white">새 프로젝트</h2>
                <p className="text-slate-400">프레임워크를 선택하고 시작하세요</p>
              </div>
            </div>

            {/* Project Name Input */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-2">프로젝트 이름</label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={e => onNameChange(e.target.value)}
                  placeholder="my-awesome-app"
                  className="w-full px-5 py-3.5 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20 transition-all"
                  autoFocus
                />
                {name && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute right-4 top-1/2 -translate-y-1/2"
                  >
                    <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center">
                      <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Framework Selection - Premium Grid */}
            <div className="mb-8">
              <label className="block text-sm font-medium text-slate-300 mb-3">프레임워크</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {frameworks.map((fw, index) => (
                  <motion.button
                    key={fw.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => onFrameworkChange(fw.id as any)}
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    className={`relative p-4 rounded-xl text-left transition-all duration-200 overflow-hidden ${
                      framework === fw.id
                        ? 'ring-2 ring-purple-500 bg-purple-500/10'
                        : 'bg-slate-800/50 hover:bg-slate-800 border border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    {/* Selected indicator */}
                    {framework === fw.id && (
                      <motion.div
                        layoutId="framework-selected"
                        className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      />
                    )}

                    <div className="relative">
                      {/* Icon */}
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${fw.color} flex items-center justify-center text-xl mb-3 shadow-lg`}>
                        {frameworkIcons[fw.id]}
                      </div>
                      <div className="font-semibold text-white mb-0.5">{fw.label}</div>
                      <div className="text-xs text-slate-500 line-clamp-2">{fw.description}</div>
                    </div>

                    {/* Selection check */}
                    {framework === fw.id && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute top-2 right-2 w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center"
                      >
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </motion.div>
                    )}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onClose}
                className="px-6 py-3 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors font-medium"
              >
                취소
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onCreate}
                disabled={!name.trim() || isCreating}
                className="group relative px-8 py-3 rounded-xl font-semibold overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {/* Button gradient */}
                <div className="absolute inset-0 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 opacity-90 group-hover:opacity-100 transition-opacity" />
                {/* Shimmer effect */}
                {!isCreating && (
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-12"
                    initial={{ x: "-200%" }}
                    whileHover={{ x: "200%" }}
                    transition={{ duration: 0.8 }}
                  />
                )}
                {/* Content */}
                <span className="relative flex items-center gap-2 text-white">
                  {isCreating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      생성 중...
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5" />
                      프로젝트 생성
                    </>
                  )}
                </span>
              </motion.button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// Welcome Overlay - Premium Webflow/Framer Quality Design
// ============================================================================

interface WelcomeOverlayProps {
  onNewProject: () => void;
  recentProjects?: VibeProject[];
  onOpenProject?: (projectId: string) => void;
  onDeleteProject?: (id: string) => void;
  onDeleteMultipleProjects?: (ids: string[]) => void;
  onDeleteAllProjects?: () => void;
  isProjectLoading?: boolean;
  loadingMessage?: string;
  onAIGenerate?: (prompt: string) => void;
}

// Floating orb animation variants
const orbVariants = {
  animate: (custom: number) => ({
    y: [0, -20, 0],
    x: [0, custom * 10, 0],
    scale: [1, 1.1, 1],
    transition: {
      duration: 6 + custom,
      repeat: Infinity,
      ease: "easeInOut" as const
    }
  })
};

// Stagger container animation
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2
    }
  }
};

// Item animation with spring
const itemVariants = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 100,
      damping: 15
    }
  }
};

// Card hover animation
const cardHoverVariants = {
  rest: { scale: 1, y: 0 },
  hover: {
    scale: 1.02,
    y: -4,
    transition: {
      type: "spring" as const,
      stiffness: 400,
      damping: 17
    }
  }
};

const WelcomeOverlay = memo(function WelcomeOverlay({
  onNewProject,
  recentProjects = [],
  onOpenProject,
  onDeleteProject,
  onDeleteMultipleProjects,
  onDeleteAllProjects,
  isProjectLoading = false,
  loadingMessage = '',
  onAIGenerate
}: WelcomeOverlayProps) {
  // AI prompt state (Lovable-style)
  const [aiPromptValue, setAiPromptValue] = useState('');
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  // Show all projects toggle
  const [showAllProjects, setShowAllProjects] = useState(false);
  // Multi-select state
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);

  // Filter projects by search query
  const filteredProjects = useMemo(() => recentProjects.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.framework.toLowerCase().includes(searchQuery.toLowerCase())
  ), [recentProjects, searchQuery]);

  // Projects to display (limited or all)
  const displayProjects = showAllProjects ? filteredProjects : filteredProjects.slice(0, 6);

  // Toggle project selection
  const toggleProjectSelection = useCallback((projectId: string) => {
    const newSelection = new Set(selectedProjectIds);
    if (newSelection.has(projectId)) {
      newSelection.delete(projectId);
    } else {
      newSelection.add(projectId);
    }
    setSelectedProjectIds(newSelection);
  }, [selectedProjectIds]);

  // Select all visible projects
  const selectAllProjects = useCallback(() => {
    setSelectedProjectIds(new Set(displayProjects.map(p => p.id)));
  }, [displayProjects]);

  // Clear selection
  const clearSelection = useCallback(() => {
    setSelectedProjectIds(new Set());
    setIsMultiSelectMode(false);
  }, []);

  // Delete selected projects
  const handleDeleteSelected = useCallback(async () => {
    if (selectedProjectIds.size === 0) return;
    const count = selectedProjectIds.size;
    if (confirm(`선택한 ${count}개 프로젝트를 삭제하시겠습니까?`)) {
      await onDeleteMultipleProjects?.(Array.from(selectedProjectIds));
      clearSelection();
    }
  }, [selectedProjectIds, onDeleteMultipleProjects, clearSelection]);

  // Delete all projects
  const handleDeleteAll = useCallback(async () => {
    if (recentProjects.length === 0) return;
    if (confirm(`모든 프로젝트(${recentProjects.length}개)를 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) {
      await onDeleteAllProjects?.();
      clearSelection();
    }
  }, [recentProjects.length, onDeleteAllProjects, clearSelection]);
  return (
    <div className="absolute inset-0 z-40 overflow-y-auto overflow-x-hidden">
      {/* Animated gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-purple-950/50 to-slate-950" />

      {/* Animated mesh gradient overlay */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-purple-600/20 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-pink-600/20 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-600/10 via-transparent to-transparent" />
      </div>

      {/* Floating orbs - Framer-style ambient elements */}
      <motion.div
        className="absolute top-20 left-[10%] w-72 h-72 rounded-full bg-gradient-to-br from-purple-500/30 to-pink-500/20 blur-3xl"
        variants={orbVariants}
        animate="animate"
        custom={1}
      />
      <motion.div
        className="absolute bottom-20 right-[15%] w-96 h-96 rounded-full bg-gradient-to-br from-blue-500/20 to-cyan-500/10 blur-3xl"
        variants={orbVariants}
        animate="animate"
        custom={-1.5}
      />
      <motion.div
        className="absolute top-1/2 left-1/3 w-64 h-64 rounded-full bg-gradient-to-br from-pink-500/20 to-orange-500/10 blur-3xl"
        variants={orbVariants}
        animate="animate"
        custom={0.8}
      />

      {/* Noise texture overlay for depth */}
      <div className="absolute inset-0 opacity-[0.015] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIiB4PSIwIiB5PSIwIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIzMDAiIGZpbHRlcj0idXJsKCNhKSIgb3BhY2l0eT0iMSIvPjwvc3ZnPg==')]" />

      {/* Main content */}
      <div className="relative min-h-full flex flex-col items-center pt-6 pb-16 px-6">
        <motion.div
          className="text-center max-w-4xl w-full my-auto"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {/* Compact Logo + Title (bolt.diy / Lovable pattern) */}
          <motion.div
            variants={itemVariants}
            className="relative mx-auto mb-4 flex flex-col items-center gap-3"
          >
            <motion.div
              whileHover={{ scale: 1.05, rotate: 5 }}
              whileTap={{ scale: 0.95 }}
              className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 p-[2px] shadow-xl shadow-purple-500/25"
            >
              <div className="w-full h-full rounded-2xl bg-slate-900/90 backdrop-blur-xl flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
            </motion.div>
            <div>
              <h1 className="text-3xl md:text-4xl font-bold leading-tight">
                <span className="bg-gradient-to-r from-white via-purple-200 to-white bg-clip-text text-transparent">
                  OpenVibe{' '}
                </span>
                <motion.span
                  className="bg-gradient-to-r from-purple-400 via-pink-400 to-orange-400 bg-clip-text text-transparent bg-[length:200%_auto]"
                  animate={{ backgroundPosition: ["0% center", "200% center"] }}
                  transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                >
                  Studio
                </motion.span>
              </h1>
              <p className="text-sm text-slate-500 mt-1">NCO-powered AI coding platform</p>
            </div>
          </motion.div>

          {/* Loading Overlay */}
          {isProjectLoading && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 px-6 py-3 bg-blue-500/20 backdrop-blur-sm rounded-2xl border border-blue-500/30"
            >
              <div className="flex items-center justify-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                <span className="text-blue-300 font-medium">{loadingMessage}</span>
              </div>
            </motion.div>
          )}

          {/* AI Prompt Input Area (Lovable pattern - TOP priority) */}
          <motion.div
            variants={itemVariants}
            className="max-w-2xl mx-auto mb-5"
          >
            <div className="relative group">
              {/* Glow border effect */}
              <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-r from-purple-500/50 via-pink-500/50 to-orange-500/50 opacity-0 group-focus-within:opacity-100 blur-sm transition-all duration-500" />
              <div className="relative bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-slate-700 group-focus-within:border-purple-500/50 transition-all duration-300 overflow-hidden">
                <textarea
                  value={aiPromptValue}
                  onChange={(e) => setAiPromptValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && aiPromptValue.trim()) {
                      e.preventDefault();
                      onAIGenerate?.(aiPromptValue.trim());
                    }
                  }}
                  placeholder="만들고 싶은 앱을 설명하세요... (예: 할일 관리 앱, 날씨 대시보드, 이커머스 쇼핑몰)"
                  disabled={isProjectLoading}
                  rows={3}
                  className="w-full px-6 py-5 bg-transparent text-white placeholder:text-slate-500 text-base resize-none focus:outline-none disabled:opacity-50"
                />
                <div className="flex items-center justify-between px-4 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600">Enter로 생성 · Shift+Enter 줄바꿈</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <motion.button
                      onClick={onNewProject}
                      disabled={isProjectLoading}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white border border-slate-700 hover:border-slate-600 transition-all"
                    >
                      <span className="flex items-center gap-2">
                        <Settings className="w-3.5 h-3.5" />
                        직접 설정
                      </span>
                    </motion.button>
                    <motion.button
                      onClick={() => aiPromptValue.trim() && onAIGenerate?.(aiPromptValue.trim())}
                      disabled={isProjectLoading || !aiPromptValue.trim()}
                      whileHover={!isProjectLoading && aiPromptValue.trim() ? { scale: 1.05 } : {}}
                      whileTap={!isProjectLoading && aiPromptValue.trim() ? { scale: 0.95 } : {}}
                      className="px-6 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-500/25"
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4" />
                        AI로 생성
                      </span>
                    </motion.button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick-start Template Chips */}
            <motion.div
              variants={itemVariants}
              className="flex flex-wrap justify-center gap-2 mt-3"
            >
              {[
                { label: '할일 관리 앱', icon: '✅', prompt: '할일을 추가, 완료, 삭제할 수 있는 심플한 Todo 앱을 만들어줘. 깔끔한 UI와 애니메이션 포함.' },
                { label: '날씨 대시보드', icon: '🌤️', prompt: '현재 날씨와 5일 예보를 보여주는 날씨 대시보드를 만들어줘. 카드 UI와 아이콘 포함.' },
                { label: '포트폴리오', icon: '💼', prompt: '개발자 포트폴리오 웹사이트를 만들어줘. 히어로 섹션, 프로젝트 갤러리, 스킬 섹션, 연락처 폼 포함. 모던 디자인.' },
                { label: '대시보드', icon: '📊', prompt: '매출 데이터를 차트와 그래프로 보여주는 관리자 대시보드를 만들어줘. 사이드바 네비게이션 포함.' },
                { label: '쇼핑몰', icon: '🛒', prompt: '상품 목록, 장바구니, 결제 페이지가 있는 이커머스 쇼핑몰을 만들어줘. 반응형 디자인.' },
                { label: '채팅 앱', icon: '💬', prompt: '실시간 채팅 인터페이스를 만들어줘. 메시지 버블, 입력창, 사용자 목록 포함. 다크 테마.' },
              ].map((template) => (
                <motion.button
                  key={template.label}
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setAiPromptValue(template.prompt)}
                  className="px-3.5 py-2 rounded-xl text-sm bg-slate-800/60 hover:bg-slate-700/80 text-slate-400 hover:text-white border border-slate-700/50 hover:border-purple-500/30 transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <span>{template.icon}</span>
                    {template.label}
                  </span>
                </motion.button>
              ))}
            </motion.div>
          </motion.div>

          {/* Recent Projects - Premium Card Grid */}
          {recentProjects.length > 0 && (
            <motion.div
              variants={itemVariants}
              className="mt-6"
            >
              {/* Section Header */}
              <div className="flex items-center justify-center gap-4 mb-4">
                <div className="h-px w-20 bg-gradient-to-r from-transparent via-slate-600 to-slate-700" />
                <h3 className="text-sm font-semibold bg-gradient-to-r from-slate-400 to-slate-500 bg-clip-text text-transparent uppercase tracking-[0.2em]">
                  프로젝트 ({recentProjects.length}개)
                </h3>
                <div className="h-px w-20 bg-gradient-to-l from-transparent via-slate-600 to-slate-700" />
              </div>

              {/* Search and Controls */}
              <div className="max-w-3xl mx-auto mb-4">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Search Input */}
                  <div className="relative flex-1 min-w-[200px]">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="프로젝트 검색..."
                      className="w-full px-4 py-2.5 pl-10 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20 transition-all text-sm"
                    />
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>

                  {/* View All Toggle */}
                  {filteredProjects.length > 6 && (
                    <button
                      onClick={() => setShowAllProjects(!showAllProjects)}
                      className="px-4 py-2 rounded-xl bg-slate-800/50 border border-slate-700 text-slate-400 hover:text-white hover:border-purple-500/50 transition-all text-sm font-medium"
                    >
                      {showAllProjects ? '접기' : `전체 보기 (${filteredProjects.length})`}
                    </button>
                  )}

                  {/* Multi-select Toggle */}
                  <button
                    onClick={() => {
                      setIsMultiSelectMode(!isMultiSelectMode);
                      if (isMultiSelectMode) clearSelection();
                    }}
                    className={`px-4 py-2 rounded-xl border transition-all text-sm font-medium ${
                      isMultiSelectMode
                        ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                        : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:text-white hover:border-purple-500/50'
                    }`}
                  >
                    {isMultiSelectMode ? '선택 취소' : '다중 선택'}
                  </button>
                </div>

                {/* Multi-select Actions */}
                {isMultiSelectMode && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-3 mt-3 p-3 bg-slate-800/50 rounded-xl border border-slate-700"
                  >
                    <span className="text-sm text-slate-400">
                      {selectedProjectIds.size}개 선택됨
                    </span>
                    <button
                      onClick={selectAllProjects}
                      className="px-3 py-1.5 rounded-lg bg-slate-700/50 text-slate-300 hover:text-white text-xs font-medium transition-colors"
                    >
                      전체 선택
                    </button>
                    <button
                      onClick={handleDeleteSelected}
                      disabled={selectedProjectIds.size === 0}
                      className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      선택 삭제
                    </button>
                    <div className="flex-1" />
                    <button
                      onClick={handleDeleteAll}
                      className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-medium transition-colors border border-red-500/30"
                    >
                      전체 삭제
                    </button>
                  </motion.div>
                )}

                {/* Search Results Info */}
                {searchQuery && (
                  <div className="mt-2 text-xs text-slate-500">
                    "{searchQuery}" 검색 결과: {filteredProjects.length}개
                  </div>
                )}
              </div>

              {/* Project Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-w-3xl mx-auto">
                {/* No results message */}
                {displayProjects.length === 0 && searchQuery && (
                  <div className="col-span-full text-center py-8">
                    <div className="text-slate-500 mb-2">
                      <svg className="w-12 h-12 mx-auto opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <p className="text-slate-400 text-sm">"{searchQuery}"에 대한 검색 결과가 없습니다</p>
                    <button
                      onClick={() => setSearchQuery('')}
                      className="mt-3 px-4 py-2 rounded-lg bg-slate-800/50 text-slate-400 hover:text-white text-sm transition-colors"
                    >
                      검색어 지우기
                    </button>
                  </div>
                )}
                {displayProjects.map((project, index) => (
                  <motion.div
                    key={project.id}
                    variants={isProjectLoading ? {} : cardHoverVariants}
                    initial="rest"
                    whileHover={isProjectLoading ? {} : "hover"}
                    custom={index}
                    onClick={() => {
                      if (isProjectLoading) return;
                      if (isMultiSelectMode) {
                        toggleProjectSelection(project.id);
                      } else {
                        onOpenProject?.(project.id);
                      }
                    }}
                    className={`group relative ${isProjectLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${
                      selectedProjectIds.has(project.id) ? 'ring-2 ring-purple-500 rounded-2xl' : ''
                    }`}
                  >
                    {/* Card glow effect on hover */}
                    {!isProjectLoading && (
                      <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-r from-purple-500/0 via-pink-500/0 to-orange-500/0 group-hover:from-purple-500/50 group-hover:via-pink-500/50 group-hover:to-orange-500/50 blur-sm transition-all duration-300 opacity-0 group-hover:opacity-100" />
                    )}

                    {/* Card content */}
                    <div className={`relative p-5 rounded-2xl bg-slate-800/60 backdrop-blur-xl border transition-all duration-300 overflow-hidden ${
                      selectedProjectIds.has(project.id)
                        ? 'border-purple-500/50 bg-purple-500/10'
                        : !isProjectLoading ? 'border-slate-700/60 group-hover:border-purple-500/30' : 'border-slate-700/60'
                    }`}>
                      {/* Framework accent bar */}
                      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${
                        project.framework === 'react' ? 'from-purple-500 via-pink-500 to-purple-500/0' :
                        project.framework === 'vue' ? 'from-emerald-500 via-green-500 to-emerald-500/0' :
                        project.framework === 'next' ? 'from-blue-500 via-cyan-500 to-blue-500/0' :
                        'from-slate-500 via-slate-400 to-slate-500/0'
                      } opacity-60`} />
                      {/* Subtle gradient overlay on hover */}
                      {!isProjectLoading && (
                        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-pink-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}

                      {/* Multi-select checkbox */}
                      {isMultiSelectMode && (
                        <div className="absolute top-3 left-3 z-10">
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                            selectedProjectIds.has(project.id)
                              ? 'bg-purple-500 border-purple-500'
                              : 'border-slate-600 group-hover:border-purple-500/50'
                          }`}>
                            {selectedProjectIds.has(project.id) && (
                              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                        </div>
                      )}

                      <div className={`relative flex items-start gap-4 ${isMultiSelectMode ? 'ml-6' : ''}`}>
                        {/* Icon with gradient background */}
                        <motion.div
                          whileHover={isProjectLoading ? {} : { rotate: 5 }}
                          className={`w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/20 flex items-center justify-center flex-shrink-0 transition-colors ${!isProjectLoading ? 'group-hover:border-purple-500/40' : ''}`}
                        >
                          <FolderOpen className={`w-6 h-6 text-purple-400 transition-colors ${!isProjectLoading ? 'group-hover:text-purple-300' : ''}`} />
                        </motion.div>

                        <div className="flex-1 min-w-0">
                          <h4 className={`font-semibold text-white truncate transition-colors ${!isProjectLoading ? 'group-hover:text-purple-200' : ''}`}>
                            {project.name}
                          </h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-purple-500/20 text-purple-300 uppercase">
                              {project.framework}
                            </span>
                            <span className="text-xs text-slate-500">
                              {new Date(project.lastModified).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons - appear on hover (disabled when loading or in multi-select mode) */}
                      {!isProjectLoading && !isMultiSelectMode && (
                        <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-y-1 group-hover:translate-y-0">
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenProject?.(project.id);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-xs font-medium transition-colors"
                          >
                            열기
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`"${project.name}" 프로젝트를 삭제하시겠습니까?`)) {
                                onDeleteProject?.(project.id);
                              }
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Bottom spacer */}
          <div className="h-8" />
        </motion.div>
      </div>
    </div>
  );
});

// Wrap with auto-fix error boundary
function VibeCodingPageWithErrorBoundary() {
  return (
    <VibeErrorBoundary
      autoFixEnabled={true}
      maxAutoRetries={5}
      onAIRequest={(prompt) => {
        // Auto-recovery system handles AI requests
        componentLogger.info('[VibeCoding] AI fix request:', prompt.slice(0, 100));
      }}
    >
      <VibeCodingPage />
    </VibeErrorBoundary>
  );
}

export default VibeCodingPageWithErrorBoundary;

