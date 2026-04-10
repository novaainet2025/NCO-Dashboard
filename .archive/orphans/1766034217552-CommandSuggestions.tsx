/**
 * Command Suggestions Component
 * Displays command suggestions with keyboard navigation and click-to-insert
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { CommandSuggestion } from '../../lib/terminal/command-suggester';

export interface CommandSuggestionsProps {
  /**
   * Array of suggestions to display
   */
  suggestions: CommandSuggestion[];

  /**
   * Callback when a suggestion is selected
   */
  onSelect: (suggestion: CommandSuggestion) => void;

  /**
   * Callback when suggestions are dismissed
   */
  onDismiss?: () => void;

  /**
   * Position for the dropdown
   */
  position?: {
    x: number;
    y: number;
  };

  /**
   * Display mode: dropdown or chips
   */
  mode?: 'dropdown' | 'chips';

  /**
   * Maximum number of suggestions to show
   */
  maxVisible?: number;

  /**
   * Show suggestion source badges
   */
  showSource?: boolean;

  /**
   * Show confidence scores
   */
  showConfidence?: boolean;

  /**
   * Enable keyboard navigation
   */
  enableKeyboard?: boolean;

  /**
   * Class name for container
   */
  className?: string;
}

/**
 * Category icons/colors
 */
