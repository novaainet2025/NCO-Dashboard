/**
import { Check, Server } from 'lucide-react';

 * NCO Plugin Broker - Central Plugin Management for All AI Providers
 *
 * Provides a unified broker/proxy layer for all AI providers to access installed plugins.
 * This ensures plugins are available to every AI (claude-code, gemini, codex, ollama, etc.)
 *
 * @module nco-plugin-broker
 * @version 1.0.0
 */

import type { AIProvider } from '../types/app';

import { systemLogger } from './logger';
// Plugin capability types
export interface PluginCapability {
  id: string;
  name: string;
  type: 'skill' | 'command' | 'agent' | 'hook' | 'mcp-server';
  description: string;
  path: string;
  enabled: boolean;
}

// Plugin metadata
export interface BrokerPlugin {
  id: string;
  name: string;
  version: string;
  package: string;
  description: string;
  author: string;
  enabled: boolean;
  installedAt: number;
  path: string;
  capabilities: PluginCapability[];
  supportedProviders: AIProvider[];  // Which AI providers can use this plugin
  components: {
    skills: number;
    commands: number;
    agents: number;
    hooks: number;
    mcpServers: number;
  };
}

// Provider plugin access record
export interface ProviderPluginAccess {
  providerId: AIProvider;
  pluginId: string;
  accessCount: number;
  lastAccess: number;
  enabled: boolean;
}

// Plugin execution request
export interface PluginExecutionRequest {
  pluginId: string;
  capabilityId: string;
  providerId: AIProvider;
  action: string;
  params: Record<string, unknown>;
  context?: Record<string, unknown>;
}

// Plugin execution result
export interface PluginExecutionResult {
  success: boolean;
  pluginId: string;
  capabilityId: string;
  providerId: AIProvider;
  data?: unknown;
  error?: string;
  executionTime: number;
  timestamp: number;
}

// All supported AI providers
const ALL_AI_PROVIDERS: AIProvider[] = [
  'claude-code',
  'gemini',
  'gemini-api',
  'codex',
  'ollama',
  'copilot',
  'cursor-agent',
  'aider'
];

/**
 * NCO Plugin Broker - Singleton
 */
class NCOPluginBroker {
  private plugins: Map<string, BrokerPlugin> = new Map();
  private providerAccess: Map<string, ProviderPluginAccess> = new Map();
  private initialized: boolean = false;
  private listeners: Map<string, Set<(event: any) => void>> = new Map();

  constructor() {
    // Initialize on first use
    this.init();
  }

  /**
   * Initialize the broker
   */
  async init(): Promise<void> {
    if (this.initialized) return;

    systemLogger.info('[NCOPluginBroker] Initializing...');

    // Load plugins from API
    await this.refreshPlugins();

    this.initialized = true;
    systemLogger.info(`[NCOPluginBroker] Initialized with ${this.plugins.size} plugins`);

    this.emit('initialized', { pluginCount: this.plugins.size });
  }

  /**
   * Refresh plugins from the API
   */
  async refreshPlugins(): Promise<void> {
    try {
      const response = await fetch('/api/plugins/installed');
      if (!response.ok) {
        throw new Error(`Failed to fetch plugins: ${response.status}`);
      }

      const data = await response.json();
      const installedPlugins = data.plugins || [];

      this.plugins.clear();

      for (const plugin of installedPlugins) {
        const brokerPlugin = this.convertTobrokerPlugin(plugin);
        this.plugins.set(brokerPlugin.id, brokerPlugin);

        // Initialize provider access for all providers
        for (const provider of ALL_AI_PROVIDERS) {
          const accessKey = `${provider}:${brokerPlugin.id}`;
          if (!this.providerAccess.has(accessKey)) {
            this.providerAccess.set(accessKey, {
              providerId: provider,
              pluginId: brokerPlugin.id,
              accessCount: 0,
              lastAccess: 0,
              enabled: brokerPlugin.enabled
            });
          }
        }
      }

      systemLogger.info(`[NCOPluginBroker] Loaded ${this.plugins.size} plugins`);
      this.emit('plugins-refreshed', { count: this.plugins.size });
    } catch (error) {
      systemLogger.error('[NCOPluginBroker] Failed to refresh plugins:', error);
    }
  }

