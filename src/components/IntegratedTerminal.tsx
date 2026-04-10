import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Plus } from 'lucide-react';
import type { Terminal } from '@xterm/xterm';
import type { FitAddon } from '@xterm/addon-fit';
import { loadXterm } from './terminal/xterm-loader';

import { componentLogger } from '@/lib/logger';
interface TerminalTab {
  id: string;
  title: string;
  term: Terminal;
  fitAddon: FitAddon;
  ws: WebSocket;
}

interface IntegratedTerminalProps {
  workspaceDir?: string;
}

export const IntegratedTerminal: React.FC<IntegratedTerminalProps> = ({
  workspaceDir = '/opt/neural-cli-orchestrator'
}) => {
  const [tabs, setTabs] = useState<TerminalTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const terminalRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const createTerminal = useCallback(() => {
    const id = `term-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const title = `Terminal ${tabs.length + 1}`;

    // Terminal will be initialized when the div is available
    setTabs(prev => [...prev, {
      id,
      title,
      term: null as any,
      fitAddon: null as any,
      ws: null as any
    }]);
    setActiveTabId(id);
  }, [tabs.length]);

  const closeTerminal = useCallback((id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();

    const tab = tabs.find(t => t.id === id);
    if (tab) {
      tab.ws?.close();
      tab.term?.dispose();
    }

    setTabs(prev => {
      const newTabs = prev.filter(t => t.id !== id);
      if (activeTabId === id && newTabs.length > 0) {
        setActiveTabId(newTabs[0].id);
      } else if (newTabs.length === 0) {
        setActiveTabId(null);
      }
      return newTabs;
    });
  }, [tabs, activeTabId]);

  const initializeTerminal = useCallback((id: string, container: HTMLDivElement) => {
    if (!container) return;

    // Dynamically load xterm
    loadXterm().then(({ Terminal, FitAddon }) => {
      const term = new Terminal({
        cursorBlink: true,
        fontSize: 13,
        fontFamily: 'Consolas, "Courier New", monospace',
        theme: {
          background: '#1e1e1e',
          foreground: '#d4d4d4',
          cursor: '#ffffff',
          selectionBackground: 'rgba(255, 255, 255, 0.3)',
        },
        cols: 80,
        rows: 24,
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(container);
      fitAddon.fit();

      // Connect to WebSocket (terminal endpoint)
      const ws = new WebSocket(`ws://${window.location.host}/ws/terminal`);

      ws.onopen = () => {
        term.write(`\x1b[32mConnected to terminal\x1b[0m\r\n`);
        // Auto-navigate to workspace directory
        if (workspaceDir) {
          term.write(`\x1b[36mcd ${workspaceDir}\x1b[0m\r\n`);
          ws.send(`cd ${workspaceDir}\n`);
        }
      };

      ws.onmessage = (event) => {
        term.write(event.data);
      };

      ws.onclose = () => {
        term.write('\r\n\x1b[31mConnection closed\x1b[0m\r\n');
      };

      ws.onerror = (error) => {
        term.write('\r\n\x1b[31mWebSocket error\x1b[0m\r\n');
        componentLogger.error('WebSocket error:', error);
      };

      term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });

      // Update tab with initialized terminal
      setTabs(prev => prev.map(tab =>
        tab.id === id ? { ...tab, term, fitAddon, ws } : tab
      ));

      // Resize observer for fitting terminal
      const resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit();
        } catch (e) {
          componentLogger.warn('Terminal fit error:', e);
        }
      });
      resizeObserver.observe(container);

      // Store cleanup
      (container as any).__cleanup = () => {
        resizeObserver.disconnect();
        ws.close();
        term.dispose();
      };
    }).catch(error => {
      componentLogger.error('[IntegratedTerminal] Failed to load xterm:', error);
    });

    return () => {
      if ((container as any).__cleanup) {
        (container as any).__cleanup();
      }
    };
  }, [workspaceDir]);

  // Create first terminal on mount
  useEffect(() => {
    if (tabs.length === 0) {
      createTerminal();
    }
  }, []);  

  // Initialize terminal when div ref is set
  useEffect(() => {
    tabs.forEach(tab => {
      if (!tab.term && terminalRefs.current.has(tab.id)) {
        const container = terminalRefs.current.get(tab.id);
        if (container && !container.hasChildNodes()) {
          initializeTerminal(tab.id, container);
        }
      }
    });
  }, [tabs, initializeTerminal]);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Tab Bar */}
      <div className="flex items-center bg-card border-b border-border flex-shrink-0">
        <div className="flex items-center overflow-x-auto flex-1">
          {tabs.map(tab => (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={`
                flex items-center gap-2 px-3 py-1.5 cursor-pointer border-r border-border
                ${activeTabId === tab.id
                  ? 'bg-background text-white'
                  : 'bg-card text-gray-400 hover:bg-gray-700'
                }
              `}
            >
              <span className="text-xs font-mono">{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  onClick={(e) => closeTerminal(tab.id, e)}
                  className="hover:bg-gray-600 rounded p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          onClick={createTerminal}
          className="p-2 hover:bg-gray-700 text-gray-400 hover:text-white border-l border-border"
          title="New Terminal"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Terminal Content */}
      <div className="flex-1 relative overflow-hidden">
        {tabs.map(tab => (
          <div
            key={tab.id}
            ref={(el) => {
              if (el) terminalRefs.current.set(tab.id, el);
            }}
            className="absolute inset-0"
            style={{
              display: activeTabId === tab.id ? 'block' : 'none'
            }}
          />
        ))}
        {tabs.length === 0 && (
          <div className="flex items-center justify-center h-full text-gray-500">
            No terminals. Click + to create one.
          </div>
        )}
      </div>
    </div>
  );
};
