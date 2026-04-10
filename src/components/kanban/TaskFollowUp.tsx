/**
 * Task Follow-Up Component
 * 태스크 완료 후 후속 작업 관리
 */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, ChevronDown, ChevronRight, ArrowRight, Link2,
  Trash2, Clock, CheckCircle2, AlertCircle
} from 'lucide-react';
import type { KanbanTask, KanbanStatus } from './types';
import { AgentSelectorCompact } from './AgentSelector';
import { useKanbanStore } from './hooks/useKanbanStore';
import type { AIProvider } from '@/types/app';
import { cn } from '@/lib/utils';

interface TaskFollowUpProps {
  parentTask: KanbanTask;
  followUpTasks: KanbanTask[];
  onCreateFollowUp: (task: Partial<KanbanTask>) => Promise<void>;
  onRemoveFollowUp?: (taskId: string) => void;
  className?: string;
}

export function TaskFollowUp({
  parentTask,
  followUpTasks,
  onCreateFollowUp,
  onRemoveFollowUp,
  className,
}: TaskFollowUpProps) {
  const [isExpanded, setIsExpanded] = useState(followUpTasks.length > 0);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newAssignedTo, setNewAssignedTo] = useState<AIProvider | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const { selectTask } = useKanbanStore();

  const handleCreate = useCallback(async () => {
    if (!newTitle.trim()) return;

    setIsCreating(true);
    try {
      await onCreateFollowUp({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        assignedTo: newAssignedTo || parentTask.assignedTo,
        parentId: parentTask.id,
        status: 'pending',
        workspace: parentTask.workspace,
        tags: [...(parentTask.tags || []), 'follow-up'],
      });

      setNewTitle('');
      setNewDescription('');
      setNewAssignedTo(null);
      setShowCreateForm(false);
    } finally {
      setIsCreating(false);
    }
  }, [newTitle, newDescription, newAssignedTo, parentTask, onCreateFollowUp]);

  const completedCount = followUpTasks.filter(t => t.status === 'completed').length;

  return (
    <div className={cn('border rounded-lg', className)}>
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-3 hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          )}
          <Link2 className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium text-sm">Follow-up Tasks</span>
          {followUpTasks.length > 0 && (
            <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
              {completedCount}/{followUpTasks.length}
            </span>
          )}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowCreateForm(true);
            setIsExpanded(true);
          }}
          className="p-1 rounded hover:bg-accent"
          title="Add follow-up task"
        >
          <Plus className="h-4 w-4" />
        </button>
      </button>

      {/* Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-2">
              {/* Follow-up Task List */}
              {followUpTasks.length > 0 ? (
                <div className="space-y-2">
                  {followUpTasks.map((task) => (
                    <FollowUpTaskItem
                      key={task.id}
                      task={task}
                      onClick={() => selectTask(task.id)}
                      onRemove={onRemoveFollowUp ? () => onRemoveFollowUp(task.id) : undefined}
                    />
                  ))}
                </div>
              ) : !showCreateForm && (
                <p className="text-sm text-muted-foreground text-center py-2">
                  No follow-up tasks yet
                </p>
              )}

              {/* Create Form */}
              <AnimatePresence>
                {showCreateForm && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="p-3 bg-accent/50 rounded-lg space-y-3"
                  >
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Follow-up task title..."
                      className="w-full px-3 py-2 text-sm bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      autoFocus
                    />

                    <textarea
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Description (optional)..."
                      rows={2}
                      className="w-full px-3 py-2 text-sm bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    />

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Assign to:</span>
                        <AgentSelectorCompact
                          selectedProvider={newAssignedTo || parentTask.assignedTo || null}
                          onChange={setNewAssignedTo}
                        />
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => setShowCreateForm(false)}
                          className="px-3 py-1.5 text-sm border rounded-lg hover:bg-accent"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleCreate}
                          disabled={!newTitle.trim() || isCreating}
                          className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
                        >
                          {isCreating ? 'Creating...' : 'Create'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Quick Add */}
              {!showCreateForm && (
                <button
                  onClick={() => setShowCreateForm(true)}
                  className="w-full flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground border border-dashed rounded-lg hover:border-primary hover:text-primary transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Add follow-up task
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FollowUpTaskItem({
  task,
  onClick,
  onRemove,
}: {
  task: KanbanTask;
  onClick: () => void;
  onRemove?: () => void;
}) {
  const statusIcon = {
    pending: <Clock className="h-3 w-3 text-slate-400" />,
    in_progress: <ArrowRight className="h-3 w-3 text-blue-500" />,
    blocked: <AlertCircle className="h-3 w-3 text-red-500" />,
    completed: <CheckCircle2 className="h-3 w-3 text-emerald-500" />,
  };

  const isCompleted = task.status === 'completed';

  return (
    <div
      className={cn(
        'group flex items-center gap-2 p-2 rounded-lg cursor-pointer',
        'hover:bg-accent transition-colors',
        isCompleted && 'opacity-60'
      )}
      onClick={onClick}
    >
      {statusIcon[task.status]}

      <span className={cn(
        'flex-1 text-sm truncate',
        isCompleted && 'line-through'
      )}>
        {task.title}
      </span>

      {task.assignedTo && (
        <span className="text-xs text-muted-foreground">
          {task.assignedTo}
        </span>
      )}

      {onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="opacity-0 group-hover:opacity-100 p-1 text-destructive hover:bg-destructive/10 rounded"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

// Suggested Follow-ups based on task result
export function SuggestedFollowUps({
  parentTask,
  onAcceptSuggestion,
}: {
  parentTask: KanbanTask;
  onAcceptSuggestion: (suggestion: Partial<KanbanTask>) => void;
}) {
  const [suggestions] = useState<Partial<KanbanTask>[]>(() => {
    // Generate suggestions based on task result/status
    const suggestions: Partial<KanbanTask>[] = [];

    if (parentTask.status === 'completed') {
      suggestions.push({
        title: `Review: ${parentTask.title}`,
        description: `Review the completed task and verify results`,
        tags: ['review'],
      });
    }

    if (parentTask.error) {
      suggestions.push({
        title: `Fix: ${parentTask.title}`,
        description: `Address the error: ${parentTask.error.substring(0, 100)}...`,
        tags: ['bugfix'],
      });
    }

    if (parentTask.result?.includes('TODO') || parentTask.result?.includes('FIXME')) {
      suggestions.push({
        title: `Clean up: ${parentTask.title}`,
        description: `Address TODOs and FIXMEs from the previous task`,
        tags: ['cleanup'],
      });
    }

    return suggestions;
  });

  if (suggestions.length === 0) return null;

  return (
    <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
      <h4 className="text-sm font-medium text-blue-600 mb-2">Suggested Follow-ups</h4>
      <div className="space-y-2">
        {suggestions.map((suggestion, index) => (
          <div
            key={index}
            className="flex items-center justify-between p-2 bg-background rounded-lg"
          >
            <span className="text-sm">{suggestion.title}</span>
            <button
              onClick={() => onAcceptSuggestion(suggestion)}
              className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Add
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TaskFollowUp;
