/**
 * TerminalSidebar - Slide-out Terminal Component
 * Provides a side panel terminal interface similar to ChatSidebar
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Plus, Trash2, Terminal as TerminalIcon, Maximize2, Minimize2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import type { Terminal } from '@xterm/xterm';
import type { FitAddon } from '@xterm/addon-fit';
import { loadXterm } from './xterm-loader';

interface TerminalSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onWidthChange?: (width: number) => void;
  rightOffset?: number; // Offset from right edge (for stacking with chat sidebar)
}

interface TerminalTab {
  id: string;
  name: string;
  connected: boolean;
}

// Terminal instance management
const terminalInstances = new Map<string, { term: Terminal; fitAddon: FitAddon; ws: WebSocket | null }>();

const TerminalInstance: React.FC<{ tabId: string; isActive: boolean }> = ({ tabId, isActive }) => {
  const ref = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  useEffect(() => {
    const container = ref.current;
    if (!container || initialized.current) return;
    initialized.current = true;

    // Dynamically load xterm
    loadXterm().then(({ Terminal, FitAddon }) => {
      const term = new Terminal({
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

      // Delay fit to ensure container is ready
      setTimeout(() => {
        try {
          fitAddon.fit();
        } catch (e) {
          // [REMOVED] console.warn('Initial fit failed:', e);
        }
      }, 100);

      // Connect to WebSocket via Vite terminal plugin
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/terminal`;
      // [REMOVED] console.log('[TerminalSidebar] Connecting to:', wsUrl);
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        // [REMOVED] console.log('[TerminalSidebar] WebSocket connected');
        term.write('\x1b[32mConnected to terminal\x1b[0m\r\n');
        // Navigate to NCO-Dashboard directory
        ws.send('cd /mnt/d/NCO-Dashboard && clear\n');
      };

      ws.onmessage = (event) => {
        // Filter JSON control messages (e.g. initial 'connected' handshake from plugin)
        try {
          const msg = JSON.parse(event.data);
          if (msg && typeof msg === 'object' && msg.type) {
            // Control message — don't write to terminal
            return;
          }
        } catch {
          // Not JSON → plain PTY output, write to terminal
        }
        term.write(event.data);
      };

      ws.onclose = (event) => {
        // [REMOVED] console.log('[TerminalSidebar] WebSocket closed:', event.code, event.reason);
        term.write('\r\n\x1b[31mConnection closed\x1b[0m\r\n');
      };

      ws.onerror = (error) => {
        // [REMOVED] console.error('[TerminalSidebar] WebSocket error:', error);
        term.write('\r\n\x1b[31mConnection error\x1b[0m\r\n');
      };

      term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });

      terminalInstances.set(tabId, { term, fitAddon, ws });

      // Send resize to PTY when terminal dimensions change
      term.onResize(({ cols, rows }) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'resize', cols, rows }));
        }
      });

      // Resize observer — refit xterm to container, which triggers term.onResize
      const resizeObserver = new ResizeObserver(() => {
        setTimeout(() => {
          try {
            fitAddon.fit();
          } catch (e) {
            // Ignore fit errors during resize
          }
        }, 50);
      });
      resizeObserver.observe(container);

      // Cleanup function stored in a variable to be called on unmount
      const cleanup = () => {
        // [REMOVED] console.log('[TerminalSidebar] Cleanup for tab:', tabId);
        resizeObserver.disconnect();
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
        term.dispose();
        terminalInstances.delete(tabId);
        initialized.current = false;
      };

      // Store cleanup function reference
      (container as any).__cleanup = cleanup;
    }).catch(error => {
      // [REMOVED] console.error('[TerminalSidebar] Failed to load xterm:', error);
      initialized.current = false;
    });

    return () => {
      // Call cleanup if it was set
      if ((container as any).__cleanup) {
        (container as any).__cleanup();
      }
    };
  }, [tabId]);

  // Refit when becoming active
  useEffect(() => {
    if (isActive) {
      const instance = terminalInstances.get(tabId);
      if (instance) {
        setTimeout(() => {
          try {
            instance.fitAddon.fit();
            instance.term.focus();
          } catch (e) {
            // Ignore fit errors
          }
        }, 100);
      }
    }
  }, [isActive, tabId]);

  return (
    <div
      ref={ref}
      className={`w-full h-full ${isActive ? 'block' : 'hidden'}`}
      style={{ minHeight: '300px' }}
    />
  );
};

export default function TerminalSidebar({ isOpen, onClose, onWidthChange, rightOffset = 0 }: TerminalSidebarProps) {
  const [sidebarWidth, setSidebarWidth] = useState(480); // Default width
  const [isResizing, setIsResizing] = useState(false);
  const [tabs, setTabs] = useState<TerminalTab[]>([{ id: nanoid(), name: 'Terminal 1', connected: true }]);
  const [activeTabId, setActiveTabId] = useState<string>(tabs[0].id);
  const [isMaximized, setIsMaximized] = useState(false);

  // Load persisted state from localStorage
  useEffect(() => {
    const savedWidth = localStorage.getItem('terminal_sidebar_width');
    if (savedWidth) {
      const width = parseInt(savedWidth);
      if (width >= 320 && width <= 1200) {
        setSidebarWidth(width);
      }
    }
  }, []);

  // Save sidebar width to localStorage and notify parent
  useEffect(() => {
    localStorage.setItem('terminal_sidebar_width', sidebarWidth.toString());
    onWidthChange?.(sidebarWidth);
  }, [sidebarWidth, onWidthChange]);

  // Handle resize
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.classList.add('resizing');
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = window.innerWidth - e.clientX;
      // Min width: 320px, Max width: 1200px
      if (newWidth >= 320 && newWidth <= 1200) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        document.body.classList.remove('resizing');
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Add new terminal tab
  const addTab = useCallback(() => {
    const newTab: TerminalTab = {
      id: nanoid(),
      name: `Terminal ${tabs.length + 1}`,
      connected: true,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  }, [tabs.length]);

  // Close terminal tab
  const closeTab = useCallback((tabId: string) => {
    // Clean up terminal instance
    const instance = terminalInstances.get(tabId);
    if (instance) {
      instance.ws?.close();
      instance.term.dispose();
      terminalInstances.delete(tabId);
    }

    setTabs((prev) => {
      const newTabs = prev.filter((t) => t.id !== tabId);
      // If closing active tab, switch to another tab
      if (activeTabId === tabId && newTabs.length > 0) {
        setActiveTabId(newTabs[newTabs.length - 1].id);
      }
      // If no tabs left, create a new one
      if (newTabs.length === 0) {
        const newTab: TerminalTab = { id: nanoid(), name: 'Terminal 1', connected: true };
        setActiveTabId(newTab.id);
        return [newTab];
      }
      return newTabs;
    });
  }, [activeTabId]);

  // Clear all terminals
  const handleClearAll = useCallback(() => {
    if (!confirm('Close all terminal sessions?')) return;

    // Clean up all terminal instances
    tabs.forEach((tab) => {
      const instance = terminalInstances.get(tab.id);
      if (instance) {
        instance.ws?.close();
        instance.term.dispose();
        terminalInstances.delete(tab.id);
      }
    });

    // Create a fresh terminal
    const newTab: TerminalTab = { id: nanoid(), name: 'Terminal 1', connected: true };
    setTabs([newTab]);
    setActiveTabId(newTab.id);
  }, [tabs]);

  // Toggle maximize
  const toggleMaximize = useCallback(() => {
    setIsMaximized((prev) => !prev);
  }, []);

  if (!isOpen) return null;

  const effectiveWidth = isMaximized ? window.innerWidth - 64 - rightOffset : sidebarWidth; // 64px for collapsed sidebar

  return (
    <div
      className="nco-sidebar-right bg-background border-border"
      style={{ width: `${effectiveWidth}px`, right: `${rightOffset}px` }}
    >
      {/* Resize handle */}
      {!isMaximized && (
        <div
          className={`resize-handle resize-handle-left ${isResizing ? 'active' : ''}`}
          onMouseDown={handleMouseDown}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <TerminalIcon className="h-5 w-5 text-green-500" />
          <h2 className="font-semibold text-white text-sm">Terminal</h2>
          <span className="text-xs text-gray-400">({tabs.length} sessions)</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={addTab}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400 hover:text-white"
            title="New terminal"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={toggleMaximize}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400 hover:text-white"
            title={isMaximized ? 'Restore' : 'Maximize'}
          >
            {isMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            onClick={handleClearAll}
            className="p-1.5 hover:bg-red-900/50 text-gray-400 hover:text-red-400 rounded transition-colors"
            title="Clear all terminals"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400 hover:text-white"
            aria-label="Close terminal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-border bg-card/50 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm cursor-pointer transition-colors group ${
              activeTabId === tab.id
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
            }`}
            onClick={() => setActiveTabId(tab.id)}
          >
            <span className={`h-2 w-2 rounded-full ${tab.connected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="truncate max-w-[100px]">{tab.name}</span>
            {tabs.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Terminal Content */}
      <div className="flex-1 bg-[#1a1a1a] overflow-hidden">
        {tabs.map((tab) => (
          <TerminalInstance key={tab.id} tabId={tab.id} isActive={activeTabId === tab.id} />
        ))}
      </div>

      {/* Footer */}
      <div className="px-3 py-1.5 border-t border-border bg-card text-xs text-gray-500">
        <div className="flex items-center justify-between">
          <span>NCO Terminal • Press Ctrl+C to cancel</span>
          <span className="text-green-500">● Connected to WSL</span>
        </div>
      </div>
    </div>
  );
}
