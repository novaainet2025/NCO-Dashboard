/**
import { Store } from 'lucide-react';

 * Plugin Loader System
 *
 * IMMUTABLE CORE FILE - DO NOT MODIFY
 *
 * This file automatically loads plugins from .nco-workspace/plugins/
 * based on registry.json configuration.
 *
 * @module core/fixed/plugin-loader
 * @version 1.0.0
 */

export interface Plugin {
  name: string;
  version: string;
  description: string;
  author: string;
  entry: string;
  dependencies?: string[];
  tags?: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PluginRegistry {
  version: string;
  lastUpdated: string;
  plugins: Array<{
    name: string;
    path: string;
    version: string;
    enabled: boolean;
    loadedAt?: string;
    author: string;
  }>;
}

export interface LoadedPlugin {
  name: string;
  init?: () => void | Promise<void>;
  components?: Record<string, React.ComponentType<any>>;
  hooks?: Record<string, (...args: any[]) => any>;
  utils?: Record<string, (...args: any[]) => any>;
}

class PluginLoader {
  private plugins: Map<string, LoadedPlugin> = new Map();
  private registry: PluginRegistry | null = null;

  /**
   * Load plugin registry from .nco-workspace/plugins/registry.json
   */
  async loadRegistry(): Promise<PluginRegistry> {
    try {
      const response = await fetch('/.nco-workspace/plugins/registry.json');
      if (!response.ok) {
        // [REMOVED] console.warn('[PluginLoader] No plugin registry found, initializing empty');
        return {
          version: '1.0.0',
          lastUpdated: new Date().toISOString(),
          plugins: [],
        };
      }
      this.registry = await response.json();
      return this.registry!;
    } catch (error) {
      // [REMOVED] console.error('[PluginLoader] Failed to load registry:', error);
      return {
        version: '1.0.0',
        lastUpdated: new Date().toISOString(),
        plugins: [],
      };
    }
  }

  /**
   * Load a single plugin by name
   */
  async loadPlugin(pluginName: string, pluginPath: string): Promise<void> {
    try {
      // [REMOVED] console.log(`[PluginLoader] Loading plugin: ${pluginName}`);

      // In production, we would dynamically import the plugin
      // For now, we'll use a placeholder system

      // Example: const module = await import(`${pluginPath}/index.ts`);

      // [REMOVED] console.log(`[PluginLoader] Plugin loaded: ${pluginName}`);

      // Store loaded plugin
      this.plugins.set(pluginName, {
        name: pluginName,
        init: () => { /* plugin initialized */ },
        components: {},
        hooks: {},
      });
    } catch (error) {
      // [REMOVED] console.error(`[PluginLoader] Failed to load plugin ${pluginName}:`, error);
    }
  }

  /**
   * Load all enabled plugins from registry
   */
  async loadAll(): Promise<void> {
    const registry = await this.loadRegistry();

    // [REMOVED] console.log(`[PluginLoader] Loading ${registry.plugins.length} plugins`);

    for (const plugin of registry.plugins) {
      if (plugin.enabled) {
        await this.loadPlugin(plugin.name, plugin.path);
      } else {
        // [REMOVED] console.log(`[PluginLoader] Skipping disabled plugin: ${plugin.name}`);
      }
    }

    // Initialize all loaded plugins
    for (const [name, plugin] of this.plugins.entries()) {
      if (plugin.init) {
        try {
          await plugin.init();
        } catch (error) {
          // [REMOVED] console.error(`[PluginLoader] Plugin ${name} initialization failed:`, error);
        }
      }
    }

    // [REMOVED] console.log(`[PluginLoader] All plugins loaded successfully`);
  }

  /**
   * Get a loaded plugin by name
   */
  getPlugin(name: string): LoadedPlugin | undefined {
    return this.plugins.get(name);
  }

  /**
   * Get all loaded plugins
   */
  getAllPlugins(): Map<string, LoadedPlugin> {
    return this.plugins;
  }

  /**
   * Reload a specific plugin
   */
  async reloadPlugin(pluginName: string): Promise<void> {
    if (!this.registry) {
      await this.loadRegistry();
    }

    const pluginInfo = this.registry?.plugins.find(p => p.name === pluginName);
    if (!pluginInfo) {
      throw new Error(`Plugin ${pluginName} not found in registry`);
    }

    // Remove old plugin
    this.plugins.delete(pluginName);

    // Load new version
    await this.loadPlugin(pluginInfo.name, pluginInfo.path);

    // Initialize
    const plugin = this.plugins.get(pluginName);
    if (plugin?.init) {
      await plugin.init();
    }

    // [REMOVED] console.log(`[PluginLoader] Plugin ${pluginName} reloaded successfully`);
  }
}

// Singleton instance
export const pluginLoader = new PluginLoader();

// Auto-load plugins on module import
if (typeof window !== 'undefined') {
  // Only run in browser environment
  pluginLoader.loadAll().catch(() => { /* load error ignored */ });
}
