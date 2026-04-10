import { AlertCircle, Check, ChevronDown, ChevronRight, Expand, List, Plug, PlugZap, RefreshCw, Save, Type, Undo, X } from 'lucide-react';

/**
 * AI-MCP Mapping Settings Tab
 * AI별 MCP 서버 연결 설정
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AI_PROVIDERS, type AIProviderInfo } from '@/components/kanban/types';
import type { AIProvider } from '@/types/app';
import { cn } from '@/lib/utils';

import { componentLogger } from '@/lib/logger';
interface MCPServer {
  name: string;
  displayName: string;
  description: string;
  package: string;
  enabled?: boolean;
  installed?: boolean;
}

interface AIMCPMapping {
  providerId: AIProvider;
  enabledMCPs: string[];
  customEnv?: Record<string, string>;
}

interface AIMCPMappingsConfig {
  mappings: Record<AIProvider, AIMCPMapping>;
}

const STORAGE_KEY = '.nco-workspace/ai-mcp-mappings.json';

// Type for MCP mappings (partial since not all providers may be configured)
type MCPMappingsState = Partial<Record<AIProvider, string[]>>;

export function AIMCPMappingTab() {
  const [mcps, setMcps] = useState<MCPServer[]>([]);
  const [mappings, setMappings] = useState<MCPMappingsState>({});
  const [originalMappings, setOriginalMappings] = useState<MCPMappingsState>({});
  const [expandedProvider, setExpandedProvider] = useState<AIProvider | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Load MCPs and mappings
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setError(null);

      try {
        // Load installed MCPs
        const mcpResponse = await fetch('/api/mcps');
        if (mcpResponse.ok) {
          const data = await mcpResponse.json();
          setMcps(data.mcps || []);
        }

        // Load existing mappings
        const mappingsResponse = await fetch('/api/mcp/ai-mappings');
        if (mappingsResponse.ok) {
          const data = await mappingsResponse.json();
          const loadedMappings: MCPMappingsState = {};

          // Initialize all providers with empty arrays
          AI_PROVIDERS.forEach((provider) => {
            loadedMappings[provider.id] = data.mappings?.[provider.id]?.enabledMCPs || [];
          });

          setMappings(loadedMappings);
          setOriginalMappings(JSON.parse(JSON.stringify(loadedMappings)));
        } else {
          // Initialize with default (all MCPs enabled for all providers)
          const defaultMappings: MCPMappingsState = {};
          AI_PROVIDERS.forEach((provider) => {
            defaultMappings[provider.id] = [];
          });
          setMappings(defaultMappings);
          setOriginalMappings(JSON.parse(JSON.stringify(defaultMappings)));
        }
      } catch (err) {
        componentLogger.error('Failed to load MCP mappings:', err);
        setError('Failed to load MCP configuration');
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, []);

  // Check for changes
  useEffect(() => {
    const changed = JSON.stringify(mappings) !== JSON.stringify(originalMappings);
    setHasChanges(changed);
  }, [mappings, originalMappings]);

  // Toggle MCP for a provider
  const toggleMCP = useCallback((providerId: AIProvider, mcpName: string) => {
    setMappings((prev) => {
      const current = prev[providerId] || [];
      const updated = current.includes(mcpName)
        ? current.filter((m) => m !== mcpName)
        : [...current, mcpName];

      return { ...prev, [providerId]: updated };
    });
  }, []);

  // Enable all MCPs for a provider
  const enableAllMCPs = useCallback((providerId: AIProvider) => {
    setMappings((prev) => ({
      ...prev,
      [providerId]: mcps.map((m) => m.name),
    }));
  }, [mcps]);

  // Disable all MCPs for a provider
  const disableAllMCPs = useCallback((providerId: AIProvider) => {
    setMappings((prev) => ({
      ...prev,
      [providerId]: [],
    }));
  }, []);

  // Reset changes
  const handleReset = useCallback(() => {
    setMappings(JSON.parse(JSON.stringify(originalMappings)));
  }, [originalMappings]);

  // Save mappings
  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setError(null);

    try {
      const config: AIMCPMappingsConfig = {
        mappings: {} as Record<AIProvider, AIMCPMapping>,
      };

      Object.entries(mappings).forEach(([providerId, enabledMCPs]) => {
        config.mappings[providerId as AIProvider] = {
          providerId: providerId as AIProvider,
          enabledMCPs,
        };
      });

      const response = await fetch('/api/mcp/ai-mappings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        throw new Error('Failed to save mappings');
      }

      setOriginalMappings(JSON.parse(JSON.stringify(mappings)));
      setHasChanges(false);
    } catch (err) {
      componentLogger.error('Failed to save MCP mappings:', err);
      setError('Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  }, [mappings]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">AI-MCP Connections</h2>
          <p className="text-sm text-muted-foreground">
            Configure which MCP servers each AI provider can access
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasChanges && (
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-3 py-2 text-sm border rounded-lg hover:bg-accent"
            >
              <Undo className="h-4 w-4" />
              Reset
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            className={cn(
              'flex items-center gap-2 px-4 py-2 text-sm rounded-lg transition-colors',
              hasChanges
                ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                : 'bg-muted text-muted-foreground cursor-not-allowed'
            )}
          >
            {isSaving ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Changes
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-500/10 text-red-500 rounded-lg">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* No MCPs Warning */}
      {mcps.length === 0 && (
        <div className="flex items-center gap-2 p-4 bg-yellow-500/10 text-yellow-600 rounded-lg">
          <AlertCircle className="h-5 w-5" />
          <div>
            <p className="font-medium">No MCP servers installed</p>
            <p className="text-sm opacity-80">
              Install MCP servers from the MCP Management page to configure AI connections.
            </p>
          </div>
        </div>
      )}

      {/* AI Provider List */}
      <div className="space-y-2">
        {AI_PROVIDERS.filter((p) => p.status === 'active').map((provider) => (
          <AIProviderMCPCard
            key={provider.id}
            provider={provider}
            mcps={mcps}
            enabledMCPs={mappings[provider.id] || []}
            isExpanded={expandedProvider === provider.id}
            onToggle={() =>
              setExpandedProvider(expandedProvider === provider.id ? null : provider.id)
            }
            onToggleMCP={(mcpName) => toggleMCP(provider.id, mcpName)}
            onEnableAll={() => enableAllMCPs(provider.id)}
            onDisableAll={() => disableAllMCPs(provider.id)}
          />
        ))}
      </div>

      {/* Quick Actions Legend */}
      <div className="pt-4 border-t">
        <h3 className="text-sm font-medium mb-2">Legend</h3>
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500/20 rounded flex items-center justify-center">
              <Check className="h-3 w-3 text-green-500" />
            </div>
            <span>MCP Enabled</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border rounded" />
            <span>MCP Disabled</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AIProviderMCPCard({
  provider,
  mcps,
  enabledMCPs,
  isExpanded,
  onToggle,
  onToggleMCP,
  onEnableAll,
  onDisableAll,
}: {
  provider: AIProviderInfo;
  mcps: MCPServer[];
  enabledMCPs: string[];
  isExpanded: boolean;
  onToggle: () => void;
  onToggleMCP: (mcpName: string) => void;
  onEnableAll: () => void;
  onDisableAll: () => void;
}) {
  const enabledCount = enabledMCPs.length;
  const totalCount = mcps.length;

  return (
    <div className="border rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span
            className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
            style={{ backgroundColor: `${provider.color}20` }}
          >
            {provider.icon}
          </span>
          <div className="text-left">
            <div className="font-medium">{provider.name}</div>
            <div className="text-sm text-muted-foreground">
              {enabledCount === 0
                ? 'No MCPs enabled'
                : enabledCount === totalCount
                ? 'All MCPs enabled'
                : `${enabledCount} of ${totalCount} MCPs enabled`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Progress Bar */}
          <div className="w-24 h-2 bg-accent rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: totalCount > 0 ? `${(enabledCount / totalCount) * 100}%` : '0%' }}
            />
          </div>

          {/* Connection Status */}
          <div className="flex items-center gap-1">
            {enabledCount > 0 ? (
              <PlugZap className="h-4 w-4 text-green-500" />
            ) : (
              <Plug className="h-4 w-4 text-muted-foreground" />
            )}
          </div>

          {/* Expand Icon */}
          {isExpanded ? (
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* MCP List */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 pt-0 border-t">
              {/* Quick Actions */}
              <div className="flex gap-2 mb-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEnableAll();
                  }}
                  className="px-3 py-1 text-xs bg-green-500/10 text-green-600 rounded hover:bg-green-500/20"
                >
                  Enable All
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDisableAll();
                  }}
                  className="px-3 py-1 text-xs bg-red-500/10 text-red-600 rounded hover:bg-red-500/20"
                >
                  Disable All
                </button>
              </div>

              {/* MCP Grid */}
              {mcps.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {mcps.map((mcp) => {
                    const isEnabled = enabledMCPs.includes(mcp.name);

                    return (
                      <button
                        key={mcp.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleMCP(mcp.name);
                        }}
                        className={cn(
                          'flex items-center gap-2 p-2 rounded-lg border text-left transition-colors',
                          isEnabled
                            ? 'border-green-500/50 bg-green-500/10'
                            : 'border-border hover:bg-accent'
                        )}
                      >
                        <div
                          className={cn(
                            'w-5 h-5 rounded flex items-center justify-center flex-shrink-0',
                            isEnabled
                              ? 'bg-green-500 text-white'
                              : 'border border-muted-foreground'
                          )}
                        >
                          {isEnabled && <Check className="h-3 w-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">
                            {mcp.displayName || mcp.name}
                          </div>
                          {mcp.description && (
                            <div className="text-xs text-muted-foreground truncate">
                              {mcp.description}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No MCP servers available
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default AIMCPMappingTab;