const CATEGORY_STYLES: Record<string, { icon: string; color: string; bg: string }> = {
  git: { icon: '󰊢', color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-950' },
  npm: { icon: '', color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-950' },
  yarn: { icon: '', color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-950' },
  docker: { icon: '󰡨', color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-950' },
  python: { icon: '󰌠', color: 'text-yellow-600', bg: 'bg-yellow-50 dark:bg-yellow-950' },
  filesystem: { icon: '󰉋', color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-950' },
  system: { icon: '', color: 'text-gray-600', bg: 'bg-gray-50 dark:bg-gray-950' },
  custom: { icon: '', color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-950' },
};

/**
 * Source badges
 */
const SOURCE_BADGES: Record<string, { label: string; color: string }> = {
  history: { label: 'History', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
  workflow: { label: 'Workflow', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' },
  script: { label: 'Script', color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
  context: { label: 'Context', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' },
  error: { label: 'Fix', color: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' },
  builtin: { label: 'Builtin', color: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200' },
};

/**
 * Command Suggestions Component
 */
export const CommandSuggestions: React.FC<CommandSuggestionsProps> = ({
  suggestions,
  onSelect,
  onDismiss,
  position,
  mode = 'dropdown',
  maxVisible = 10,
  showSource = true,
  showConfidence = false,
  enableKeyboard = true,
  className = '',
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Limit visible suggestions
  const visibleSuggestions = suggestions.slice(0, maxVisible);

  /**
   * Handle keyboard navigation
   */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!enableKeyboard || visibleSuggestions.length === 0) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => (prev + 1) % visibleSuggestions.length);
          break;

        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev =>
            prev === 0 ? visibleSuggestions.length - 1 : prev - 1
          );
          break;

        case 'Enter':
          e.preventDefault();
          if (visibleSuggestions[selectedIndex]) {
            onSelect(visibleSuggestions[selectedIndex]);
          }
          break;

        case 'Escape':
          e.preventDefault();
          onDismiss?.();
          break;

        case 'Tab':
          e.preventDefault();
          if (visibleSuggestions[selectedIndex]) {
            onSelect(visibleSuggestions[selectedIndex]);
          }
          break;
      }
    },
    [enableKeyboard, visibleSuggestions, selectedIndex, onSelect, onDismiss]
  );

  /**
   * Setup keyboard listener
   */
  useEffect(() => {
    if (enableKeyboard) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [enableKeyboard, handleKeyDown]);

  /**
   * Scroll selected item into view
   */
  useEffect(() => {
    if (itemRefs.current[selectedIndex]) {
      itemRefs.current[selectedIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [selectedIndex]);

  /**
   * Reset selection when suggestions change
   */
  useEffect(() => {
    setSelectedIndex(0);
  }, [suggestions]);

  /**
   * Handle click outside
   */
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onDismiss?.();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onDismiss]);

  /**
   * Handle suggestion click
   */
  const handleClick = (suggestion: CommandSuggestion, index: number) => {
    setSelectedIndex(index);
    onSelect(suggestion);
  };

  /**
   * Render confidence bar
   */
  const renderConfidence = (confidence: number) => {
    const percentage = Math.round(confidence * 100);
    const color =
      confidence >= 0.8
        ? 'bg-green-500'
        : confidence >= 0.5
          ? 'bg-yellow-500'
          : 'bg-gray-500';

    return (
      <div className="flex items-center gap-1.5 min-w-[60px]">
        <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full ${color} transition-all duration-300`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono">
          {percentage}%
        </span>
      </div>
    );
  };

  /**
   * Render suggestion item
   */
  const renderSuggestion = (suggestion: CommandSuggestion, index: number) => {
    const categoryStyle = CATEGORY_STYLES[suggestion.category] || CATEGORY_STYLES.custom;
    const sourceBadge = SOURCE_BADGES[suggestion.source];
    const isSelected = index === selectedIndex;

    return (
      <div
        key={`${suggestion.command}-${index}`}
        ref={el => { itemRefs.current[index] = el; }}
        onClick={() => handleClick(suggestion, index)}
        onMouseEnter={() => setSelectedIndex(index)}
        className={`
          group flex items-center gap-3 px-3 py-2.5 cursor-pointer
          transition-all duration-150 border-l-2
          ${isSelected
            ? 'bg-blue-50 dark:bg-blue-950 border-l-blue-500'
            : 'border-l-transparent hover:bg-gray-50 dark:hover:bg-gray-800'
          }
        `}
      >
        {/* Category Icon */}
        <div
          className={`
            flex items-center justify-center w-8 h-8 rounded-lg
            ${categoryStyle.bg} ${categoryStyle.color}
            transition-transform duration-150
            ${isSelected ? 'scale-110' : 'group-hover:scale-105'}
          `}
        >
          <span className="text-sm font-medium">{categoryStyle.icon || ''}</span>
        </div>

        {/* Command & Description */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <code className="text-sm font-mono text-gray-900 dark:text-gray-100 truncate">
              {suggestion.command}
            </code>
            {showSource && sourceBadge && (
              <span
                className={`
                  px-1.5 py-0.5 text-[10px] font-medium rounded
                  ${sourceBadge.color}
                `}
              >
                {sourceBadge.label}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
            {suggestion.description}
          </p>
        </div>

        {/* Confidence */}
        {showConfidence && (
          <div className="flex-shrink-0">{renderConfidence(suggestion.confidence)}</div>
        )}

        {/* Keyboard hint */}
        {isSelected && enableKeyboard && (
          <div className="flex-shrink-0 text-[10px] text-gray-500 dark:text-gray-400 font-mono">
            ↵
          </div>
        )}
      </div>
    );
  };

  /**
   * Render chips mode
   */
  const renderChips = () => (
    <div className="flex flex-wrap gap-2">
      {visibleSuggestions.map((suggestion, index) => {
        const categoryStyle = CATEGORY_STYLES[suggestion.category] || CATEGORY_STYLES.custom;
        const sourceBadge = SOURCE_BADGES[suggestion.source];

        return (
          <button
            key={`${suggestion.command}-${index}`}
            onClick={() => handleClick(suggestion, index)}
            className={`
              inline-flex items-center gap-2 px-3 py-2 rounded-lg
              border border-gray-200 dark:border-gray-700
              hover:border-blue-400 dark:hover:border-blue-600
              bg-white dark:bg-gray-900
              transition-all duration-150 hover:scale-105
              group
            `}
          >
            <span className={`text-sm ${categoryStyle.color}`}>
              {categoryStyle.icon || ''}
            </span>
            <code className="text-sm font-mono text-gray-900 dark:text-gray-100">
              {suggestion.command}
            </code>
            {showSource && sourceBadge && (
              <span
                className={`
                  px-1.5 py-0.5 text-[10px] font-medium rounded
                  ${sourceBadge.color}
                `}
              >
                {sourceBadge.label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  /**
   * Render dropdown mode
   */
  const renderDropdown = () => (
    <div
      ref={containerRef}
      className={`
        w-[500px] max-h-[400px] overflow-y-auto
        bg-white dark:bg-gray-900
        border border-gray-200 dark:border-gray-700
        rounded-lg shadow-xl
        ${className}
      `}
      style={
        position
          ? {
            position: 'absolute',
            left: position.x,
            top: position.y,
            zIndex: 1000,
          }
          : undefined
      }
    >
      {/* Header */}
      <div className="sticky top-0 z-10 px-3 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            Suggestions ({visibleSuggestions.length})
          </span>
          {enableKeyboard && (
            <div className="flex items-center gap-2 text-[10px] text-gray-500 dark:text-gray-400 font-mono">
              <span>↑↓ Navigate</span>
              <span>↵ Select</span>
              <span>Esc Dismiss</span>
            </div>
          )}
        </div>
      </div>

      {/* Suggestions List */}
      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {visibleSuggestions.map((suggestion, index) =>
          renderSuggestion(suggestion, index)
        )}
      </div>

      {/* Footer */}
      {suggestions.length > maxVisible && (
        <div className="sticky bottom-0 px-3 py-2 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            +{suggestions.length - maxVisible} more suggestions
          </span>
        </div>
      )}
    </div>
  );

  // Don't render if no suggestions
  if (visibleSuggestions.length === 0) {
    return null;
  }

  return mode === 'chips' ? renderChips() : renderDropdown();
};

/**
 * Compact inline suggestions (for input autocomplete)
 */
export interface InlineSuggestionsProps {
  suggestions: CommandSuggestion[];
  onSelect: (suggestion: CommandSuggestion) => void;
  className?: string;
}

export const InlineSuggestions: React.FC<InlineSuggestionsProps> = ({
  suggestions,
  onSelect,
  className = '',
}) => {
  if (suggestions.length === 0) return null;

  // Show only top 3 suggestions inline
  const topSuggestions = suggestions.slice(0, 3);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="text-xs text-gray-500 dark:text-gray-400">Try:</span>
      {topSuggestions.map((suggestion, index) => {
        const categoryStyle = CATEGORY_STYLES[suggestion.category] || CATEGORY_STYLES.custom;

        return (
          <button
            key={`${suggestion.command}-${index}`}
            onClick={() => onSelect(suggestion)}
            className={`
              inline-flex items-center gap-1.5 px-2 py-1 rounded
              text-xs font-mono
              ${categoryStyle.bg} ${categoryStyle.color}
              hover:opacity-80 transition-opacity
            `}
            title={suggestion.description}
          >
            <span>{categoryStyle.icon || ''}</span>
            <span>{suggestion.command}</span>
          </button>
        );
      })}
    </div>
  );
};

export default CommandSuggestions;
