/**
import { Factory, Server } from 'lucide-react';

 * Graceful Shutdown Handler
 *
 * 안전한 프로세스 종료를 위한 핸들러
 * - SIGTERM, SIGINT 시그널 처리
 * - 진행 중인 작업 완료 대기
 * - 연결 드레이닝 (HTTP/WebSocket 연결 추적 및 종료 대기)
 * - 우선순위 기반 클린업 훅 실행
 * - 타임아웃 폴백
 */

import { logger } from './logger';
import type { Server as HttpServer } from 'http';
import type { Server as HttpsServer } from 'https';

// ============ Types ============

export type CleanupFunction = () => void | Promise<void>;
export type TaskTracker = () => Promise<number>; // Returns count of active tasks

export interface CleanupHook {
  name: string;
  handler: CleanupFunction;
  priority: number; // Lower number = higher priority (executed first)
}

export interface ShutdownConfig {
  timeout: number; // ms, 최대 대기 시간
  connectionDrainTimeout: number; // ms, 연결 드레이닝 최대 대기 시간
  taskCompletionTimeout: number; // ms, 작업 완료 최대 대기 시간
  exitCode: number; // 정상 종료 시 exit code
  forceExitCode: number; // 강제 종료 시 exit code
  signals: NodeJS.Signals[]; // 감지할 시그널
}

export interface ShutdownState {
  isShuttingDown: boolean;
  startTime: number | null;
  cleanupCount: number;
  completedCleanups: number;
  activeConnections: number;
  activeTasks: number;
  phase: 'idle' | 'draining-connections' | 'waiting-tasks' | 'cleanup' | 'complete';
}

export interface ConnectionInfo {
  id: string;
  type: 'http' | 'websocket' | 'sse';
  startTime: number;
  timeout?: NodeJS.Timeout;
}

// ============ Constants ============

const DEFAULT_CONFIG: ShutdownConfig = {
  timeout: 30000, // 30초 전체 타임아웃
  connectionDrainTimeout: 10000, // 10초 연결 드레이닝
  taskCompletionTimeout: 15000, // 15초 작업 완료 대기
  exitCode: 0,
  forceExitCode: 1,
  signals: ['SIGTERM', 'SIGINT', 'SIGHUP'],
};

const CLEANUP_PRIORITIES = {
  CRITICAL: 0, // 가장 먼저 실행 (예: 데이터베이스 커밋)
  HIGH: 10, // 중요 (예: 파일 저장)
  NORMAL: 50, // 일반 (예: 캐시 정리)
  LOW: 100, // 낮음 (예: 로그 플러시)
} as const;

// ============ Shutdown Manager ============

class ShutdownManager {
  private config: ShutdownConfig;
  private cleanupHooks: CleanupHook[] = [];
  private connections: Map<string, ConnectionInfo> = new Map();
  private taskTrackers: TaskTracker[] = [];
  private servers: Set<HttpServer | HttpsServer> = new Set();
  private state: ShutdownState = {
    isShuttingDown: false,
    startTime: null,
    cleanupCount: 0,
    completedCleanups: 0,
    activeConnections: 0,
    activeTasks: 0,
    phase: 'idle',
  };
  private isNode: boolean;
  private listeners: Array<() => void> = [];
  private connectionCounter = 0;

  constructor(config: Partial<ShutdownConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.isNode = typeof process !== 'undefined' && typeof process.on === 'function';

    if (this.isNode) {
      this.registerSignalHandlers();
    }
  }

  // ============ Public API ============

