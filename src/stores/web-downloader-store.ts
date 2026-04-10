/**
 * Web Downloader Store
 * 백그라운드 작업 지속성 및 SSE 재연결 관리
 *
 * 기능:
 * - 페이지 이동 후 돌아와도 상태 유지
 * - 다운로드/마이그레이션 진행 상황 자동 복원
 * - SSE 자동 재연결
 */
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('web-downloader');

// 엄격한 검증 결과 타입
export interface StrictValidationResult {
  passed: boolean;
  images: {
    total: number;
    accessible: number;
    broken: string[];
  };
  links: {
    total: number;
    valid: number;
    broken: string[];
    external: number;
  };
  resources: {
    css: { total: number; loaded: number; failed: string[] };
    js: { total: number; loaded: number; failed: string[] };
    fonts: { total: number; loaded: number; failed: string[] };
  };
  scroll: {
    tested: boolean;
    works: boolean;
  };
  navigation: {
    tested: boolean;
    works: boolean;
    failedLinks: string[];
  };
  summary: string;
}

// Types
export interface DownloadTask {
  id: string;
  url: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  phase: string;
  totalResources: number;
  downloadedResources: number;
  failedResources: number;
  bytesDownloaded: number;
  saveDir: string;
  startedAt: string;
  completedAt?: string;
  error?: string;
  thumbnail?: string;
  filesExist?: boolean;
  options: {
    maxDepth: number;
    maxConcurrency: number;
    comparisonThreshold: number;
    enableVisualComparison: boolean;
    cleanFramerClasses?: boolean;
    extractAnimations?: boolean;
  };
  comparison?: {
    passed: boolean;
    threshold: number;
    actualDifference: number;
    similarity?: number;  // 유사도 (0-100%)
    summary: {
      totalPages: number;
      passedPages: number;
      failedPages: number;
      averageDifference: number;
    };
  };
  // 엄격한 기능 검증 결과
  validation?: StrictValidationResult;
  // 마이그레이션 상태 추가
  migrationStatus?: 'pending' | 'migrating' | 'completed' | 'failed';
  migrationError?: string;
  migrationProjectId?: string;
}

export interface NextJsProject {
  taskId: string;
  url: string;
  projectPath: string;
  createdAt: string;
  pagesCount: number;
  componentsCount: number;
  hasAppRouter: boolean;
  zipPath?: string; // ZIP 파일 경로 추가
}

export interface WebDownloaderState {
  tasks: DownloadTask[];
  nextJsProjects: NextJsProject[];
  selectedTaskId: string | null;
  selectedProjectId: string | null;
  activeTab: 'downloads' | 'nextjs' | 'test-results' | 'skills' | 'components' | 'analysis';
  lastSyncTime: number;
  sseConnected: boolean;
  isInitialized: boolean; // 초기 서버 동기화 완료 여부
}

export interface WebDownloaderActions {
  setTasks: (tasks: DownloadTask[]) => void;
  updateTask: (taskId: string, updates: Partial<DownloadTask>) => void;
  addTask: (task: DownloadTask) => void;
  removeTask: (taskId: string) => void;
  setNextJsProjects: (projects: NextJsProject[]) => void;
  removeNextJsProject: (taskId: string) => void;
  setSelectedTaskId: (taskId: string | null) => void;
  setSelectedProjectId: (projectId: string | null) => void;
  setActiveTab: (tab: 'downloads' | 'nextjs' | 'test-results' | 'skills' | 'components' | 'analysis') => void;
  syncWithServer: () => Promise<void>;
  setSseConnected: (connected: boolean) => void;
}

export type WebDownloaderContextType = WebDownloaderState & WebDownloaderActions;

const STORAGE_KEY = 'web-downloader-state';
const SYNC_INTERVAL = 30000; // 30초마다 서버와 동기화
const POLLING_INTERVAL = 5000; // SSE 실패 시 폴링 간격 (5초로 완화)
const SSE_RECONNECT_BASE_DELAY = 1000; // SSE 재연결 기본 지연 (1초)
const SSE_RECONNECT_MAX_DELAY = 10000; // SSE 재연결 최대 지연 (10초)
const SSE_RECONNECT_MAX_ATTEMPTS = 5; // SSE 재연결 최대 시도 횟수

