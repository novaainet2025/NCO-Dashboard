/**
 * MultiAIResponseCard - Card-based display for multi-AI responses
 *
 * Supports:
 * - Single AI with multiple sequential tasks
 * - Multiple AIs working in parallel
 * - Collapsible sections per AI/task
 * - Real-time streaming per card
 */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  Crown,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Loader2,
  Terminal,
  FileCode,
  Wrench,
  Clock,
  CheckCircle,
  XCircle,
  Zap,
} from 'lucide-react';
import type { AIProvider } from '@/lib/nco-client';
import { AI_INTELLIGENCE_RANKING, AI_CAPABILITIES } from '@/lib/auto-orchestrator';

// Types
export interface AITaskResult {
  id: string;
  ai: AIProvider;
  taskName?: string;
  content: string;
  status: 'pending' | 'streaming' | 'completed' | 'error';
  latency?: number;
  error?: string;
  timestamp: number;
  isStreaming?: boolean;
  streamingContent?: string;
}

export interface MultiAIResponseGroup {
  id: string;
  type: 'sequential' | 'parallel';
  title?: string;
  supervisorAI?: AIProvider;
  tasks: AITaskResult[];
  startTime: number;
  endTime?: number;
  totalLatency?: number;
}

interface MultiAIResponseCardProps {
  group: MultiAIResponseGroup;
  onFeedback?: (taskId: string, feedback: 'like' | 'dislike' | null) => void;
}

interface SingleAICardProps {
  task: AITaskResult;
  isSupervisor?: boolean;
  onFeedback?: (feedback: 'like' | 'dislike' | null) => void;
}

