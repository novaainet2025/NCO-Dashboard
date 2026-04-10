import { AlertCircle, Check, Download, GitFork, Loader2, Search, Star, Users } from 'lucide-react';

import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';

interface Skill {
  name: string;
  description: string;
  category: string;
  source: string;
  repository: string;
  stars?: number;
  forks?: number;
  downloads?: number;
  installed?: boolean;
  accessible: boolean;
}

interface ProgressData {
  current: number;
  total: number;
  percentage: number;
}

interface SSEEventData {
  query?: string;
  timestamp?: number;
  skill?: Skill;
  count?: number;
  current?: number;
  total?: number;
  percentage?: number;
  source?: string;
  success?: boolean;
  message?: string;
  code?: number;
}

export default function StreamingMarketplacePage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [progress, setProgress] = useState<ProgressData>({ current: 0, total: 0, percentage: 0 });
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [fetchedCounts, setFetchedCounts] = useState({ claudemarketplaces: 0, claudecode: 0 });
  const [totalUnique, setTotalUnique] = useState(0);
  const [filtered, setFiltered] = useState(0);
  const [installingSKills, setInstallingSkills] = useState<Set<string>>(new Set());
  const eventSourceRef = useRef<EventSource | null>(null);

  const startSearch = () => {
    if (!query.trim() && query !== '') return;

    // Reset state
    setSkills([]);
    setProgress({ current: 0, total: 0, percentage: 0 });
    setStatus(t('common.loading'));
    setError('');
    setFetchedCounts({ claudemarketplaces: 0, claudecode: 0 });
    setTotalUnique(0);
    setFiltered(0);
    setSearching(true);

    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    // Create new SSE connection
    const url = `/api/skills/marketplace/stream?q=${encodeURIComponent(query)}`;
    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.addEventListener('start', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setStatus(t('streamingMarketplace.searchingFor', { query: data.query || '' }));
    });

    eventSource.addEventListener('fetched', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setFetchedCounts(prev => ({
        ...prev,
        [data.source!]: data.count!
      }));
      setStatus(t('streamingMarketplace.fetchedFrom', { count: data.count || 0, source: data.source || '' }));
    });

    eventSource.addEventListener('total', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setTotalUnique(data.count!);
      setStatus(t('streamingMarketplace.foundUnique', { count: data.count || 0 }));
    });

    eventSource.addEventListener('progress', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setProgress({
        current: data.current!,
        total: data.total!,
        percentage: data.percentage!
      });
      setStatus(t('streamingMarketplace.enriching', { current: data.current || 0, total: data.total || 0 }));
    });

    eventSource.addEventListener('filtered', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setFiltered(data.count!);
      setStatus(t('streamingMarketplace.filtered', { count: data.count || 0 }));
    });

    eventSource.addEventListener('skill', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setSkills(prev => [...prev, data.skill!]);
    });

    eventSource.addEventListener('complete', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setStatus(t('streamingMarketplace.searchComplete', { total: data.total || 0 }));
    });

    eventSource.addEventListener('done', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setSearching(false);
      setStatus(data.success ? t('streamingMarketplace.searchSuccess') : t('streamingMarketplace.searchFailed'));
      eventSource.close();
    });

    eventSource.addEventListener('error', (event: MessageEvent) => {
      const data: SSEEventData = JSON.parse(event.data);
      setError(data.message || t('streamingMarketplace.errorOccurred'));
      setSearching(false);
      setStatus('');
      eventSource.close();
    });

    eventSource.onerror = () => {
      setError(t('streamingMarketplace.connectionLost'));
      setSearching(false);
      eventSource.close();
    };
  };

  const stopSearch = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setSearching(false);
    setStatus(t('streamingMarketplace.searchCancelled'));
  };

  const installSkill = async (skill: Skill) => {
    setInstallingSkills(prev => new Set(prev).add(skill.name));

    try {
      const response = await fetch('/api/skills/marketplace/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: skill.name,
          source: skill.source,
          repository: skill.repository
        })
      });

      const result = await response.json();

      if (result.success) {
        // Update skill's installed status in real-time
        setSkills(prevSkills =>
          prevSkills.map(s =>
            s.name === skill.name
              ? { ...s, installed: true }
              : s
          )
        );
        alert(t('streamingMarketplace.installSuccess', { name: skill.name }));
      } else {
        alert(t('streamingMarketplace.installFailed', { error: result.error || result.message }));
      }
    } catch (err) {
      alert(t('streamingMarketplace.installError', { error: String(err) }));
    } finally {
      setInstallingSkills(prev => {
        const next = new Set(prev);
        next.delete(skill.name);
        return next;
      });
    }
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {t('streamingMarketplace.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t('streamingMarketplace.subtitle')}
          </p>
        </div>

        {/* Search Box */}
        <div className="bg-white dark:bg-card rounded-lg shadow-md p-6 mb-6">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !searching && startSearch()}
                placeholder={t('streamingMarketplace.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-border rounded-lg
                         bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                         focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={searching}
              />
            </div>
            {searching ? (
              <button
                onClick={stopSearch}
                className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg
                         transition-colors duration-200 flex items-center gap-2"
              >
                <AlertCircle size={20} />
                {t('streamingMarketplace.stop')}
              </button>
            ) : (
              <button
                onClick={startSearch}
                disabled={searching}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg
                         transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed
                         flex items-center gap-2"
              >
                <Search size={20} />
                {t('common.search')}
              </button>
            )}
          </div>

          {/* Status and Progress */}
          {(searching || status) && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400 mb-2">
                <span>{status}</span>
                {progress.total > 0 && (
                  <span>{progress.percentage}% ({progress.current}/{progress.total})</span>
                )}
              </div>
              {progress.total > 0 && (
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress.percentage}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Stats */}
          {(fetchedCounts.claudemarketplaces > 0 || fetchedCounts.claudecode > 0) && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg">
                <div className="text-blue-600 dark:text-blue-400 font-medium">{t('streamingMarketplace.claudeMarketplaces')}</div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{fetchedCounts.claudemarketplaces}</div>
              </div>
              <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg">
                <div className="text-green-600 dark:text-green-400 font-medium">{t('streamingMarketplace.claudeCode')}</div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{fetchedCounts.claudecode}</div>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg">
                <div className="text-purple-600 dark:text-purple-400 font-medium">{t('streamingMarketplace.unique')}</div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{totalUnique}</div>
              </div>
              <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg">
                <div className="text-yellow-600 dark:text-yellow-400 font-medium">{t('streamingMarketplace.accessible')}</div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{totalUnique - filtered}</div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex items-center gap-2 text-red-800 dark:text-red-200">
                <AlertCircle size={20} />
                <span className="font-medium">{t('common.error')}:</span>
                <span>{error}</span>
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        <div className="bg-white dark:bg-card rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
            {t('streamingMarketplace.results')} {skills.length > 0 && `(${skills.length})`}
          </h2>

          {skills.length === 0 && !searching && !error && (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <Search size={48} className="mx-auto mb-4 opacity-50" />
              <p>{t('streamingMarketplace.emptyState')}</p>
            </div>
          )}

          {skills.length === 0 && searching && (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <Loader2 size={48} className="mx-auto mb-4 animate-spin" />
              <p>{t('streamingMarketplace.searching')}</p>
            </div>
          )}

          <div className="space-y-4">
            {skills.map((skill, index) => (
              <div
                key={`${skill.repository}-${index}`}
                className="border border-gray-200 dark:border-border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                      {skill.name}
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">
                      {skill.description}
                    </p>
                    <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                      <span className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded">
                        {skill.category}
                      </span>
                      <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                        {skill.source}
                      </span>
                      {skill.installed && (
                        <span className="flex items-center gap-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded font-medium">
                          <Check size={14} />
                          {t('marketplace.installed')}
                        </span>
                      )}
                    </div>
                    <div className="mt-2">
                      <a
                        href={skill.repository}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
                      >
                        {skill.repository}
                      </a>
                    </div>
                  </div>
                  <button
                    onClick={() => installSkill(skill)}
                    disabled={installingSKills.has(skill.name) || skill.installed}
                    className={`ml-4 px-4 py-2 rounded-lg transition-colors duration-200 flex items-center gap-2 whitespace-nowrap ${
                      skill.installed
                        ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 cursor-not-allowed'
                        : installingSKills.has(skill.name)
                        ? 'bg-gray-400 text-white cursor-not-allowed opacity-50'
                        : 'bg-green-600 hover:bg-green-700 text-white'
                    }`}
                  >
                    {skill.installed ? (
                      <>
                        <Check size={16} />
                        {t('marketplace.installed')}
                      </>
                    ) : installingSKills.has(skill.name) ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        {t('streamingMarketplace.installing')}
                      </>
                    ) : (
                      <>
                        <Download size={16} />
                        {t('marketplace.install')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
