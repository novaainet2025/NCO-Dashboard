import { ChevronDown, ChevronUp, GripHorizontal } from 'lucide-react';

/**
 * VerticalSplitLayout - Vertical resizable layout
 *
 * Features:
 * - Drag-resizable divider between top and bottom panels
 * - Collapsible bottom panel
 * - localStorage persistence
 * - Min/max size constraints
 *
 * Use case: Main content with terminal/console at bottom
 *
 * @see https://github.com/bvaughn/react-resizable-panels
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Panel,
  PanelGroup,
  PanelResizeHandle,
  type ImperativePanelHandle,
} from 'react-resizable-panels';

// ============================================================================
// Types
// ============================================================================

interface VerticalSplitLayoutProps {
  /** Top/main panel content */
  topPanel: React.ReactNode;
  /** Bottom panel content (e.g., terminal) */
  bottomPanel: React.ReactNode;
  /** Bottom panel header (optional) */
  bottomPanelHeader?: React.ReactNode;
  /** localStorage key for persistence */
  storageKey?: string;
  /** Default bottom panel size (percentage, default: 30) */
  defaultBottomSize?: number;
  /** Minimum bottom panel size (percentage, default: 10) */
  minBottomSize?: number;
  /** Maximum bottom panel size (percentage, default: 70) */
  maxBottomSize?: number;
  /** Whether bottom panel is collapsible (default: true) */
  bottomCollapsible?: boolean;
  /** Whether bottom panel is initially visible (default: true) */
  showBottom?: boolean;
  /** Callback when bottom panel visibility changes */
  onBottomVisibilityChange?: (visible: boolean) => void;
  /** Container className */
  className?: string;
}

// ============================================================================
// Resize Handle Component
// ============================================================================

interface ResizeHandleProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

