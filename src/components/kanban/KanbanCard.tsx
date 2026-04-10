import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Clock, AlertTriangle, CheckCircle2, Loader2, Trash2, Play, MessageSquare, Sparkles, Copy, ChevronUp, ChevronDown, AlertCircle, Wrench, RotateCcw, Hash, Check, X, Layers, FileText, Users, Link2, Terminal, User, Globe, Zap, GripVertical } from 'lucide-react';
import type { KanbanCardProps, KanbanTask } from './types';
import { getProviderInfo, isTaskParallelizable, getTaskPhaseIndex } from './types';
import { cn } from '@/lib/utils';

/**
 * Clean markdown and excessive content from task title for card display
 * Handles cases where buildDetailedTaskDescription content was accidentally saved as title
 */
function cleanDisplayTitle(title: string | undefined): string {
  if (!title) return 'Untitled';

  let cleaned = title;

  // Remove markdown headers (## Task:, etc.)
  cleaned = cleaned.replace(/^#{1,6}\s*(?:Task:?)?\s*/gi, '');

  // Remove bold/italic markdown (**text**, *text*, __text__, _text_)
  cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1');
  cleaned = cleaned.replace(/\*([^*]+)\*/g, '$1');
  cleaned = cleaned.replace(/__([^_]+)__/g, '$1');
  cleaned = cleaned.replace(/_([^_]+)_/g, '$1');

  // Remove common metadata patterns that shouldn't be in title
  cleaned = cleaned.replace(/\*?\*?Priority:?\*?\*?\s*:?\s*(critical|high|medium|low)/gi, '');
  cleaned = cleaned.replace(/\*?\*?Phase:?\*?\*?\s*:?\s*Phase\s*\d+/gi, '');
  cleaned = cleaned.replace(/\*?\*?Execution:?\*?\*?\s*:?\s*(Sequential|Can run|must complete)[^.]*\.?/gi, '');
  cleaned = cleaned.replace(/\*?\*?Category:?\*?\*?\s*:?\s*\w+/gi, '');
  cleaned = cleaned.replace(/\*?\*?Complexity:?\*?\*?\s*:?\s*\w+/gi, '');

  // Remove [Phase X] prefix if duplicated (keep one)
  cleaned = cleaned.replace(/^\[Phase\s*\d+\]\s*[→⇉]\s*\[Phase\s*\d+\]/gi, '[Phase');

  // Remove horizontal rules
  cleaned = cleaned.replace(/---+/g, '');

  // Truncate at first newline or ### (section marker)
  const newlineIdx = cleaned.indexOf('\n');
  const sectionIdx = cleaned.indexOf('###');
  const truncateAt = Math.min(
    newlineIdx > 0 ? newlineIdx : Infinity,
    sectionIdx > 0 ? sectionIdx : Infinity
  );
  if (truncateAt < Infinity) {
    cleaned = cleaned.substring(0, truncateAt);
  }

  // Clean up multiple spaces and trim
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // If still too long (>100 chars), truncate with ellipsis
  if (cleaned.length > 100) {
    cleaned = cleaned.substring(0, 97) + '...';
  }

  return cleaned || 'Untitled';
}
import { motion, AnimatePresence } from 'framer-motion';

// Extended props for NCO-specific features
interface NCOKanbanCardProps extends KanbanCardProps {
  isHighlighted?: boolean;
  onDiscuss?: (task: KanbanTask) => void;
  onClone?: (task: KanbanTask) => void;
  onPriorityChange?: (task: KanbanTask, priority: KanbanTask['priority']) => void;
  onResetStatus?: (task: KanbanTask) => void;
  isReady?: boolean;
}

export const KanbanCard = React.memo(function KanbanCard({ task, onClick, isSelected, isHighlighted, isDragging, onExecute, onDelete, onDiscuss, onClone, onPriorityChange, onResetStatus, onNavigate, isReady }: NCOKanbanCardProps) {
  const [copiedId, setCopiedId] = React.useState(false);

  const handleCopyId = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(task.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: 'task',
      task,
    },
  });

  // Separate transform for dnd-kit (no framer-motion conflict)
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || 'transform 200ms cubic-bezier(0.25, 1, 0.5, 1)',
    touchAction: 'none',
    zIndex: isSortableDragging ? 1000 : undefined,
  };

  const providerInfo = task.assignedTo ? getProviderInfo(task.assignedTo) : null;
  const dragging = isDragging || isSortableDragging;
  const isParallelizable = isTaskParallelizable(task);
  const isBlocked = task.status === 'blocked';

  // Phase and execution info from Plan export
  const phaseIndex = getTaskPhaseIndex(task);
  const metadata = task.metadata as Record<string, unknown> | undefined;
  const executionSequence = metadata?.executionSequence as {
    orderInPhase?: number;
    canRunParallel?: boolean;
    mustWaitForPreviousPhase?: boolean;
  } | undefined;
  const orderInPhase = executionSequence?.orderInPhase ?? (metadata?.orderInPhase as number | undefined);

  // Source tracking links
  const planId = metadata?.planId as string | undefined;
  const sourceDiscussionId = metadata?.sourceDiscussionId as string | undefined;
  const collaborationSessionId = metadata?.collaborationSessionId as string | undefined;
  const hasSourceLinks = planId || sourceDiscussionId || collaborationSessionId;

  const isCLI = task.source === 'cli' || metadata?.source === 'cli';
  const isPlan = !!planId;
  const isDiscussion = !!sourceDiscussionId;
  const isCollaboration = !!collaborationSessionId;
  const isManual = !isCLI && !isPlan && !isDiscussion && !isCollaboration && metadata?.autoGenerated !== true;

  // Auto-generated task detection
  const isAutoGenerated = metadata?.autoGenerated === true;
  const sourceTaskId = metadata?.sourceTaskId as string | undefined;
  const sourceTaskTitle = metadata?.sourceTaskTitle as string | undefined;
  const autoGenDepth = (metadata?.depth as number) || 0;

  const dependencyWarning = metadata?._dependencyWarning as string | undefined;
  const blockedByTasks = metadata?._blockedByTasks as string[] | undefined;
  const hasSafetyWarning = !!dependencyWarning;

  const isVerifying = metadata?._phase === 'verification';
  const needsReview = metadata?._needsReview === true;

  const handleClick = (e: React.MouseEvent) => {
    // Prevent click during drag
    if (isSortableDragging) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onClick?.();
  };

  // Blocked task styling with attention-grabbing red gradient
  const blockedStyles = isBlocked && {
    bg: 'bg-gradient-to-br from-red-500/10 via-red-500/5 to-card dark:from-red-900/30 dark:via-red-900/20 dark:to-card',
    border: 'border-red-500/40 dark:border-red-500/60 shadow-red-500/10 dark:shadow-red-500/20',
    ring: 'shadow-lg shadow-red-500/10 dark:shadow-red-500/20',
  };

  const handleFixAndRetry = (e: React.MouseEvent) => {
    e.stopPropagation();
    onExecute?.(task);
  };

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={cn(
        'group relative rounded-xl p-4 cursor-pointer',
        'bg-card/80 backdrop-blur-md border border-white/10 shadow-sm',
        'hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200',
        'hover:scale-[1.01] active:scale-[0.99]',
        isSelected && 'ring-2 ring-primary border-primary',
        // Highlighted task (from Plan export) - pulsing golden glow
        isHighlighted && 'ring-2 ring-amber-400 border-amber-400 shadow-lg shadow-amber-400/30 animate-pulse',
        // Dragging states with rotation and scale
        dragging && 'opacity-90 scale-105 shadow-2xl ring-2 ring-primary/50 rotate-1',
        // Priority left borders
        task.priority === 'critical' && 'border-l-4 border-l-red-500',
        task.priority === 'high' && 'border-l-4 border-l-orange-500',
        task.priority === 'medium' && 'border-l-4 border-l-yellow-500',
        task.priority === 'low' && 'border-l-4 border-l-green-500',
        // Blocked task special styling
        blockedStyles && blockedStyles.bg,
        blockedStyles && blockedStyles.border,
        blockedStyles && blockedStyles.ring
      )}
      onClick={handleClick}
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      {/* Drag Handle - Only this area triggers drag */}
      <div
        {...listeners}
        className={cn(
          'absolute left-0 top-0 bottom-0 w-6 rounded-l-xl cursor-grab active:cursor-grabbing',
          'flex items-center justify-center',
          'bg-gradient-to-b from-primary/20 to-primary/10 hover:from-primary/40 hover:to-primary/20',
          'opacity-0 group-hover:opacity-100 transition-all duration-200',
          dragging && 'opacity-100 from-primary/60 to-primary/40',
          isBlocked && 'from-red-500/30 to-red-500/20 hover:from-red-500/50 hover:to-red-500/30'
        )}
        title="Drag to reorder"
      >
        <GripVertical className={cn(
          'h-4 w-4 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors',
          dragging && 'text-primary'
        )} />
      </div>
      <div className="pl-4">
      {/* Phase & Execution Order Badge - Prominently displayed */}
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        {isCLI && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-slate-500/20 text-slate-600 dark:text-slate-400 border border-slate-500/30" title="Source: CLI">
            <Terminal className="h-3 w-3" />
            CLI
          </span>
        )}
        {isManual && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/20" title="Source: Manual">
            <User className="h-3 w-3" />
            Manual
          </span>
        )}
        {isPlan && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20" title="Source: Plan">
            <FileText className="h-3 w-3" />
            Plan
          </span>
        )}
        {isDiscussion && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20" title="Source: Discussion">
            <MessageSquare className="h-3 w-3" />
            Chat
          </span>
        )}
        {isCollaboration && (
           <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20" title="Source: Collaboration">
            <Users className="h-3 w-3" />
            Collab
          </span>
        )}
        {/* Auto-generated indicator */}
        {isAutoGenerated && (
          <span
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md',
              'bg-purple-500/20 text-purple-600 dark:bg-purple-500/30 dark:text-purple-400',
              'border border-purple-500/30 animate-pulse'
            )}
            title={`자동 생성됨${sourceTaskTitle ? ` (출처: ${sourceTaskTitle})` : ''}${autoGenDepth > 0 ? ` [깊이: ${autoGenDepth}]` : ''}`}
          >
            🤖
            <span className="ml-0.5">Auto</span>
            {autoGenDepth > 1 && <span className="text-[8px] opacity-70">L{autoGenDepth}</span>}
          </span>
        )}
        <span
          className={cn(
            'inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md',
            'bg-indigo-500/20 text-indigo-600 dark:bg-indigo-500/30 dark:text-indigo-400',
            'border border-indigo-500/30'
          )}
          title={`Phase ${phaseIndex}${orderInPhase !== undefined ? `, Task #${orderInPhase}` : ''}`}
        >
          <Layers className="h-3 w-3" />
          P{phaseIndex}
          {orderInPhase !== undefined && (
            <span className="ml-0.5 text-[9px] opacity-80">#{orderInPhase}</span>
          )}
        </span>
        {executionSequence?.mustWaitForPreviousPhase && (
          <span
            className="px-1.5 py-0.5 text-[9px] font-medium rounded bg-orange-500/10 text-orange-600 border border-orange-500/20"
            title="Must wait for previous phase to complete"
          >
            Sequential Phase
          </span>
        )}
        {/* Task dependencies indicator */}
        {task.dependencies && task.dependencies.length > 0 && (
          <span
            className="px-1.5 py-0.5 text-[9px] font-medium rounded bg-yellow-500/10 text-yellow-600 border border-yellow-500/20"
            title={`Depends on: ${task.dependencies.join(', ')}`}
          >
            {task.dependencies.length} dep
          </span>
        )}
        {needsReview && (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-amber-500 text-white border border-amber-600 shadow-sm animate-pulse"
            title="Verification failed or manual review required"
          >
            <AlertCircle className="h-3 w-3" />
            Review Needed
          </span>
        )}
      </div>

      <div className="flex items-start justify-between gap-2 mb-3">
        <h4 className="font-semibold text-sm line-clamp-2 flex-1 tracking-tight">{cleanDisplayTitle(task.title)}</h4>
        <div
          className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {onDiscuss && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDiscuss(task);
              }}
              className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition-colors cursor-pointer"
              title="Discuss"
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </button>
          )}
          {onExecute && (task.status === 'pending' || task.status === 'blocked') && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onExecute(task);
              }}
              className="p-1.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-600 transition-colors cursor-pointer"
              title="Execute"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
          )}
          {onResetStatus && task.status === 'in_progress' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onResetStatus(task);
              }}
              className="p-1.5 rounded-lg bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-600 transition-colors cursor-pointer"
              title="Reset to Pending (stuck task)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          {onClone && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClone(task);
              }}
              className="p-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-500 transition-colors cursor-pointer"
              title="Clone task"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {/* Copy Task ID Button */}
          <button
            onClick={handleCopyId}
            className={cn(
              "p-1.5 rounded-lg transition-colors cursor-pointer",
              copiedId
                ? "bg-green-500/20 text-green-500"
                : "bg-slate-500/10 hover:bg-slate-500/20 text-slate-500"
            )}
            title={copiedId ? "Copied!" : `Copy ID: ${task.id}`}
          >
            {copiedId ? <Check className="h-3.5 w-3.5" /> : <Hash className="h-3.5 w-3.5" />}
          </button>
          {onPriorityChange && (
            <div className="flex flex-col gap-0.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const priorities: KanbanTask['priority'][] = ['low', 'medium', 'high', 'critical'];
                  const currentIndex = priorities.indexOf(task.priority || 'medium');
                  if (currentIndex < priorities.length - 1) {
                    onPriorityChange(task, priorities[currentIndex + 1]);
                  }
                }}
                className="p-0.5 rounded hover:bg-orange-500/20 text-orange-500 transition-colors cursor-pointer disabled:opacity-30"
                title="Increase priority"
                disabled={task.priority === 'critical'}
              >
                <ChevronUp className="h-3 w-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const priorities: KanbanTask['priority'][] = ['low', 'medium', 'high', 'critical'];
                  const currentIndex = priorities.indexOf(task.priority || 'medium');
                  if (currentIndex > 0) {
                    onPriorityChange(task, priorities[currentIndex - 1]);
                  }
                }}
                className="p-0.5 rounded hover:bg-green-500/20 text-green-500 transition-colors cursor-pointer disabled:opacity-30"
                title="Decrease priority"
                disabled={task.priority === 'low'}
              >
                <ChevronDown className="h-3 w-3" />
              </button>
            </div>
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`Delete task "${task.title}"?`)) {
                  onDelete(task);
                }
              }}
              className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-500 transition-colors cursor-pointer"
              title="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {task.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* Safety Warning Banner - Dependency warnings from task-safety module */}
      <AnimatePresence>
        {hasSafetyWarning && !isBlocked && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 dark:bg-amber-900/20 dark:border-amber-500/40"
          >
            <div className="flex items-start gap-2">
              <Link2 className="h-4 w-4 text-amber-500 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-1">Dependency Warning</p>
                <p className="text-[10px] text-amber-500/90 dark:text-amber-300/80 line-clamp-2">
                  {dependencyWarning}
                </p>
                {blockedByTasks && blockedByTasks.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {blockedByTasks.slice(0, 3).map((taskId) => (
                      <span
                        key={taskId}
                        className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono rounded bg-amber-500/20 text-amber-700 dark:text-amber-300"
                      >
                        {taskId.slice(0, 12)}...
                      </span>
                    ))}
                    {blockedByTasks.length > 3 && (
                      <span className="text-[9px] text-amber-600 dark:text-amber-400">
                        +{blockedByTasks.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBlocked && task.error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 dark:bg-red-900/20 dark:border-red-500/30"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-red-600 dark:text-red-400 mb-1">Task Blocked</p>
                <p className="text-[10px] text-red-500/80 dark:text-red-300/80 line-clamp-2">
                  {task.error}
                </p>
              </div>
            </div>
            <button
              onClick={handleFixAndRetry}
              className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500 hover:bg-red-600 dark:bg-red-600/80 dark:hover:bg-red-600 text-white text-[11px] font-medium transition-colors"
            >
              <Wrench className="h-3.5 w-3.5" />
              Fix & Retry
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In Progress: Show real streaming stats */}
      {task.status === 'in_progress' && (
        <InProgressIndicator 
          task={task} 
          providerInfo={providerInfo} 
          isVerifying={isVerifying} 
        />
      )}

      {/* Completed or other states with progress */}
      {task.status !== 'in_progress' && task.progress !== undefined && task.progress > 0 && (
        <div className="mb-3">
          <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
            <span>Progress</span>
            <span>{Math.round(task.progress)}%</span>
          </div>
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <motion.div
              className={cn(
                'h-full rounded-full',
                task.progress >= 100 ? 'bg-green-500' : 'bg-primary'
              )}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(task.progress, 100)}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
        </div>
      )}

      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 bg-secondary/50 border border-border text-[10px] font-medium rounded-md text-muted-foreground"
            >
              {tag}
            </span>
          ))}
          {task.tags.length > 3 && (
            <span className="px-2 py-0.5 text-[10px] text-muted-foreground bg-secondary/30 rounded-md">
              +{task.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {task.checklist && task.checklist.length > 0 && (
        <ChecklistProgress checklist={task.checklist} />
      )}

      {/* Source Tracking Links */}
      {hasSourceLinks && (
        <div className="flex flex-wrap items-center gap-1.5 mb-3 pt-2 border-t border-border/30">
          <span className="text-[9px] text-muted-foreground mr-1">Source:</span>
          {planId && onNavigate && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('plan', planId);
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-medium rounded bg-purple-500/10 text-purple-600 border border-purple-500/20 hover:bg-purple-500/20 transition-colors"
              title={`View source Plan: ${planId}`}
            >
              <FileText className="h-2.5 w-2.5" />
              Plan
            </button>
          )}
          {sourceDiscussionId && onNavigate && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('discussion', undefined, sourceDiscussionId);
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-medium rounded bg-blue-500/10 text-blue-600 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
              title={`View source Discussion: ${sourceDiscussionId}`}
            >
              <MessageSquare className="h-2.5 w-2.5" />
              Discussion
            </button>
          )}
          {collaborationSessionId && onNavigate && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('discussion', undefined, collaborationSessionId);
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-medium rounded bg-teal-500/10 text-teal-600 border border-teal-500/20 hover:bg-teal-500/20 transition-colors"
              title={`View Collaboration session: ${collaborationSessionId}`}
            >
              <Users className="h-2.5 w-2.5" />
              Collab
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
        <div className="flex items-center gap-2">
          {providerInfo ? (
            <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-secondary/30">
              <span className="text-sm">{providerInfo.icon}</span>
              <span className="text-[10px] font-medium text-foreground/80">{providerInfo.name}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Sparkles className="h-3 w-3" />
              <span className="text-[10px]">Auto-assign</span>
            </div>
          )}
          
          {task.result && task.result.length > 10 && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20" title="Result available">
               <FileText className="h-2.5 w-2.5" />
               <Check className="h-2 w-2" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isReady && task.status === 'pending' && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm"
              title="All dependencies met - Ready to run"
            >
              <Zap className="h-2.5 w-2.5 fill-emerald-500" />
              <span className="text-[9px] font-bold uppercase tracking-tight">Ready</span>
            </motion.div>
          )}
          <span
            className={cn(
              'px-2 py-0.5 text-[10px] font-medium rounded-full border',
              isParallelizable
                ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600'
                : 'border-amber-500/20 bg-amber-500/5 text-amber-600'
            )}
          >
            {isParallelizable ? 'Parallel' : 'Sequential'}
          </span>
          <TaskStatusIcon status={task.status} />
        </div>
      </div>
      </div>{/* End of pl-6 wrapper */}

      {task.status === 'in_progress' && (
        <div className="absolute inset-0 rounded-xl ring-1 ring-blue-500/30 animate-pulse pointer-events-none" />
      )}

      {/* Delete button: blocked = always visible red X, others = hover Trash icon */}
      {onDelete && isBlocked && (
        <motion.button
          className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center shadow-lg dark:bg-red-600 hover:bg-red-600 dark:hover:bg-red-700 transition-colors cursor-pointer z-10"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1, type: 'spring' }}
          onClick={(e) => {
            e.stopPropagation();
            if (confirm(`Delete blocked task "${task.title}"?`)) {
              onDelete(task);
            }
          }}
          title="Delete blocked task"
        >
          <X className="h-3.5 w-3.5 text-white" />
        </motion.button>
      )}
      {onDelete && !isBlocked && (
        <button
          className="absolute -top-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-all duration-200 bg-muted hover:bg-red-500 text-muted-foreground hover:text-white cursor-pointer z-10"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm(`Delete task "${cleanDisplayTitle(task.title)}"?`)) {
              onDelete(task);
            }
          }}
          title="Delete task"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      )}
    </motion.div>
  );
});

