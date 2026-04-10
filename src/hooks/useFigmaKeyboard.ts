/**
 * useFigmaKeyboard - Complete Figma Keyboard Shortcuts
 *
 * Implements all major Figma keyboard shortcuts for the design tool.
 * Based on official Figma keyboard shortcuts.
 *
 * IMPORTANT: This hook respects input elements and will not interfere with
 * normal text input operations (copy, paste, typing, etc.)
 */

import { useEffect, useCallback } from 'react';
import { isEditableElement, shouldHandleShortcut } from '@/lib/keyboard-utils';

export interface FigmaKeyboardOptions {
  enabled?: boolean;
  // Tools
  onSelectTool?: () => void;           // V
  onMoveTool?: () => void;             // V (hold)
  onScaleTool?: () => void;            // K
  onFrameTool?: () => void;            // F
  onSliceTool?: () => void;            // S
  onRectangleTool?: () => void;        // R
  onLineTool?: () => void;             // L
  onArrowTool?: () => void;            // Shift+L
  onEllipseTool?: () => void;          // O
  onPolygonTool?: () => void;          // (custom)
  onStarTool?: () => void;             // (custom)
  onPenTool?: () => void;              // P
  onPencilTool?: () => void;           // Shift+P
  onTextTool?: () => void;             // T
  onHandTool?: () => void;             // H or Space
  onCommentTool?: () => void;          // C

  // View
  onZoomIn?: () => void;               // Ctrl++
  onZoomOut?: () => void;              // Ctrl+-
  onZoomToFit?: () => void;            // Shift+1
  onZoomToSelection?: () => void;      // Shift+2
  onZoom100?: () => void;              // Ctrl+0
  onZoom50?: () => void;               // (custom)
  onZoom200?: () => void;              // (custom)
  onToggleUI?: () => void;             // Ctrl+\
  onToggleRulers?: () => void;         // Shift+R
  onToggleGrid?: () => void;           // Ctrl+'
  onTogglePixelGrid?: () => void;      // Ctrl+Shift+'
  onToggleLayoutGrid?: () => void;     // Ctrl+G
  onToggleOutlines?: () => void;       // Ctrl+Shift+O
  onToggleMask?: () => void;           // (custom)

  // Edit
  onUndo?: () => void;                 // Ctrl+Z
  onRedo?: () => void;                 // Ctrl+Shift+Z
  onCopy?: () => void;                 // Ctrl+C
  onCut?: () => void;                  // Ctrl+X
  onPaste?: () => void;                // Ctrl+V
  onPasteHere?: () => void;            // Ctrl+Shift+V
  onDuplicate?: () => void;            // Ctrl+D
  onDelete?: () => void;               // Delete/Backspace
  onSelectAll?: () => void;            // Ctrl+A
  onSelectNone?: () => void;           // Escape
  onSelectInverse?: () => void;        // Ctrl+Shift+A
  onSelectChildren?: () => void;       // Enter
  onSelectParent?: () => void;         // Shift+Enter
  onSelectSiblings?: () => void;       // (custom)

  // Object
  onGroup?: () => void;                // Ctrl+G
  onUngroup?: () => void;              // Ctrl+Shift+G
  onFrame?: () => void;                // Ctrl+Alt+G
  onUnframe?: () => void;              // (custom)
  onComponentCreate?: () => void;      // Ctrl+Alt+K
  onComponentDetach?: () => void;      // Ctrl+Alt+B
  onMaskCreate?: () => void;           // Ctrl+Alt+M
  onFlatten?: () => void;              // Ctrl+E
  onOutlineStroke?: () => void;        // Ctrl+Shift+O
  onBooleanUnion?: () => void;         // Ctrl+Alt+U
  onBooleanSubtract?: () => void;      // Ctrl+Alt+S
  onBooleanIntersect?: () => void;     // Ctrl+Alt+I
  onBooleanExclude?: () => void;       // Ctrl+Alt+E

