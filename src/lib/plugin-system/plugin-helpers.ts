/**
 * NCO Plugin Helpers
 *
 * 플러그인 생성을 위한 헬퍼 함수들
 *
 * @module plugin-system/plugin-helpers
 * @version 1.0.0
 */

import type { NCOPlugin, PluginMetadata, PluginConfig, PluginContext, PluginHooks } from './types';

// ============================================================================
// Plugin Creation Helpers
// ============================================================================

/**
 * 플러그인 생성 옵션
 */
export interface CreatePluginOptions {
  metadata: PluginMetadata;
  defaultConfig?: Partial<PluginConfig>;
  hooks?: PluginHooks;

  onLoad?: (context: PluginContext) => Promise<void>;
  onUnload?: (context: PluginContext) => Promise<void>;
  onEnable?: (context: PluginContext) => Promise<void>;
  onDisable?: (context: PluginContext) => Promise<void>;

  getAPI?: (context: PluginContext) => Record<string, (...args: unknown[]) => unknown>;
}

/**
 * 플러그인 생성
 *
 * @example
 * ```typescript
 * const myPlugin = createPlugin({
 *   metadata: {
 *     id: 'nco-auto-fix',
 *     name: 'Auto Fix',
 *     version: '1.0.0',
 *     description: 'Automatically fix code errors',
 *     category: 'ai',
 *   },
 *   onEnable: async (ctx) => {
 *     ctx.logger.info('Auto-fix enabled');
 *   },
 *   hooks: {
 *     onError: async (error, context) => {
 *       // Handle errors
 *     },
 *   },
 * });
 * ```
 */
export function createPlugin(options: CreatePluginOptions): NCOPlugin {
  return {
    metadata: options.metadata,
    defaultConfig: options.defaultConfig,
    hooks: options.hooks,
    onLoad: options.onLoad,
    onUnload: options.onUnload,
    onEnable: options.onEnable,
    onDisable: options.onDisable,
    getAPI: options.getAPI,
  };
}

/**
 * 플러그인 정의 (createPlugin의 별칭)
 */
export const definePlugin = createPlugin;

// ============================================================================
// Metadata Helpers
// ============================================================================

/**
 * 플러그인 메타데이터 생성
 */
export function createMetadata(
  id: string,
  name: string,
  options: Partial<Omit<PluginMetadata, 'id' | 'name'>> = {}
): PluginMetadata {
  return {
    id,
    name,
    version: options.version || '1.0.0',
    description: options.description || '',
    category: options.category || 'utility',
    ...options,
  };
}

// ============================================================================
// Config Helpers
// ============================================================================

/**
 * 기본 설정 생성
 */
export function createDefaultConfig(
  settings: Record<string, unknown> = {},
  options: Partial<Omit<PluginConfig, 'settings'>> = {}
): PluginConfig {
  return {
    enabled: options.enabled ?? true,
    settings,
    priority: options.priority ?? 100,
    autoStart: options.autoStart ?? true,
  };
}

// ============================================================================
// Hook Helpers
// ============================================================================

/**
 * 훅 체인 생성 (여러 훅을 순차 실행)
 */
export function chainHooks<T extends (...args: unknown[]) => Promise<unknown>>(
  ...hooks: (T | undefined)[]
): T {
  return (async (...args: unknown[]) => {
    let result = args[0];
    for (const hook of hooks) {
      if (hook) {
        result = await hook(result, ...args.slice(1));
      }
    }
    return result;
  }) as T;
}

/**
 * 조건부 훅 (조건 만족 시에만 실행)
 */
export function conditionalHook<T extends (...args: unknown[]) => Promise<unknown>>(
  condition: (...args: Parameters<T>) => boolean,
  hook: T
): T {
  return (async (...args: unknown[]) => {
    if (condition(...(args as Parameters<T>))) {
      return hook(...args);
    }
    return args[0];
  }) as T;
}

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * 플러그인 메타데이터 검증
 */
export function validateMetadata(metadata: PluginMetadata): string[] {
  const errors: string[] = [];

  if (!metadata.id) {
    errors.push('Plugin ID is required');
  } else if (!/^[a-z0-9-]+$/.test(metadata.id)) {
    errors.push('Plugin ID must be lowercase alphanumeric with hyphens');
  }

  if (!metadata.name) {
    errors.push('Plugin name is required');
  }

  if (!metadata.version) {
    errors.push('Plugin version is required');
  } else if (!/^\d+\.\d+\.\d+/.test(metadata.version)) {
    errors.push('Plugin version must be semver format');
  }

  if (!metadata.category) {
    errors.push('Plugin category is required');
  }

  return errors;
}

/**
 * 플러그인 검증
 */
export function validatePlugin(plugin: NCOPlugin): string[] {
  const errors = validateMetadata(plugin.metadata);

  // Check for at least one lifecycle method
  const hasLifecycle =
    plugin.onLoad || plugin.onUnload || plugin.onEnable || plugin.onDisable || plugin.hooks;

  if (!hasLifecycle) {
    errors.push('Plugin must have at least one lifecycle method or hook');
  }

  return errors;
}
