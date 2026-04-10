import { ChevronLeft, ChevronRight, GripVertical, Maximize2, Merge, Minimize2, Save, Workflow } from 'lucide-react';

/**
 * ResizablePanelLayout - 드래그 가능한 반응형 패널 레이아웃
 *
 * Features:
 * - 패널 사이 드래그 가능한 구분선 (Resizer)
 * - 각 패널 접기/펼치기 버튼
 * - localStorage에 크기 저장
 * - 최소/최대 너비 제한
 * - 반응형 모바일 대응
 *
 * @see https://github.com/bvaughn/react-resizable-panels
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Panel,
  PanelGroup,
  PanelResizeHandle,
  type ImperativePanelHandle,
} from 'react-resizable-panels';

// ============================================================================
// Types
// ============================================================================

interface PanelConfig {
  id: string;
  defaultSize: number;
  minSize: number;
  maxSize?: number;
  collapsible?: boolean;
  collapsedSize?: number;
}

interface ResizablePanelLayoutProps {
  /** 왼쪽 패널 (Workflow Pipeline) */
  leftPanel: React.ReactNode;
  leftPanelHeader?: React.ReactNode;
  leftPanelConfig?: Partial<PanelConfig>;

  /** 중앙 패널 (Conversation Viewer) */
  centerPanel: React.ReactNode;
  centerPanelHeader?: React.ReactNode;

  /** 오른쪽 패널 (AI Stats) */
  rightPanel: React.ReactNode;
  rightPanelHeader?: React.ReactNode;
  rightPanelConfig?: Partial<PanelConfig>;

  /** localStorage 키 (레이아웃 저장용) */
  storageKey?: string;

  /** 전체 컨테이너 className */
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_LEFT_CONFIG: PanelConfig = {
  id: 'left',
  defaultSize: 20,
  minSize: 10,
  maxSize: 40,
  collapsible: true,
  collapsedSize: 0,
};

const DEFAULT_RIGHT_CONFIG: PanelConfig = {
  id: 'right',
  defaultSize: 20,
  minSize: 10,
  maxSize: 40,
  collapsible: true,
  collapsedSize: 0,
};

// ============================================================================
// Custom Resize Handle Component
// ============================================================================

interface ResizeHandleProps {
  direction: 'left' | 'right';
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

function ResizeHandle({
  direction,
  isCollapsed,
  onToggleCollapse,
  className = '',
}: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <PanelResizeHandle
      className={`group relative flex items-center justify-center ${className}`}
      onDragging={setIsDragging}
    >
      {/* Resize Handle Bar */}
      <div
        className={`
          w-1.5 h-full transition-all duration-200
          ${isDragging
            ? 'bg-primary'
            : 'bg-border hover:bg-primary/50'
          }
        `}
      />

      {/* Drag Indicator */}
      <div
        className={`
          absolute inset-y-0 flex items-center justify-center
          pointer-events-none
          ${isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}
          transition-opacity duration-200
        `}
      >
        <div className="bg-card border border-border rounded-md p-0.5 shadow-lg">
          <GripVertical className="w-3 h-3 text-muted-foreground" />
        </div>
      </div>

      {/* Collapse Toggle Button */}
      {onToggleCollapse && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse();
          }}
          className={`
            absolute top-1/2 -translate-y-1/2
            ${direction === 'left' ? '-right-3' : '-left-3'}
            w-6 h-6 rounded-full
            bg-card border border-border shadow-md
            flex items-center justify-center
            hover:bg-muted hover:border-primary/50
            transition-all duration-200
            opacity-0 group-hover:opacity-100
            z-10
          `}
          title={isCollapsed ? '펼치기' : '접기'}
        >
          {direction === 'left' ? (
            isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )
          ) : isCollapsed ? (
            <ChevronLeft className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </PanelResizeHandle>
  );
}

// ============================================================================
// Panel Header with Collapse Button
// ============================================================================

interface PanelHeaderProps {
  title?: React.ReactNode;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
  children?: React.ReactNode;
}

