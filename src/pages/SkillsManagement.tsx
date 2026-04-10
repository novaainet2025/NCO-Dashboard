import { AlertCircle, Check, CheckCircle, Download, ExternalLink, Github, Globe, Info, Loader2, Plus, RefreshCw, Search, View } from 'lucide-react';

import { useState, useEffect, useCallback } from 'react';
import { useSkills } from '@/lib/hooks';
import { SkillList } from '@/components/skills/SkillList';
import { SkillForm } from '@/components/skills/SkillForm';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useTranslation } from '@/lib/i18n';
import type { Skill } from '@/types/api';

interface MarketplaceSkill {
  name: string;
  description: string;
  url?: string;
  repository?: string;
  owner?: string;
  stars?: number;
  downloads?: number;
  forks?: number;
  category?: string;
  source?: string;
  searchSource?: string;
  searchSources?: string[];
  installable?: boolean;
  installed?: boolean;  // Added: Track installation status from backend
}

interface RealtimeSearchResults {
  skills: MarketplaceSkill[];
  sources: {
    claudemarketplaces?: number;
    claudecode?: number;
    github?: number;
  };
  query: string;
}

export function SkillsManagement() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useSkills();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchMode, setSearchMode] = useState<'local' | 'realtime'>('local');
  const [selectedSources, setSelectedSources] = useState<string[]>(['claudemarketplaces', 'claudecode', 'github']);
  const [realtimeResults, setRealtimeResults] = useState<RealtimeSearchResults | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [installingSkills, setInstallingSkills] = useState<Set<string>>(new Set());

  const skills = data?.skills || [];

  // Local search filter
  const filteredSkills = skills.filter((skill: Skill) => {
    const query = searchQuery.toLowerCase();
    return (
      skill.name.toLowerCase().includes(query) ||
      skill.command?.toLowerCase().includes(query) ||
      skill.description?.toLowerCase().includes(query)
    );
  });

  // Real-time search with debouncing
  const performRealtimeSearch = useCallback(async (query: string, sources: string[]) => {
    if (sources.length === 0) {
      setRealtimeResults(null);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const sourcesParam = sources.join(',');
      const response = await fetch(
        `/api/skills/search/realtime?q=${encodeURIComponent(query || '')}&sources=${sourcesParam}&limit=50`
      );
      
      if (!response.ok) {
        throw new Error(`Search failed: ${response.statusText}`);
      }

      const results: RealtimeSearchResults = await response.json();
      setRealtimeResults(results);
    } catch (error) {
      // [REMOVED] console.error('Real-time search error:', error);
      setSearchError(error instanceof Error ? error.message : 'Failed to search');
      setRealtimeResults(null);
    } finally {
      setIsSearching(false);
    }
  }, []);

  // Immediately load results when switching to realtime mode
  useEffect(() => {
    if (searchMode !== 'realtime') {
      setRealtimeResults(null);
      setIsSearching(false);
      return;
    }

    // Load results immediately when switching to realtime mode
    if (selectedSources.length > 0) {
      performRealtimeSearch(searchQuery, selectedSources);
    }
     
  }, [searchMode, selectedSources]);

  // Debounce search query changes
  useEffect(() => {
    if (searchMode !== 'realtime' || selectedSources.length === 0) {
      return;
    }

    const debounceTimer = setTimeout(() => {
      performRealtimeSearch(searchQuery, selectedSources);
    }, 500);

    return () => clearTimeout(debounceTimer);
     
  }, [searchQuery]);

  const toggleSource = (source: string) => {
    setSelectedSources(prev =>
      prev.includes(source)
        ? prev.filter(s => s !== source)
        : [...prev, source]
    );
  };

  const getSourceIcon = (source: string) => {
    switch (source) {
      case 'claudemarketplaces':
        return <Globe className="h-4 w-4" />;
      case 'claudecode':
        return <Globe className="h-4 w-4" />;
      case 'github':
        return <Github className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const getSourceLabel = (source: string) => {
    switch (source) {
      case 'claudemarketplaces':
        return 'Claude Marketplaces';
      case 'claudecode':
        return 'Claude Code';
      case 'github':
        return 'GitHub';
      default:
        return source;
    }
  };

  // Install skill from marketplace
  const installSkill = async (skillName: string, source: string, repository?: string) => {
    // Mark as installing
    setInstallingSkills(prev => new Set(prev).add(skillName));

    try {
      const response = await fetch('/api/skills/marketplace/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: skillName, 
          source: source || 'marketplace',
          repository: repository
        })
      });
      
      const data = await response.json();

      if (data.success || data.installed) {
        // Check if already installed
        if (data.alreadyInstalled) {
          alert(`ℹ️ ${skillName} is already installed!`);
        } else {
          alert(`✅ Successfully installed: ${skillName}`);
        }
        // Refresh local skills list
        await refetch();
        // Refresh real-time search results to update status
        if (searchMode === 'realtime' && selectedSources.length > 0) {
          await performRealtimeSearch(searchQuery, selectedSources);
        }
      } else {
        alert(`❌ Installation failed: ${data.error || data.message || 'Unknown error'}`);
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to install skill:', error);
      alert(`? Installation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      // Remove from installing set
      setInstallingSkills(prev => {
        const next = new Set(prev);
        next.delete(skillName);
        return next;
      });
    }
  };

  // Check if skill is already installed locally
  const isSkillInstalled = (skillName: string, skill?: MarketplaceSkill): boolean => {
    // Check local skills list first
    const isInLocalList = skills.some((s: Skill) => s.name === skillName && s.installed);
    if (isInLocalList) return true;

    // Also check if the skill object itself has installed property
    // This handles marketplace results that include installation status
    if (skill?.installed) return true;

    return false;
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">{t('skills.title')}</h1>
          <p className="text-muted-foreground">
            {t('skills.subtitle')}
            <a 
              href="https://claudemarketplaces.com/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="ml-2 text-primary hover:underline inline-flex items-center gap-1"
            >
              <Globe className="h-3 w-3" />
              claudemarketplaces.com
            </a>
            {' ? '}
            <a 
              href="https://claudecodemarketplace.com/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-primary hover:underline inline-flex items-center gap-1"
            >
              <Globe className="h-3 w-3" />
              claudecodemarketplace.com
            </a>
          </p>
        </div>

        {/* Search Mode Toggle */}
        <div className="mb-6 flex gap-2">
          <button
            onClick={() => setSearchMode('local')}
            className={`px-4 py-2 rounded-lg border transition-colors ${
              searchMode === 'local'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card hover:bg-accent'
            }`}
          >
            {t('skills.mode.local')}
          </button>
          <button
            onClick={() => setSearchMode('realtime')}
            className={`px-4 py-2 rounded-lg border transition-colors ${
              searchMode === 'realtime'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card hover:bg-accent'
            }`}
          >
            {t('skills.mode.realtime')}
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-4 mb-6">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={
                searchMode === 'realtime'
                  ? t('skills.searchPlaceholder.realtime')
                  : t('skills.searchPlaceholder.local')
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-card border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {isSearching && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>

          {/* Source Selection (Real-time mode only) */}
          {searchMode === 'realtime' && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm text-muted-foreground">{t('skills.sources')}:</span>
              {['claudemarketplaces', 'claudecode', 'github'].map((source) => (
                <button
                  key={source}
                  onClick={() => toggleSource(source)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-colors ${
                    selectedSources.includes(source)
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-card hover:bg-accent'
                  }`}
                >
                  {getSourceIcon(source)}
                  <span>{getSourceLabel(source)}</span>
                  {selectedSources.includes(source) && (
                    <CheckCircle className="h-3 w-3" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={() => refetch()}
              className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              {t('common.refresh')}
            </button>
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              <Plus className="h-4 w-4" />
              {t('skills.addSkill')}
            </button>
          </div>
        </div>

        {/* Search Results Info (Real-time mode) */}
        {searchMode === 'realtime' && realtimeResults && (
          <div className="mb-6 p-4 bg-card border rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {t('skills.foundSkills', { count: realtimeResults.skills.length })}
                </span>
                {Object.entries(realtimeResults.sources).map(([source, count]) => (
                  <span key={source} className="flex items-center gap-1 text-xs text-muted-foreground">
                    {getSourceIcon(source)}
                    {getSourceLabel(source)}: {count}
                  </span>
                ))}
              </div>
            </div>
            {searchError && (
              <div className="flex items-center gap-2 text-sm text-red-600 mt-2">
                <AlertCircle className="h-4 w-4" />
                {searchError}
              </div>
            )}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-card border rounded-lg p-4">
            <div className="text-2xl font-bold">
              {searchMode === 'local' ? skills.length : realtimeResults?.skills.length || 0}
            </div>
            <div className="text-sm text-muted-foreground">
              {searchMode === 'local' ? t('skills.totalSkills') : t('skills.searchResults')}
            </div>
          </div>
          <div className="bg-card border rounded-lg p-4">
            <div className="text-2xl font-bold text-green-500">
              {searchMode === 'local'
                ? skills.filter((s: Skill) => s.enabled).length
                : '?'}
            </div>
            <div className="text-sm text-muted-foreground">{t('common.enabled')}</div>
          </div>
          <div className="bg-card border rounded-lg p-4">
            <div className="text-2xl font-bold text-gray-500">
              {searchMode === 'local'
                ? skills.filter((s: Skill) => !s.enabled).length
                : '?'}
            </div>
            <div className="text-sm text-muted-foreground">{t('common.disabled')}</div>
          </div>
        </div>

        {/* Skill List / Search Results */}
        {isLoading && searchMode === 'local' ? (
          <div className="flex items-center justify-center h-64">
            <LoadingSpinner size="lg" />
          </div>
        ) : searchMode === 'local' && filteredSkills && filteredSkills.length > 0 ? (
          <SkillList skills={filteredSkills} />
        ) : searchMode === 'realtime' && realtimeResults ? (
          <div className="space-y-4">
            {realtimeResults.skills.length > 0 ? (
              realtimeResults.skills.map((skill) => {
                // Generate unique key using repository URL (normalized) or fallback to source+name
                const uniqueKey = skill.repository
                  ? (skill.repository || '').replace(/^https?:\/\//, '').replace(/\.git$/, '')
                  : `${skill.searchSource || skill.source || 'unknown'}-${skill.name || 'unnamed'}`;

                return (
                <div
                  key={uniqueKey}
                  className="bg-card border rounded-lg p-4 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-1">{skill.name}</h3>
                      <div className="flex items-center gap-2 text-xs mb-2">
                        {(skill.searchSources || [skill.searchSource]).map((source) => (
                          <span
                            key={source}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 text-primary"
                          >
                            {getSourceIcon(source || '')}
                            {getSourceLabel(source || '')}
                          </span>
                        ))}
                        {skill.stars !== undefined && (
                          <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                            ? {skill.stars}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{skill.description}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    {/* Install Button */}
                      {isSkillInstalled(skill.name, skill) ? (
                      <div className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-100 text-green-700 rounded-lg text-sm border border-green-300">
                        <Check className="h-4 w-4" />
                        {t('marketplace.installed')}
                      </div>
                    ) : installingSkills.has(skill.name) ? (
                      <button
                        disabled
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-300 text-gray-600 rounded-lg text-sm cursor-not-allowed"
                      >
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t('skills.installing')}
                      </button>
                    ) : (
                      <button
                        onClick={() => installSkill(
                          skill.name,
                          skill.source || skill.searchSource || 'marketplace',
                          skill.repository || skill.url
                        )}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
                      >
                        <Download className="h-4 w-4" />
                        {t('marketplace.install')}
                      </button>
                    )}
                    
                    {/* View Links */}
                    {skill.url && (
                      <a
                        href={skill.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors text-sm"
                      >
                        <ExternalLink className="h-4 w-4" />
                        {t('skills.view')}
                      </a>
                    )}
                    {skill.repository && (
                      <a
                        href={skill.repository.startsWith('http') ? skill.repository : `https://github.com/${skill.repository}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2 bg-card border rounded-lg hover:bg-accent transition-colors text-sm"
                      >
                        <Github className="h-4 w-4" />
                        GitHub
                      </a>
                    )}
                  </div>
                </div>
                );
              })
            ) : (
              <div className="bg-card border rounded-lg p-12 text-center">
                <div className="text-muted-foreground mb-4">
                  {t('skills.noSkillsFound')}
                </div>
              </div>
            )}
          </div>
        ) : searchMode === 'realtime' && !realtimeResults && !isSearching && !searchQuery ? (
          <div className="bg-card border rounded-lg p-12 text-center">
            <div className="text-muted-foreground mb-4">
              {t('skills.realtimeSearchHint')}
            </div>
          </div>
        ) : (
          <div className="bg-card border rounded-lg p-12 text-center">
            <div className="text-muted-foreground mb-4">
              {searchQuery ? t('skills.noSkillsFound') : t('skills.noSkillsYet')}
            </div>
            {!searchQuery && searchMode === 'local' && (
              <button
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                <Plus className="h-4 w-4" />
                {t('skills.addFirstSkill')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Skill Form Modal */}
      {showAddForm && <SkillForm onClose={() => setShowAddForm(false)} />}
    </div>
  );
}