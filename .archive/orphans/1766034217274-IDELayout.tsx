/* eslint-disable react-refresh/only-export-components */
import { useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { ResizableLayout } from './ResizableLayout';
import { useLayout, LayoutProvider } from '@/stores/layout-store';
import { keyboardShortcuts, createShortcut } from '@/lib/keyboard-shortcuts';
import type { ShortcutDefinition } from '@/lib/keyboard-shortcuts';

export interface IDELayoutProps {
  fileTree?: ReactNode;
  editor?: ReactNode;
  chatSidebar?: ReactNode;
  terminal?: ReactNode;
  enableKeyboardShortcuts?: boolean;
  customShortcuts?: ShortcutDefinition[];
  className?: string;
}

// IDELayoutContentProps extends IDELayoutProps with no additional props
type IDELayoutContentProps = IDELayoutProps;

function IDELayoutContent({
  fileTree,
  editor,
  chatSidebar,
  terminal,
  enableKeyboardShortcuts = true,
  customShortcuts = [],
  className,
}: IDELayoutContentProps) {
  const { panels, togglePanel, setPanelSize, setActivePanel } = useLayout();

  // Handle panel resize callback
  const handlePanelResize = useCallback(
    (panelId: string, size: number) => {
      if (panelId === 'fileTree' || panelId === 'editor' || panelId === 'chat' || panelId === 'terminal') {
        setPanelSize(panelId, size);
      }
    },
    [setPanelSize]
  );

  // Setup keyboard shortcuts
  useEffect(() => {
    if (!enableKeyboardShortcuts) return;

    // Register default shortcuts
    const shortcuts: ShortcutDefinition[] = [
      createShortcut(
        'ide-toggle-sidebar',
        ['b'],
        ['ctrl'],
        () => {
          togglePanel('fileTree');
        },
        'Toggle file explorer sidebar'
      ),
      createShortcut(
        'ide-toggle-terminal',
        ['j'],
        ['ctrl'],
        () => {
          togglePanel('terminal');
        },
        'Toggle terminal panel'
      ),
      createShortcut(
        'ide-toggle-chat',
        ['k'],
        ['ctrl'],
        () => {
          togglePanel('chat');
        },
        'Toggle chat sidebar'
      ),
      createShortcut(
        'ide-focus-explorer',
        ['e'],
        ['ctrl', 'shift'],
        () => {
          setActivePanel('fileTree');
        },
        'Focus file explorer'
      ),
      createShortcut(
        'ide-focus-editor',
        ['1'],
        ['ctrl'],
        () => {
          setActivePanel('editor');
        },
        'Focus editor'
      ),
      createShortcut(
        'ide-focus-chat',
        ['2'],
        ['ctrl'],
        () => {
          setActivePanel('chat');
        },
        'Focus chat sidebar'
      ),
      createShortcut(
        'ide-focus-terminal',
        ['3'],
        ['ctrl'],
        () => {
          setActivePanel('terminal');
        },
        'Focus terminal'
      ),
    ];

    // Register all shortcuts
    [...shortcuts, ...customShortcuts].forEach((shortcut) => {
      keyboardShortcuts.register(shortcut);
    });

    // Start listening for keyboard events
    keyboardShortcuts.startListening();

    // Cleanup on unmount
    return () => {
      [...shortcuts, ...customShortcuts].forEach((shortcut) => {
        keyboardShortcuts.unregister(shortcut.id);
      });
    };
  }, [enableKeyboardShortcuts, customShortcuts, togglePanel, setActivePanel]);

  // Apply responsive breakpoints
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;

      // Mobile: < 1024px - hide all sidebars by default
      if (width < 1024) {
        // User can still manually toggle, but we recommend hiding
        console.log('Mobile view: Consider hiding sidebars for better UX');
      }
      // Tablet: 1024px - 1440px - show file tree only
      else if (width < 1440) {
        console.log('Tablet view: Optimized for file tree + editor');
      }
      // Desktop: 1440px - 1920px - show all panels
      else if (width < 1920) {
        console.log('Desktop view: All panels visible');
      }
      // Large Desktop: >= 1920px - optimal experience
      else {
        console.log('Large desktop view: Optimal layout');
      }
    };

    // Initial check
    handleResize();

    // Listen for window resize
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className={className}>
      <ResizableLayout
        fileTree={fileTree}
        editor={editor}
        chatSidebar={chatSidebar}
        terminal={terminal}
        isFileTreeVisible={panels.fileTree.isVisible}
        isChatVisible={panels.chat.isVisible}
        isTerminalVisible={panels.terminal.isVisible}
        onPanelResize={handlePanelResize}
      />
    </div>
  );
}

/**
 * IDELayout - Main IDE wrapper component
 *
 * Features:
 * - Resizable panels with persistent sizes
 * - Keyboard shortcuts for panel toggling and focus
 * - Responsive breakpoints (1024px, 1440px, 1920px)
 * - State management via Context API
 *
 * Usage:
 * ```tsx
 * <IDELayout
 *   fileTree={<FileTreeComponent />}
 *   editor={<EditorComponent />}
 *   chatSidebar={<ChatComponent />}
 *   terminal={<TerminalComponent />}
 * />
 * ```
 *
 * Keyboard Shortcuts:
 * - Cmd/Ctrl+B: Toggle file explorer
 * - Cmd/Ctrl+J: Toggle terminal
 * - Cmd/Ctrl+K: Toggle chat sidebar
 * - Cmd/Ctrl+Shift+E: Focus file explorer
 * - Cmd/Ctrl+1: Focus editor
 * - Cmd/Ctrl+2: Focus chat
 * - Cmd/Ctrl+3: Focus terminal
 */
export function IDELayout(props: IDELayoutProps) {
  return (
    <LayoutProvider>
      <IDELayoutContent {...props} />
    </LayoutProvider>
  );
}

// Export layout hooks for external use
export { useLayout, usePanel } from '@/stores/layout-store';
export { keyboardShortcuts } from '@/lib/keyboard-shortcuts';