  /**
   * Convert API plugin to BrokerPlugin
   */
  private convertTobrokerPlugin(plugin: any): BrokerPlugin {
    const capabilities: PluginCapability[] = [];

    // Extract skills
    const skills = Array.isArray(plugin.components?.skills)
      ? plugin.components.skills
      : [];
    skills.forEach((skill: string, idx: number) => {
      capabilities.push({
        id: `${plugin.id}-skill-${idx}`,
        name: skill,
        type: 'skill',
        description: `Skill from ${plugin.name}`,
        path: `${plugin.path}/skills/${skill}`,
        enabled: true
      });
    });

    // Extract commands
    const commands = Array.isArray(plugin.components?.commands)
      ? plugin.components.commands
      : [];
    commands.forEach((cmd: string, idx: number) => {
      capabilities.push({
        id: `${plugin.id}-command-${idx}`,
        name: cmd,
        type: 'command',
        description: `Command from ${plugin.name}`,
        path: `${plugin.path}/commands/${cmd}`,
        enabled: true
      });
    });

    // Extract MCP servers
    const mcpServers = Array.isArray(plugin.components?.mcpServers)
      ? plugin.components.mcpServers
      : [];
    mcpServers.forEach((mcp: string, idx: number) => {
      capabilities.push({
        id: `${plugin.id}-mcp-${idx}`,
        name: mcp,
        type: 'mcp-server',
        description: `MCP Server from ${plugin.name}`,
        path: `${plugin.path}/mcp/${mcp}`,
        enabled: true
      });
    });

    return {
      id: plugin.id,
      name: plugin.name,
      version: plugin.version || '1.0.0',
      package: plugin.package,
      description: plugin.description || '',
      author: plugin.author || 'Unknown',
      enabled: plugin.enabled ?? true,
      installedAt: plugin.installedAt || Date.now(),
      path: plugin.path || '',
      capabilities,
      supportedProviders: ALL_AI_PROVIDERS, // All providers can use all plugins
      components: {
        skills: skills.length || plugin.components?.skills || 0,
        commands: commands.length || plugin.components?.commands || 0,
        agents: plugin.components?.agents || 0,
        hooks: plugin.components?.hooks || 0,
        mcpServers: mcpServers.length || plugin.components?.mcpServers || 0
      }
    };
  }

  /**
   * Get all plugins
   */
  getAllPlugins(): BrokerPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Get plugins available for a specific provider
   */
  getPluginsForProvider(providerId: AIProvider): BrokerPlugin[] {
    return this.getAllPlugins().filter(plugin => {
      // Check if enabled and supports this provider
      if (!plugin.enabled) return false;
      if (!plugin.supportedProviders.includes(providerId)) return false;

      // Check provider-specific access
      const accessKey = `${providerId}:${plugin.id}`;
      const access = this.providerAccess.get(accessKey);
      return access?.enabled ?? true;
    });
  }

  /**
   * Get a specific plugin
   */
  getPlugin(pluginId: string): BrokerPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * Check if a provider can access a plugin
   */
  canProviderAccessPlugin(providerId: AIProvider, pluginId: string): boolean {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || !plugin.enabled) return false;
    if (!plugin.supportedProviders.includes(providerId)) return false;