function VerticalResizeHandle({ isCollapsed, onToggleCollapse }: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <PanelResizeHandle
      className="group relative flex items-center justify-center"
      onDragging={setIsDragging}
    >
      {/* Resize Handle Bar */}
      <div
        className={`
          w-full h-1.5 transition-all duration-200
          ${isDragging
            ? 'bg-primary'
            : 'bg-border hover:bg-primary/50'
          }
        `}
      />

      {/* Drag Indicator */}
      <div
        className={`
          absolute inset-x-0 flex items-center justify-center
          pointer-events-none
          ${isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}
          transition-opacity duration-200
        `}
      >
        <div className="bg-card border border-border rounded-md px-2 py-0.5 shadow-lg">
          <GripHorizontal className="w-4 h-3 text-muted-foreground" />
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
            absolute left-1/2 -translate-x-1/2 -bottom-3
            w-6 h-6 rounded-full
            bg-card border border-border shadow-md
            flex items-center justify-center
            hover:bg-muted hover:border-primary/50
            transition-all duration-200
            opacity-0 group-hover:opacity-100
            z-10
          `}
          title={isCollapsed ? 'Expand' : 'Collapse'}
        >
          {isCollapsed ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </PanelResizeHandle>
  );
}

// ============================================================================
// Panel Header Component
// ============================================================================

interface PanelHeaderProps {
  children?: React.ReactNode;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

function PanelHeader({ children, isCollapsed, onToggleCollapse }: PanelHeaderProps) {
  return (
    <div className="flex items-center justify-between px-3 py-1.5 border-b border-border bg-card/50">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {children}
      </div>
      {onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="p-0.5 hover:bg-muted rounded transition-colors"
          title={isCollapsed ? 'Expand' : 'Collapse'}
        >
          {isCollapsed ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </button>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function VerticalSplitLayout({
  topPanel,
  bottomPanel,
  bottomPanelHeader,
  storageKey = 'nco-vertical-split-layout',
  defaultBottomSize = 30,
  minBottomSize = 10,
  maxBottomSize = 70,
  bottomCollapsible = true,
  showBottom = true,
  onBottomVisibilityChange,
  className = '',
}: VerticalSplitLayoutProps) {
  const [isBottomCollapsed, setIsBottomCollapsed] = useState(!showBottom);
  const bottomPanelRef = useRef<ImperativePanelHandle | null>(null);

  // Sync with external showBottom prop
  useEffect(() => {
    if (showBottom && isBottomCollapsed) {
      bottomPanelRef.current?.expand();
      setIsBottomCollapsed(false);
    } else if (!showBottom && !isBottomCollapsed) {
      bottomPanelRef.current?.collapse();
      setIsBottomCollapsed(true);
    }
  }, [showBottom, isBottomCollapsed]);

  // Toggle bottom panel collapse
  const toggleBottomPanel = useCallback(() => {
    const panel = bottomPanelRef.current;
    if (panel) {
      if (panel.isCollapsed()) {
        panel.expand();
        setIsBottomCollapsed(false);
        onBottomVisibilityChange?.(true);
      } else {
        panel.collapse();
        setIsBottomCollapsed(true);
        onBottomVisibilityChange?.(false);
      }
    }
  }, [onBottomVisibilityChange]);

  // Load collapsed state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-collapsed`);
      if (saved) {
        const { bottom } = JSON.parse(saved);
        setIsBottomCollapsed(bottom);
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [storageKey]);

  // Save collapsed state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        `${storageKey}-collapsed`,
        JSON.stringify({ bottom: isBottomCollapsed })
      );
    } catch {
      // Ignore localStorage errors
    }
  }, [storageKey, isBottomCollapsed]);

  // Handle panel collapse/expand events
  const handleBottomCollapse = useCallback(() => {
    setIsBottomCollapsed(true);
    onBottomVisibilityChange?.(false);
  }, [onBottomVisibilityChange]);

  const handleBottomExpand = useCallback(() => {
    setIsBottomCollapsed(false);
    onBottomVisibilityChange?.(true);
  }, [onBottomVisibilityChange]);

  return (
    <PanelGroup
      direction="vertical"
      autoSaveId={storageKey}
      className={`h-full ${className}`}
    >
      {/* Top Panel (Main) */}
      <Panel
        id="top"
        minSize={20}
        className="bg-background"
      >
        <div className="h-full overflow-hidden">
          {topPanel}
        </div>
      </Panel>

      {/* Resize Handle */}
      <VerticalResizeHandle
        isCollapsed={isBottomCollapsed}
        onToggleCollapse={bottomCollapsible ? toggleBottomPanel : undefined}
      />

      {/* Bottom Panel */}
      <Panel
        id="bottom"
        defaultSize={defaultBottomSize}
        minSize={minBottomSize}
        maxSize={maxBottomSize}
        collapsible={bottomCollapsible}
        collapsedSize={0}
        onCollapse={handleBottomCollapse}
        onExpand={handleBottomExpand}
        ref={bottomPanelRef}
        className="bg-card/50"
      >
        <div className="h-full flex flex-col overflow-hidden">
          {/* Header */}
          {bottomPanelHeader && !isBottomCollapsed && (
            <PanelHeader
              isCollapsed={isBottomCollapsed}
              onToggleCollapse={bottomCollapsible ? toggleBottomPanel : undefined}
            >
              {bottomPanelHeader}
            </PanelHeader>
          )}
          {/* Content */}
          <div className={`flex-1 overflow-hidden ${isBottomCollapsed ? 'hidden' : ''}`}>
            {bottomPanel}
          </div>
          {/* Collapsed State Indicator */}
          {isBottomCollapsed && (
            <div className="w-full flex items-center justify-center py-1">
              <button
                onClick={toggleBottomPanel}
                className="px-4 py-1 hover:bg-muted rounded-lg transition-colors flex items-center gap-2 text-xs text-muted-foreground"
                title="Expand"
              >
                <ChevronUp className="w-3 h-3" />
                <span>Show Panel</span>
              </button>
            </div>
          )}
        </div>
      </Panel>
    </PanelGroup>
  );
}

export default VerticalSplitLayout;