  // Arrange
  onBringToFront?: () => void;         // Ctrl+]
  onBringForward?: () => void;         // Ctrl+Shift+]
  onSendToBack?: () => void;           // Ctrl+[
  onSendBackward?: () => void;         // Ctrl+Shift+[
  onFlipHorizontal?: () => void;       // Shift+H
  onFlipVertical?: () => void;         // Shift+V
  onRotate90CW?: () => void;           // (custom)
  onRotate90CCW?: () => void;          // (custom)

  // Align
  onAlignLeft?: () => void;            // Alt+A
  onAlignCenter?: () => void;          // Alt+H
  onAlignRight?: () => void;           // Alt+D
  onAlignTop?: () => void;             // Alt+W
  onAlignMiddle?: () => void;          // Alt+V
  onAlignBottom?: () => void;          // Alt+S
  onDistributeHorizontal?: () => void; // Alt+Shift+H
  onDistributeVertical?: () => void;   // Alt+Shift+V
  onTidyUp?: () => void;               // Ctrl+Alt+Shift+T

  // Text
  onBold?: () => void;                 // Ctrl+B
  onItalic?: () => void;               // Ctrl+I
  onUnderline?: () => void;            // Ctrl+U
  onStrikethrough?: () => void;        // Ctrl+Shift+X
  onIncreaseFontSize?: () => void;     // Ctrl+Shift+>
  onDecreaseFontSize?: () => void;     // Ctrl+Shift+<
  onIncreaseLineHeight?: () => void;   // Alt+Shift+>
  onDecreaseLineHeight?: () => void;   // Alt+Shift+<
  onIncreaseLetterSpacing?: () => void; // Alt+>
  onDecreaseLetterSpacing?: () => void; // Alt+<

  // File
  onSave?: () => void;                 // Ctrl+S
  onExport?: () => void;               // Ctrl+Shift+E
  onQuickExport?: () => void;          // Ctrl+Alt+Shift+E
  onImport?: () => void;               // Ctrl+I (custom)
  onNewFile?: () => void;              // Ctrl+N
  onOpenFile?: () => void;             // Ctrl+O

  // Panels
  onToggleLayers?: () => void;         // Alt+1
  onToggleAssets?: () => void;         // Alt+2
  onToggleDesign?: () => void;         // Alt+8
  onTogglePrototype?: () => void;      // Alt+9
  onToggleInspect?: () => void;        // Alt+0
  onToggleLibrary?: () => void;        // Alt+3

  // Special
  onQuickActions?: () => void;         // Ctrl+/
  onSearch?: () => void;               // Ctrl+F
  onReplace?: () => void;              // Ctrl+H
  onColorPicker?: () => void;          // I
  onMeasure?: () => void;              // Alt (hold)
}

