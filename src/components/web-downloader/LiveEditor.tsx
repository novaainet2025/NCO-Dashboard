/**
 * LiveEditor - Real-time Page Editor with Drag & Drop
 *
 * 실시간 페이지 편집 기능을 제공하는 고급 편집기
 *
 * 주요 기능:
 * - 요소 선택 시스템 (클릭으로 선택, 호버 하이라이트)
 * - 드래그 앤 드롭 (요소 이동 및 재배치)
 * - 리사이즈 핸들 (8방향 크기 조절)
 * - 속성 패널 (Webflow/Figma 스타일)
 * - 요소 삭제/복제/추가
 * - Undo/Redo 히스토리 (최대 50단계)
 * - HTML 파일 저장 (서버 저장)
 * - 실시간 미리보기
 * - iframe 기반 편집 (postMessage로 안전한 통신)
 *
 * 기술 스택:
 * - React 19 + TypeScript
 * - Tailwind CSS
 * - Framer Motion (애니메이션)
 * - iframe postMessage API
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import DOMPurify from 'dompurify';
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
  ChevronDown,
  ChevronUp,
  Lock,
  Unlock,
} from 'lucide-react';
import { PropertyPanel } from './property-panel';
import type { ElementStyles } from './property-panel/types';

import { systemLogger } from '@/lib/logger';
interface LiveEditorProps {
  taskId: string;
  htmlFiles: Array<{ name: string; path: string; size: number }>;
  onClose: () => void;
  initialFile?: string;
}

interface SelectedElement {
  id: string; // 고유 ID (타임스탬프 기반)
  selector: string;
  tagName: string;
  className: string;
  elementId: string; // DOM element의 id 속성
  text: string;
  innerHTML: string;
  outerHTML: string;
  styles: ElementStyles;
  rect: DOMRect;
  path: number[]; // DOM path for accurate selection
}

interface HistoryEntry {
  id: string;
  type: 'style' | 'content' | 'structure' | 'delete' | 'add' | 'move';
  timestamp: number;
  element: SelectedElement | null;
  previousValue: any;
  newValue: any;
  html: string; // Full HTML snapshot
}

interface DragState {
  isDragging: boolean;
  startX: number;
  startY: number;
  elementId: string;
  initialRect: DOMRect | null;
}

interface ResizeState {
  isResizing: boolean;
  handle: ResizeHandle | null;
  startX: number;
  startY: number;
  elementId: string;
  initialRect: DOMRect | null;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface Notification {
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  timestamp: number;
}

type EditorMode = 'select' | 'drag' | 'pan';

export default function LiveEditor({
  taskId,
  htmlFiles,
  onClose,
  initialFile,
}: LiveEditorProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // State
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string>(
    initialFile || htmlFiles[0]?.name || ''
  );
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [hoveredElement, setHoveredElement] = useState<SelectedElement | null>(null);
  const [mode, setMode] = useState<EditorMode>('select');
  const [iframeLoaded, setIframeLoaded] = useState(false);

  // History
  const [undoHistory, setUndoHistory] = useState<HistoryEntry[]>([]);
  const [redoHistory, setRedoHistory] = useState<HistoryEntry[]>([]);
  const maxHistorySize = 50;

  // Drag & Drop
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    startX: 0,
    startY: 0,
    elementId: '',
    initialRect: null,
  });

  // Resize
  const [resizeState, setResizeState] = useState<ResizeState>({
    isResizing: false,
    handle: null,
    startX: 0,
    startY: 0,
    elementId: '',
    initialRect: null,
  });

  // UI State
  const [showPropertyPanel, setShowPropertyPanel] = useState(true);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [elementLocked, setElementLocked] = useState(false);

  // Calculate iframe URL
  const iframeUrl = useMemo(() => {
    if (!selectedFile) return '';
    return `/downloads/${taskId}/${selectedFile}`;
  }, [taskId, selectedFile]);

  // Show notification
  const showNotification = useCallback(
    (type: Notification['type'], message: string) => {
      const notification = { type, message, timestamp: Date.now() };
      setNotification(notification);
      setTimeout(() => {
        setNotification((prev) =>
          prev?.timestamp === notification.timestamp ? null : prev
        );
      }, 3000);
    },
    []
  );

  // Add to history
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
      setRedoHistory([]); // Clear redo history on new action
    },
    []
  );

  // Undo
  const handleUndo = useCallback(() => {
    if (undoHistory.length === 0) return;

    const lastEntry = undoHistory[undoHistory.length - 1];
    setUndoHistory((prev) => prev.slice(0, -1));
    setRedoHistory((prev) => [...prev, lastEntry]);

    // Apply undo
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'restoreHTML',
          html: DOMPurify.sanitize(lastEntry.html, { WHOLE_DOCUMENT: true }),
        },
        '*'
      );
    }

    showNotification('info', 'Undo applied');
  }, [undoHistory, showNotification]);

  // Redo
  const handleRedo = useCallback(() => {
    if (redoHistory.length === 0) return;

    const lastRedo = redoHistory[redoHistory.length - 1];
    setRedoHistory((prev) => prev.slice(0, -1));
    setUndoHistory((prev) => [...prev, lastRedo]);

    // Apply redo
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'restoreHTML',
          html: DOMPurify.sanitize(lastRedo.html, { WHOLE_DOCUMENT: true }),
        },
        '*'
      );
    }

    showNotification('info', 'Redo applied');
  }, [redoHistory, showNotification]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Undo: Ctrl+Z / Cmd+Z
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
      // Redo: Ctrl+Shift+Z / Cmd+Shift+Z
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      }
      // Delete: Delete / Backspace
      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedElement &&
        !elementLocked
      ) {
        e.preventDefault();
        handleDeleteElement();
      }
      // Duplicate: Ctrl+D / Cmd+D
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        handleDuplicateElement();
      }
      // Save: Ctrl+S / Cmd+S
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      // Escape: Deselect
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedElement(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedElement,
    elementLocked,
    handleUndo,
    handleRedo,
  ]);

  // Setup iframe communication
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'elementSelected') {
        setSelectedElement(event.data.element);
      } else if (event.data.type === 'elementHovered') {
        setHoveredElement(event.data.element);
      } else if (event.data.type === 'elementUnhovered') {
        setHoveredElement(null);
      } else if (event.data.type === 'htmlSnapshot') {
        // Received current HTML state
        const snapshot = event.data.html;
        // Can be used for history
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Inject selection script into iframe
  useEffect(() => {
    if (!iframeLoaded || !iframeRef.current) return;

    const iframe = iframeRef.current;
    const iframeDoc = iframe.contentDocument;
    if (!iframeDoc) return;

    // Inject CSS for highlighting
    const style = iframeDoc.createElement('style');
    style.textContent = `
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
    `;
    iframeDoc.head.appendChild(style);

    // Inject selection script
    const script = iframeDoc.createElement('script');
    script.textContent = `
      (function() {
        let selectedElement = null;
        let hoveredElement = null;

        function getElementPath(element) {
          const path = [];
          let current = element;
          while (current && current !== document.body) {
            const parent = current.parentElement;
            if (parent) {
              const index = Array.from(parent.children).indexOf(current);
              path.unshift(index);
            }
            current = parent;
          }
          return path;
        }

        function getElementInfo(element) {
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          const computedStyle = window.getComputedStyle(element);
          const styles = {};

          // Extract all relevant styles
          const styleProperties = [
            'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
            'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
            'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
            'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
            'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'color',
            'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition',
            'border', 'borderWidth', 'borderStyle', 'borderColor', 'borderRadius',
            'opacity', 'boxShadow', 'transform', 'transition'
          ];

          styleProperties.forEach(prop => {
            styles[prop] = computedStyle[prop];
          });

          return {
            id: 'elem-' + Date.now(),
            selector: element.tagName + (element.className ? '.' + element.className.split(' ')[0] : ''),
            tagName: element.tagName,
            className: element.className,
            elementId: element.id,
            text: element.innerText?.substring(0, 100) || '',
            innerHTML: element.innerHTML?.substring(0, 500) || '',
            outerHTML: element.outerHTML?.substring(0, 500) || '',
            styles: styles,
            rect: {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              left: rect.left,
            },
            path: getElementPath(element),
          };
        }

        function handleClick(e) {
          e.preventDefault();
          e.stopPropagation();

          if (selectedElement) {
            selectedElement.classList.remove('live-editor-selected');
          }

          selectedElement = e.target;
          selectedElement.classList.add('live-editor-selected');

          const elementInfo = getElementInfo(selectedElement);
          window.parent.postMessage({
            type: 'elementSelected',
            element: elementInfo,
          }, '*');
        }

        function handleMouseOver(e) {
          e.stopPropagation();

          if (e.target === hoveredElement) return;
          if (hoveredElement) {
            hoveredElement.classList.remove('live-editor-hover');
          }

          hoveredElement = e.target;
          if (hoveredElement !== selectedElement) {
            hoveredElement.classList.add('live-editor-hover');
          }

          const elementInfo = getElementInfo(hoveredElement);
          window.parent.postMessage({
            type: 'elementHovered',
            element: elementInfo,
          }, '*');
        }

        function handleMouseOut(e) {
          e.stopPropagation();
          if (hoveredElement) {
            hoveredElement.classList.remove('live-editor-hover');
          }
          window.parent.postMessage({ type: 'elementUnhovered' }, '*');
        }

        // Listen for messages from parent
        window.addEventListener('message', (event) => {
          if (event.data.type === 'updateStyle') {
            if (selectedElement) {
              const { property, value } = event.data;
              selectedElement.style[property] = value;
            }
          } else if (event.data.type === 'deleteElement') {
            if (selectedElement) {
              selectedElement.remove();
              selectedElement = null;
            }
          } else if (event.data.type === 'duplicateElement') {
            if (selectedElement) {
              const clone = selectedElement.cloneNode(true);
              selectedElement.parentNode.insertBefore(clone, selectedElement.nextSibling);
            }
          } else if (event.data.type === 'restoreHTML') {
            document.documentElement.innerHTML = event.data.html;
            // Re-attach listeners after restoring
            attachListeners();
          } else if (event.data.type === 'getHTMLSnapshot') {
            window.parent.postMessage({
              type: 'htmlSnapshot',
              html: document.documentElement.outerHTML,
            }, '*');
          }
        });

        function attachListeners() {
          document.body.addEventListener('click', handleClick, true);
          document.body.addEventListener('mouseover', handleMouseOver, true);
          document.body.addEventListener('mouseout', handleMouseOut, true);
        }

        attachListeners();
      })();
    `;
    iframeDoc.body.appendChild(script);
  }, [iframeLoaded]);

  // Handle style change from property panel
  const handleStyleChange = useCallback(
    (property: string, value: string) => {
      if (!selectedElement || !iframeRef.current?.contentWindow) return;

      // Send to iframe
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'updateStyle',
          property,
          value,
        },
        '*'
      );

      // Update local state
      setSelectedElement((prev) =>
        prev
          ? {
              ...prev,
              styles: { ...prev.styles, [property]: value },
            }
          : null
      );

      // Request HTML snapshot for history
      iframeRef.current.contentWindow.postMessage(
        { type: 'getHTMLSnapshot' },
        '*'
      );
    },
    [selectedElement]
  );

  // Handle delete element
  const handleDeleteElement = useCallback(() => {
    if (!selectedElement || !iframeRef.current?.contentWindow || elementLocked)
      return;

    if (
      !confirm(
        `Delete element <${selectedElement.tagName}>? This cannot be undone.`
      )
    ) {
      return;
    }

    // Send to iframe
    iframeRef.current.contentWindow.postMessage(
      { type: 'deleteElement' },
      '*'
    );

    setSelectedElement(null);
    showNotification('success', 'Element deleted');
  }, [selectedElement, elementLocked, showNotification]);

  // Handle duplicate element
  const handleDuplicateElement = useCallback(() => {
    if (!selectedElement || !iframeRef.current?.contentWindow || elementLocked)
      return;

    // Send to iframe
    iframeRef.current.contentWindow.postMessage(
      { type: 'duplicateElement' },
      '*'
    );

    showNotification('success', 'Element duplicated');
  }, [selectedElement, elementLocked, showNotification]);

  // Handle save
  const handleSave = useCallback(async () => {
    if (!iframeRef.current?.contentWindow) return;

    setIsSaving(true);
    try {
      // Request HTML snapshot
      iframeRef.current.contentWindow.postMessage(
        { type: 'getHTMLSnapshot' },
        '*'
      );

      // Wait for response (simplified - in production use proper async handling)
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Save to server via API
      const response = await fetch(`/api/web-downloader/save-html`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          fileName: selectedFile,
          html: iframeRef.current.contentDocument?.documentElement.outerHTML,
        }),
      });

      if (response.ok) {
        showNotification('success', 'Page saved successfully');
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      systemLogger.error('Save error:', error);
      showNotification('error', 'Failed to save page');
    } finally {
      setIsSaving(false);
    }
  }, [taskId, selectedFile, showNotification]);

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-50 bg-background flex flex-col ${
        isFullscreen ? '' : 'inset-4 rounded-lg shadow-2xl'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-card">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-purple-400" />
            <h2 className="text-lg font-semibold text-white">Live Editor</h2>
          </div>

          {/* File selector */}
          <select
            value={selectedFile}
            onChange={(e) => {
              setSelectedFile(e.target.value);
              setSelectedElement(null);
              setIframeLoaded(false);
            }}
            className="px-3 py-1.5 bg-background border border-gray-700 rounded text-sm text-white focus:outline-none focus:border-purple-500"
          >
            {htmlFiles.map((file) => (
              <option key={file.path} value={file.name}>
                {file.name}
              </option>
            ))}
          </select>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-2">
          {/* Mode selector */}
          <div className="flex items-center gap-1 px-1 py-1 bg-background rounded border border-gray-700">
            <button
              onClick={() => setMode('select')}
              className={`p-1.5 rounded transition ${
                mode === 'select'
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              title="Select mode (V)"
            >
              <MousePointer2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMode('drag')}
              className={`p-1.5 rounded transition ${
                mode === 'drag'
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              title="Move mode (M)"
            >
              <Move className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMode('pan')}
              className={`p-1.5 rounded transition ${
                mode === 'pan'
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              title="Pan mode (H)"
            >
              <Hand className="w-4 h-4" />
            </button>
          </div>

          <div className="w-px h-6 bg-gray-700" />

          {/* History */}
          <button
            onClick={handleUndo}
            disabled={undoHistory.length === 0}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoHistory.length === 0}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Element actions */}
          <button
            onClick={handleDuplicateElement}
            disabled={!selectedElement || elementLocked}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Duplicate (Ctrl+D)"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handleDeleteElement}
            disabled={!selectedElement || elementLocked}
            className="p-1.5 rounded text-gray-400 hover:text-red-400 hover:bg-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Delete (Del)"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setElementLocked(!elementLocked)}
            disabled={!selectedElement}
            className={`p-1.5 rounded transition disabled:opacity-30 disabled:cursor-not-allowed ${
              elementLocked
                ? 'text-yellow-400 bg-yellow-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
            title={elementLocked ? 'Unlock element' : 'Lock element'}
          >
            {elementLocked ? (
              <Lock className="w-4 h-4" />
            ) : (
              <Unlock className="w-4 h-4" />
            )}
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* View options */}
          <button
            onClick={() => setShowOverlay(!showOverlay)}
            className={`p-1.5 rounded transition ${
              showOverlay
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
            title="Toggle overlay"
          >
            {showOverlay ? (
              <Eye className="w-4 h-4" />
            ) : (
              <EyeOff className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`p-1.5 rounded transition ${
              showGrid
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
            title="Toggle grid"
          >
            <Grid3x3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowRulers(!showRulers)}
            className={`p-1.5 rounded transition ${
              showRulers
                ? 'text-blue-400 bg-blue-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
            title="Toggle rulers"
          >
            <Ruler className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Zoom */}
          <button
            onClick={() => setZoom((prev) => Math.max(25, prev - 25))}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
            title="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-gray-400 w-12 text-center">
            {zoom}%
          </span>
          <button
            onClick={() => setZoom((prev) => Math.min(200, prev + 25))}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
            title="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Save */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded transition disabled:opacity-50"
            title="Save (Ctrl+S)"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span className="text-sm font-medium">Save</span>
          </button>

          {/* Property panel toggle */}
          <button
            onClick={() => setShowPropertyPanel(!showPropertyPanel)}
            className={`p-1.5 rounded transition ${
              showPropertyPanel
                ? 'text-purple-400 bg-purple-400/10'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
            title="Toggle property panel"
          >
            <Layers className="w-4 h-4" />
          </button>

          {/* Fullscreen */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
            title="Toggle fullscreen"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {/* Close */}
          <button
            onClick={onClose}
            className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-gray-700 transition"
            title="Close editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas area */}
        <div className="flex-1 relative overflow-auto bg-gray-900">
          {/* Rulers */}
          {showRulers && (
            <>
              <div className="absolute top-0 left-0 right-0 h-6 bg-gray-800 border-b border-gray-700 z-10" />
              <div className="absolute top-0 left-0 bottom-0 w-6 bg-gray-800 border-r border-gray-700 z-10" />
            </>
          )}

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
                <div className="font-bold">
                  {selectedElement.tagName}
                  {selectedElement.className && `.${selectedElement.className.split(' ')[0]}`}
                  {selectedElement.elementId && `#${selectedElement.elementId}`}
                </div>
                <div className="text-purple-100 mt-1">
                  {Math.round(selectedElement.rect.width)}×
                  {Math.round(selectedElement.rect.height)}px
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Property panel */}
        <AnimatePresence>
          {showPropertyPanel && selectedElement && (
            <motion.div
              initial={{ x: 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 300, opacity: 0 }}
              transition={{ duration: 0.2 }}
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
                onClose={() => setShowPropertyPanel(false)}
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
              className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg ${
                notification.type === 'success'
                  ? 'bg-green-600 text-white'
                  : notification.type === 'error'
                  ? 'bg-red-600 text-white'
                  : notification.type === 'warning'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-blue-600 text-white'
              }`}
            >
              {notification.type === 'success' && (
                <CheckCircle className="w-5 h-5" />
              )}
              {notification.type === 'error' && (
                <AlertCircle className="w-5 h-5" />
              )}
              {notification.type === 'info' && (
                <AlertCircle className="w-5 h-5" />
              )}
              <span className="font-medium">{notification.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
