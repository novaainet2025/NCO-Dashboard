/**
 * ToolCallViewer - Cursor/Claude Code 스타일 Tool Call 시각화
 * Phase 5: Agent Mode Enhancement
 *
 * Tool 실행 상태를 실시간으로 표시
 */

import React, { memo, useState } from 'react';
import {
  FileCode,
  FileEdit,
  Search,
  Terminal,
  TestTube,
  GitCommit,
  GitBranch,
  MessageCircleQuestion,
  Bookmark,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Eye,
} from 'lucide-react';
import type { ToolCall, ToolType } from '@/lib/agent-workflow';

// ============================================================================
// Tool Icons & Colors
// ============================================================================

const TOOL_CONFIG: Record<ToolType, {
  icon: React.ReactNode;
  label: string;
  color: string;
  bgColor: string;
}> = {
  read_file: {
    icon: <FileCode className="w-3.5 h-3.5" />,
    label: '파일 읽기',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
  },
  write_file: {
    icon: <FileEdit className="w-3.5 h-3.5" />,
    label: '파일 쓰기',
    color: 'text-green-400',
    bgColor: 'bg-green-500/10',
  },
  edit_file: {
    icon: <FileEdit className="w-3.5 h-3.5" />,
    label: '파일 수정',
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
  },
  search_code: {
    icon: <Search className="w-3.5 h-3.5" />,
    label: '코드 검색',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
  },
  run_command: {
    icon: <Terminal className="w-3.5 h-3.5" />,
    label: '명령 실행',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
  },
  run_test: {
    icon: <TestTube className="w-3.5 h-3.5" />,
    label: '테스트 실행',
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
  },
  git_status: {
    icon: <GitBranch className="w-3.5 h-3.5" />,
    label: 'Git 상태',
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/10',
  },
  git_commit: {
    icon: <GitCommit className="w-3.5 h-3.5" />,
    label: 'Git 커밋',
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/10',
  },
  ask_user: {
    icon: <MessageCircleQuestion className="w-3.5 h-3.5" />,
    label: '사용자 질문',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
  },
  create_checkpoint: {
    icon: <Bookmark className="w-3.5 h-3.5" />,
    label: '체크포인트 생성',
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10',
  },
};

// ============================================================================
// Single Tool Call Item
// ============================================================================

interface ToolCallItemProps {
  tool: ToolCall;
  showDetails?: boolean;
}

