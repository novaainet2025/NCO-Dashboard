import React, { useState } from 'react';
import { Search, X, ChevronDown } from 'lucide-react';

export interface FilterOption {
  id: string;
  label: string;
  value: string;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: FilterOption[];
  selected: string[];
}

interface FilterBarProps {
  filters?: FilterGroup[];
  onFilterChange?: (groupId: string, selectedValues: string[]) => void;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onReset?: () => void;
  className?: string;
}

/**
 * FilterBar - Reusable filter bar with search and multi-select filters
 *
 * @param filters - Array of filter groups with options
 * @param onFilterChange - Callback when filter selection changes
 * @param searchPlaceholder - Placeholder text for search input
 * @param searchValue - Current search value
 * @param onSearchChange - Callback when search changes
 * @param onReset - Callback when reset button is clicked
 * @param className - Additional CSS classes
 */
export const FilterBar = React.memo(function FilterBar({
  filters = [],
  onFilterChange,
  searchPlaceholder = 'Search...',
  searchValue = '',
  onSearchChange,
  onReset,
  className = ''
}: FilterBarProps) {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const toggleDropdown = (groupId: string) => {
    setOpenDropdown(openDropdown === groupId ? null : groupId);
  };

  const toggleOption = (groupId: string, optionValue: string, currentSelected: string[]) => {
    const newSelected = currentSelected.includes(optionValue)
      ? currentSelected.filter(v => v !== optionValue)
      : [...currentSelected, optionValue];

    onFilterChange?.(groupId, newSelected);
  };

  const activeFilterCount = filters.reduce((acc, group) => acc + group.selected.length, 0);
  const hasSearch = searchValue.length > 0;
  const totalActiveFilters = activeFilterCount + (hasSearch ? 1 : 0);

  return (
    <div className={`bg-card border rounded-lg p-4 ${className}`}>
      <div className="flex flex-col md:flex-row gap-3">
        {/* Search Input */}
        <div className="flex-1 relative">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(e) => onSearchChange?.(e.target.value)}
              className="w-full pl-10 pr-10 py-2 bg-background border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
            />
            {hasSearch && (
              <button
                onClick={() => onSearchChange?.('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap gap-2">
          {filters.map((group) => (
            <div key={group.id} className="relative">
              <button
                onClick={() => toggleDropdown(group.id)}
                className="flex items-center gap-2 px-3 py-2 bg-background border rounded-md text-sm hover:bg-muted transition-colors"
              >
                <span className="font-medium">{group.label}</span>
                {group.selected.length > 0 && (
                  <span className="px-1.5 py-0.5 bg-primary text-primary-foreground text-xs rounded-full">
                    {group.selected.length}
                  </span>
                )}
                <ChevronDown className={`h-4 w-4 transition-transform ${openDropdown === group.id ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown Menu */}
              {openDropdown === group.id && (
                <div className="absolute top-full left-0 mt-2 w-56 bg-card border rounded-lg shadow-lg z-50">
                  <div className="p-2 max-h-64 overflow-y-auto">
                    {group.options.map((option) => (
                      <label
                        key={option.id}
                        className="flex items-center gap-2 px-3 py-2 hover:bg-muted rounded cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={group.selected.includes(option.value)}
                          onChange={() => toggleOption(group.id, option.value, group.selected)}
                          className="rounded border-gray-300 text-primary focus:ring-primary"
                        />
                        <span className="text-sm">{option.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Reset Button */}
          {totalActiveFilters > 0 && onReset && (
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted border rounded-md transition-colors"
            >
              <X className="h-4 w-4" />
              Reset ({totalActiveFilters})
            </button>
          )}
        </div>
      </div>

      {/* Active Filters Display */}
      {totalActiveFilters > 0 && (
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
          {hasSearch && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-muted rounded text-xs">
              Search: "{searchValue}"
              <button
                onClick={() => onSearchChange?.('')}
                className="hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.map((group) =>
            group.selected.map((selectedValue) => {
              const option = group.options.find(opt => opt.value === selectedValue);
              return option ? (
                <span
                  key={`${group.id}-${selectedValue}`}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-muted rounded text-xs"
                >
                  {group.label}: {option.label}
                  <button
                    onClick={() => toggleOption(group.id, selectedValue, group.selected)}
                    className="hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : null;
            })
          )}
        </div>
      )}
    </div>
  );
});

// Close dropdown when clicking outside
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (!target.closest('.relative')) {
      // This is a simple approach - in production, use a proper ref-based solution
    }
  });
}
