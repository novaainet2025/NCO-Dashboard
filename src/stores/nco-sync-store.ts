/**
import { Store } from 'lucide-react';

 * NCO Sync Store - Centralized State Synchronization with NCO Backend
 *
 * This store provides:
 * - Real-time sync with NCO Gateway (WebSocket + Polling)
 * - Centralized task, checkpoint, and AI status management
 * - Cross-component data consistency
 * - Offline-first with automatic sync on reconnect
 */

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { AIProvider, TaskStatus } from '@/lib/nco-client';
import { ALL_AI_PROVIDERS } from '@/types/ai-provider';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('nco-sync');

// ============================================================================
// Types
// ============================================================================

export interface AIStatus {
  id: AIProvider;
  name: string;
  isRunning: boolean;
  isRateLimited: boolean;
  queueSize: number;
  processedCount: number;
  errorCount: number;
  lastActive: number | null;
  cooldownUntil: number | null;
}

export interface TaskInfo {
  id: string;
  ai: AIProvider;
  status: TaskStatus;
  prompt: string;
  result?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

export interface CheckpointInfo {
  id: string;
  sessionId: string;
  type: 'manual' | 'auto' | 'milestone';
  label: string;
  messageIndex: number;
  timestamp: number;
  codeSnapshot?: Record<string, string>;
}

export interface NCOSyncState {
  // Connection
  isConnected: boolean;
  lastSyncTime: number | null;
  syncError: string | null;

  // AI Status
  aiStatuses: Map<AIProvider, AIStatus>;

  // Tasks
  activeTasks: Map<string, TaskInfo>;
  recentTasks: TaskInfo[];

  // Checkpoints
  checkpoints: Map<string, CheckpointInfo[]>;

  // Global stats
  totalTasksCompleted: number;
  totalTasksFailed: number;
  totalMessagesProcessed: number;
}

export interface NCOSyncActions {
  // Connection
  connect: () => void;
  disconnect: () => void;
  forceSync: () => Promise<void>;

  // AI Status
  refreshAIStatuses: () => Promise<void>;
  getAIStatus: (ai: AIProvider) => AIStatus | undefined;

  // Tasks
  addTask: (task: TaskInfo) => void;
  updateTask: (taskId: string, updates: Partial<TaskInfo>) => void;
  removeTask: (taskId: string) => void;
  getTask: (taskId: string) => TaskInfo | undefined;

  // Checkpoints
  addCheckpoint: (sessionId: string, checkpoint: CheckpointInfo) => void;
  getCheckpoints: (sessionId: string) => CheckpointInfo[];
  removeCheckpoint: (sessionId: string, checkpointId: string) => void;

  // Stats
  incrementTaskCompleted: () => void;
  incrementTaskFailed: () => void;
  incrementMessagesProcessed: (count?: number) => void;
}

export type NCOSyncContextType = NCOSyncState & NCOSyncActions;

// ============================================================================
// Storage Keys
// ============================================================================

const STORAGE_KEY_PREFIX = 'nco-sync';
const AI_STATUS_KEY = `${STORAGE_KEY_PREFIX}-ai-status`;
const TASKS_KEY = `${STORAGE_KEY_PREFIX}-tasks`;
const CHECKPOINTS_KEY = `${STORAGE_KEY_PREFIX}-checkpoints`;
const STATS_KEY = `${STORAGE_KEY_PREFIX}-stats`;

// ============================================================================
// Default State
// ============================================================================

// Use centralized provider list from types/ai-provider.ts
const DEFAULT_AI_PROVIDERS: AIProvider[] = [...ALL_AI_PROVIDERS];

const createDefaultAIStatus = (id: AIProvider): AIStatus => ({
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1).replace('-', ' '),
  isRunning: false,
  isRateLimited: false,
  queueSize: 0,
  processedCount: 0,
  errorCount: 0,
  lastActive: null,
  cooldownUntil: null,
});

const DEFAULT_STATE: NCOSyncState = {
  isConnected: false,
  lastSyncTime: null,
  syncError: null,
  aiStatuses: new Map(DEFAULT_AI_PROVIDERS.map(id => [id, createDefaultAIStatus(id)])),
  activeTasks: new Map(),
  recentTasks: [],
  checkpoints: new Map(),
  totalTasksCompleted: 0,
  totalTasksFailed: 0,
  totalMessagesProcessed: 0,
};

// ============================================================================
// Context
// ============================================================================

const NCOSyncContext = createContext<NCOSyncContextType | undefined>(undefined);

// ============================================================================
// Provider
// ============================================================================

export interface NCOSyncProviderProps {
  children: ReactNode;
  autoConnect?: boolean;
  syncInterval?: number;
}

