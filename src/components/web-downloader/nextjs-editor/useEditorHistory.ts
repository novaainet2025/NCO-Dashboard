/**
 * Undo/Redo History Hook for NextJsEditor
 * Manages modification history for visual editing
 */

import { useState, useCallback, useEffect } from 'react';

export interface ElementModification {
  id: string;
  selector: string;
  type: 'text' | 'style' | 'attribute' | 'delete' | 'html' | 'animation';
  property?: string;
  oldValue?: string;
  newValue?: string;
  scope: 'current' | 'all';
  affectedFiles?: string[];
  timestamp: number;
}

export interface HistoryEntry {
  id: string;
  modification: ElementModification;
  previousHtml?: string;
  canUndo: boolean;
}

interface UseEditorHistoryOptions {
  maxHistory?: number;
  onUndo?: (entry: HistoryEntry) => void;
  onRedo?: (entry: HistoryEntry) => void;
}

export function useEditorHistory(options: UseEditorHistoryOptions = {}) {
  const { maxHistory = 50, onUndo, onRedo } = options;
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const canUndo = historyIndex >= 0;
  const canRedo = historyIndex < history.length - 1;

  const addToHistory = useCallback(
    (modification: ElementModification, previousHtml?: string) => {
      const newEntry: HistoryEntry = {
        id: `history-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        modification,
        previousHtml,
        canUndo: true,
      };

      setHistory((prev) => {
        // Truncate any "future" history entries if we're not at the end
        const truncated = prev.slice(0, historyIndex + 1);
        // Add new entry and limit to maxHistory
        const newHistory = [...truncated, newEntry].slice(-maxHistory);
        return newHistory;
      });

      setHistoryIndex((prev) => {
        const truncatedLength = Math.min(prev + 1, history.length);
        return truncatedLength;
      });
    },
    [historyIndex, history.length, maxHistory]
  );

  const undo = useCallback(() => {
    if (!canUndo) return null;

    const entry = history[historyIndex];
    setHistoryIndex((prev) => prev - 1);
    onUndo?.(entry);
    return entry;
  }, [canUndo, history, historyIndex, onUndo]);

  const redo = useCallback(() => {
    if (!canRedo) return null;

    const entry = history[historyIndex + 1];
    setHistoryIndex((prev) => prev + 1);
    onRedo?.(entry);
    return entry;
  }, [canRedo, history, historyIndex, onRedo]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setHistoryIndex(-1);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          redo();
        } else {
          e.preventDefault();
          undo();
        }
      }
      // Also support Ctrl+Y for redo
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  return {
    history,
    historyIndex,
    canUndo,
    canRedo,
    addToHistory,
    undo,
    redo,
    clearHistory,
    currentEntry: historyIndex >= 0 ? history[historyIndex] : null,
    historyLength: history.length,
  };
}

export default useEditorHistory;