  /**
   * 클린업 핸들러 등록 (우선순위 지원)
   */
  register(
    name: string,
    handler: CleanupFunction,
    priority: number = CLEANUP_PRIORITIES.NORMAL
  ): void {
    if (this.state.isShuttingDown) {
      logger.warn('Cannot register cleanup handler during shutdown', { name });
      return;
    }

    // 기존 핸들러 제거 (같은 이름으로 재등록 시)
    this.cleanupHooks = this.cleanupHooks.filter((hook) => hook.name !== name);

    this.cleanupHooks.push({ name, handler, priority });
    this.cleanupHooks.sort((a, b) => a.priority - b.priority); // 우선순위 순 정렬
    this.state.cleanupCount = this.cleanupHooks.length;
    logger.debug('Registered cleanup handler', {
      name,
      priority,
      total: this.state.cleanupCount,
    });
  }

  /**
   * 클린업 핸들러 해제
   */
  unregister(name: string): boolean {
    const beforeCount = this.cleanupHooks.length;
    this.cleanupHooks = this.cleanupHooks.filter((hook) => hook.name !== name);
    const removed = this.cleanupHooks.length < beforeCount;

    if (removed) {
      this.state.cleanupCount = this.cleanupHooks.length;
      logger.debug('Unregistered cleanup handler', { name });
    }
    return removed;
  }

  /**
   * HTTP/HTTPS 서버 등록 (연결 드레이닝용)
   */
  registerServer(server: HttpServer | HttpsServer): void {
    if (this.state.isShuttingDown) {
      logger.warn('Cannot register server during shutdown');
      return;
    }

    this.servers.add(server);
    logger.debug('Registered server for connection draining', {
      serverType: server instanceof require('https').Server ? 'https' : 'http',
    });
  }

  /**
   * 서버 등록 해제
   */
  unregisterServer(server: HttpServer | HttpsServer): boolean {
    return this.servers.delete(server);
  }

  /**
   * 활성 연결 등록 (연결 드레이닝 추적용)
   */
  registerConnection(type: 'http' | 'websocket' | 'sse' = 'http'): string {
    if (this.state.isShuttingDown) {
      logger.warn('Cannot register connection during shutdown');
      return '';
    }

    const id = `conn-${++this.connectionCounter}-${Date.now()}`;
    this.connections.set(id, {
      id,
      type,
      startTime: Date.now(),
    });
    this.state.activeConnections = this.connections.size;

    logger.debug('Registered connection', {
      id,
      type,
      total: this.state.activeConnections,
    });
    return id;
  }

  /**
   * 연결 해제
   */
  unregisterConnection(id: string): boolean {
    const conn = this.connections.get(id);
    if (conn) {
      if (conn.timeout) {
        clearTimeout(conn.timeout);
      }
      this.connections.delete(id);
      this.state.activeConnections = this.connections.size;
      logger.debug('Unregistered connection', {
        id,
        duration: Date.now() - conn.startTime,
      });
      return true;
    }
    return false;
  }

  /**
   * 작업 추적기 등록 (활성 작업 수 추적)
   */
  registerTaskTracker(tracker: TaskTracker): void {
    if (this.state.isShuttingDown) {
      logger.warn('Cannot register task tracker during shutdown');
      return;
    }

    this.taskTrackers.push(tracker);
    logger.debug('Registered task tracker', {
      total: this.taskTrackers.length,
    });
  }

  /**
   * 작업 추적기 해제
   */
  unregisterTaskTracker(tracker: TaskTracker): boolean {
    const index = this.taskTrackers.indexOf(tracker);
    if (index > -1) {
      this.taskTrackers.splice(index, 1);
      logger.debug('Unregistered task tracker');
      return true;
    }
    return false;
  }

  /**
   * 종료 상태 확인
   */
  isShuttingDown(): boolean {
    return this.state.isShuttingDown;
  }

  /**
   * 현재 상태 조회
   */
  getState(): Readonly<ShutdownState> {
    return { ...this.state };
  }

  /**
   * 수동 종료 트리거
   */
  async shutdown(reason: string = 'manual'): Promise<void> {
    if (this.state.isShuttingDown) {
      logger.warn('Shutdown already in progress');
      return;
    }

    logger.info('Initiating graceful shutdown', { reason });
    await this.performShutdown(reason);
  }

