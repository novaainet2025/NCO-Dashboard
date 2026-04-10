/**
 * Checkpoint Timeline Component
 *
 * Claude Code /rewind 스타일의 체크포인트 타임라인
 * - 대화 + 코드 상태 시각화
 * - 원클릭 되돌리기
 * - Git 커밋 연동
 */

import React, { useState } from 'react';
import {
  Clock,
  GitCommit,
  Flag,
  Bookmark,
  ChevronDown,
  ChevronUp,
  History,
  RotateCcw,
  Code,
  MessageSquare,
  Check,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ChatCheckpoint } from '@/lib/chat-session-manager';

// ============================================================================
// Types
// ============================================================================

interface CheckpointTimelineProps {
  checkpoints: ChatCheckpoint[];
  currentMessageIndex: number;
  onRewind: (checkpointId: string, options?: { restoreCode?: boolean; restoreConversation?: boolean }) => void;
  className?: string;
  compact?: boolean;
}

interface RewindDialogProps {
  checkpoint: ChatCheckpoint;
  onConfirm: (options: { restoreCode: boolean; restoreConversation: boolean }) => void;
  onCancel: () => void;
}

// ============================================================================
// Checkpoint Type Config
// ============================================================================

const CHECKPOINT_CONFIG = {
  auto: {
    icon: Clock,
    color: 'text-gray-400 bg-gray-400/10',
    label: '자동 저장',
  },
  manual: {
    icon: Bookmark,
    color: 'text-blue-500 bg-blue-500/10',
    label: '수동 저장',
  },
  git_commit: {
    icon: GitCommit,
    color: 'text-green-500 bg-green-500/10',
    label: 'Git 커밋',
  },
  milestone: {
    icon: Flag,
    color: 'text-amber-500 bg-amber-500/10',
    label: '마일스톤',
  },
};

// ============================================================================
// Rewind Dialog
// ============================================================================

