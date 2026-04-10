/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { FilterOptions, SortOptions } from '@/types/filter';
import type { Task, TaskStatus } from '@/types/api';

interface FilterContextType {
  filters: FilterOptions;
  sort: SortOptions;
  setStatusFilter: (status: TaskStatus[]) => void;
  setAIFilter: (ai: string[]) => void;
  setWorkspaceFilter: (workspace: string[]) => void;
  setTagsFilter: (tags: string[]) => void;
  setKeywordsFilter: (keywords: string[]) => void;
  setDateRange: (range?: { start: Date; end: Date }) => void;
  setSearchQuery: (query: string) => void;
  setSort: (sort: SortOptions) => void;
  resetFilters: () => void;
  applyFilters: (tasks: Task[]) => Task[];
}

const FilterContext = createContext<FilterContextType | undefined>(undefined);

const defaultFilters: FilterOptions = {
  status: [],
  ai: [],
  workspace: [],
  tags: [],
  keywords: [],
  dateRange: undefined,
  searchQuery: '',
};

const defaultSort: SortOptions = {
  field: 'created_at',
  direction: 'desc',
};

export function FilterProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<FilterOptions>(defaultFilters);
  const [sort, setSort] = useState<SortOptions>(defaultSort);

  const setStatusFilter = (status: TaskStatus[]) => {
    setFilters((prev) => ({ ...prev, status }));
  };

  const setAIFilter = (ai: string[]) => {
    setFilters((prev) => ({ ...prev, ai }));
  };

  const setWorkspaceFilter = (workspace: string[]) => {
    setFilters((prev) => ({ ...prev, workspace }));
  };

  const setTagsFilter = (tags: string[]) => {
    setFilters((prev) => ({ ...prev, tags }));
  };

  const setKeywordsFilter = (keywords: string[]) => {
    setFilters((prev) => ({ ...prev, keywords }));
  };

  const setDateRange = (range?: { start: Date; end: Date }) => {
    setFilters((prev) => ({ ...prev, dateRange: range }));
  };

  const setSearchQuery = (query: string) => {
    setFilters((prev) => ({ ...prev, searchQuery: query }));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
    setSort(defaultSort);
  };

  const applyFilters = useMemo(
    () => (tasks: Task[]): Task[] => {
      let filtered = [...tasks];

      // Filter by status
      if (filters.status.length > 0) {
        filtered = filtered.filter((task) => filters.status.includes(task.status));
      }

      // Filter by AI
      if (filters.ai.length > 0) {
        filtered = filtered.filter((task) => filters.ai.includes(task.to));
      }

      // Filter by workspace
      if (filters.workspace.length > 0) {
        filtered = filtered.filter((task) =>
          task.workspace_id ? filters.workspace.includes(task.workspace_id) : false
        );
      }

      // Filter by tags
      if (filters.tags && filters.tags.length > 0) {
        filtered = filtered.filter((task) =>
          task.tags?.some(tag => filters.tags!.includes(tag))
        );
      }

      // Filter by keywords
      if (filters.keywords && filters.keywords.length > 0) {
        filtered = filtered.filter((task) =>
          task.keywords?.some(keyword => filters.keywords!.includes(keyword))
        );
      }

      // Filter by date range
      if (filters.dateRange) {
        const { start, end } = filters.dateRange;
        filtered = filtered.filter((task) => {
          const createdAt = new Date(task.created_at);
          return createdAt >= start && createdAt <= end;
        });
      }

      // Filter by search query
      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (task) =>
            task.id.toLowerCase().includes(query) ||
            task.task_name?.toLowerCase().includes(query) ||
            task.description?.toLowerCase().includes(query) ||
            task.result?.toLowerCase().includes(query) ||
            task.error?.toLowerCase().includes(query) ||
            task.summary?.toLowerCase().includes(query) ||
            task.tags?.some(tag => tag.toLowerCase().includes(query)) ||
            task.keywords?.some(keyword => keyword.toLowerCase().includes(query)) ||
            task.to.toLowerCase().includes(query) ||
            task.from.toLowerCase().includes(query)
        );
      }

      // Apply sorting
      filtered.sort((a, b) => {
        const aValue = a[sort.field];
        const bValue = b[sort.field];

        if (aValue === undefined || aValue === null) return 1;
        if (bValue === undefined || bValue === null) return -1;

        let comparison = 0;

        if (typeof aValue === 'string' && typeof bValue === 'string') {
          comparison = aValue.localeCompare(bValue);
        } else if (typeof aValue === 'number' && typeof bValue === 'number') {
          comparison = aValue - bValue;
        } else {
          comparison = String(aValue).localeCompare(String(bValue));
        }

        return sort.direction === 'asc' ? comparison : -comparison;
      });

      return filtered;
    },
    [filters, sort]
  );

  return (
    <FilterContext.Provider
      value={{
        filters,
        sort,
        setStatusFilter,
        setAIFilter,
        setWorkspaceFilter,
        setTagsFilter,
        setKeywordsFilter,
        setDateRange,
        setSearchQuery,
        setSort,
        resetFilters,
        applyFilters,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
}

export function useFilters() {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within FilterProvider');
  }
  return context;
}
