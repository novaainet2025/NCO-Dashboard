/**
 * Graceful Shutdown Handler
 *
 * 안전한 프로세스 종료를 위한 핸들러
 * - SIGTERM, SIGINT 시그널 처리
 * - 진행 중인 작업 완료 대기
 * - 연결 드레이닝
 * - 클린업 훅 실행
 * - 타임아웃 폴백
 */

import { logger } from './logger';

// ============ Types ============

export type CleanupFunction = () => void | Promise<void>;

export interface ShutdownConfig {
  timeout: number;           // ms, 최대 대기 시간
  exitCode: number;          // 정상 종료 시 exit code
  forceExitCode: number;     // 강제 종료 시 exit code
  signals: NodeJS.Signals[]; // 감지할 시그널
}

export interface ShutdownState {
  isShuttingDown: boolean;
  startTime: number | null;
  cleanupCount: number;
  completedCleanups: number;
}

// ============ Constants ============

const DEFAULT_CONFIG: ShutdownConfig = {
  timeout: 30000,        // 30초
  exitCode: 0,
  forceExitCode: 1,
  signals: ['SIGTERM', 'SIGINT', 'SIGHUP'],
};

// ============ Shutdown Manager ============

class ShutdownManager {
  private config: ShutdownConfig;
  private cleanupHandlers: Map<string, CleanupFunction> = new Map();
  private state: ShutdownState = {
    isShuttingDown: false,
    startTime: null,
    cleanupCount: 0,
    completedCleanups: 0,
  };
  private isNode: boolean;
  private listeners: Array<() => void> = [];

  constructor(config: Partial<ShutdownConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.isNode = typeof process !== 'undefined' && typeof process.on === 'function';

    if (this.isNode) {
      this.registerSignalHandlers();
    }
  }

  // ============ Public API ============

  /**
   * 클린업 핸들러 등록
   */
  register(name: string, handler: CleanupFunction): void {
    if (this.state.isShuttingDown) {
      logger.warn('Cannot register cleanup handler during shutdown', { name });
      return;
    }

    this.cleanupHandlers.set(name, handler);
    this.state.cleanupCount = this.cleanupHandlers.size;
    logger.debug('Registered cleanup handler', { name, total: this.state.cleanupCount });
  }

  /**
   * 클린업 핸들러 해제
   */
  unregister(name: string): boolean {
    const removed = this.cleanupHandlers.delete(name);
    if (removed) {
      this.state.cleanupCount = this.cleanupHandlers.size;
      logger.debug('Unregistered cleanup handler', { name });
    }
    return removed;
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
  getState(): ShutdownState {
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
        this.performShutdown(signal);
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

    logger.debug('Signal handlers registered', { signals: this.config.signals });
  }

  private async performShutdown(reason: string): Promise<void> {
    this.state.isShuttingDown = true;
    this.state.startTime = Date.now();
    this.state.completedCleanups = 0;

    // Notify listeners
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        logger.error('Shutdown listener error', e as Error);
      }
    }

    // Set timeout for forced exit
    const timeoutId = setTimeout(() => {
      logger.error('Shutdown timeout exceeded, forcing exit', {
        timeout: this.config.timeout,
        completed: this.state.completedCleanups,
        total: this.state.cleanupCount,
      });

      if (this.isNode) {
        process.exit(this.config.forceExitCode);
      }
    }, this.config.timeout);

    try {
      // Run all cleanup handlers
      const handlers = Array.from(this.cleanupHandlers.entries());

      await Promise.all(
        handlers.map(async ([name, handler]) => {
          try {
            logger.debug('Running cleanup handler', { name });
            await Promise.resolve(handler());
            this.state.completedCleanups++;
            logger.debug('Cleanup handler completed', { name });
          } catch (error) {
            logger.error(`Cleanup handler failed: ${name}`, error as Error);
          }
        })
      );

      const duration = Date.now() - (this.state.startTime || Date.now());
      logger.info('Graceful shutdown completed', {
        reason,
        duration,
        completed: this.state.completedCleanups,
        total: this.state.cleanupCount,
      });

      clearTimeout(timeoutId);

      if (this.isNode) {
        process.exit(this.config.exitCode);
      }
    } catch (error) {
      logger.error('Shutdown error', error as Error);
      clearTimeout(timeoutId);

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

export const unregisterCleanup = (name: string) =>
  shutdownManager.unregister(name);

export const gracefulShutdown = (reason?: string) =>
  shutdownManager.shutdown(reason);

export default shutdownManager;
