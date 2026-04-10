/**
 * OutputPanel Component
 *
 * Displays real-time logs from AI agents and terminal outputs
 * Features:
 * - Multi-channel support (AI, Terminal, Git, etc.)
 * - Real-time log streaming via SSE
 * - ANSI color code support
 * - Log level filtering (info, warn, error)
 * - Search functionality
 * - Export to file
 * - Virtual scrolling for performance
 * - Resizable panel
 */

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Terminal,
  Bot,
  GitBranch,
  Filter,
  Search,
  Download,
  X,
  Trash2,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Settings
} from 'lucide-react';
import { List, useListRef } from 'react-window';
import type { RowComponentProps, ListImperativeAPI } from 'react-window';

// Log entry interface
interface LogEntry {
  id: string;
  timestamp: number;
  channel: LogChannel;
  level: LogLevel;
  message: string;
  rawMessage?: string; // Original message with ANSI codes
  metadata?: Record<string, any>;
}

type LogChannel = 'ai' | 'terminal' | 'git' | 'system' | 'debug' | 'all';
type LogLevel = 'info' | 'warn' | 'error' | 'debug' | 'all';

interface OutputPanelProps {
  isOpen?: boolean;
  onToggle?: (open: boolean) => void;
  defaultHeight?: number;
  maxHeight?: number;
  minHeight?: number;
}

// ANSI color code regex
// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /\u001b\[(\d+)(;\d+)*m/g;

// ANSI to CSS color mapping
const ANSI_COLORS: Record<number, string> = {
  30: '#000000', // Black
  31: '#e74c3c', // Red
  32: '#2ecc71', // Green
  33: '#f39c12', // Yellow
  34: '#3498db', // Blue
  35: '#9b59b6', // Magenta
  36: '#1abc9c', // Cyan
  37: '#ecf0f1', // White
  90: '#7f8c8d', // Bright Black (Gray)
  91: '#ff6b6b', // Bright Red
  92: '#51cf66', // Bright Green
  93: '#ffd43b', // Bright Yellow
  94: '#74c0fc', // Bright Blue
  95: '#da77f2', // Bright Magenta
  96: '#3bc9db', // Bright Cyan
  97: '#ffffff', // Bright White
};

// Parse ANSI color codes and convert to HTML
function parseAnsiColors(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let currentColor = '';
  let currentBold = false;

  text.replace(ANSI_REGEX, (match, code, _, offset) => {
    // Add text before this code
    if (offset > lastIndex) {
      const textPart = text.substring(lastIndex, offset);
      parts.push(
        <span
          key={parts.length}
          style={{
            color: currentColor || undefined,
            fontWeight: currentBold ? 'bold' : undefined,
          }}
        >
          {textPart}
        </span>
      );
    }

    // Parse the code
    const codeNum = parseInt(code, 10);
    if (codeNum === 0) {
      // Reset
      currentColor = '';
      currentBold = false;
    } else if (codeNum === 1) {
      // Bold
      currentBold = true;
    } else if (ANSI_COLORS[codeNum]) {
      // Color code
      currentColor = ANSI_COLORS[codeNum];
    }

    lastIndex = offset + match.length;
    return match;
  });

  // Add remaining text
  if (lastIndex < text.length) {
    parts.push(
      <span
        key={parts.length}
        style={{
          color: currentColor || undefined,
          fontWeight: currentBold ? 'bold' : undefined,
        }}
      >
        {text.substring(lastIndex)}
      </span>
    );
  }

  return parts.length > 0 ? parts : [text];
}

// Strip ANSI codes for plain text
function stripAnsiCodes(text: string): string {
  return text.replace(ANSI_REGEX, '');
}

