import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';

/**
 * TwoColumnLayout - 2-column resizable layout
 *
 * Features:
 * - Drag-resizable divider between panels
 * - Collapsible left panel
 * - localStorage persistence
 * - Min/max size constraints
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

interface TwoColumnLayoutProps {
  /** Left panel content */
  leftPanel: React.ReactNode;
  /** Left panel header (optional) */
  leftPanelHeader?: React.ReactNode;
  /** Right/main panel content */
  rightPanel: React.ReactNode;
  /** Right panel header (optional) */
  rightPanelHeader?: React.ReactNode;
  /** localStorage key for persistence */
  storageKey?: string;
  /** Default left panel size (percentage, default: 25) */
  defaultLeftSize?: number;
  /** Minimum left panel size (percentage, default: 10) */
  minLeftSize?: number;
  /** Maximum left panel size (percentage, default: 50) */
  maxLeftSize?: number;
  /** Whether left panel is collapsible (default: true) */
  leftCollapsible?: boolean;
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

function ResizeHandle({ isCollapsed, onToggleCollapse }: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <PanelResizeHandle
      className="group relative flex items-center justify-center"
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
            absolute top-1/2 -translate-y-1/2 -right-3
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
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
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
    <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/50">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {children}
      </div>
      {onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="p-1 hover:bg-muted rounded transition-colors"
          title={isCollapsed ? 'Expand' : 'Collapse'}
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </button>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function TwoColumnLayout({
  leftPanel,
  leftPanelHeader,
  rightPanel,
  rightPanelHeader,
  storageKey = 'nco-two-column-layout',
  defaultLeftSize = 25,
  minLeftSize = 10,
  maxLeftSize = 50,
  leftCollapsible = true,
  className = '',
}: TwoColumnLayoutProps) {
  const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
  const leftPanelRef = useRef<ImperativePanelHandle | null>(null);

  // Toggle left panel collapse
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

  // Load collapsed state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-collapsed`);
      if (saved) {
        const { left } = JSON.parse(saved);
        setIsLeftCollapsed(left);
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
        JSON.stringify({ left: isLeftCollapsed })
      );
    } catch {
      // Ignore localStorage errors
    }
  }, [storageKey, isLeftCollapsed]);

  // Handle panel collapse/expand events
  const handleLeftCollapse = useCallback(() => {
    setIsLeftCollapsed(true);
  }, []);

  const handleLeftExpand = useCallback(() => {
    setIsLeftCollapsed(false);
  }, []);

  return (
    <PanelGroup
      direction="horizontal"
      autoSaveId={storageKey}
      className={`h-full ${className}`}
    >
      {/* Left Panel */}
      <Panel
        id="left"
        defaultSize={defaultLeftSize}
        minSize={minLeftSize}
        maxSize={maxLeftSize}
        collapsible={leftCollapsible}
        collapsedSize={0}
        onCollapse={handleLeftCollapse}
        onExpand={handleLeftExpand}
        ref={leftPanelRef}
        className="bg-card/50"
      >
        <div className="h-full flex flex-col overflow-hidden">
          {/* Header */}
          {leftPanelHeader && !isLeftCollapsed && (
            <PanelHeader
              isCollapsed={isLeftCollapsed}
              onToggleCollapse={leftCollapsible ? toggleLeftPanel : undefined}
            >
              {leftPanelHeader}
            </PanelHeader>
          )}
          {/* Content */}
          <div className={`flex-1 overflow-hidden ${isLeftCollapsed ? 'hidden' : ''}`}>
            {leftPanel}
          </div>
          {/* Collapsed State Indicator */}
          {isLeftCollapsed && (
            <div className="h-full flex items-center justify-center">
              <button
                onClick={toggleLeftPanel}
                className="p-2 hover:bg-muted rounded-lg transition-colors"
                title="Expand"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </Panel>

      {/* Resize Handle */}
      <ResizeHandle
        isCollapsed={isLeftCollapsed}
        onToggleCollapse={leftCollapsible ? toggleLeftPanel : undefined}
      />

      {/* Right Panel (Main) */}
      <Panel
        id="right"
        minSize={30}
        className="bg-background"
      >
        <div className="h-full flex flex-col min-w-0">
          {rightPanelHeader && (
            <div className="border-b border-border">
              {rightPanelHeader}
            </div>
          )}
          <div className="flex-1 overflow-auto min-w-0">
            {rightPanel}
          </div>
        </div>
      </Panel>
    </PanelGroup>
  );
}

export default TwoColumnLayout;