export function NCOSyncProvider({
  children,
  autoConnect = true,
  syncInterval = 30000,
}: NCOSyncProviderProps) {
  const [state, setState] = useState<NCOSyncState>(() => {
    // Load persisted state
    try {
      const statsJson = localStorage.getItem(STATS_KEY);
      if (statsJson) {
        const stats = JSON.parse(statsJson);
        return {
          ...DEFAULT_STATE,
          totalTasksCompleted: stats.totalTasksCompleted || 0,
          totalTasksFailed: stats.totalTasksFailed || 0,
          totalMessagesProcessed: stats.totalMessagesProcessed || 0,
        };
      }
    } catch (error) {
      log.warn('Failed to load persisted state', error);
    }
    return DEFAULT_STATE;
  });

  const wsRef = useRef<WebSocket | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // ========================================
  // Connection Management
  // ========================================

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/nco-ws`;
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        log.info('WebSocket connected');
        setState(prev => ({ ...prev, isConnected: true, syncError: null }));
      };

      wsRef.current.onclose = () => {
        log.info('WebSocket disconnected');
        setState(prev => ({ ...prev, isConnected: false }));
      };

      wsRef.current.onerror = (error) => {
        log.error('WebSocket error', error);
        setState(prev => ({ ...prev, syncError: 'WebSocket connection failed' }));
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleWebSocketMessage(data);
        } catch (error) {
          log.warn('Failed to parse WebSocket message', error);
        }
      };
    } catch (error) {
      log.error('Failed to connect', error);
      setState(prev => ({ ...prev, syncError: 'Failed to establish connection' }));
    }
  }, []);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
      syncIntervalRef.current = null;
    }
  }, []);

  const handleWebSocketMessage = useCallback((data: Record<string, unknown>) => {
    const type = data.type as string;

    switch (type) {
      case 'ai_status':
        setState(prev => {
          const newStatuses = new Map(prev.aiStatuses);
          const aiData = data.payload as AIStatus;
          newStatuses.set(aiData.id, aiData);
          return { ...prev, aiStatuses: newStatuses };
        });
        break;

      case 'task_update':
        const taskData = data.payload as TaskInfo;
        setState(prev => {
          const newTasks = new Map(prev.activeTasks);
          if (taskData.status === 'completed' || taskData.status === 'failed') {
            newTasks.delete(taskData.id);
            return {
              ...prev,
              activeTasks: newTasks,
              recentTasks: [taskData, ...prev.recentTasks.slice(0, 49)],
            };
          } else {
            newTasks.set(taskData.id, taskData);
            return { ...prev, activeTasks: newTasks };
          }
        });
        break;

      case 'sync':
        setState(prev => ({ ...prev, lastSyncTime: Date.now() }));
        break;
    }
  }, []);

  // ========================================
  // Sync Methods
  // ========================================

  const forceSync = useCallback(async () => {
    try {
      const response = await fetch('/api/ai-providers');
      if (response.ok) {
        const data = await response.json();
        setState(prev => {
          const newStatuses = new Map(prev.aiStatuses);
          (data.providers || []).forEach((provider: AIStatus) => {
            newStatuses.set(provider.id, provider);
          });
          return { ...prev, aiStatuses: newStatuses, lastSyncTime: Date.now(), syncError: null };
        });
      }
    } catch (error) {
      log.error('Force sync failed', error);
      setState(prev => ({ ...prev, syncError: 'Sync failed' }));
    }
  }, []);

  const refreshAIStatuses = useCallback(async () => {
    await forceSync();
  }, [forceSync]);

  // ========================================
  // AI Status Methods
  // ========================================

  const getAIStatus = useCallback((ai: AIProvider): AIStatus | undefined => {
    return state.aiStatuses.get(ai);
  }, [state.aiStatuses]);

  // ========================================
  // Task Methods
  // ========================================

  const addTask = useCallback((task: TaskInfo) => {
    setState(prev => {
      const newTasks = new Map(prev.activeTasks);
      newTasks.set(task.id, task);
      return { ...prev, activeTasks: newTasks };
    });
  }, []);

  const updateTask = useCallback((taskId: string, updates: Partial<TaskInfo>) => {
    setState(prev => {
      const task = prev.activeTasks.get(taskId);
      if (!task) return prev;

      const updatedTask = { ...task, ...updates, updatedAt: Date.now() };
      const newTasks = new Map(prev.activeTasks);

      if (updatedTask.status === 'completed' || updatedTask.status === 'failed') {
        newTasks.delete(taskId);
        return {
          ...prev,
          activeTasks: newTasks,
          recentTasks: [updatedTask, ...prev.recentTasks.slice(0, 49)],
        };
      }

      newTasks.set(taskId, updatedTask);
      return { ...prev, activeTasks: newTasks };
    });
  }, []);

  const removeTask = useCallback((taskId: string) => {
    setState(prev => {
      const newTasks = new Map(prev.activeTasks);
      newTasks.delete(taskId);
      return { ...prev, activeTasks: newTasks };
    });
  }, []);

  const getTask = useCallback((taskId: string): TaskInfo | undefined => {
    return state.activeTasks.get(taskId);
  }, [state.activeTasks]);

  // ========================================
  // Checkpoint Methods
  // ========================================

  const addCheckpoint = useCallback((sessionId: string, checkpoint: CheckpointInfo) => {
    setState(prev => {
      const newCheckpoints = new Map(prev.checkpoints);
      const sessionCheckpoints = newCheckpoints.get(sessionId) || [];
      newCheckpoints.set(sessionId, [...sessionCheckpoints, checkpoint]);
      return { ...prev, checkpoints: newCheckpoints };
    });
  }, []);

  const getCheckpoints = useCallback((sessionId: string): CheckpointInfo[] => {
    return state.checkpoints.get(sessionId) || [];
  }, [state.checkpoints]);

  const removeCheckpoint = useCallback((sessionId: string, checkpointId: string) => {
    setState(prev => {
      const newCheckpoints = new Map(prev.checkpoints);
      const sessionCheckpoints = newCheckpoints.get(sessionId) || [];
      newCheckpoints.set(sessionId, sessionCheckpoints.filter(c => c.id !== checkpointId));
      return { ...prev, checkpoints: newCheckpoints };
    });
  }, []);

  // ========================================
  // Stats Methods
  // ========================================

  const incrementTaskCompleted = useCallback(() => {
    setState(prev => ({ ...prev, totalTasksCompleted: prev.totalTasksCompleted + 1 }));
  }, []);

  const incrementTaskFailed = useCallback(() => {
    setState(prev => ({ ...prev, totalTasksFailed: prev.totalTasksFailed + 1 }));
  }, []);

  const incrementMessagesProcessed = useCallback((count = 1) => {
    setState(prev => ({ ...prev, totalMessagesProcessed: prev.totalMessagesProcessed + count }));
  }, []);

  // ========================================
  // Persistence
  // ========================================

  useEffect(() => {
    const stats = {
      totalTasksCompleted: state.totalTasksCompleted,
      totalTasksFailed: state.totalTasksFailed,
      totalMessagesProcessed: state.totalMessagesProcessed,
    };
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  }, [state.totalTasksCompleted, state.totalTasksFailed, state.totalMessagesProcessed]);

  // ========================================
  // Auto-connect and Sync
  // ========================================

  useEffect(() => {
    if (autoConnect) {
      connect();
      forceSync();

      syncIntervalRef.current = setInterval(() => {
        forceSync();
      }, syncInterval);
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect, forceSync, syncInterval]);

  // ========================================
  // Context Value
  // ========================================

  const value: NCOSyncContextType = {
    ...state,
    connect,
    disconnect,
    forceSync,
    refreshAIStatuses,
    getAIStatus,
    addTask,
    updateTask,
    removeTask,
    getTask,
    addCheckpoint,
    getCheckpoints,
    removeCheckpoint,
    incrementTaskCompleted,
    incrementTaskFailed,
    incrementMessagesProcessed,
  };

  return React.createElement(NCOSyncContext.Provider, { value }, children);
}

// ============================================================================
// Hooks
// ============================================================================

export function useNCOSync(): NCOSyncContextType {
  const context = useContext(NCOSyncContext);
  if (!context) {
    throw new Error('useNCOSync must be used within NCOSyncProvider');
  }
  return context;
}

export function useAIStatuses() {
  const { aiStatuses, refreshAIStatuses, isConnected } = useNCOSync();
  return { aiStatuses, refreshAIStatuses, isConnected };
}

export function useActiveTasks() {
  const { activeTasks, addTask, updateTask, removeTask, getTask } = useNCOSync();
  return { activeTasks, addTask, updateTask, removeTask, getTask };
}

export function useNCOStats() {
  const {
    totalTasksCompleted,
    totalTasksFailed,
    totalMessagesProcessed,
    incrementTaskCompleted,
    incrementTaskFailed,
    incrementMessagesProcessed,
  } = useNCOSync();

  return {
    totalTasksCompleted,
    totalTasksFailed,
    totalMessagesProcessed,
    incrementTaskCompleted,
    incrementTaskFailed,
    incrementMessagesProcessed,
  };
}

export function useNCOConnection() {
  const { isConnected, lastSyncTime, syncError, connect, disconnect, forceSync } = useNCOSync();
  return { isConnected, lastSyncTime, syncError, connect, disconnect, forceSync };
}
