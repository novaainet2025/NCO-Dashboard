import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  Info,
  XCircle,
  Search,
  Filter,
  Download,
  Copy,
  ChevronDown,
  ChevronRight,
  Pause,
  Play
} from 'lucide-react';

export interface IssueLog {
  id: string;
  level: 'info' | 'warn' | 'error' | 'fatal';
  timestamp: number;
  source: string;
  message: string;
  taskId?: string;
  aiId?: string;
  stackTrace?: string;
}

interface IssueLogPanelProps {
  logs: IssueLog[];
  maxLines?: number;
  onClearLogs: () => void;
  onLogClick?: (log: IssueLog) => void;
}

const LEVEL_CONFIG: Record<IssueLog['level'], { icon: React.ReactNode; color: string; bgColor: string }> = {
  info: {
    icon: <Info className="w-4 h-4" />,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50 dark:bg-blue-900/20',
  },
  warn: {
    icon: <AlertTriangle className="w-4 h-4" />,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50 dark:bg-yellow-900/20',
  },
  error: {
    icon: <AlertCircle className="w-4 h-4" />,
    color: 'text-red-600',
    bgColor: 'bg-red-50 dark:bg-red-900/20',
  },
  fatal: {
    icon: <XCircle className="w-4 h-4" />,
    color: 'text-red-800',
    bgColor: 'bg-red-100 dark:bg-red-900/40',
  },
};

const formatTimestamp = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });
};

export const IssueLogPanel: React.FC<IssueLogPanelProps> = ({
  logs,
  maxLines = 500,
  onClearLogs,
  onLogClick,
}) => {
  const [filterLevel, setFilterLevel] = useState<IssueLog['level'] | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll effect
  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  // Handle scroll to disable auto-scroll when user scrolls up
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    if (!isAtBottom && autoScroll) {
      setAutoScroll(false);
    }
  }, [autoScroll]);

  // Filter logs
  const filteredLogs = useMemo(() => {
    return logs
      .filter(log => filterLevel === 'all' || log.level === filterLevel)
      .filter(log =>
        searchTerm === '' ||
        log.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.source.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.taskId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.aiId?.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .slice(-maxLines);
  }, [logs, filterLevel, searchTerm, maxLines]);

  // Stats
  const stats = useMemo(() => ({
    info: logs.filter(l => l.level === 'info').length,
    warn: logs.filter(l => l.level === 'warn').length,
    error: logs.filter(l => l.level === 'error').length,
    fatal: logs.filter(l => l.level === 'fatal').length,
  }), [logs]);

  const handleCopyLogs = useCallback(async () => {
    const text = filteredLogs
      .map(log => `[${formatTimestamp(log.timestamp)}] [${log.level.toUpperCase()}] [${log.source}] ${log.message}`)
      .join('\n');
    await navigator.clipboard.writeText(text);
  }, [filteredLogs]);

  const handleDownloadLogs = useCallback(() => {
    const text = filteredLogs
      .map(log => JSON.stringify(log))
      .join('\n');
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `issue-logs-${Date.now()}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredLogs]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  return (
    <div className="flex flex-col h-full max-h-[300px]">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b dark:border-border">
        {/* Stats */}
        <div className="flex items-center gap-3 text-xs">
          <button
            onClick={() => setFilterLevel('all')}
            className={`px-2 py-1 rounded ${filterLevel === 'all' ? 'bg-muted' : ''}`}
          >
            All ({logs.length})
          </button>
          <button
            onClick={() => setFilterLevel('error')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-red-600 ${filterLevel === 'error' ? 'bg-red-100 dark:bg-red-900/30' : ''}`}
          >
            <AlertCircle className="w-3 h-3" />
            {stats.error + stats.fatal}
          </button>
          <button
            onClick={() => setFilterLevel('warn')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-yellow-600 ${filterLevel === 'warn' ? 'bg-yellow-100 dark:bg-yellow-900/30' : ''}`}
          >
            <AlertTriangle className="w-3 h-3" />
            {stats.warn}
          </button>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search logs..."
              className="pl-7 pr-2 py-1 text-xs border rounded bg-background w-32 focus:w-48 transition-all"
            />
          </div>
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`p-1 rounded ${autoScroll ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600' : 'text-muted-foreground'}`}
            title={autoScroll ? 'Pause auto-scroll' : 'Resume auto-scroll'}
          >
            {autoScroll ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            onClick={handleCopyLogs}
            className="p-1 text-muted-foreground hover:text-foreground rounded"
            title="Copy logs"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handleDownloadLogs}
            className="p-1 text-muted-foreground hover:text-foreground rounded"
            title="Download logs"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Log List */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-auto font-mono text-xs mt-2 space-y-1"
      >
        {filteredLogs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            {logs.length === 0 ? 'No logs yet' : 'No matching logs'}
          </div>
        ) : (
          filteredLogs.map((log) => {
            const config = LEVEL_CONFIG[log.level];
            const isExpanded = expandedIds.has(log.id);

            return (
              <div
                key={log.id}
                className={`rounded p-2 ${config.bgColor} hover:opacity-90 transition-opacity ${log.taskId ? 'cursor-pointer' : ''}`}
                onClick={() => log.taskId && onLogClick?.(log)}
              >
                <div className="flex items-start gap-2">
                  {/* Expand button for stack trace */}
                  {log.stackTrace && (
                    <button
                      onClick={() => toggleExpand(log.id)}
                      className="mt-0.5 text-muted-foreground"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3 h-3" />
                      ) : (
                        <ChevronRight className="w-3 h-3" />
                      )}
                    </button>
                  )}

                  {/* Icon */}
                  <span className={config.color}>{config.icon}</span>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-muted-foreground">
                        {formatTimestamp(log.timestamp)}
                      </span>
                      <span className={`font-semibold uppercase ${config.color}`}>
                        {log.level}
                      </span>
                      <span className="text-muted-foreground">[{log.source}]</span>
                      {log.aiId && (
                        <span className="px-1.5 py-0.5 bg-muted rounded text-muted-foreground">
                          {log.aiId}
                        </span>
                      )}
                      {log.taskId && (
                        <span className="px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 rounded text-blue-600">
                          {log.taskId.substring(0, 8)}...
                        </span>
                      )}
                    </div>
                    <p className="text-foreground mt-1 break-words">{log.message}</p>

                    {/* Stack trace */}
                    {isExpanded && log.stackTrace && (
                      <pre className="mt-2 p-2 bg-black/10 dark:bg-white/5 rounded text-[10px] overflow-x-auto whitespace-pre-wrap">
                        {log.stackTrace}
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      {!autoScroll && filteredLogs.length > 0 && (
        <button
          onClick={() => {
            setAutoScroll(true);
            if (containerRef.current) {
              containerRef.current.scrollTop = containerRef.current.scrollHeight;
            }
          }}
          className="mt-2 text-xs text-blue-600 hover:text-blue-700 text-center"
        >
          ↓ Resume auto-scroll
        </button>
      )}
    </div>
  );
};

export default IssueLogPanel;
