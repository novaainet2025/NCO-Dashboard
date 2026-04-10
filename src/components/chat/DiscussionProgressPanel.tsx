/**
 * DiscussionProgressPanel
 *
 * Real-time progress display for AI discussions
 * Shows round progress, provider statuses, and timing information
 */

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  Zap,
  TrendingUp,
} from 'lucide-react';
import { useDiscussionStatus, ProviderProgress } from '@/hooks/useDiscussionStatus';
import { cn } from '@/lib/utils';

interface DiscussionProgressPanelProps {
  discussionId?: string;
  className?: string;
  compact?: boolean;
}

const AI_COLORS: Record<string, string> = {
  gemini: 'bg-blue-500',
  codex: 'bg-green-500',
  ollama: 'bg-purple-500',
  'claude-code': 'bg-orange-500',
  copilot: 'bg-cyan-500',
  'cursor-agent': 'bg-pink-500',
};

function formatTime(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

function ProviderStatusBadge({ provider }: { provider: ProviderProgress }) {
  const bgColor = AI_COLORS[provider.ai] || 'bg-gray-500';

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={cn(
        'flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium text-white',
        bgColor,
        provider.status === 'pending' && 'opacity-40',
        provider.status === 'processing' && 'animate-pulse',
        provider.status === 'failed' && 'bg-red-500'
      )}
    >
      {provider.status === 'pending' && <Clock className="w-3 h-3" />}
      {provider.status === 'processing' && (
        <Loader2 className="w-3 h-3 animate-spin" />
      )}
      {provider.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
      {provider.status === 'failed' && <XCircle className="w-3 h-3" />}
      <span className="capitalize">{provider.ai.replace('-', ' ')}</span>
      {provider.executionTime && (
        <span className="opacity-75">{formatTime(provider.executionTime)}</span>
      )}
    </motion.div>
  );
}

export function DiscussionProgressPanel({
  discussionId,
  className,
  compact = false,
}: DiscussionProgressPanelProps) {
  const {
    progress,
    isConnected,
    getProgressPercentage,
    getElapsedTime,
    isIdle,
    isInProgress,
    isCompleted,
    providerStatuses,
  } = useDiscussionStatus(discussionId);

  if (isIdle) {
    return null;
  }

  const percentage = getProgressPercentage();
  const elapsedTime = getElapsedTime();

  if (compact) {
    return (
      <div
        className={cn(
          'flex items-center gap-3 p-2 bg-muted/50 rounded-lg',
          className
        )}
      >
        {isInProgress ? (
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
        ) : isCompleted ? (
          <CheckCircle2 className="w-4 h-4 text-green-500" />
        ) : null}
        <div className="flex-1 min-w-0">
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary"
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          R{progress.currentRound}/{progress.totalRounds} · {percentage}%
        </span>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'p-4 bg-card border rounded-lg shadow-sm',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium">토론 진행 상황</span>
          {!isConnected && (
            <span className="text-xs text-yellow-500">(연결 끊김)</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatTime(elapsedTime)}</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>
            라운드 {progress.currentRound} / {progress.totalRounds}
          </span>
          <span>{percentage}% 완료</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <motion.div
            className={cn(
              'h-full rounded-full',
              isCompleted ? 'bg-green-500' : 'bg-primary'
            )}
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Provider Statuses */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Zap className="w-3.5 h-3.5" />
          <span>AI 응답 현황</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <AnimatePresence mode="popLayout">
            {providerStatuses.map((provider) => (
              <ProviderStatusBadge key={provider.ai} provider={provider} />
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Round Progress Summary */}
      {progress.roundProgress.length > 0 && (
        <div className="mt-4 pt-3 border-t">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>라운드 기록</span>
          </div>
          <div className="flex gap-2">
            {progress.roundProgress.map((round) => (
              <div
                key={round.round}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded text-xs',
                  round.failedCount === 0
                    ? 'bg-green-500/10 text-green-600'
                    : 'bg-yellow-500/10 text-yellow-600'
                )}
              >
                <span>R{round.round}</span>
                <CheckCircle2 className="w-3 h-3" />
                <span>{round.successCount}</span>
                {round.failedCount > 0 && (
                  <>
                    <XCircle className="w-3 h-3 text-red-500" />
                    <span className="text-red-500">{round.failedCount}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Completion Summary */}
      {isCompleted && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-4 p-3 bg-green-500/10 rounded-lg border border-green-500/20"
        >
          <div className="flex items-center gap-2 text-green-600">
            <CheckCircle2 className="w-4 h-4" />
            <span className="font-medium">토론 완료</span>
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            총 {progress.successfulResponses}/{progress.totalResponses} 응답 성공
            · 소요 시간: {formatTime(elapsedTime)}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

export default DiscussionProgressPanel;
