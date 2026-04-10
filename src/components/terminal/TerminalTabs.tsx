import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Plus, X, Terminal as TerminalIcon } from 'lucide-react';
import { IDETerminal, type IDETerminalRef } from './IDETerminal';
import { PTYClient, createPTYClient, getDefaultPTYConfig } from '../../lib/terminal/pty-client';
import type { Terminal } from '@xterm/xterm';

export interface TerminalTab {
  id: string;
  name: string;
  cwd?: string;
  isActive: boolean;
  hasRunningProcess?: boolean;
  ptyClient?: PTYClient;
}

export interface TerminalTabsProps {
  /**
   * Initial working directory for new terminals
   */
  initialCwd?: string;

  /**
   * Terminal theme
   */
  theme?: 'dark' | 'light';

  /**
   * Maximum number of tabs
   */
  maxTabs?: number;

  /**
   * Callback when tabs change
   */
  onTabsChange?: (tabs: TerminalTab[]) => void;

  /**
   * Class name for container
   */
  className?: string;
}

/**
 * Terminal Tabs Component
 * Manages multiple terminal instances with tab interface
 */
export const TerminalTabs: React.FC<TerminalTabsProps> = ({
  initialCwd = '/mnt/d/NCO-Dashboard',
  theme = 'dark',
  maxTabs = 10,
  onTabsChange,
  className = '',
}) => {
  const [tabs, setTabs] = useState<TerminalTab[]>([
    {
      id: '1',
      name: 'Terminal 1',
      cwd: initialCwd,
      isActive: true,
      hasRunningProcess: false,
    },
  ]);

  const [tabCounter, setTabCounter] = useState(2);
  const terminalRefs = useRef<Map<string, Terminal>>(new Map());
  const ptyClientsRef = useRef<Map<string, PTYClient>>(new Map());

  /**
   * Notify parent of tab changes
   */
  useEffect(() => {
    onTabsChange?.(tabs);
  }, [tabs, onTabsChange]);

  /**
   * Create new terminal tab
   */
  const createTab = useCallback(() => {
    if (tabs.length >= maxTabs) {
      // [REMOVED] console.warn(`[TerminalTabs] Maximum of ${maxTabs} tabs reached`);
      return;
    }

    const newTab: TerminalTab = {
      id: String(tabCounter),
      name: `Terminal ${tabCounter}`,
      cwd: initialCwd,
      isActive: false,
      hasRunningProcess: false,
    };

    setTabs(prev => prev.map(tab => ({ ...tab, isActive: false })).concat({ ...newTab, isActive: true }));
    setTabCounter(prev => prev + 1);
  }, [tabs.length, maxTabs, tabCounter, initialCwd]);

  /**
   * Close terminal tab
   */
  const closeTab = useCallback((tabId: string, force: boolean = false) => {
    const tab = tabs.find(t => t.id === tabId);

    // Confirm if process is running
    if (!force && tab?.hasRunningProcess) {
      const confirmed = window.confirm(
        `Terminal "${tab.name}" has a running process. Are you sure you want to close it?`
      );
      if (!confirmed) return;
    }

    // Clean up PTY client
    const ptyClient = ptyClientsRef.current.get(tabId);
    if (ptyClient) {
      ptyClient.destroySession();
      ptyClient.disconnect();
      ptyClientsRef.current.delete(tabId);
    }

    // Clean up terminal reference
    terminalRefs.current.delete(tabId);

    // Remove tab
    setTabs(prev => {
      const filtered = prev.filter(t => t.id !== tabId);

      // If closing active tab, activate another
      if (tab?.isActive && filtered.length > 0) {
        const index = prev.findIndex(t => t.id === tabId);
        const nextIndex = Math.min(index, filtered.length - 1);
        filtered[nextIndex].isActive = true;
      }

      // If no tabs left, create a new one
      if (filtered.length === 0) {
        return [{
          id: String(tabCounter),
          name: `Terminal ${tabCounter}`,
          cwd: initialCwd,
          isActive: true,
          hasRunningProcess: false,
        }];
      }

      return filtered;
    });
  }, [tabs, tabCounter, initialCwd]);

  /**
   * Switch to tab
   */
  const switchTab = useCallback((tabId: string) => {
    setTabs(prev => prev.map(tab => ({
      ...tab,
      isActive: tab.id === tabId,
    })));
  }, []);

  /**
   * Rename tab
   */
  const renameTab = useCallback((tabId: string, newName: string) => {
    setTabs(prev => prev.map(tab =>
      tab.id === tabId ? { ...tab, name: newName } : tab
    ));
  }, []);

  /**
   * Handle terminal ready
   */
  const handleTerminalReady = useCallback((tabId: string, terminal: Terminal) => {
    terminalRefs.current.set(tabId, terminal);

    // Create PTY client for this terminal
    const config = getDefaultPTYConfig();
    const ptyClient = createPTYClient(config);

    // Setup event handlers
    ptyClient.on('connected', () => {
      // [REMOVED] console.log(`[TerminalTabs] PTY connected for tab ${tabId}`);
      terminal.writeln('\x1b[32mConnected to terminal server\x1b[0m');

      // Create session
      const tab = tabs.find(t => t.id === tabId);
      ptyClient.createSession({ cwd: tab?.cwd || initialCwd });
    });

    ptyClient.on('data', (data: string) => {
      terminal.write(data);
    });

    ptyClient.on('disconnected', () => {
      // [REMOVED] console.log(`[TerminalTabs] PTY disconnected for tab ${tabId}`);
      terminal.writeln('\r\n\x1b[31mDisconnected from terminal server\x1b[0m');
    });

    ptyClient.on('error', (error: any) => {
      // [REMOVED] console.error(`[TerminalTabs] PTY error for tab ${tabId}:`, error);
      terminal.writeln(`\r\n\x1b[31mError: ${error.message || 'Connection error'}\x1b[0m`);
    });

    ptyClient.on('reconnecting', (data: any) => {
      // [REMOVED] console.log(`[TerminalTabs] PTY reconnecting for tab ${tabId}:`, data);
      terminal.writeln(`\r\n\x1b[33mReconnecting (attempt ${data.attempt})...\x1b[0m`);
    });

    // Store PTY client
    ptyClientsRef.current.set(tabId, ptyClient);

    // Connect
    ptyClient.connect();
  }, [tabs, initialCwd]);

  /**
   * Handle terminal command
   */
  const handleCommand = useCallback((tabId: string, data: string) => {
    const ptyClient = ptyClientsRef.current.get(tabId);
    if (ptyClient && ptyClient.isConnected()) {
      ptyClient.sendData(data);
    }
  }, []);

  /**
   * Handle terminal resize
   */
  const handleResize = useCallback((tabId: string, cols: number, rows: number) => {
    const ptyClient = ptyClientsRef.current.get(tabId);
    if (ptyClient && ptyClient.isConnected()) {
      ptyClient.resize(cols, rows);
    }
  }, []);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      // Disconnect all PTY clients
      ptyClientsRef.current.forEach(ptyClient => {
        ptyClient.destroySession();
        ptyClient.disconnect();
      });
      ptyClientsRef.current.clear();
      terminalRefs.current.clear();
    };
  }, []);

  const activeTab = tabs.find(tab => tab.isActive);

  return (
    <div className={`flex flex-col h-full bg-background ${className}`}>
      {/* Tab Bar */}
      <div className="flex items-center bg-card border-b border-border overflow-x-auto flex-shrink-0">
        {/* Tab List */}
        <div className="flex items-center flex-1 min-w-0">
          {tabs.map(tab => (
            <div
              key={tab.id}
              className={`
                flex items-center gap-2 px-4 py-2 border-r border-border cursor-pointer
                transition-colors min-w-0 max-w-xs group
                ${tab.isActive
                  ? 'bg-background text-white'
                  : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-gray-300'
                }
              `}
              onClick={() => switchTab(tab.id)}
            >
              <TerminalIcon className="w-4 h-4 flex-shrink-0" />
              <span className="text-sm truncate flex-1 min-w-0">
                {tab.name}
              </span>
              {tab.hasRunningProcess && (
                <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0" title="Process running" />
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-gray-600 rounded transition-opacity flex-shrink-0"
                title="Close terminal"
                aria-label={`Close terminal ${tab.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* New Tab Button */}
        <button
          onClick={createTab}
          disabled={tabs.length >= maxTabs}
          className={`
            px-3 py-2 flex items-center gap-1 border-l border-border
            ${tabs.length >= maxTabs
              ? 'text-gray-600 cursor-not-allowed'
              : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }
          `}
          title={tabs.length >= maxTabs ? `Maximum ${maxTabs} tabs` : 'New terminal'}
          aria-label="Create new terminal tab"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Terminal Content */}
      <div className="flex-1 relative overflow-hidden">
        {tabs.map(tab => (
          <div
            key={tab.id}
            className={`absolute inset-0 ${tab.isActive ? 'block' : 'hidden'}`}
          >
            <IDETerminal
              theme={theme}
              initialCwd={tab.cwd}
              onCommand={(data) => handleCommand(tab.id, data)}
              onReady={(terminal) => handleTerminalReady(tab.id, terminal)}
              onResize={(cols, rows) => handleResize(tab.id, cols, rows)}
            />
          </div>
        ))}
      </div>

      {/* Status Bar */}
      <div className="bg-card px-4 py-1 text-xs text-gray-400 border-t border-border flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <span>{activeTab?.name || 'No terminal'}</span>
          {activeTab?.cwd && (
            <span className="text-gray-500">{activeTab.cwd}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span>{tabs.length} / {maxTabs} tabs</span>
        </div>
      </div>
    </div>
  );
};

export default TerminalTabs;
