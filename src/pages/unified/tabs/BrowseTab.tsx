import { Check, Download, ExternalLink, Eye, Filter, RefreshCw, Search, Stars, TrendingUp, View } from 'lucide-react';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Pagination } from '@/components/common/Pagination';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import type { MarketplaceDownloadStats, MarketplaceSkill } from '@/types/api';

import { componentLogger } from '@/lib/logger';
export function BrowseTab() {
  const [skills, setSkills] = useState<MarketplaceSkill[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingExternal, setIsLoadingExternal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSource, setSelectedSource] = useState('all');
  const [sortBy, setSortBy] = useState<'source' | 'stars' | 'downloads' | 'name'>('stars');
  const [downloadStats, setDownloadStats] = useState<MarketplaceDownloadStats | null>(null);
  const [previewSkill, setPreviewSkill] = useState<MarketplaceSkill | null>(null);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [installingSkills, setInstallingSkills] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [externalSourcesLoaded, setExternalSourcesLoaded] = useState(false);
  const [hideInstalled, setHideInstalled] = useState(true); // Default: hide installed skills
  const SKILLS_PER_PAGE = 12;

  // Sort skills helper function
  const sortSkills = useCallback((skillsToSort: MarketplaceSkill[]) => {
    const sortedSkills = [...skillsToSort];
    switch (sortBy) {
      case 'stars':
        sortedSkills.sort((a, b) => (b.stars || 0) - (a.stars || 0));
        break;
      case 'downloads':
        sortedSkills.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
        break;
      case 'name':
        sortedSkills.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'source':
      default: {
        const sourcePriority: Record<string, number> = {
          'official': 1,
          'anthropic': 2,
          'claude-marketplaces': 3,
          'claude-code-marketplace': 4,
          'community': 5,
          'local': 6,
          'github': 7,
          'user': 8
        };
        sortedSkills.sort((a, b) => {
          const aPriority = sourcePriority[a.source || 'user'] || 99;
          const bPriority = sourcePriority[b.source || 'user'] || 99;
          return aPriority - bPriority;
        });
        break;
      }
    }
    return sortedSkills;
  }, [sortBy]);

  // STAGE 1: Fetch local skills from NCO API
  const fetchLocalSkills = useCallback(async () => {
    setIsLoading(true);
    try {
      // NCO API: Fetch local skills from .nco-skills directory
      const response = await fetch(`/api/skills/search/realtime?q=${encodeURIComponent(searchQuery)}&sources=local`);
      const data = await response.json();

      if (data.skills && Array.isArray(data.skills)) {
        const sorted = sortSkills(data.skills);
        setSkills(sorted);
      } else {
        setSkills([]);
      }
      setCurrentPage(1);
    } catch (error) {
      componentLogger.error('Failed to fetch local skills:', error);
      setSkills([]);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, sortSkills]);

  // STAGE 2: Fetch external sources from NCO API
  const fetchExternalSkills = async () => {
    setIsLoadingExternal(true);
    try {
      // NCO API: Fetch from claudemarketplaces.com and claudecodemarketplace.com
      const response = await fetch(`/api/skills/search/realtime?q=${encodeURIComponent(searchQuery)}&sources=local,claudemarketplaces,claudecode`);
      const data = await response.json();

      if (data.skills && Array.isArray(data.skills)) {
        const sorted = sortSkills(data.skills);
        setSkills(sorted);
        setExternalSourcesLoaded(true);
      }
    } catch (error) {
      componentLogger.error('Failed to fetch external skills:', error);
    } finally {
      setIsLoadingExternal(false);
    }
  };

  // Sync from GitHub (filesystem)
  const syncFromGitHub = async () => {
    try {
      const response = await fetch('/api/skills/marketplace/sync-github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true })
      });
      const data = await response.json();
      if (data.success) {
        await fetchLocalSkills();
        if (externalSourcesLoaded) {
          await fetchExternalSkills();
        }
        alert(`Synced ${data.total} skills from filesystem`);
      }
    } catch (error) {
      componentLogger.error('Failed to sync from GitHub:', error);
      alert('Failed to sync from filesystem');
    }
  };

  // Install skill via NCO API
  const installSkill = async (skillName: string, source: string, repository?: string) => {
    setInstallingSkills(prev => new Set(prev).add(skillName));

    try {
      const response = await fetch('/api/skills/marketplace/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: skillName, source, repository })
      });
      const data = await response.json();

      if (data.success) {
        alert(`Installed: ${skillName}`);
        await fetchLocalSkills();
        if (externalSourcesLoaded) {
          await fetchExternalSkills();
        }
        await fetchDownloadStats();
      } else {
        alert(`Failed: ${data.error || data.message || 'Unknown error'}`);
      }
    } catch (error) {
      componentLogger.error('Failed to install skill:', error);
      alert(`Installation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setInstallingSkills(prev => {
        const next = new Set(prev);
        next.delete(skillName);
        return next;
      });
    }
  };

  // Preview skill content via NCO API
  const previewSkillContent = async (skill: MarketplaceSkill) => {
    setPreviewSkill(skill);
    setPreviewContent('Loading...');

    try {
      const response = await fetch(`/api/skills/${skill.name}/content`);
      const data = await response.json();

      if (data.success) {
        setPreviewContent(data.content);
      } else {
        setPreviewContent('Preview not available');
      }
    } catch (error) {
      componentLogger.error('Failed to fetch skill content:', error);
      setPreviewContent('Failed to load preview');
    }
  };

  // Fetch download statistics from NCO API
  const fetchDownloadStats = async () => {
    try {
      const response = await fetch('/api/skills/download-stats');
      const data = await response.json();
      if (data.success !== false) {
        setDownloadStats(data);
      } else {
        setDownloadStats({ total_downloads: 0, unique_skills: 0, top_10: [] });
      }
    } catch (error) {
      componentLogger.error('Failed to fetch download stats:', error);
      setDownloadStats({ total_downloads: 0, unique_skills: 0, top_10: [] });
    }
  };

  useEffect(() => {
    fetchLocalSkills();
    fetchDownloadStats();
  }, []);

  useEffect(() => {
    const debounce = setTimeout(() => {
      if (externalSourcesLoaded) {
        fetchExternalSkills();
      } else {
        fetchLocalSkills();
      }
    }, 500);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  useEffect(() => {
    setSkills(prevSkills => sortSkills(prevSkills));
  }, [sortBy, sortSkills]);

  // Filter skills (including duplicate prevention)
  const filteredSkills = useMemo(() => {
    return skills.filter(skill => {
      // Hide installed skills if filter is enabled (default: true)
      if (hideInstalled && skill.installed) return false;
      if (selectedCategory !== 'all' && skill.category !== selectedCategory) return false;
      if (selectedSource !== 'all' && skill.source !== selectedSource) return false;
      return true;
    });
  }, [skills, selectedCategory, selectedSource, hideInstalled]);

  const totalPages = Math.ceil(filteredSkills.length / SKILLS_PER_PAGE);
  const paginatedSkills = useMemo(() => {
    const startIndex = (currentPage - 1) * SKILLS_PER_PAGE;
    return filteredSkills.slice(startIndex, startIndex + SKILLS_PER_PAGE);
  }, [filteredSkills, currentPage]);

  useEffect(() => {
    if (totalPages === 0) {
      if (currentPage !== 1) setCurrentPage(1);
      return;
    }
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedSource, searchQuery]);

  const categories = ['all', 'development', 'productivity', 'automation', 'documentation', 'testing', 'general'];
  const sources = ['all', 'local', 'claude-marketplaces', 'claude-code-marketplace', 'github'];

  return (
    <div className="space-y-6">
      {/* Source Status Banner */}
      {!externalSourcesLoaded && !isLoading && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="text-blue-600 dark:text-blue-400 text-sm font-medium">
              {skills.length > 0
                ? `Showing local skills only (${skills.length} skills) - Fast cached results`
                : 'Click "Load External Sources" to search claudemarketplaces.com and claudecodemarketplace.com'}
            </div>
            <button
              onClick={fetchExternalSkills}
              disabled={isLoadingExternal}
              className="text-sm px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:bg-gray-400"
            >
              {isLoadingExternal ? 'Loading External Skills...' : 'Load External Skills (fast)'}
            </button>
          </div>
        </div>
      )}

      {/* Download Statistics */}
      {downloadStats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card border rounded-lg p-4">
            <div className="text-2xl font-bold">{downloadStats.total_downloads || 0}</div>
            <div className="text-sm text-muted-foreground">Total Downloads</div>
          </div>
          <div className="bg-card border rounded-lg p-4">
            <div className="text-2xl font-bold text-blue-500">{downloadStats.unique_skills || 0}</div>
            <div className="text-sm text-muted-foreground">Unique Skills</div>
          </div>
          <div className="bg-card border rounded-lg p-4">
            <div className="text-2xl font-bold text-purple-500">{downloadStats.top_10?.length || 0}</div>
            <div className="text-sm text-muted-foreground">Top Skills</div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-4">
        {/* Search */}
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search skills in marketplace..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-card border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          {!externalSourcesLoaded && (
            <button
              onClick={fetchExternalSkills}
              disabled={isLoadingExternal}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white border rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              title="Load skills from claudemarketplaces.com and claudecodemarketplace.com"
            >
              {isLoadingExternal ? (
                <>
                  <LoadingSpinner size="sm" />
                  Loading...
                </>
              ) : (
                <>
                  <ExternalLink className="h-4 w-4" />
                  Load External Sources
                </>
              )}
            </button>
          )}
          <button
            onClick={syncFromGitHub}
            className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
            title="Sync from filesystem"
          >
            <RefreshCw className="h-4 w-4" />
            Sync Skills
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>

          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="px-3 py-1.5 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {sources.map(src => (
              <option key={src} value={src}>
                {src === 'all' ? 'All Sources' : src}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'source' | 'stars' | 'downloads' | 'name')}
            className="px-3 py-1.5 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="source">Sort: Source</option>
            <option value="stars">Sort: Stars (Most First)</option>
            <option value="downloads">Sort: Downloads (Most First)</option>
            <option value="name">Sort: Name (A-Z)</option>
          </select>

          {/* Hide Installed Toggle - Duplicate Prevention */}
          <button
            onClick={() => setHideInstalled(!hideInstalled)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors ${
              hideInstalled
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-300 dark:border-green-700'
                : 'bg-card border hover:bg-accent'
            }`}
            title="Toggle to show/hide already installed skills"
          >
            <Check className={`h-4 w-4 ${hideInstalled ? 'opacity-100' : 'opacity-30'}`} />
            Hide Installed
          </button>
        </div>
      </div>

      {/* Skills Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: SKILLS_PER_PAGE }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      ) : filteredSkills.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedSkills.map((skill) => (
              <div key={skill.name} className="bg-card border rounded-lg p-4 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-1">{skill.name}</h3>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded ${
                        skill.source === 'local' ? 'bg-green-100 text-green-700' :
                        skill.source === 'claude-marketplaces' ? 'bg-blue-100 text-blue-700' :
                        skill.source === 'claude-code-marketplace' ? 'bg-purple-100 text-purple-700' :
                        skill.source === 'github' ? 'bg-gray-100 text-gray-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {skill.source}
                      </span>
                      {skill.category && (
                        <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          {skill.category}
                        </span>
                      )}
                    </div>
                  </div>
                  {skill.stars !== undefined && skill.stars > 0 && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <span>⭐</span>
                      {skill.stars}
                    </div>
                  )}
                </div>

                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {skill.description}
                </p>

                <div className="flex gap-2">
                  {skill.installed ? (
                    <div className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-100 text-green-700 rounded-lg text-sm border border-green-300">
                      <Check className="h-4 w-4" />
                      Installed
                    </div>
                  ) : installingSkills.has(skill.name) ? (
                    <button
                      disabled
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-300 text-gray-600 rounded-lg text-sm cursor-not-allowed"
                    >
                      <LoadingSpinner size="sm" />
                      Installing...
                    </button>
                  ) : (skill.installable !== false) ? (
                    <button
                      onClick={() => installSkill(skill.name, skill.source, skill.url || skill.repository)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
                    >
                      <Download className="h-4 w-4" />
                      Install
                    </button>
                  ) : (
                    <div className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm border border-gray-300">
                      <ExternalLink className="h-4 w-4" />
                      View Only
                    </div>
                  )}
                  <button
                    onClick={() => previewSkillContent(skill)}
                    className="flex items-center justify-center px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
                    title="Preview skill content"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  {(skill.url || skill.repository) && (
                    <a
                      href={skill.url || skill.repository}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
                      title="View on GitHub"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </>
      ) : (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">🔍</div>
          <h3 className="text-xl font-semibold mb-2">No skills found</h3>
          <p className="text-muted-foreground mb-6">
            {searchQuery ? `No results for "${searchQuery}"` : 'Try loading external sources or syncing from filesystem'}
          </p>
          {(searchQuery || selectedCategory !== 'all' || selectedSource !== 'all') ? (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedSource('all');
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-500 transition-colors"
            >
              Clear filters
            </button>
          ) : (
            <div className="flex gap-4 justify-center">
              <button
                onClick={fetchExternalSkills}
                disabled={isLoadingExternal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400"
              >
                <ExternalLink className="h-4 w-4" />
                Load External Sources
              </button>
              <button
                onClick={syncFromGitHub}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
                Sync from Filesystem
              </button>
            </div>
          )}
        </div>
      )}

      {/* Top Downloaded Skills */}
      {downloadStats?.top_10 && downloadStats.top_10.length > 0 && (
        <div>
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Top Downloaded Skills
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {downloadStats.top_10.map((skill: { name: string; downloads: number }, index: number) => (
              <div key={skill.name} className="bg-card border rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg font-bold text-primary">#{index + 1}</span>
                  <span className="text-sm font-medium truncate">{skill.name}</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Download className="h-3 w-3" />
                  {skill.downloads} downloads
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Skill Preview Modal */}
      {previewSkill && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border rounded-lg max-w-4xl w-full max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h2 className="text-xl font-bold">{previewSkill.name}</h2>
                <p className="text-sm text-muted-foreground">{previewSkill.description}</p>
              </div>
              <button
                onClick={() => setPreviewSkill(null)}
                className="px-3 py-1.5 bg-card border rounded-lg hover:bg-accent transition-colors"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <pre className="whitespace-pre-wrap text-sm font-mono bg-background p-4 rounded-lg border">
                {previewContent}
              </pre>
            </div>

            <div className="flex items-center justify-between p-4 border-t">
              <div className="flex items-center gap-2">
                {previewSkill.stars && previewSkill.stars > 0 && (
                  <span className="flex items-center gap-1 text-sm text-muted-foreground">
                    ⭐ {previewSkill.stars}
                  </span>
                )}
                <span className={`px-2 py-0.5 rounded text-xs ${
                  previewSkill.source === 'local' ? 'bg-green-100 text-green-700' :
                  previewSkill.source === 'claude-marketplaces' ? 'bg-blue-100 text-blue-700' :
                  previewSkill.source === 'claude-code-marketplace' ? 'bg-purple-100 text-purple-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {previewSkill.source}
                </span>
              </div>

              {previewSkill.installed ? (
                <div className="flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm border border-green-300">
                  <Check className="h-4 w-4" />
                  Installed
                </div>
              ) : (
                <button
                  onClick={() => {
                    installSkill(previewSkill.name, previewSkill.source, previewSkill.url || previewSkill.repository);
                    setPreviewSkill(null);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Install Skill
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {isLoadingExternal && (
        <div className="fixed bottom-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-md shadow-lg flex items-center gap-2">
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
          Loading external sources...
        </div>
      )}
    </div>
  );
}