const ToolCallItem = memo(function ToolCallItem({ tool, showDetails = false }: ToolCallItemProps) {
  const [expanded, setExpanded] = useState(showDetails);
  const config = TOOL_CONFIG[tool.type];

  const statusIcon = {
    pending: <Clock className="w-3.5 h-3.5 text-muted-foreground animate-pulse" />,
    executing: <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />,
    completed: <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />,
    failed: <XCircle className="w-3.5 h-3.5 text-red-400" />,
  };

  const duration = tool.endTime && tool.startTime
    ? `${((tool.endTime - tool.startTime) / 1000).toFixed(2)}s`
    : null;

  // 파라미터에서 주요 정보 추출
  const getParamSummary = (): string => {
    const params = tool.params;
    switch (tool.type) {
      case 'read_file':
      case 'write_file':
      case 'edit_file':
        return (params.path as string) || '';
      case 'search_code':
        return (params.query as string) || '';
      case 'run_command':
        return (params.command as string) || '';
      case 'git_commit':
        return (params.message as string) || '';
      case 'ask_user':
        return (params.question as string) || '';
      default:
        return '';
    }
  };

  const paramSummary = getParamSummary();

  return (
    <div className={`rounded-lg border ${config.bgColor} border-${config.color.replace('text-', '')}/20`}>
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-white/5 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <span className={config.color}>{config.icon}</span>
        <span className="text-xs font-medium flex-1 truncate">
          {config.label}
          {paramSummary && (
            <span className="ml-1 text-muted-foreground font-mono">
              {paramSummary.length > 40 ? `${paramSummary.slice(0, 40)}...` : paramSummary}
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {duration && (
            <span className="text-xs text-muted-foreground">{duration}</span>
          )}
          {statusIcon[tool.status]}
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="px-3 pb-2 space-y-2 border-t border-white/5">
          {/* Parameters */}
          {Object.keys(tool.params).length > 0 && (
            <div className="mt-2">
              <div className="text-xs text-muted-foreground mb-1">파라미터:</div>
              <pre className="text-xs bg-black/20 rounded p-2 overflow-x-auto font-mono">
                {JSON.stringify(tool.params, null, 2)}
              </pre>
            </div>
          )}

          {/* Result */}
          {tool.result !== undefined && tool.result !== null && (
            <div>
              <div className="text-xs text-muted-foreground mb-1">결과:</div>
              <pre className="text-xs bg-black/20 rounded p-2 overflow-x-auto font-mono max-h-32 overflow-y-auto">
                {typeof tool.result === 'string'
                  ? tool.result
                  : JSON.stringify(tool.result, null, 2)}
              </pre>
            </div>
          )}

          {/* Error */}
          {tool.error && (
            <div className="text-xs text-red-400 bg-red-500/10 rounded p-2">
              {tool.error}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

// ============================================================================
// Tool Call List
// ============================================================================

interface ToolCallListProps {
  tools: ToolCall[];
  title?: string;
  defaultExpanded?: boolean;
}

export const ToolCallList = memo(function ToolCallList({
  tools,
  title = '도구 실행',
  defaultExpanded = true,
}: ToolCallListProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (tools.length === 0) return null;

  const completedCount = tools.filter(t => t.status === 'completed').length;
  const failedCount = tools.filter(t => t.status === 'failed').length;
  const runningCount = tools.filter(t => t.status === 'executing').length;

  return (
    <div className="rounded-lg border border-border bg-muted/20">
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <Eye className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium flex-1">{title}</span>
        <div className="flex items-center gap-2 text-xs">
          {runningCount > 0 && (
            <span className="flex items-center gap-1 text-blue-400">
              <Loader2 className="w-3 h-3 animate-spin" />
              {runningCount}
            </span>
          )}
          {completedCount > 0 && (
            <span className="flex items-center gap-1 text-green-400">
              <CheckCircle2 className="w-3 h-3" />
              {completedCount}
            </span>
          )}
          {failedCount > 0 && (
            <span className="flex items-center gap-1 text-red-400">
              <XCircle className="w-3 h-3" />
              {failedCount}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        )}
      </div>

      {/* Tool List */}
      {expanded && (
        <div className="px-3 pb-3 space-y-2">
          {tools.map(tool => (
            <ToolCallItem key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
});

// ============================================================================
// Compact Tool Status (for inline display)
// ============================================================================

interface CompactToolStatusProps {
  tools: ToolCall[];
}

export const CompactToolStatus = memo(function CompactToolStatus({ tools }: CompactToolStatusProps) {
  if (tools.length === 0) return null;

  const executing = tools.filter(t => t.status === 'executing');
  const completed = tools.filter(t => t.status === 'completed');
  const failed = tools.filter(t => t.status === 'failed');

  return (
    <div className="flex items-center gap-2 text-xs">
      {executing.map(tool => {
        const config = TOOL_CONFIG[tool.type];
        return (
          <span
            key={tool.id}
            className={`flex items-center gap-1 px-2 py-0.5 rounded ${config.bgColor} ${config.color}`}
          >
            <Loader2 className="w-3 h-3 animate-spin" />
            {config.label}
          </span>
        );
      })}

      {completed.length > 0 && (
        <span className="flex items-center gap-1 text-green-400">
          <CheckCircle2 className="w-3 h-3" />
          {completed.length} 완료
        </span>
      )}

      {failed.length > 0 && (
        <span className="flex items-center gap-1 text-red-400">
          <XCircle className="w-3 h-3" />
          {failed.length} 실패
        </span>
      )}
    </div>
  );
});

// ============================================================================
// Tool Timeline (for workflow visualization)
// ============================================================================

interface ToolTimelineProps {
  tools: ToolCall[];
}

export const ToolTimeline = memo(function ToolTimeline({ tools }: ToolTimelineProps) {
  if (tools.length === 0) return null;

  return (
    <div className="relative">
      {/* Timeline line */}
      <div className="absolute left-[15px] top-0 bottom-0 w-0.5 bg-border" />

      {/* Tool items */}
      <div className="space-y-3">
        {tools.map((tool, index) => {
          const config = TOOL_CONFIG[tool.type];
          const isLast = index === tools.length - 1;

          return (
            <div key={tool.id} className="flex items-start gap-3 relative">
              {/* Dot */}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center ${
                  tool.status === 'completed'
                    ? 'bg-green-500/20 ring-2 ring-green-500/30'
                    : tool.status === 'failed'
                    ? 'bg-red-500/20 ring-2 ring-red-500/30'
                    : tool.status === 'executing'
                    ? 'bg-blue-500/20 ring-2 ring-blue-500/30'
                    : 'bg-muted'
                }`}
              >
                <span className={config.color}>{config.icon}</span>
              </div>

              {/* Content */}
              <div className={`flex-1 pb-3 ${isLast ? '' : 'border-b border-border/50'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{config.label}</span>
                  {tool.status === 'executing' && (
                    <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                  )}
                  {tool.status === 'completed' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                  )}
                  {tool.status === 'failed' && (
                    <XCircle className="w-3.5 h-3.5 text-red-400" />
                  )}
                </div>

                {/* Param summary */}
                {tool.params && Object.keys(tool.params).length > 0 && (
                  <div className="text-xs text-muted-foreground mt-0.5 font-mono truncate">
                    {tool.type === 'read_file' || tool.type === 'write_file' || tool.type === 'edit_file'
                      ? tool.params.path as string
                      : tool.type === 'run_command'
                      ? tool.params.command as string
                      : tool.type === 'search_code'
                      ? `검색: ${tool.params.query}`
                      : null}
                  </div>
                )}

                {/* Error */}
                {tool.error && (
                  <div className="text-xs text-red-400 mt-1">{tool.error}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default ToolCallList;
