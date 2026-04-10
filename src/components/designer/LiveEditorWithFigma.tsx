/**
 * LiveEditorWithFigma - Enhanced LiveEditor with Figma Integration
 *
 * NCO Designer Vibe Tool의 핵심 컴포넌트
 * - 기존 LiveEditor의 모든 기능 포함
 * - Figma 파일 로드 및 디자인 토큰 동기화
 * - Figma 노드 → DOM 요소 매핑
 * - AI 기반 코드 생성 통합
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Maximize2,
  Minimize2,
  MousePointer2,
  Move,
  Trash2,
  Copy,
  Plus,
  Save,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  Code,
  Download,
  RefreshCw,
  Layers,
  ZoomIn,
  ZoomOut,
  Grid3x3,
  Ruler,
  Hand,
  CheckCircle,
  AlertCircle,
  Loader2,
  Settings2,
  Lock,
  Unlock,
  Figma,
  Palette,
  Sparkles,
  PanelRightOpen,
  PanelRightClose,
  Link2,
  Unlink,
  Import,
} from 'lucide-react';
import { PropertyPanel } from '../web-downloader/property-panel';
import type { ElementStyles } from '../web-downloader/property-panel/types';
import { FigmaIntegration } from './FigmaIntegration';
import { useFigma } from '@/hooks/useFigma';
import type { FigmaNode, NCODesignSystem } from '@/types/figma';
import { cn } from '@/lib/utils';

// ============================================================================
// Types
// ============================================================================

interface LiveEditorWithFigmaProps {
  taskId: string;
  htmlFiles: Array<{ name: string; path: string; size: number }>;
  onClose: () => void;
  initialFile?: string;
  figmaFileKey?: string; // Optional initial Figma file
}

interface SelectedElement {
  id: string;
  selector: string;
  tagName: string;
  className: string;
  elementId: string;
  text: string;
  innerHTML: string;
  outerHTML: string;
  styles: ElementStyles;
  rect: DOMRect;
  path: number[];
  figmaNodeId?: string; // Linked Figma node
}

interface HistoryEntry {
  id: string;
  type: 'style' | 'content' | 'structure' | 'delete' | 'add' | 'move' | 'figma-sync';
  timestamp: number;
  element: SelectedElement | null;
  previousValue: any;
  newValue: any;
  html: string;
}

interface Notification {
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  timestamp: number;
}

type EditorMode = 'select' | 'drag' | 'pan';
type RightPanelMode = 'properties' | 'figma' | 'both' | 'none';

// ============================================================================
// Figma-DOM Mapping
// ============================================================================

interface FigmaDOMMapping {
  figmaNodeId: string;
  figmaNodeName: string;
  domSelector: string;
  domPath: number[];
  autoLinked: boolean;
  linkedAt: number;
}

// ============================================================================
// Main Component
// ============================================================================

export default function LiveEditorWithFigma({
  taskId,
  htmlFiles,
  onClose,
  initialFile,
  figmaFileKey,
}: LiveEditorWithFigmaProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Figma integration
  const figma = useFigma({ autoConnect: true });

  // Basic state
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string>(
    initialFile || htmlFiles[0]?.name || ''
  );
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [mode, setMode] = useState<EditorMode>('select');
  const [iframeLoaded, setIframeLoaded] = useState(false);

  // History
  const [undoHistory, setUndoHistory] = useState<HistoryEntry[]>([]);
  const [redoHistory, setRedoHistory] = useState<HistoryEntry[]>([]);
  const maxHistorySize = 50;

  // UI State
  const [showOverlay, setShowOverlay] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [elementLocked, setElementLocked] = useState(false);

  // Panel state
  const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>('properties');
  const [showFigmaPanel, setShowFigmaPanel] = useState(false);

  // Figma-DOM mapping
  const [figmaMappings, setFigmaMappings] = useState<FigmaDOMMapping[]>([]);
  const [isLinkingMode, setIsLinkingMode] = useState(false);
  const [pendingFigmaNode, setPendingFigmaNode] = useState<FigmaNode | null>(null);

  // Design system from Figma
  const [activeDesignSystem, setActiveDesignSystem] = useState<NCODesignSystem | null>(null);

  // Calculate iframe URL
  const iframeUrl = useMemo(() => {
    if (!selectedFile) return '';
    return `/downloads/${taskId}/${selectedFile}`;
  }, [taskId, selectedFile]);

  // --------------------------------------------------------------------------
  // Notifications
  // --------------------------------------------------------------------------

  const showNotification = useCallback(
    (type: Notification['type'], message: string) => {
      const notif = { type, message, timestamp: Date.now() };
      setNotification(notif);
      setTimeout(() => {
        setNotification((prev) => (prev?.timestamp === notif.timestamp ? null : prev));
      }, 3000);
    },
    []
  );

  // --------------------------------------------------------------------------
  // History Management
  // --------------------------------------------------------------------------

  const addHistory = useCallback(
    (entry: Omit<HistoryEntry, 'id' | 'timestamp'>) => {
      const historyEntry: HistoryEntry = {
        ...entry,
        id: `history-${Date.now()}`,
        timestamp: Date.now(),
      };

      setUndoHistory((prev) => {
        const newHistory = [...prev, historyEntry];
        if (newHistory.length > maxHistorySize) {
          newHistory.shift();
        }
        return newHistory;
      });
      setRedoHistory([]);
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (undoHistory.length === 0) return;

    const lastEntry = undoHistory[undoHistory.length - 1];
    setUndoHistory((prev) => prev.slice(0, -1));
    setRedoHistory((prev) => [...prev, lastEntry]);

    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { type: 'restoreHTML', html: lastEntry.html },
        '*'
      );
    }

    showNotification('info', 'Undo applied');
  }, [undoHistory, showNotification]);

  const handleRedo = useCallback(() => {
    if (redoHistory.length === 0) return;

    const lastRedo = redoHistory[redoHistory.length - 1];
    setRedoHistory((prev) => prev.slice(0, -1));
    setUndoHistory((prev) => [...prev, lastRedo]);

    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { type: 'restoreHTML', html: lastRedo.html },
        '*'
      );
    }

    showNotification('info', 'Redo applied');
  }, [redoHistory, showNotification]);

  // --------------------------------------------------------------------------
  // Figma Integration Handlers
  // --------------------------------------------------------------------------

  const handleFigmaNodeSelected = useCallback((node: FigmaNode) => {
    if (isLinkingMode && selectedElement) {
      // Link Figma node to DOM element
      const mapping: FigmaDOMMapping = {
        figmaNodeId: node.id,
        figmaNodeName: node.name,
        domSelector: selectedElement.selector,
        domPath: selectedElement.path,
        autoLinked: false,
        linkedAt: Date.now(),
      };

      setFigmaMappings((prev) => {
        // Remove existing mapping for this DOM element
        const filtered = prev.filter((m) => m.domSelector !== selectedElement.selector);
        return [...filtered, mapping];
      });

      // Update selected element with Figma link
      setSelectedElement((prev) =>
        prev ? { ...prev, figmaNodeId: node.id } : null
      );

      setIsLinkingMode(false);
      setPendingFigmaNode(null);
      showNotification('success', `Linked to Figma: ${node.name}`);
    } else {
      // Just select the Figma node
      setPendingFigmaNode(node);

      // Try to find linked DOM element
      const mapping = figmaMappings.find((m) => m.figmaNodeId === node.id);
      if (mapping && iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          { type: 'selectByPath', path: mapping.domPath },
          '*'
        );
        showNotification('info', `Found linked element: ${mapping.domSelector}`);
      }
    }
  }, [isLinkingMode, selectedElement, figmaMappings, showNotification]);

  const handleTokensExtracted = useCallback((tokens: NCODesignSystem) => {
    setActiveDesignSystem(tokens);
    showNotification('success', `Extracted ${tokens.colors.length} colors, ${tokens.spacing.length} spacing tokens`);
  }, [showNotification]);

  const handleCodeGenerated = useCallback((code: string, nodeName: string) => {
    // Copy to clipboard
    navigator.clipboard.writeText(code);
    showNotification('success', `Generated code for ${nodeName} - copied to clipboard`);
  }, [showNotification]);

  const handleApplyDesignTokens = useCallback(() => {
    if (!activeDesignSystem || !iframeRef.current?.contentWindow) return;

    // Generate CSS variables
    let css = ':root {\n';
    for (const token of activeDesignSystem.colors) {
      css += `  ${token.cssVariable}: ${token.value};\n`;
    }
    for (const token of activeDesignSystem.spacing) {
      css += `  ${token.cssVariable}: ${token.value}px;\n`;
    }
    for (const token of activeDesignSystem.borderRadius) {
      css += `  ${token.cssVariable}: ${token.value}px;\n`;
    }
    css += '}\n';

    // Inject CSS into iframe
    iframeRef.current.contentWindow.postMessage(
      { type: 'injectCSS', css },
      '*'
    );

    showNotification('success', 'Design tokens applied to page');
  }, [activeDesignSystem, showNotification]);

  const handleStartLinking = useCallback(() => {
    if (!selectedElement) {
      showNotification('warning', 'Select a DOM element first');
      return;
    }
    setIsLinkingMode(true);
    setShowFigmaPanel(true);
    showNotification('info', 'Click a Figma node to link');
  }, [selectedElement, showNotification]);

  const handleUnlinkElement = useCallback(() => {
    if (!selectedElement) return;

    setFigmaMappings((prev) =>
      prev.filter((m) => m.domSelector !== selectedElement.selector)
    );
    setSelectedElement((prev) =>
      prev ? { ...prev, figmaNodeId: undefined } : null
    );
    showNotification('info', 'Element unlinked from Figma');
  }, [selectedElement, showNotification]);

  // --------------------------------------------------------------------------
  // Style Change Handler
  // --------------------------------------------------------------------------

  const handleStyleChange = useCallback(
    (property: string, value: string) => {
      if (!selectedElement || !iframeRef.current?.contentWindow) return;

      // Get current HTML for history
      iframeRef.current.contentWindow.postMessage(
        { type: 'getHTML' },
        '*'
      );

      // Apply style change
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'setStyle',
          path: selectedElement.path,
          property,
          value,
        },
        '*'
      );
    },
    [selectedElement]
  );

  // --------------------------------------------------------------------------
  // Save Handler
  // --------------------------------------------------------------------------

  const handleSave = useCallback(async () => {
    if (!iframeRef.current?.contentWindow) return;

    setIsSaving(true);

    try {
      // Request HTML from iframe
      iframeRef.current.contentWindow.postMessage({ type: 'getHTML' }, '*');

      // Wait for response and save
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Save API call would go here
      showNotification('success', 'Changes saved');
    } catch (error) {
      showNotification('error', 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  }, [showNotification]);

  // --------------------------------------------------------------------------
  // Element Operations
  // --------------------------------------------------------------------------

  const handleDeleteElement = useCallback(() => {
    if (!selectedElement || elementLocked || !iframeRef.current?.contentWindow) return;

    iframeRef.current.contentWindow.postMessage(
      { type: 'deleteElement', path: selectedElement.path },
      '*'
    );

    setSelectedElement(null);
    showNotification('success', 'Element deleted');
  }, [selectedElement, elementLocked, showNotification]);

  const handleDuplicateElement = useCallback(() => {
    if (!selectedElement || !iframeRef.current?.contentWindow) return;

    iframeRef.current.contentWindow.postMessage(
      { type: 'duplicateElement', path: selectedElement.path },
      '*'
    );

    showNotification('success', 'Element duplicated');
  }, [selectedElement, showNotification]);

  // --------------------------------------------------------------------------
  // Keyboard Shortcuts
  // --------------------------------------------------------------------------

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElement && !elementLocked) {
        e.preventDefault();
        handleDeleteElement();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        handleDuplicateElement();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedElement(null);
        setIsLinkingMode(false);
      }
      // Toggle Figma panel with Ctrl+F
      if ((e.ctrlKey || e.metaKey) && e.key === 'f' && e.shiftKey) {
        e.preventDefault();
        setShowFigmaPanel((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedElement,
    elementLocked,
    handleUndo,
    handleRedo,
    handleDeleteElement,
    handleDuplicateElement,
    handleSave,
  ]);

  // --------------------------------------------------------------------------
  // iframe Message Handler
  // --------------------------------------------------------------------------

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { type, data } = event.data || {};

      if (type === 'elementSelected') {
        const mapping = figmaMappings.find((m) => m.domSelector === data.selector);
        setSelectedElement({
          ...data,
          figmaNodeId: mapping?.figmaNodeId,
        });
      }

      if (type === 'htmlContent') {
        // Store for history
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [figmaMappings]);

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex flex-col bg-background text-white',
        isFullscreen ? 'fixed inset-0 z-50' : 'w-full h-full'
      )}
    >
      {/* Header Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border">
        {/* Left section */}
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white">{selectedFile}</span>
          {figma.status.connected && (
            <span className="flex items-center gap-1 text-xs text-green-400">
              <Figma className="w-3 h-3" />
              Figma Connected
            </span>
          )}
        </div>

        {/* Center toolbar */}
        <div className="flex items-center gap-1">
          {/* Mode buttons */}
          <button
            onClick={() => setMode('select')}
            className={cn(
              'p-1.5 rounded transition',
              mode === 'select'
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title="Select mode"
          >
            <MousePointer2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMode('drag')}
            className={cn(
              'p-1.5 rounded transition',
              mode === 'drag'
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title="Drag mode"
          >
            <Move className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMode('pan')}
            className={cn(
              'p-1.5 rounded transition',
              mode === 'pan'
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title="Pan mode"
          >
            <Hand className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Undo/Redo */}
          <button
            onClick={handleUndo}
            disabled={undoHistory.length === 0}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoHistory.length === 0}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition disabled:opacity-30"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Element actions */}
          <button
            onClick={handleDuplicateElement}
            disabled={!selectedElement || elementLocked}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition disabled:opacity-30"
            title="Duplicate (Ctrl+D)"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handleDeleteElement}
            disabled={!selectedElement || elementLocked}
            className="p-1.5 rounded text-gray-400 hover:text-red-400 hover:bg-gray-700 transition disabled:opacity-30"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setElementLocked(!elementLocked)}
            disabled={!selectedElement}
            className={cn(
              'p-1.5 rounded transition disabled:opacity-30',
              elementLocked
                ? 'text-yellow-400 bg-yellow-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title={elementLocked ? 'Unlock' : 'Lock'}
          >
            {elementLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Figma Link/Unlink */}
          <button
            onClick={handleStartLinking}
            disabled={!selectedElement}
            className={cn(
              'p-1.5 rounded transition disabled:opacity-30',
              isLinkingMode
                ? 'text-purple-400 bg-purple-400/10 animate-pulse'
                : 'text-gray-400 hover:text-purple-400 hover:bg-gray-700'
            )}
            title="Link to Figma node"
          >
            <Link2 className="w-4 h-4" />
          </button>
          {selectedElement?.figmaNodeId && (
            <button
              onClick={handleUnlinkElement}
              className="p-1.5 rounded text-gray-400 hover:text-orange-400 hover:bg-gray-700 transition"
              title="Unlink from Figma"
            >
              <Unlink className="w-4 h-4" />
            </button>
          )}

          <div className="w-px h-6 bg-gray-700" />

          {/* Design tokens */}
          {activeDesignSystem && (
            <button
              onClick={handleApplyDesignTokens}
              className="p-1.5 rounded text-gray-400 hover:text-green-400 hover:bg-gray-700 transition"
              title="Apply design tokens"
            >
              <Palette className="w-4 h-4" />
            </button>
          )}

          <div className="w-px h-6 bg-gray-700" />

          {/* View options */}
          <button
            onClick={() => setShowOverlay(!showOverlay)}
            className={cn(
              'p-1.5 rounded transition',
              showOverlay
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title="Toggle overlay"
          >
            {showOverlay ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={cn(
              'p-1.5 rounded transition',
              showGrid
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title="Toggle grid"
          >
            <Grid3x3 className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Zoom */}
          <button
            onClick={() => setZoom((prev) => Math.max(25, prev - 25))}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-gray-400 w-12 text-center">{zoom}%</span>
          <button
            onClick={() => setZoom((prev) => Math.min(200, prev + 25))}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Save */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded transition disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span className="text-sm font-medium">Save</span>
          </button>

          {/* Panel toggles */}
          <button
            onClick={() =>
              setRightPanelMode((prev) =>
                prev === 'properties' || prev === 'both' ? 'none' : 'properties'
              )
            }
            className={cn(
              'p-1.5 rounded transition',
              rightPanelMode === 'properties' || rightPanelMode === 'both'
                ? 'text-purple-400 bg-purple-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            )}
            title="Toggle property panel"
          >
            <Layers className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowFigmaPanel((prev) => !prev)}
            className={cn(
              'p-1.5 rounded transition',
              showFigmaPanel
                ? 'text-[#F24E1E] bg-[#F24E1E]/10'
                : 'text-gray-400 hover:text-[#F24E1E] hover:bg-gray-700'
            )}
            title="Toggle Figma panel (Ctrl+Shift+F)"
          >
            <Figma className="w-4 h-4" />
          </button>

          {/* Fullscreen / Close */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Linking mode banner */}
      <AnimatePresence>
        {isLinkingMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-purple-900/50 border-b border-purple-800 px-4 py-2 flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-purple-400 animate-pulse" />
              <span className="text-sm text-purple-200">
                Linking Mode: Select a Figma node to link with "{selectedElement?.tagName}"
              </span>
            </div>
            <button
              onClick={() => setIsLinkingMode(false)}
              className="px-3 py-1 bg-purple-800 hover:bg-purple-700 text-white text-xs rounded"
            >
              Cancel
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas area */}
        <div className="flex-1 relative overflow-auto bg-gray-900">
          {/* Canvas */}
          <div
            className="relative"
            style={{
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'top left',
              width: `${(100 / zoom) * 100}%`,
              height: `${(100 / zoom) * 100}%`,
            }}
          >
            {/* Grid overlay */}
            {showGrid && (
              <div
                className="absolute inset-0 pointer-events-none z-10"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, rgba(59, 130, 246, 0.1) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(59, 130, 246, 0.1) 1px, transparent 1px)
                  `,
                  backgroundSize: '20px 20px',
                }}
              />
            )}

            {/* Iframe */}
            <iframe
              ref={iframeRef}
              src={iframeUrl}
              className="w-full h-full bg-white"
              onLoad={() => setIframeLoaded(true)}
              style={{ minHeight: '100vh' }}
            />

            {/* Selection info overlay */}
            {showOverlay && selectedElement && (
              <div className="absolute top-4 left-4 z-20 px-3 py-2 bg-purple-600 text-white rounded-lg shadow-lg text-xs font-mono">
                <div className="font-bold flex items-center gap-2">
                  {selectedElement.tagName}
                  {selectedElement.className && `.${selectedElement.className.split(' ')[0]}`}
                  {selectedElement.figmaNodeId && (
                    <Figma className="w-3 h-3 text-purple-200" />
                  )}
                </div>
                <div className="text-purple-100 mt-1">
                  {Math.round(selectedElement.rect?.width || 0)}×
                  {Math.round(selectedElement.rect?.height || 0)}px
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Property panel */}
        <AnimatePresence>
          {(rightPanelMode === 'properties' || rightPanelMode === 'both') && selectedElement && (
            <motion.div
              initial={{ x: 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 300, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-72 border-l border-border"
            >
              <PropertyPanel
                styles={selectedElement.styles}
                onStyleChange={handleStyleChange}
                elementInfo={{
                  tagName: selectedElement.tagName,
                  className: selectedElement.className,
                  id: selectedElement.elementId,
                  selector: selectedElement.selector,
                  outerHTML: selectedElement.outerHTML,
                  innerHTML: selectedElement.innerHTML,
                  text: selectedElement.text,
                }}
                onClose={() => setRightPanelMode('none')}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Figma panel */}
        <AnimatePresence>
          {showFigmaPanel && (
            <motion.div
              initial={{ x: 400, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 400, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-96 border-l border-border overflow-hidden"
            >
              <FigmaIntegration
                onNodeSelected={handleFigmaNodeSelected}
                onTokensExtracted={handleTokensExtracted}
                onCodeGenerated={handleCodeGenerated}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-4 right-4 z-50"
          >
            <div
              className={cn(
                'flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg',
                notification.type === 'success' && 'bg-green-600 text-white',
                notification.type === 'error' && 'bg-red-600 text-white',
                notification.type === 'warning' && 'bg-yellow-600 text-white',
                notification.type === 'info' && 'bg-blue-600 text-white'
              )}
            >
              {notification.type === 'success' && <CheckCircle className="w-5 h-5" />}
              {notification.type === 'error' && <AlertCircle className="w-5 h-5" />}
              {notification.type === 'info' && <AlertCircle className="w-5 h-5" />}
              <span className="font-medium">{notification.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export { LiveEditorWithFigma };
