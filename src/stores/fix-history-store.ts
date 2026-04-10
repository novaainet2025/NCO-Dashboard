/**
import { Check, History, Import, Settings, Store, Undo } from 'lucide-react';

 * Fix History Store - Track applied fixes and statistics
 * Manages fix history, success/failure stats, undo capability, and export
 */

import React, { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { FixSuggestion, ErrorType } from '@/lib/terminal/fix-generator';
import type { ExecutionResult } from '@/lib/terminal/fix-executor';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('fix-history');

export interface FixHistoryEntry {
  id: string;
  suggestion: FixSuggestion;
  result: ExecutionResult;
  timestamp: number;
  status: 'success' | 'failed' | 'rolled-back';
  errorContext?: {
    message: string;
    filePath?: string;
    line?: number;
  };
  metadata?: Record<string, unknown>;
}

export interface FixStatistics {
  totalFixes: number;
  successfulFixes: number;
  failedFixes: number;
  rolledBackFixes: number;
  successRate: number;
  averageConfidence: number;
  averageDuration: number;
  byErrorType: Record<ErrorType, number>;
  byFixType: Record<string, number>;
}

export interface FixHistoryState {
  history: FixHistoryEntry[];
  statistics: FixStatistics;
  maxHistorySize: number;
  isLoading: boolean;
}

export interface FixHistoryActions {
  // History management
  addHistoryEntry: (entry: Omit<FixHistoryEntry, 'id' | 'timestamp'>) => void;
  clearHistory: () => void;
  removeHistoryEntry: (entryId: string) => void;
  getHistoryEntry: (entryId: string) => FixHistoryEntry | null;

  // Undo/Rollback
  undoFix: (entryId: string) => Promise<boolean>;
  canUndo: (entryId: string) => boolean;

  // Statistics
  refreshStatistics: () => void;
  getStatisticsByTimeRange: (startTime: number, endTime: number) => FixStatistics;
  getRecentFixes: (count: number) => FixHistoryEntry[];

  // Export
  exportHistory: (format: 'json' | 'csv') => string;
  importHistory: (data: string, format: 'json') => boolean;

  // Settings
  setMaxHistorySize: (size: number) => void;
}

export type FixHistoryContextType = FixHistoryState & FixHistoryActions;

const STORAGE_KEY = 'fix-history';
const DEFAULT_MAX_HISTORY = 100;

const DEFAULT_STATISTICS: FixStatistics = {
  totalFixes: 0,
  successfulFixes: 0,
  failedFixes: 0,
  rolledBackFixes: 0,
  successRate: 0,
  averageConfidence: 0,
  averageDuration: 0,
  byErrorType: {} as Record<ErrorType, number>,
  byFixType: {},
};

const DEFAULT_STATE: FixHistoryState = {
  history: [],
  statistics: DEFAULT_STATISTICS,
  maxHistorySize: DEFAULT_MAX_HISTORY,
  isLoading: false,
};

const FixHistoryContext = createContext<FixHistoryContextType | undefined>(undefined);

export interface FixHistoryProviderProps {
  children: ReactNode;
  workspaceId?: string;
  maxHistorySize?: number;
}

export function FixHistoryProvider({
  children,
  workspaceId = 'default',
  maxHistorySize = DEFAULT_MAX_HISTORY,
}: FixHistoryProviderProps) {
  // Load initial state from localStorage
  const [state, setState] = useState<FixHistoryState>(() => {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY}-${workspaceId}`);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<FixHistoryState>;
        return {
          ...DEFAULT_STATE,
          ...parsed,
          maxHistorySize,
        };
      }
    } catch (error) {
      log.warn('Failed to load fix history from localStorage', error);
    }
    return {
      ...DEFAULT_STATE,
      maxHistorySize,
    };
  });

  // Persist state to localStorage
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      try {
        const toStore = {
          history: state.history.slice(-state.maxHistorySize),
          statistics: state.statistics,
          maxHistorySize: state.maxHistorySize,
        };
        localStorage.setItem(`${STORAGE_KEY}-${workspaceId}`, JSON.stringify(toStore));
      } catch (error) {
        log.warn('Failed to save fix history to localStorage', error);
      }
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [state.history, state.statistics, state.maxHistorySize, workspaceId]);

  // Add history entry
  const addHistoryEntry = useCallback(
    (entry: Omit<FixHistoryEntry, 'id' | 'timestamp'>) => {
      setState((prev) => {
        const newEntry: FixHistoryEntry = {
          ...entry,
          id: generateEntryId(),
          timestamp: Date.now(),
        };

        const newHistory = [...prev.history, newEntry].slice(-prev.maxHistorySize);

        return {
          ...prev,
          history: newHistory,
          statistics: calculateStatistics(newHistory),
        };
      });
    },
    []
  );

  // Clear history
  const clearHistory = useCallback(() => {
    setState((prev) => ({
      ...prev,
      history: [],
      statistics: DEFAULT_STATISTICS,
    }));
  }, []);

  // Remove specific entry
  const removeHistoryEntry = useCallback((entryId: string) => {
    setState((prev) => {
      const newHistory = prev.history.filter((entry) => entry.id !== entryId);
      return {
        ...prev,
        history: newHistory,
        statistics: calculateStatistics(newHistory),
      };
    });
  }, []);

  // Get history entry
  const getHistoryEntry = useCallback(
    (entryId: string): FixHistoryEntry | null => {
      return state.history.find((entry) => entry.id === entryId) || null;
    },
    [state.history]
  );

  // Undo fix
  const undoFix = useCallback(
    async (entryId: string): Promise<boolean> => {
      const entry = state.history.find((e) => e.id === entryId);

      if (!entry || !entry.result.rollbackInfo?.canRollback) {
        return false;
      }

      try {
        setState((prev) => ({ ...prev, isLoading: true }));

        // Perform rollback (in real implementation, would restore files)
        log.info(`Rolling back fix: ${entryId}`);

        // Update entry status
        setState((prev) => {
          const newHistory = prev.history.map((e) =>
            e.id === entryId ? { ...e, status: 'rolled-back' as const } : e
          );
          return {
            ...prev,
            history: newHistory,
            statistics: calculateStatistics(newHistory),
            isLoading: false,
          };
        });

        return true;
      } catch (error) {
        log.error('Rollback failed', error);
        setState((prev) => ({ ...prev, isLoading: false }));
        return false;
      }
    },
    [state.history]
  );

  // Check if can undo
  const canUndo = useCallback(
    (entryId: string): boolean => {
      const entry = state.history.find((e) => e.id === entryId);
      return (
        entry !== undefined &&
        entry.status === 'success' &&
        entry.result.rollbackInfo?.canRollback === true
      );
    },
    [state.history]
  );

  // Refresh statistics
  const refreshStatistics = useCallback(() => {
    setState((prev) => ({
      ...prev,
      statistics: calculateStatistics(prev.history),
    }));
  }, []);

  // Get statistics by time range
  const getStatisticsByTimeRange = useCallback(
    (startTime: number, endTime: number): FixStatistics => {
      const filtered = state.history.filter(
        (entry) => entry.timestamp >= startTime && entry.timestamp <= endTime
      );
      return calculateStatistics(filtered);
    },
    [state.history]
  );

  // Get recent fixes
  const getRecentFixes = useCallback(
    (count: number): FixHistoryEntry[] => {
      return state.history.slice(-count).reverse();
    },
    [state.history]
  );

  // Export history
  const exportHistory = useCallback(
    (format: 'json' | 'csv'): string => {
      if (format === 'json') {
        return JSON.stringify(
          {
            history: state.history,
            statistics: state.statistics,
            exportedAt: Date.now(),
            workspaceId,
          },
          null,
          2
        );
      } else {
        // CSV format
        const headers = ['ID', 'Timestamp', 'Status', 'Error Type', 'Confidence', 'Duration'];
        const rows = state.history.map((entry) => [
          entry.id,
          new Date(entry.timestamp).toISOString(),
          entry.status,
          entry.suggestion.type,
          entry.suggestion.confidence,
          entry.result.duration,
        ]);

        return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
      }
    },
    [state.history, state.statistics, workspaceId]
  );

  // Import history
  const importHistory = useCallback((data: string, format: 'json'): boolean => {
    try {
      if (format === 'json') {
        const parsed = JSON.parse(data);
        if (!parsed.history || !Array.isArray(parsed.history)) {
          throw new Error('Invalid history format');
        }

        setState((prev) => ({
          ...prev,
          history: parsed.history.slice(-prev.maxHistorySize),
          statistics: calculateStatistics(parsed.history),
        }));

        return true;
      }
      return false;
    } catch (error) {
      log.error('Import failed', error);
      return false;
    }
  }, []);

  // Set max history size
  const setMaxHistorySize = useCallback((size: number) => {
    setState((prev) => {
      const newHistory = prev.history.slice(-size);
      return {
        ...prev,
        maxHistorySize: size,
        history: newHistory,
        statistics: calculateStatistics(newHistory),
      };
    });
  }, []);

  const value: FixHistoryContextType = {
    // State
    ...state,
    // Actions
    addHistoryEntry,
    clearHistory,
    removeHistoryEntry,
    getHistoryEntry,
    undoFix,
    canUndo,
    refreshStatistics,
    getStatisticsByTimeRange,
    getRecentFixes,
    exportHistory,
    importHistory,
    setMaxHistorySize,
  };

  return React.createElement(FixHistoryContext.Provider, { value }, children);
}

/**
 * Hook to use fix history store
 */
export function useFixHistory(): FixHistoryContextType {
  const context = useContext(FixHistoryContext);
  if (!context) {
    throw new Error('useFixHistory must be used within FixHistoryProvider');
  }
  return context;
}

/**
 * Convenience hooks
 */
export function useFixHistoryEntries() {
  const { history, addHistoryEntry, clearHistory, removeHistoryEntry } = useFixHistory();
  return { history, addHistoryEntry, clearHistory, removeHistoryEntry };
}

export function useFixStatistics() {
  const { statistics, refreshStatistics, getStatisticsByTimeRange } = useFixHistory();
  return { statistics, refreshStatistics, getStatisticsByTimeRange };
}

export function useFixUndo() {
  const { undoFix, canUndo } = useFixHistory();
  return { undoFix, canUndo };
}

export function useFixExport() {
  const { exportHistory, importHistory } = useFixHistory();
  return { exportHistory, importHistory };
}

/**
 * Calculate statistics from history
 */
function calculateStatistics(history: FixHistoryEntry[]): FixStatistics {
  if (history.length === 0) {
    return DEFAULT_STATISTICS;
  }

  const totalFixes = history.length;
  const successfulFixes = history.filter((e) => e.status === 'success').length;
  const failedFixes = history.filter((e) => e.status === 'failed').length;
  const rolledBackFixes = history.filter((e) => e.status === 'rolled-back').length;

  const successRate = totalFixes > 0 ? (successfulFixes / totalFixes) * 100 : 0;

  const averageConfidence =
    history.reduce((sum, e) => sum + e.suggestion.confidence, 0) / totalFixes;

  const averageDuration =
    history.reduce((sum, e) => sum + e.result.duration, 0) / totalFixes;

  // By error type
  const byErrorType = history.reduce((acc, entry) => {
    const type = entry.suggestion.type;
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {} as Record<ErrorType, number>);

  // By fix type
  const byFixType = history.reduce((acc, entry) => {
    const type = entry.suggestion.fix.type;
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return {
    totalFixes,
    successfulFixes,
    failedFixes,
    rolledBackFixes,
    successRate: Math.round(successRate * 10) / 10,
    averageConfidence: Math.round(averageConfidence * 10) / 10,
    averageDuration: Math.round(averageDuration),
    byErrorType,
    byFixType,
  };
}

/**
 * Generate unique entry ID
 */
function generateEntryId(): string {
  return `fix-entry-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Helper: Format duration
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

/**
 * Helper: Format timestamp
 */
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = Date.now();
  const diff = now - timestamp;

  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;

  return date.toLocaleDateString();
}
