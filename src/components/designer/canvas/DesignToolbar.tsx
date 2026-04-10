/**
 * Design Toolbar
 *
 * Tool selection bar for the NCO Designer canvas
 */

import React from 'react';
import {
  MousePointer2,
  Square,
  Circle,
  Type,
  Minus,
  Frame,
  Hand,
  PenTool,
  Image,
  Grid3X3,
  Ruler,
  Magnet,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Trash2,
  Copy,
  Clipboard,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
} from 'lucide-react';
import { useDesignerStore, selectCanUndo, selectCanRedo } from '@/stores/designer-store';
import type { DesignToolType } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface DesignToolbarProps {
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}

interface ToolButtonProps {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  isActive?: boolean;
  isDisabled?: boolean;
  onClick: () => void;
}

// ============================================================================
// Tool Button Component
// ============================================================================

function ToolButton({
  icon,
  label,
  shortcut,
  isActive = false,
  isDisabled = false,
  onClick,
}: ToolButtonProps) {
  return (
    <button
      className={`
        relative p-2 rounded-lg transition-all duration-150
        ${isActive
          ? 'bg-blue-500/20 text-blue-400'
          : 'text-zinc-400 hover:bg-zinc-700/50 hover:text-zinc-200'
        }
        ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        group
      `}
      onClick={onClick}
      disabled={isDisabled}
      title={shortcut ? `${label} (${shortcut})` : label}
    >
      {icon}

      {/* Tooltip */}
      <div className="absolute left-full ml-2 px-2 py-1 bg-zinc-800 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
        {label}
        {shortcut && <span className="ml-2 text-zinc-500">{shortcut}</span>}
      </div>
    </button>
  );
}

// ============================================================================
// Divider Component
// ============================================================================

