import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { Terminal, ITheme } from '@xterm/xterm';
import type { FitAddon } from '@xterm/addon-fit';
import type { WebLinksAddon } from '@xterm/addon-web-links';
import { getTerminalConfig } from '../../lib/terminal/terminal-theme';
import { loadXterm } from './xterm-loader';

import { componentLogger } from '@/lib/logger';
export interface IDETerminalProps {
  /**
   * Callback when user types in terminal
   */
  onCommand?: (data: string) => void;

  /**
   * Initial working directory
   */
  initialCwd?: string;

  /**
   * Terminal theme (dark or light)
   */
  theme?: 'dark' | 'light' | ITheme;

  /**
   * Font size override
   */
  fontSize?: number;

  /**
   * Font family override
   */
  fontFamily?: string;

  /**
   * Enable/disable cursor blink
   */
  cursorBlink?: boolean;

  /**
   * Cursor style
   */
  cursorStyle?: 'block' | 'underline' | 'bar';

  /**
   * Callback when terminal is ready
   */
  onReady?: (terminal: Terminal) => void;

  /**
   * Callback when terminal is resized
   */
  onResize?: (cols: number, rows: number) => void;

  /**
   * Class name for container
   */
  className?: string;
}

/**
 * IDE Terminal Component
 * Integrated xterm terminal with fit addon and web links support
 */
