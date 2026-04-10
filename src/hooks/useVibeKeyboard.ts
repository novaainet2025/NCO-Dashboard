/**
 * useVibeKeyboard Hook
 *
 * Global keyboard shortcuts handler for OpenVibe Studio.
 * Provides consistent keyboard navigation and actions across the application.
 *
 * IMPORTANT: This hook respects input elements and will not interfere with
 * normal text input operations (copy, paste, typing, etc.)
 */

import { useEffect, useCallback } from 'react';
import { useVibeStore } from '@/stores/vibe-store';
import { isEditableElement, shouldHandleShortcut } from '@/lib/keyboard-utils';

export interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  description: string;
  action: () => void;
  preventDefault?: boolean;
}

export interface UseVibeKeyboardOptions {
  enabled?: boolean;
  onSave?: (path: string) => void;
  onSaveAll?: () => void;
  onNewFile?: () => void;
  onCloseFile?: () => void;
  onToggleSidebar?: () => void;
  onToggleTerminal?: () => void;
  onTogglePreview?: () => void;
  onToggleChat?: () => void;
  onSendMessage?: () => void;
  onAbortAI?: () => void;
  onQuickAction?: () => void;
  onFind?: () => void;
  onFindReplace?: () => void;
  onCommandPalette?: () => void;
  onFormat?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onZenMode?: () => void;
}

