/**
 * NCO Plugin Manager
 *
 * 플러그인 생명주기 관리:
 * - 로드/언로드
 * - 활성화/비활성화
 * - 의존성 해결
 * - 이벤트 관리
 *
 * @module plugin-system/plugin-manager
 * @version 1.0.0
 */

import type {
  NCOPlugin,
  PluginState,
  PluginConfig,
  PluginContext,
  PluginRegistryEntry,
  PluginError,
  PluginEventType,
  PluginEvent,
  PluginLogger,
  PluginEventBus,
  PluginStorage,
  PluginAPI,
  NCOServices,
} from './types';

import { pluginLogger } from '../logger';
// ============================================================================
// Plugin Manager Class
// ============================================================================

class PluginManager {
  private registry: Map<string, PluginRegistryEntry> = new Map();
  private eventListeners: Map<string, Set<(event: PluginEvent) => void>> = new Map();
  private pluginAPIs: Map<string, PluginAPI> = new Map();
  private initialized = false;

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------

  async initialize(): Promise<void> {
    if (this.initialized) {
      pluginLogger.warn('[PluginManager] Already initialized');
      return;
    }

    pluginLogger.info('[PluginManager] Initializing...');

    // Load stored configurations
    await this.loadConfigurations();

    this.initialized = true;
    pluginLogger.info('[PluginManager] Initialized');
  }

  private async loadConfigurations(): Promise<void> {
    // TODO: Load from localStorage or API
  }

  // --------------------------------------------------------------------------
  // Plugin Registration
  // --------------------------------------------------------------------------

  /**
   * 플러그인 등록
   */
  register(plugin: NCOPlugin, config?: Partial<PluginConfig>): void {
    const { id } = plugin.metadata;

    if (this.registry.has(id)) {
      throw new Error(`Plugin '${id}' is already registered`);
    }

    const fullConfig: PluginConfig = {
      enabled: config?.enabled ?? plugin.defaultConfig?.enabled ?? true,
      settings: { ...plugin.defaultConfig?.settings, ...config?.settings },
      priority: config?.priority ?? plugin.defaultConfig?.priority ?? 100,
      autoStart: config?.autoStart ?? plugin.defaultConfig?.autoStart ?? true,
    };

    const entry: PluginRegistryEntry = {
      plugin,
      state: 'unloaded',
      config: fullConfig,
    };

    this.registry.set(id, entry);
    pluginLogger.info(`[PluginManager] Registered plugin: ${id}`);
  }

