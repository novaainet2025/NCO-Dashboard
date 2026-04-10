/**
import { Command, Component, Container, Send, Store, Terminal } from 'lucide-react';

 * useTerminalConnection - Terminal WebSocket connection hook
 *
 * Extracted from FileTreePage God Component to manage:
 * - XTerm.js terminal initialization
 * - WebSocket connection lifecycle
 * - Terminal resize handling
 * - Command sending
 *
 * Uses callback ref pattern for reliable DOM mounting detection
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { loadXterm } from '@/components/terminal/xterm-loader';
import type { Terminal } from '@xterm/xterm';
import type { FitAddon } from '@xterm/addon-fit';

export interface TerminalInstance {
  term: Terminal;
  fitAddon: FitAddon;
  ws: WebSocket | null;
}

export interface TerminalState {
  showTerminal: boolean;
  terminalHeight: number;
  terminalConnected: boolean;
  isTerminalDragOver: boolean;
}

export interface TerminalActions {
  setShowTerminal: (show: boolean) => void;
  setTerminalHeight: (height: number) => void;
  setIsTerminalDragOver: (over: boolean) => void;
  toggleTerminal: () => void;
  sendCommand: (command: string) => void;
  handleTerminalResize: (e: React.MouseEvent) => void;
}

export interface UseTerminalConnectionOptions {
  rootPath: string;
}

export interface UseTerminalConnectionReturn extends TerminalState, TerminalActions {
  terminalInstanceRef: React.RefObject<TerminalInstance | null>;
  terminalContainerRef: (node: HTMLDivElement | null) => void;
}

export function useTerminalConnection(options: UseTerminalConnectionOptions): UseTerminalConnectionReturn {
  const { rootPath } = options;

  // Terminal state
  const [showTerminal, setShowTerminal] = useState(true);
  const [terminalHeight, setTerminalHeight] = useState(200);
  const [terminalConnected, setTerminalConnected] = useState(false);
  const [isTerminalDragOver, setIsTerminalDragOver] = useState(false);

  // Refs
  const terminalInstanceRef = useRef<TerminalInstance | null>(null);
  const containerNodeRef = useRef<HTMLDivElement | null>(null);
  const isResizingRef = useRef(false);
  const initializingRef = useRef(false);
  const cleanupFnRef = useRef<(() => void) | null>(null);

  /**
   * Toggle terminal visibility
   */
  const toggleTerminal = useCallback(() => {
    setShowTerminal(prev => !prev);
  }, []);

  /**
   * Send command to terminal
   */
  const sendCommand = useCallback((command: string) => {
    if (terminalInstanceRef.current?.ws?.readyState === WebSocket.OPEN) {
      terminalInstanceRef.current.ws.send(command);
    }
  }, []);

  /**
   * Handle terminal resize via drag
   */
  const handleTerminalResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;

    const startY = e.clientY;
    const startHeight = terminalHeight;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingRef.current) return;
      const delta = startY - moveEvent.clientY;
      const newHeight = Math.max(100, Math.min(600, startHeight + delta));
      setTerminalHeight(newHeight);
    };

    const onMouseUp = () => {
      isResizingRef.current = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [terminalHeight]);

  /**
   * Cleanup terminal instance
   */
  const cleanupTerminal = useCallback(() => {
    // [REMOVED] console.log('[Terminal] Cleanup called');

    if (cleanupFnRef.current) {
      cleanupFnRef.current();
      cleanupFnRef.current = null;
    }

    if (terminalInstanceRef.current) {
      const { term, ws } = terminalInstanceRef.current;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
      term.dispose();
      terminalInstanceRef.current = null;
      setTerminalConnected(false);
    }

    initializingRef.current = false;
  }, []);

  /**
   * Initialize terminal in the given container
   */
  const initializeTerminal = useCallback((container: HTMLDivElement) => {
    if (initializingRef.current || terminalInstanceRef.current) {
      // [REMOVED] console.log('[Terminal] Already initialized or initializing');
      return;
    }

    // [REMOVED] console.log('[Terminal] Initializing terminal in container...');
    initializingRef.current = true;

    let cleanedUp = false;
    let resizeObserver: ResizeObserver | null = null;

    // Store cleanup function
    cleanupFnRef.current = () => {
      cleanedUp = true;
      resizeObserver?.disconnect();
    };

    loadXterm().then(({ Terminal: XTerminal, FitAddon }) => {
      if (cleanedUp) {
        // [REMOVED] console.log('[Terminal] Aborted - cleanup was called');
        initializingRef.current = false;
        return;
      }

      // Verify container is still in DOM
      if (!container.isConnected) {
        // [REMOVED] console.log('[Terminal] Container no longer in DOM');
        initializingRef.current = false;
        return;
      }

      const term = new XTerminal({
        cursorBlink: true,
        fontSize: 13,
        fontFamily: 'Consolas, "Courier New", monospace',
        theme: {
          background: '#1a1a1a',
          foreground: '#ffffff',
          cursor: '#ffffff',
        },
        cols: 80,
        rows: 24,
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(container);

      // Delay fit to ensure container dimensions are ready
      setTimeout(() => {
        if (cleanedUp) return;
        try {
          fitAddon.fit();
        } catch (e) {
          // [REMOVED] console.warn('[Terminal] Initial fit failed:', e);
        }
      }, 150);

      // Connect to WebSocket via Vite terminal plugin
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/terminal`;
      // [REMOVED] console.log('[Terminal] Connecting to:', wsUrl);
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (cleanedUp) {
          ws.close();
          return;
        }
        // [REMOVED] console.log('[Terminal] WebSocket connected');
        setTerminalConnected(true);
        term.write('\x1b[32mConnected to terminal\x1b[0m\r\n');
        // Navigate to current rootPath
        ws.send(`cd ${rootPath} && clear\n`);
      };

      ws.onmessage = (event) => {
        if (!cleanedUp) {
          term.write(event.data);
        }
      };

      ws.onclose = (event) => {
        // [REMOVED] console.log('[Terminal] WebSocket closed:', event.code, event.reason);
        if (!cleanedUp) {
          setTerminalConnected(false);
          term.write('\r\n\x1b[31mConnection closed\x1b[0m\r\n');
        }
      };

      ws.onerror = (error) => {
        // [REMOVED] console.error('[Terminal] WebSocket error:', error);
        if (!cleanedUp) {
          setTerminalConnected(false);
          term.write('\r\n\x1b[31mConnection error\x1b[0m\r\n');
        }
      };

      term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN && !cleanedUp) {
          ws.send(data);
        }
      });

      terminalInstanceRef.current = { term, fitAddon, ws };
      initializingRef.current = false;

      // Resize observer
      resizeObserver = new ResizeObserver(() => {
        setTimeout(() => {
          if (cleanedUp) return;
          try {
            fitAddon.fit();
          } catch (e) {
            // Ignore fit errors during resize
          }
        }, 50);
      });
      resizeObserver.observe(container);

      // [REMOVED] console.log('[Terminal] Initialization complete');
    }).catch(error => {
      // [REMOVED] console.error('[Terminal] Failed to load xterm:', error);
      initializingRef.current = false;
    });
  }, [rootPath]);

  /**
   * Callback ref for terminal container
   * This is called when the DOM element is mounted/unmounted
   */
  const terminalContainerRef = useCallback((node: HTMLDivElement | null) => {
    // [REMOVED] console.log('[Terminal] Callback ref called, node:', node ? 'present' : 'null', 'showTerminal:', showTerminal);

    // Store the node reference
    containerNodeRef.current = node;

    if (node && showTerminal) {
      // DOM mounted and terminal should be visible - initialize
      // Small delay to ensure DOM is fully ready
      setTimeout(() => {
        if (containerNodeRef.current === node && showTerminal && !terminalInstanceRef.current) {
          initializeTerminal(node);
        }
      }, 50);
    } else if (!node || !showTerminal) {
      // DOM unmounted or terminal hidden - cleanup
      cleanupTerminal();
    }
  }, [showTerminal, initializeTerminal, cleanupTerminal]);

  /**
   * Handle showTerminal changes when container already exists
   */
  useEffect(() => {
    if (showTerminal && containerNodeRef.current && !terminalInstanceRef.current && !initializingRef.current) {
      // Terminal became visible and container exists but no terminal instance
      // [REMOVED] console.log('[Terminal] showTerminal changed to true, re-initializing');
      initializeTerminal(containerNodeRef.current);
    } else if (!showTerminal) {
      // Terminal hidden - cleanup
      cleanupTerminal();
    }
  }, [showTerminal, initializeTerminal, cleanupTerminal]);

  /**
   * Refit terminal when height changes
   */
  useEffect(() => {
    if (terminalInstanceRef.current && showTerminal) {
      setTimeout(() => {
        try {
          terminalInstanceRef.current?.fitAddon.fit();
        } catch (e) {
          // Ignore fit errors
        }
      }, 100);
    }
  }, [terminalHeight, showTerminal]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      cleanupTerminal();
    };
  }, [cleanupTerminal]);

  return {
    // State
    showTerminal,
    terminalHeight,
    terminalConnected,
    isTerminalDragOver,
    // Actions
    setShowTerminal,
    setTerminalHeight,
    setIsTerminalDragOver,
    toggleTerminal,
    sendCommand,
    handleTerminalResize,
    // Refs
    terminalInstanceRef,
    terminalContainerRef,
  };
}