export function useFigmaKeyboard(options: FigmaKeyboardOptions = {}) {
  const { enabled = true, ...handlers } = options;

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;

    const { key, ctrlKey, shiftKey, altKey, metaKey } = e;
    const ctrl = ctrlKey || metaKey;
    // Use centralized editable element check
    const isEditable = isEditableElement(e);

    // Helper to check if shortcut should be handled in current context
    const canHandleInEditable = (): boolean => {
      if (!isEditable) return true;
      return shouldHandleShortcut(e, false);
    };

    // Helper to run handler and prevent default
    // Only runs if the handler exists
    const run = (handler?: () => void) => {
      if (handler) {
        e.preventDefault();
        handler();
      }
    };

    // Helper to run handler only if not in editable context
    // or if the shortcut should override editable behavior
    const runIfAllowed = (handler?: () => void) => {
      if (handler && canHandleInEditable()) {
        e.preventDefault();
        handler();
      }
    };

    // === TOOL SHORTCUTS (only when not in editable) ===
    if (!isEditable && !ctrl && !altKey) {
      switch (key.toLowerCase()) {
        case 'v': return run(handlers.onSelectTool);
        case 'k': return run(handlers.onScaleTool);
        case 'f': return run(handlers.onFrameTool);
        case 's': return run(shiftKey ? undefined : handlers.onSliceTool);
        case 'r': return run(shiftKey ? handlers.onToggleRulers : handlers.onRectangleTool);
        case 'l': return run(shiftKey ? handlers.onArrowTool : handlers.onLineTool);
        case 'o': return run(handlers.onEllipseTool);
        case 'p': return run(shiftKey ? handlers.onPencilTool : handlers.onPenTool);
        case 't': return run(handlers.onTextTool);
        case 'h': return run(shiftKey ? handlers.onFlipHorizontal : handlers.onHandTool);
        case 'c': return run(handlers.onCommentTool);
        case 'i': return run(handlers.onColorPicker);
        case ' ': return run(handlers.onHandTool);
      }
    }

    // === VIEW SHORTCUTS ===
    if (ctrl) {
      switch (key) {
        case '=':
        case '+':
          return run(handlers.onZoomIn);
        case '-':
          return run(handlers.onZoomOut);
        case '0':
          return run(handlers.onZoom100);
        case '\\':
          return run(handlers.onToggleUI);
        case "'":
          return run(shiftKey ? handlers.onTogglePixelGrid : handlers.onToggleGrid);
      }
    }

    // Shift+1/2 for zoom
    if (shiftKey && !ctrl && !altKey) {
      if (key === '1' || key === '!') return run(handlers.onZoomToFit);
      if (key === '2' || key === '@') return run(handlers.onZoomToSelection);
    }

    // === EDIT SHORTCUTS ===
    // Note: Standard edit operations (copy, paste, cut, undo, redo) should NOT be
    // overridden when in editable elements - let the browser/input handle them
    if (ctrl && !altKey) {
      switch (key.toLowerCase()) {
        case 'z':
          // Undo/Redo: only handle in non-editable context
          if (!isEditable) {
            return run(shiftKey ? handlers.onRedo : handlers.onUndo);
          }
          break;
        case 'c':
          // Copy: only in non-editable (let input handle copy)
          if (!isEditable) return run(handlers.onCopy);
          break;
        case 'x':
          // Cut: only in non-editable
          if (!isEditable) return run(handlers.onCut);
          break;
        case 'v':
          // Paste: only in non-editable (let input handle paste)
          if (!isEditable) {
            return run(shiftKey ? handlers.onPasteHere : handlers.onPaste);
          }
          break;
        case 'd':
          // Duplicate: only in non-editable
          if (!isEditable) return run(handlers.onDuplicate);
          break;
        case 'a':
          // Select all: only in non-editable (let input handle select all)
          if (!isEditable) return run(shiftKey ? handlers.onSelectInverse : handlers.onSelectAll);
          break;
      }
    }

    // Delete/Backspace - only in non-editable (let input handle deletion)
    if ((key === 'Delete' || key === 'Backspace') && !isEditable) {
      return run(handlers.onDelete);
    }

    // Escape - call handler but don't prevent default in editable elements
    if (key === 'Escape') {
      if (!isEditable && handlers.onSelectNone) {
        e.preventDefault();
        handlers.onSelectNone();
      }
      // In editable elements, let Escape work naturally (e.g., blur input)
      return;
    }

    // Enter for select children, Shift+Enter for parent (only in non-editable)
    if (key === 'Enter' && !isEditable && !ctrl) {
      return run(shiftKey ? handlers.onSelectParent : handlers.onSelectChildren);
    }

    // === OBJECT SHORTCUTS ===
    if (ctrl && !altKey) {
      switch (key.toLowerCase()) {
        case 'g':
          if (!isEditable) return run(shiftKey ? handlers.onUngroup : handlers.onGroup);
          break;
        case 'e':
          if (!isEditable) return run(handlers.onFlatten);
          break;
      }
    }

    if (ctrl && altKey) {
      switch (key.toLowerCase()) {
        case 'g':
          return run(handlers.onFrame);
        case 'k':
          return run(handlers.onComponentCreate);
        case 'b':
          return run(handlers.onComponentDetach);
        case 'm':
          return run(handlers.onMaskCreate);
        case 'u':
          return run(handlers.onBooleanUnion);
        case 's':
          return run(handlers.onBooleanSubtract);
        case 'i':
          return run(handlers.onBooleanIntersect);
        case 'e':
          return run(handlers.onBooleanExclude);
      }
    }

    // Ctrl+Shift+O for outline stroke
    if (ctrl && shiftKey && key.toLowerCase() === 'o') {
      return run(handlers.onOutlineStroke);
    }

    // === ARRANGE SHORTCUTS ===
    if (ctrl && !altKey) {
      if (key === ']') return run(shiftKey ? handlers.onBringForward : handlers.onBringToFront);
      if (key === '[') return run(shiftKey ? handlers.onSendBackward : handlers.onSendToBack);
    }

    // Shift+H/V for flip
    if (shiftKey && !ctrl && !altKey && !isEditable) {
      if (key.toLowerCase() === 'h') return run(handlers.onFlipHorizontal);
      if (key.toLowerCase() === 'v') return run(handlers.onFlipVertical);
    }

    // === ALIGN SHORTCUTS (Alt+key) ===
    if (altKey && !ctrl && !isEditable) {
      switch (key.toLowerCase()) {
        case 'a':
          return run(handlers.onAlignLeft);
        case 'h':
          return run(shiftKey ? handlers.onDistributeHorizontal : handlers.onAlignCenter);
        case 'd':
          return run(handlers.onAlignRight);
        case 'w':
          return run(handlers.onAlignTop);
        case 'v':
          return run(shiftKey ? handlers.onDistributeVertical : handlers.onAlignMiddle);
        case 's':
          return run(handlers.onAlignBottom);
      }
    }

    // Ctrl+Alt+Shift+T for tidy up
    if (ctrl && altKey && shiftKey && key.toLowerCase() === 't') {
      return run(handlers.onTidyUp);
    }

    // === TEXT SHORTCUTS ===
    if (ctrl && !altKey && isEditable) {
      switch (key.toLowerCase()) {
        case 'b':
          return run(handlers.onBold);
        case 'i':
          return run(handlers.onItalic);
        case 'u':
          return run(handlers.onUnderline);
      }
    }

    if (ctrl && shiftKey) {
      if (key === 'x' || key === 'X') return run(handlers.onStrikethrough);
      if (key === '>' || key === '.') return run(handlers.onIncreaseFontSize);
      if (key === '<' || key === ',') return run(handlers.onDecreaseFontSize);
    }

    // === FILE SHORTCUTS ===
    if (ctrl && !altKey) {
      switch (key.toLowerCase()) {
        case 's':
          return run(handlers.onSave);
        case 'n':
          if (!isEditable) return run(handlers.onNewFile);
          break;
        case 'o':
          if (!isEditable) return run(handlers.onOpenFile);
          break;
      }
    }

    if (ctrl && shiftKey && key.toLowerCase() === 'e') {
      return run(handlers.onExport);
    }

    if (ctrl && altKey && shiftKey && key.toLowerCase() === 'e') {
      return run(handlers.onQuickExport);
    }

    // === PANEL SHORTCUTS ===
    if (altKey && !ctrl && !shiftKey) {
      switch (key) {
        case '1':
          return run(handlers.onToggleLayers);
        case '2':
          return run(handlers.onToggleAssets);
        case '3':
          return run(handlers.onToggleLibrary);
        case '8':
          return run(handlers.onToggleDesign);
        case '9':
          return run(handlers.onTogglePrototype);
        case '0':
          return run(handlers.onToggleInspect);
      }
    }

    // === SPECIAL SHORTCUTS ===
    if (ctrl && key === '/') {
      return run(handlers.onQuickActions);
    }

    if (ctrl && !shiftKey && key.toLowerCase() === 'f' && !isEditable) {
      return run(handlers.onSearch);
    }

    if (ctrl && !shiftKey && key.toLowerCase() === 'h' && !isEditable) {
      return run(handlers.onReplace);
    }

  }, [enabled, handlers]);

  // Register global handler
  useEffect(() => {
    if (!enabled) return;

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enabled, handleKeyDown]);

  // Return shortcut reference list
  return {
    shortcuts: getShortcutList()
  };
}

