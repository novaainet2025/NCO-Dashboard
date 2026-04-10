import { Check, Download, ExternalLink, Eye, Filter, Merge, RefreshCw, Search, TrendingUp } from 'lucide-react';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Pagination } from '@/components/common/Pagination';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import type { MarketplaceDownloadStats, MarketplaceSkill } from '@/types/api';
import { useTranslation } from '@/lib/i18n';

export function SkillsMarketplace() {
  const { t } = useTranslation();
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
  const SKILLS_PER_PAGE = 12;

  // Sort skills helper function (wrapped in useCallback to fix React Error #310)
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
        // Official/anthropic first, then others
        const sourcePriority: Record<string, number> = {
          'official': 1,
          'anthropic': 2,
          'community': 3,
          'user': 4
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
  }, [sortBy]); // Dependency: sortBy

  // STAGE 1: Fetch local skills first (FAST - uses backend cache)
  const fetchLocalSkills = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/skills/search/realtime?q=${encodeURIComponent(searchQuery || '')}&sources=local&limit=50`
      );

      if (!response.ok) {
        throw new Error(`Search failed: ${response.statusText}`);
      }

      const data = await response.json();
      const localSkills = data.skills || [];

      setSkills(sortSkills(localSkills));
      setCurrentPage(1);
    } catch (error) {
      // [REMOVED] console.error('Failed to fetch local skills:', error);
      setSkills([]);
    } finally {
      setIsLoading(false);
    }
  };

  // STAGE 2: Fetch external sources (OPTIMIZED - GitHub removed for speed)
  const fetchExternalSkills = async () => {
    setIsLoadingExternal(true);
    try {
      // Only fetch claudemarketplaces and claudecode (faster, no GitHub API rate limits)
      const response = await fetch(
        `/api/skills/search/realtime?q=${encodeURIComponent(searchQuery || '')}&sources=claudemarketplaces,claudecode&limit=50`
      );

      if (!response.ok) {
        throw new Error(`Search failed: ${response.statusText}`);
      }

      const data = await response.json();
      const externalSkills = data.skills || [];

      // Merge with existing local skills and remove duplicates
      setSkills(prevSkills => {
        const existingNames = new Set(prevSkills.map(s => s.name));
        const newSkills = externalSkills.filter((s: MarketplaceSkill) => !existingNames.has(s.name));
        return sortSkills([...prevSkills, ...newSkills]);
      });

      setExternalSourcesLoaded(true);
    } catch (error) {
      // [REMOVED] console.error('Failed to fetch external skills:', error);
    } finally {
      setIsLoadingExternal(false);
    }
  };

  // Legacy function for sync from GitHub
  const fetchMarketplaceSkills = async () => {
    await fetchLocalSkills();
    if (externalSourcesLoaded) {
      await fetchExternalSkills();
    }
  };

  // Fetch download statistics
  const fetchDownloadStats = async () => {
    try {
      const response = await fetch('/api/skills/download-stats');
      if (!response.ok) {
        throw new Error(`Failed to fetch stats: ${response.statusText}`);
      }
      const data = (await response.json()) as MarketplaceDownloadStats;
      setDownloadStats(data);
    } catch (error) {
      // [REMOVED] console.error('Failed to fetch download stats:', error);
    }
  };

  // Sync from GitHub
  const syncFromGitHub = async () => {
    try {
      const response = await fetch('/api/skills/marketplace/sync-github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true })
      });
      const data = await response.json();
      if (data.success) {
        await fetchMarketplaceSkills();
        alert(`✅ ${t('skillsMarketplace.syncSuccess', { count: data.total })}`);
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to sync from GitHub:', error);
      alert(`❌ ${t('skillsMarketplace.syncFailed')}`);
    }
  };

  // Install skill
  const installSkill = async (skillName: string, source: string, repository?: string) => {
    // Mark as installing
    setInstallingSkills(prev => new Set(prev).add(skillName));

    try {
      const response = await fetch('/api/skills/marketplace/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: skillName, source, repository })
      });
      const data = await response.json();

      if (data.success) {
        alert(`✅ ${t('skillsMarketplace.installSuccess', { name: skillName })}`);
        await fetchMarketplaceSkills(); // Refresh to update installed status
        await fetchDownloadStats();
      } else {
        alert(`❌ ${t('skillsMarketplace.installFailed')}: ${data.error || data.message || t('common.error')}`);
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to install skill:', error);
      alert(`❌ ${t('skillsMarketplace.installError')}: ${error instanceof Error ? error.message : t('common.error')}`);
    } finally {
      // Remove from installing set
      setInstallingSkills(prev => {
        const next = new Set(prev);
        next.delete(skillName);
        return next;
      });
    }
  };

  // Preview skill content
  const previewSkillContent = async (skill: MarketplaceSkill) => {
    setPreviewSkill(skill);
    setPreviewContent(t('common.loading'));

    try {
      const response = await fetch(`/api/skills/${skill.name}/content`);
      const data = await response.json();

      if (data.success) {
        setPreviewContent(data.content);
      } else {
        setPreviewContent(t('skillsMarketplace.previewNotAvailable'));
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to fetch skill content:', error);
      setPreviewContent(t('skillsMarketplace.previewLoadFailed'));
    }
  };

  useEffect(() => {
    fetchLocalSkills();
    fetchDownloadStats();
  }, []);

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchLocalSkills();
      setExternalSourcesLoaded(false); // Reset external sources on new search
    }, 500);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  useEffect(() => {
    // Re-sort existing skills when sortBy changes
    setSkills(prevSkills => sortSkills(prevSkills));
  }, [sortBy]);

  // Filter skills
  const filteredSkills = useMemo(() => {
    return skills.filter(skill => {
      if (selectedCategory !== 'all' && skill.category !== selectedCategory) return false;
      if (selectedSource !== 'all' && skill.source !== selectedSource) return false;
      return true;
    });
  }, [skills, selectedCategory, selectedSource]);

  const totalPages = Math.ceil(filteredSkills.length / SKILLS_PER_PAGE);
  const paginatedSkills = useMemo(() => {
    const startIndex = (currentPage - 1) * SKILLS_PER_PAGE;
    return filteredSkills.slice(startIndex, startIndex + SKILLS_PER_PAGE);
  }, [filteredSkills, currentPage, SKILLS_PER_PAGE]);

  useEffect(() => {
    if (totalPages === 0) {
      if (currentPage !== 1) {
        setCurrentPage(1);
      }
      return;
    }
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages, setCurrentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedSource]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const categories = ['all', 'development', 'productivity', 'automation', 'data', 'design', 'cloud'];
  const sources = ['all', 'official', 'community', 'anthropic', 'user'];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">{t('skillsMarketplace.title')}</h1>
          <p className="text-muted-foreground mb-3">
            {t('skillsMarketplace.description')}
          </p>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground">{t('skillsMarketplace.externalSources')}:</span>
            <a
              href="https://claudemarketplaces.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <ExternalLink className="h-4 w-4" />
              claudemarketplaces.com
            </a>
            <a
              href="https://claudecodemarketplace.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <ExternalLink className="h-4 w-4" />
              claudecodemarketplace.com
            </a>
          </div>
        </div>

        {/* Source Status Banner */}
        {!externalSourcesLoaded && !isLoading && skills.length > 0 && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="text-blue-600 dark:text-blue-400 text-sm font-medium">
                  📦 {t('skillsMarketplace.localSkillsOnly', { count: skills.length })}
                </div>
              </div>
              <button
                onClick={fetchExternalSkills}
                disabled={isLoadingExternal}
                className="text-sm px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:bg-gray-400"
              >
                {isLoadingExternal ? t('skillsMarketplace.loadingExternal') : t('skillsMarketplace.loadExternal')}
              </button>
            </div>
          </div>
        )}

        {/* Download Statistics */}
        {downloadStats && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-card border rounded-lg p-4">
              <div className="text-2xl font-bold">{downloadStats.total_downloads || 0}</div>
              <div className="text-sm text-muted-foreground">{t('skillsMarketplace.totalDownloads')}</div>
            </div>
            <div className="bg-card border rounded-lg p-4">
              <div className="text-2xl font-bold text-blue-500">
                {downloadStats.unique_skills || 0}
              </div>
              <div className="text-sm text-muted-foreground">{t('skillsMarketplace.uniqueSkills')}</div>
            </div>
            <div className="bg-card border rounded-lg p-4">
              <div className="text-2xl font-bold text-purple-500">
                {downloadStats.top_10?.length || 0}
              </div>
              <div className="text-sm text-muted-foreground">{t('skillsMarketplace.topSkills')}</div>
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-4 mb-6">
          {/* Search */}
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder={t('skillsMarketplace.searchPlaceholder')}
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
                title={t('skillsMarketplace.loadExternalTooltip')}
              >
                {isLoadingExternal ? (
                  <>
                    <LoadingSpinner size="sm" />
                    {t('common.loading')}
                  </>
                ) : (
                  <>
                    <ExternalLink className="h-4 w-4" />
                    {t('skillsMarketplace.loadExternalSources')}
                  </>
                )}
              </button>
            )}
            <button
              onClick={syncFromGitHub}
              className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
              title={t('skillsMarketplace.syncGitHubTooltip')}
            >
              <RefreshCw className="h-4 w-4" />
              {t('skillsMarketplace.syncGitHub')}
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? t('skillsMarketplace.allCategories') : cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>

            {/* Source Filter */}
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="px-3 py-1.5 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {sources.map(src => (
                <option key={src} value={src}>
                  {src === 'all' ? t('skillsMarketplace.allSources') : src.charAt(0).toUpperCase() + src.slice(1)}
                </option>
              ))}
            </select>

            {/* Sort By */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'source' | 'stars' | 'downloads' | 'name')}
              className="px-3 py-1.5 bg-card border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="source">{t('skillsMarketplace.sortSource')}</option>
              <option value="stars">{t('skillsMarketplace.sortStars')}</option>
              <option value="downloads">{t('skillsMarketplace.sortDownloads')}</option>
              <option value="name">{t('skillsMarketplace.sortName')}</option>
            </select>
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
                {/* Skill Header */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-1">{skill.name}</h3>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded ${
                        skill.source === 'official' ? 'bg-blue-100 text-blue-700' :
                        skill.source === 'anthropic' ? 'bg-purple-100 text-purple-700' :
                        skill.source === 'community' ? 'bg-green-100 text-green-700' :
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
                  {skill.downloads !== undefined && skill.downloads > 0 && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Download className="h-3 w-3" />
                      {skill.downloads}
                    </div>
                  )}
                </div>

                {/* Description */}
                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {skill.description}
                </p>

                {/* Actions */}
                <div className="flex gap-2">
                  {skill.installed ? (
                    <div className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-100 text-green-700 rounded-lg text-sm border border-green-300">
                      <Check className="h-4 w-4" />
                      {t('marketplace.installed')}
                    </div>
                  ) : installingSkills.has(skill.name) ? (
                    <button
                      disabled
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-300 text-gray-600 rounded-lg text-sm cursor-not-allowed"
                    >
                      <LoadingSpinner size="sm" />
                      {t('skillsMarketplace.installing')}
                    </button>
                  ) : (skill.installable !== false) ? (
                    <button
                      onClick={() => installSkill(skill.name, skill.source, skill.url || skill.repository)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
                    >
                      <Download className="h-4 w-4" />
                      {t('marketplace.install')}
                    </button>
                  ) : (
                    <div className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm border border-gray-300" title={t('skillsMarketplace.viewOnlyTooltip')}>
                      <ExternalLink className="h-4 w-4" />
                      {t('skillsMarketplace.viewOnly')}
                    </div>
                  )}
                  <button
                    onClick={() => previewSkillContent(skill)}
                    className="flex items-center justify-center px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
                    title={t('skillsMarketplace.previewTooltip')}
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  {skill.url && (
                    <a
                      href={skill.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
                      title={t('skillsMarketplace.viewGitHubTooltip')}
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
              <h3 className="text-xl font-semibold text-gray-700 mb-2">{t('skillsMarketplace.noSkills')}</h3>
              <p className="text-gray-500 mb-6">
                {searchQuery ? t('skillsMarketplace.noResultsFor', { query: searchQuery }) : t('skillsMarketplace.adjustFilters')}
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
                  {t('skillsMarketplace.clearFilters')}
                </button>
              ) : (
                <button
                  onClick={syncFromGitHub}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <RefreshCw className="h-4 w-4" />
                  {t('skillsMarketplace.syncFromGitHub')}
                </button>
              )}
          </div>
        )}

        {/* Top Downloaded Skills */}
        {downloadStats?.top_10 && downloadStats.top_10.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              {t('skillsMarketplace.topDownloaded')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {downloadStats.top_10.map((skill: any, index: number) => (
                <div key={skill.name} className="bg-card border rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg font-bold text-primary">#{index + 1}</span>
                    <span className="text-sm font-medium truncate">{skill.name}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Download className="h-3 w-3" />
                    {t('skillsMarketplace.downloadsCount', { count: skill.downloads })}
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
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 border-b">
                <div>
                  <h2 className="text-xl font-bold">{previewSkill.name}</h2>
                  <p className="text-sm text-muted-foreground">{previewSkill.description}</p>
                </div>
                <button
                  onClick={() => setPreviewSkill(null)}
                  className="px-3 py-1.5 bg-card border rounded-lg hover:bg-accent transition-colors"
                >
                  {t('common.close')}
                </button>
              </div>

              {/* Modal Content */}
              <div className="flex-1 overflow-y-auto p-4">
                <pre className="whitespace-pre-wrap text-sm font-mono bg-background p-4 rounded-lg border">
                  {previewContent}
                </pre>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between p-4 border-t">
                <div className="flex items-center gap-2">
                  {previewSkill.downloads && previewSkill.downloads > 0 && (
                    <span className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Download className="h-3 w-3" />
                      {t('skillsMarketplace.downloadsCount', { count: previewSkill.downloads })}
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    previewSkill.source === 'official' ? 'bg-blue-100 text-blue-700' :
                    previewSkill.source === 'anthropic' ? 'bg-purple-100 text-purple-700' :
                    previewSkill.source === 'community' ? 'bg-green-100 text-green-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {previewSkill.source}
                  </span>
                </div>

                {previewSkill.installed ? (
                  <div className="flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm border border-green-300">
                    <Check className="h-4 w-4" />
                    {t('marketplace.installed')}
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
                    {t('skillsMarketplace.installSkill')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
        {isLoadingExternal && (
          <div className="fixed bottom-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-md shadow-lg flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
            {t('skillsMarketplace.loadingExternalSources')}
          </div>
        )}
      </div>
  );
}