  /**
   * 플러그인 등록 해제
   */
  async unregister(pluginId: string): Promise<void> {
    const entry = this.registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin '${pluginId}' is not registered`);
    }

    // Unload if loaded
    if (entry.state !== 'unloaded') {
      await this.unload(pluginId);
    }

    this.registry.delete(pluginId);
    this.pluginAPIs.delete(pluginId);
    pluginLogger.info(`[PluginManager] Unregistered plugin: ${pluginId}`);
  }

  // --------------------------------------------------------------------------
  // Plugin Lifecycle
  // --------------------------------------------------------------------------

  /**
   * 플러그인 로드
   */
  async load(pluginId: string): Promise<void> {
    const entry = this.getEntry(pluginId);

    if (entry.state !== 'unloaded') {
      pluginLogger.warn(`[PluginManager] Plugin '${pluginId}' is already loaded`);
      return;
    }

    // Check dependencies
    await this.checkDependencies(pluginId);

    this.setState(pluginId, 'loading');

    try {
      const context = this.createContext(pluginId);
      entry.context = context;

      if (entry.plugin.onLoad) {
        await entry.plugin.onLoad(context);
      }

      // Register API if provided
      if (entry.plugin.getAPI) {
        const api = entry.plugin.getAPI(context);
        this.pluginAPIs.set(pluginId, api);
      }

      entry.loadedAt = Date.now();
      this.setState(pluginId, 'loaded');
      this.emitEvent('plugin:loaded', pluginId);

      pluginLogger.info(`[PluginManager] Loaded plugin: ${pluginId}`);

      // Auto-enable if configured
      if (entry.config.autoStart && entry.config.enabled) {
        await this.enable(pluginId);
      }
    } catch (error) {
      const pluginError = this.createError(pluginId, error);
      entry.error = pluginError;
      this.setState(pluginId, 'error');
      this.emitEvent('plugin:error', pluginId, pluginError);
      throw error;
    }
  }

  /**
   * 플러그인 언로드
   */
  async unload(pluginId: string): Promise<void> {
    const entry = this.getEntry(pluginId);

    if (entry.state === 'unloaded') {
      return;
    }

    // Disable first if enabled
    if (entry.state === 'enabled') {
      await this.disable(pluginId);
    }

    try {
      if (entry.plugin.onUnload && entry.context) {
        await entry.plugin.onUnload(entry.context);
      }

      entry.context = undefined;
      entry.loadedAt = undefined;
      this.pluginAPIs.delete(pluginId);

      this.setState(pluginId, 'unloaded');
      this.emitEvent('plugin:unloaded', pluginId);

      pluginLogger.info(`[PluginManager] Unloaded plugin: ${pluginId}`);
    } catch (error) {
      const pluginError = this.createError(pluginId, error);
      entry.error = pluginError;
      this.emitEvent('plugin:error', pluginId, pluginError);
      throw error;
    }
  }

  /**
   * 플러그인 활성화
   */
  async enable(pluginId: string): Promise<void> {
    const entry = this.getEntry(pluginId);

    if (entry.state === 'enabled') {
      return;
    }

    if (entry.state !== 'loaded' && entry.state !== 'disabled') {
      throw new Error(`Plugin '${pluginId}' must be loaded before enabling`);
    }

    this.setState(pluginId, 'enabling');

    try {
      if (entry.plugin.onEnable && entry.context) {
        await entry.plugin.onEnable(entry.context);
      }

      entry.enabledAt = Date.now();
      entry.config.enabled = true;
      this.setState(pluginId, 'enabled');
      this.emitEvent('plugin:enabled', pluginId);

      pluginLogger.info(`[PluginManager] Enabled plugin: ${pluginId}`);
    } catch (error) {
      const pluginError = this.createError(pluginId, error);
      entry.error = pluginError;
      this.setState(pluginId, 'error');
      this.emitEvent('plugin:error', pluginId, pluginError);
      throw error;
    }
  }

  /**
   * 플러그인 비활성화
   */
  async disable(pluginId: string): Promise<void> {
    const entry = this.getEntry(pluginId);

    if (entry.state !== 'enabled') {
      return;
    }

    this.setState(pluginId, 'disabling');

    try {
      if (entry.plugin.onDisable && entry.context) {
        await entry.plugin.onDisable(entry.context);
      }

      entry.enabledAt = undefined;
      entry.config.enabled = false;
      this.setState(pluginId, 'disabled');
      this.emitEvent('plugin:disabled', pluginId);

      pluginLogger.info(`[PluginManager] Disabled plugin: ${pluginId}`);
    } catch (error) {
      const pluginError = this.createError(pluginId, error);
      entry.error = pluginError;
      this.emitEvent('plugin:error', pluginId, pluginError);
      throw error;
    }
  }

  /**
   * 플러그인 재시작
   */
  async restart(pluginId: string): Promise<void> {
    await this.disable(pluginId);
    await this.enable(pluginId);
  }

  // --------------------------------------------------------------------------
  // Plugin Queries
  // --------------------------------------------------------------------------

  /**
   * 등록된 모든 플러그인 조회
   */
  getAll(): PluginRegistryEntry[] {
    return Array.from(this.registry.values());
  }

  /**
   * 활성화된 플러그인만 조회
   */
  getEnabled(): PluginRegistryEntry[] {
    return this.getAll().filter((e) => e.state === 'enabled');
  }

  /**
   * 특정 플러그인 조회
   */
  get(pluginId: string): PluginRegistryEntry | undefined {
    return this.registry.get(pluginId);
  }

  /**
   * 플러그인 API 조회
   */
  getAPI<T extends PluginAPI>(pluginId: string): T | undefined {
    return this.pluginAPIs.get(pluginId) as T | undefined;
  }

  /**
   * 카테고리별 플러그인 조회
   */
  getByCategory(category: string): PluginRegistryEntry[] {
    return this.getAll().filter((e) => e.plugin.metadata.category === category);
  }

  // --------------------------------------------------------------------------
  // Configuration
  // --------------------------------------------------------------------------

  /**
   * 플러그인 설정 업데이트
   */
  updateConfig(pluginId: string, updates: Partial<PluginConfig['settings']>): void {
    const entry = this.getEntry(pluginId);
    entry.config.settings = { ...entry.config.settings, ...updates };
    this.emitEvent('plugin:config-changed', pluginId, updates);
  }

  /**
   * 플러그인 설정 조회
   */
  getConfig(pluginId: string): PluginConfig {
    return this.getEntry(pluginId).config;
  }

  // --------------------------------------------------------------------------
  // Event System
  // --------------------------------------------------------------------------

  /**
   * 이벤트 구독
   */
  on(event: PluginEventType | '*', handler: (event: PluginEvent) => void): () => void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(handler);

    return () => {
      this.eventListeners.get(event)?.delete(handler);
    };
  }

  private emitEvent(type: PluginEventType, pluginId: string, data?: unknown): void {
    const event: PluginEvent = {
      type,
      pluginId,
      timestamp: Date.now(),
      data,
    };

    // Emit to specific listeners
    this.eventListeners.get(type)?.forEach((handler) => {
      try {
        handler(event);
      } catch (error) {
        pluginLogger.error(`[PluginManager] Event handler error:`, error);
      }
    });

    // Emit to wildcard listeners
    this.eventListeners.get('*')?.forEach((handler) => {
      try {
        handler(event);
      } catch (error) {
        pluginLogger.error(`[PluginManager] Event handler error:`, error);
      }
    });
  }

  // --------------------------------------------------------------------------
  // Hook Execution
  // --------------------------------------------------------------------------

  /**
   * 모든 활성 플러그인의 훅 실행
   */
  async executeHook<K extends keyof NonNullable<NCOPlugin['hooks']>>(
    hookName: K,
    ...args: Parameters<NonNullable<NonNullable<NCOPlugin['hooks']>[K]>>
  ): Promise<ReturnType<NonNullable<NonNullable<NCOPlugin['hooks']>[K]>>> {
    let result = args[0] as ReturnType<NonNullable<NonNullable<NCOPlugin['hooks']>[K]>>;

    for (const entry of this.getEnabled()) {
      const hook = entry.plugin.hooks?.[hookName];
      if (hook) {
        try {
          // @ts-expect-error - Dynamic hook execution
          result = await hook(...args);
        } catch (error) {
          pluginLogger.error(
            `[PluginManager] Hook '${hookName}' error in plugin '${entry.plugin.metadata.id}':`,
            error
          );
        }
      }
    }

    return result;
  }

  // --------------------------------------------------------------------------
  // Private Helpers
  // --------------------------------------------------------------------------

  private getEntry(pluginId: string): PluginRegistryEntry {
    const entry = this.registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin '${pluginId}' is not registered`);
    }
    return entry;
  }

  private setState(pluginId: string, state: PluginState): void {
    const entry = this.getEntry(pluginId);
    const oldState = entry.state;
    entry.state = state;

    if (entry.plugin.hooks?.onStateChange) {
      entry.plugin.hooks.onStateChange(oldState, state);
    }
  }

  private async checkDependencies(pluginId: string): Promise<void> {
    const entry = this.getEntry(pluginId);
    const deps = entry.plugin.metadata.dependencies || [];

    for (const depId of deps) {
      const depEntry = this.registry.get(depId);
      if (!depEntry) {
        throw new Error(`Plugin '${pluginId}' requires '${depId}' which is not registered`);
      }
      if (depEntry.state !== 'enabled') {
        throw new Error(`Plugin '${pluginId}' requires '${depId}' to be enabled`);
      }
    }

    // Check conflicts
    const conflicts = entry.plugin.metadata.conflicts || [];
    for (const conflictId of conflicts) {
      const conflictEntry = this.registry.get(conflictId);
      if (conflictEntry?.state === 'enabled') {
        throw new Error(`Plugin '${pluginId}' conflicts with enabled plugin '${conflictId}'`);
      }
    }
  }

  private createContext(pluginId: string): PluginContext {
    const entry = this.getEntry(pluginId);

    return {
      pluginId,
      config: entry.config,
      logger: this.createLogger(pluginId),
      events: this.createEventBus(pluginId),
      storage: this.createStorage(pluginId),
      getPluginAPI: <T extends PluginAPI>(id: string) => this.getAPI<T>(id),
      services: this.createServices(),
    };
  }

  private createLogger(pluginId: string): PluginLogger {
    const prefix = `[Plugin:${pluginId}]`;
    return {
      debug: (msg, ...args) => pluginLogger.debug(prefix, msg, ...args),
      info: (msg, ...args) => pluginLogger.info(prefix, msg, ...args),
      warn: (msg, ...args) => pluginLogger.warn(prefix, msg, ...args),
      error: (msg, ...args) => pluginLogger.error(prefix, msg, ...args),
    };
  }

  private createEventBus(pluginId: string): PluginEventBus {
    const listeners = new Map<string, Set<(data: unknown) => void>>();

    return {
      emit: (event, data) => {
        listeners.get(event)?.forEach((handler) => {
          try {
            handler(data);
          } catch (error) {
            pluginLogger.error(`[Plugin:${pluginId}] Event handler error:`, error);
          }
        });
      },
      on: (event, handler) => {
        if (!listeners.has(event)) {
          listeners.set(event, new Set());
        }
        listeners.get(event)!.add(handler);
        return () => {
          listeners.get(event)?.delete(handler);
        };
      },
      once: (event, handler) => {
        const wrappedHandler = (data: unknown) => {
          handler(data);
          listeners.get(event)?.delete(wrappedHandler);
        };
        if (!listeners.has(event)) {
          listeners.set(event, new Set());
        }
        listeners.get(event)!.add(wrappedHandler);
        return () => {
          listeners.get(event)?.delete(wrappedHandler);
        };
      },
    };
  }

  private createStorage(pluginId: string): PluginStorage {
    const storageKey = `nco-plugin-${pluginId}`;

    return {
      get: async <T>(key: string) => {
        try {
          const data = localStorage.getItem(`${storageKey}:${key}`);
          return data ? (JSON.parse(data) as T) : undefined;
        } catch {
          return undefined;
        }
      },
      set: async <T>(key: string, value: T) => {
        localStorage.setItem(`${storageKey}:${key}`, JSON.stringify(value));
      },
      delete: async (key: string) => {
        localStorage.removeItem(`${storageKey}:${key}`);
      },
      keys: async () => {
        const keys: string[] = [];
        const prefix = `${storageKey}:`;
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith(prefix)) {
            keys.push(key.slice(prefix.length));
          }
        }
        return keys;
      },
      clear: async () => {
        const prefix = `${storageKey}:`;
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith(prefix)) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((key) => localStorage.removeItem(key));
      },
    };
  }

  private createServices(): NCOServices {
    // TODO: Inject actual services
    return {
      api: {
        fetch: async (endpoint, options) => fetch(`/api${endpoint}`, options),
        get: async <T>(endpoint: string) => {
          const res = await fetch(`/api${endpoint}`);
          return res.json() as T;
        },
        post: async <T>(endpoint: string, data: unknown) => {
          const res = await fetch(`/api${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          });
          return res.json() as T;
        },
      },
      orchestrator: {
        executeTask: async () => ({ success: false, error: 'Not implemented', executionTime: 0 }),
        getAvailableProviders: () => [],
      },
      tasks: {
        create: async () => ({ id: '', title: '', status: 'pending', workspace: '', createdAt: '', updatedAt: '' }),
        update: async () => ({ id: '', title: '', status: 'pending', workspace: '', createdAt: '', updatedAt: '' }),
        get: async () => undefined,
        list: async () => [],
      },
      discussions: {
        create: async () => ({ id: '', topic: '', participants: [], status: 'active', createdAt: '' }),
        addMessage: async () => {},
        getMessages: async () => [],
      },
      learning: {
        recordTask: async () => {},
        recordError: async () => {},
        getPatterns: async () => [],
      },
    };
  }

  private createError(pluginId: string, error: unknown): PluginError {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;

    return {
      code: 'PLUGIN_ERROR',
      message,
      pluginId,
      stack,
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const pluginManager = new PluginManager();

// ============================================================================
// Convenience Functions
// ============================================================================

export function registerPlugin(plugin: NCOPlugin, config?: Partial<PluginConfig>): void {
  pluginManager.register(plugin, config);
}

export function getPluginAPI<T extends PluginAPI>(pluginId: string): T | undefined {
  return pluginManager.getAPI<T>(pluginId);
}

export function getEnabledPlugins(): PluginRegistryEntry[] {
  return pluginManager.getEnabled();
}

export default pluginManager;