/**
 * Get formatted shortcut list for display
 */
function getShortcutList() {
  return [
    {
      category: 'Tools',
      shortcuts: [
        { keys: 'V', description: 'Select/Move tool' },
        { keys: 'K', description: 'Scale tool' },
        { keys: 'F', description: 'Frame tool' },
        { keys: 'R', description: 'Rectangle tool' },
        { keys: 'O', description: 'Ellipse tool' },
        { keys: 'L', description: 'Line tool' },
        { keys: 'Shift+L', description: 'Arrow tool' },
        { keys: 'P', description: 'Pen tool' },
        { keys: 'Shift+P', description: 'Pencil tool' },
        { keys: 'T', description: 'Text tool' },
        { keys: 'H / Space', description: 'Hand tool' },
        { keys: 'C', description: 'Comment tool' },
        { keys: 'I', description: 'Color picker' },
      ]
    },
    {
      category: 'View',
      shortcuts: [
        { keys: 'Ctrl++', description: 'Zoom in' },
        { keys: 'Ctrl+-', description: 'Zoom out' },
        { keys: 'Ctrl+0', description: 'Zoom to 100%' },
        { keys: 'Shift+1', description: 'Zoom to fit' },
        { keys: 'Shift+2', description: 'Zoom to selection' },
        { keys: 'Ctrl+\\', description: 'Toggle UI' },
        { keys: 'Shift+R', description: 'Toggle rulers' },
        { keys: "Ctrl+'", description: 'Toggle grid' },
      ]
    },
    {
      category: 'Edit',
      shortcuts: [
        { keys: 'Ctrl+Z', description: 'Undo' },
        { keys: 'Ctrl+Shift+Z', description: 'Redo' },
        { keys: 'Ctrl+C', description: 'Copy' },
        { keys: 'Ctrl+X', description: 'Cut' },
        { keys: 'Ctrl+V', description: 'Paste' },
        { keys: 'Ctrl+Shift+V', description: 'Paste here' },
        { keys: 'Ctrl+D', description: 'Duplicate' },
        { keys: 'Delete', description: 'Delete' },
        { keys: 'Ctrl+A', description: 'Select all' },
        { keys: 'Escape', description: 'Deselect' },
      ]
    },
    {
      category: 'Object',
      shortcuts: [
        { keys: 'Ctrl+G', description: 'Group' },
        { keys: 'Ctrl+Shift+G', description: 'Ungroup' },
        { keys: 'Ctrl+Alt+G', description: 'Frame selection' },
        { keys: 'Ctrl+Alt+K', description: 'Create component' },
        { keys: 'Ctrl+Alt+B', description: 'Detach instance' },
        { keys: 'Ctrl+E', description: 'Flatten' },
        { keys: 'Ctrl+]', description: 'Bring to front' },
        { keys: 'Ctrl+[', description: 'Send to back' },
      ]
    },
    {
      category: 'Align',
      shortcuts: [
        { keys: 'Alt+A', description: 'Align left' },
        { keys: 'Alt+H', description: 'Align center' },
        { keys: 'Alt+D', description: 'Align right' },
        { keys: 'Alt+W', description: 'Align top' },
        { keys: 'Alt+V', description: 'Align middle' },
        { keys: 'Alt+S', description: 'Align bottom' },
        { keys: 'Shift+H', description: 'Flip horizontal' },
        { keys: 'Shift+V', description: 'Flip vertical' },
      ]
    },
    {
      category: 'Panels',
      shortcuts: [
        { keys: 'Alt+1', description: 'Layers panel' },
        { keys: 'Alt+2', description: 'Assets panel' },
        { keys: 'Alt+3', description: 'Library panel' },
        { keys: 'Alt+8', description: 'Design panel' },
        { keys: 'Alt+9', description: 'Prototype panel' },
        { keys: 'Alt+0', description: 'Inspect panel' },
      ]
    },
    {
      category: 'File',
      shortcuts: [
        { keys: 'Ctrl+S', description: 'Save' },
        { keys: 'Ctrl+Shift+E', description: 'Export' },
        { keys: 'Ctrl+/', description: 'Quick actions' },
        { keys: 'Ctrl+F', description: 'Search' },
      ]
    }
  ];
}

export default useFigmaKeyboard;
