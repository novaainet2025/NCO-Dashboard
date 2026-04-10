/**
 * Task Details Panel
 * vibe-kanban 스타일의 상세 태스크 패널
 */

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Edit2, Trash2, Play, RefreshCw, Clock, AlertCircle,
  CheckCircle2, Loader2, MoreHorizontal, ChevronDown, Save, Plus,
  Sparkles, Hash, Copy, Check, Users, GitBranch, RotateCcw, Maximize2
} from 'lucide-react';
import type { TaskDetailsProps, KanbanTask, KanbanStatus, KanbanChecklistItem, TaskExecutionMode } from '../types';
import { KANBAN_COLUMNS, getProviderInfo } from '../types';
import { AgentSelector } from '../AgentSelector';
import { useKanbanStore } from '../hooks/useKanbanStore';
import { TaskResultModal } from '../modals/TaskResultModal';
import type { AIProvider } from '@/types/app';
import { cn } from '@/lib/utils';

export function TaskDetails({ task, onClose, onUpdate, onDelete, onRetry }: TaskDetailsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState(task.title);
  const [editedDescription, setEditedDescription] = useState(task.description || '');
  const [editedPrompt, setEditedPrompt] = useState(task.prompt || '');
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);

  const needsReview = (task.metadata as any)?._needsReview === true;

  // CRITICAL FIX: Sync edited state when task prop changes (e.g., after save + refetch)
  // Without this, useState only uses initial value and doesn't update on prop changes
  useEffect(() => {
    // Only sync if NOT currently editing (don't overwrite user's unsaved changes)
    if (!isEditing) {
      setEditedTitle(task.title);
      setEditedDescription(task.description || '');
      setEditedPrompt(task.prompt || '');
    }
  }, [task.id, task.title, task.description, task.prompt, isEditing]);

  // Check if content has been edited
  const hasEdits = editedTitle !== task.title ||
    editedDescription !== (task.description || '') ||
    editedPrompt !== (task.prompt || '');

  const handleCopyId = useCallback(() => {
    navigator.clipboard.writeText(task.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  }, [task.id]);

  const handleSave = useCallback(() => {
    onUpdate({
      title: editedTitle,
      description: editedDescription || undefined,
      prompt: editedPrompt || undefined,
    });
    setIsEditing(false);
  }, [editedTitle, editedDescription, editedPrompt, onUpdate]);

  // Edit & Retry: Save edits and trigger retry in one action
  const handleEditAndRetry = useCallback(async () => {
    setIsRetrying(true);
    try {
      // First save the edited content with flags to allow re-execution
      await onUpdate({
        title: editedTitle,
        description: editedDescription || undefined,
        prompt: editedPrompt || undefined,
        error: undefined, // Clear error
        result: undefined, // Clear old result
        progress: 0,
        metadata: {
          ...task.metadata,
          _autoExecuteAttempted: false, // Allow re-execution
          _needsReview: false,
          _retryCount: ((task.metadata as any)?._retryCount || 0) + 1,
          _lastEditedAt: new Date().toISOString(),
        },
      });
      setIsEditing(false);
      // Then trigger retry (which will move to in_progress)
      if (onRetry) {
        onRetry();
      }
    } finally {
      setIsRetrying(false);
    }
  }, [editedTitle, editedDescription, editedPrompt, task.metadata, onUpdate, onRetry]);

  const handleApprove = useCallback(async () => {
    await onUpdate({
      status: 'completed',
      error: undefined,
      metadata: {
        ...task.metadata,
        _needsReview: false,
        _reviewedAt: new Date().toISOString(),
        _reviewedBy: 'user',
      },
    });
    onClose();
  }, [task.metadata, onUpdate, onClose]);

  const handleReject = useCallback(async () => {
    await onUpdate({
      status: 'blocked',
      metadata: {
        ...task.metadata,
        _needsReview: false,
        _rejectedAt: new Date().toISOString(),
      },
    });
    setIsEditing(true);
  }, [task.metadata, onUpdate]);

  const handleStatusChange = useCallback((status: KanbanStatus) => {
    onUpdate({ status });
    setShowStatusMenu(false);
  }, [onUpdate]);

  const handlePriorityChange = useCallback((priority: KanbanTask['priority']) => {
    onUpdate({ priority });
  }, [onUpdate]);

  const handleAssigneeChange = useCallback((assignedTo: AIProvider | null) => {
    onUpdate({ assignedTo: assignedTo || undefined });
  }, [onUpdate]);

  const handleMultiAIChange = useCallback((assignedAIs: AIProvider[]) => {
    onUpdate({
      assignedAIs: assignedAIs.length > 0 ? assignedAIs : undefined,
      // If single AI not set but multi-AI has values, set first one as primary
      assignedTo: assignedAIs.length > 0 && !task.assignedTo ? assignedAIs[0] : task.assignedTo,
    });
  }, [onUpdate, task.assignedTo]);

  const handleExecutionModeChange = useCallback((executionMode: TaskExecutionMode) => {
    onUpdate({ executionMode });
  }, [onUpdate]);

  const handleAddChecklistItem = useCallback(() => {
    if (!newChecklistItem.trim()) return;

    const newItem: KanbanChecklistItem = {
      id: `check-${Date.now()}`,
      content: newChecklistItem.trim(),
      completed: false,
    };

    const updatedChecklist = [...(task.checklist || []), newItem];
    onUpdate({ checklist: updatedChecklist });
    setNewChecklistItem('');
  }, [newChecklistItem, task.checklist, onUpdate]);

  const handleToggleChecklistItem = useCallback((itemId: string) => {
    const updatedChecklist = (task.checklist || []).map(item =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    onUpdate({ checklist: updatedChecklist });
  }, [task.checklist, onUpdate]);

  const handleRemoveChecklistItem = useCallback((itemId: string) => {
    const updatedChecklist = (task.checklist || []).filter(item => item.id !== itemId);
    onUpdate({ checklist: updatedChecklist });
  }, [task.checklist, onUpdate]);

  const providerInfo = task.assignedTo ? getProviderInfo(task.assignedTo) : null;

  return (
    <motion.div
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed right-0 top-0 bottom-0 w-96 bg-card border-l shadow-2xl z-50 flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-card sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <TaskStatusIcon status={task.status} />
          <span className="font-semibold">Task Details</span>
        </div>
        <div className="flex items-center gap-1">
          {isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(false)}
                className="p-2 rounded hover:bg-accent text-muted-foreground"
                title="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
              <button
                onClick={handleSave}
                className="p-2 rounded bg-primary text-primary-foreground"
                title="Save"
              >
                <Save className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 rounded hover:bg-accent"
                title="Edit"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded hover:bg-accent"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Title */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Title
          </label>
          {isEditing ? (
            <input
              type="text"
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              className="w-full mt-1 px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
          ) : (
            <h3 className="text-lg font-semibold mt-1">{task.title}</h3>
          )}
        </div>

        {/* Description */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Description
          </label>
          {isEditing ? (
            <textarea
              value={editedDescription}
              onChange={(e) => setEditedDescription(e.target.value)}
              rows={3}
              className="w-full mt-1 px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              placeholder="Add a description..."
            />
          ) : (
            <p className="text-sm mt-1 text-muted-foreground">
              {task.description || 'No description'}
            </p>
          )}
        </div>

        {(isEditing || task.prompt) && (
          <div>
            <label className="text-xs font-medium text-blue-500 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              AI Prompt
            </label>
            {isEditing ? (
              <textarea
                value={editedPrompt}
                onChange={(e) => setEditedPrompt(e.target.value)}
                rows={5}
                className="w-full mt-1 px-3 py-2 bg-background border border-blue-200 dark:border-blue-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none font-mono text-xs"
                placeholder="Enter the exact prompt for the AI..."
              />
            ) : (
              <pre className="mt-1 text-xs bg-blue-500/5 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap font-mono border border-blue-500/10">
                {task.prompt}
              </pre>
            )}
            {isEditing && (
              <p className="text-[10px] text-muted-foreground mt-1">
                This is the actual command sent to the AI.
              </p>
            )}
          </div>
        )}

        {/* Status */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Status
          </label>
          <div className="relative mt-1">
            <button
              onClick={() => setShowStatusMenu(!showStatusMenu)}
              className="w-full flex items-center justify-between px-3 py-2 bg-background border rounded-lg hover:bg-accent"
            >
              <StatusBadge status={task.status} />
              <ChevronDown className={cn('h-4 w-4 transition-transform', showStatusMenu && 'rotate-180')} />
            </button>
            <AnimatePresence>
              {showStatusMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute z-20 w-full mt-1 bg-card border rounded-lg shadow-lg py-1"
                >
                  {KANBAN_COLUMNS.map((column) => (
                    <button
                      key={column.id}
                      onClick={() => handleStatusChange(column.id)}
                      className={cn(
                        'w-full flex items-center gap-2 px-3 py-2 hover:bg-accent text-left',
                        task.status === column.id && 'bg-primary/10'
                      )}
                    >
                      <span>{column.icon}</span>
                      <span>{column.title}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {((task.metadata as any)?._retryCount > 0 || (task.metadata as any)?._lastError) && (
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <RotateCcw className="h-3 w-3" />
              Execution History
            </label>
            <div className="mt-2 space-y-2">
              <div className="text-xs p-3 rounded-lg bg-accent/30 border border-border/50">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold flex items-center gap-1">
                    <Hash className="h-3 w-3" />
                    Attempt #{(task.metadata as any)._retryCount || 1}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {(task.metadata as any)._executionStartedAt 
                      ? new Date((task.metadata as any)._executionStartedAt).toLocaleTimeString() 
                      : 'Recent'}
                  </span>
                </div>
                {(task.metadata as any)._lastError && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-medium text-red-500 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      Last Error
                    </p>
                    <p className="text-red-500/80 font-mono text-[10px] line-clamp-3 leading-relaxed break-all bg-red-500/5 p-1.5 rounded border border-red-500/10">
                      {(task.metadata as any)._lastError}
                    </p>
                  </div>
                )}
                {task.result && task.status === 'completed' && (
                  <div className="mt-2 pt-2 border-t border-border/50">
                    <p className="text-[10px] font-medium text-green-600 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Successful Completion
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Assigned AI - Single */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Primary AI
          </label>
          <div className="mt-1">
            <AgentSelector
              selectedProvider={task.assignedTo || null}
              onChange={handleAssigneeChange}
              showLabel={false}
            />
          </div>
        </div>

        {/* Assigned AIs - Multiple for Parallel Execution */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <Users className="h-3 w-3" />
            Parallel AIs (Optional)
          </label>
          <div className="mt-1">
            <AgentSelector
              selectedProvider={null}
              onChange={() => {}}
              multiple={true}
              selectedProviders={task.assignedAIs || []}
              onMultiChange={handleMultiAIChange}
              showLabel={false}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">
            Select multiple AIs to run this task in parallel
          </p>
        </div>

        {/* Execution Mode - Only show if multiple AIs assigned */}
        {(task.assignedAIs && task.assignedAIs.length > 1) && (
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <GitBranch className="h-3 w-3" />
              Execution Mode
            </label>
            <div className="flex gap-2 mt-1">
              {(['parallel', 'round-robin', 'consensus'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => handleExecutionModeChange(mode)}
                  className={cn(
                    'flex-1 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors',
                    task.executionMode === mode ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'
                  )}
                >
                  {mode === 'round-robin' ? 'Round Robin' : mode}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              {task.executionMode === 'parallel' && 'All AIs run simultaneously'}
              {task.executionMode === 'round-robin' && 'AIs take turns in sequence'}
              {task.executionMode === 'consensus' && 'AIs discuss and reach agreement'}
              {!task.executionMode && 'Select how multiple AIs should execute this task'}
            </p>
          </div>
        )}

        {/* Priority */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Priority
          </label>
          <div className="flex gap-2 mt-1">
            {(['low', 'medium', 'high', 'critical'] as const).map((p) => (
              <button
                key={p}
                onClick={() => handlePriorityChange(p)}
                className={cn(
                  'flex-1 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors',
                  task.priority === p ? getPriorityStyle(p) : 'hover:bg-accent'
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Progress */}
        {task.progress !== undefined && (
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Progress
            </label>
            <div className="mt-1 flex items-center gap-3">
              <div className="flex-1 h-2 bg-accent rounded-full overflow-hidden">
                <motion.div
                  className={cn(
                    'h-full rounded-full',
                    task.progress >= 100 ? 'bg-green-500' : 'bg-primary'
                  )}
                  initial={{ width: 0 }}
                  animate={{ width: `${task.progress}%` }}
                />
              </div>
              <span className="text-sm font-mono w-12 text-right">{task.progress}%</span>
            </div>
          </div>
        )}

        {/* Checklist */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
            Checklist
            {task.checklist && task.checklist.length > 0 && (
              <span className="text-xs">
                {task.checklist.filter(i => i.completed).length}/{task.checklist.length}
              </span>
            )}
          </label>
          <div className="mt-2 space-y-2">
            {task.checklist?.map((item) => (
              <div key={item.id} className="flex items-center gap-2 group">
                <button
                  onClick={() => handleToggleChecklistItem(item.id)}
                  className={cn(
                    'w-5 h-5 rounded border flex items-center justify-center flex-shrink-0',
                    item.completed
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'hover:border-primary'
                  )}
                >
                  {item.completed && <CheckCircle2 className="h-3 w-3" />}
                </button>
                <span className={cn(
                  'flex-1 text-sm',
                  item.completed && 'line-through text-muted-foreground'
                )}>
                  {item.content}
                </span>
                <button
                  onClick={() => handleRemoveChecklistItem(item.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-destructive hover:bg-destructive/10 rounded"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}

            {/* Add new item */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newChecklistItem}
                onChange={(e) => setNewChecklistItem(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddChecklistItem()}
                placeholder="Add item..."
                className="flex-1 px-2 py-1 text-sm bg-background border rounded focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={handleAddChecklistItem}
                disabled={!newChecklistItem.trim()}
                className="p-1 text-primary hover:bg-primary/10 rounded disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Tags */}
        {task.tags && task.tags.length > 0 && (
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Tags
            </label>
            <div className="flex flex-wrap gap-1 mt-1">
              {task.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 bg-accent rounded-full text-xs"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Timestamps */}
        <div className="text-xs text-muted-foreground space-y-1 pt-4 border-t">
          <div className="flex items-center gap-2">
            <Clock className="h-3 w-3" />
            <span>Created: {new Date(task.createdAt).toLocaleString()}</span>
          </div>
          {task.updatedAt && (
            <div className="flex items-center gap-2">
              <RefreshCw className="h-3 w-3" />
              <span>Updated: {new Date(task.updatedAt).toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Task ID */}
        <div className="pt-4 border-t">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <Hash className="h-3 w-3" />
            Task ID
          </label>
          <div className="mt-1 flex items-center gap-2">
            <code className="flex-1 text-xs bg-accent px-3 py-2 rounded-lg font-mono truncate select-all">
              {task.id}
            </code>
            <button
              onClick={handleCopyId}
              className={cn(
                "p-2 rounded-lg transition-colors",
                copiedId
                  ? "bg-green-500/20 text-green-500"
                  : "bg-accent hover:bg-accent/80 text-muted-foreground"
              )}
              title={copiedId ? "Copied!" : "Copy ID"}
            >
              {copiedId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Result */}
        {task.result && (
          <div className="pt-4 border-t">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Result
              </label>
              <button
                onClick={() => setShowResultModal(true)}
                className="text-[10px] text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1 px-2 py-1 rounded hover:bg-blue-500/5 transition-colors"
              >
                <Maximize2 className="h-3 w-3" />
                Full View
              </button>
            </div>
            <pre className="mt-1 text-xs bg-accent p-3 rounded-lg overflow-x-auto max-h-48 whitespace-pre-wrap">
              {task.result}
            </pre>
          </div>
        )}

        {/* Error */}
        {task.error && (
          <div className="pt-4 border-t">
            <label className="text-xs font-medium text-red-500 uppercase tracking-wider flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Error
            </label>
            <pre className="mt-1 text-xs bg-red-500/10 text-red-500 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
              {task.error}
            </pre>
          </div>
        )}
      </div>

      {/* Result Modal */}
      <TaskResultModal
        isOpen={showResultModal}
        onClose={() => setShowResultModal(false)}
        task={task}
      />

      {/* Footer Actions */}
      <div className="p-4 border-t bg-card flex flex-col gap-2">
        {needsReview && (
          <div className="mb-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
            <div className="flex items-center gap-2 mb-2 text-amber-600 font-medium text-sm">
              <AlertCircle className="h-4 w-4" />
              <span>Review Required</span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              This task failed verification or encountered errors. Please review the result.
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleApprove}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve & Complete
              </button>
              <button
                onClick={handleReject}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-500/10 text-red-600 border border-red-500/20 rounded-lg hover:bg-red-500/20 text-sm font-medium"
              >
                <X className="h-4 w-4" />
                Reject & Fix
              </button>
            </div>
          </div>
        )}

        {/* Edit & Retry button for blocked tasks when editing with changes */}
        {task.status === 'blocked' && isEditing && hasEdits && onRetry && (
          <button
            onClick={handleEditAndRetry}
            disabled={isRetrying}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-green-600 text-white rounded-lg hover:from-blue-700 hover:to-green-700 disabled:opacity-50 font-medium shadow-lg"
          >
            {isRetrying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Edit2 className="h-4 w-4" />
                <span>Save & Retry with Edited Prompt</span>
              </>
            )}
          </button>
        )}

        <div className="flex gap-2">
          {/* Execute/Retry button for pending and blocked states (when not editing with changes) */}
          {(task.status === 'pending' || task.status === 'blocked') && onRetry && !(task.status === 'blocked' && isEditing && hasEdits) && (
            <button
              onClick={onRetry}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              <Play className="h-4 w-4" />
              {task.status === 'blocked' ? 'Retry' : 'Execute'}
            </button>
          )}
          {/* Fallback Start button when onRetry not provided */}
          {task.status === 'pending' && !onRetry && (
            <button
              onClick={() => handleStatusChange('in_progress')}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
            >
              <Play className="h-4 w-4" />
              Start
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => {
                if (confirm('Are you sure you want to delete this task?')) {
                  onDelete();
                }
              }}
              className="px-4 py-2 text-destructive border border-destructive/50 rounded-lg hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Hint for blocked tasks */}
        {task.status === 'blocked' && !isEditing && (
          <p className="text-xs text-muted-foreground text-center">
            💡 Click Edit above to modify the prompt before retrying
          </p>
        )}
      </div>
    </motion.div>
  );
}

function TaskStatusIcon({ status }: { status: KanbanStatus }) {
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

function StatusBadge({ status }: { status: KanbanStatus }) {
  const config = KANBAN_COLUMNS.find(c => c.id === status);
  if (!config) return null;

  const colorMap: Record<string, string> = {
    slate: 'bg-slate-500/10 text-slate-500',
    blue: 'bg-blue-500/10 text-blue-500',
    red: 'bg-red-500/10 text-red-500',
    green: 'bg-green-500/10 text-green-500',
    emerald: 'bg-emerald-500/10 text-emerald-500',
  };

  return (
    <span className={cn('px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1', colorMap[config.color])}>
      <span>{config.icon}</span>
      {config.title}
    </span>
  );
}

function getPriorityStyle(priority: KanbanTask['priority']): string {
  switch (priority) {
    case 'critical':
      return 'bg-red-500 text-white border-red-500';
    case 'high':
      return 'bg-orange-500 text-white border-orange-500';
    case 'medium':
      return 'bg-yellow-500 text-white border-yellow-500';
    case 'low':
      return 'bg-green-500 text-white border-green-500';
    default:
      return 'bg-accent';
  }
}

export default TaskDetails;
