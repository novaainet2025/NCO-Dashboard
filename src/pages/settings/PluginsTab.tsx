import { CheckCircle, ChevronDown, ChevronUp, Code, Component, Copy, Download, ExternalLink, Filter, Globe, Info, List, Loader2, Package, Pause, Play, RefreshCw, Search, Settings, Slash, Stars, Tag, Tags, Terminal, Trash2, View, XCircle, Zap } from 'lucide-react';

/**
 * NCO Plugin Marketplace
 * Browse, install, and manage NCO plugins for all AI providers.
 * Fully integrated with NCO for all AI providers.
 *
 * Real-time streaming search from:
 * - GitHub (nco-plugin repositories)
 * - NPM Registry (@nco/* packages)
 * - NCO Community Marketplace
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useToast } from '@/components/common/Toast';

import { componentLogger } from '@/lib/logger';
// Plugin type definition
interface Plugin {
  id: string;
  name: string;
  package: string;
  version: string;
  description: string;
  author: string;
  authorEmail?: string;
  repository?: string;
  homepage?: string;
  license?: string;
  category?: string;
  keywords?: string[];
  enabled: boolean;
  installed: boolean;
  installedAt?: number;
  components: {
    skills: number;
    commands: number;
    agents: number;
    hooks: number;
    mcpServers: number;
  };
  skillsList?: string[];
  tags: string[];
  downloads?: number;
  rating?: number;
  // Streaming search fields
  source?: string;
  componentCount?: number;
  displayName?: string;
  displayStats?: string;
  displayMeta?: string;
  displayTags?: string;
  skillsPreview?: string;
  displaySource?: string;
  installCommand?: string;
  stars?: number;
}

// Streaming search state
interface StreamingState {
  isStreaming: boolean;
  sources: { name: string; count: number }[];
  total: number;
  error?: string;
}

// Marketplace source definition
interface MarketplaceSource {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
}

const DEFAULT_MARKETPLACES: MarketplaceSource[] = [
  { id: 'nco-official', name: 'NCO Official', url: 'https://nco-plugins.com', enabled: true },
  { id: 'community', name: 'Community Marketplace', url: 'https://community-plugins.com', enabled: true },
  { id: 'nco-local', name: 'NCO Local', url: '/api/plugins/local', enabled: true },
];

type TabType = 'browse' | 'installed' | 'sources';
type SortType = 'popular' | 'stars' | 'downloads' | 'trending' | 'name';

const SORT_OPTIONS: { value: SortType; label: string; icon: string }[] = [
  { value: 'popular', label: 'Most Popular', icon: '🔥' },
  { value: 'stars', label: 'Most Stars', icon: '⭐' },
  { value: 'downloads', label: 'Most Downloads', icon: '📥' },
  { value: 'trending', label: 'Trending', icon: '📈' },
  { value: 'name', label: 'Name A-Z', icon: '🔤' },
];

export default function PluginsTab() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabType>('browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true); // Start as true
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [installedPlugins, setInstalledPlugins] = useState<Plugin[]>([]);
  const [marketplaces, setMarketplaces] = useState<MarketplaceSource[]>(DEFAULT_MARKETPLACES);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [installProgress, setInstallProgress] = useState<Record<string, number>>({});
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [sortBy, setSortBy] = useState<SortType>('popular'); // Default: most popular
  const [hideInstalled, setHideInstalled] = useState(true); // Default: hide installed plugins

  // Streaming search state
  const [streamingState, setStreamingState] = useState<StreamingState>({
    isStreaming: false,
    sources: [],
    total: 0
  });
  const eventSourceRef = useRef<EventSource | null>(null);

  // Real-time streaming search from GitHub, NPM, marketplaces
  const startStreamingSearch = useCallback((query: string) => {
    componentLogger.info('[PluginsTab] Starting streaming search for:', query);

    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    setPlugins([]);
    setStreamingState({
      isStreaming: true,
      sources: [],
      total: 0
    });

    const url = `/api/plugins/marketplace/stream?q=${encodeURIComponent(query)}&sources=github,npm,marketplace`;
    componentLogger.info('[PluginsTab] SSE URL:', url);

    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.addEventListener('start', (e: MessageEvent) => {
      componentLogger.info('[PluginsTab] Streaming search started:', JSON.parse(e.data));
    });

    eventSource.addEventListener('source', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      componentLogger.info('[PluginsTab] Source received:', data);
      setStreamingState(prev => ({
        ...prev,
        sources: [...prev.sources, data]
      }));
    });

    eventSource.addEventListener('plugin', (e: MessageEvent) => {
      const pluginData = JSON.parse(e.data);
      setPlugins(prev => {
        // Avoid duplicates
        if (prev.some(p => p.id === pluginData.id)) return prev;
        return [...prev, {
          ...pluginData,
          installed: false,
          enabled: false
        }];
      });
    });

    eventSource.addEventListener('error', (e: MessageEvent) => {
      if (e.data) {
        const data = JSON.parse(e.data);
        componentLogger.error('[PluginsTab] Stream error:', data);
      }
    });

    eventSource.addEventListener('complete', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      componentLogger.info('[PluginsTab] Streaming complete:', data);
      setStreamingState(prev => ({
        ...prev,
        isStreaming: false,
        total: data.total
      }));
      eventSource.close();
      eventSourceRef.current = null;
    });

    eventSource.onerror = (err) => {
      componentLogger.error('[PluginsTab] EventSource error:', err);
      setStreamingState(prev => ({
        ...prev,
        isStreaming: false,
        error: 'Connection error'
      }));
      eventSource.close();
      eventSourceRef.current = null;
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  // Initial load: fetch installed plugins then start streaming search
  useEffect(() => {
    const init = async () => {
      componentLogger.info('[PluginsTab] Initializing...');

      // Load installed plugins
      try {
        const installedRes = await fetch('/api/plugins/installed');
        if (installedRes.ok) {
          const data = await installedRes.json();
          setInstalledPlugins(data.plugins || []);
        }
      } catch (error) {
        componentLogger.error('Failed to load installed plugins:', error);
      }

      setIsLoading(false);

      // Start streaming search
      if (activeTab === 'browse') {
        componentLogger.info('[PluginsTab] Starting initial streaming search');
        startStreamingSearch('');
      }
    };

    init();
  }, []); // Only on mount

  // Trigger streaming search when query changes (debounced)
  useEffect(() => {
    if (!isLoading && activeTab === 'browse') {
      const timer = setTimeout(() => {
        componentLogger.info('[PluginsTab] Debounced search for:', searchQuery);
        startStreamingSearch(searchQuery);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [searchQuery, activeTab, isLoading, startStreamingSearch]);

  // Reload installed plugins (used after install/uninstall/toggle)
  const loadInstalledPlugins = async () => {
    try {
      const installedRes = await fetch('/api/plugins/installed');
      if (installedRes.ok) {
        const data = await installedRes.json();
        setInstalledPlugins(data.plugins || []);
      }
    } catch (error) {
      componentLogger.error('Failed to load installed plugins:', error);
    }
  };

  // Install plugin
  const installPlugin = async (plugin: Plugin) => {
    try {
      setInstallProgress(prev => ({ ...prev, [plugin.id]: 0 }));
      toast.info(`Installing ${plugin.name}...`);

      const response = await fetch('/api/plugins/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          package: plugin.package,
          name: plugin.name,
          source: 'marketplace'
        })
      });

      const result = await response.json();

      if (result.success) {
        setInstallProgress(prev => ({ ...prev, [plugin.id]: 100 }));
        toast.success(`${plugin.name} installed and available to all providers.`);
        loadInstalledPlugins();
      } else {
        throw new Error(result.error || 'Installation failed');
      }
    } catch (error: any) {
      toast.error(`Failed to install: ${error.message}`);
    } finally {
      setTimeout(() => {
        setInstallProgress(prev => {
          const newProgress = { ...prev };
          delete newProgress[plugin.id];
          return newProgress;
        });
      }, 1000);
    }
  };

  // Uninstall plugin
  const uninstallPlugin = async (plugin: Plugin) => {
    if (!confirm(`Uninstall ${plugin.name}? This will remove all its components.`)) {
      return;
    }

    try {
      toast.info(`Uninstalling ${plugin.name}...`);

      const response = await fetch(`/api/plugins/${plugin.id}`, {
        method: 'DELETE'
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`${plugin.name} uninstalled`);
        loadInstalledPlugins();
      } else {
        throw new Error(result.error || 'Uninstall failed');
      }
    } catch (error: any) {
      toast.error(`Failed to uninstall: ${error.message}`);
    }
  };

  // Toggle plugin enabled/disabled
  const togglePlugin = async (plugin: Plugin) => {
    try {
      const response = await fetch(`/api/plugins/${plugin.id}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !plugin.enabled })
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`${plugin.name} ${plugin.enabled ? 'disabled' : 'enabled'}`);
        loadInstalledPlugins();
      } else {
        throw new Error(result.error || 'Toggle failed');
      }
    } catch (error: any) {
      toast.error(`Failed to toggle: ${error.message}`);
    }
  };

  // Get all unique tags
  const allTags = [...new Set([
    ...plugins.flatMap(p => p.tags),
    ...installedPlugins.flatMap(p => p.tags)
  ])].sort();

  // Check if plugin is installed
  const isPluginInstalled = (plugin: Plugin) => {
    return installedPlugins.some(p =>
      p.package === plugin.package ||
      p.name === plugin.name ||
      p.id === plugin.id
    );
  };

  // Filter and sort plugins (including duplicate prevention)
  const filteredPlugins = plugins
    .filter(p => {
      // Hide installed plugins if filter is enabled (default: true)
      if (hideInstalled && isPluginInstalled(p)) return false;

      const q = searchQuery.toLowerCase().replace(/-/g, ' '); // Normalize hyphens
      const searchText = [
        p.name,
        p.description,
        p.package,
        p.author,
        ...(p.tags || []),
        ...(p.keywords || [])
      ].filter(Boolean).join(' ').toLowerCase().replace(/-/g, ' ');

      const matchesSearch = searchQuery === '' ||
        searchText.includes(q) ||
        searchText.includes(searchQuery.toLowerCase());
      const matchesTags = selectedTags.length === 0 ||
        selectedTags.some(tag => p.tags.includes(tag));
      return matchesSearch && matchesTags;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'stars':
          return (b.stars || 0) - (a.stars || 0);
        case 'downloads':
          return (b.downloads || 0) - (a.downloads || 0);
        case 'popular':
          // Combined score: stars + downloads (weighted)
          const scoreA = (a.stars || 0) + (a.downloads || 0) * 0.1;
          const scoreB = (b.stars || 0) + (b.downloads || 0) * 0.1;
          return scoreB - scoreA;
        case 'trending':
          // Trending = higher rating + recent activity (rating as proxy)
          return (b.rating || 0) - (a.rating || 0);
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });

  const tabs = [
    { id: 'browse' as TabType, label: 'Browse', icon: Globe, count: plugins.length },
    { id: 'installed' as TabType, label: 'Installed', icon: Download, count: installedPlugins.length },
    { id: 'sources' as TabType, label: 'Sources', icon: Settings, count: marketplaces.filter(m => m.enabled).length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold mb-2 flex items-center gap-2">
          <Package className="h-6 w-6" />
          Browse & Install
        </h2>
        <p className="text-muted-foreground mb-3">
          Discover plugins from GitHub, NPM, and community sources. Installed plugins are shared across all AI providers.
        </p>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted-foreground">Sources:</span>
          {marketplaces.filter(m => m.enabled).map(m => (
            <a
              key={m.id}
              href={m.url.startsWith('http') ? m.url : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <Globe className="h-4 w-4" />
              {m.name}
            </a>
          ))}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-border">
        <div className="flex gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary text-primary font-medium'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                <span className="ml-1 px-2 py-0.5 text-xs bg-muted rounded-full">{tab.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filter Bar */}
      {activeTab !== 'sources' && (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search plugins from GitHub, NPM, and community marketplaces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-card border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {streamingState.isStreaming && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
            )}
          </div>
          <div className="flex gap-2">
            {/* View Mode Toggle */}
            <div className="flex border rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode('cards')}
                className={`px-3 py-2 ${viewMode === 'cards' ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-accent'}`}
                title="Card view"
              >
                <Package className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-2 ${viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-accent'}`}
                title="List view (terminal style)"
              >
                <Terminal className="h-4 w-4" />
              </button>
            </div>
            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortType)}
              className="px-3 py-2 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              {SORT_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.icon} {opt.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors ${
                showFilters ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-accent'
              }`}
            >
              <Filter className="h-4 w-4" />
              Filter
              {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {/* Hide Installed Toggle - Duplicate Prevention */}
            <button
              onClick={() => setHideInstalled(!hideInstalled)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                hideInstalled
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-300 dark:border-green-700'
                  : 'bg-card border hover:bg-accent'
              }`}
              title="Toggle to show/hide already installed plugins"
            >
              <CheckCircle className={`h-4 w-4 ${hideInstalled ? 'opacity-100' : 'opacity-30'}`} />
              Hide Installed
            </button>
            <button
              onClick={() => startStreamingSearch(searchQuery)}
              disabled={streamingState.isStreaming}
              className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${streamingState.isStreaming ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      )}

      {/* Streaming Status */}
      {activeTab === 'browse' && streamingState.sources.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          {streamingState.sources.map((source, i) => (
            <span key={i} className="px-3 py-1 bg-card border rounded-full flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500"></span>
              {source.name}: {source.count}
            </span>
          ))}
          {streamingState.isStreaming && (
            <span className="px-3 py-1 bg-primary/10 text-primary rounded-full flex items-center gap-2">
              <Loader2 className="h-3 w-3 animate-spin" />
              Searching...
            </span>
          )}
          {!streamingState.isStreaming && streamingState.total > 0 && (
            <span className="px-3 py-1 bg-green-500/10 text-green-500 rounded-full">
              Total: {streamingState.total} plugins
            </span>
          )}
        </div>
      )}

      {/* Tag Filters */}
      {showFilters && activeTab !== 'sources' && (
        <div className="bg-card border rounded-lg p-4">
          <h4 className="text-sm font-medium mb-3">Filter by Tags</h4>
          <div className="flex flex-wrap gap-2">
            {allTags.map(tag => (
              <button
                key={tag}
                onClick={() => setSelectedTags(prev =>
                  prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
                )}
                className={`px-3 py-1 text-sm rounded-full transition-colors ${
                  selectedTags.includes(tag)
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-accent'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold">{installedPlugins.length}</div>
          <div className="text-sm text-muted-foreground">Installed</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-green-500">
            {installedPlugins.filter(p => p.enabled).length}
          </div>
          <div className="text-sm text-muted-foreground">Enabled</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-blue-500">
            {installedPlugins.reduce((sum, p) => sum + (p.components?.skills || 0), 0)}
          </div>
          <div className="text-sm text-muted-foreground">Skills</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-purple-500">
            {installedPlugins.reduce((sum, p) => sum + (p.components?.commands || 0), 0)}
          </div>
          <div className="text-sm text-muted-foreground">Commands</div>
        </div>
      </div>

      {/* Tab Content */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <>
          {/* Browse Tab */}
          {activeTab === 'browse' && (
            viewMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPlugins.length > 0 ? (
                  filteredPlugins.map(plugin => (
                    <PluginCard
                      key={plugin.id}
                      plugin={plugin}
                      isInstalled={isPluginInstalled(plugin)}
                      progress={installProgress[plugin.id]}
                      onInstall={() => installPlugin(plugin)}
                      onUninstall={() => uninstallPlugin(plugin)}
                      onToggle={() => togglePlugin(plugin)}
                    />
                  ))
                ) : (
                  <div className="col-span-full text-center py-12 text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No plugins found</p>
                    <p className="text-sm mt-2">Try adjusting your search or filters</p>
                  </div>
                )}
              </div>
            ) : (
              /* List View - Terminal Style */
              <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm overflow-auto max-h-[600px]">
                {filteredPlugins.length > 0 ? (
                  filteredPlugins.map(plugin => (
                    <StreamingPluginRow
                      key={plugin.id}
                      plugin={plugin}
                      isInstalled={isPluginInstalled(plugin)}
                      onInstall={() => installPlugin(plugin)}
                    />
                  ))
                ) : (
                  <div className="text-gray-500 text-center py-8">
                    No plugins found. Try a different search query.
                  </div>
                )}
              </div>
            )
          )}

          {/* Installed Tab */}
          {activeTab === 'installed' && (
            <div className="space-y-4">
              {installedPlugins.length > 0 ? (
                installedPlugins.map(plugin => (
                  <InstalledPluginRow
                    key={plugin.id}
                    plugin={plugin}
                    onUninstall={() => uninstallPlugin(plugin)}
                    onToggle={() => togglePlugin(plugin)}
                  />
                ))
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Download className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No plugins installed</p>
                  <p className="text-sm mt-2">Browse the marketplace to find plugins</p>
                  <button
                    onClick={() => setActiveTab('browse')}
                    className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-lg"
                  >
                    Browse Plugins
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Sources Tab */}
          {activeTab === 'sources' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Configure plugin marketplace sources. Plugins from enabled sources will appear in the Browse tab.
              </p>
              {marketplaces.map(source => (
                <div key={source.id} className="bg-card border rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-lg ${source.enabled ? 'bg-green-500/10' : 'bg-gray-500/10'}`}>
                      <Globe className={`h-5 w-5 ${source.enabled ? 'text-green-500' : 'text-gray-500'}`} />
                    </div>
                    <div>
                      <h4 className="font-medium">{source.name}</h4>
                      <p className="text-sm text-muted-foreground">{source.url}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {source.url.startsWith('http') && (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 hover:bg-accent rounded-lg"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      onClick={() => setMarketplaces(prev =>
                        prev.map(m => m.id === source.id ? { ...m, enabled: !m.enabled } : m)
                      )}
                      className={`px-4 py-2 rounded-lg transition-colors ${
                        source.enabled
                          ? 'bg-green-500/10 text-green-500 hover:bg-green-500/20'
                          : 'bg-gray-500/10 text-gray-500 hover:bg-gray-500/20'
                      }`}
                    >
                      {source.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Info */}
      <div className="bg-muted/50 border rounded-lg p-4 text-sm">
        <p className="font-medium text-foreground mb-2">About NCO Plugins</p>
        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
          <li><strong>Plugin:</strong> Reusable packages containing skills, commands, agents, hooks, and MCP servers</li>
          <li><strong>NCO Integration:</strong> All installed plugins are available to every AI provider in the dashboard</li>
          <li><strong>Skills:</strong> Markdown files that teach AIs specific tasks (automatically used)</li>
          <li><strong>Commands:</strong> Slash commands you can invoke directly</li>
        </ul>
      </div>
    </div>
  );
}

// Plugin Card Component
function PluginCard({
  plugin,
  isInstalled,
  progress,
  onInstall,
  onUninstall,
  onToggle
}: {
  plugin: Plugin;
  isInstalled: boolean;
  progress?: number;
  onInstall: () => void;
  onUninstall: () => void;
  onToggle: () => void;
}) {
  return (
    <div className="bg-card border rounded-lg p-4 hover:border-primary/50 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Package className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h4 className="font-semibold">{plugin.name}</h4>
            <p className="text-xs text-muted-foreground">v{plugin.version}</p>
          </div>
        </div>
        {isInstalled && (
          <span className="px-2 py-1 text-xs bg-green-500/10 text-green-500 rounded-full">
            Installed
          </span>
        )}
      </div>

      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
        {plugin.description}
      </p>

      {/* Stars & Downloads */}
      {(plugin.stars || plugin.downloads) ? (
        <div className="flex gap-3 mb-3 text-xs">
          {plugin.stars ? (
            <span className="text-yellow-500">⭐ {plugin.stars >= 1000 ? `${(plugin.stars / 1000).toFixed(1)}K` : plugin.stars}</span>
          ) : null}
          {plugin.downloads ? (
            <span className="text-green-500">📥 {plugin.downloads >= 1000 ? `${(plugin.downloads / 1000).toFixed(1)}K` : plugin.downloads}</span>
          ) : null}
        </div>
      ) : null}

      {/* Components */}
      <div className="flex gap-2 mb-3 text-xs">
        {plugin.components.skills > 0 && (
          <span className="px-2 py-1 bg-blue-500/10 text-blue-500 rounded">
            {plugin.components.skills} Skills
          </span>
        )}
        {plugin.components.commands > 0 && (
          <span className="px-2 py-1 bg-purple-500/10 text-purple-500 rounded">
            {plugin.components.commands} Commands
          </span>
        )}
        {plugin.components.mcpServers > 0 && (
          <span className="px-2 py-1 bg-orange-500/10 text-orange-500 rounded">
            {plugin.components.mcpServers} MCP
          </span>
        )}
      </div>

      {/* Tags */}
      {plugin.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {plugin.tags.slice(0, 3).map(tag => (
            <span key={tag} className="px-2 py-0.5 text-xs bg-muted rounded">
              #{tag}
            </span>
          ))}
          {plugin.tags.length > 3 && (
            <span className="px-2 py-0.5 text-xs text-muted-foreground">
              +{plugin.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Progress Bar */}
      {progress !== undefined && (
        <div className="mb-3">
          <div className="h-1 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        {isInstalled ? (
          <>
            <button
              onClick={onToggle}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                plugin.enabled
                  ? 'bg-green-500/10 text-green-500 hover:bg-green-500/20'
                  : 'bg-gray-500/10 text-gray-500 hover:bg-gray-500/20'
              }`}
            >
              {plugin.enabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {plugin.enabled ? 'Disable' : 'Enable'}
            </button>
            <button
              onClick={onUninstall}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-red-500/10 text-red-500 rounded-lg hover:bg-red-500/20 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button
            onClick={onInstall}
            disabled={progress !== undefined}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Install
          </button>
        )}
        {plugin.repository && (
          <a
            href={plugin.repository}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
          >
            <Code className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}

// Installed Plugin Row Component
function InstalledPluginRow({
  plugin,
  onUninstall,
  onToggle
}: {
  plugin: Plugin;
  onUninstall: () => void;
  onToggle: () => void;
}) {
  return (
    <div className="bg-card border rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-lg ${plugin.enabled ? 'bg-green-500/10' : 'bg-gray-500/10'}`}>
            <Package className={`h-6 w-6 ${plugin.enabled ? 'text-green-500' : 'text-gray-500'}`} />
          </div>
          <div>
            <h4 className="font-semibold flex items-center gap-2">
              {plugin.name}
              <span className="text-xs text-muted-foreground">v{plugin.version}</span>
              {plugin.enabled ? (
                <CheckCircle className="h-4 w-4 text-green-500" />
              ) : (
                <XCircle className="h-4 w-4 text-gray-500" />
              )}
            </h4>
            <p className="text-sm text-muted-foreground">{plugin.description}</p>
            <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
              <span>Skills: {plugin.components?.skills || 0}</span>
              <span>Commands: {plugin.components?.commands || 0}</span>
              <span>MCP: {plugin.components?.mcpServers || 0}</span>
              {plugin.installedAt && (
                <span>Installed: {new Date(plugin.installedAt).toLocaleDateString()}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggle}
            className={`px-4 py-2 rounded-lg transition-colors ${
              plugin.enabled
                ? 'bg-green-500/10 text-green-500 hover:bg-green-500/20'
                : 'bg-gray-500/10 text-gray-500 hover:bg-gray-500/20'
            }`}
          >
            {plugin.enabled ? 'Enabled' : 'Disabled'}
          </button>
          <button
            onClick={onUninstall}
            className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Streaming Plugin Row - Terminal Style Output
// Format:
// cexll/myclaude
// ⭐ 1.6K stars | 📥 2.5K downloads | 2 components
// Claude Code and Codex orchestration workflow
// 👤 Author | 📂 Category | 📜 License
// #tag1 #tag2 #tag3
// github
// /plugin marketplace add cexll/myclaude
function StreamingPluginRow({
  plugin,
  isInstalled,
  onInstall
}: {
  plugin: Plugin;
  isInstalled: boolean;
  onInstall: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const displayName = plugin.displayName || plugin.package || `${plugin.author}/${plugin.id}`;
  const displaySource = plugin.displaySource || plugin.source || 'community';
  const installCommand = plugin.installCommand || `/plugin marketplace add ${displayName}`;

  // Format stats display
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toLocaleString();
  };

  const starsCount = plugin.stars || 0;
  const downloadsCount = plugin.downloads || 0;
  const componentCount =
    plugin.componentCount ||
    (plugin.components?.skills || 0) +
    (plugin.components?.commands || 0) +
    (plugin.components?.agents || 0) +
    (plugin.components?.hooks || 0) +
    (plugin.components?.mcpServers || 0);

  // Build stats display with both stars AND downloads
  const displayStats = plugin.displayStats || (() => {
    const parts: string[] = [];
    if (starsCount > 0) parts.push(`⭐ ${formatNumber(starsCount)} stars`);
    if (downloadsCount > 0) parts.push(`📥 ${formatNumber(downloadsCount)} downloads`);
    parts.push(`${componentCount} component${componentCount !== 1 ? 's' : ''}`);
    return parts.join(' | ');
  })();

  // Meta info (author, category, license)
  const displayMeta = plugin.displayMeta || (() => {
    const parts: string[] = [];
    if (plugin.author) parts.push(`👤 ${plugin.author}`);
    if (plugin.category && plugin.category !== 'general') parts.push(`📂 ${plugin.category}`);
    if (plugin.license) parts.push(`📜 ${plugin.license}`);
    return parts.join(' | ');
  })();

  // Tags
  const displayTags = plugin.displayTags || (() => {
    const allTags = [...(plugin.tags || []), ...(plugin.keywords || [])];
    const uniqueTags = [...new Set(allTags)];
    return uniqueTags.length > 0 ? uniqueTags.slice(0, 5).map(t => `#${t}`).join(' ') : '';
  })();

  const copyCommand = () => {
    navigator.clipboard.writeText(installCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="border-b border-gray-700 py-3 last:border-b-0 hover:bg-gray-800/50 transition-colors group cursor-pointer"
      onClick={() => setExpanded(!expanded)}
    >
      {/* Package name - bold cyan + version + repo link */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-cyan-400 font-bold">{displayName}</span>
          <span className="text-gray-600 text-xs">v{plugin.version}</span>
          {/* Repository link - always visible */}
          {plugin.repository && (
            <a
              href={plugin.repository}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-gray-400 hover:text-blue-400 transition-colors"
              title="View Repository"
            >
              <Code className="h-4 w-4" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isInstalled ? (
            <span className="text-green-400 text-xs px-2 py-0.5 bg-green-400/10 rounded">Installed</span>
          ) : (
            <button
              onClick={(e) => { e.stopPropagation(); onInstall(); }}
              className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded hover:bg-blue-500/30"
            >
              Install
            </button>
          )}
          <ChevronDown className={`h-3 w-3 text-gray-500 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {/* Stats - yellow (stars + downloads + components) */}
      <div className="text-yellow-400 text-xs mt-1">
        {displayStats}
      </div>

      {/* Description - gray */}
      <div className={`text-gray-400 text-xs mt-1 ${expanded ? '' : 'line-clamp-1'}`}>
        {plugin.description}
      </div>

      {/* Meta info - orange (author, category, license) */}
      {displayMeta && (
        <div className="text-orange-400 text-xs mt-1">
          {displayMeta}
        </div>
      )}

      {/* Tags - pink */}
      {displayTags && (
        <div className="text-pink-400 text-xs mt-1">
          {displayTags}
        </div>
      )}

      {/* Expanded details */}
      {expanded && (
        <div className="mt-2 pl-2 border-l-2 border-gray-700 space-y-1">
          {/* Skills list */}
          {plugin.skillsList && plugin.skillsList.length > 0 && (
            <div className="text-blue-400 text-xs">
              📚 Skills: {plugin.skillsList.join(', ')}
            </div>
          )}
          {/* Components breakdown */}
          <div className="text-gray-500 text-xs flex gap-4">
            {plugin.components?.skills > 0 && <span>Skills: {plugin.components.skills}</span>}
            {plugin.components?.commands > 0 && <span>Commands: {plugin.components.commands}</span>}
            {plugin.components?.agents > 0 && <span>Agents: {plugin.components.agents}</span>}
            {plugin.components?.hooks > 0 && <span>Hooks: {plugin.components.hooks}</span>}
            {plugin.components?.mcpServers > 0 && <span>MCP: {plugin.components.mcpServers}</span>}
          </div>
          {/* Links */}
          <div className="flex gap-3 text-xs">
            {plugin.repository && (
              <a
                href={plugin.repository}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-blue-400 hover:underline flex items-center gap-1"
              >
                <Code className="h-3 w-3" /> Repository
              </a>
            )}
            {plugin.homepage && plugin.homepage !== plugin.repository && (
              <a
                href={plugin.homepage}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-blue-400 hover:underline flex items-center gap-1"
              >
                <ExternalLink className="h-3 w-3" /> Homepage
              </a>
            )}
          </div>
        </div>
      )}

      {/* Source - purple */}
      <div className="text-purple-400 text-xs mt-1">
        {displaySource}
      </div>

      {/* Install command - green with copy button */}
      <div className="flex items-center gap-2 mt-1" onClick={(e) => e.stopPropagation()}>
        <code className="text-green-400 text-xs bg-gray-800 px-2 py-0.5 rounded flex-1">
          {installCommand}
        </code>
        <button
          onClick={copyCommand}
          className="p-1 text-gray-500 hover:text-white transition-colors"
          title="Copy command"
        >
          {copied ? (
            <CheckCircle className="h-3 w-3 text-green-400" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </button>
      </div>
    </div>
  );
}
