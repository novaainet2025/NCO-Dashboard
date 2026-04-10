import { useState, useMemo } from 'react';
import { Filter, X, ChevronDown, Hash, Key } from 'lucide-react';
import { useFilters } from '@/context/FilterContext';
import { useDaemons, useWorkspaces, useTasks } from '@/lib/hooks';
import { getAllTags, getAllKeywords } from '@/lib/taskUtils';
import type { TaskStatus } from '@/types/api';

const statusOptions: { value: TaskStatus; label: string; color: string }[] = [
  { value: 'pending', label: 'Pending', color: 'bg-yellow-500' },
  { value: 'running', label: 'Running', color: 'bg-blue-500' },
  { value: 'completed', label: 'Completed', color: 'bg-green-500' },
  { value: 'failed', label: 'Failed', color: 'bg-red-500' },
  { value: 'invalid', label: 'Invalid', color: 'bg-muted' },
];

export function FiltersPanel() {
  const { filters, setStatusFilter, setAIFilter, setWorkspaceFilter, setTagsFilter, setKeywordsFilter, setSearchQuery, resetFilters } = useFilters();
  const { data: daemonsData } = useDaemons();
  const { data: workspacesData } = useWorkspaces();
  const { data: tasksData } = useTasks();

  const [isOpen, setIsOpen] = useState(false);

  const daemons = daemonsData?.daemons || [];
  const workspaces = workspacesData?.workspaces || [];

  // Extract all unique tags and keywords from tasks
  const allTags = useMemo(() => {
    if (!tasksData?.tasks) return [];
    return getAllTags(tasksData.tasks);
  }, [tasksData]);

  const allKeywords = useMemo(() => {
    if (!tasksData?.tasks) return [];
    // Limit to top 20 most common keywords
    return getAllKeywords(tasksData.tasks).slice(0, 20);
  }, [tasksData]);

  const toggleStatus = (status: TaskStatus) => {
    const newStatuses = filters.status.includes(status)
      ? filters.status.filter((s) => s !== status)
      : [...filters.status, status];
    setStatusFilter(newStatuses);
  };

  const toggleAI = (ai: string) => {
    const newAIs = filters.ai.includes(ai)
      ? filters.ai.filter((a) => a !== ai)
      : [...filters.ai, ai];
    setAIFilter(newAIs);
  };

  const toggleWorkspace = (workspace: string) => {
    const newWorkspaces = filters.workspace.includes(workspace)
      ? filters.workspace.filter((w) => w !== workspace)
      : [...filters.workspace, workspace];
    setWorkspaceFilter(newWorkspaces);
  };

  const toggleTag = (tag: string) => {
    const newTags = filters.tags?.includes(tag)
      ? filters.tags.filter((t) => t !== tag)
      : [...(filters.tags || []), tag];
    setTagsFilter(newTags);
  };

  const toggleKeyword = (keyword: string) => {
    const newKeywords = filters.keywords?.includes(keyword)
      ? filters.keywords.filter((k) => k !== keyword)
      : [...(filters.keywords || []), keyword];
    setKeywordsFilter(newKeywords);
  };

  const activeFilterCount =
    filters.status.length +
    filters.ai.length +
    filters.workspace.length +
    (filters.tags?.length || 0) +
    (filters.keywords?.length || 0) +
    (filters.searchQuery ? 1 : 0);

  return (
    <div className="bg-card border rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 font-semibold hover:text-primary transition-colors"
        >
          <Filter className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="px-2 py-0.5 bg-primary text-primary-foreground text-xs rounded-full">
              {activeFilterCount}
            </span>
          )}
          <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {activeFilterCount > 0 && (
          <button
            onClick={resetFilters}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
          >
            <X className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {/* Filter Content */}
      {isOpen && (
        <div className="p-4 space-y-4">
          {/* Search */}
          <div>
            <label className="text-sm font-medium mb-2 block">Search</label>
            <input
              type="text"
              placeholder="Search tasks..."
              value={filters.searchQuery || ''}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 bg-background border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Status Filter */}
          <div>
            <label className="text-sm font-medium mb-2 block">Status</label>
            <div className="flex flex-wrap gap-2">
              {statusOptions.map(({ value, label, color }) => (
                <button
                  key={value}
                  onClick={() => toggleStatus(value)}
                  className={`px-3 py-1.5 rounded-md text-sm border transition-all ${
                    filters.status.includes(value)
                      ? `${color} text-white border-transparent`
                      : 'bg-background hover:bg-muted border-border'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* AI Filter */}
          <div>
            <label className="text-sm font-medium mb-2 block">AI Agent</label>
            <div className="flex flex-wrap gap-2">
              {daemons.map((daemon) => (
                <button
                  key={daemon.name}
                  onClick={() => toggleAI(daemon.name)}
                  className={`px-3 py-1.5 rounded-md text-sm border transition-all capitalize ${
                    filters.ai.includes(daemon.name)
                      ? 'bg-primary text-primary-foreground border-transparent'
                      : 'bg-background hover:bg-muted border-border'
                  }`}
                >
                  {daemon.name}
                  {daemon.status === 'running' && (
                    <span className="ml-1.5 inline-block w-2 h-2 bg-green-500 rounded-full" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Workspace Filter */}
          {workspaces.length > 0 && (
            <div>
              <label className="text-sm font-medium mb-2 block">Workspace</label>
              <div className="flex flex-wrap gap-2">
                {workspaces.map((workspace) => (
                  <button
                    key={workspace.id}
                    onClick={() => toggleWorkspace(workspace.id)}
                    className={`px-3 py-1.5 rounded-md text-sm border transition-all ${
                      filters.workspace.includes(workspace.id)
                        ? 'bg-primary text-primary-foreground border-transparent'
                        : 'bg-background hover:bg-muted border-border'
                    }`}
                  >
                    {workspace.name || workspace.id}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tags Filter */}
          {allTags.length > 0 && (
            <div>
              <label className="text-sm font-medium mb-2 block flex items-center gap-1.5">
                <Hash className="h-4 w-4" />
                Tags
              </label>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 rounded-md text-sm border transition-all flex items-center gap-1 ${
                      filters.tags?.includes(tag)
                        ? 'bg-primary text-primary-foreground border-transparent'
                        : 'bg-background hover:bg-muted border-border'
                    }`}
                  >
                    <Hash className="h-3 w-3" />
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Keywords Filter */}
          {allKeywords.length > 0 && (
            <div>
              <label className="text-sm font-medium mb-2 block flex items-center gap-1.5">
                <Key className="h-4 w-4" />
                Keywords (Top 20)
              </label>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {allKeywords.map((keyword) => (
                  <button
                    key={keyword}
                    onClick={() => toggleKeyword(keyword)}
                    className={`px-2.5 py-1 rounded-md text-xs border transition-all ${
                      filters.keywords?.includes(keyword)
                        ? 'bg-secondary text-secondary-foreground border-transparent'
                        : 'bg-background hover:bg-muted border-border'
                    }`}
                  >
                    {keyword}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Filters Summary */}
          {activeFilterCount > 0 && (
            <div className="pt-4 border-t">
              <div className="text-xs text-muted-foreground mb-2">Active Filters:</div>
              <div className="flex flex-wrap gap-1.5">
                {filters.status.map((status) => (
                  <span
                    key={status}
                    className="px-2 py-1 bg-muted rounded text-xs flex items-center gap-1"
                  >
                    Status: {status}
                    <button
                      onClick={() => toggleStatus(status)}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {filters.ai.map((ai) => (
                  <span
                    key={ai}
                    className="px-2 py-1 bg-muted rounded text-xs flex items-center gap-1 capitalize"
                  >
                    AI: {ai}
                    <button
                      onClick={() => toggleAI(ai)}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {filters.workspace.map((workspace) => (
                  <span
                    key={workspace}
                    className="px-2 py-1 bg-muted rounded text-xs flex items-center gap-1"
                  >
                    Workspace: {workspace}
                    <button
                      onClick={() => toggleWorkspace(workspace)}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {filters.tags?.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-1 bg-muted rounded text-xs flex items-center gap-1"
                  >
                    <Hash className="h-3 w-3" />
                    {tag}
                    <button
                      onClick={() => toggleTag(tag)}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {filters.keywords?.map((keyword) => (
                  <span
                    key={keyword}
                    className="px-2 py-1 bg-muted rounded text-xs flex items-center gap-1"
                  >
                    <Key className="h-3 w-3" />
                    {keyword}
                    <button
                      onClick={() => toggleKeyword(keyword)}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {filters.searchQuery && (
                  <span className="px-2 py-1 bg-muted rounded text-xs flex items-center gap-1">
                    Search: "{filters.searchQuery}"
                    <button
                      onClick={() => setSearchQuery('')}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