export function useVibeKeyboard(options: UseVibeKeyboardOptions = {}) {
  const {
    enabled = true,
    onSave,
    onSaveAll,
    onNewFile,
    onCloseFile,
    onToggleSidebar,
    onToggleTerminal,
    onTogglePreview,
    onToggleChat,
    onSendMessage,
    onAbortAI,
    onQuickAction,
    onFind,
    onFindReplace,
    onCommandPalette,
    onFormat,
    onUndo,
    onRedo,
    onZenMode
  } = options;

  const {
    activeFile,
    togglePanel,
    setLayoutMode,
    layoutMode
  } = useVibeStore();

  // Main keyboard handler
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;

    const { key, ctrlKey, shiftKey, altKey, metaKey } = e;
    const ctrl = ctrlKey || metaKey; // Support both Ctrl and Cmd (Mac)

    // Check if we're in an editable element (input, textarea, contenteditable, monaco)
    const isInEditable = isEditableElement(e);
    const isInMonaco = (e.target as HTMLElement)?.closest('.monaco-editor') !== null;

    // Helper function to check if a shortcut should be handled
    // Returns false if we should let the input/browser handle it
    const canHandle = (forceAllow = false): boolean => {
      if (!isInEditable) return true;
      return shouldHandleShortcut(e, forceAllow);
    };

    // === FILE OPERATIONS ===
    // Ctrl+S - Save (allowed in inputs as it's a system shortcut)
    if (ctrl && !shiftKey && key.toLowerCase() === 's') {
      e.preventDefault();
      if (activeFile && onSave) {
        onSave(activeFile.path);
      }
      return;
    }

    // Ctrl+Shift+S - Save All
    if (ctrl && shiftKey && key.toLowerCase() === 's') {
      e.preventDefault();
      onSaveAll?.();
      return;
    }

    // Ctrl+N - New file (NOT in editable elements)
    if (ctrl && !shiftKey && key.toLowerCase() === 'n' && !isInMonaco && canHandle()) {
      e.preventDefault();
      onNewFile?.();
      return;
    }

    // Ctrl+W - Close file (NOT in editable elements)
    if (ctrl && !shiftKey && key.toLowerCase() === 'w' && !isInMonaco && canHandle()) {
      e.preventDefault();
      onCloseFile?.();
      return;
    }

    // === VIEW TOGGLES ===
    // Ctrl+B - Toggle sidebar (NOT in editable elements - let them handle bold/etc)
    if (ctrl && !shiftKey && key.toLowerCase() === 'b' && canHandle()) {
      e.preventDefault();
      if (onToggleSidebar) {
        onToggleSidebar();
      } else {
        togglePanel('fileTree');
      }
      return;
    }

    // Ctrl+` - Toggle terminal
    if (ctrl && key === '`' && canHandle()) {
      e.preventDefault();
      if (onToggleTerminal) {
        onToggleTerminal();
      } else {
        togglePanel('terminal');
      }
      return;
    }

    // Ctrl+Shift+P - Command palette (allowed everywhere)
    if (ctrl && shiftKey && key.toLowerCase() === 'p') {
      e.preventDefault();
      onCommandPalette?.();
      return;
    }

    // Ctrl+Shift+V - Preview toggle (NOT in editable - conflicts with paste)
    if (ctrl && shiftKey && key.toLowerCase() === 'v' && canHandle()) {
      e.preventDefault();
      if (onTogglePreview) {
        onTogglePreview();
      } else {
        togglePanel('preview');
      }
      return;
    }

    // Ctrl+Shift+L - Chat toggle
    if (ctrl && shiftKey && key.toLowerCase() === 'l' && canHandle()) {
      e.preventDefault();
      if (onToggleChat) {
        onToggleChat();
      } else {
        togglePanel('chat');
      }
      return;
    }

    // F11 or Ctrl+Shift+Z - Zen mode (F11 allowed everywhere)
    if (key === 'F11') {
      e.preventDefault();
      if (onZenMode) {
        onZenMode();
      } else {
        setLayoutMode(layoutMode === 'zen' ? 'default' : 'zen');
      }
      return;
    }
    // Ctrl+Shift+Z in non-editable (in editable it's redo)
    if (ctrl && shiftKey && key.toLowerCase() === 'z' && !isInEditable) {
      e.preventDefault();
      if (onZenMode) {
        onZenMode();
      } else {
        setLayoutMode(layoutMode === 'zen' ? 'default' : 'zen');
      }
      return;
    }

    // Cmd+1~4 - Layout modes (default, editor-focus, preview-focus, zen)
    if (ctrl && !shiftKey && !altKey && ['1', '2', '3', '4'].includes(key) && canHandle()) {
      e.preventDefault();
      const modes = ['default', 'editor-focus', 'preview-focus', 'zen'] as const;
      setLayoutMode(modes[parseInt(key, 10) - 1]);
      return;
    }

    // === AI OPERATIONS ===
    // Escape - Abort AI (allowed everywhere but don't prevent default in inputs)
    if (key === 'Escape') {
      if (!isInEditable) {
        onAbortAI?.();
      }
      return;
    }

    // Ctrl+K - Quick AI action (NOT in monaco/editable)
    if (ctrl && !shiftKey && key.toLowerCase() === 'k' && !isInMonaco && canHandle()) {
      e.preventDefault();
      onQuickAction?.();
      return;
    }

    // === SEARCH/REPLACE (let Monaco handle these) ===
    if (ctrl && !shiftKey && key.toLowerCase() === 'f' && !isInMonaco && canHandle()) {
      e.preventDefault();
      onFind?.();
      return;
    }

    if (ctrl && !shiftKey && key.toLowerCase() === 'h' && !isInMonaco && canHandle()) {
      e.preventDefault();
      onFindReplace?.();
      return;
    }

    // Format (Alt+Shift+F) - let Monaco handle it if in editor
    if (altKey && shiftKey && key.toLowerCase() === 'f' && !isInMonaco && canHandle()) {
      e.preventDefault();
      onFormat?.();
      return;
    }

    // === UNDO/REDO (let inputs/Monaco handle these) ===
    // Only handle in non-editable contexts
    if (ctrl && !shiftKey && key.toLowerCase() === 'z' && !isInMonaco && !isInEditable) {
      e.preventDefault();
      onUndo?.();
      return;
    }

    if (ctrl && shiftKey && key.toLowerCase() === 'z' && !isInMonaco && !isInEditable) {
      e.preventDefault();
      onRedo?.();
      return;
    }

  }, [
    enabled,
    activeFile,
    onSave,
    onSaveAll,
    onNewFile,
    onCloseFile,
    onToggleSidebar,
    onToggleTerminal,
    onTogglePreview,
    onToggleChat,
    onAbortAI,
    onQuickAction,
    onFind,
    onFindReplace,
    onCommandPalette,
    onFormat,
    onUndo,
    onRedo,
    onZenMode,
    togglePanel,
    setLayoutMode,
    layoutMode
  ]);

  // Register global keyboard handler
  useEffect(() => {
    if (!enabled) return;

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enabled, handleKeyDown]);

  // Return shortcut list for display
  return {
    shortcuts: getShortcutList()
  };
}

