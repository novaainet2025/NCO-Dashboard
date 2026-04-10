/**
 * CommandAutocomplete Component
 * Provides autocomplete suggestions for chat commands
 */

import React, { useEffect, useState } from 'react';
import { Command, HelpCircle, Terminal } from 'lucide-react';

interface CommandSuggestion {
  command: string;
  description: string;
  args?: string[];
  optional?: string[];
  category: string;
  usage: string;
}

interface CommandAutocompleteProps {
  input: string;
  onSelect: (command: string) => void;
  workspaceId: string;
}

export default function CommandAutocomplete({ input, onSelect, workspaceId }: CommandAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<CommandSuggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  // Fetch suggestions when input changes
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!input.startsWith('/') || input.length < 2) {
        setSuggestions([]);
        setIsVisible(false);
        return;
      }

      try {
        const response = await fetch(`/api/chat/commands/autocomplete?q=${encodeURIComponent(input)}`);
        const data = await response.json();

        if (data.success && data.suggestions) {
          setSuggestions(data.suggestions);
          setIsVisible(data.suggestions.length > 0);
          setSelectedIndex(0);
        } else {
          setSuggestions([]);
          setIsVisible(false);
        }
      } catch (error) {
        // [REMOVED] console.error('[CommandAutocomplete] Failed to fetch suggestions:', error);
        setSuggestions([]);
        setIsVisible(false);
      }
    };

    const debounceTimer = setTimeout(fetchSuggestions, 100);
    return () => clearTimeout(debounceTimer);
  }, [input]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isVisible || suggestions.length === 0) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % suggestions.length);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
          break;
        case 'Tab':
        case 'Enter':
          if (e.key === 'Tab' || (e.key === 'Enter' && suggestions.length > 0)) {
            e.preventDefault();
            const selected = suggestions[selectedIndex];
            if (selected) {
              // Build command with placeholders for required args
              let commandText = selected.command;
              if (selected.args && selected.args.length > 0) {
                commandText += ' ' + selected.args.map(arg => `<${arg}>`).join(' ');
              }
              onSelect(commandText);
            }
          }
          break;
        case 'Escape':
          setIsVisible(false);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible, suggestions, selectedIndex, onSelect]);

  if (!isVisible || suggestions.length === 0) {
    return null;
  }

  // Group suggestions by category
  const groupedSuggestions = suggestions.reduce((acc, suggestion) => {
    const category = suggestion.category || 'Other';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(suggestion);
    return acc;
  }, {} as Record<string, CommandSuggestion[]>);

  return (
    <div className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-card border border-gray-300 dark:border-border rounded-lg shadow-lg max-h-96 overflow-y-auto">
      <div className="p-2">
        <div className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 border-b border-gray-200 dark:border-border">
          <Terminal className="w-4 h-4" />
          <span className="font-medium">Available Commands</span>
          <span className="ml-auto text-xs">↑↓ to navigate, Tab/Enter to select</span>
        </div>

        {Object.entries(groupedSuggestions).map(([category, categorySuggestions]) => (
          <div key={category} className="mt-2">
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              {category}
            </div>
            {categorySuggestions.map((suggestion, index) => {
              const globalIndex = suggestions.indexOf(suggestion);
              const isSelected = globalIndex === selectedIndex;

              return (
                <div
                  key={suggestion.command}
                  className={`px-3 py-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-900/30 border-l-2 border-blue-500'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }`}
                  onClick={() => {
                    let commandText = suggestion.command;
                    if (suggestion.args && suggestion.args.length > 0) {
                      commandText += ' ' + suggestion.args.map(arg => `<${arg}>`).join(' ');
                    }
                    onSelect(commandText);
                  }}
                  onMouseEnter={() => setSelectedIndex(globalIndex)}
                >
                  <div className="flex items-start gap-2">
                    <Command className="w-4 h-4 mt-0.5 text-blue-500 dark:text-blue-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-mono font-semibold text-gray-900 dark:text-foreground">
                          {suggestion.command}
                        </code>
                        {suggestion.args && suggestion.args.length > 0 && (
                          <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                            {suggestion.args.map(arg => `<${arg}>`).join(' ')}
                          </span>
                        )}
                        {suggestion.optional && suggestion.optional.length > 0 && (
                          <span className="text-xs text-gray-400 dark:text-gray-500 font-mono">
                            {suggestion.optional.map(opt => `[${opt}]`).join(' ')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                        {suggestion.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {suggestions.length > 5 && (
          <div className="px-3 py-2 text-xs text-center text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-border mt-2">
            Type more to filter results
          </div>
        )}
      </div>
    </div>
  );
}
