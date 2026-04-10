/**
 * NCO Designer Store
 *
 * Zustand store for design canvas state management
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  DesignElement,
  DesignToolType,
  ViewportState,
  SelectionState,
  HistoryEntry,
  CanvasState,
  SmartGuide,
  Position,
  Size,
  Fill,
  Stroke,
  Effect,
  DesignElementType,
  DesignFile,
  DesignSystem,
} from '@/types/designer';
import { createDefaultElement } from '@/types/designer';

// ============================================================================
// Store Interface
// ============================================================================

interface DesignerStoreState {
  // File
  currentFile: DesignFile | null;
  isDirty: boolean;
  lastSaved: number | null;

  // Canvas State
  elements: Record<string, DesignElement>;
  viewport: ViewportState;
  selection: SelectionState;
  activeTool: DesignToolType;

  // History (Undo/Redo)
  history: HistoryEntry[];
  historyIndex: number;
  maxHistoryLength: number;

  // Clipboard
  clipboard: DesignElement[];

  // Smart Guides
  guides: SmartGuide[];
  showGuides: boolean;

  // Grid & Rulers
  showGrid: boolean;
  gridSize: number;
  showRulers: boolean;
  snapToGrid: boolean;
  snapToElements: boolean;

  // Design System
  designSystem: DesignSystem | null;

  // UI State
  isPanning: boolean;
  isDrawing: boolean;
  isResizing: boolean;
  isRotating: boolean;
  dragStart: Position | null;
}

interface DesignerStoreActions {
  // File Operations
  newFile: (name?: string) => void;
  loadFile: (file: DesignFile) => void;
  saveFile: () => DesignFile | null;
  setFileName: (name: string) => void;

  // Element Operations
  addElement: (type: DesignElementType, position: Position, size?: Size) => string;
  updateElement: (id: string, updates: Partial<DesignElement>) => void;
  deleteElements: (ids: string[]) => void;
  duplicateElements: (ids: string[]) => string[];
  groupElements: (ids: string[]) => string;
  ungroupElements: (groupId: string) => void;
  moveElementToFront: (id: string) => void;
  moveElementToBack: (id: string) => void;
  moveElementForward: (id: string) => void;
  moveElementBackward: (id: string) => void;

  // Transform Operations
  moveElements: (ids: string[], deltaX: number, deltaY: number) => void;
  resizeElements: (ids: string[], width: number, height: number, anchor?: string) => void;
  rotateElements: (ids: string[], angle: number) => void;
  alignElements: (ids: string[], alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distributeElements: (ids: string[], direction: 'horizontal' | 'vertical') => void;

  // Selection
  select: (ids: string[], append?: boolean) => void;
  selectAll: () => void;
  deselectAll: () => void;
  setHovered: (id: string | null) => void;

  // Tool
  setActiveTool: (tool: DesignToolType) => void;

  // Viewport
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomToFit: () => void;
  zoomToSelection: () => void;
  pan: (deltaX: number, deltaY: number) => void;
  resetViewport: () => void;

  // History
  undo: () => void;
  redo: () => void;
  pushHistory: (description: string) => void;
  clearHistory: () => void;

  // Clipboard
  copy: () => void;
  cut: () => void;
  paste: (position?: Position) => void;

  // Guides
  setGuides: (guides: SmartGuide[]) => void;
  toggleGuides: () => void;

  // Grid & Snap
  toggleGrid: () => void;
  setGridSize: (size: number) => void;
  toggleRulers: () => void;
  toggleSnapToGrid: () => void;
  toggleSnapToElements: () => void;

  // Design System
  setDesignSystem: (system: DesignSystem | null) => void;

  // UI State
  setIsPanning: (value: boolean) => void;
  setIsDrawing: (value: boolean) => void;
  setIsResizing: (value: boolean) => void;
  setIsRotating: (value: boolean) => void;
  setDragStart: (position: Position | null) => void;

  // Bulk Operations
  importElements: (elements: DesignElement[]) => void;
  exportElements: (ids?: string[]) => DesignElement[];
  clearCanvas: () => void;
}

type DesignerStore = DesignerStoreState & DesignerStoreActions;

// ============================================================================
// Default State
// ============================================================================

const defaultViewport: ViewportState = {
  zoom: 1,
  panX: 0,
  panY: 0,
};

const defaultSelection: SelectionState = {
  selectedIds: [],
  hoveredId: null,
};

const defaultState: DesignerStoreState = {
  currentFile: null,
  isDirty: false,
  lastSaved: null,
  elements: {},
  viewport: defaultViewport,
  selection: defaultSelection,
  activeTool: 'select',
  history: [],
  historyIndex: -1,
  maxHistoryLength: 50,
  clipboard: [],
  guides: [],
  showGuides: true,
  showGrid: false,
  gridSize: 8,
  showRulers: true,
  snapToGrid: false,
  snapToElements: true,
  designSystem: null,
  isPanning: false,
  isDrawing: false,
  isResizing: false,
  isRotating: false,
  dragStart: null,
};

// ============================================================================
// Store Implementation
// ============================================================================

export const useDesignerStore = create<DesignerStore>()(
  subscribeWithSelector((set, get) => ({
    ...defaultState,

    // ========================================================================
    // File Operations
    // ========================================================================

    newFile: (name = 'Untitled') => {
      const id = `file_${Date.now()}`;
      const now = Date.now();

      set({
        currentFile: {
          id,
          name,
          version: 1,
          createdAt: now,
          updatedAt: now,
          createdBy: 'user',
          canvas: {
            elements: {},
            viewport: defaultViewport,
            selection: defaultSelection,
            activeTool: 'select',
            history: [],
            historyIndex: -1,
            clipboard: [],
          },
        },
        elements: {},
        viewport: defaultViewport,
        selection: defaultSelection,
        history: [],
        historyIndex: -1,
        isDirty: false,
        lastSaved: null,
      });
    },

    loadFile: (file) => {
      set({
        currentFile: file,
        elements: file.canvas.elements,
        viewport: file.canvas.viewport,
        selection: { selectedIds: [], hoveredId: null },
        history: [],
        historyIndex: -1,
        isDirty: false,
        lastSaved: file.updatedAt,
        designSystem: file.designSystem || null,
      });
    },

    saveFile: () => {
      const state = get();
      if (!state.currentFile) return null;

      const now = Date.now();
      const file: DesignFile = {
        ...state.currentFile,
        version: state.currentFile.version + 1,
        updatedAt: now,
        canvas: {
          elements: state.elements,
          viewport: state.viewport,
          selection: state.selection,
          activeTool: state.activeTool,
          history: [],
          historyIndex: -1,
          clipboard: [],
        },
        designSystem: state.designSystem || undefined,
      };

      set({
        currentFile: file,
        isDirty: false,
        lastSaved: now,
      });

      return file;
    },

    setFileName: (name) => {
      set((state) => ({
        currentFile: state.currentFile ? { ...state.currentFile, name } : null,
        isDirty: true,
      }));
    },

    // ========================================================================
    // Element Operations
    // ========================================================================

    addElement: (type, position, size) => {
      const element = createDefaultElement(type, position);
      if (size) {
        element.size = size;
      }

      set((state) => ({
        elements: { ...state.elements, [element.id]: element },
        selection: { ...state.selection, selectedIds: [element.id] },
        isDirty: true,
      }));

      get().pushHistory(`Add ${type}`);
      return element.id;
    },

    updateElement: (id, updates) => {
      set((state) => {
        const element = state.elements[id];
        if (!element) return state;

        return {
          elements: {
            ...state.elements,
            [id]: {
              ...element,
              ...updates,
              updatedAt: Date.now(),
            },
          },
          isDirty: true,
        };
      });
    },

    deleteElements: (ids) => {
      set((state) => {
        const newElements = { ...state.elements };
        const newSelectedIds = state.selection.selectedIds.filter(
          (id) => !ids.includes(id)
        );

        ids.forEach((id) => {
          delete newElements[id];
        });

        return {
          elements: newElements,
          selection: { ...state.selection, selectedIds: newSelectedIds },
          isDirty: true,
        };
      });

      get().pushHistory(`Delete ${ids.length} element(s)`);
    },

    duplicateElements: (ids) => {
      const state = get();
      const newIds: string[] = [];
      const newElements: Record<string, DesignElement> = {};

      ids.forEach((id) => {
        const element = state.elements[id];
        if (!element) return;

        const newElement = createDefaultElement(element.type, {
          x: element.position.x + 20,
          y: element.position.y + 20,
        });

        // Copy all properties except id
        Object.assign(newElement, {
          ...element,
          id: newElement.id,
          name: `${element.name} copy`,
          position: { x: element.position.x + 20, y: element.position.y + 20 },
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });

        newElements[newElement.id] = newElement;
        newIds.push(newElement.id);
      });

      set((state) => ({
        elements: { ...state.elements, ...newElements },
        selection: { ...state.selection, selectedIds: newIds },
        isDirty: true,
      }));

      get().pushHistory(`Duplicate ${ids.length} element(s)`);
      return newIds;
    },

    groupElements: (ids) => {
      if (ids.length < 2) return '';

      const state = get();
      const elements = ids.map((id) => state.elements[id]).filter(Boolean);
      if (elements.length < 2) return '';

      // Calculate bounding box
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      elements.forEach((el) => {
        minX = Math.min(minX, el.position.x);
        minY = Math.min(minY, el.position.y);
        maxX = Math.max(maxX, el.position.x + el.size.width);
        maxY = Math.max(maxY, el.position.y + el.size.height);
      });

      // Create group element
      const groupElement = createDefaultElement('group', { x: minX, y: minY });
      groupElement.size = { width: maxX - minX, height: maxY - minY };
      groupElement.fills = [];
      groupElement.children = ids;

      // Update children to reference group as parent
      const updatedElements: Record<string, DesignElement> = {
        ...state.elements,
        [groupElement.id]: groupElement,
      };

      ids.forEach((id) => {
        updatedElements[id] = {
          ...updatedElements[id],
          parentId: groupElement.id,
          position: {
            x: updatedElements[id].position.x - minX,
            y: updatedElements[id].position.y - minY,
          },
        };
      });

      set({
        elements: updatedElements,
        selection: { ...state.selection, selectedIds: [groupElement.id] },
        isDirty: true,
      });

      get().pushHistory('Group elements');
      return groupElement.id;
    },

    ungroupElements: (groupId) => {
      const state = get();
      const group = state.elements[groupId];
      if (!group || group.type !== 'group') return;

      const childIds = group.children;
      const newElements = { ...state.elements };

      // Update children positions to be relative to canvas, not group
      childIds.forEach((id) => {
        const child = newElements[id];
        if (child) {
          newElements[id] = {
            ...child,
            parentId: null,
            position: {
              x: group.position.x + child.position.x,
              y: group.position.y + child.position.y,
            },
          };
        }
      });

      // Remove group
      delete newElements[groupId];

      set({
        elements: newElements,
        selection: { ...state.selection, selectedIds: childIds },
        isDirty: true,
      });

      get().pushHistory('Ungroup elements');
    },

    moveElementToFront: (id) => {
      // Z-order is based on insertion order in Record
      // Move to end = front
      set((state) => {
        const element = state.elements[id];
        if (!element) return state;

        const { [id]: removed, ...rest } = state.elements;
        return {
          elements: { ...rest, [id]: element },
          isDirty: true,
        };
      });
    },

    moveElementToBack: (id) => {
      set((state) => {
        const element = state.elements[id];
        if (!element) return state;

        const { [id]: removed, ...rest } = state.elements;
        return {
          elements: { [id]: element, ...rest },
          isDirty: true,
        };
      });
    },

    moveElementForward: (id) => {
      // Move one step forward in z-order
      set((state) => {
        const ids = Object.keys(state.elements);
        const index = ids.indexOf(id);
        if (index === -1 || index === ids.length - 1) return state;

        const newIds = [...ids];
        [newIds[index], newIds[index + 1]] = [newIds[index + 1], newIds[index]];

        const newElements: Record<string, DesignElement> = {};
        newIds.forEach((elemId) => {
          newElements[elemId] = state.elements[elemId];
        });

        return { elements: newElements, isDirty: true };
      });
    },

    moveElementBackward: (id) => {
      set((state) => {
        const ids = Object.keys(state.elements);
        const index = ids.indexOf(id);
        if (index <= 0) return state;

        const newIds = [...ids];
        [newIds[index], newIds[index - 1]] = [newIds[index - 1], newIds[index]];

        const newElements: Record<string, DesignElement> = {};
        newIds.forEach((elemId) => {
          newElements[elemId] = state.elements[elemId];
        });

        return { elements: newElements, isDirty: true };
      });
    },

    // ========================================================================
    // Transform Operations
    // ========================================================================

    moveElements: (ids, deltaX, deltaY) => {
      set((state) => {
        const newElements = { ...state.elements };
        ids.forEach((id) => {
          const element = newElements[id];
          if (element) {
            newElements[id] = {
              ...element,
              position: {
                x: element.position.x + deltaX,
                y: element.position.y + deltaY,
              },
              updatedAt: Date.now(),
            };
          }
        });
        return { elements: newElements, isDirty: true };
      });
    },

    resizeElements: (ids, width, height, anchor = 'bottom-right') => {
      set((state) => {
        const newElements = { ...state.elements };
        ids.forEach((id) => {
          const element = newElements[id];
          if (element) {
            const newPosition = { ...element.position };

            // Adjust position based on anchor
            if (anchor.includes('right')) {
              // Position stays same
            } else if (anchor.includes('left')) {
              newPosition.x = element.position.x + element.size.width - width;
            } else {
              // Center
              newPosition.x = element.position.x + (element.size.width - width) / 2;
            }

            if (anchor.includes('bottom')) {
              // Position stays same
            } else if (anchor.includes('top')) {
              newPosition.y = element.position.y + element.size.height - height;
            } else {
              // Center
              newPosition.y = element.position.y + (element.size.height - height) / 2;
            }

            newElements[id] = {
              ...element,
              position: newPosition,
              size: { width: Math.max(1, width), height: Math.max(1, height) },
              updatedAt: Date.now(),
            };
          }
        });
        return { elements: newElements, isDirty: true };
      });
    },

    rotateElements: (ids, angle) => {
      set((state) => {
        const newElements = { ...state.elements };
        ids.forEach((id) => {
          const element = newElements[id];
          if (element) {
            newElements[id] = {
              ...element,
              rotation: (element.rotation + angle) % 360,
              updatedAt: Date.now(),
            };
          }
        });
        return { elements: newElements, isDirty: true };
      });
    },

    alignElements: (ids, alignment) => {
      if (ids.length < 2) return;

      const state = get();
      const elements = ids.map((id) => state.elements[id]).filter(Boolean);

      // Calculate bounds
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      elements.forEach((el) => {
        minX = Math.min(minX, el.position.x);
        minY = Math.min(minY, el.position.y);
        maxX = Math.max(maxX, el.position.x + el.size.width);
        maxY = Math.max(maxY, el.position.y + el.size.height);
      });

      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      set((state) => {
        const newElements = { ...state.elements };

        ids.forEach((id) => {
          const element = newElements[id];
          if (!element) return;

          let newX = element.position.x;
          let newY = element.position.y;

          switch (alignment) {
            case 'left':
              newX = minX;
              break;
            case 'center':
              newX = centerX - element.size.width / 2;
              break;
            case 'right':
              newX = maxX - element.size.width;
              break;
            case 'top':
              newY = minY;
              break;
            case 'middle':
              newY = centerY - element.size.height / 2;
              break;
            case 'bottom':
              newY = maxY - element.size.height;
              break;
          }

          newElements[id] = {
            ...element,
            position: { x: newX, y: newY },
            updatedAt: Date.now(),
          };
        });

        return { elements: newElements, isDirty: true };
      });

      get().pushHistory(`Align ${alignment}`);
    },

    distributeElements: (ids, direction) => {
      if (ids.length < 3) return;

      const state = get();
      const elements = ids.map((id) => state.elements[id]).filter(Boolean);

      // Sort by position
      if (direction === 'horizontal') {
        elements.sort((a, b) => a.position.x - b.position.x);
      } else {
        elements.sort((a, b) => a.position.y - b.position.y);
      }

      const first = elements[0];
      const last = elements[elements.length - 1];

      const totalSpace = direction === 'horizontal'
        ? last.position.x + last.size.width - first.position.x
        : last.position.y + last.size.height - first.position.y;

      const totalSize = elements.reduce(
        (sum, el) => sum + (direction === 'horizontal' ? el.size.width : el.size.height),
        0
      );

      const gap = (totalSpace - totalSize) / (elements.length - 1);

      set((state) => {
        const newElements = { ...state.elements };
        let currentPos = direction === 'horizontal' ? first.position.x : first.position.y;

        elements.forEach((element) => {
          const id = element.id;
          if (direction === 'horizontal') {
            newElements[id] = {
              ...element,
              position: { ...element.position, x: currentPos },
              updatedAt: Date.now(),
            };
            currentPos += element.size.width + gap;
          } else {
            newElements[id] = {
              ...element,
              position: { ...element.position, y: currentPos },
              updatedAt: Date.now(),
            };
            currentPos += element.size.height + gap;
          }
        });

        return { elements: newElements, isDirty: true };
      });

      get().pushHistory(`Distribute ${direction}`);
    },

    // ========================================================================
    // Selection
    // ========================================================================

    select: (ids, append = false) => {
      set((state) => ({
        selection: {
          ...state.selection,
          selectedIds: append
            ? [...new Set([...state.selection.selectedIds, ...ids])]
            : ids,
        },
      }));
    },

    selectAll: () => {
      set((state) => ({
        selection: {
          ...state.selection,
          selectedIds: Object.keys(state.elements),
        },
      }));
    },

    deselectAll: () => {
      set((state) => ({
        selection: { ...state.selection, selectedIds: [] },
      }));
    },

    setHovered: (id) => {
      set((state) => ({
        selection: { ...state.selection, hoveredId: id },
      }));
    },

    // ========================================================================
    // Tool
    // ========================================================================

    setActiveTool: (tool) => {
      set({ activeTool: tool });
    },

    // ========================================================================
    // Viewport
    // ========================================================================

    setZoom: (zoom) => {
      const clampedZoom = Math.min(10, Math.max(0.1, zoom));
      set((state) => ({
        viewport: { ...state.viewport, zoom: clampedZoom },
      }));
    },

    zoomIn: () => {
      set((state) => ({
        viewport: {
          ...state.viewport,
          zoom: Math.min(10, state.viewport.zoom * 1.25),
        },
      }));
    },

    zoomOut: () => {
      set((state) => ({
        viewport: {
          ...state.viewport,
          zoom: Math.max(0.1, state.viewport.zoom / 1.25),
        },
      }));
    },

    zoomToFit: () => {
      const state = get();
      const elements = Object.values(state.elements);
      if (elements.length === 0) {
        set({ viewport: defaultViewport });
        return;
      }

      // Calculate bounding box
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      elements.forEach((el) => {
        minX = Math.min(minX, el.position.x);
        minY = Math.min(minY, el.position.y);
        maxX = Math.max(maxX, el.position.x + el.size.width);
        maxY = Math.max(maxY, el.position.y + el.size.height);
      });

      const contentWidth = maxX - minX;
      const contentHeight = maxY - minY;

      // Assume canvas size (would need actual canvas dimensions)
      const canvasWidth = 1200;
      const canvasHeight = 800;
      const padding = 50;

      const zoomX = (canvasWidth - padding * 2) / contentWidth;
      const zoomY = (canvasHeight - padding * 2) / contentHeight;
      const zoom = Math.min(1, Math.min(zoomX, zoomY));

      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      set({
        viewport: {
          zoom,
          panX: canvasWidth / 2 - centerX * zoom,
          panY: canvasHeight / 2 - centerY * zoom,
        },
      });
    },

    zoomToSelection: () => {
      const state = get();
      if (state.selection.selectedIds.length === 0) return;

      const elements = state.selection.selectedIds
        .map((id) => state.elements[id])
        .filter(Boolean);

      if (elements.length === 0) return;

      // Calculate bounding box
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      elements.forEach((el) => {
        minX = Math.min(minX, el.position.x);
        minY = Math.min(minY, el.position.y);
        maxX = Math.max(maxX, el.position.x + el.size.width);
        maxY = Math.max(maxY, el.position.y + el.size.height);
      });

      const contentWidth = maxX - minX;
      const contentHeight = maxY - minY;

      const canvasWidth = 1200;
      const canvasHeight = 800;
      const padding = 100;

      const zoomX = (canvasWidth - padding * 2) / contentWidth;
      const zoomY = (canvasHeight - padding * 2) / contentHeight;
      const zoom = Math.min(2, Math.min(zoomX, zoomY));

      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      set({
        viewport: {
          zoom,
          panX: canvasWidth / 2 - centerX * zoom,
          panY: canvasHeight / 2 - centerY * zoom,
        },
      });
    },

    pan: (deltaX, deltaY) => {
      set((state) => ({
        viewport: {
          ...state.viewport,
          panX: state.viewport.panX + deltaX,
          panY: state.viewport.panY + deltaY,
        },
      }));
    },

    resetViewport: () => {
      set({ viewport: defaultViewport });
    },

    // ========================================================================
    // History
    // ========================================================================

    undo: () => {
      set((state) => {
        if (state.historyIndex < 0) return state;

        const entry = state.history[state.historyIndex];
        return {
          elements: entry.elements,
          selection: { ...state.selection, selectedIds: entry.selection },
          historyIndex: state.historyIndex - 1,
          isDirty: true,
        };
      });
    },

    redo: () => {
      set((state) => {
        if (state.historyIndex >= state.history.length - 1) return state;

        const entry = state.history[state.historyIndex + 1];
        return {
          elements: entry.elements,
          selection: { ...state.selection, selectedIds: entry.selection },
          historyIndex: state.historyIndex + 1,
          isDirty: true,
        };
      });
    },

    pushHistory: (description) => {
      set((state) => {
        const entry: HistoryEntry = {
          id: `hist_${Date.now()}`,
          timestamp: Date.now(),
          description,
          elements: JSON.parse(JSON.stringify(state.elements)),
          selection: [...state.selection.selectedIds],
        };

        // Remove any redo entries
        const newHistory = state.history.slice(0, state.historyIndex + 1);
        newHistory.push(entry);

        // Limit history length
        if (newHistory.length > state.maxHistoryLength) {
          newHistory.shift();
        }

        return {
          history: newHistory,
          historyIndex: newHistory.length - 1,
        };
      });
    },

    clearHistory: () => {
      set({ history: [], historyIndex: -1 });
    },

    // ========================================================================
    // Clipboard
    // ========================================================================

    copy: () => {
      const state = get();
      const selectedElements = state.selection.selectedIds
        .map((id) => state.elements[id])
        .filter(Boolean);

      set({ clipboard: JSON.parse(JSON.stringify(selectedElements)) });
    },

    cut: () => {
      const state = get();
      get().copy();
      get().deleteElements(state.selection.selectedIds);
    },

    paste: (position) => {
      const state = get();
      if (state.clipboard.length === 0) return;

      // Calculate offset
      const offset = position
        ? { x: position.x - state.clipboard[0].position.x, y: position.y - state.clipboard[0].position.y }
        : { x: 20, y: 20 };

      const newElements: Record<string, DesignElement> = {};
      const newIds: string[] = [];
      const idMap: Record<string, string> = {};

      // Create new elements with new IDs
      state.clipboard.forEach((element) => {
        const newId = `elem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        idMap[element.id] = newId;
        newIds.push(newId);

        newElements[newId] = {
          ...element,
          id: newId,
          position: {
            x: element.position.x + offset.x,
            y: element.position.y + offset.y,
          },
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
      });

      // Update parent/children references
      Object.values(newElements).forEach((element) => {
        if (element.parentId && idMap[element.parentId]) {
          element.parentId = idMap[element.parentId];
        }
        element.children = element.children.map((childId) => idMap[childId] || childId);
      });

      set((state) => ({
        elements: { ...state.elements, ...newElements },
        selection: { ...state.selection, selectedIds: newIds },
        isDirty: true,
      }));

      get().pushHistory('Paste');
    },

    // ========================================================================
    // Guides
    // ========================================================================

    setGuides: (guides) => {
      set({ guides });
    },

    toggleGuides: () => {
      set((state) => ({ showGuides: !state.showGuides }));
    },

    // ========================================================================
    // Grid & Snap
    // ========================================================================

    toggleGrid: () => {
      set((state) => ({ showGrid: !state.showGrid }));
    },

    setGridSize: (size) => {
      set({ gridSize: Math.max(1, size) });
    },

    toggleRulers: () => {
      set((state) => ({ showRulers: !state.showRulers }));
    },

    toggleSnapToGrid: () => {
      set((state) => ({ snapToGrid: !state.snapToGrid }));
    },

    toggleSnapToElements: () => {
      set((state) => ({ snapToElements: !state.snapToElements }));
    },

    // ========================================================================
    // Design System
    // ========================================================================

    setDesignSystem: (system) => {
      set({ designSystem: system, isDirty: true });
    },

    // ========================================================================
    // UI State
    // ========================================================================

    setIsPanning: (value) => set({ isPanning: value }),
    setIsDrawing: (value) => set({ isDrawing: value }),
    setIsResizing: (value) => set({ isResizing: value }),
    setIsRotating: (value) => set({ isRotating: value }),
    setDragStart: (position) => set({ dragStart: position }),

    // ========================================================================
    // Bulk Operations
    // ========================================================================

    importElements: (elements) => {
      const newElements: Record<string, DesignElement> = {};
      elements.forEach((el) => {
        newElements[el.id] = el;
      });

      set((state) => ({
        elements: { ...state.elements, ...newElements },
        isDirty: true,
      }));

      get().pushHistory(`Import ${elements.length} element(s)`);
    },

    exportElements: (ids) => {
      const state = get();
      const targetIds = ids || Object.keys(state.elements);
      return targetIds.map((id) => state.elements[id]).filter(Boolean);
    },

    clearCanvas: () => {
      set({
        elements: {},
        selection: { selectedIds: [], hoveredId: null },
        isDirty: true,
      });
      get().pushHistory('Clear canvas');
    },
  }))
);

// ============================================================================
// Selectors
// ============================================================================

export const selectSelectedElements = (state: DesignerStore) =>
  state.selection.selectedIds.map((id) => state.elements[id]).filter(Boolean);

export const selectCanUndo = (state: DesignerStore) => state.historyIndex >= 0;

export const selectCanRedo = (state: DesignerStore) =>
  state.historyIndex < state.history.length - 1;

export const selectElementById = (id: string) => (state: DesignerStore) =>
  state.elements[id];

export const selectRootElements = (state: DesignerStore) =>
  Object.values(state.elements).filter((el) => !el.parentId);

export default useDesignerStore;
