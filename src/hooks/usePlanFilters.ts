/**
 * usePlanFilters Hook
 * Filter, search, sort and group plans
 *
 * Extracted from PlanPage.tsx for reusability
 */

import { useMemo, useState } from 'react';
import type { PlanItem, PlanStatus } from '@/stores/plan-store';

export type PlanSortBy = 'recent' | 'oldest' | 'title' | 'status';

export interface UsePlanFiltersOptions {
  plans: PlanItem[];
  /** Initial workspace filter for strict workspace isolation */
  initialWorkspace?: string;
}

export interface UsePlanFiltersReturn {
  workspaceFilter: string;
  setWorkspaceFilter: (filter: string) => void;
  search: string;
  setSearch: (search: string) => void;
  sortBy: PlanSortBy;
  setSortBy: (sort: PlanSortBy) => void;
  filteredPlans: PlanItem[];
  groupedPlans: [string, PlanItem[]][];
}

/**
 * Custom hook for plan filtering, searching, sorting, and grouping
 *
 * @param options - Configuration options containing plans array
 * @returns Filter state and filtered/grouped plans
 *
 * @example
 * ```tsx
 * const {
 *   workspaceFilter,
 *   setWorkspaceFilter,
 *   search,
 *   setSearch,
 *   sortBy,
 *   setSortBy,
 *   filteredPlans,
 *   groupedPlans,
 * } = usePlanFilters({ plans });
 * ```
 */
export function usePlanFilters(options: UsePlanFiltersOptions): UsePlanFiltersReturn {
  const { plans, initialWorkspace } = options;

  // Default to current workspace for strict isolation (not 'all')
  const [workspaceFilter, setWorkspaceFilter] = useState(() => {
    if (initialWorkspace) return initialWorkspace;
    // Try to get from localStorage for persistence
    const saved = localStorage.getItem('nco-current-workspace');
    return saved || 'NCO-Dashboard';
  });
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<PlanSortBy>('recent');

  const filteredPlans = useMemo(() => {
    // Use createdAt for stable sorting (updatedAt changes frequently)
    const getCreatedDate = (plan: PlanItem) => Date.parse(plan.createdAt);
    const statusOrder: PlanStatus[] = ['pending', 'in_progress', 'blocked', 'completed'];

    // Stable sort: use id as secondary sort key when primary keys are equal
    const stableSort = (a: PlanItem, b: PlanItem, primarySort: number) => {
      return primarySort !== 0 ? primarySort : a.id.localeCompare(b.id);
    };

    return plans
      .filter((plan) => {
        // Case-insensitive workspace matching
        if (workspaceFilter !== 'all' && plan.workspace?.toLowerCase() !== workspaceFilter.toLowerCase()) {
          return false;
        }
        if (search) {
          const keyword = search.toLowerCase();
          return (
            plan.title.toLowerCase().includes(keyword) ||
            plan.sessionId?.toLowerCase().includes(keyword) ||
            plan.sessionName?.toLowerCase().includes(keyword)
          );
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'oldest':
            return stableSort(a, b, getCreatedDate(a) - getCreatedDate(b));
          case 'title':
            return stableSort(a, b, a.title.localeCompare(b.title));
          case 'status':
            return stableSort(a, b, statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status));
          case 'recent':
          default:
            return stableSort(a, b, getCreatedDate(b) - getCreatedDate(a));
        }
      });
  }, [plans, workspaceFilter, search, sortBy]);

  const groupedPlans = useMemo(() => {
    const groups = new Map<string, PlanItem[]>();
    filteredPlans.forEach((plan) => {
      const key = plan.workspace || 'NCO-Dashboard';
      const list = groups.get(key) || [];
      list.push(plan);
      groups.set(key, list);
    });
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredPlans]);

  return {
    workspaceFilter,
    setWorkspaceFilter,
    search,
    setSearch,
    sortBy,
    setSortBy,
    filteredPlans,
    groupedPlans,
  };
}

export default usePlanFilters;
