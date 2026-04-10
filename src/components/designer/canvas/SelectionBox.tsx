/**
 * Selection Box
 *
 * Renders selection outline and resize/rotate handles for selected elements
 */

import React, { useState, useCallback, useRef } from 'react';
import type { DesignElement, Position } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface SelectionBoxProps {
  elements: DesignElement[];
  zoom: number;
  onResize: (width: number, height: number, anchor: string) => void;
  onRotate: (angle: number) => void;
}

type ResizeHandle =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'right'
  | 'bottom-right'
  | 'bottom'
  | 'bottom-left'
  | 'left';

interface DragState {
  isDragging: boolean;
  handle: ResizeHandle | 'rotate' | null;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  startRotation: number;
}

// ============================================================================
// Constants
// ============================================================================

const HANDLE_SIZE = 8;
const ROTATION_HANDLE_DISTANCE = 20;

// ============================================================================
// Component
// ============================================================================

export function SelectionBox({
  elements,
  zoom,
  onResize,
  onRotate,
}: SelectionBoxProps) {
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    handle: null,
    startX: 0,
    startY: 0,
    startWidth: 0,
    startHeight: 0,
    startRotation: 0,
  });

  const svgRef = useRef<SVGGElement>(null);

  // Calculate bounding box
  const bounds = React.useMemo(() => {
    if (elements.length === 0) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    elements.forEach((el) => {
      // For rotated elements, we'd need to calculate rotated corners
      // For simplicity, using axis-aligned bounds
      minX = Math.min(minX, el.position.x);
      minY = Math.min(minY, el.position.y);
      maxX = Math.max(maxX, el.position.x + el.size.width);
      maxY = Math.max(maxY, el.position.y + el.size.height);
    });

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
    };
  }, [elements]);

  // Handle size adjusted for zoom
  const handleSize = HANDLE_SIZE / zoom;
  const halfHandle = handleSize / 2;
  const rotationDistance = ROTATION_HANDLE_DISTANCE / zoom;
  const strokeWidth = 1 / zoom;

  // Mouse handlers - must be defined before early return
  const handleMouseDown = useCallback(
    (e: React.MouseEvent, handle: ResizeHandle | 'rotate') => {
      // Guard against null bounds (shouldn't happen at runtime due to early return)
      if (!bounds) return;

      e.stopPropagation();
      e.preventDefault();

      setDragState({
        isDragging: true,
        handle,
        startX: e.clientX,
        startY: e.clientY,
        startWidth: bounds.width,
        startHeight: bounds.height,
        startRotation: elements[0]?.rotation || 0,
      });

      // Capture bounds values for closure
      const currentBounds = bounds;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = (moveEvent.clientX - e.clientX) / zoom;
        const deltaY = (moveEvent.clientY - e.clientY) / zoom;

        if (handle === 'rotate') {
          // Calculate rotation angle
          const centerX = currentBounds.x + currentBounds.width / 2;
          const centerY = currentBounds.y + currentBounds.height / 2;

          // Get mouse position in canvas coordinates (simplified)
          const mouseCanvasX = currentBounds.centerX + deltaX;
          const mouseCanvasY = currentBounds.centerY - rotationDistance + deltaY;

          const angle = Math.atan2(
            mouseCanvasY - centerY,
            mouseCanvasX - centerX
          ) * (180 / Math.PI) + 90;

          onRotate(angle - (elements[0]?.rotation || 0));
        } else {
          // Calculate new dimensions based on handle
          let newWidth = currentBounds.width;
          let newHeight = currentBounds.height;

          switch (handle) {
            case 'top-left':
              newWidth = currentBounds.width - deltaX;
              newHeight = currentBounds.height - deltaY;
              break;
            case 'top':
              newHeight = currentBounds.height - deltaY;
              break;
            case 'top-right':
              newWidth = currentBounds.width + deltaX;
              newHeight = currentBounds.height - deltaY;
              break;
            case 'right':
              newWidth = currentBounds.width + deltaX;
              break;
            case 'bottom-right':
              newWidth = currentBounds.width + deltaX;
              newHeight = currentBounds.height + deltaY;
              break;
            case 'bottom':
              newHeight = currentBounds.height + deltaY;
              break;
            case 'bottom-left':
              newWidth = currentBounds.width - deltaX;
              newHeight = currentBounds.height + deltaY;
              break;
            case 'left':
              newWidth = currentBounds.width - deltaX;
              break;
          }

          // Maintain aspect ratio with Shift key
          if (moveEvent.shiftKey) {
            const aspectRatio = currentBounds.width / currentBounds.height;
            if (Math.abs(deltaX) > Math.abs(deltaY)) {
              newHeight = newWidth / aspectRatio;
            } else {
              newWidth = newHeight * aspectRatio;
            }
          }

          // Minimum size
          newWidth = Math.max(10, newWidth);
          newHeight = Math.max(10, newHeight);

          onResize(newWidth, newHeight, handle);
        }
      };

      const handleMouseUp = () => {
        setDragState({
          isDragging: false,
          handle: null,
          startX: 0,
          startY: 0,
          startWidth: 0,
          startHeight: 0,
          startRotation: 0,
        });
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [bounds, zoom, elements, onResize, onRotate, rotationDistance]
  );

  // Calculate handle positions (must be after useCallback, before early return)
  const handles = React.useMemo(() => {
    if (!bounds) return [];
    return [
      { id: 'top-left' as ResizeHandle, x: bounds.x, y: bounds.y, cursor: 'nwse-resize' },
      { id: 'top' as ResizeHandle, x: bounds.centerX, y: bounds.y, cursor: 'ns-resize' },
      { id: 'top-right' as ResizeHandle, x: bounds.x + bounds.width, y: bounds.y, cursor: 'nesw-resize' },
      { id: 'right' as ResizeHandle, x: bounds.x + bounds.width, y: bounds.centerY, cursor: 'ew-resize' },
      { id: 'bottom-right' as ResizeHandle, x: bounds.x + bounds.width, y: bounds.y + bounds.height, cursor: 'nwse-resize' },
      { id: 'bottom' as ResizeHandle, x: bounds.centerX, y: bounds.y + bounds.height, cursor: 'ns-resize' },
      { id: 'bottom-left' as ResizeHandle, x: bounds.x, y: bounds.y + bounds.height, cursor: 'nesw-resize' },
      { id: 'left' as ResizeHandle, x: bounds.x, y: bounds.centerY, cursor: 'ew-resize' },
    ];
  }, [bounds]);

  // Early return after all hooks are defined
  if (!bounds) return null;

  return (
    <g ref={svgRef} className="selection-box">
      {/* Selection outline */}
      <rect
        x={bounds.x}
        y={bounds.y}
        width={bounds.width}
        height={bounds.height}
        fill="none"
        stroke="#3B82F6"
        strokeWidth={strokeWidth}
        pointerEvents="none"
      />

      {/* Resize handles */}
      {handles.map((handle) => (
        <rect
          key={handle.id}
          x={handle.x - halfHandle}
          y={handle.y - halfHandle}
          width={handleSize}
          height={handleSize}
          fill="white"
          stroke="#3B82F6"
          strokeWidth={strokeWidth}
          style={{ cursor: handle.cursor }}
          onMouseDown={(e) => handleMouseDown(e, handle.id)}
        />
      ))}

      {/* Rotation handle (only for single element selection) */}
      {elements.length === 1 && (
        <>
          {/* Line from top center to rotation handle */}
          <line
            x1={bounds.centerX}
            y1={bounds.y}
            x2={bounds.centerX}
            y2={bounds.y - rotationDistance}
            stroke="#3B82F6"
            strokeWidth={strokeWidth}
            pointerEvents="none"
          />
          {/* Rotation handle circle */}
          <circle
            cx={bounds.centerX}
            cy={bounds.y - rotationDistance}
            r={halfHandle}
            fill="white"
            stroke="#3B82F6"
            strokeWidth={strokeWidth}
            style={{ cursor: 'grab' }}
            onMouseDown={(e) => handleMouseDown(e, 'rotate')}
          />
        </>
      )}

      {/* Size label */}
      <g
        transform={`translate(${bounds.x + bounds.width / 2}, ${bounds.y + bounds.height + 20 / zoom})`}
      >
        <rect
          x={-30 / zoom}
          y={-8 / zoom}
          width={60 / zoom}
          height={16 / zoom}
          rx={4 / zoom}
          fill="rgba(0, 0, 0, 0.75)"
        />
        <text
          x={0}
          y={4 / zoom}
          fontSize={10 / zoom}
          fill="white"
          textAnchor="middle"
        >
          {Math.round(bounds.width)} × {Math.round(bounds.height)}
        </text>
      </g>
    </g>
  );
}

export default SelectionBox;
