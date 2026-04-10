import { useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';
import { useFilters } from '@/context/FilterContext';

/**
 * Task Search Input Component
 * Provides real-time text search across task fields
 *
 * Searchable fields:
 * - Task ID
 * - Task name
 * - Description/Content
 * - Result
 * - Error messages
 * - Tags
 * - Keywords
 * - AI (to/from)
 */
export function TaskSearchInput() {
  const { filters, setSearchQuery } = useFilters();
  const [localSearch, setLocalSearch] = useState(filters.searchQuery || '');

  // Debounce search to avoid excessive filtering
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(localSearch);
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [localSearch, setSearchQuery]);

  // Sync with external filter changes
  useEffect(() => {
    setLocalSearch(filters.searchQuery || '');
  }, [filters.searchQuery]);

  const handleClear = () => {
    setLocalSearch('');
    setSearchQuery('');
  };

  return (
    <div className="relative w-full md:w-96">
      {/* Search Icon */}
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />

      {/* Search Input */}
      <input
        type="text"
        value={localSearch}
        onChange={(e) => setLocalSearch(e.target.value)}
        placeholder="Search tasks by ID, name, content, AI..."
        className="w-full pl-10 pr-10 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
      />

      {/* Clear Button */}
      {localSearch && (
        <button
          onClick={handleClear}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          aria-label="Clear search"
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      )}

      {/* Results Count (optional - shown when searching) */}
      {localSearch && (
        <div className="absolute left-0 top-full mt-1 text-xs text-muted-foreground">
          Searching for "{localSearch}"...
        </div>
      )}
    </div>
  );
}
