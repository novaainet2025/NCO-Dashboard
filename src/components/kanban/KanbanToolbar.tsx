import { useState } from 'react';
import { Search, Filter, RefreshCw, Plus, LayoutGrid, List, X, Play, Zap, RotateCcw, Workflow, Trash2, GitBranch, Square } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { KanbanFilter, AIProviderInfo } from './types';
import { AI_PROVIDERS, KANBAN_COLUMNS } from './types';
import { useKanbanStore, useKanbanFilter } from './hooks/useKanbanStore';
import { AgentSelector } from './AgentSelector';
import type { AIProvider } from '@/types/app';
import type { BatchExecutor, BatchMode } from './hooks/useKanbanBatchExecutor';
import { cn } from '@/lib/utils';

interface KanbanToolbarProps {
  onCreateTask?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  viewMode?: 'board' | 'tree' | 'list';
  onViewModeChange?: (mode: 'board' | 'tree' | 'list') => void;
  sortBy?: 'recent' | 'oldest' | 'title' | 'status';
  onSortChange?: (sortBy: 'recent' | 'oldest' | 'title' | 'status') => void;
  // Unified batch execution
  batchExecutor?: BatchExecutor;
  // Auto-run toggle
  isAutoExecuteEnabled?: boolean;
  onAutoExecuteToggle?: (enabled: boolean) => void;
}

