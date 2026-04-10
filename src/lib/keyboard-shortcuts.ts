/**
 * Keyboard Shortcut Registry System
 *
 * A flexible system for registering and managing keyboard shortcuts across the IDE.
 * Supports both Mac (Cmd) and Windows/Linux (Ctrl) modifiers.
 *
 * IMPORTANT: This system respects input elements and will not interfere with
 * normal text input operations (copy, paste, typing, etc.)
 */

import { isEditableElement, shouldHandleShortcut } from './keyboard-utils';

export type ModifierKey = 'ctrl' | 'cmd' | 'shift' | 'alt' | 'meta';
export type KeyboardKey = string; // e.g., 'b', 'j', 'e', 'Enter', 'Escape'

export interface ShortcutDefinition {
  id: string;
  description: string;
  keys: KeyboardKey[];
  modifiers: ModifierKey[];
  handler: (event: KeyboardEvent) => void;
  enabled?: boolean;
  preventDefault?: boolean;
  stopPropagation?: boolean;
  /** If true, this shortcut will work even in input fields */
  allowInInput?: boolean;
}

export interface ShortcutGroup {
  name: string;
  shortcuts: ShortcutDefinition[];
}

// Hardcoded whitelist of shortcuts that should NEVER be prevented by this system
// when in an editable element, regardless of what's registered.
const NATIVE_EDIT_SHORTCUTS = new Set([
  'c', 'v', 'x', 'a', 'z', 'y' // copy, paste, cut, select all, undo, redo
]);

class KeyboardShortcutRegistry {
  private shortcuts: Map<string, ShortcutDefinition> = new Map();
  private listeners: Set<(event: KeyboardEvent) => void> = new Set();
  private isListening = false;

  /**
   * Register a keyboard shortcut
   */
  register(shortcut: ShortcutDefinition): void {
    if (this.shortcuts.has(shortcut.id)) {
      // [REMOVED] console.warn(`Shortcut with id "${shortcut.id}" already exists. Overwriting.`);
    }
    this.shortcuts.set(shortcut.id, {
      ...shortcut,
      enabled: shortcut.enabled !== false, // Default to true
      preventDefault: shortcut.preventDefault !== false,
      stopPropagation: shortcut.stopPropagation !== false,
    });
  }

  /**
   * Register multiple shortcuts at once
   */
  registerMany(shortcuts: ShortcutDefinition[]): void {
    shortcuts.forEach((shortcut) => this.register(shortcut));
  }

  /**
   * Unregister a keyboard shortcut
   */
  unregister(shortcutId: string): void {
    this.shortcuts.delete(shortcutId);
  }

  /**
   * Enable or disable a shortcut
   */
  setEnabled(shortcutId: string, enabled: boolean): void {
    const shortcut = this.shortcuts.get(shortcutId);
    if (shortcut) {
      shortcut.enabled = enabled;
    }
  }

  /**
   * Get a shortcut by ID
   */
  get(shortcutId: string): ShortcutDefinition | undefined {
    return this.shortcuts.get(shortcutId);
  }

  /**
   * Get all registered shortcuts
   */
  getAll(): ShortcutDefinition[] {
    return Array.from(this.shortcuts.values());
  }

  /**
   * Check if a keyboard event matches a shortcut
   */
  private matchesShortcut(event: KeyboardEvent, shortcut: ShortcutDefinition): boolean {
    // Check if shortcut is enabled
    if (!shortcut.enabled) return false;

    // Check modifiers
    const hasCtrl = shortcut.modifiers.includes('ctrl') || shortcut.modifiers.includes('meta');
    const hasCmd = shortcut.modifiers.includes('cmd');
    const hasShift = shortcut.modifiers.includes('shift');
    const hasAlt = shortcut.modifiers.includes('alt');

    // Platform-specific Cmd/Ctrl handling
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const cmdOrCtrl = isMac ? event.metaKey : event.ctrlKey;

    if ((hasCtrl || hasCmd) && !cmdOrCtrl) return false;
    if (hasShift && !event.shiftKey) return false;
    if (hasAlt && !event.altKey) return false;

    // Check if no modifiers should be pressed
    const shouldHaveNoCtrl = !hasCtrl && !hasCmd;
    const shouldHaveNoShift = !hasShift;
    const shouldHaveNoAlt = !hasAlt;

    if (shouldHaveNoCtrl && (event.ctrlKey || event.metaKey)) return false;
    if (shouldHaveNoShift && event.shiftKey) return false;
    if (shouldHaveNoAlt && event.altKey) return false;

    // Check key
    const normalizedKey = event.key.toLowerCase();
    const matchesKey = shortcut.keys.some((key) => key.toLowerCase() === normalizedKey);
    
    // IMPORTANT: If we are in an input/textarea and the shortcut does NOT use modifiers (like Ctrl/Cmd),
    // we MUST ignore it to allow typing. e.g. pressing 's' should type 's', not trigger a shortcut.
    // NOTE: isEditableElement(event) passes the event to correctly handle Shadow DOM
    if (isEditableElement(event) && !hasCtrl && !hasCmd && !hasAlt && !shortcut.allowInInput) {
      return false;
    }

    return matchesKey;
  }

