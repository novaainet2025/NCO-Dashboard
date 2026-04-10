/**
 * Example NCO Plugin
 *
 * 플러그인 작성 방법을 보여주는 예제입니다.
 *
 * @module plugin-system/plugins/example-plugin
 */

import { createPlugin } from '../plugin-helpers';
import type { PluginContext, TaskContext, TaskResult } from '../types';

import { pluginLogger } from '../../logger';
/**
 * Example Plugin API
 */
interface ExamplePluginAPI {
  [key: string]: (...args: any[]) => any;
  greet(name: string): string;
  getStats(): { tasksProcessed: number; errorsHandled: number };
}

/**
 * Example Plugin
 */
export const examplePlugin = createPlugin({
  metadata: {
    id: 'nco-example',
    name: 'Example Plugin',
    version: '1.0.0',
    description: 'An example plugin demonstrating the NCO plugin system',
    category: 'utility',
    author: 'NCO Team',
    tags: ['example', 'demo'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      greeting: 'Hello',
      maxTasks: 100,
    },
    priority: 100,
    autoStart: true,
  },

  // Called when plugin is loaded into memory
  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Example plugin loaded');

    // Initialize plugin state in storage
    await ctx.storage.set('tasksProcessed', 0);
    await ctx.storage.set('errorsHandled', 0);
  },

  // Called when plugin is removed from memory
  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Example plugin unloaded');
    await ctx.storage.clear();
  },

  // Called when plugin is activated
  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Example plugin enabled');

    // Subscribe to events
    ctx.events.on('task:completed', (data) => {
      ctx.logger.debug('Task completed:', data);
    });
  },

  // Called when plugin is deactivated
  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Example plugin disabled');
  },

  // Plugin hooks
  hooks: {
    // Called before each task execution
    beforeTask: async (context: TaskContext): Promise<TaskContext> => {
      pluginLogger.info(`[ExamplePlugin] Before task: ${context.taskId}`);

      // Add metadata to the task
      return {
        ...context,
        metadata: {
          ...context.metadata,
          processedBy: 'example-plugin',
          processedAt: Date.now(),
        },
      };
    },

    // Called after each task execution
    afterTask: async (context: TaskContext, result: TaskResult): Promise<TaskResult> => {
      pluginLogger.info(`[ExamplePlugin] After task: ${context.taskId}, success: ${result.success}`);

      // Track statistics
      // Note: In a real plugin, you would use ctx.storage

      return {
        ...result,
        metadata: {
          ...result.metadata,
          enhancedBy: 'example-plugin',
        },
      };
    },

    // Called when an error occurs
    onError: async (error) => {
      pluginLogger.error(`[ExamplePlugin] Error handled:`, error.message);
    },
  },

  // Expose API for other plugins
  getAPI: (ctx: PluginContext): ExamplePluginAPI => {
    const greeting = ctx.config.settings.greeting as string;

    return {
      greet: (name: string) => `${greeting}, ${name}!`,

      getStats: () => ({
        tasksProcessed: 0, // Would read from storage in real implementation
        errorsHandled: 0,
      }),
    };
  },
});

export default examplePlugin;