  /**
   * 종료 리스너 추가 (브라우저용)
   */
  onShutdown(callback: () => void): () => void {
    this.listeners.push(callback);
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  // ============ Internal Methods ============

  private registerSignalHandlers(): void {
    for (const signal of this.config.signals) {
      process.on(signal, () => {
        logger.info(`Received ${signal} signal`);
        this.performShutdown(signal).catch((error) => {
          logger.error('Shutdown error', error);
          process.exit(this.config.forceExitCode);
        });
      });
    }

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', error);
      this.performShutdown('uncaughtException').finally(() => {
        process.exit(this.config.forceExitCode);
      });
    });

    // Handle unhandled rejections
    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled rejection', reason as Error);
    });

    logger.debug('Signal handlers registered', {
      signals: this.config.signals,
    });
  }

  /**
   * 연결 드레이닝: 새 연결 거부 및 기존 연결 종료 대기
   */
  private async drainConnections(): Promise<void> {
    this.state.phase = 'draining-connections';
    logger.info('Starting connection draining', {
      activeConnections: this.state.activeConnections,
      servers: this.servers.size,
    });

    // 1. 모든 서버에 새 연결 거부 설정
    for (const server of this.servers) {
      server.close(() => {
        const isHttps = 'setSecureContext' in server;
        logger.debug('Server closed', {
          serverType: isHttps ? 'https' : 'http',
        });
      });
    }

    // 2. 기존 연결 종료 대기
    const drainStartTime = Date.now();
    const checkInterval = 100; // 100ms마다 확인

    while (
      this.connections.size > 0 &&
      Date.now() - drainStartTime < this.config.connectionDrainTimeout
    ) {
      // 남은 연결에 타임아웃 설정
      for (const [id, conn] of this.connections.entries()) {
        if (!conn.timeout) {
          const remainingTime = this.config.connectionDrainTimeout - (Date.now() - drainStartTime);
          conn.timeout = setTimeout(() => {
            logger.warn('Connection drain timeout, forcing close', {
              id,
              type: conn.type,
            });
            this.unregisterConnection(id);
          }, remainingTime);
        }
      }

      await new Promise((resolve) => setTimeout(resolve, checkInterval));
    }

    // 3. 남은 연결 강제 종료
    if (this.connections.size > 0) {
      logger.warn('Forcing close of remaining connections', {
        count: this.connections.size,
      });
      for (const id of this.connections.keys()) {
        this.unregisterConnection(id);
      }
    }

    const drainDuration = Date.now() - drainStartTime;
    logger.info('Connection draining completed', {
      duration: drainDuration,
      drained: this.state.activeConnections === 0,
    });
  }

  /**
   * 활성 작업 완료 대기
   */
  private async waitForTaskCompletion(): Promise<void> {
    this.state.phase = 'waiting-tasks';

    // 모든 작업 추적기에서 활성 작업 수 집계
    const getActiveTaskCount = async (): Promise<number> => {
      if (this.taskTrackers.length === 0) {
        return 0;
      }

      const counts = await Promise.all(
        this.taskTrackers.map((tracker) => tracker().catch(() => 0))
      );
      return counts.reduce((sum, count) => sum + count, 0);
    };

    this.state.activeTasks = await getActiveTaskCount();
    logger.info('Waiting for active tasks to complete', {
      activeTasks: this.state.activeTasks,
      trackers: this.taskTrackers.length,
    });

    if (this.state.activeTasks === 0) {
      logger.info('No active tasks, skipping wait');
      return;
    }

    const taskStartTime = Date.now();
    const checkInterval = 200; // 200ms마다 확인

    while (
      this.state.activeTasks > 0 &&
      Date.now() - taskStartTime < this.config.taskCompletionTimeout
    ) {
      await new Promise((resolve) => setTimeout(resolve, checkInterval));
      this.state.activeTasks = await getActiveTaskCount();
    }

    const taskDuration = Date.now() - taskStartTime;
    if (this.state.activeTasks > 0) {
      logger.warn('Task completion timeout, proceeding with shutdown', {
        remainingTasks: this.state.activeTasks,
        duration: taskDuration,
      });
    } else {
      logger.info('All tasks completed', { duration: taskDuration });
    }
  }

  /**
   * 클린업 훅 실행 (우선순위 순)
   */
  private async runCleanupHooks(): Promise<void> {
    this.state.phase = 'cleanup';
    this.state.completedCleanups = 0;

    logger.info('Running cleanup hooks', {
      total: this.cleanupHooks.length,
    });

    // 우선순위 순으로 실행 (낮은 숫자 = 높은 우선순위)
    for (const hook of this.cleanupHooks) {
      try {
        logger.debug('Running cleanup hook', {
          name: hook.name,
          priority: hook.priority,
        });

        await Promise.resolve(hook.handler());
        this.state.completedCleanups++;

        logger.debug('Cleanup hook completed', { name: hook.name });
      } catch (error) {
        logger.error(`Cleanup hook failed: ${hook.name}`, error as Error);
        // 실패해도 계속 진행
      }
    }

    logger.info('Cleanup hooks completed', {
      completed: this.state.completedCleanups,
      total: this.cleanupHooks.length,
    });
  }

  /**
   * 전체 종료 프로세스 실행
   */
  private async performShutdown(reason: string): Promise<void> {
    if (this.state.isShuttingDown) {
      logger.warn('Shutdown already in progress');
      return;
    }

    this.state.isShuttingDown = true;
    this.state.startTime = Date.now();
    this.state.completedCleanups = 0;

    // 전체 타임아웃 설정
    const globalTimeoutId = setTimeout(() => {
      logger.error('Global shutdown timeout exceeded, forcing exit', {
        timeout: this.config.timeout,
        phase: this.state.phase,
        completed: this.state.completedCleanups,
        total: this.state.cleanupCount,
        activeConnections: this.state.activeConnections,
        activeTasks: this.state.activeTasks,
      });

      if (this.isNode) {
        process.exit(this.config.forceExitCode);
      }
    }, this.config.timeout);

    try {
      // 1. 리스너 알림
      for (const listener of this.listeners) {
        try {
          listener();
        } catch (e) {
          logger.error('Shutdown listener error', e as Error);
        }
      }

      // 2. 연결 드레이닝
      await this.drainConnections();

      // 3. 활성 작업 완료 대기
      await this.waitForTaskCompletion();

      // 4. 클린업 훅 실행
      await this.runCleanupHooks();

      // 5. 완료
      this.state.phase = 'complete';
      const duration = Date.now() - (this.state.startTime || Date.now());

      logger.info('Graceful shutdown completed', {
        reason,
        duration,
        completed: this.state.completedCleanups,
        total: this.state.cleanupCount,
        activeConnections: this.state.activeConnections,
        activeTasks: this.state.activeTasks,
      });

      clearTimeout(globalTimeoutId);

      if (this.isNode) {
        process.exit(this.config.exitCode);
      }
    } catch (error) {
      logger.error('Shutdown error', error as Error);
      clearTimeout(globalTimeoutId);

      if (this.isNode) {
        process.exit(this.config.forceExitCode);
      }
    }
  }
}

// ============ Factory & Singleton ============

export function createShutdownManager(config?: Partial<ShutdownConfig>): ShutdownManager {
  return new ShutdownManager(config);
}

export const shutdownManager = createShutdownManager();

// ============ Convenience Exports ============

export const registerCleanup = (name: string, handler: CleanupFunction) =>
  shutdownManager.register(name, handler);

export const unregisterCleanup = (name: string) => shutdownManager.unregister(name);

export const gracefulShutdown = (reason?: string) => shutdownManager.shutdown(reason);

export default shutdownManager;