export function OutputPanel({
  isOpen = false,
  onToggle,
  defaultHeight = 300,
  maxHeight = 600,
  minHeight = 150,
}: OutputPanelProps) {
  const [height, setHeight] = useState(defaultHeight);
  const [isResizing, setIsResizing] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<LogChannel>('all');
  const [selectedLevel, setSelectedLevel] = useState<LogLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPaused, setIsPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [maxLogs, setMaxLogs] = useState(10000);

  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useListRef(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const logBufferRef = useRef<LogEntry[]>([]);

  // Filter logs based on channel, level, and search
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // Channel filter
      if (selectedChannel !== 'all' && log.channel !== selectedChannel) {
        return false;
      }

      // Level filter
      if (selectedLevel !== 'all' && log.level !== selectedLevel) {
        return false;
      }

      // Search filter
      if (searchQuery) {
        const plainMessage = stripAnsiCodes(log.message).toLowerCase();
        if (!plainMessage.includes(searchQuery.toLowerCase())) {
          return false;
        }
      }

      return true;
    });
  }, [logs, selectedChannel, selectedLevel, searchQuery]);

  // Connect to SSE for real-time logs
  useEffect(() => {
    if (!isOpen) return;

    const eventSource = new EventSource('/api/logs/stream');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      if (isPaused) return;

      try {
        const logData = JSON.parse(event.data);
        const newLog: LogEntry = {
          id: `${Date.now()}-${Math.random()}`,
          timestamp: logData.timestamp || Date.now(),
          channel: logData.channel || 'system',
          level: logData.level || 'info',
          message: logData.message,
          rawMessage: logData.rawMessage,
          metadata: logData.metadata,
        };

        // Add to buffer
        logBufferRef.current.push(newLog);
      } catch (error) {
        console.error('Failed to parse log entry:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [isOpen, isPaused]);

  // Flush buffer to logs periodically
  useEffect(() => {
    const interval = setInterval(() => {
      if (logBufferRef.current.length > 0) {
        setLogs((prevLogs) => {
          const newLogs = [...prevLogs, ...logBufferRef.current];
          logBufferRef.current = [];

          // Trim logs if exceeding max
          if (newLogs.length > maxLogs) {
            return newLogs.slice(newLogs.length - maxLogs);
          }
          return newLogs;
        });
      }
    }, 500); // Update every 500ms

    return () => clearInterval(interval);
  }, [maxLogs]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && listRef.current) {
      listRef.current.scrollToRow({ index: filteredLogs.length - 1, align: 'end' });
    }
  }, [filteredLogs.length, autoScroll]);

  // Handle panel resize
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!panelRef.current) return;

      const rect = panelRef.current.getBoundingClientRect();
      const newHeight = window.innerHeight - e.clientY;
      setHeight(Math.max(minHeight, Math.min(maxHeight, newHeight)));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, minHeight, maxHeight]);

  // Export logs to file
  const handleExport = useCallback(() => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `nco-logs-${timestamp}.txt`;

    const content = filteredLogs
      .map((log) => {
        const time = new Date(log.timestamp).toISOString();
        const plainMessage = stripAnsiCodes(log.message);
        return `[${time}] [${log.channel}] [${log.level.toUpperCase()}] ${plainMessage}`;
      })
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }, [filteredLogs]);

  // Clear logs
  const handleClear = useCallback(() => {
    setLogs([]);
    logBufferRef.current = [];
  }, []);

  // Get log level color
  const getLevelColor = (level: LogLevel): string => {
    switch (level) {
      case 'error':
        return 'text-red-500';
      case 'warn':
        return 'text-yellow-500';
      case 'debug':
        return 'text-purple-500';
      default:
        return 'text-gray-400';
    }
  };

  // Get channel icon
  const getChannelIcon = (channel: LogChannel) => {
    switch (channel) {
      case 'ai':
        return <Bot className="w-3 h-3" />;
      case 'terminal':
        return <Terminal className="w-3 h-3" />;
      case 'git':
        return <GitBranch className="w-3 h-3" />;
      default:
        return <Terminal className="w-3 h-3" />;
    }
  };

  // Render log row
  const LogRow = ({ index, style, ariaAttributes }: RowComponentProps) => {
    const log = filteredLogs[index];
    if (!log) {
      return (
        <div style={style} {...ariaAttributes}>
          <span className="text-gray-500">Loading...</span>
        </div>
      );
    }

    const time = new Date(log.timestamp).toLocaleTimeString();

    return (
      <div
        style={style}
        {...ariaAttributes}
        className="flex items-start gap-2 px-3 py-1 hover:bg-gray-800 border-b border-gray-700 font-mono text-xs"
      >
        <span className="text-gray-500 flex-shrink-0">{time}</span>
        <span className="flex-shrink-0">{getChannelIcon(log.channel)}</span>
        <span className={`flex-shrink-0 ${getLevelColor(log.level)}`}>
          {log.level.toUpperCase()}
        </span>
        <div className="flex-1 whitespace-pre-wrap break-words">
          {parseAnsiColors(log.message)}
        </div>
      </div>
    );
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-700 z-40">
        <button
          onClick={() => onToggle?.(true)}
          className="w-full flex items-center justify-between px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4" />
            <span>Output Panel</span>
            {logs.length > 0 && (
              <span className="px-2 py-0.5 bg-blue-600 rounded-full text-xs">
                {logs.length}
              </span>
            )}
          </div>
          <ChevronUp className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t-2 border-blue-500 shadow-2xl z-40 flex flex-col"
      style={{ height: `${height}px` }}
    >
      {/* Resize handle */}
      <div
        className="absolute top-0 left-0 right-0 h-1 cursor-ns-resize hover:bg-blue-500 transition-colors"
        onMouseDown={handleMouseDown}
      />

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <Terminal className="w-5 h-5 text-blue-400" />
          <span className="font-semibold">Output Panel</span>
          <span className="text-xs text-gray-400">
            {filteredLogs.length} / {logs.length} logs
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-gray-700 text-white px-3 py-1 pl-8 rounded text-sm w-48 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          </div>

          {/* Filters toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-1.5 rounded transition-colors ${
              showFilters ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title="Toggle filters"
          >
            <Filter className="w-4 h-4" />
          </button>

          {/* Pause/Resume */}
          <button
            onClick={() => setIsPaused(!isPaused)}
            className={`p-1.5 rounded transition-colors ${
              isPaused ? 'bg-yellow-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
            title={isPaused ? 'Resume' : 'Pause'}
          >
            {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          {/* Export */}
          <button
            onClick={handleExport}
            className="p-1.5 bg-gray-700 text-gray-300 rounded hover:bg-gray-600 transition-colors"
            title="Export logs"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Clear */}
          <button
            onClick={handleClear}
            className="p-1.5 bg-gray-700 text-gray-300 rounded hover:bg-gray-600 transition-colors"
            title="Clear logs"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          {/* Minimize */}
          <button
            onClick={() => onToggle?.(false)}
            className="p-1.5 bg-gray-700 text-gray-300 rounded hover:bg-gray-600 transition-colors"
            title="Minimize"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="flex items-center gap-4 px-4 py-2 bg-gray-800 border-b border-gray-700">
          {/* Channel filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Channel:</span>
            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value as LogChannel)}
              className="bg-gray-700 text-white px-2 py-1 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="ai">AI</option>
              <option value="terminal">Terminal</option>
              <option value="git">Git</option>
              <option value="system">System</option>
              <option value="debug">Debug</option>
            </select>
          </div>

          {/* Level filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Level:</span>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as LogLevel)}
              className="bg-gray-700 text-white px-2 py-1 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="info">Info</option>
              <option value="warn">Warning</option>
              <option value="error">Error</option>
              <option value="debug">Debug</option>
            </select>
          </div>

          {/* Max logs */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Max logs:</span>
            <select
              value={maxLogs}
              onChange={(e) => setMaxLogs(Number(e.target.value))}
              className="bg-gray-700 text-white px-2 py-1 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="1000">1,000</option>
              <option value="5000">5,000</option>
              <option value="10000">10,000</option>
              <option value="20000">20,000</option>
            </select>
          </div>

          {/* Auto-scroll toggle */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="rounded"
            />
            <span className="text-xs text-gray-400">Auto-scroll</span>
          </label>
        </div>
      )}

      {/* Logs list */}
      <div className="flex-1 overflow-hidden bg-gray-900">
        {filteredLogs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500">
            <div className="text-center">
              <Terminal className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>No logs to display</p>
              {searchQuery && <p className="text-sm mt-1">Try adjusting your search or filters</p>}
            </div>
          </div>
        ) : (
          <List
            listRef={listRef}
            defaultHeight={height - (showFilters ? 120 : 80)}
            rowCount={filteredLogs.length}
            rowHeight={40}
            rowComponent={LogRow}
            rowProps={{}}
          />
        )}
      </div>
    </div>
  );
}