// Default state
const DEFAULT_STATE: WebDownloaderState = {
  tasks: [],
  nextJsProjects: [],
  selectedTaskId: null,
  selectedProjectId: null,
  activeTab: 'downloads',
  lastSyncTime: 0,
  sseConnected: false,
  isInitialized: false, // 초기 서버 동기화 전
};

// Context
const WebDownloaderContext = createContext<WebDownloaderContextType | undefined>(undefined);

// Helper: Load from localStorage
function loadFromStorage(): Partial<WebDownloaderState> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Validate structure
      if (typeof parsed === 'object' && parsed !== null) {
        return {
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
          nextJsProjects: Array.isArray(parsed.nextJsProjects) ? parsed.nextJsProjects : [],
          selectedTaskId: parsed.selectedTaskId || null,
          selectedProjectId: parsed.selectedProjectId || null,
          activeTab: parsed.activeTab || 'downloads',
          lastSyncTime: parsed.lastSyncTime || 0,
          sseConnected: false, // Always start disconnected
        };
      }
    }
  } catch {
    // Silently fail - localStorage may not be available
  }
  return {};
}

// Helper: Save to localStorage (최적화: 용량 제한)
const MAX_TASKS_TO_STORE = 10; // 최근 10개 작업만 저장
const MAX_PROJECTS_TO_STORE = 5; // 최근 5개 프로젝트만 저장

function saveToStorage(state: WebDownloaderState): void {
  try {
    // 필수 데이터만 저장 (썸네일 제외, 최근 작업만)
    const tasksToSave = state.tasks
      .slice(0, MAX_TASKS_TO_STORE)
      .map(task => ({
        id: task.id,
        url: task.url,
        status: task.status,
        progress: task.progress,
        phase: task.phase,
        totalResources: task.totalResources,
        downloadedResources: task.downloadedResources,
        failedResources: task.failedResources,
        bytesDownloaded: task.bytesDownloaded,
        saveDir: task.saveDir,
        startedAt: task.startedAt,
        completedAt: task.completedAt,
        error: task.error,
        filesExist: task.filesExist,
        options: task.options,
        comparison: task.comparison,
        migrationStatus: task.migrationStatus,
        migrationProjectId: task.migrationProjectId,
        // thumbnail 제외 (용량 큼)
      }));

    const projectsToSave = state.nextJsProjects.slice(0, MAX_PROJECTS_TO_STORE);

    const toSave = {
      tasks: tasksToSave,
      nextJsProjects: projectsToSave,
      selectedTaskId: state.selectedTaskId,
      selectedProjectId: state.selectedProjectId,
      activeTab: state.activeTab,
      lastSyncTime: state.lastSyncTime,
    };

    const jsonStr = JSON.stringify(toSave);

    // 용량 체크 (5MB 미만만 저장)
    if (jsonStr.length < 5 * 1024 * 1024) {
      localStorage.setItem(STORAGE_KEY, jsonStr);
    }
  } catch (error) {
    // QuotaExceededError 시 오래된 데이터 정리
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Silently fail
      }
    }
  }
}

// Provider Props
export interface WebDownloaderProviderProps {
  children: ReactNode;
}

