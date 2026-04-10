/**
 * NCO CLI Adapter Plugin
 *
 * 9개 AI CLI 통합 어댑터 플러그인
 *
 * @module plugin-system/plugins/cli-adapter
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import { CLIAdapterRegistry, getCLIAdapterRegistry, resetCLIAdapterRegistry } from './registry';
import type {
  AIProvider,
  ICLIAdapter,
  CLIAdapterStatus,
  SelectBestOptions,
  CLIAdapterEvent,
} from './types';

// Re-export types and utilities
export * from './types';
export * from './registry';

/**
 * CLI Adapter Plugin API
 */
interface CLIAdapterPluginAPI {
  [key: string]: (...args: any[]) => any;

  /** 레지스트리 가져오기 */
  getRegistry(): CLIAdapterRegistry;

  /** 어댑터 등록 */
  registerAdapter(adapter: ICLIAdapter): void;

  /** 어댑터 가져오기 */
  getAdapter(provider: AIProvider): ICLIAdapter | undefined;

  /** 사용 가능한 어댑터 목록 */
  getAvailableAdapters(): Promise<ICLIAdapter[]>;

  /** 모든 어댑터 상태 */
  getAllStatus(): Promise<CLIAdapterStatus[]>;

  /** 최적 어댑터 선택 */
  selectBestAdapter(options?: SelectBestOptions): Promise<ICLIAdapter | null>;

  /** 이벤트 구독 */
  onEvent(handler: (event: CLIAdapterEvent) => void): () => void;
}

/**
 * CLI 어댑터 플러그인
 *
 * - 9개 AI CLI 통합 관리
 * - 자동 어댑터 선택
 * - 상태 모니터링
 */
export const cliAdapterPlugin = createPlugin({
  metadata: {
    id: 'nco-cli-adapter',
    name: 'NCO CLI Adapter',
    version: '1.0.0',
    description: '9개 AI CLI 도구 통합 어댑터',
    category: 'ai',
    author: 'NCO Team',
    tags: ['cli', 'adapter', 'ai', 'integration'],
    dependencies: ['nco-centralization'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      statusCacheTTL: 30000, // 30초
      autoSelectEnabled: true,
      preferredProviders: ['claude-code', 'gemini', 'opencode'],
    },
    priority: 10,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('CLI Adapter plugin loading...');

    // 레지스트리 초기화
    const registry = getCLIAdapterRegistry();

    // 레지스트리 참조 저장
    await ctx.storage.set('registry', 'initialized');

    ctx.logger.info('CLI Adapter registry initialized');
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('CLI Adapter plugin unloading...');

    // 레지스트리 리셋
    resetCLIAdapterRegistry();
    await ctx.storage.clear();

    ctx.logger.info('CLI Adapter registry disposed');
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('CLI Adapter plugin enabled');

    const registry = getCLIAdapterRegistry();

    // 이벤트 구독
    registry.onEvent((event) => {
      ctx.events.emit(`cli:${event.type}`, event);
    });

    ctx.events.emit('cli-adapter:ready', {
      registeredCount: 0, // 초기에는 0개
    });
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('CLI Adapter plugin disabled');
    ctx.events.emit('cli-adapter:disabled', {});
  },

  hooks: {
    // 태스크 실행 전 최적 provider 선택
    beforeTask: async (context) => {
      const registry = getCLIAdapterRegistry();

      // 지정된 provider가 없으면 자동 선택
      if (!context.provider) {
        const bestAdapter = await registry.selectBest({
          taskType: 'general',
        });

        if (bestAdapter) {
          return {
            ...context,
            provider: bestAdapter.provider,
            metadata: {
              ...context.metadata,
              autoSelected: true,
              selectionReason: 'No provider specified, auto-selected best available',
            },
          };
        }
      }

      return context;
    },
  },

  getAPI: (ctx: PluginContext): CLIAdapterPluginAPI => {
    return {
      getRegistry: () => getCLIAdapterRegistry(),

      registerAdapter: (adapter: ICLIAdapter) => {
        const registry = getCLIAdapterRegistry();
        registry.register(adapter);
        ctx.logger.info(`Adapter registered: ${adapter.provider}`);
      },

      getAdapter: (provider: AIProvider) => {
        const registry = getCLIAdapterRegistry();
        return registry.get(provider);
      },

      getAvailableAdapters: async () => {
        const registry = getCLIAdapterRegistry();
        return registry.getAvailable();
      },

      getAllStatus: async () => {
        const registry = getCLIAdapterRegistry();
        return registry.getAllStatus();
      },

      selectBestAdapter: async (options?: SelectBestOptions) => {
        const registry = getCLIAdapterRegistry();
        return registry.selectBest(options);
      },

      onEvent: (handler: (event: CLIAdapterEvent) => void) => {
        const registry = getCLIAdapterRegistry();
        return registry.onEvent(handler);
      },
    };
  },
});

export default cliAdapterPlugin;