export function PanelHeader({
  title,
  isCollapsed,
  onToggleCollapse,
  onMaximize,
  isMaximized,
  children,
}: PanelHeaderProps) {
  return (
    <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/50">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {title}
      </div>
      <div className="flex items-center gap-1">
        {children}
        {onMaximize && (
          <button
            onClick={onMaximize}
            className="p-1 hover:bg-muted rounded transition-colors"
            title={isMaximized ? '원래 크기' : '최대화'}
          >
            {isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
        )}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className="p-1 hover:bg-muted rounded transition-colors"
            title={isCollapsed ? '펼치기' : '접기'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function ResizablePanelLayout({
  leftPanel,
  leftPanelHeader,
  leftPanelConfig,
  centerPanel,
  centerPanelHeader,
  rightPanel,
  rightPanelHeader,
  rightPanelConfig,
  storageKey = 'nco-dashboard-layout',
  className = '',
}: ResizablePanelLayoutProps) {
  // Merge configs with defaults
  const leftConfig = { ...DEFAULT_LEFT_CONFIG, ...leftPanelConfig };
  const rightConfig = { ...DEFAULT_RIGHT_CONFIG, ...rightPanelConfig };

  // Collapse states
  const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
  const [isRightCollapsed, setIsRightCollapsed] = useState(false);

  // Panel refs for programmatic control (using useRef to avoid re-render loops)
  const leftPanelRef = useRef<ImperativePanelHandle | null>(null);
  const rightPanelRef = useRef<ImperativePanelHandle | null>(null);

  // Toggle handlers
  const toggleLeftPanel = useCallback(() => {
    const panel = leftPanelRef.current;
    if (panel) {
      if (panel.isCollapsed()) {
        panel.expand();
        setIsLeftCollapsed(false);
      } else {
        panel.collapse();
        setIsLeftCollapsed(true);
      }
    }
  }, []);

  const toggleRightPanel = useCallback(() => {
    const panel = rightPanelRef.current;
    if (panel) {
      if (panel.isCollapsed()) {
        panel.expand();
        setIsRightCollapsed(false);
      } else {
        panel.collapse();
        setIsRightCollapsed(true);
      }
    }
  }, []);

  // Load collapsed state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-collapsed`);
      if (saved) {
        const { left, right } = JSON.parse(saved);
        setIsLeftCollapsed(left);
        setIsRightCollapsed(right);
      }
    } catch (e) {
      // Ignore localStorage errors
    }
  }, [storageKey]);

  // Save collapsed state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        `${storageKey}-collapsed`,
        JSON.stringify({ left: isLeftCollapsed, right: isRightCollapsed })
      );
    } catch (e) {
      // Ignore localStorage errors
    }
  }, [storageKey, isLeftCollapsed, isRightCollapsed]);

  // Handle panel collapse/expand events
  const handleLeftCollapse = useCallback(() => {
    setIsLeftCollapsed(true);
  }, []);

  const handleLeftExpand = useCallback(() => {
    setIsLeftCollapsed(false);
  }, []);

  const handleRightCollapse = useCallback(() => {
    setIsRightCollapsed(true);
  }, []);

  const handleRightExpand = useCallback(() => {
    setIsRightCollapsed(false);
  }, []);

  return (
    <PanelGroup
      direction="horizontal"
      autoSaveId={storageKey}
      className={`h-full ${className}`}
    >
      {/* Left Panel - Workflow Pipeline */}
      <Panel
        id={leftConfig.id}
        defaultSize={leftConfig.defaultSize}
        minSize={leftConfig.minSize}
        maxSize={leftConfig.maxSize}
        collapsible={leftConfig.collapsible}
        collapsedSize={leftConfig.collapsedSize}
        onCollapse={handleLeftCollapse}
        onExpand={handleLeftExpand}
        ref={leftPanelRef}
        className="bg-card/50"
      >
        <div className="h-full flex flex-col overflow-hidden">
          {/* Custom Header with Collapse Button */}
          {leftPanelHeader && !isLeftCollapsed && (
            <PanelHeader
              title={leftPanelHeader}
              isCollapsed={isLeftCollapsed}
              onToggleCollapse={toggleLeftPanel}
            />
          )}
          {/* Panel Content */}
          <div className={`flex-1 overflow-hidden ${isLeftCollapsed ? 'hidden' : ''}`}>
            {leftPanel}
          </div>
          {/* Collapsed State Indicator */}
          {isLeftCollapsed && (
            <div className="h-full flex items-center justify-center">
              <button
                onClick={toggleLeftPanel}
                className="p-2 hover:bg-muted rounded-lg transition-colors"
                title="펼치기"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </Panel>

      {/* Left Resize Handle */}
      <ResizeHandle
        direction="left"
        isCollapsed={isLeftCollapsed}
        onToggleCollapse={toggleLeftPanel}
      />

      {/* Center Panel - Conversation Viewer */}
      <Panel
        id="center"
        minSize={30}
        className="bg-background"
      >
        <div className="h-full flex flex-col overflow-hidden">
          {centerPanelHeader && (
            <div className="border-b border-border">
              {centerPanelHeader}
            </div>
          )}
          <div className="flex-1 overflow-hidden">
            {centerPanel}
          </div>
        </div>
      </Panel>

      {/* Right Resize Handle */}
      <ResizeHandle
        direction="right"
        isCollapsed={isRightCollapsed}
        onToggleCollapse={toggleRightPanel}
      />

      {/* Right Panel - AI Stats */}
      <Panel
        id={rightConfig.id}
        defaultSize={rightConfig.defaultSize}
        minSize={rightConfig.minSize}
        maxSize={rightConfig.maxSize}
        collapsible={rightConfig.collapsible}
        collapsedSize={rightConfig.collapsedSize}
        onCollapse={handleRightCollapse}
        onExpand={handleRightExpand}
        ref={rightPanelRef}
        className="bg-card/50"
      >
        <div className="h-full flex flex-col overflow-hidden">
          {/* Custom Header with Collapse Button */}
          {rightPanelHeader && !isRightCollapsed && (
            <PanelHeader
              title={rightPanelHeader}
              isCollapsed={isRightCollapsed}
              onToggleCollapse={toggleRightPanel}
            />
          )}
          {/* Panel Content */}
          <div className={`flex-1 overflow-hidden ${isRightCollapsed ? 'hidden' : ''}`}>
            {rightPanel}
          </div>
          {/* Collapsed State Indicator */}
          {isRightCollapsed && (
            <div className="h-full flex items-center justify-center">
              <button
                onClick={toggleRightPanel}
                className="p-2 hover:bg-muted rounded-lg transition-colors"
                title="펼치기"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </Panel>
    </PanelGroup>
  );
}

export default ResizablePanelLayout;