function RewindDialog({ checkpoint, onConfirm, onCancel }: RewindDialogProps) {
  const [restoreConversation, setRestoreConversation] = useState(true);
  const [restoreCode, setRestoreCode] = useState(checkpoint.codeState?.gitCommit ? true : false);

  const config = CHECKPOINT_CONFIG[checkpoint.type];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={onCancel}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-background border rounded-lg shadow-xl p-6 max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className={`p-2 rounded-lg ${config.color}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold">체크포인트로 되돌리기</h3>
            <p className="text-sm text-muted-foreground">
              {checkpoint.label || `${checkpoint.messageCount}개 메시지 시점`}
            </p>
          </div>
        </div>

        {/* Checkpoint Info */}
        <div className="bg-muted/50 rounded-lg p-3 mb-4 text-sm">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span>
              {new Date(checkpoint.timestamp).toLocaleString('ko-KR', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          {checkpoint.conversationSummary && (
            <p className="text-muted-foreground">{checkpoint.conversationSummary}</p>
          )}
          {checkpoint.codeState?.gitCommit && (
            <div className="flex items-center gap-2 mt-2 text-green-600">
              <GitCommit className="h-4 w-4" />
              <code className="text-xs">{checkpoint.codeState.gitCommit.slice(0, 7)}</code>
              {checkpoint.codeState.modifiedFiles && (
                <span className="text-muted-foreground">
                  ({checkpoint.codeState.modifiedFiles.length}개 파일)
                </span>
              )}
            </div>
          )}
        </div>

        {/* Options */}
        <div className="space-y-3 mb-6">
          <label className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors">
            <input
              type="checkbox"
              checked={restoreConversation}
              onChange={(e) => setRestoreConversation(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <MessageSquare className="h-5 w-5 text-blue-500" />
            <div className="flex-1">
              <p className="font-medium text-sm">대화 복원</p>
              <p className="text-xs text-muted-foreground">이 시점까지의 대화로 되돌립니다</p>
            </div>
          </label>

          <label
            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
              checkpoint.codeState?.gitCommit
                ? 'hover:bg-muted/50'
                : 'opacity-50 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              checked={restoreCode}
              onChange={(e) => setRestoreCode(e.target.checked)}
              disabled={!checkpoint.codeState?.gitCommit}
              className="w-4 h-4 rounded border-gray-300"
            />
            <Code className="h-5 w-5 text-green-500" />
            <div className="flex-1">
              <p className="font-medium text-sm">코드 복원</p>
              <p className="text-xs text-muted-foreground">
                {checkpoint.codeState?.gitCommit
                  ? 'Git을 사용하여 코드 상태를 복원합니다'
                  : 'Git 커밋이 연결되지 않음'}
              </p>
            </div>
          </label>
        </div>

        {/* Warning */}
        <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg mb-4">
          <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            이 작업은 현재 체크포인트 이후의 대화를 삭제합니다. 중요한 내용이 있다면 먼저 저장하세요.
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm rounded-lg border hover:bg-muted transition-colors"
          >
            취소
          </button>
          <button
            onClick={() => onConfirm({ restoreCode, restoreConversation })}
            disabled={!restoreConversation && !restoreCode}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4 inline-block mr-1" />
            되돌리기
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export default function CheckpointTimeline({
  checkpoints,
  currentMessageIndex,
  onRewind,
  className = '',
  compact = false,
}: CheckpointTimelineProps) {
  const [expanded, setExpanded] = useState(!compact);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<ChatCheckpoint | null>(null);

  // Sort by timestamp descending (newest first)
  const sortedCheckpoints = [...checkpoints].sort((a, b) => b.timestamp - a.timestamp);
  const displayCheckpoints = compact && !expanded ? sortedCheckpoints.slice(0, 3) : sortedCheckpoints;

  const handleRewindClick = (checkpoint: ChatCheckpoint) => {
    setSelectedCheckpoint(checkpoint);
  };

  const handleConfirmRewind = (options: { restoreCode: boolean; restoreConversation: boolean }) => {
    if (selectedCheckpoint) {
      onRewind(selectedCheckpoint.id, options);
      setSelectedCheckpoint(null);
    }
  };

  if (checkpoints.length === 0) {
    return (
      <div className={`text-center text-sm text-muted-foreground py-4 ${className}`}>
        <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p>체크포인트가 없습니다</p>
        <p className="text-xs mt-1">대화가 진행되면 자동으로 생성됩니다</p>
      </div>
    );
  }

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium flex items-center gap-2">
          <History className="h-4 w-4" />
          체크포인트
          <span className="text-muted-foreground">({checkpoints.length})</span>
        </h4>
        {compact && checkpoints.length > 3 && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs text-primary hover:underline flex items-center gap-1"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3 w-3" />
                접기
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" />
                전체 보기
              </>
            )}
          </button>
        )}
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical Line */}
        <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-border" />

        {/* Checkpoints */}
        <AnimatePresence>
          {displayCheckpoints.map((checkpoint, index) => {
            const config = CHECKPOINT_CONFIG[checkpoint.type];
            const Icon = config.icon;
            const isActive = checkpoint.messageIndex >= currentMessageIndex;
            const isCurrent = checkpoint.messageIndex === currentMessageIndex;

            return (
              <motion.div
                key={checkpoint.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ delay: index * 0.05 }}
                className={`relative pl-8 pb-4 group ${
                  isActive ? 'opacity-100' : 'opacity-60'
                }`}
              >
                {/* Node */}
                <div
                  className={`absolute left-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    isCurrent
                      ? 'bg-primary text-primary-foreground ring-2 ring-primary/30'
                      : config.color
                  }`}
                >
                  {isCurrent ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                </div>

                {/* Content */}
                <div
                  className={`bg-muted/50 rounded-lg p-3 cursor-pointer hover:bg-muted transition-colors ${
                    isCurrent ? 'ring-1 ring-primary/50' : ''
                  }`}
                  onClick={() => !isCurrent && handleRewindClick(checkpoint)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium">
                      {checkpoint.label || config.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(checkpoint.timestamp).toLocaleTimeString('ko-KR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {checkpoint.messageCount}개
                    </span>
                    {checkpoint.codeState?.gitCommit && (
                      <span className="flex items-center gap-1 text-green-600">
                        <GitCommit className="h-3 w-3" />
                        {checkpoint.codeState.gitCommit.slice(0, 7)}
                      </span>
                    )}
                  </div>

                  {checkpoint.conversationSummary && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                      {checkpoint.conversationSummary}
                    </p>
                  )}

                  {/* Rewind Button (on hover) */}
                  {!isCurrent && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity mt-2 pt-2 border-t border-border">
                      <button className="flex items-center gap-1 text-xs text-primary hover:underline">
                        <RotateCcw className="h-3 w-3" />
                        이 시점으로 되돌리기
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Rewind Dialog */}
      <AnimatePresence>
        {selectedCheckpoint && (
          <RewindDialog
            checkpoint={selectedCheckpoint}
            onConfirm={handleConfirmRewind}
            onCancel={() => setSelectedCheckpoint(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