export const IDETerminal: React.FC<IDETerminalProps> = ({
  onCommand,
  initialCwd,
  theme = 'dark',
  fontSize,
  fontFamily,
  cursorBlink,
  cursorStyle,
  onReady,
  onResize,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const webLinksAddonRef = useRef<WebLinksAddon | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const [isReady, setIsReady] = useState(false);

  /**
   * Initialize terminal
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || terminalRef.current) return;

    // Get theme configuration
    const themeConfig = typeof theme === 'string'
      ? getTerminalConfig(theme === 'dark')
      : {
          theme,
          fontFamily: fontFamily || 'monospace',
          fontSize: fontSize || 14,
          cursorBlink: true,
          cursorStyle: 'block' as const,
        };

    // Dynamically load xterm
    loadXterm().then(({ Terminal, FitAddon, WebLinksAddon }) => {
      // Create terminal instance
      const terminal = new Terminal({
        cursorBlink: cursorBlink !== undefined ? cursorBlink : themeConfig.cursorBlink,
        cursorStyle: cursorStyle || themeConfig.cursorStyle,
        fontSize: fontSize || themeConfig.fontSize,
        fontFamily: fontFamily || themeConfig.fontFamily,
        theme: typeof theme === 'string' ? themeConfig.theme : theme,
        allowProposedApi: true,
        scrollback: 10000,
        tabStopWidth: 4,
        convertEol: true,
      });

      // Create and load fit addon
      const fitAddon = new FitAddon();
      terminal.loadAddon(fitAddon);

      // Create and load web links addon
      const webLinksAddon = new WebLinksAddon();
      terminal.loadAddon(webLinksAddon);

      // Open terminal in container
      terminal.open(container);

      // Store references
      terminalRef.current = terminal;
      fitAddonRef.current = fitAddon;
      webLinksAddonRef.current = webLinksAddon;

      // Initial fit with delay to ensure container is ready
      setTimeout(() => {
        try {
          fitAddon.fit();
          const { cols, rows } = terminal;
          onResize?.(cols, rows);
        } catch (error) {
          // [REMOVED] componentLogger.warn('[IDETerminal] Initial fit failed:', error);
        }
      }, 50);

      // Handle user input
      if (onCommand) {
        terminal.onData(onCommand);
      }

      // Write initial message
      if (initialCwd) {
        terminal.writeln(`\x1b[90m# Working directory: ${initialCwd}\x1b[0m`);
      }

      // Mark as ready and notify parent
      setIsReady(true);
      onReady?.(terminal);
    }).catch(error => {
      // [REMOVED] componentLogger.error('[IDETerminal] Failed to load xterm:', error);
    });

    // Cleanup
    return () => {
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current = null;
      }

      if (terminalRef.current) {
        terminalRef.current.dispose();
        terminalRef.current = null;
      }
      fitAddonRef.current = null;
      webLinksAddonRef.current = null;
      setIsReady(false);
    };
  }, []); // Only run once on mount

  /**
   * Update theme when changed
   */
  useEffect(() => {
    if (!terminalRef.current || !isReady) return;

    const terminal = terminalRef.current;
    const themeConfig = typeof theme === 'string'
      ? getTerminalConfig(theme === 'dark')
      : { theme };

    terminal.options.theme = typeof theme === 'string' ? themeConfig.theme : theme;
  }, [theme, isReady]);

  /**
   * Update font settings when changed
   */
  useEffect(() => {
    if (!terminalRef.current || !isReady) return;

    const terminal = terminalRef.current;

    if (fontSize !== undefined) {
      terminal.options.fontSize = fontSize;
    }

    if (fontFamily !== undefined) {
      terminal.options.fontFamily = fontFamily;
    }

    // Re-fit after font changes
    setTimeout(() => {
      try {
        fitAddonRef.current?.fit();
      } catch (error) {
        // [REMOVED] componentLogger.warn('[IDETerminal] Fit after font change failed:', error);
      }
    }, 50);
  }, [fontSize, fontFamily, isReady]);

  /**
   * Setup resize observer
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !fitAddonRef.current || !terminalRef.current) return;

    const fitAddon = fitAddonRef.current;
    const terminal = terminalRef.current;

    // Create resize observer
    const resizeObserver = new ResizeObserver(() => {
      // Debounce resize
      setTimeout(() => {
        try {
          fitAddon.fit();
          const { cols, rows } = terminal;
          onResize?.(cols, rows);
        } catch (error) {
          // Ignore fit errors during resize
          componentLogger.debug('[IDETerminal] Resize fit error:', error);
        }
      }, 100);
    });

    resizeObserver.observe(container);
    resizeObserverRef.current = resizeObserver;

    return () => {
      resizeObserver.disconnect();
      resizeObserverRef.current = null;
    };
  }, [isReady, onResize]);

  /**
   * Public methods exposed via ref
   */
  const clear = useCallback(() => {
    if (terminalRef.current) {
      terminalRef.current.clear();
    }
  }, []);

  const reset = useCallback(() => {
    if (terminalRef.current) {
      terminalRef.current.reset();
    }
  }, []);

  const write = useCallback((data: string) => {
    if (terminalRef.current) {
      terminalRef.current.write(data);
    }
  }, []);

  const writeln = useCallback((data: string) => {
    if (terminalRef.current) {
      terminalRef.current.writeln(data);
    }
  }, []);

  const focus = useCallback(() => {
    if (terminalRef.current) {
      terminalRef.current.focus();
    }
  }, []);

  const fit = useCallback(() => {
    if (fitAddonRef.current) {
      try {
        fitAddonRef.current.fit();
        if (terminalRef.current && onResize) {
          const { cols, rows } = terminalRef.current;
          onResize(cols, rows);
        }
      } catch (error) {
        // [REMOVED] componentLogger.warn('[IDETerminal] Manual fit failed:', error);
      }
    }
  }, [onResize]);

  const selectAll = useCallback(() => {
    if (terminalRef.current) {
      terminalRef.current.selectAll();
    }
  }, []);

  const getTerminal = useCallback(() => {
    return terminalRef.current;
  }, []);

  // Note: Methods are exposed via callbacks for parent components
  // Parent can access terminal instance via onReady callback

  return (
    <div
      ref={containerRef}
      className={`w-full h-full overflow-hidden ${className}`}
      style={{ minHeight: '100px' }}
    />
  );
};

/**
 * Terminal methods interface for ref
 */
export interface IDETerminalRef {
  clear: () => void;
  reset: () => void;
  write: (data: string) => void;
  writeln: (data: string) => void;
  focus: () => void;
  fit: () => void;
  selectAll: () => void;
  getTerminal: () => Terminal | null;
}

export default IDETerminal;
