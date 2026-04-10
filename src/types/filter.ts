import type { Task, TaskStatus } from './api';

export interface FilterOptions {
  status: TaskStatus[];
  ai: string[];
  workspace: string[];
  tags?: string[];
  keywords?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  searchQuery?: string;
}

export interface SortOptions {
  field: keyof Task;
  direction: 'asc' | 'desc';
}