function ToolDivider({ orientation = 'vertical' }: { orientation?: 'horizontal' | 'vertical' }) {
  return orientation === 'vertical' ? (
    <div className="w-px h-6 bg-zinc-700 mx-1" />
  ) : (
    <div className="h-px w-6 bg-zinc-700 my-1" />
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function DesignToolbar({
  className = '',
  orientation = 'vertical',
}: DesignToolbarProps) {
  const {
    activeTool,
    showGrid,
    showRulers,
    snapToGrid,
    snapToElements,
    selection,
    elements,
    setActiveTool,
    toggleGrid,
    toggleRulers,
    toggleSnapToGrid,
    toggleSnapToElements,
    undo,
    redo,
    zoomIn,
    zoomOut,
    zoomToFit,
    deleteElements,
    copy,
    paste,
    alignElements,
  } = useDesignerStore();

  const canUndo = useDesignerStore(selectCanUndo);
  const canRedo = useDesignerStore(selectCanRedo);
  const hasSelection = selection.selectedIds.length > 0;
  const hasMultipleSelection = selection.selectedIds.length > 1;

  // Drawing tools
  const tools: { type: DesignToolType; icon: React.ReactNode; label: string; shortcut: string }[] = [
    { type: 'select', icon: <MousePointer2 size={18} />, label: 'Select', shortcut: 'V' },
    { type: 'frame', icon: <Frame size={18} />, label: 'Frame', shortcut: 'F' },
    { type: 'rectangle', icon: <Square size={18} />, label: 'Rectangle', shortcut: 'R' },
    { type: 'ellipse', icon: <Circle size={18} />, label: 'Ellipse', shortcut: 'O' },
    { type: 'line', icon: <Minus size={18} />, label: 'Line', shortcut: 'L' },
    { type: 'text', icon: <Type size={18} />, label: 'Text', shortcut: 'T' },
    { type: 'pen', icon: <PenTool size={18} />, label: 'Pen', shortcut: 'P' },
    { type: 'image', icon: <Image size={18} />, label: 'Image', shortcut: 'I' },
    { type: 'hand', icon: <Hand size={18} />, label: 'Hand', shortcut: 'H' },
  ];

  const isVertical = orientation === 'vertical';
  const containerClass = isVertical
    ? 'flex flex-col items-center py-2 px-1 gap-1'
    : 'flex items-center px-2 py-1 gap-1';

  return (
    <div
      className={`
        bg-zinc-800/95 backdrop-blur-sm border-zinc-700
        ${isVertical ? 'border-r rounded-r-xl' : 'border-b rounded-b-xl'}
        ${className}
      `}
    >
      <div className={containerClass}>
        {/* Drawing Tools */}
        {tools.map((tool) => (
          <ToolButton
            key={tool.type}
            icon={tool.icon}
            label={tool.label}
            shortcut={tool.shortcut}
            isActive={activeTool === tool.type}
            onClick={() => setActiveTool(tool.type)}
          />
        ))}

        <ToolDivider orientation={orientation} />

        {/* Canvas Options */}
        <ToolButton
          icon={<Grid3X3 size={18} />}
          label="Toggle Grid"
          isActive={showGrid}
          onClick={toggleGrid}
        />
        <ToolButton
          icon={<Ruler size={18} />}
          label="Toggle Rulers"
          isActive={showRulers}
          onClick={toggleRulers}
        />
        <ToolButton
          icon={<Magnet size={18} />}
          label="Snap to Grid"
          isActive={snapToGrid}
          onClick={toggleSnapToGrid}
        />

        <ToolDivider orientation={orientation} />

        {/* Zoom */}
        <ToolButton
          icon={<ZoomIn size={18} />}
          label="Zoom In"
          shortcut="Ctrl++"
          onClick={zoomIn}
        />
        <ToolButton
          icon={<ZoomOut size={18} />}
          label="Zoom Out"
          shortcut="Ctrl+-"
          onClick={zoomOut}
        />
        <ToolButton
          icon={<Maximize2 size={18} />}
          label="Zoom to Fit"
          shortcut="Ctrl+0"
          onClick={zoomToFit}
        />

        <ToolDivider orientation={orientation} />

        {/* History */}
        <ToolButton
          icon={<Undo2 size={18} />}
          label="Undo"
          shortcut="Ctrl+Z"
          isDisabled={!canUndo}
          onClick={undo}
        />
        <ToolButton
          icon={<Redo2 size={18} />}
          label="Redo"
          shortcut="Ctrl+Shift+Z"
          isDisabled={!canRedo}
          onClick={redo}
        />

        <ToolDivider orientation={orientation} />

        {/* Clipboard */}
        <ToolButton
          icon={<Copy size={18} />}
          label="Copy"
          shortcut="Ctrl+C"
          isDisabled={!hasSelection}
          onClick={copy}
        />
        <ToolButton
          icon={<Clipboard size={18} />}
          label="Paste"
          shortcut="Ctrl+V"
          onClick={paste}
        />
        <ToolButton
          icon={<Trash2 size={18} />}
          label="Delete"
          shortcut="Delete"
          isDisabled={!hasSelection}
          onClick={() => deleteElements(selection.selectedIds)}
        />

        <ToolDivider orientation={orientation} />

        {/* Alignment (only show when multiple elements selected) */}
        {hasMultipleSelection && (
          <>
            <ToolButton
              icon={<AlignLeft size={18} />}
              label="Align Left"
              onClick={() => alignElements(selection.selectedIds, 'left')}
            />
            <ToolButton
              icon={<AlignCenterHorizontal size={18} />}
              label="Align Center Horizontal"
              onClick={() => alignElements(selection.selectedIds, 'center')}
            />
            <ToolButton
              icon={<AlignRight size={18} />}
              label="Align Right"
              onClick={() => alignElements(selection.selectedIds, 'right')}
            />
            <ToolButton
              icon={<AlignStartVertical size={18} />}
              label="Align Top"
              onClick={() => alignElements(selection.selectedIds, 'top')}
            />
            <ToolButton
              icon={<AlignCenterVertical size={18} />}
              label="Align Center Vertical"
              onClick={() => alignElements(selection.selectedIds, 'middle')}
            />
            <ToolButton
              icon={<AlignEndVertical size={18} />}
              label="Align Bottom"
              onClick={() => alignElements(selection.selectedIds, 'bottom')}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default DesignToolbar;