    const accessKey = `${providerId}:${pluginId}`;
    const access = this.providerAccess.get(accessKey);
    return access?.enabled ?? true;
  }

  /**
   * Enable/disable plugin access for a provider
   */
  setProviderPluginAccess(
    providerId: AIProvider,
    pluginId: string,
    enabled: boolean
  ): void {
    const accessKey = `${providerId}:${pluginId}`;
    const access = this.providerAccess.get(accessKey);

    if (access) {
      access.enabled = enabled;
    } else {
      this.providerAccess.set(accessKey, {
        providerId,
        pluginId,
        accessCount: 0,
        lastAccess: 0,
        enabled
      });
    }

    this.emit('provider-access-changed', { providerId, pluginId, enabled });
  }

  /**
   * Get plugin capabilities for a provider
   */
  getCapabilitiesForProvider(
    providerId: AIProvider,
    type?: PluginCapability['type']
  ): PluginCapability[] {
    const plugins = this.getPluginsForProvider(providerId);
    const capabilities: PluginCapability[] = [];

    for (const plugin of plugins) {
      for (const capability of plugin.capabilities) {
        if (!type || capability.type === type) {
          if (capability.enabled) {
            capabilities.push(capability);
          }
        }
      }
    }

    return capabilities;
  }

  /**
   * Execute a plugin capability
   */
  async executeCapability(request: PluginExecutionRequest): Promise<PluginExecutionResult> {
    const startTime = Date.now();
    const { pluginId, capabilityId, providerId, action, params, context } = request;

    // Validate access
    if (!this.canProviderAccessPlugin(providerId, pluginId)) {
      return {
        success: false,
        pluginId,
        capabilityId,
        providerId,
        error: `Provider ${providerId} does not have access to plugin ${pluginId}`,
        executionTime: Date.now() - startTime,
        timestamp: Date.now()
      };
    }

    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      return {
        success: false,
        pluginId,
        capabilityId,
        providerId,
        error: `Plugin ${pluginId} not found`,
        executionTime: Date.now() - startTime,
        timestamp: Date.now()
      };
    }

    const capability = plugin.capabilities.find(c => c.id === capabilityId);
    if (!capability) {
      return {
        success: false,
        pluginId,
        capabilityId,
        providerId,
        error: `Capability ${capabilityId} not found in plugin ${pluginId}`,
        executionTime: Date.now() - startTime,
        timestamp: Date.now()
      };
    }

    try {
      // Record access
      const accessKey = `${providerId}:${pluginId}`;
      const access = this.providerAccess.get(accessKey);
      if (access) {
        access.accessCount++;
        access.lastAccess = Date.now();
      }

      // Execute via API proxy
      const response = await fetch('/api/plugins/broker/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pluginId,
          capabilityId,
          capabilityType: capability.type,
          capabilityPath: capability.path,
          providerId,
          action,
          params,
          context
        })
      });

      const result = await response.json();

      this.emit('capability-executed', {
        pluginId,
        capabilityId,
        providerId,
        success: result.success,
        executionTime: Date.now() - startTime
      });

      return {
        success: result.success ?? true,
        pluginId,
        capabilityId,
        providerId,
        data: result.data,
        error: result.error,
        executionTime: Date.now() - startTime,
        timestamp: Date.now()
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      return {
        success: false,
        pluginId,
        capabilityId,
        providerId,
        error: errorMessage,
        executionTime: Date.now() - startTime,
        timestamp: Date.now()
      };
    }
  }

  /**
   * Get provider access statistics
   */
  getProviderAccessStats(providerId: AIProvider): {
    totalAccess: number;
    pluginAccess: Record<string, { count: number; lastAccess: number }>;
  } {
    let totalAccess = 0;
    const pluginAccess: Record<string, { count: number; lastAccess: number }> = {};

    for (const [key, access] of this.providerAccess) {
      if (access.providerId === providerId) {
        totalAccess += access.accessCount;
        pluginAccess[access.pluginId] = {
          count: access.accessCount,
          lastAccess: access.lastAccess
        };
      }
    }

    return { totalAccess, pluginAccess };
  }

  /**
   * Get broker status
   */
  getStatus(): {
    initialized: boolean;
    pluginCount: number;
    enabledPluginCount: number;
    providerAccessCount: number;
    providers: AIProvider[];
    pluginsByProvider: Record<AIProvider, number>;
  } {
    const enabledPlugins = this.getAllPlugins().filter(p => p.enabled);
    const pluginsByProvider: Record<string, number> = {};

    for (const provider of ALL_AI_PROVIDERS) {
      pluginsByProvider[provider] = this.getPluginsForProvider(provider).length;
    }

    return {
      initialized: this.initialized,
      pluginCount: this.plugins.size,
      enabledPluginCount: enabledPlugins.length,
      providerAccessCount: this.providerAccess.size,
      providers: ALL_AI_PROVIDERS,
      pluginsByProvider: pluginsByProvider as Record<AIProvider, number>
    };
  }

  /**
   * Subscribe to events
   */
  on(event: string, callback: (data: any) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  /**
   * Emit event
   */
  private emit(event: string, data: any): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          systemLogger.error(`[NCOPluginBroker] Event handler error for ${event}:`, error);
        }
      });
    }
  }
}

// Singleton instance
export const ncoPluginBroker = new NCOPluginBroker();

// React hook for plugin broker
export function usePluginBroker() {
  return ncoPluginBroker;
}

// Utility: Get all skills for a provider
export function getProviderSkills(providerId: AIProvider): PluginCapability[] {
  return ncoPluginBroker.getCapabilitiesForProvider(providerId, 'skill');
}

// Utility: Get all commands for a provider
export function getProviderCommands(providerId: AIProvider): PluginCapability[] {
  return ncoPluginBroker.getCapabilitiesForProvider(providerId, 'command');
}

// Utility: Get all MCP servers for a provider
export function getProviderMCPServers(providerId: AIProvider): PluginCapability[] {
  return ncoPluginBroker.getCapabilitiesForProvider(providerId, 'mcp-server');
}

export default ncoPluginBroker;
