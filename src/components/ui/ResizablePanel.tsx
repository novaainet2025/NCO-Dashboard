/**
 * ResizablePanel - Figma-style Resizable Panel System
 *
 * Provides smooth, responsive panel resizing with drag handles.
 * Supports horizontal and vertical resizing with min/max constraints.
 */

import React, { useState, useCallback, useRef, useEffect, memo, createContext, useContext } from 'react';
import { motion } from 'framer-motion';
import { GripVertical, GripHorizontal } from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

export interface PanelSize {
  width?: number;
  height?: number;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
}

export interface ResizeHandle {
  position: 'left' | 'right' | 'top' | 'bottom';
  onResize: (delta: number) => void;
}

interface ResizablePanelContextValue {
  isResizing: boolean;
  setIsResizing: (value: boolean) => void;
}

const ResizablePanelContext = createContext<ResizablePanelContextValue>({
  isResizing: false,
  setIsResizing: () => {},
});

// ============================================================================
// ResizablePanelProvider
// ============================================================================

export function ResizablePanelProvider({ children }: { children: React.ReactNode }) {
  const [isResizing, setIsResizing] = useState(false);

  return (
    <ResizablePanelContext.Provider value={{ isResizing, setIsResizing }}>
      <div className={isResizing ? 'select-none cursor-col-resize' : ''}>
        {children}
      </div>
    </ResizablePanelContext.Provider>
  );
}

// ============================================================================
// ResizeHandle Component
// ============================================================================

interface ResizeHandleProps {
  direction: 'horizontal' | 'vertical';
  position: 'start' | 'end';
  onResize: (delta: number) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
  className?: string;
  showGrip?: boolean;
}

export const ResizeHandle = memo(function ResizeHandle({
  direction,
  position,
  onResize,
  onResizeStart,
  onResizeEnd,
  className = '',
  showGrip = false,
}: ResizeHandleProps) {
  const { setIsResizing } = useContext(ResizablePanelContext);
  const isDraggingRef = useRef(false);
  const startPosRef = useRef(0);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    startPosRef.current = direction === 'horizontal' ? e.clientX : e.clientY;
    setIsResizing(true);
    onResizeStart?.();

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;

      const currentPos = direction === 'horizontal' ? e.clientX : e.clientY;
      let delta = currentPos - startPosRef.current;

      // Invert delta for start position handles
      if (position === 'start') {
        delta = -delta;
      }

      onResize(delta);
      startPosRef.current = currentPos;
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      setIsResizing(false);
      onResizeEnd?.();
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [direction, position, onResize, onResizeStart, onResizeEnd, setIsResizing]);

  const isHorizontal = direction === 'horizontal';
  const cursorClass = isHorizontal ? 'cursor-col-resize' : 'cursor-row-resize';

  return (
    <div
      onMouseDown={handleMouseDown}
      className={`
        ${isHorizontal ? 'w-1 h-full' : 'h-1 w-full'}
        ${cursorClass}
        group
        flex items-center justify-center
        hover:bg-primary/20
        active:bg-primary/40
        transition-colors
        ${className}
      `}
    >
      {showGrip && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
          {isHorizontal ? (
            <GripVertical className="w-3 h-6 text-muted-foreground" />
          ) : (
            <GripHorizontal className="w-6 h-3 text-muted-foreground" />
          )}
        </div>
      )}
    </div>
  );
});

// ============================================================================
// ResizablePanel Component
// ============================================================================

interface ResizablePanelProps {
  children: React.ReactNode;
  defaultWidth?: number;
  defaultHeight?: number;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  resizable?: {
    left?: boolean;
    right?: boolean;
    top?: boolean;
    bottom?: boolean;
  };
  onSizeChange?: (size: { width: number; height: number }) => void;
  className?: string;
  style?: React.CSSProperties;
  showGrips?: boolean;
}

export const ResizablePanel = memo(function ResizablePanel({
  children,
  defaultWidth,
  defaultHeight,
  minWidth = 100,
  maxWidth = 800,
  minHeight = 100,
  maxHeight = 800,
  resizable = {},
  onSizeChange,
  className = '',
  style = {},
  showGrips = false,
}: ResizablePanelProps) {
  const [size, setSize] = useState({
    width: defaultWidth ?? 300,
    height: defaultHeight ?? 300,
  });

  const handleHorizontalResize = useCallback((delta: number, isLeft: boolean) => {
    setSize(prev => {
      const newWidth = Math.max(minWidth, Math.min(maxWidth, prev.width + (isLeft ? -delta : delta)));
      return { ...prev, width: newWidth };
    });
  }, [minWidth, maxWidth]);

  const handleVerticalResize = useCallback((delta: number, isTop: boolean) => {
    setSize(prev => {
      const newHeight = Math.max(minHeight, Math.min(maxHeight, prev.height + (isTop ? -delta : delta)));
      return { ...prev, height: newHeight };
    });
  }, [minHeight, maxHeight]);

  useEffect(() => {
    onSizeChange?.(size);
  }, [size, onSizeChange]);

  return (
    <div
      className={`relative flex ${className}`}
      style={{
        width: defaultWidth !== undefined ? size.width : undefined,
        height: defaultHeight !== undefined ? size.height : undefined,
        ...style,
      }}
    >
      {/* Left resize handle */}
      {resizable.left && (
        <ResizeHandle
          direction="horizontal"
          position="start"
          onResize={(delta) => handleHorizontalResize(delta, true)}
          showGrip={showGrips}
          className="absolute left-0 top-0 z-10"
        />
      )}

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>

      {/* Right resize handle */}
      {resizable.right && (
        <ResizeHandle
          direction="horizontal"
          position="end"
          onResize={(delta) => handleHorizontalResize(delta, false)}
          showGrip={showGrips}
          className="absolute right-0 top-0 z-10"
        />
      )}

      {/* Top resize handle */}
      {resizable.top && (
        <ResizeHandle
          direction="vertical"
          position="start"
          onResize={(delta) => handleVerticalResize(delta, true)}
          showGrip={showGrips}
          className="absolute top-0 left-0 z-10"
        />
      )}

      {/* Bottom resize handle */}
      {resizable.bottom && (
        <ResizeHandle
          direction="vertical"
          position="end"
          onResize={(delta) => handleVerticalResize(delta, false)}
          showGrip={showGrips}
          className="absolute bottom-0 left-0 z-10"
        />
      )}
    </div>
  );
});

