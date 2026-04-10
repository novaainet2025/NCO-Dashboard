/**
 * ToolCallBlock Component
 * Displays tool execution status with Claude Code/Cursor style visualization
 * Shows tool name, status, progress, input/output
 */

import React, { memo, useState } from 'react';
import {
  Wrench,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderOpen,
  Search,
  Terminal,
  Edit3,
  Globe,
  Database,
  Code,
  GitBranch,
} from 'lucide-react';
import type { ToolCall } from '@/lib/streaming-engine';

export interface ToolCallBlockProps {
  toolCall: ToolCall;
  className?: string;
}

// Get icon for tool type
function getToolIcon(toolName: string): React.ReactNode {
  const iconClass = 'h-4 w-4';
  const name = toolName.toLowerCase();

  if (name.includes('read') || name.includes('file')) {
    return <FileText className={iconClass} />;
  }
  if (name.includes('write') || name.includes('edit')) {
    return <Edit3 className={iconClass} />;
  }
  if (name.includes('search') || name.includes('grep') || name.includes('find')) {
    return <Search className={iconClass} />;
  }
  if (name.includes('bash') || name.includes('shell') || name.includes('exec')) {
    return <Terminal className={iconClass} />;
  }
  if (name.includes('glob') || name.includes('list') || name.includes('dir')) {
    return <FolderOpen className={iconClass} />;
  }
  if (name.includes('web') || name.includes('fetch') || name.includes('http')) {
    return <Globe className={iconClass} />;
  }
  if (name.includes('database') || name.includes('sql') || name.includes('query')) {
    return <Database className={iconClass} />;
  }
  if (name.includes('git')) {
    return <GitBranch className={iconClass} />;
  }
  if (name.includes('code') || name.includes('analyze')) {
    return <Code className={iconClass} />;
  }

  return <Wrench className={iconClass} />;
}

// Get status color
function getStatusColor(status: ToolCall['status']): string {
  switch (status) {
    case 'pending':
      return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/30';
    case 'running':
      return 'text-blue-500 bg-blue-500/10 border-blue-500/30';
    case 'completed':
      return 'text-green-500 bg-green-500/10 border-green-500/30';
    case 'failed':
      return 'text-red-500 bg-red-500/10 border-red-500/30';
    default:
      return 'text-gray-500 bg-gray-500/10 border-gray-500/30';
  }
}

// Get status icon
function getStatusIcon(status: ToolCall['status']): React.ReactNode {
  switch (status) {
    case 'pending':
      return <Loader2 className="h-3 w-3 animate-spin" />;
    case 'running':
      return <Loader2 className="h-3 w-3 animate-spin" />;
    case 'completed':
      return <CheckCircle className="h-3 w-3" />;
    case 'failed':
      return <XCircle className="h-3 w-3" />;
    default:
      return null;
  }
}

// Format tool name for display
function formatToolName(name: string): string {
  // Remove common prefixes
  const cleaned = name
    .replace(/^mcp__/, '')
    .replace(/^tool_/, '')
    .replace(/_/g, ' ');

  // Capitalize first letter of each word
  return cleaned
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// Format duration
function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const ToolCallBlock = memo(function ToolCallBlock({
  toolCall,
  className = '',
}: ToolCallBlockProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const statusColor = getStatusColor(toolCall.status);
  const duration = toolCall.endTime
    ? toolCall.endTime - toolCall.startTime
    : Date.now() - toolCall.startTime;

  return (
    <div className={`border rounded-lg overflow-hidden ${statusColor} ${className}`}>
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors"
      >
        {/* Expand/Collapse */}
        {isExpanded ? (
          <ChevronDown className="h-3 w-3 flex-shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 flex-shrink-0" />
        )}

        {/* Tool Icon */}
        <span className="flex-shrink-0">{getToolIcon(toolCall.name)}</span>

        {/* Tool Name */}
        <span className="font-medium text-sm truncate flex-1 text-left">
          {formatToolName(toolCall.name)}
        </span>

        {/* Progress (if running) */}
        {toolCall.status === 'running' && toolCall.progress !== undefined && (
          <div className="flex items-center gap-1">
            <div className="w-16 h-1.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-current rounded-full transition-all duration-300"
                style={{ width: `${toolCall.progress}%` }}
              />
            </div>
            <span className="text-xs">{toolCall.progress}%</span>
          </div>
        )}

        {/* Duration */}
        <span className="text-xs opacity-75">{formatDuration(duration)}</span>

        {/* Status Icon */}
        <span className="flex-shrink-0">{getStatusIcon(toolCall.status)}</span>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-3 pb-3 pt-1 border-t border-current/10 space-y-2">
          {/* Input */}
          {toolCall.input && Object.keys(toolCall.input).length > 0 && (
            <div>
              <div className="text-xs font-medium opacity-75 mb-1">Input:</div>
              <pre className="text-xs bg-black/20 rounded p-2 overflow-x-auto max-h-32">
                {JSON.stringify(toolCall.input, null, 2)}
              </pre>
            </div>
          )}

          {/* Output */}
          {toolCall.output && (
            <div>
              <div className="text-xs font-medium opacity-75 mb-1">Output:</div>
              <pre className="text-xs bg-black/20 rounded p-2 overflow-x-auto max-h-48 whitespace-pre-wrap">
                {typeof toolCall.output === 'string'
                  ? toolCall.output.length > 500
                    ? toolCall.output.slice(0, 500) + '...'
                    : toolCall.output
                  : JSON.stringify(toolCall.output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default ToolCallBlock;
