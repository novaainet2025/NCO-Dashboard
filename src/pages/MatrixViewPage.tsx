import { Activity, CheckCircle, Clock, Cpu, Grid3X3, Grid3x3, RefreshCw, XCircle } from 'lucide-react';

import React, { useState, useEffect, useMemo } from 'react';
import { useAIProviders, AI_PROVIDER_EVENTS } from '@/context/AIProviderContext';
import { useTranslation } from '@/lib/i18n';
import { AI_PROVIDER_SHORT_NAMES, type AIProvider } from '@/types/ai-provider';

interface QueueMetrics {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

interface ProviderData {
  name: string;
  shortName: string;
  metrics: QueueMetrics | null;
  status: 'online' | 'offline' | 'error';
  color: string;
}

// Default provider config (fallback) - uses centralized short names
const DEFAULT_AI_PROVIDERS = [
  { name: 'gemini', shortName: AI_PROVIDER_SHORT_NAMES['gemini'], color: 'purple' },
  { name: 'gemini-api', shortName: AI_PROVIDER_SHORT_NAMES['gemini-api'], color: 'teal' },
  { name: 'ollama', shortName: AI_PROVIDER_SHORT_NAMES['ollama'], color: 'green' },
  { name: 'copilot', shortName: AI_PROVIDER_SHORT_NAMES['copilot'], color: 'pink' },
  { name: 'codex', shortName: AI_PROVIDER_SHORT_NAMES['codex'], color: 'blue' },
  { name: 'claude-code', shortName: AI_PROVIDER_SHORT_NAMES['claude-code'], color: 'orange' },
  { name: 'cursor-agent', shortName: AI_PROVIDER_SHORT_NAMES['cursor-agent'], color: 'cyan' },
  { name: 'aider', shortName: AI_PROVIDER_SHORT_NAMES['aider'], color: 'amber' },
  { name: 'opencode', shortName: AI_PROVIDER_SHORT_NAMES['opencode'], color: 'violet' },
];

// Color mapping for provider colors from context
const COLOR_MAP: Record<string, string> = {
  'bg-blue-500': 'purple',
  'bg-green-500': 'green',
  'bg-purple-500': 'purple',
  'bg-orange-500': 'orange',
  'bg-gray-500': 'pink',
  'bg-cyan-500': 'cyan',
};

export const MatrixViewPage: React.FC = () => {
  const { t } = useTranslation();
  const [providers, setProviders] = useState<ProviderData[]>([]);
  const [ncoHealth, setNcoHealth] = useState<{ status: string; version: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Get enabled providers from context
  const { enabledProviders: contextProviders, isProviderEnabled } = useAIProviders();

  // Build AI_PROVIDERS list from context (only enabled providers)
  const AI_PROVIDERS = useMemo(() => {
    if (contextProviders.length === 0) {
      return DEFAULT_AI_PROVIDERS;
    }

    return contextProviders.map(cp => {
      const defaultProvider = DEFAULT_AI_PROVIDERS.find(dp => dp.name === cp.id || dp.name === cp.name);
      const colorKey = cp.color || 'bg-gray-500';
      const mappedColor = COLOR_MAP[colorKey] || 'blue';

      return {
        name: cp.id || cp.name,
        // Use centralized short names, fallback to provider lookup
        shortName: defaultProvider?.shortName || AI_PROVIDER_SHORT_NAMES[cp.name as AIProvider] || cp.name.substring(0, 3),
        color: mappedColor,
      };
    });
  }, [contextProviders]);

  // Fetch NCO health
  const fetchHealth = async () => {
    try {
      const response = await fetch('/health');
      if (response.ok) {
        const data = await response.json();
        setNcoHealth(data);
      }
    } catch (err) {
      // [REMOVED] console.error('Health check failed:', err);
    }
  };

  // Fetch all provider metrics (parallel) - only for enabled providers
  const fetchProviderMetrics = async () => {
    const results = await Promise.all(
      AI_PROVIDERS.map(async (provider) => {
        try {
          const response = await fetch(`/api/queues/${provider.name}`);
          if (response.ok) {
            const metrics = await response.json();
            return { ...provider, metrics, status: 'online' as const };
          }
          return { ...provider, metrics: null, status: 'error' as const };
        } catch {
          return { ...provider, metrics: null, status: 'offline' as const };
        }
      })
    );

    setProviders(results);
    setLastUpdated(new Date());
    setError(null);
  };

  // Initial load and refetch when AI_PROVIDERS changes
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchHealth(), fetchProviderMetrics()]);
      setLoading(false);
    };

    loadData();
  }, [AI_PROVIDERS.length]); // Refetch when enabled providers change

  // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
  // useEffect(() => {
  //   if (!autoRefresh) return;
  //   const interval = setInterval(() => {
  //     fetchProviderMetrics();
  //     fetchHealth();
  //   }, 10000);
  //   return () => clearInterval(interval);
  // }, [autoRefresh]);

  // Calculate totals
  const totals = providers.reduce(
    (acc, p) => {
      if (p.metrics) {
        acc.waiting += p.metrics.waiting;
        acc.active += p.metrics.active;
        acc.completed += p.metrics.completed;
        acc.failed += p.metrics.failed;
        acc.delayed += p.metrics.delayed;
      }
      return acc;
    },
    { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 }
  );

  const onlineCount = providers.filter((p) => p.status === 'online').length;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'offline':
        return <XCircle className="w-5 h-5 text-gray-400" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-yellow-500" />;
    }
  };

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; border: string; text: string }> = {
      purple: {
        bg: 'bg-purple-50 dark:bg-purple-900/30',
        border: 'border-purple-200 dark:border-purple-700',
        text: 'text-purple-700 dark:text-purple-300',
      },
      green: {
        bg: 'bg-green-50 dark:bg-green-900/30',
        border: 'border-green-200 dark:border-green-700',
        text: 'text-green-700 dark:text-green-300',
      },
      pink: {
        bg: 'bg-pink-50 dark:bg-pink-900/30',
        border: 'border-pink-200 dark:border-pink-700',
        text: 'text-pink-700 dark:text-pink-300',
      },
      blue: {
        bg: 'bg-blue-50 dark:bg-blue-900/30',
        border: 'border-blue-200 dark:border-blue-700',
        text: 'text-blue-700 dark:text-blue-300',
      },
      orange: {
        bg: 'bg-orange-50 dark:bg-orange-900/30',
        border: 'border-orange-200 dark:border-orange-700',
        text: 'text-orange-700 dark:text-orange-300',
      },
      cyan: {
        bg: 'bg-cyan-50 dark:bg-cyan-900/30',
        border: 'border-cyan-200 dark:border-cyan-700',
        text: 'text-cyan-700 dark:text-cyan-300',
      },
    };
    return colors[color] || colors.blue;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">
            {t('matrix.title')}
          </h2>
          <p className="text-muted-foreground mt-1">
            {t('matrix.subtitle')}
            {lastUpdated && (
              <span className="ml-2 text-xs">
                ({t('matrix.updated')}: {lastUpdated.toLocaleTimeString()})
              </span>
            )}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              fetchProviderMetrics();
              fetchHealth();
            }}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-gray-100 dark:hover:bg-card disabled:opacity-50"
            title={t('matrix.refreshData')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {t('common.refresh')}
          </button>

          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-4 py-2 border rounded-md ${
              autoRefresh
                ? 'bg-blue-50 dark:bg-blue-900 text-blue-700 dark:text-blue-200'
                : 'hover:bg-gray-100 dark:hover:bg-card'
            }`}
            title={autoRefresh ? t('matrix.disableAutoRefresh') : t('matrix.enableAutoRefresh')}
          >
            {autoRefresh ? t('matrix.autoOn') : t('matrix.autoOff')}
          </button>
        </div>
      </div>

      {/* NCO Status Banner */}
      <div
        className={`p-4 rounded-lg border ${
          ncoHealth?.status === 'healthy'
            ? 'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-700'
            : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Cpu
              className={`w-6 h-6 ${
                ncoHealth?.status === 'healthy' ? 'text-green-600' : 'text-red-600'
              }`}
            />
            <div>
              <p className="font-semibold dark:text-white">
                {t('matrix.ncoEngine')}: {ncoHealth?.status === 'healthy' ? t('common.online') : t('common.offline')}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {t('matrix.version')}: {ncoHealth?.version || t('matrix.unknown')} | {t('matrix.providersOnline')}: {onlineCount}/
                {AI_PROVIDERS.length}
              </p>
            </div>
          </div>
          <div className="flex gap-4 text-sm">
            <div className="text-center">
              <p className="text-2xl font-bold text-orange-600">{totals.active}</p>
              <p className="text-gray-500">{t('matrix.active')}</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-600">{totals.waiting}</p>
              <p className="text-gray-500">{t('matrix.waiting')}</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{totals.completed}</p>
              <p className="text-gray-500">{t('matrix.completed')}</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600">{totals.failed}</p>
              <p className="text-gray-500">{t('matrix.failed')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-md dark:bg-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="text-center py-12">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-2 text-muted-foreground">{t('matrix.loadingData')}</p>
        </div>
      )}

      {/* Provider Grid */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {providers.map((provider) => {
            const colorClasses = getColorClasses(provider.color);

            return (
              <div
                key={provider.name}
                className={`rounded-lg border-2 p-4 ${colorClasses.bg} ${colorClasses.border}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(provider.status)}
                    <h3 className={`text-lg font-bold ${colorClasses.text}`}>{provider.name}</h3>
                  </div>
                  <span
                    className={`px-2 py-1 rounded text-xs font-semibold ${
                      provider.status === 'online'
                        ? 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100'
                        : provider.status === 'offline'
                          ? 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100'
                    }`}
                  >
                    {provider.status.toUpperCase()}
                  </span>
                </div>

                {provider.metrics ? (
                  <div className="grid grid-cols-5 gap-2 text-center">
                    <div className="p-2 bg-white/50 dark:bg-black/20 rounded">
                      <p className="text-xs text-gray-500 dark:text-gray-400">{t('matrix.wait')}</p>
                      <p className="text-lg font-bold text-yellow-600">{provider.metrics.waiting}</p>
                    </div>
                    <div className="p-2 bg-white/50 dark:bg-black/20 rounded">
                      <p className="text-xs text-gray-500 dark:text-gray-400">{t('matrix.active')}</p>
                      <p className="text-lg font-bold text-orange-600">{provider.metrics.active}</p>
                    </div>
                    <div className="p-2 bg-white/50 dark:bg-black/20 rounded">
                      <p className="text-xs text-gray-500 dark:text-gray-400">{t('matrix.done')}</p>
                      <p className="text-lg font-bold text-green-600">
                        {provider.metrics.completed}
                      </p>
                    </div>
                    <div className="p-2 bg-white/50 dark:bg-black/20 rounded">
                      <p className="text-xs text-gray-500 dark:text-gray-400">{t('matrix.fail')}</p>
                      <p className="text-lg font-bold text-red-600">{provider.metrics.failed}</p>
                    </div>
                    <div className="p-2 bg-white/50 dark:bg-black/20 rounded">
                      <p className="text-xs text-gray-500 dark:text-gray-400">{t('matrix.delay')}</p>
                      <p className="text-lg font-bold text-purple-600">{provider.metrics.delayed}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-gray-500">
                    <XCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>{t('matrix.noData')}</p>
                  </div>
                )}

                {/* Activity Bar */}
                {provider.metrics && (
                  <div className="mt-4">
                    <div className="flex h-2 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700">
                      {provider.metrics.active > 0 && (
                        <div
                          className="bg-orange-500"
                          style={{
                            width: `${(provider.metrics.active / Math.max(provider.metrics.completed + provider.metrics.active + provider.metrics.waiting, 1)) * 100}%`,
                          }}
                        />
                      )}
                      {provider.metrics.waiting > 0 && (
                        <div
                          className="bg-yellow-500"
                          style={{
                            width: `${(provider.metrics.waiting / Math.max(provider.metrics.completed + provider.metrics.active + provider.metrics.waiting, 1)) * 100}%`,
                          }}
                        />
                      )}
                      {provider.metrics.completed > 0 && (
                        <div
                          className="bg-green-500"
                          style={{
                            width: `${(provider.metrics.completed / Math.max(provider.metrics.completed + provider.metrics.active + provider.metrics.waiting, 1)) * 100}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Matrix Table */}
      {!loading && providers.length > 0 && (
        <div className="bg-card rounded-lg border dark:border-border overflow-hidden">
          <div className="p-4 border-b dark:border-border">
            <h3 className="font-semibold flex items-center gap-2">
              <Grid3x3 className="w-5 h-5" />
              {t('matrix.metricsMatrix')}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-card">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    {t('matrix.provider')}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    {t('common.status')}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-yellow-600 uppercase">
                    {t('matrix.waiting')}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-orange-600 uppercase">
                    {t('matrix.active')}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-green-600 uppercase">
                    {t('matrix.completed')}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-red-600 uppercase">
                    {t('matrix.failed')}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-purple-600 uppercase">
                    {t('matrix.delayed')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {providers.map((provider) => (
                  <tr key={provider.name} className="hover:bg-gray-50 dark:hover:bg-card">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Activity className={`w-4 h-4 text-${provider.color}-500`} />
                        <span className="font-medium dark:text-white">{provider.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">{getStatusIcon(provider.status)}</td>
                    <td className="px-4 py-3 text-center font-mono">
                      {provider.metrics?.waiting ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-center font-mono">
                      {provider.metrics?.active ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-center font-mono">
                      {provider.metrics?.completed ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-center font-mono">
                      {provider.metrics?.failed ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-center font-mono">
                      {provider.metrics?.delayed ?? '-'}
                    </td>
                  </tr>
                ))}
                {/* Totals Row */}
                <tr className="bg-gray-100 dark:bg-card font-bold">
                  <td className="px-4 py-3">{t('matrix.total')}</td>
                  <td className="px-4 py-3 text-center">
                    {onlineCount}/{AI_PROVIDERS.length}
                  </td>
                  <td className="px-4 py-3 text-center text-yellow-600">{totals.waiting}</td>
                  <td className="px-4 py-3 text-center text-orange-600">{totals.active}</td>
                  <td className="px-4 py-3 text-center text-green-600">{totals.completed}</td>
                  <td className="px-4 py-3 text-center text-red-600">{totals.failed}</td>
                  <td className="px-4 py-3 text-center text-purple-600">{totals.delayed}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="bg-card rounded-lg border dark:border-border p-4">
        <h3 className="font-semibold mb-3">{t('matrix.legend')}</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-yellow-500 rounded"></div>
            <span>{t('matrix.legend.waiting')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-orange-500 rounded"></div>
            <span>{t('matrix.legend.active')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500 rounded"></div>
            <span>{t('matrix.legend.completed')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-red-500 rounded"></div>
            <span>{t('matrix.legend.failed')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-purple-500 rounded"></div>
            <span>{t('matrix.legend.delayed')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MatrixViewPage;