// ============================================================================
// SplitPane Component - Two-panel split with draggable divider
// ============================================================================

interface SplitPaneProps {
  children: [React.ReactNode, React.ReactNode];
  direction?: 'horizontal' | 'vertical';
  defaultSplit?: number; // 0-100 percentage
  minSize?: number; // minimum size in pixels for first pane
  maxSize?: number; // maximum size in pixels for first pane
  onSplitChange?: (split: number) => void;
  className?: string;
  dividerClassName?: string;
  showGrip?: boolean;
  collapsible?: 'first' | 'second' | 'both' | 'none';
  collapseThreshold?: number;
}

export const SplitPane = memo(function SplitPane({
  children,
  direction = 'horizontal',
  defaultSplit = 50,
  minSize = 100,
  maxSize,
  onSplitChange,
  className = '',
  dividerClassName = '',
  showGrip = true,
  collapsible = 'none',
  collapseThreshold = 50,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(defaultSplit);
  const [isCollapsed, setIsCollapsed] = useState<'first' | 'second' | null>(null);
  const { setIsResizing } = useContext(ResizablePanelContext);

  const isHorizontal = direction === 'horizontal';

  const handleDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const totalSize = isHorizontal ? rect.width : rect.height;

    const handleMouseMove = (e: MouseEvent) => {
      const pos = isHorizontal ? e.clientX - rect.left : e.clientY - rect.top;
      let newSplit = (pos / totalSize) * 100;

      // Apply constraints
      const minPercent = (minSize / totalSize) * 100;
      const maxPercent = maxSize ? (maxSize / totalSize) * 100 : 100 - minPercent;

      newSplit = Math.max(minPercent, Math.min(maxPercent, newSplit));

      // Handle collapsing
      if (collapsible !== 'none') {
        const collapsePercent = (collapseThreshold / totalSize) * 100;

        if (newSplit < collapsePercent && (collapsible === 'first' || collapsible === 'both')) {
          setIsCollapsed('first');
          newSplit = 0;
        } else if (newSplit > 100 - collapsePercent && (collapsible === 'second' || collapsible === 'both')) {
          setIsCollapsed('second');
          newSplit = 100;
        } else {
          setIsCollapsed(null);
        }
      }

      setSplit(newSplit);
      onSplitChange?.(newSplit);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [isHorizontal, minSize, maxSize, collapsible, collapseThreshold, onSplitChange, setIsResizing]);

  // Double-click to reset
  const handleDoubleClick = useCallback(() => {
    setIsCollapsed(null);
    setSplit(defaultSplit);
    onSplitChange?.(defaultSplit);
  }, [defaultSplit, onSplitChange]);

  const firstStyle: React.CSSProperties = {
    [isHorizontal ? 'width' : 'height']: isCollapsed === 'first' ? 0 : `${split}%`,
    overflow: 'hidden',
    transition: isCollapsed !== null ? 'all 0.2s ease' : undefined,
  };

  const secondStyle: React.CSSProperties = {
    [isHorizontal ? 'width' : 'height']: isCollapsed === 'second' ? 0 : `${100 - split}%`,
    overflow: 'hidden',
    transition: isCollapsed !== null ? 'all 0.2s ease' : undefined,
  };

  return (
    <div
      ref={containerRef}
      className={`flex ${isHorizontal ? 'flex-row' : 'flex-col'} ${className}`}
    >
      {/* First pane */}
      <div style={firstStyle} className="flex-shrink-0">
        {children[0]}
      </div>

      {/* Divider */}
      <div
        onMouseDown={handleDrag}
        onDoubleClick={handleDoubleClick}
        className={`
          ${isHorizontal ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize'}
          flex-shrink-0
          bg-border hover:bg-primary/50
          transition-colors
          flex items-center justify-center
          group
          ${dividerClassName}
        `}
      >
        {showGrip && (
          <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-primary/20 rounded p-0.5">
            {isHorizontal ? (
              <GripVertical className="w-2.5 h-5 text-primary" />
            ) : (
              <GripHorizontal className="w-5 h-2.5 text-primary" />
            )}
          </div>
        )}
      </div>

      {/* Second pane */}
      <div style={secondStyle} className="flex-shrink-0 flex-1">
        {children[1]}
      </div>
    </div>
  );
});

// ============================================================================
// Exports
// ============================================================================

export default {
  ResizablePanel,
  ResizeHandle,
  SplitPane,
  ResizablePanelProvider,
};