/**
 * Get formatted shortcut list for display
 */
function getShortcutList() {
  return [
    { category: 'File', shortcuts: [
      { keys: 'Ctrl+S', description: 'Save file' },
      { keys: 'Ctrl+Shift+S', description: 'Save all files' },
      { keys: 'Ctrl+N', description: 'New file' },
      { keys: 'Ctrl+W', description: 'Close file' }
    ]},
    { category: 'View', shortcuts: [
      { keys: 'Ctrl+B', description: 'Toggle sidebar' },
      { keys: 'Ctrl+`', description: 'Toggle terminal' },
      { keys: 'Ctrl+Shift+V', description: 'Toggle preview' },
      { keys: 'Ctrl+Shift+L', description: 'Toggle chat' },
      { keys: 'Ctrl+1', description: 'Layout: Default' },
      { keys: 'Ctrl+2', description: 'Layout: Editor focus' },
      { keys: 'Ctrl+3', description: 'Layout: Preview focus' },
      { keys: 'Ctrl+4', description: 'Layout: Zen' },
      { keys: 'F11', description: 'Zen mode' },
      { keys: 'Ctrl+Shift+P', description: 'Command palette' }
    ]},
    { category: 'Edit', shortcuts: [
      { keys: 'Ctrl+Z', description: 'Undo' },
      { keys: 'Ctrl+Shift+Z', description: 'Redo' },
      { keys: 'Ctrl+F', description: 'Find' },
      { keys: 'Ctrl+H', description: 'Find and replace' },
      { keys: 'Alt+Shift+F', description: 'Format document' }
    ]},
    { category: 'AI', shortcuts: [
      { keys: 'Ctrl+K', description: 'Quick AI action' },
      { keys: 'Escape', description: 'Cancel AI operation' }
    ]}
  ];
}

/**
 * Hook for detecting specific key combinations
 * @param targetKey - The key to listen for
 * @param callback - Function to call when key is pressed
 * @param options - Configuration options
 * @param options.allowInInput - If true, shortcut will work even in input fields
 */
export function useKeyPress(targetKey: string, callback: () => void, options: {
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  enabled?: boolean;
  allowInInput?: boolean;
} = {}) {
  const { ctrl = false, shift = false, alt = false, enabled = true, allowInInput = false } = options;

  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      // Check if we're in an editable element
      if (!allowInInput && isEditableElement(e)) {
        // Use centralized check
        if (!shouldHandleShortcut(e, false)) {
          return;
        }
      }

      const ctrlMatch = ctrl ? (e.ctrlKey || e.metaKey) : !(e.ctrlKey || e.metaKey);
      const shiftMatch = shift ? e.shiftKey : !e.shiftKey;
      const altMatch = alt ? e.altKey : !e.altKey;

      if (e.key.toLowerCase() === targetKey.toLowerCase() && ctrlMatch && shiftMatch && altMatch) {
        e.preventDefault();
        callback();
      }
    };

    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [targetKey, callback, ctrl, shift, alt, enabled, allowInInput]);
}

export default useVibeKeyboard;