export function KanbanToolbar({
  onCreateTask,
  onRefresh,
  isRefreshing,
  viewMode = 'board',
  onViewModeChange,
  sortBy = 'recent',
  onSortChange,
  batchExecutor,
  isAutoExecuteEnabled,
  onAutoExecuteToggle,
}: KanbanToolbarProps) {
  const [showFilters, setShowFilters] = useState(false);
  const filter = useKanbanFilter();
  const { setFilter, clearFilter, deleteAllTasks } = useKanbanStore();

  const handleDeleteAll = async () => {
    if (window.confirm('Are you sure you want to delete ALL tasks? This action cannot be undone.')) {
      await deleteAllTasks();
    }
  };

  const hasActiveFilters = filter.ai || filter.workspace || filter.status?.length;

  const handleSearchChange = (search: string) => {
    setFilter({ search: search || undefined });
  };

  const handleAIFilterChange = (ai: AIProvider | null) => {
    setFilter({ ai: ai || undefined });
  };

  const handleStatusFilterChange = (status: string[]) => {
    setFilter({ status: status.length ? (status as KanbanFilter['status']) : undefined });
  };

  const handleBatchStart = (mode: BatchMode) => {
    batchExecutor?.startBatch(mode);
  };

  const progress = batchExecutor?.progress;
  const analysis = batchExecutor?.analysis;
  const isRunning = progress?.isRunning ?? false;
  const totalBadge = analysis?.readyCount ?? 0;

  return (
    <div className="space-y-4 mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={filter.search || ''}
            onChange={(e) => handleSearchChange(e.target.value)}
            className={cn(
              'w-full pl-10 pr-10 py-2.5 bg-card border rounded-lg',
              'focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all',
              'placeholder:text-muted-foreground/60'
            )}
          />
          {filter.search && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => handleSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-all"
            >
              <X className="h-3.5 w-3.5" />
            </motion.button>
          )}
        </div>

        <motion.button
          onClick={() => setShowFilters(!showFilters)}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 border rounded-lg transition-all',
            showFilters
              ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20'
              : 'bg-card hover:bg-accent hover:border-accent',
            hasActiveFilters && !showFilters && 'border-primary ring-2 ring-primary/20'
          )}
        >
          <Filter className="h-4 w-4" />
          <span className="hidden sm:inline font-medium">Filters</span>
          {hasActiveFilters && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-5 h-5 bg-primary/20 rounded-full text-xs flex items-center justify-center font-bold"
            >
              {[filter.ai, filter.workspace, ...(filter.status || [])].filter(Boolean).length}
            </motion.span>
          )}
        </motion.button>

        {onViewModeChange && (
          <div className="flex items-center bg-card border rounded-lg overflow-hidden">
            <motion.button
              onClick={() => onViewModeChange('board')}
              whileTap={{ scale: 0.95 }}
              className={cn(
                'p-2.5 transition-all',
                viewMode === 'board'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent text-muted-foreground hover:text-foreground'
              )}
              title="Board view"
            >
              <LayoutGrid className="h-4 w-4" />
            </motion.button>
            <motion.button
              onClick={() => onViewModeChange('tree')}
              whileTap={{ scale: 0.95 }}
              className={cn(
                'p-2.5 transition-all',
                viewMode === 'tree'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent text-muted-foreground hover:text-foreground'
              )}
              title="Tree view (Hierarchy)"
            >
              <GitBranch className="h-4 w-4" />
            </motion.button>
            <motion.button
              onClick={() => onViewModeChange('list')}
              whileTap={{ scale: 0.95 }}
              className={cn(
                'p-2.5 transition-all',
                viewMode === 'list'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent text-muted-foreground hover:text-foreground'
              )}
              title="List view"
            >
              <List className="h-4 w-4" />
            </motion.button>
          </div>
        )}

        {onSortChange && (
          <select
            value={sortBy}
            onChange={(event) => onSortChange(event.target.value as typeof sortBy)}
            className="h-10 px-3 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer hover:border-accent transition-all"
            aria-label="Sort tasks"
          >
            <option value="recent">Sort: Recent</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="title">Sort: Title</option>
            <option value="status">Sort: Status</option>
          </select>
        )}

        {onRefresh && (
          <motion.button
            onClick={onRefresh}
            disabled={isRefreshing}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-2 px-4 py-2.5 bg-card border rounded-lg hover:bg-accent transition-all disabled:opacity-50"
          >
            <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            <span className="hidden sm:inline font-medium">Refresh</span>
          </motion.button>
        )}

        {/* ─── Batch Execution Buttons ─── */}
        {batchExecutor && (
          isRunning && progress ? (
            <BatchProgressBar progress={progress} onCancel={batchExecutor.cancelBatch} />
          ) : (
            <>
              {/* Smart Run - dependency-aware wave execution */}
              <motion.button
                onClick={() => handleBatchStart('smart')}
                disabled={totalBadge === 0}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 rounded-lg transition-all',
                  'bg-purple-600 text-white hover:bg-purple-500',
                  'disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/20'
                )}
                title="Smart batch execution (dependency-aware wave execution)"
              >
                <Workflow className="h-4 w-4" />
                <span className="hidden sm:inline font-medium">Smart Run</span>
                {totalBadge > 0 && (
                  <span className="text-xs bg-white/20 rounded-full px-2 py-0.5 font-bold">
                    {totalBadge}
                  </span>
                )}
                {(analysis?.batchCount ?? 0) > 1 && (
                  <span className="text-xs bg-white/10 rounded px-1.5 py-0.5 font-mono">
                    {analysis?.batchCount} waves
                  </span>
                )}
              </motion.button>

              {/* Run All Pending - execute all pending tasks */}
              <motion.button
                onClick={() => handleBatchStart('all')}
                disabled={(analysis?.totalPending ?? 0) === 0}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 rounded-lg transition-all',
                  'bg-emerald-600 text-white hover:bg-emerald-500',
                  'disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-500/20'
                )}
                title="Execute all pending tasks"
              >
                <Play className="h-4 w-4" />
                <span className="hidden sm:inline font-medium">Run All</span>
                {(analysis?.totalPending ?? 0) > 0 && (
                  <span className="text-xs bg-white/20 rounded-full px-2 py-0.5 font-bold">
                    {analysis?.totalPending}
                  </span>
                )}
              </motion.button>

              {/* Retry Errors - recover and re-execute failed tasks */}
              {(analysis?.errorCount ?? 0) > 0 && (
                <motion.button
                  onClick={() => handleBatchStart('retry')}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2.5 rounded-lg transition-all',
                    'bg-amber-600 text-white hover:bg-amber-500',
                    'shadow-lg shadow-amber-500/20'
                  )}
                  title="Recover and re-execute failed/blocked tasks"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="hidden sm:inline font-medium">Retry Errors</span>
                  <span className="text-xs bg-white/20 rounded-full px-2 py-0.5 font-bold">
                    {analysis?.errorCount}
                  </span>
                </motion.button>
              )}
            </>
          )
        )}

        {onAutoExecuteToggle && (
          <div className="flex items-center gap-2 px-3 py-2 bg-card border rounded-lg shadow-sm">
            <Zap className={cn("h-3.5 w-3.5", isAutoExecuteEnabled ? "text-emerald-500 fill-emerald-500/20" : "text-muted-foreground")} />
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-tight">Auto</span>
            <button
              onClick={() => onAutoExecuteToggle(!isAutoExecuteEnabled)}
              className={cn(
                "relative inline-flex h-5 w-9 items-center rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                isAutoExecuteEnabled ? "bg-emerald-500 shadow-inner" : "bg-muted"
              )}
            >
              <span
                className={cn(
                  "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-md transition-transform duration-300 ease-spring",
                  isAutoExecuteEnabled ? "translate-x-4.5" : "translate-x-1"
                )}
              />
            </button>
          </div>
        )}

        <motion.button
          onClick={handleDeleteAll}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex items-center gap-2 px-4 py-2.5 bg-card border rounded-lg hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-all"
          title="Clear all tasks"
        >
          <Trash2 className="h-4 w-4" />
          <span className="hidden sm:inline font-medium">Clear All</span>
        </motion.button>

        {onCreateTask && (
          <motion.button
            onClick={onCreateTask}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline font-medium">New Task</span>
          </motion.button>
        )}
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-end gap-4 p-4 bg-card border rounded-lg shadow-sm">
              <div className="w-48">
                <AgentSelector
                  selectedProvider={filter.ai || null}
                  onChange={handleAIFilterChange}
                  showLabel={true}
                />
              </div>

              <div className="flex-1 min-w-48">
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Status
                </label>
                <div className="flex flex-wrap gap-2">
                  {KANBAN_COLUMNS.map((column) => {
                    const isActive = filter.status?.includes(column.id);
                    return (
                      <motion.button
                        key={column.id}
                        onClick={() => {
                          const current = filter.status || [];
                          if (isActive) {
                            handleStatusFilterChange(current.filter((s) => s !== column.id));
                          } else {
                            handleStatusFilterChange([...current, column.id]);
                          }
                        }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-sm border transition-all font-medium',
                          isActive
                            ? 'bg-primary text-primary-foreground border-primary shadow-md'
                            : 'hover:bg-accent border-border text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {column.icon} {column.title}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {hasActiveFilters && (
                <motion.button
                  onClick={clearFilter}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-all"
                >
                  Clear all
                </motion.button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hasActiveFilters && !showFilters && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-2 text-sm"
          >
            <span className="text-muted-foreground">Active filters:</span>
            {filter.ai && (
              <FilterTag
                label={AI_PROVIDERS.find((p) => p.id === filter.ai)?.name || filter.ai}
                onRemove={() => handleAIFilterChange(null)}
              />
            )}
            {filter.status?.map((status) => (
              <FilterTag
                key={status}
                label={KANBAN_COLUMNS.find((c) => c.id === status)?.title || status}
                onRemove={() =>
                  handleStatusFilterChange((filter.status || []).filter((s) => s !== status))
                }
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Batch Progress Bar ───────────────────────────────────

function BatchProgressBar({ progress, onCancel }: { progress: import('./hooks/useKanbanBatchExecutor').BatchProgress; onCancel: () => void }) {
  const pct = progress.totalTasks > 0
    ? Math.round(((progress.completedCount + progress.failedCount) / progress.totalTasks) * 100)
    : 0;

  const modeLabel = progress.mode === 'smart' ? 'Smart'
    : progress.mode === 'all' ? 'All'
    : progress.mode === 'parallel' ? 'Parallel'
    : 'Retry';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative flex items-center gap-3 px-4 py-2.5 rounded-lg border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/30 shadow-lg shadow-purple-500/10 overflow-hidden min-w-[280px]"
    >
      {/* Progress bar background */}
      <motion.div
        className="absolute inset-0 bg-purple-200/50 dark:bg-purple-800/30"
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      />

      <div className="relative flex items-center gap-3 w-full">
        <Workflow className="h-4 w-4 text-purple-600 dark:text-purple-400 animate-spin" />

        <div className="flex-1 flex items-center gap-2 text-sm font-medium text-purple-700 dark:text-purple-300">
          <span>{modeLabel}</span>
          <span className="text-purple-500 dark:text-purple-400">
            {progress.completedCount}/{progress.totalTasks}
          </span>
          <span className="text-xs text-purple-400 dark:text-purple-500">
            Wave {progress.currentWave + 1}/{progress.totalWaves}
          </span>
          {progress.runningCount > 0 && (
            <span className="text-xs bg-purple-200 dark:bg-purple-800 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded-full">
              {progress.runningCount} active
            </span>
          )}
          {progress.failedCount > 0 && (
            <span className="text-xs bg-red-200 dark:bg-red-900 text-red-700 dark:text-red-300 px-1.5 py-0.5 rounded-full">
              {progress.failedCount} failed
            </span>
          )}
        </div>

        <motion.button
          onClick={onCancel}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="p-1 rounded-md hover:bg-purple-200 dark:hover:bg-purple-800 text-purple-500 hover:text-purple-700 dark:hover:text-purple-300 transition-all"
          title="Cancel batch"
        >
          <Square className="h-3.5 w-3.5" />
        </motion.button>
      </div>
    </motion.div>
  );
}

function FilterTag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="inline-flex items-center gap-1 px-2 py-1 bg-accent rounded-full text-xs border border-border/50"
    >
      {label}
      <motion.button
        onClick={onRemove}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="hover:text-destructive transition-colors"
      >
        <X className="h-3 w-3" />
      </motion.button>
    </motion.span>
  );
}
