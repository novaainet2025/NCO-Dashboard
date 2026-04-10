/**
 * NCO Parallel Optimizer Plugin
 *
 * 병렬 실행 최적화 플러그인
 *
 * @module plugin-system/plugins/parallel-optimizer
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import {
  ParallelExecutor,
  getParallelExecutor,
  resetParallelExecutor,
} from './executor';
import type {
  ParallelTask,
  ParallelExecutionOptions,
  ParallelExecutionResult,
  ParallelProgress,
  ParallelExecutorEvent,
} from './types';

// Re-export
export * from './types';
export * from './executor';

/**
 * Parallel Optimizer Plugin API
 */
interface ParallelOptimizerAPI {
  [key: string]: (...args: any[]) => any;

  /** 병렬 실행 */
  execute(
    tasks: ParallelTask[],
    options?: Partial<ParallelExecutionOptions>
  ): Promise<ParallelExecutionResult>;

  /** 실행 취소 */
  cancel(): Promise<void>;

  /** 상태 조회 */
  getStatus(): {
    isRunning: boolean;
    pendingCount: number;
    runningCount: number;
    completedCount: number;
    failedCount: number;
  };

  /** 진행 상황 구독 */
  onProgress(handler: (progress: ParallelProgress) => void): () => void;

  /** 이벤트 구독 */
  onEvent(handler: (event: ParallelExecutorEvent) => void): () => void;
}

/**
 * 병렬 최적화 플러그인
 */
export const parallelOptimizerPlugin = createPlugin({
  metadata: {
    id: 'nco-parallel-optimizer',
    name: 'NCO Parallel Optimizer',
    version: '1.0.0',
    description: 'AI 작업 병렬 실행 최적화',
    category: 'ai',
    author: 'NCO Team',
    tags: ['parallel', 'optimization', 'concurrency', 'batch'],
    dependencies: ['nco-cli-adapter'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      defaultMaxConcurrency: 5,
      defaultMode: 'concurrent',
      adaptiveConcurrency: true,
      rateLimitAware: true,
    },
    priority: 20,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Parallel Optimizer plugin loading...');

    const maxConcurrency = ctx.config.settings.defaultMaxConcurrency as number || 5;
    getParallelExecutor(maxConcurrency);

    await ctx.storage.set('initialized', true);
    ctx.logger.info(`Parallel executor initialized (maxConcurrency: ${maxConcurrency})`);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Parallel Optimizer plugin unloading...');
    resetParallelExecutor();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Parallel Optimizer plugin enabled');

    const executor = getParallelExecutor();

    // 이벤트 포워딩
    executor.onEvent((event) => {
      ctx.events.emit(`parallel:${event.type}`, event);
    });

    ctx.events.emit('parallel-optimizer:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Parallel Optimizer plugin disabled');

    // 실행 중인 작업 취소
    const executor = getParallelExecutor();
    await executor.cancel();

    ctx.events.emit('parallel-optimizer:disabled', {});
  },

  getAPI: (ctx: PluginContext): ParallelOptimizerAPI => {
    const executor = getParallelExecutor();

    return {
      execute: async (
        tasks: ParallelTask[],
        options?: Partial<ParallelExecutionOptions>
      ) => {
        ctx.logger.info(`Starting parallel execution: ${tasks.length} tasks`);
        return executor.execute(tasks, options);
      },

      cancel: async () => {
        ctx.logger.info('Cancelling parallel execution');
        return executor.cancel();
      },

      getStatus: () => executor.getStatus(),

      onProgress: (handler) => executor.onProgress(handler),

      onEvent: (handler) => executor.onEvent(handler),
    };
  },
});

export default parallelOptimizerPlugin;
