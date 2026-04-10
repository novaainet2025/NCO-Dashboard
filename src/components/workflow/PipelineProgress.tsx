/**
 * PipelineProgress Component
 *
 * Real-time visualization of NCO workflow pipeline stages.
 * Shows: Discussion -> Plan -> Task -> Verify -> Report
 *
 * Features:
 * - 5-stage pipeline visualization with horizontal layout
 * - Status indicators with colors and animations
 * - Progress bar (0-100%)
 * - Regression arrows on error (e.g., Task -> Discussion)
 * - Worker status display (which AI is working)
 */

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  FileText,
  ListTodo,
  CheckCircle2,
  FileBarChart,
  Circle,
  Loader2,
  Check,
  X,
  ArrowRight,
  CornerUpLeft,
  User,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AI_DISPLAY_NAMES, AI_HEX_COLORS } from '@/lib/constants';
import type { AIProvider } from '@/types/ai-provider';

// ============================================================================
// Types
// ============================================================================

export type PipelineStage = 'discussion' | 'plan' | 'task' | 'verify' | 'report';
export type StageStatus = 'pending' | 'in_progress' | 'completed' | 'error';

export interface StageInfo {
  name: PipelineStage;
  status: StageStatus;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
}

export interface WorkerInfo {
  id: string;
  name: string;
  status: 'working' | 'idle';
  currentTask?: string;
}

