/**
 * NCO Design Canvas
 *
 * Main canvas component for the NCO Designer
 * SVG-based rendering with zoom, pan, and element manipulation
 */

import React, { useRef, useCallback, useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDesignerStore } from '@/stores/designer-store';
import { ElementRenderer } from './ElementRenderer';
import { SelectionBox } from './SelectionBox';
import { SmartGuides } from './SmartGuides';
import type {
  DesignElement,
  DesignToolType,
  Position,
  SmartGuide,
} from '@/types/designer';
import { createDefaultElement } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface NCODesignCanvasProps {
  className?: string;
  onElementSelect?: (element: DesignElement | null) => void;
  onElementsChange?: (elements: DesignElement[]) => void;
}

interface DragState {
  isDragging: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  elementStartPositions: Map<string, Position>;
}

interface DrawState {
  isDrawing: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

// ============================================================================
// Constants
// ============================================================================

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 10;
const ZOOM_STEP = 0.1;
const SNAP_THRESHOLD = 5;

// ============================================================================
// Helper Functions
// ============================================================================

function screenToCanvas(
  screenX: number,
  screenY: number,
  viewport: { panX: number; panY: number; zoom: number },
  canvasRect: DOMRect
): Position {
  const x = (screenX - canvasRect.left - viewport.panX) / viewport.zoom;
  const y = (screenY - canvasRect.top - viewport.panY) / viewport.zoom;
  return { x, y };
}

function calculateSmartGuides(
  movingElements: DesignElement[],
  allElements: DesignElement[],
  threshold: number = SNAP_THRESHOLD
): SmartGuide[] {
  const guides: SmartGuide[] = [];
  const otherElements = allElements.filter(
    (el) => !movingElements.find((m) => m.id === el.id)
  );

  if (movingElements.length === 0 || otherElements.length === 0) {
    return guides;
  }

  // Get bounding box of moving elements
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  movingElements.forEach((el) => {
    minX = Math.min(minX, el.position.x);
    minY = Math.min(minY, el.position.y);
    maxX = Math.max(maxX, el.position.x + el.size.width);
    maxY = Math.max(maxY, el.position.y + el.size.height);
  });

  const movingCenterX = (minX + maxX) / 2;
  const movingCenterY = (minY + maxY) / 2;

  // Check against other elements
  otherElements.forEach((other) => {
    const otherMinX = other.position.x;
    const otherMaxX = other.position.x + other.size.width;
    const otherCenterX = (otherMinX + otherMaxX) / 2;
    const otherMinY = other.position.y;
    const otherMaxY = other.position.y + other.size.height;
    const otherCenterY = (otherMinY + otherMaxY) / 2;

    // Vertical guides (for horizontal alignment)
    const verticalChecks = [
      { moving: minX, other: otherMinX, snapType: 'edge' as const },
      { moving: minX, other: otherMaxX, snapType: 'edge' as const },
      { moving: maxX, other: otherMinX, snapType: 'edge' as const },
      { moving: maxX, other: otherMaxX, snapType: 'edge' as const },
      { moving: movingCenterX, other: otherCenterX, snapType: 'center' as const },
    ];

    verticalChecks.forEach(({ moving, other, snapType }) => {
      if (Math.abs(moving - other) < threshold) {
        guides.push({
          type: 'vertical',
          position: other,
          snapType,
          sourceElementId: movingElements[0].id,
          targetElementId: other.toString(),
        });
      }
    });

    // Horizontal guides (for vertical alignment)
    const horizontalChecks = [
      { moving: minY, other: otherMinY, snapType: 'edge' as const },
      { moving: minY, other: otherMaxY, snapType: 'edge' as const },
      { moving: maxY, other: otherMinY, snapType: 'edge' as const },
      { moving: maxY, other: otherMaxY, snapType: 'edge' as const },
      { moving: movingCenterY, other: otherCenterY, snapType: 'center' as const },
    ];

    horizontalChecks.forEach(({ moving, other, snapType }) => {
      if (Math.abs(moving - other) < threshold) {
        guides.push({
          type: 'horizontal',
          position: other,
          snapType,
          sourceElementId: movingElements[0].id,
          targetElementId: other.toString(),
        });
      }
    });
  });

  return guides;
}

// ============================================================================
// Component
// ============================================================================

export function NCODesignCanvas({
  className = '',
  onElementSelect,
  onElementsChange,
}: NCODesignCanvasProps) {
  // Store
  const {
    elements,
    viewport,
    selection,
    activeTool,
    showGrid,
    gridSize,
    showGuides,
    snapToGrid,
    snapToElements,
    setZoom,
    pan,
    select,
    deselectAll,
    addElement,
    updateElement,
    moveElements,
    setActiveTool,
    setGuides,
    setIsPanning,
    pushHistory,
  } = useDesignerStore();

  // Refs
  const canvasRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Local state
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    elementStartPositions: new Map(),
  });

  const [drawState, setDrawState] = useState<DrawState>({
    isDrawing: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
  });

  const [isPanning, setLocalIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const [selectionBox, setSelectionBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  // Computed values
  const elementArray = useMemo(() => Object.values(elements), [elements]);
  const selectedElements = useMemo(
    () => selection.selectedIds.map((id) => elements[id]).filter(Boolean),
    [selection.selectedIds, elements]
  );

  // ========================================================================
  // Event Handlers
  // ========================================================================

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        // Zoom
        const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
        const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewport.zoom + delta));

        // Zoom towards cursor position
        if (canvasRef.current) {
          const rect = canvasRef.current.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          const zoomRatio = newZoom / viewport.zoom;
          const newPanX = mouseX - (mouseX - viewport.panX) * zoomRatio;
          const newPanY = mouseY - (mouseY - viewport.panY) * zoomRatio;

          setZoom(newZoom);
          pan(newPanX - viewport.panX, newPanY - viewport.panY);
        } else {
          setZoom(newZoom);
        }
      } else {
        // Pan
        pan(-e.deltaX, -e.deltaY);
      }
    },
    [viewport, setZoom, pan]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const canvasPos = screenToCanvas(e.clientX, e.clientY, viewport, rect);

      // Middle mouse button or Space + Left click = Pan
      if (e.button === 1 || (activeTool === 'hand')) {
        setLocalIsPanning(true);
        setIsPanning(true);
        setPanStart({ x: e.clientX, y: e.clientY });
        return;
      }

      // Right click = Context menu (handled separately)
      if (e.button === 2) return;

      // Drawing tools
      if (['frame', 'rectangle', 'ellipse', 'line', 'text'].includes(activeTool)) {
        setDrawState({
          isDrawing: true,
          startX: canvasPos.x,
          startY: canvasPos.y,
          currentX: canvasPos.x,
          currentY: canvasPos.y,
        });
        return;
      }

      // Select tool
      if (activeTool === 'select') {
        // Check if clicking on an element
        const clickedElement = findElementAtPoint(canvasPos, elementArray);

        if (clickedElement) {
          const isSelected = selection.selectedIds.includes(clickedElement.id);

          if (e.shiftKey) {
            // Toggle selection
            if (isSelected) {
              select(
                selection.selectedIds.filter((id) => id !== clickedElement.id)
              );
            } else {
              select([...selection.selectedIds, clickedElement.id]);
            }
          } else if (!isSelected) {
            // Select single element
            select([clickedElement.id]);
          }

          // Start dragging
          const startPositions = new Map<string, Position>();
          const idsToMove = isSelected
            ? selection.selectedIds
            : [clickedElement.id];
          idsToMove.forEach((id) => {
            const el = elements[id];
            if (el) {
              startPositions.set(id, { ...el.position });
            }
          });

          setDragState({
            isDragging: true,
            startX: canvasPos.x,
            startY: canvasPos.y,
            currentX: canvasPos.x,
            currentY: canvasPos.y,
            elementStartPositions: startPositions,
          });

          onElementSelect?.(clickedElement);
        } else {
          // Start selection box
          deselectAll();
          setSelectionBox({
            x: canvasPos.x,
            y: canvasPos.y,
            width: 0,
            height: 0,
          });
          onElementSelect?.(null);
        }
      }
    },
    [
      activeTool,
      viewport,
      elementArray,
      elements,
      selection.selectedIds,
      select,
      deselectAll,
      setIsPanning,
      onElementSelect,
    ]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const canvasPos = screenToCanvas(e.clientX, e.clientY, viewport, rect);

      // Panning
      if (isPanning) {
        const deltaX = e.clientX - panStart.x;
        const deltaY = e.clientY - panStart.y;
        pan(deltaX, deltaY);
        setPanStart({ x: e.clientX, y: e.clientY });
        return;
      }

      // Drawing
      if (drawState.isDrawing) {
        setDrawState((prev) => ({
          ...prev,
          currentX: canvasPos.x,
          currentY: canvasPos.y,
        }));
        return;
      }

      // Dragging elements
      if (dragState.isDragging) {
        const deltaX = canvasPos.x - dragState.startX;
        const deltaY = canvasPos.y - dragState.startY;

        // Calculate new positions
        const movingElements: DesignElement[] = [];
        dragState.elementStartPositions.forEach((startPos, id) => {
          const el = elements[id];
          if (el) {
            movingElements.push({
              ...el,
              position: {
                x: startPos.x + deltaX,
                y: startPos.y + deltaY,
              },
            });
          }
        });

        // Calculate smart guides if enabled
        if (snapToElements && showGuides) {
          const guides = calculateSmartGuides(movingElements, elementArray);
          setGuides(guides);
        }

        setDragState((prev) => ({
          ...prev,
          currentX: canvasPos.x,
          currentY: canvasPos.y,
        }));

        // Update element positions
        dragState.elementStartPositions.forEach((startPos, id) => {
          let newX = startPos.x + deltaX;
          let newY = startPos.y + deltaY;

          // Snap to grid
          if (snapToGrid) {
            newX = Math.round(newX / gridSize) * gridSize;
            newY = Math.round(newY / gridSize) * gridSize;
          }

          updateElement(id, { position: { x: newX, y: newY } });
        });

        return;
      }

      // Selection box
      if (selectionBox) {
        const width = canvasPos.x - selectionBox.x;
        const height = canvasPos.y - selectionBox.y;
        setSelectionBox({
          x: width >= 0 ? selectionBox.x : canvasPos.x,
          y: height >= 0 ? selectionBox.y : canvasPos.y,
          width: Math.abs(width),
          height: Math.abs(height),
        });
      }
    },
    [
      viewport,
      isPanning,
      panStart,
      drawState.isDrawing,
      dragState,
      selectionBox,
      elements,
      elementArray,
      snapToElements,
      snapToGrid,
      gridSize,
      showGuides,
      pan,
      updateElement,
      setGuides,
    ]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (!canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const canvasPos = screenToCanvas(e.clientX, e.clientY, viewport, rect);

      // End panning
      if (isPanning) {
        setLocalIsPanning(false);
        setIsPanning(false);
        return;
      }

      // End drawing
      if (drawState.isDrawing) {
        const width = Math.abs(canvasPos.x - drawState.startX);
        const height = Math.abs(canvasPos.y - drawState.startY);
        const x = Math.min(canvasPos.x, drawState.startX);
        const y = Math.min(canvasPos.y, drawState.startY);

        // Only create element if it has reasonable size
        if (width > 5 || height > 5) {
          const toolToElementType: Record<string, string> = {
            frame: 'frame',
            rectangle: 'rectangle',
            ellipse: 'ellipse',
            line: 'line',
            text: 'text',
          };

          const elementType = toolToElementType[activeTool];
          if (elementType) {
            addElement(elementType as any, { x, y }, { width: Math.max(width, 20), height: Math.max(height, 20) });
          }
        }

        setDrawState({
          isDrawing: false,
          startX: 0,
          startY: 0,
          currentX: 0,
          currentY: 0,
        });

        // Switch back to select tool
        setActiveTool('select');
        return;
      }

      // End dragging
      if (dragState.isDragging) {
        if (
          dragState.currentX !== dragState.startX ||
          dragState.currentY !== dragState.startY
        ) {
          pushHistory('Move elements');
        }

        setDragState({
          isDragging: false,
          startX: 0,
          startY: 0,
          currentX: 0,
          currentY: 0,
          elementStartPositions: new Map(),
        });

        setGuides([]);
        onElementsChange?.(Object.values(elements));
        return;
      }

      // End selection box
      if (selectionBox && selectionBox.width > 5 && selectionBox.height > 5) {
        // Find elements in selection box
        const selectedIds = elementArray
          .filter((el) => {
            const elRight = el.position.x + el.size.width;
            const elBottom = el.position.y + el.size.height;
            const boxRight = selectionBox.x + selectionBox.width;
            const boxBottom = selectionBox.y + selectionBox.height;

            return (
              el.position.x < boxRight &&
              elRight > selectionBox.x &&
              el.position.y < boxBottom &&
              elBottom > selectionBox.y
            );
          })
          .map((el) => el.id);

        select(selectedIds, e.shiftKey);
      }

      setSelectionBox(null);
    },
    [
      viewport,
      isPanning,
      drawState,
      dragState,
      selectionBox,
      activeTool,
      elementArray,
      elements,
      addElement,
      pushHistory,
      select,
      setActiveTool,
      setIsPanning,
      setGuides,
      onElementsChange,
    ]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA" || document.activeElement.getAttribute("contenteditable") === "true")) return;
      // Tool shortcuts
      const toolShortcuts: Record<string, DesignToolType> = {
        v: 'select',
        f: 'frame',
        r: 'rectangle',
        o: 'ellipse',
        l: 'line',
        t: 'text',
        p: 'pen',
        h: 'hand',
      };

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key) {
        const tool = toolShortcuts[e.key.toLowerCase()];
        if (tool) {
          setActiveTool(tool);
          e.preventDefault();
          return;
        }
      }

      // Delete selected elements
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection.selectedIds.length > 0) {
          const { deleteElements } = useDesignerStore.getState();
          deleteElements(selection.selectedIds);
          e.preventDefault();
          return;
        }
      }

      // Undo/Redo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        const { undo, redo } = useDesignerStore.getState();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        e.preventDefault();
        return;
      }

      // Copy/Cut/Paste
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        const { copy } = useDesignerStore.getState();
        copy();
        e.preventDefault();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'x') {
        const { cut } = useDesignerStore.getState();
        cut();
        e.preventDefault();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        const { paste } = useDesignerStore.getState();
        paste();
        e.preventDefault();
        return;
      }

      // Select all
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        const { selectAll } = useDesignerStore.getState();
        selectAll();
        e.preventDefault();
        return;
      }

      // Arrow keys for nudging
      const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
      if (arrowKeys.includes(e.key) && selection.selectedIds.length > 0) {
        const delta = e.shiftKey ? 10 : 1;
        let deltaX = 0;
        let deltaY = 0;

        switch (e.key) {
          case 'ArrowUp':
            deltaY = -delta;
            break;
          case 'ArrowDown':
            deltaY = delta;
            break;
          case 'ArrowLeft':
            deltaX = -delta;
            break;
          case 'ArrowRight':
            deltaX = delta;
            break;
        }

        moveElements(selection.selectedIds, deltaX, deltaY);
        e.preventDefault();
        return;
      }
    },
    [selection.selectedIds, setActiveTool, moveElements]
  );

  // ========================================================================
  // Effects
  // ========================================================================

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // ========================================================================
  // Render Helpers
  // ========================================================================

  const renderGrid = () => {
    if (!showGrid) return null;

    const gridPattern = `
      M ${gridSize} 0 L 0 0 0 ${gridSize}
    `;

    return (
      <defs>
        <pattern
          id="grid"
          width={gridSize}
          height={gridSize}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={gridPattern}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="0.5"
          />
        </pattern>
        <rect
          x="-10000"
          y="-10000"
          width="20000"
          height="20000"
          fill="url(#grid)"
        />
      </defs>
    );
  };

  const renderDrawPreview = () => {
    if (!drawState.isDrawing) return null;

    const x = Math.min(drawState.startX, drawState.currentX);
    const y = Math.min(drawState.startY, drawState.currentY);
    const width = Math.abs(drawState.currentX - drawState.startX);
    const height = Math.abs(drawState.currentY - drawState.startY);

    const commonProps = {
      fill: 'rgba(59, 130, 246, 0.1)',
      stroke: 'rgb(59, 130, 246)',
      strokeWidth: 1 / viewport.zoom,
      strokeDasharray: `${4 / viewport.zoom}`,
    };

    switch (activeTool) {
      case 'frame':
      case 'rectangle':
        return <rect x={x} y={y} width={width} height={height} {...commonProps} />;
      case 'ellipse':
        return (
          <ellipse
            cx={x + width / 2}
            cy={y + height / 2}
            rx={width / 2}
            ry={height / 2}
            {...commonProps}
          />
        );
      case 'line':
        return (
          <line
            x1={drawState.startX}
            y1={drawState.startY}
            x2={drawState.currentX}
            y2={drawState.currentY}
            stroke="rgb(59, 130, 246)"
            strokeWidth={2 / viewport.zoom}
            strokeDasharray={`${4 / viewport.zoom}`}
          />
        );
      default:
        return null;
    }
  };

  const renderSelectionBox = () => {
    if (!selectionBox || selectionBox.width < 2 || selectionBox.height < 2) {
      return null;
    }

    return (
      <rect
        x={selectionBox.x}
        y={selectionBox.y}
        width={selectionBox.width}
        height={selectionBox.height}
        fill="rgba(59, 130, 246, 0.1)"
        stroke="rgb(59, 130, 246)"
        strokeWidth={1 / viewport.zoom}
        strokeDasharray={`${4 / viewport.zoom}`}
      />
    );
  };

  // ========================================================================
  // Render
  // ========================================================================

  const cursorStyle = useMemo(() => {
    if (isPanning) return 'grabbing';
    if (activeTool === 'hand') return 'grab';
    if (['frame', 'rectangle', 'ellipse', 'line', 'text'].includes(activeTool)) {
      return 'crosshair';
    }
    return 'default';
  }, [activeTool, isPanning]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-zinc-900 ${className}`}
      style={{ cursor: cursorStyle }}
    >
      <svg
        ref={canvasRef}
        className="w-full h-full"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Transform group for viewport */}
        <g
          transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}
        >
          {/* Grid */}
          {renderGrid()}

          {/* Elements */}
          {elementArray.map((element) => (
            <ElementRenderer
              key={element.id}
              element={element}
              isSelected={selection.selectedIds.includes(element.id)}
              isHovered={selection.hoveredId === element.id}
              zoom={viewport.zoom}
            />
          ))}

          {/* Drawing preview */}
          {renderDrawPreview()}

          {/* Selection box */}
          {renderSelectionBox()}

          {/* Smart guides */}
          {showGuides && <SmartGuides zoom={viewport.zoom} />}

          {/* Selection handles */}
          {selectedElements.length > 0 && (
            <SelectionBox
              elements={selectedElements}
              zoom={viewport.zoom}
              onResize={(width, height, anchor) => {
                const { resizeElements } = useDesignerStore.getState();
                resizeElements(
                  selection.selectedIds,
                  width,
                  height,
                  anchor
                );
              }}
              onRotate={(angle) => {
                const { rotateElements } = useDesignerStore.getState();
                rotateElements(selection.selectedIds, angle);
              }}
            />
          )}
        </g>
      </svg>

      {/* Zoom indicator */}
      <div className="absolute bottom-4 right-4 bg-zinc-800/80 px-3 py-1 rounded text-sm text-zinc-300 backdrop-blur-sm">
        {Math.round(viewport.zoom * 100)}%
      </div>
    </div>
  );
}

// ============================================================================
// Helper: Find element at point
// ============================================================================

function findElementAtPoint(
  point: Position,
  elements: DesignElement[]
): DesignElement | null {
  // Iterate in reverse to get topmost element first
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (!el.visible || el.locked) continue;

    const { x, y } = el.position;
    const { width, height } = el.size;

    if (
      point.x >= x &&
      point.x <= x + width &&
      point.y >= y &&
      point.y <= y + height
    ) {
      return el;
    }
  }
  return null;
}

export default NCODesignCanvas;