function TaskStatusIcon({ status }: { status: KanbanTask['status'] }) {
  switch (status) {
    case 'pending':
      return <Clock className="h-4 w-4 text-slate-400" />;
    case 'in_progress':
      return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
    case 'blocked':
      return <AlertCircle className="h-4 w-4 text-red-500" />;
    case 'completed':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    default:
      return null;
  }
}

/**
 * In Progress Indicator - Shows real streaming stats
 * Displays: progress %, response length, elapsed time, chunk count
 */
function InProgressIndicator({
  task,
  providerInfo,
  isVerifying = false
}: {
  task: KanbanTask;
  providerInfo: ReturnType<typeof getProviderInfo> | null;
  isVerifying?: boolean;
}) {
  // Extract streaming stats from metadata
  const stats = (task.metadata as Record<string, unknown>)?._streamingStats as {
    chunkCount?: number;
    responseLength?: number;
    elapsedSeconds?: number;
    lastChunkAt?: string;
  } | undefined;

  const progress = task.progress || 0;
  const responseLength = stats?.responseLength || (task.result?.length || 0);
  const chunkCount = stats?.chunkCount || 0;
  const elapsedSeconds = stats?.elapsedSeconds || 0;

  // Check if we're receiving data (had chunks in last 5 seconds)
  const lastChunkTime = stats?.lastChunkAt ? new Date(stats.lastChunkAt).getTime() : 0;
  const isReceiving = lastChunkTime > 0 && (Date.now() - lastChunkTime) < 5000;

  // Format elapsed time
  const formatTime = (sec: number) => {
    if (sec < 60) return `${sec}초`;
    const min = Math.floor(sec / 60);
    const remainSec = sec % 60;
    return `${min}분 ${remainSec}초`;
  };

  return (
    <div className={cn(
      "mb-3 p-2.5 rounded-lg border transition-colors duration-500",
      isVerifying 
        ? "bg-purple-500/10 border-purple-500/30" 
        : "bg-blue-500/5 border-blue-500/20"
    )}>
      {/* Header: Status + Provider */}
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-1.5">
          {isReceiving ? (
            <span className="relative flex h-2.5 w-2.5">
              <span className={cn(
                "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                isVerifying ? "bg-purple-400" : "bg-green-400"
              )}></span>
              <span className={cn(
                "relative inline-flex rounded-full h-2.5 w-2.5",
                isVerifying ? "bg-purple-500" : "bg-green-500"
              )}></span>
            </span>
          ) : (
            <Loader2 className={cn(
              "h-3 w-3 animate-spin",
              isVerifying ? "text-purple-500" : "text-blue-500"
            )} />
          )}
          <span className={cn(
            "text-[11px] font-semibold",
            isVerifying 
              ? "text-purple-600 dark:text-purple-400"
              : (isReceiving ? "text-green-600 dark:text-green-400" : "text-blue-600 dark:text-blue-400")
          )}>
            {isVerifying 
              ? "검증 진행 중..." 
              : (isReceiving ? "응답 수신 중" : "처리 중...")}
          </span>
        </div>
        {providerInfo && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400">
            {providerInfo.icon} {providerInfo.name}
          </span>
        )}
      </div>

      {/* Progress Bar */}
      <div className="mb-2">
        <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
          <span>{isVerifying ? "검증 진행률" : "진행률"}</span>
          <span className="tabular-nums font-medium">{Math.round(progress)}%</span>
        </div>
        <div className="h-2 bg-secondary rounded-full overflow-hidden">
          <motion.div
            className={cn(
              "h-full rounded-full",
              isVerifying
                ? "bg-gradient-to-r from-purple-400 to-purple-600"
                : (isReceiving
                    ? "bg-gradient-to-r from-green-400 to-green-500"
                    : "bg-gradient-to-r from-blue-400 to-blue-500")
            )}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(progress, 100)}%` }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-2 text-[10px]">
        <div className="text-center p-1.5 rounded bg-secondary/50">
          <div className="text-muted-foreground">응답</div>
          <div className="font-semibold tabular-nums text-foreground">
            {responseLength > 1000
              ? `${(responseLength / 1000).toFixed(1)}K`
              : responseLength
            }
            <span className="text-muted-foreground font-normal">자</span>
          </div>
        </div>
        <div className="text-center p-1.5 rounded bg-secondary/50">
          <div className="text-muted-foreground">청크</div>
          <div className="font-semibold tabular-nums text-foreground">
            {chunkCount}
            <span className="text-muted-foreground font-normal">개</span>
          </div>
        </div>
        <div className="text-center p-1.5 rounded bg-secondary/50">
          <div className="text-muted-foreground">경과</div>
          <div className="font-semibold tabular-nums text-foreground">
            {formatTime(elapsedSeconds)}
          </div>
        </div>
      </div>

      {/* Response Preview */}
      {task.result && task.result.length > 0 && (
        <div className="mt-2 p-2 bg-black/5 dark:bg-white/5 rounded border border-border/50 max-h-[60px] overflow-hidden">
          <p className="text-[9px] text-muted-foreground line-clamp-3 font-mono leading-relaxed">
            {task.result.slice(-300)}
          </p>
        </div>
      )}
    </div>
  );
}

function ChecklistProgress({ checklist }: { checklist: KanbanTask['checklist'] }) {
  if (!checklist || checklist.length === 0) return null;

  const completed = checklist.filter((item) => item.completed).length;
  const total = checklist.length;
  const percentage = Math.round((completed / total) * 100);

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
      <CheckCircle2 className="h-3 w-3" />
      <span className="tabular-nums">{completed}/{total}</span>
      <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-green-500 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>
    </div>
  );
}

export const KanbanCardOverlay = React.memo(function KanbanCardOverlay({ task }: { task: KanbanTask }) {
  const providerInfo = task.assignedTo ? getProviderInfo(task.assignedTo) : null;
  const isBlocked = task.status === 'blocked';

  return (
    <motion.div
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={cn(
        'bg-card/90 backdrop-blur-xl border rounded-xl p-4 shadow-2xl rotate-3 scale-105 w-[300px] cursor-grabbing ring-2',
        isBlocked ? 'border-red-500/60 ring-red-500/50 shadow-red-500/20' : 'border-primary/50 ring-primary'
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <h4 className="font-semibold text-sm line-clamp-2 flex-1">{cleanDisplayTitle(task.title)}</h4>
        {isBlocked && <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0" />}
      </div>
      <div className="flex items-center justify-between mt-2">
        {providerInfo && (
          <div className="flex items-center gap-2">
            <span className="text-sm">{providerInfo.icon}</span>
            <span className="text-xs font-medium">{providerInfo.name}</span>
          </div>
        )}
        <TaskStatusIcon status={task.status} />
      </div>
    </motion.div>
  );
});
