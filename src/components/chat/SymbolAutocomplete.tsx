/**
 * Symbol Autocomplete Component
 * Provides dropdown suggestions for @symbols in chat
 */

'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { getSupportedSymbols, SymbolType } from '@/lib/symbols/symbol-parser';

interface SymbolSuggestion {
  type: SymbolType;
  display: string;
  description: string;
  requiresArgument: boolean;
  placeholder?: string;
}

interface FileSuggestion {
  path: string;
  type: 'file' | 'directory';
}

interface SymbolAutocompleteProps {
  input: string;
  cursorPosition: number;
  onSelect: (suggestion: string) => void;
  onClose: () => void;
}

export const SymbolAutocomplete: React.FC<SymbolAutocompleteProps> = ({
  input,
  cursorPosition,
  onSelect,
  onClose,
}) => {
  const [suggestions, setSuggestions] = useState<SymbolSuggestion[]>([]);
  const [fileSuggestions, setFileSuggestions] = useState<FileSuggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mode, setMode] = useState<'symbol' | 'file' | 'none'>('none');
  const [currentSymbol, setCurrentSymbol] = useState<SymbolType | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // All available symbols with metadata
  const symbolMetadata: SymbolSuggestion[] = useMemo(
    () => [
      {
        type: SymbolType.FILE,
        display: '@File',
        description: 'Reference a file',
        requiresArgument: true,
        placeholder: 'path/to/file.ts',
      },
      {
        type: SymbolType.FOLDER,
        display: '@Folder',
        description: 'Reference a folder',
        requiresArgument: true,
        placeholder: 'path/to/directory',
      },
      {
        type: SymbolType.WEB,
        display: '@Web',
        description: 'Search the web',
        requiresArgument: true,
        placeholder: 'search query',
      },
      {
        type: SymbolType.DOCS,
        display: '@Docs',
        description: 'Search documentation',
        requiresArgument: true,
        placeholder: 'topic or API',
      },
      {
        type: SymbolType.GIT,
        display: '@Git',
        description: 'Run git command',
        requiresArgument: true,
        placeholder: 'status, diff, log',
      },
      {
        type: SymbolType.CLAUDE,
        display: '@Claude',
        description: 'Use Claude AI',
        requiresArgument: false,
      },
      {
        type: SymbolType.GEMINI,
        display: '@Gemini',
        description: 'Use Gemini AI',
        requiresArgument: false,
      },
      {
        type: SymbolType.CODEX,
        display: '@Codex',
        description: 'Use Codex AI',
        requiresArgument: false,
      },
    ],
    []
  );

  // Detect @ symbol and show suggestions
  useEffect(() => {
    const textBeforeCursor = input.slice(0, cursorPosition);
    const lastAtSymbol = textBeforeCursor.lastIndexOf('@');

    if (lastAtSymbol === -1) {
      setMode('none');
      setSuggestions([]);
      return;
    }

    const textAfterAt = textBeforeCursor.slice(lastAtSymbol + 1);

    // Check if we're typing a symbol type
    if (!textAfterAt.includes(':')) {
      setMode('symbol');
      const filtered = symbolMetadata.filter((s) =>
        s.type.toLowerCase().startsWith(textAfterAt.toLowerCase())
      );
      setSuggestions(filtered);
      setSelectedIndex(0);
      return;
    }

    // Check if we're typing a file path after @File:
    const [symbolPart, argumentPart] = textAfterAt.split(':');
    const symbolType = symbolPart as SymbolType;

    if (symbolType === SymbolType.FILE || symbolType === SymbolType.FOLDER) {
      setMode('file');
      setCurrentSymbol(symbolType);
      fetchFileSuggestions(argumentPart || '', symbolType === SymbolType.FOLDER);
      return;
    }

    setMode('none');
  }, [input, cursorPosition, symbolMetadata]);

  // Fetch file/folder suggestions
  const fetchFileSuggestions = async (
    query: string,
    directoriesOnly: boolean
  ) => {
    try {
      const response = await fetch('/api/files/autocomplete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          directoriesOnly,
          limit: 10,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setFileSuggestions(data.suggestions || []);
        setSelectedIndex(0);
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to fetch file suggestions:', error);
    }
  };

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode === 'none') return;

      const maxIndex =
        mode === 'symbol' ? suggestions.length - 1 : fileSuggestions.length - 1;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => (prev < maxIndex ? prev + 1 : prev));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev));
          break;
        case 'Enter':
        case 'Tab':
          e.preventDefault();
          handleSelect();
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, suggestions, fileSuggestions, selectedIndex]);

  // Handle selection
  const handleSelect = () => {
    if (mode === 'symbol' && suggestions[selectedIndex]) {
      const selected = suggestions[selectedIndex];
      const symbolText = selected.requiresArgument
        ? `${selected.display}:`
        : `${selected.display} `;
      onSelect(symbolText);
    } else if (mode === 'file' && fileSuggestions[selectedIndex]) {
      const selected = fileSuggestions[selectedIndex];
      onSelect(selected.path);
    }
  };

  // Render nothing if no suggestions
  if (mode === 'none' || (suggestions.length === 0 && fileSuggestions.length === 0)) {
    return null;
  }

  return (
    <div
      ref={dropdownRef}
      className="absolute bottom-full left-0 mb-2 w-full max-w-md bg-white dark:bg-card border border-gray-300 dark:border-border rounded-lg shadow-lg overflow-hidden z-50"
    >
      <div className="p-2 border-b border-gray-200 dark:border-border bg-gray-50 dark:bg-background">
        <p className="text-xs text-gray-600 dark:text-gray-400">
          {mode === 'symbol' ? 'Symbol suggestions' : 'File suggestions'}
        </p>
      </div>

      <div className="max-h-64 overflow-y-auto">
        {mode === 'symbol' &&
          suggestions.map((suggestion, index) => (
            <button
              key={suggestion.type}
              onClick={() => {
                setSelectedIndex(index);
                handleSelect();
              }}
              className={`w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
                index === selectedIndex
                  ? 'bg-blue-50 dark:bg-blue-900/30 border-l-4 border-blue-500'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="font-mono text-sm font-semibold text-gray-900 dark:text-foreground">
                    {suggestion.display}
                    {suggestion.requiresArgument && (
                      <span className="text-gray-400">:{suggestion.placeholder}</span>
                    )}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                    {suggestion.description}
                  </div>
                </div>
                {index === selectedIndex && (
                  <div className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                    ↵
                  </div>
                )}
              </div>
            </button>
          ))}

        {mode === 'file' &&
          fileSuggestions.map((suggestion, index) => (
            <button
              key={suggestion.path}
              onClick={() => {
                setSelectedIndex(index);
                handleSelect();
              }}
              className={`w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
                index === selectedIndex
                  ? 'bg-blue-50 dark:bg-blue-900/30 border-l-4 border-blue-500'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">
                    {suggestion.type === 'directory' ? '📁' : '📄'}
                  </span>
                  <span className="font-mono text-sm text-gray-900 dark:text-foreground">
                    {suggestion.path}
                  </span>
                </div>
                {index === selectedIndex && (
                  <div className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                    ↵
                  </div>
                )}
              </div>
            </button>
          ))}
      </div>

      <div className="p-2 border-t border-gray-200 dark:border-border bg-gray-50 dark:bg-background">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          ↑↓ navigate • ↵ select • esc close
        </p>
      </div>
    </div>
  );
};

export default SymbolAutocomplete;
