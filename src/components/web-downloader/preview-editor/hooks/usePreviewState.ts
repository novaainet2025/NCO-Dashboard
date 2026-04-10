/**
 * usePreviewState Hook
 * VIBE-1: PreviewEditor 상태 관리 분리
 *
 * PreviewEditor의 모든 상태를 관리하는 커스텀 훅
 */

import { useState, useRef, useCallback } from 'react';
import type { MonacoEditorHandle } from '@/components/editor/MonacoEditor';
import type { StoredComponent } from '@/types/component-system';
import type {
  SelectedElement,
  ElementModification,
  HistoryEntry,
  AnimationPreset,
  BrokenLink,
  ExtractedSkill,
  EditMode,
  EditScope,
  ViewMode,
  CodeTab,
  ViewportSize,
} from '../types';

export interface UsePreviewStateProps {
  initialFile: string;
}

export interface NotificationState {
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface ComponentForExport {
  html: string;
  css?: string;
}

export function usePreviewState({ initialFile }: UsePreviewStateProps) {
  // ===== 기본 상태 (Basic States) =====
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string>(initialFile);
  const [editMode, setEditMode] = useState<EditMode>('select');
  const [editScope, setEditScope] = useState<EditScope>('current');
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [modifications, setModifications] = useState<ElementModification[]>([]);
  const [showSidebar, setShowSidebar] = useState(true);
  const [extractedSkills, setExtractedSkills] = useState<ExtractedSkill[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [notification, setNotification] = useState<NotificationState | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  // ===== 편집 값 상태 (Edit Value States) =====
  const [editText, setEditText] = useState('');
  const [editHtml, setEditHtml] = useState('');
  const [editStyle, setEditStyle] = useState<Record<string, string>>({});
  const [editImageUrl, setEditImageUrl] = useState('');

  // ===== Undo/Redo 히스토리 (History States) =====
  const [undoHistory, setUndoHistory] = useState<HistoryEntry[]>([]);
  const [redoHistory, setRedoHistory] = useState<HistoryEntry[]>([]);
  const [currentHtmlSnapshot, setCurrentHtmlSnapshot] = useState<string>('');

  // ===== 애니메이션 상태 (Animation States) =====
  const [selectedAnimation, setSelectedAnimation] = useState<AnimationPreset | null>(null);
  const [animationCategory, setAnimationCategory] = useState<
    'entrance' | 'exit' | 'attention' | 'hover'
  >('entrance');

  // ===== 깨진 링크 상태 (Broken Links States) =====
  const [brokenLinks, setBrokenLinks] = useState<BrokenLink[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [showBrokenLinksPanel, setShowBrokenLinksPanel] = useState(false);

  // ===== 컴포넌트 시스템 상태 (Component System States) =====
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showComponentLibrary, setShowComponentLibrary] = useState(false);
  const [showComponentEditor, setShowComponentEditor] = useState(false);
  const [showSkillsSidebar, setShowSkillsSidebar] = useState(false);
  const [showPropertyPanel, setShowPropertyPanel] = useState(true);
  const [selectedComponentForExport, setSelectedComponentForExport] = useState<ComponentForExport | null>(null);
  const [editingComponent, setEditingComponent] = useState<StoredComponent | null>(null);
  const [isDraggingComponent, setIsDraggingComponent] = useState(false);

  // ===== 코드 뷰 상태 (Code View States) =====
  const [viewMode, setViewMode] = useState<ViewMode>('preview');
  const [viewportSize, setViewportSize] = useState<ViewportSize>('desktop');
  const [codeTab, setCodeTab] = useState<CodeTab>('html');
  const [htmlCode, setHtmlCode] = useState<string>('');
  const [originalHtml, setOriginalHtml] = useState<string>('');
  const [cssCode, setCssCode] = useState<string>('');
  const [isLoadingCode, setIsLoadingCode] = useState(false);
  const [isApplyingCode, setIsApplyingCode] = useState(false);
  const [codeModified, setCodeModified] = useState(false);
  const [livePreview, setLivePreview] = useState(true);

  // ===== Split 모드 리사이즈 상태 (Split Mode Resize States) =====
  const [splitRatio, setSplitRatio] = useState(50);
  const [isResizingState, setIsResizingState] = useState(false);

  // ===== 패널 너비 리사이즈 상태 (Panel Width Resize States) =====
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [propertyPanelWidth, setPropertyPanelWidth] = useState(280);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [isResizingPropertyPanel, setIsResizingPropertyPanel] = useState(false);

  // ===== AI 수정 상태 (AI Modification States) =====
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // ===== 저장 관련 상태 (Save States) =====
  const [saveRetryCount, setSaveRetryCount] = useState(0);

  // ===== Refs =====
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pendingHtmlRef = useRef<string | null>(null);
  const selectedFileRef = useRef<string>(selectedFile);
  const monacoRef = useRef<MonacoEditorHandle>(null);
  const isSyncFromCode = useRef(false);
  const livePreviewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cursorSyncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSyncedLineRef = useRef<number | null>(null);
  const isResizing = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sidebarResizing = useRef(false);
  const propertyPanelResizing = useRef(false);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ===== 계산된 값 (Computed Values) =====
  const hasUnsavedChanges = modifications.length > 0 || codeModified;

  // ===== 유틸리티 함수 (Utility Functions) =====
  const showNotification = useCallback((type: NotificationState['type'], message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const clearNotification = useCallback(() => {
    setNotification(null);
  }, []);

  // 히스토리 관리 함수
  const addToUndoHistory = useCallback((entry: HistoryEntry) => {
    setUndoHistory(prev => [...prev, entry]);
    setRedoHistory([]); // 새 수정 시 redo 히스토리 초기화
  }, []);

  const undo = useCallback(() => {
    if (undoHistory.length === 0) return null;

    const lastEntry = undoHistory[undoHistory.length - 1];
    setUndoHistory(prev => prev.slice(0, -1));
    setRedoHistory(prev => [...prev, lastEntry]);
    return lastEntry;
  }, [undoHistory]);

  const redo = useCallback(() => {
    if (redoHistory.length === 0) return null;

    const nextEntry = redoHistory[redoHistory.length - 1];
    setRedoHistory(prev => prev.slice(0, -1));
    setUndoHistory(prev => [...prev, nextEntry]);
    return nextEntry;
  }, [redoHistory]);

  const clearHistory = useCallback(() => {
    setUndoHistory([]);
    setRedoHistory([]);
  }, []);

  // 수정사항 관리 함수
  const addModification = useCallback((modification: ElementModification) => {
    setModifications(prev => [...prev, modification]);
  }, []);

  const clearModifications = useCallback(() => {
    setModifications([]);
  }, []);

  // selectedFile 변경 시 ref 동기화
  const updateSelectedFile = useCallback((file: string) => {
    setSelectedFile(file);
    selectedFileRef.current = file;
  }, []);

  return {
    // 기본 상태
    isFullscreen,
    setIsFullscreen,
    selectedFile,
    setSelectedFile: updateSelectedFile,
    editMode,
    setEditMode,
    editScope,
    setEditScope,
    selectedElement,
    setSelectedElement,
    modifications,
    setModifications,
    addModification,
    clearModifications,
    showSidebar,
    setShowSidebar,
    extractedSkills,
    setExtractedSkills,
    isExtracting,
    setIsExtracting,
    isSaving,
    setIsSaving,
    isApplying,
    setIsApplying,
    notification,
    setNotification,
    showNotification,
    clearNotification,
    iframeLoaded,
    setIframeLoaded,

    // 편집 값 상태
    editText,
    setEditText,
    editHtml,
    setEditHtml,
    editStyle,
    setEditStyle,
    editImageUrl,
    setEditImageUrl,

    // 히스토리 상태
    undoHistory,
    redoHistory,
    currentHtmlSnapshot,
    setCurrentHtmlSnapshot,
    addToUndoHistory,
    undo,
    redo,
    clearHistory,
    canUndo: undoHistory.length > 0,
    canRedo: redoHistory.length > 0,

    // 애니메이션 상태
    selectedAnimation,
    setSelectedAnimation,
    animationCategory,
    setAnimationCategory,

    // 깨진 링크 상태
    brokenLinks,
    setBrokenLinks,
    isScanning,
    setIsScanning,
    isRepairing,
    setIsRepairing,
    showBrokenLinksPanel,
    setShowBrokenLinksPanel,

    // 컴포넌트 시스템 상태
    showExportDialog,
    setShowExportDialog,
    showComponentLibrary,
    setShowComponentLibrary,
    showComponentEditor,
    setShowComponentEditor,
    showSkillsSidebar,
    setShowSkillsSidebar,
    showPropertyPanel,
    setShowPropertyPanel,
    selectedComponentForExport,
    setSelectedComponentForExport,
    editingComponent,
    setEditingComponent,
    isDraggingComponent,
    setIsDraggingComponent,

    // 코드 뷰 상태
    viewMode,
    setViewMode,
    viewportSize,
    setViewportSize,
    codeTab,
    setCodeTab,
    htmlCode,
    setHtmlCode,
    originalHtml,
    setOriginalHtml,
    cssCode,
    setCssCode,
    isLoadingCode,
    setIsLoadingCode,
    isApplyingCode,
    setIsApplyingCode,
    codeModified,
    setCodeModified,
    livePreview,
    setLivePreview,

    // Split 모드 리사이즈 상태
    splitRatio,
    setSplitRatio,
    isResizingState,
    setIsResizingState,

    // 패널 너비 리사이즈 상태
    sidebarWidth,
    setSidebarWidth,
    propertyPanelWidth,
    setPropertyPanelWidth,
    isResizingSidebar,
    setIsResizingSidebar,
    isResizingPropertyPanel,
    setIsResizingPropertyPanel,

    // AI 수정 상태
    aiPrompt,
    setAiPrompt,
    isAiProcessing,
    setIsAiProcessing,
    aiError,
    setAiError,

    // 저장 관련 상태
    saveRetryCount,
    setSaveRetryCount,

    // 계산된 값
    hasUnsavedChanges,

    // Refs
    refs: {
      iframeRef,
      pendingHtmlRef,
      selectedFileRef,
      monacoRef,
      isSyncFromCode,
      livePreviewTimerRef,
      cursorSyncTimerRef,
      lastSyncedLineRef,
      isResizing,
      containerRef,
      sidebarResizing,
      propertyPanelResizing,
      autoSaveTimerRef,
    },
  };
}

export type PreviewEditorState = ReturnType<typeof usePreviewState>;
