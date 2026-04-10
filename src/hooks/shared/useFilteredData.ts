/**
import { Map } from 'lucide-react';

 * useFilteredData Hook
 *
 * Generic filtering and searching hook for array data.
 * Supports multiple filters and text search with customizable predicates.
 */

import { useState, useMemo, useCallback } from 'react';

export interface FilterConfig<T = any> {
  key: string;
  value: any;
  predicate?: (item: T, value: any) => boolean;
}

export interface UseFilteredDataOptions<T> {
  searchFields?: (keyof T)[];
  caseSensitive?: boolean;
}

export interface UseFilteredDataReturn<T> {
  filteredData: T[];
  setFilter: (key: string, value: any) => void;
  removeFilter: (key: string) => void;
  resetFilters: () => void;
  setSearchTerm: (term: string) => void;
  searchTerm: string;
  activeFilters: Map<string, any>;
}

/**
 * Hook for filtering and searching array data
 *
 * @param data - Array of data to filter
 * @param initialFilters - Initial filter configurations
 * @param options - Filtering options (search fields, case sensitivity)
 * @returns Object with filtered data and filter control functions
 *
 * @example
 * ```typescript
 * const { filteredData, setFilter, setSearchTerm } = useFilteredData(
 *   tasks,
 *   [
 *     { key: 'status', value: 'completed' },
 *     { key: 'priority', value: 'high', predicate: (task, val) => task.priority >= val }
 *   ],
 *   { searchFields: ['name', 'description'] }
 * );
 *
 * // Set a filter
 * setFilter('status', 'active');
 *
 * // Set search term
 * setSearchTerm('bug fix');
 * ```
 */
export function useFilteredData<T extends Record<string, any>>(
  data: T[],
  initialFilters: FilterConfig<T>[] = [],
  options: UseFilteredDataOptions<T> = {}
): UseFilteredDataReturn<T> {
  const { searchFields = [], caseSensitive = false } = options;

  const [filters, setFilters] = useState<Map<string, FilterConfig<T>>>(
    new Map(initialFilters.map(f => [f.key, f]))
  );
  const [searchTerm, setSearchTerm] = useState<string>('');

  const setFilter = useCallback((key: string, value: any, predicate?: (item: T, value: any) => boolean) => {
    setFilters(prev => {
      const newFilters = new Map(prev);
      newFilters.set(key, { key, value, predicate });
      return newFilters;
    });
  }, []);

  const removeFilter = useCallback((key: string) => {
    setFilters(prev => {
      const newFilters = new Map(prev);
      newFilters.delete(key);
      return newFilters;
    });
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(new Map());
    setSearchTerm('');
  }, []);

  const filteredData = useMemo(() => {
    let result = [...data];

    // Apply filters
    filters.forEach((filter) => {
      result = result.filter(item => {
        if (filter.predicate) {
          return filter.predicate(item, filter.value);
        }
        // Default equality check
        return item[filter.key] === filter.value;
      });
    });

    // Apply search
    if (searchTerm && searchFields.length > 0) {
      const term = caseSensitive ? searchTerm : searchTerm.toLowerCase();
      result = result.filter(item => {
        return searchFields.some(field => {
          const value = item[field];
          if (value == null) return false;

          const stringValue = String(value);
          const searchValue = caseSensitive ? stringValue : stringValue.toLowerCase();
          return searchValue.includes(term);
        });
      });
    }

    return result;
  }, [data, filters, searchTerm, searchFields, caseSensitive]);

  const activeFilters = useMemo(() => {
    const result = new Map<string, any>();
    filters.forEach((filter, key) => {
      result.set(key, filter.value);
    });
    return result;
  }, [filters]);

  return {
    filteredData,
    setFilter,
    removeFilter,
    resetFilters,
    setSearchTerm,
    searchTerm,
    activeFilters,
  };
}