  /**
   * Handle keyboard event and trigger matching shortcuts
   */
  private handleKeyDown = (event: KeyboardEvent): void => {
    // Respect existing preventDefault calls
    if (event.defaultPrevented) {
      return;
    }

    // CRITICAL: Always ignore shortcuts during IME composition (Korean, Japanese, Chinese, etc.)
    // This prevents shortcuts from firing while typing CJK characters
    if (event.isComposing || event.keyCode === 229) {
      return;
    }

    // Check if we're in an editable element using the robust check
    const inEditableElement = isEditableElement(event);

    // SAFETY GUARD: If in editable element, and hitting a native edit key (C, V, A, X, Z) with Ctrl/Cmd,
    // immediately STOP processing to ensure browser native behavior works.
    if (inEditableElement) {
       const isCtrlOrCmd = event.ctrlKey || event.metaKey;
       const key = event.key.toLowerCase();
       if (isCtrlOrCmd && NATIVE_EDIT_SHORTCUTS.has(key)) {
         return; // Let the browser handle Copy/Paste/SelectAll/Undo/Redo
       }
    }

    for (const shortcut of this.shortcuts.values()) {
      if (this.matchesShortcut(event, shortcut)) {
        // If in an editable element, strict rules apply:
        // 1. If allowInInput is explicitly true, allow it.
        // 2. If allowInInput is false (default), check centralized utility.
        if (inEditableElement) {
          if (shortcut.allowInInput) {
            // Explicitly allowed - proceed
          } else {
            // Not explicitly allowed - check if it's safe to override input
            // (e.g., allow Ctrl+S but block single keys)
            if (!shouldHandleShortcut(event, false)) {
              continue; // Skip this shortcut, let the input handle the event
            }
          }
        }

        if (shortcut.preventDefault) {
          event.preventDefault();
        }
        if (shortcut.stopPropagation) {
          event.stopPropagation();
        }
        shortcut.handler(event);
        break; // Only trigger first matching shortcut
      }
    }
  };

  /**
   * Start listening for keyboard events
   */
  startListening(): void {
    if (this.isListening) return;
    document.addEventListener('keydown', this.handleKeyDown);
    this.isListening = true;
  }

  /**
   * Stop listening for keyboard events
   */
  stopListening(): void {
    if (!this.isListening) return;
    document.removeEventListener('keydown', this.handleKeyDown);
    this.isListening = false;
  }

  /**
   * Clear all registered shortcuts
   */
  clear(): void {
    this.shortcuts.clear();
  }

  /**
   * Format shortcut keys for display
   */
  formatShortcut(shortcut: ShortcutDefinition): string {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const parts: string[] = [];

    // Add modifiers
    if (shortcut.modifiers.includes('ctrl') || shortcut.modifiers.includes('meta')) {
      parts.push(isMac ? '⌘' : 'Ctrl');
    }
    if (shortcut.modifiers.includes('shift')) {
      parts.push(isMac ? '⇧' : 'Shift');
    }
    if (shortcut.modifiers.includes('alt')) {
      parts.push(isMac ? '⌥' : 'Alt');
    }

    // Add keys
    parts.push(...shortcut.keys.map((key) => key.toUpperCase()));

    return parts.join('+');
  }
}

// Singleton instance
export const keyboardShortcuts = new KeyboardShortcutRegistry();

// Default IDE shortcuts
export const DEFAULT_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'toggle-sidebar',
    description: 'Toggle file explorer sidebar',
    keys: ['b'],
    modifiers: ['ctrl'],
    handler: () => {
      // Handler will be set by the component
    },
  },
  {
    id: 'toggle-terminal',
    description: 'Toggle terminal panel',
    keys: ['j'],
    modifiers: ['ctrl'],
    handler: () => {
      // Handler will be set by the component
    },
  },
  {
    id: 'focus-explorer',
    description: 'Focus file explorer',
    keys: ['e'],
    modifiers: ['ctrl', 'shift'],
    handler: () => {
      // Handler will be set by the component
    },
  },
  {
    id: 'focus-editor',
    description: 'Focus editor',
    keys: ['1'],
    modifiers: ['ctrl'],
    handler: () => {
      // Handler will be set by the component
    },
  },
  {
    id: 'focus-chat',
    description: 'Focus chat sidebar',
    keys: ['2'],
    modifiers: ['ctrl'],
    handler: () => {
      // Handler will be set by the component
    },
  },
  {
    id: 'inline-edit',
    description: 'Inline edit with AI (Cmd+K)',
    keys: ['k'],
    modifiers: ['ctrl'],
    handler: () => {
      // Handler will be set by the Monaco editor component
    },
  },
];

/**
 * Initialize keyboard shortcuts
 * Call this in a useEffect hook in your component
 *
 * @example
 * ```tsx
 * useEffect(() => {
 *   initKeyboardShortcuts(shortcuts);
 *   return () => cleanupKeyboardShortcuts(shortcuts);
 * }, []);
 * ```
 */
export function initKeyboardShortcuts(shortcuts: ShortcutDefinition[]): void {
  if (typeof window === 'undefined') return;

  // Register shortcuts
  shortcuts.forEach((shortcut) => {
    keyboardShortcuts.register(shortcut);
  });

  // Start listening
  keyboardShortcuts.startListening();
}

/**
 * Cleanup keyboard shortcuts
 * Call this in the cleanup function of useEffect
 */
export function cleanupKeyboardShortcuts(shortcuts: ShortcutDefinition[]): void {
  shortcuts.forEach((shortcut) => {
    keyboardShortcuts.unregister(shortcut.id);
  });

  // Stop listening if no shortcuts remain
  if (keyboardShortcuts.getAll().length === 0) {
    keyboardShortcuts.stopListening();
  }
}

/**
 * Helper to create a shortcut definition
 */
export function createShortcut(
  id: string,
  keys: KeyboardKey[],
  modifiers: ModifierKey[],
  handler: (event: KeyboardEvent) => void,
  description = ''
): ShortcutDefinition {
  return {
    id,
    keys,
    modifiers,
    handler,
    description,
  };
}