// Provider Component
export function WebDownloaderProvider({ children }: WebDownloaderProviderProps) {
  // Load initial state from localStorage
  const [state, setState] = useState<WebDownloaderState>(() => ({
    ...DEFAULT_STATE,
    ...loadFromStorage(),
  }));

  const sseRef = useRef<EventSource | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null); // SSE 실패 시 폴링 타이머
  const sseReconnectAttemptRef = useRef(0); // SSE 재연결 시도 횟수
  const sseReconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null); // SSE 재연결 타이머
  const isConnectingRef = useRef(false); // SSE 연결 중복 방지
  const pollingModeRef = useRef(false); // SSE 실패 후 폴링 모드 활성화
  const isSyncingRef = useRef(false); // API 동기화 중복 방지 Lock

  // Save to localStorage on state change
  useEffect(() => {
    saveToStorage(state);
  }, [state]);

  // Ref for activeTab to avoid dependency issues in useEffect
  const activeTabRef = useRef(state.activeTab);
  useEffect(() => {
    activeTabRef.current = state.activeTab;
  }, [state.activeTab]);

  // Ref for tasks to avoid stale closure in polling fallback
  const tasksRef = useRef(state.tasks);
  useEffect(() => {
    tasksRef.current = state.tasks;
  }, [state.tasks]);

  // Sync with server - smart merge to preserve in-progress download state
  const syncWithServer = useCallback(async () => {
    // Prevent concurrent syncs (fix for 409 conflicts)
    if (isSyncingRef.current) {
      return;
    }
    isSyncingRef.current = true;

    try {
      // Fetch tasks from server
      const tasksResponse = await fetch('/api/downloader/tasks');
      if (tasksResponse.ok) {
        const tasksData = await tasksResponse.json();
        const serverTasks: DownloadTask[] = tasksData.tasks || [];

        setState(prev => {
          // Create a map of local tasks for quick lookup
          const localTasksMap = new Map(prev.tasks.map(t => [t.id, t]));

          // Smart merge: combine server and local tasks
          const mergedTasks = serverTasks.map((serverTask: DownloadTask) => {
            const localTask = localTasksMap.get(serverTask.id);

            // If no local task, use server task
            if (!localTask) {
              return serverTask;
            }

            // For running tasks, server is authoritative but preserve local UI state
            if (serverTask.status === 'running' || localTask.status === 'running') {
              return {
                ...localTask,
                ...serverTask,
              };
            }

            // For completed/failed tasks, server is authoritative
            if (serverTask.status === 'completed' || serverTask.status === 'failed') {
              return {
                ...localTask, // migrationStatus 등을 유지하기 위해 병합
                ...serverTask
              };
            }

            // For other cases, prefer server state but preserve local progress if ahead
            if (localTask.progress > serverTask.progress) {
              return {
                ...serverTask,
                progress: localTask.progress,
                phase: localTask.phase,
                downloadedResources: localTask.downloadedResources,
              };
            }

            return serverTask;
          });

          // Add any local tasks that don't exist on server (might be queued locally)
          const serverTaskIds = new Set(serverTasks.map(t => t.id));
          const localOnlyTasks = prev.tasks.filter(t =>
            !serverTaskIds.has(t.id) &&
            (t.status === 'queued' || t.status === 'running')
          );

          const allTasks = [...mergedTasks, ...localOnlyTasks];

          return {
            ...prev,
            tasks: allTasks,
            lastSyncTime: Date.now(),
            isInitialized: true,
          };
        });
      } else {
        // API 실패해도 초기화는 완료로 표시 (localStorage 데이터 사용)
        setState(prev => ({ ...prev, isInitialized: true }));
      }

      // Fetch Next.js projects
      const projectsResponse = await fetch('/api/downloader/nextjs-projects');
      if (projectsResponse.ok) {
        const projectsData = await projectsResponse.json();
        const projects = projectsData.projects || [];
        setState(prev => ({
          ...prev,
          nextJsProjects: projects,
          // 마이그레이션된 작업들의 상태 업데이트
          tasks: prev.tasks.map(task => {
            const project = projects.find((p: NextJsProject) => p.taskId === task.id);
            if (project) {
              return {
                ...task,
                migrationStatus: 'completed',
                migrationProjectId: project.taskId
              };
            }
            return task;
          })
        }));
      }
    } catch {
      // 오류 발생해도 초기화는 완료로 표시
      setState(prev => ({ ...prev, isInitialized: true }));
    } finally {
      // Release lock
      isSyncingRef.current = false;
    }
  }, []); // No dependencies - uses refs for dynamic values

  // SSE Connection Management with exponential backoff
  useEffect(() => {
    // Polling fallback function - called when SSE fails after max attempts
    const startPollingFallback = () => {
      // Clear any existing polling interval
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }

      log.info('Starting polling fallback mode (every 5 seconds)');

      // Poll more frequently when there are active tasks
      pollingIntervalRef.current = setInterval(() => {
        // Only poll if there are running tasks (to avoid unnecessary requests)
        // Use tasksRef.current to get the latest tasks (avoid stale closure)
        const hasRunningTasks = tasksRef.current.some(t => t.status === 'running' || t.status === 'queued');

        if (hasRunningTasks) {
          syncWithServer();
        }
      }, POLLING_INTERVAL);
    };

    const stopPollingFallback = () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      pollingModeRef.current = false;
    };

    const connectSSE = () => {
      // Prevent duplicate connections
      if (isConnectingRef.current || sseRef.current?.readyState === EventSource.OPEN) {
        return;
      }

      // Close existing connection if any
      if (sseRef.current) {
        sseRef.current.close();
        sseRef.current = null;
      }

      isConnectingRef.current = true;

      try {
        const eventSource = new EventSource('/api/downloader/events');
        sseRef.current = eventSource;

        eventSource.onopen = () => {
          isConnectingRef.current = false;
          sseReconnectAttemptRef.current = 0; // Reset reconnect attempts on success
          setState(prev => ({ ...prev, sseConnected: true }));

          // Stop polling fallback since SSE is working now
          if (pollingModeRef.current) {
            log.info('SSE reconnected, stopping polling fallback');
            stopPollingFallback();
          }

          // Sync with server after reconnecting to get missed events
          syncWithServer();
        };

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            // Handle heartbeat/ping events
            if (data.type === 'heartbeat' || data.type === 'ping') {
              return;
            }

            if (data.type === 'progress' && data.taskId) {
              setState(prev => ({
                ...prev,
                tasks: prev.tasks.map(task => {
                  if (task.id !== data.taskId) return task;
                  
                  // [FIX] 완료/실패된 작업은 progress 이벤트로 덮어쓰지 않음
                  // 단, phase가 cloning 관련이면 허용 (마이그레이션 진행 중)
                  const isCloning = data.phase && typeof data.phase === 'string' && data.phase.startsWith('cloning');
                  
                  if (!isCloning && (task.status === 'completed' || task.status === 'failed')) {
                    return task;
                  }
                  // data에서 type과 taskId 제외 후 병합
                  const { type: _, taskId: __, ...progressData } = data;
                  return { ...task, ...progressData };
                }),
              }));
            } else if (data.type === 'task_created' && data.task) {
              setState(prev => ({
                ...prev,
                tasks: [data.task, ...prev.tasks.filter(t => t.id !== data.task.id)],
              }));
            } else if (data.type === 'task_completed' && data.taskId) {
              setState(prev => ({
                ...prev,
                tasks: prev.tasks.map(task =>
                  task.id === data.taskId
                    ? { ...task, status: 'completed', progress: 100, ...data }
                    : task
                ),
              }));
            } else if (data.type === 'task_failed' && data.taskId) {
              setState(prev => ({
                ...prev,
                tasks: prev.tasks.map(task =>
                  task.id === data.taskId
                    ? { ...task, status: 'failed', error: data.error }
                    : task
                ),
              }));
            }
            // 마이그레이션 관련 이벤트 핸들링 추가
            else if (data.type === 'migration_progress' && data.taskId) {
              setState(prev => ({
                ...prev,
                tasks: prev.tasks.map(task =>
                  task.id === data.taskId
                    ? { ...task, migrationStatus: 'migrating', migrationProgress: data.progress }
                    : task
                ),
              }));
            } else if (data.type === 'migration_completed' && data.taskId) {
               setState(prev => ({
                ...prev,
                tasks: prev.tasks.map(task =>
                  task.id === data.taskId
                    ? { ...task, migrationStatus: 'completed', migrationProjectId: data.taskId }
                    : task
                ),
              }));
              // 프로젝트 목록 갱신을 위해 서버 동기화 호출
              syncWithServer();
            } else if (data.type === 'migration_failed' && data.taskId) {
              setState(prev => ({
                ...prev,
                tasks: prev.tasks.map(task =>
                  task.id === data.taskId
                    ? { ...task, migrationStatus: 'failed', migrationError: data.error }
                    : task
                ),
              }));
            }
          } catch {
            // Ignore parse errors
          }
        };

        eventSource.onerror = () => {
          setState(prev => ({ ...prev, sseConnected: false }));
          isConnectingRef.current = false;

          // Close the connection
          eventSource.close();
          sseRef.current = null;

          // Exponential backoff for reconnection
          sseReconnectAttemptRef.current++;

          // [FIX] 최대 재연결 시도 횟수 체크 (무한 루프 방지)
          if (sseReconnectAttemptRef.current > SSE_RECONNECT_MAX_ATTEMPTS) {
            log.warn(`SSE reconnect failed after ${SSE_RECONNECT_MAX_ATTEMPTS} attempts. Enabling polling fallback.`);

            // Enable polling fallback mode
            if (!pollingModeRef.current) {
              pollingModeRef.current = true;
              startPollingFallback();
            }
            return; // 더 이상 SSE 재연결 시도하지 않음
          }

          const delay = Math.min(
            SSE_RECONNECT_BASE_DELAY * Math.pow(2, sseReconnectAttemptRef.current - 1),
            SSE_RECONNECT_MAX_DELAY
          );

          // Clear any existing reconnect timeout
          if (sseReconnectTimeoutRef.current) {
            clearTimeout(sseReconnectTimeoutRef.current);
          }

          sseReconnectTimeoutRef.current = setTimeout(() => {
            sseReconnectTimeoutRef.current = null;
            connectSSE();
          }, delay);
        };
      } catch {
        isConnectingRef.current = false;
      }
    };

    // Initial connection
    connectSSE();

    // Initial sync
    syncWithServer();

    // Periodic sync
    syncIntervalRef.current = setInterval(syncWithServer, SYNC_INTERVAL);

    // Page Visibility API - sync when user returns to tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncWithServer();

        // Reconnect SSE if disconnected
        if (!sseRef.current || sseRef.current.readyState !== EventSource.OPEN) {
          connectSSE();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Cleanup
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sseRef.current) {
        sseRef.current.close();
        sseRef.current = null;
      }
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      if (sseReconnectTimeoutRef.current) {
        clearTimeout(sseReconnectTimeoutRef.current);
        sseReconnectTimeoutRef.current = null;
      }
      isConnectingRef.current = false;
      pollingModeRef.current = false;
    };
  }, [syncWithServer]); // syncWithServer is stable because it's wrapped in useCallback

  // Actions
  const setTasks = useCallback((tasks: DownloadTask[]) => {
    setState(prev => ({ ...prev, tasks }));
  }, []);

  const updateTask = useCallback((taskId: string, updates: Partial<DownloadTask>) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(task =>
        task.id === taskId ? { ...task, ...updates } : task
      ),
    }));
  }, []);

  const addTask = useCallback((task: DownloadTask) => {
    setState(prev => ({
      ...prev,
      tasks: [task, ...prev.tasks.filter(t => t.id !== task.id)],
    }));
  }, []);

  const removeTask = useCallback((taskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
      selectedTaskId: prev.selectedTaskId === taskId ? null : prev.selectedTaskId,
    }));
  }, []);

  const setNextJsProjects = useCallback((projects: NextJsProject[]) => {
    setState(prev => ({ ...prev, nextJsProjects: projects }));
  }, []);

  const removeNextJsProject = useCallback((taskId: string) => {
    setState(prev => ({
      ...prev,
      nextJsProjects: prev.nextJsProjects.filter(p => p.taskId !== taskId),
      selectedProjectId: prev.selectedProjectId === taskId ? null : prev.selectedProjectId,
    }));
  }, []);

  const setSelectedTaskId = useCallback((taskId: string | null) => {
    setState(prev => ({ ...prev, selectedTaskId: taskId }));
  }, []);

  const setSelectedProjectId = useCallback((projectId: string | null) => {
    setState(prev => ({ ...prev, selectedProjectId: projectId }));
  }, []);

  const setActiveTab = useCallback((tab: 'downloads' | 'nextjs' | 'test-results' | 'skills' | 'components' | 'analysis') => {
    setState(prev => ({ ...prev, activeTab: tab }));
  }, []);

  const setSseConnected = useCallback((connected: boolean) => {
    setState(prev => ({ ...prev, sseConnected: connected }));
  }, []);

  // Context value
  const value: WebDownloaderContextType = {
    ...state,
    setTasks,
    updateTask,
    addTask,
    removeTask,
    setNextJsProjects,
    removeNextJsProject,
    setSelectedTaskId,
    setSelectedProjectId,
    setActiveTab,
    syncWithServer,
    setSseConnected,
  };

  return React.createElement(WebDownloaderContext.Provider, { value }, children);
}

// Hook
export function useWebDownloader(): WebDownloaderContextType {
  const context = useContext(WebDownloaderContext);
  if (!context) {
    throw new Error('useWebDownloader must be used within WebDownloaderProvider');
  }
  return context;
}

// Convenience hooks
export function useSelectedTask(): DownloadTask | null {
  const { tasks, selectedTaskId } = useWebDownloader();
  return tasks.find(t => t.id === selectedTaskId) || null;
}

export function useSelectedProject(): NextJsProject | null {
  const { nextJsProjects, selectedProjectId } = useWebDownloader();
  return nextJsProjects.find(p => p.taskId === selectedProjectId) || null;
}

export function useRunningTasks(): DownloadTask[] {
  const { tasks } = useWebDownloader();
  return tasks.filter(t => t.status === 'running' || t.status === 'queued');
}
