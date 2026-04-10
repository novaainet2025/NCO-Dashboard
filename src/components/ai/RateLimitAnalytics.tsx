/**
 * Rate Limit Analytics Component
 *
 * Comprehensive analytics dashboard for rate limit events
 * Shows timeline, provider comparison, peak times, and usage suggestions
 *
 * @module components/ai/RateLimitAnalytics
 * @version 1.0.0
 */

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useRateLimitHistory } from '@/hooks/useRateLimitHistory';
import { Clock, TrendingUp, AlertTriangle, Download, Trash2, RefreshCw } from 'lucide-react';
import type { AIProvider } from '@/lib/nco-client';
import { useTranslation } from '@/lib/i18n';

/**
 * AI Provider colors for charts
 */
const PROVIDER_COLORS: Record<AIProvider, string> = {
  gemini: '#4285F4',
  'gemini-api': '#34A853',
  codex: '#00D9FF',
  ollama: '#000000',
  'claude-code': '#D97757',
  'cursor-agent': '#000000',
  copilot: '#00D9FF',
  aider: '#6366F1',
  opencode: '#06B6D4',
};

const AI_PROVIDER_DISPLAY_NAMES: Record<AIProvider, string> = {
  gemini: 'Gemini',
  'gemini-api': 'Gemini API',
  codex: 'Codex',
  ollama: 'Ollama',
  'claude-code': 'Claude Code',
  'cursor-agent': 'Cursor Agent',
  copilot: 'Copilot',
  aider: 'Aider',
  opencode: 'OpenCode',
};

/**
 * Tooltip component with dark mode support
 */
interface TooltipPayload {
  color?: string;
  name?: string;
  value: number;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly TooltipPayload[];
  label?: string;
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-card border border-border rounded-md p-3 shadow-lg">
      {label && <p className="text-foreground font-medium mb-2">{label}</p>}
      {payload.map((entry: TooltipPayload, index: number) => (
        <div key={`item-${index}`} className="flex items-center gap-2 text-sm">
          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: entry.color }} />
          <span className="text-foreground">
            {entry.name}: <span className="font-semibold">{entry.value}</span>
          </span>
        </div>
      ))}
    </div>
  );
};

/**
 * Time range selector
 */
interface TimeRangeSelectorProps {
  value: number;
  onChange: (hours: number) => void;
}

