import { useState, useEffect } from 'react';
import { Search, Download, Globe, Loader2, Check } from 'lucide-react';

interface MCPServer {
  name: string;
  displayName: string;
  description: string;
  package: string;
  version?: string;
  category: string;
  verified: boolean;
  author?: string;
  downloads?: number;
  similarity?: number;
  installed?: boolean;
}

interface MCPServerBrowserProps {
  onSelect: (server: { name: string; package: string }) => Promise<{ success: boolean; mcp?: MCPServer } | void>;
  onClose: () => void;
}

export function MCPServerBrowser({ onSelect, onClose }: MCPServerBrowserProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installingPackage, setInstallingPackage] = useState<string | null>(null);
  const [hideInstalled, setHideInstalled] = useState(true); // Default: hide installed MCPs

  // Fetch MCPs from API
  useEffect(() => {
    const fetchServers = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/mcps/search?q=${encodeURIComponent(searchQuery)}`);
        if (!response.ok) {
          throw new Error('Failed to fetch MCP servers');
        }

        const data = await response.json();
        setServers(data.results || []);
      } catch (err) {
        // [REMOVED] console.error('Error fetching MCPs:', err);
        setError('검색 중 오류가 발생했습니다');
        setServers([]);
      } finally {
        setLoading(false);
      }
    };

    // Debounce search
    const timeoutId = setTimeout(fetchServers, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  // Extract categories from servers
  const categories = ['all', ...Array.from(new Set(servers.map(s => s.category)))];

  // Filter by selected category and hide installed (duplicate prevention)
  const filteredServers = servers.filter(s => {
    // Hide installed MCPs if filter is enabled (default: true)
    if (hideInstalled && s.installed) return false;
    // Filter by category
    if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
    return true;
  });

  // Format download count
  const formatDownloads = (downloads: number | undefined): string => {
    if (!downloads || downloads === 0) return 'N/A';
    if (downloads >= 1000000) {
      return `${(downloads / 1000000).toFixed(1)}M`;
    }
    if (downloads >= 1000) {
      return `${(downloads / 1000).toFixed(1)}K`;
    }
    return downloads.toString();
  };

  // Handle install button click
  const handleInstall = async (server: MCPServer) => {
    setInstallingPackage(server.package);
    try {
      const result = await onSelect({
        name: server.name,
        package: server.package
      });

      // Update local state to show "Installed" badge immediately
      if (result?.success) {
        setServers(prev => prev.map(s =>
          s.package === server.package
            ? { ...s, installed: true }
            : s
        ));
      }
    } finally {
      setInstallingPackage(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card border rounded-lg p-6 max-w-4xl w-full max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Browse MCP Servers
            </h3>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              ✕
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            Search from 300+ MCP servers across npm registry
          </p>
        </div>

        {/* Search and Filter */}
        <div className="space-y-3 mb-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name, package, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>

          {/* Category Filter */}
          <div className="flex gap-2 overflow-x-auto pb-2 items-center">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1 rounded-full text-sm whitespace-nowrap transition-colors ${
                  selectedCategory === category
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-muted/70'
                }`}
              >
                {category === 'all' ? 'All' : category.replace('-', ' ')}
              </button>
            ))}

            {/* Separator */}
            <div className="w-px h-6 bg-border mx-2" />

            {/* Hide Installed Toggle - Duplicate Prevention */}
            <button
              onClick={() => setHideInstalled(!hideInstalled)}
              className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm whitespace-nowrap transition-colors ${
                hideInstalled
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-muted hover:bg-muted/70'
              }`}
              title="Hide already installed MCPs"
            >
              <Check className={`h-3 w-3 ${hideInstalled ? 'opacity-100' : 'opacity-30'}`} />
              Hide Installed
            </button>
          </div>

          {/* Results count */}
          {!loading && (
            <div className="text-xs text-muted-foreground">
              {filteredServers.length} MCP{filteredServers.length !== 1 ? 's' : ''} found
              {searchQuery && ` for "${searchQuery}"`}
            </div>
          )}
        </div>

        {/* Error State */}
        {error && (
          <div className="text-center py-8 text-destructive">
            {error}
          </div>
        )}

        {/* Server List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-2">
          {loading && servers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3" />
              검색 중...
            </div>
          ) : filteredServers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {searchQuery
                ? '검색 결과가 없습니다'
                : 'MCP 서버를 검색하세요'}
            </div>
          ) : (
            filteredServers.map((server) => (
              <div
                key={server.package}
                className="p-4 border rounded-lg hover:bg-accent/50 transition-colors group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Name and Category */}
                    <div className="flex items-center gap-2 mb-1">
                      <div className="font-semibold">{server.displayName}</div>
                      <span className="text-xs px-2 py-0.5 bg-muted rounded-full">
                        {server.category}
                      </span>
                      {server.verified && (
                        <span className="text-xs px-2 py-0.5 bg-green-500/10 text-green-600 rounded-full flex items-center gap-1">
                          ✓ Verified
                        </span>
                      )}
                    </div>

                    {/* Description */}
                    <div className="text-sm text-muted-foreground mb-2">
                      {server.description}
                    </div>

                    {/* Package name */}
                    <div className="text-xs text-muted-foreground font-mono mb-2">
                      {server.package}
                      {server.version && ` v${server.version}`}
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {server.downloads !== undefined && server.downloads > 0 && (
                        <span className="flex items-center gap-1">
                          <Download className="h-3 w-3" />
                          {formatDownloads(server.downloads)} downloads
                        </span>
                      )}
                      {server.author && (
                        <span>by {server.author}</span>
                      )}
                      {server.similarity !== undefined && server.similarity < 100 && (
                        <span className="text-xs px-1.5 py-0.5 bg-muted rounded">
                          {server.similarity}% match
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Install Button or Installed Badge */}
                  {server.installed ? (
                    <div className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm border border-green-300">
                      <Check className="h-4 w-4" />
                      Installed
                    </div>
                  ) : installingPackage === server.package ? (
                    <div className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Installing...
                    </div>
                  ) : (
                    <button
                      onClick={() => handleInstall(server)}
                      disabled={!!installingPackage}
                      className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Download className="h-4 w-4" />
                      Add
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-4 border-t text-xs text-muted-foreground">
          <p>
            💡 Tip: Click "Add" to install. MCPs will be available to all AI agents (Claude Code, Gemini, Codex, Ollama)
          </p>
        </div>
      </div>
    </div>
  );
}