export interface PipelineProgressProps {
  /** Current active stage */
  currentStage: PipelineStage;
  /** All pipeline stages with their statuses */
  stages: StageInfo[];
  /** Overall progress percentage (0-100) */
  progress: number;
  /** List of workers/AIs participating */
  workers?: WorkerInfo[];
  /** If there's an error regression, this indicates the source stage */
  regressionFrom?: PipelineStage;
  /** Additional CSS classes */
  className?: string;
  /** Compact mode for smaller displays */
  compact?: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const STAGE_CONFIG: Record<PipelineStage, {
  label: string;
  icon: React.ReactNode;
  description: string;
}> = {
  discussion: {
    label: 'Discussion',
    icon: <MessageSquare className="w-4 h-4" />,
    description: 'AI discussion phase',
  },
  plan: {
    label: 'Plan',
    icon: <FileText className="w-4 h-4" />,
    description: 'Planning and strategy',
  },
  task: {
    label: 'Task',
    icon: <ListTodo className="w-4 h-4" />,
    description: 'Task execution',
  },
  verify: {
    label: 'Verify',
    icon: <CheckCircle2 className="w-4 h-4" />,
    description: 'Verification and testing',
  },
  report: {
    label: 'Report',
    icon: <FileBarChart className="w-4 h-4" />,
    description: 'Final report generation',
  },
};

const STAGE_ORDER: PipelineStage[] = ['discussion', 'plan', 'task', 'verify', 'report'];

const STATUS_STYLES: Record<StageStatus, {
  bgColor: string;
  borderColor: string;
  textColor: string;
  iconColor: string;
}> = {
  pending: {
    bgColor: 'bg-gray-500/10',
    borderColor: 'border-gray-500/30',
    textColor: 'text-gray-400',
    iconColor: 'text-gray-500',
  },
  in_progress: {
    bgColor: 'bg-blue-500/20',
    borderColor: 'border-blue-500',
    textColor: 'text-blue-400',
    iconColor: 'text-blue-500',
  },
  completed: {
    bgColor: 'bg-green-500/20',
    borderColor: 'border-green-500/50',
    textColor: 'text-green-400',
    iconColor: 'text-green-500',
  },
  error: {
    bgColor: 'bg-red-500/20',
    borderColor: 'border-red-500',
    textColor: 'text-red-400',
    iconColor: 'text-red-500',
  },
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(startDate: Date, endDate?: Date): string {
  const end = endDate || new Date();
  const ms = end.getTime() - startDate.getTime();

  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

function getStatusIcon(status: StageStatus): React.ReactNode {
  switch (status) {
    case 'pending':
      return <Circle className="w-3.5 h-3.5" />;
    case 'in_progress':
      return <Loader2 className="w-3.5 h-3.5 animate-spin" />;
    case 'completed':
      return <Check className="w-3.5 h-3.5" />;
    case 'error':
      return <X className="w-3.5 h-3.5" />;
  }
}

// ============================================================================
// Sub-Components
// ============================================================================

interface StageNodeProps {
  stage: StageInfo;
  isActive: boolean;
  showConnector: boolean;
  compact?: boolean;
}

function StageNode({ stage, isActive, showConnector, compact }: StageNodeProps) {
  const config = STAGE_CONFIG[stage.name];
  const styles = STATUS_STYLES[stage.status];

  return (
    <div className="flex items-center">
      {/* Stage Circle */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className={cn(
          'relative flex flex-col items-center',
          compact ? 'gap-1' : 'gap-2'
        )}
      >
        {/* Circle with Icon */}
        <motion.div
          className={cn(
            'flex items-center justify-center rounded-full border-2 transition-all',
            styles.bgColor,
            styles.borderColor,
            compact ? 'w-8 h-8' : 'w-12 h-12',
            stage.status === 'in_progress' && 'animate-pulse'
          )}
          whileHover={{ scale: 1.05 }}
        >
          <span className={styles.iconColor}>
            {stage.status === 'in_progress' ? (
              <Loader2 className={cn(
                'animate-spin',
                compact ? 'w-3.5 h-3.5' : 'w-5 h-5'
              )} />
            ) : stage.status === 'completed' ? (
              <Check className={compact ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
            ) : stage.status === 'error' ? (
              <X className={compact ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
            ) : (
              <span className={compact ? 'scale-75' : ''}>{config.icon}</span>
            )}
          </span>
        </motion.div>

        {/* Label */}
        <span className={cn(
          'font-medium whitespace-nowrap',
          styles.textColor,
          compact ? 'text-[10px]' : 'text-xs'
        )}>
          {config.label}
        </span>

        {/* Duration (if started) */}
        {!compact && stage.startedAt && (
          <span className="text-[10px] text-muted-foreground">
            {formatDuration(stage.startedAt, stage.completedAt)}
          </span>
        )}

        {/* Active Indicator Ring */}
        {isActive && stage.status === 'in_progress' && (
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-blue-400"
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 1.4, opacity: 0 }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            style={{
              top: compact ? '0px' : '0px',
              width: compact ? '32px' : '48px',
              height: compact ? '32px' : '48px',
            }}
          />
        )}
      </motion.div>

      {/* Connector Arrow */}
      {showConnector && (
        <div className={cn(
          'flex items-center',
          compact ? 'mx-1' : 'mx-2'
        )}>
          <div className={cn(
            'h-0.5 rounded-full',
            compact ? 'w-4' : 'w-6',
            stage.status === 'completed' ? 'bg-green-500/50' : 'bg-gray-500/30'
          )} />
          <ArrowRight className={cn(
            compact ? 'w-3 h-3' : 'w-4 h-4',
            stage.status === 'completed' ? 'text-green-500/50' : 'text-gray-500/30'
          )} />
        </div>
      )}
    </div>
  );
}

interface RegressionArrowProps {
  fromStage: PipelineStage;
  compact?: boolean;
}

function RegressionArrow({ fromStage, compact }: RegressionArrowProps) {
  const fromIndex = STAGE_ORDER.indexOf(fromStage);

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'absolute flex items-center gap-1 text-red-400',
        compact ? '-bottom-6' : '-bottom-8'
      )}
      style={{
        left: `calc(${(fromIndex / (STAGE_ORDER.length - 1)) * 100}%)`,
        transform: 'translateX(-50%)',
      }}
    >
      <CornerUpLeft className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
      <span className={compact ? 'text-[9px]' : 'text-[10px]'}>
        Regression to Discussion
      </span>
    </motion.div>
  );
}

interface WorkerStatusProps {
  workers: WorkerInfo[];
  compact?: boolean;
}

function WorkerStatus({ workers, compact }: WorkerStatusProps) {
  const activeWorkers = workers.filter((w) => w.status === 'working');
  const idleWorkers = workers.filter((w) => w.status === 'idle');

  return (
    <div className={cn(
      'flex flex-col gap-2 p-3 bg-muted/30 rounded-lg border border-border/50',
      compact && 'p-2 gap-1'
    )}>
      {/* Header */}
      <div className="flex items-center gap-2">
        <Users className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span className={cn(
          'font-medium',
          compact ? 'text-xs' : 'text-sm'
        )}>
          Workers ({workers.length})
        </span>
        {activeWorkers.length > 0 && (
          <span className="flex items-center gap-1 text-xs text-green-400">
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            {activeWorkers.length} active
          </span>
        )}
      </div>

      {/* Worker List */}
      <div className={cn(
        'flex flex-wrap gap-1.5',
        compact && 'gap-1'
      )}>
        <AnimatePresence mode="popLayout">
          {workers.map((worker) => {
            // Try to detect if worker name is an AI provider
            const aiProvider = Object.keys(AI_DISPLAY_NAMES).find(
              (key) => worker.name.toLowerCase().includes(key.toLowerCase())
            ) as AIProvider | undefined;

            const bgColor = aiProvider
              ? `${AI_HEX_COLORS[aiProvider]}20`
              : worker.status === 'working'
              ? '#3B82F620'
              : '#6B728020';

            const borderColor = aiProvider
              ? AI_HEX_COLORS[aiProvider]
              : worker.status === 'working'
              ? '#3B82F6'
              : '#6B7280';

            return (
              <motion.div
                key={worker.id}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className={cn(
                  'flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs',
                  worker.status === 'working' && 'animate-pulse'
                )}
                style={{
                  backgroundColor: bgColor,
                  borderColor: borderColor,
                }}
                title={worker.currentTask || 'Idle'}
              >
                {worker.status === 'working' ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <User className="w-3 h-3 opacity-50" />
                )}
                <span className={cn(
                  compact && 'text-[10px]',
                  worker.status === 'idle' && 'opacity-60'
                )}>
                  {aiProvider ? AI_DISPLAY_NAMES[aiProvider] : worker.name}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Current Task Display */}
      {activeWorkers.length > 0 && activeWorkers[0].currentTask && (
        <div className="text-xs text-muted-foreground truncate mt-1">
          Current: {activeWorkers[0].currentTask}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function PipelineProgress({
  currentStage,
  stages,
  progress,
  workers = [],
  regressionFrom,
  className,
  compact = false,
}: PipelineProgressProps) {
  // Build a map for quick lookup
  const stageMap = new Map(stages.map((s) => [s.name, s]));

  // Find if there's any error
  const hasError = stages.some((s) => s.status === 'error');

  return (
    <div className={cn(
      'flex flex-col gap-4 p-4 bg-card rounded-lg border',
      compact && 'p-3 gap-3',
      className
    )}>
      {/* Pipeline Stages (Horizontal) */}
      <div className="relative">
        <div className={cn(
          'flex items-center justify-between',
          compact ? 'px-2' : 'px-4'
        )}>
          {STAGE_ORDER.map((stageName, index) => {
            const stageInfo = stageMap.get(stageName) || {
              name: stageName,
              status: 'pending' as StageStatus,
            };
            const isActive = stageName === currentStage;
            const showConnector = index < STAGE_ORDER.length - 1;

            return (
              <StageNode
                key={stageName}
                stage={stageInfo}
                isActive={isActive}
                showConnector={showConnector}
                compact={compact}
              />
            );
          })}
        </div>

        {/* Regression Arrow (if applicable) */}
        {regressionFrom && hasError && (
          <RegressionArrow fromStage={regressionFrom} compact={compact} />
        )}
      </div>

      {/* Progress Bar */}
      <div className={cn('space-y-1.5', compact && 'space-y-1')}>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Progress</span>
          <span className="font-medium">{Math.round(progress)}%</span>
        </div>
        <div className={cn(
          'w-full bg-muted rounded-full overflow-hidden',
          compact ? 'h-1.5' : 'h-2'
        )}>
          <motion.div
            className={cn(
              'h-full rounded-full',
              hasError
                ? 'bg-gradient-to-r from-red-500 to-red-400'
                : 'bg-gradient-to-r from-blue-500 to-green-500'
            )}
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Error Message (if any) */}
      {hasError && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-2 p-2 bg-red-500/10 border border-red-500/30 rounded-lg"
        >
          <X className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-red-400">Error in pipeline</span>
            {stages
              .filter((s) => s.status === 'error' && s.error)
              .map((s) => (
                <p key={s.name} className="text-xs text-red-300/80 mt-0.5 truncate">
                  {s.name}: {s.error}
                </p>
              ))}
          </div>
        </motion.div>
      )}

      {/* Worker Status (Right side) */}
      {workers.length > 0 && (
        <WorkerStatus workers={workers} compact={compact} />
      )}
    </div>
  );
}

export default PipelineProgress;