function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  const { t } = useTranslation();
  const ranges = [
    { label: t('rateLimit.timeRange.24h'), hours: 24 },
    { label: t('rateLimit.timeRange.7d'), hours: 24 * 7 },
    { label: t('rateLimit.timeRange.30d'), hours: 24 * 30 },
  ];

  return (
    <div className="flex gap-2">
      {ranges.map((range) => (
        <button
          key={range.hours}
          onClick={() => onChange(range.hours)}
          className={`px-3 py-1 text-sm rounded-md transition-colors ${
            value === range.hours
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >
          {range.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Rate Limit Timeline Chart
 */
function RateLimitTimeline({ timelineData }: { timelineData: Array<{ time: string; count: number }> }) {
  const { t } = useTranslation();

  return (
    <div className="bg-card border rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">{t('rateLimit.timeline.title')}</h3>
      </div>

      {timelineData.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <div className="text-center">
            <p className="text-lg mb-2">{t('rateLimit.timeline.noData')}</p>
            <p className="text-sm">{t('rateLimit.timeline.noDataDesc')}</p>
          </div>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={timelineData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="time" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Line type="monotone" dataKey="count" stroke="#ef4444" name={t('rateLimit.chart.rateLimits')} strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

/**
 * Provider Comparison Chart
 */
function ProviderComparisonChart({
  providerStats,
}: {
  providerStats: Array<{ provider: AIProvider; rateLimitCount: number; averageCooldownTime: number }>;
}) {
  const { t } = useTranslation();

  const chartData = useMemo(() => {
    return providerStats
      .filter((stat) => stat.rateLimitCount > 0)
      .map((stat) => ({
        name: AI_PROVIDER_DISPLAY_NAMES[stat.provider],
        [t('rateLimit.chart.rateLimits')]: stat.rateLimitCount,
        [t('rateLimit.chart.avgCooldown')]: Math.round(stat.averageCooldownTime / 1000 / 60),
        provider: stat.provider,
      }));
  }, [providerStats, t]);

  return (
    <div className="bg-card border rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">{t('rateLimit.provider.title')}</h3>
      </div>

      {chartData.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <div className="text-center">
            <p className="text-lg mb-2">{t('rateLimit.provider.noData')}</p>
            <p className="text-sm">{t('rateLimit.provider.noDataDesc')}</p>
          </div>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="name" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar dataKey={t('rateLimit.chart.rateLimits')} fill="#ef4444" />
            <Bar dataKey={t('rateLimit.chart.avgCooldown')} fill="#f59e0b" />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

/**
 * Peak Usage Times Chart
 */
function PeakUsageTimesChart({ peakUsageTimes }: { peakUsageTimes: Array<{ hour: number; rateLimitCount: number }> }) {
  const { t } = useTranslation();

  const chartData = useMemo(() => {
    return peakUsageTimes
      .map((peak) => ({
        hour: `${peak.hour}:00`,
        count: peak.rateLimitCount,
      }))
      .filter((item) => item.count > 0);
  }, [peakUsageTimes]);

  const maxCount = Math.max(...chartData.map((d) => d.count), 1);

  return (
    <div className="bg-card border rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">{t('rateLimit.peakTimes.title')}</h3>
      </div>

      {chartData.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <div className="text-center">
            <p className="text-lg mb-2">{t('rateLimit.peakTimes.noData')}</p>
            <p className="text-sm">{t('rateLimit.peakTimes.noDataDesc')}</p>
          </div>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="hour" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar dataKey="count" fill="#3b82f6" name={t('rateLimit.chart.rateLimits')}>
              {chartData.map((entry, index) => {
                const intensity = entry.count / maxCount;
                const color = `hsl(${220 - intensity * 40}, 70%, ${60 - intensity * 20}%)`;
                return <Cell key={`cell-${index}`} fill={color} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

/**
 * Usage Pattern Suggestions
 */
function UsagePatternSuggestions({ suggestions }: { suggestions: string[] }) {
  const { t } = useTranslation();

  return (
    <div className="bg-card border rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="w-5 h-5 text-yellow-500" />
        <h3 className="text-lg font-semibold">{t('rateLimit.suggestions.title')}</h3>
      </div>

      <div className="space-y-3">
        {suggestions.map((suggestion, index) => (
          <div key={index} className="flex gap-3 p-3 bg-muted/50 rounded-md">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
              {index + 1}
            </div>
            <p className="text-sm text-foreground">{suggestion}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Statistics Summary Cards
 */
function StatsSummary({
  totalEvents,
  totalProviders,
  avgCooldown,
  last24h,
}: {
  totalEvents: number;
  totalProviders: number;
  avgCooldown: number;
  last24h: number;
}) {
  const { t } = useTranslation();

  const stats = [
    { label: t('rateLimit.stats.total'), value: totalEvents.toString(), color: 'text-red-500' },
    { label: t('rateLimit.stats.providersAffected'), value: totalProviders.toString(), color: 'text-blue-500' },
    { label: t('rateLimit.stats.avgCooldown'), value: `${avgCooldown.toFixed(1)}m`, color: 'text-yellow-500' },
    { label: t('rateLimit.stats.last24h'), value: last24h.toString(), color: 'text-purple-500' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-card border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
          <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
        </div>
      ))}
    </div>
  );
}

/**
 * Main Rate Limit Analytics Component
 */
export function RateLimitAnalytics() {
  const { t } = useTranslation();
  const {
    filteredHistory,
    providerStats,
    peakUsageTimes,
    suggestions,
    timelineData,
    timeRangeHours,
    setTimeRangeHours,
    clearHistory,
    exportHistory,
    refresh,
  } = useRateLimitHistory({ autoListen: true });

  // Calculate summary stats
  const totalEvents = filteredHistory.length;
  const totalProviders = providerStats.filter((s) => s.rateLimitCount > 0).length;
  const avgCooldown =
    totalEvents > 0
      ? filteredHistory.reduce((sum, e) => sum + e.cooldownMs, 0) / totalEvents / 1000 / 60
      : 0;
  const last24h = filteredHistory.filter((e) => Date.now() - e.timestamp < 24 * 60 * 60 * 1000).length;

  // Handle export
  const handleExport = () => {
    const json = exportHistory();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rate-limit-history-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handle clear
  const handleClear = () => {
    if (confirm(t('rateLimit.confirmClear'))) {
      clearHistory();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">{t('rateLimit.title')}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {t('rateLimit.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <TimeRangeSelector value={timeRangeHours} onChange={setTimeRangeHours} />
          <button
            onClick={refresh}
            className="p-2 rounded-md bg-muted hover:bg-muted/80 transition-colors"
            title={t('common.refresh')}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={handleExport}
            className="p-2 rounded-md bg-muted hover:bg-muted/80 transition-colors"
            title={t('rateLimit.exportHistory')}
            disabled={totalEvents === 0}
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={handleClear}
            className="p-2 rounded-md bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"
            title={t('rateLimit.clearHistory')}
            disabled={totalEvents === 0}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <StatsSummary totalEvents={totalEvents} totalProviders={totalProviders} avgCooldown={avgCooldown} last24h={last24h} />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RateLimitTimeline timelineData={timelineData} />
        <ProviderComparisonChart providerStats={providerStats} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PeakUsageTimesChart peakUsageTimes={peakUsageTimes} />
        <UsagePatternSuggestions suggestions={suggestions} />
      </div>

      {/* Empty State */}
      {totalEvents === 0 && (
        <div className="bg-card border rounded-lg p-12 text-center">
          <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">{t('rateLimit.empty.title')}</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            {t('rateLimit.empty.description')}
          </p>
        </div>
      )}
    </div>
  );
}