// Single AI Task Card
function SingleAICard({ task, isSupervisor, onFeedback }: SingleAICardProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);

  const isLongContent = task.content.length > 500;
  const COLLAPSE_THRESHOLD = 300;

  const displayedContent = isCollapsed && isLongContent
    ? task.content.slice(0, COLLAPSE_THRESHOLD) + '...'
    : task.content;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(task.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  };

  const handleFeedback = (type: 'like' | 'dislike') => {
    const newFeedback = feedback === type ? null : type;
    setFeedback(newFeedback);
    onFeedback?.(newFeedback);
  };

  const capabilities = AI_CAPABILITIES[task.ai];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-lg border ${
        isSupervisor
          ? 'bg-amber-900/20 border-amber-500/30'
          : task.status === 'error'
          ? 'bg-red-900/20 border-red-500/30'
          : 'bg-card/50 border-border'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/50">
        <div className="flex items-center gap-2">
          {/* AI Avatar */}
          <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
            isSupervisor ? 'bg-amber-500' : 'bg-blue-600'
          }`}>
            {isSupervisor ? (
              <Crown className="w-4 h-4 text-white" />
            ) : (
              <Bot className="w-4 h-4 text-white" />
            )}
          </div>

          {/* AI Name + Task */}
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`font-medium text-sm ${
                isSupervisor ? 'text-amber-300' : 'text-white'
              }`}>
                {task.ai}
              </span>
              {isSupervisor && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-amber-600/30 text-amber-400">
                  지휘자
                </span>
              )}
            </div>
            {task.taskName && (
              <span className="text-xs text-gray-500">{task.taskName}</span>
            )}
          </div>
        </div>

        {/* Status + Latency */}
        <div className="flex items-center gap-2 text-xs">
          {task.status === 'streaming' && (
            <span className="flex items-center gap-1 text-blue-400">
              <Loader2 className="w-3 h-3 animate-spin" />
              응답 중...
            </span>
          )}
          {task.status === 'completed' && (
            <span className="flex items-center gap-1 text-green-400">
              <CheckCircle className="w-3 h-3" />
              {task.latency && `${(task.latency / 1000).toFixed(1)}s`}
            </span>
          )}
          {task.status === 'error' && (
            <span className="flex items-center gap-1 text-red-400">
              <XCircle className="w-3 h-3" />
              실패
            </span>
          )}
          {task.status === 'pending' && (
            <span className="flex items-center gap-1 text-gray-500">
              <Clock className="w-3 h-3" />
              대기 중
            </span>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="px-4 py-3">
        {/* Streaming indicator */}
        {task.status === 'streaming' && task.streamingContent && (
          <div className="mb-2">
            <p className="text-foreground whitespace-pre-wrap text-sm">
              {task.streamingContent}
            </p>
            <span className="inline-block w-2 h-4 bg-blue-500 animate-pulse ml-1" />
          </div>
        )}

        {/* Main content */}
        {task.status !== 'streaming' && (
          <>
            <p className="text-foreground whitespace-pre-wrap text-sm">
              {displayedContent}
            </p>

            {/* Expand/Collapse for long content */}
            {isLongContent && (
              <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="mt-2 flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
              >
                {isCollapsed ? (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    더 보기 ({task.content.length}자)
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    접기
                  </>
                )}
              </button>
            )}
          </>
        )}

        {/* Error message */}
        {task.error && (
          <div className="mt-2 p-2 rounded bg-red-900/30 text-red-400 text-xs">
            {task.error}
          </div>
        )}

        {/* Tool capabilities */}
        {capabilities && (
          <div className="flex items-center gap-2 mt-3 text-xs text-gray-500">
            {capabilities.canExecuteCLI && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <Terminal className="w-3 h-3" /> CLI
              </span>
            )}
            {capabilities.canReadFiles && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <FileCode className="w-3 h-3" /> 파일
              </span>
            )}
            {capabilities.canUseMCP && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <Wrench className="w-3 h-3" /> MCP
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer - Actions */}
      {task.status === 'completed' && (
        <div className="flex items-center gap-1 px-4 py-2 border-t border-border/50">
          <button
            onClick={handleCopy}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors"
            title="복사"
          >
            {copied ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4 text-gray-400" />
            )}
          </button>
          <button
            onClick={() => handleFeedback('like')}
            className={`p-1.5 rounded transition-colors ${
              feedback === 'like'
                ? 'bg-green-900/50 text-green-400'
                : 'hover:bg-gray-700 text-gray-400'
            }`}
            title="좋아요"
          >
            <ThumbsUp className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleFeedback('dislike')}
            className={`p-1.5 rounded transition-colors ${
              feedback === 'dislike'
                ? 'bg-red-900/50 text-red-400'
                : 'hover:bg-gray-700 text-gray-400'
            }`}
            title="싫어요"
          >
            <ThumbsDown className="w-4 h-4" />
          </button>

          {isLongContent && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors ml-auto"
              title={isCollapsed ? '펼치기' : '접기'}
            >
              {isCollapsed ? (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              )}
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}

// Main Multi-AI Response Card Component
export function MultiAIResponseCard({ group, onFeedback }: MultiAIResponseCardProps) {
  const [isGroupCollapsed, setIsGroupCollapsed] = useState(false);

  const completedCount = group.tasks.filter(t => t.status === 'completed').length;
  const totalCount = group.tasks.length;
  const isAllCompleted = completedCount === totalCount;
  const hasErrors = group.tasks.some(t => t.status === 'error');

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4"
    >
      {/* Group Header */}
      <div className="flex items-center justify-between px-2 py-2 mb-2">
        <div className="flex items-center gap-3">
          {/* Type indicator */}
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs ${
            group.type === 'parallel'
              ? 'bg-purple-900/30 text-purple-400 border border-purple-500/30'
              : 'bg-blue-900/30 text-blue-400 border border-blue-500/30'
          }`}>
            <Zap className="w-3 h-3" />
            {group.type === 'parallel' ? '병렬 처리' : '순차 처리'}
          </div>

          {/* Progress */}
          <span className="text-xs text-gray-500">
            {completedCount}/{totalCount} 완료
            {group.totalLatency && ` • ${(group.totalLatency / 1000).toFixed(1)}s`}
          </span>

          {/* Supervisor badge */}
          {group.supervisorAI && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600/20 text-amber-400 text-xs border border-amber-500/30">
              <Crown className="w-3 h-3" />
              {group.supervisorAI} 지휘
            </span>
          )}
        </div>

        {/* Collapse/Expand */}
        <button
          onClick={() => setIsGroupCollapsed(!isGroupCollapsed)}
          className="p-1.5 hover:bg-gray-700 rounded transition-colors"
        >
          {isGroupCollapsed ? (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          )}
        </button>
      </div>

      {/* Group Title */}
      {group.title && (
        <h4 className="text-sm font-medium text-gray-300 px-2 mb-2">
          {group.title}
        </h4>
      )}

      {/* Task Cards */}
      <AnimatePresence>
        {!isGroupCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className={`space-y-3 ${
              group.type === 'parallel' ? 'grid grid-cols-1 md:grid-cols-2 gap-3 space-y-0' : ''
            }`}
          >
            {group.tasks.map((task) => (
              <SingleAICard
                key={task.id}
                task={task}
                isSupervisor={task.ai === group.supervisorAI}
                onFeedback={(fb) => onFeedback?.(task.id, fb)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed Summary */}
      {isGroupCollapsed && (
        <div className="px-4 py-3 bg-card/30 rounded-lg text-sm text-gray-400">
          {totalCount}개 AI 응답 •{' '}
          {isAllCompleted ? (
            <span className="text-green-400">모두 완료</span>
          ) : hasErrors ? (
            <span className="text-red-400">일부 오류</span>
          ) : (
            <span className="text-blue-400">처리 중...</span>
          )}
        </div>
      )}
    </motion.div>
  );
}

// Sequential Response Container
export function SequentialResponseContainer({
  tasks,
  supervisorAI,
  onFeedback,
}: {
  tasks: AITaskResult[];
  supervisorAI?: AIProvider;
  onFeedback?: (taskId: string, feedback: 'like' | 'dislike' | null) => void;
}) {
  const group: MultiAIResponseGroup = {
    id: `seq-${Date.now()}`,
    type: 'sequential',
    supervisorAI,
    tasks,
    startTime: tasks[0]?.timestamp || Date.now(),
    endTime: tasks[tasks.length - 1]?.timestamp,
  };

  return <MultiAIResponseCard group={group} onFeedback={onFeedback} />;
}

// Parallel Response Container
export function ParallelResponseContainer({
  tasks,
  supervisorAI,
  title,
  onFeedback,
}: {
  tasks: AITaskResult[];
  supervisorAI?: AIProvider;
  title?: string;
  onFeedback?: (taskId: string, feedback: 'like' | 'dislike' | null) => void;
}) {
  const group: MultiAIResponseGroup = {
    id: `par-${Date.now()}`,
    type: 'parallel',
    title,
    supervisorAI,
    tasks,
    startTime: tasks[0]?.timestamp || Date.now(),
    totalLatency: tasks.reduce((sum, t) => sum + (t.latency || 0), 0),
  };

  return <MultiAIResponseCard group={group} onFeedback={onFeedback} />;
}

export default MultiAIResponseCard;
