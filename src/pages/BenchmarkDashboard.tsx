import { Activity, AlertCircle, AlertTriangle, Award, BarChart3, CheckCircle, ChevronRight, Clock, Component, Grid3X3, Info, ListOrdered, Loader2, Play, RefreshCw, Shield, Star, Target, Timer, TrendingUp, Trophy, Users, View, XCircle, Zap } from 'lucide-react';

/**
 * Benchmark Dashboard Page
 *
 * Displays AI provider real-time scoring from actual work.
 * Shows rule compliance (40%) + work quality (60%) scores.
 *
 * Updated: Real-time scoring based on actual AI work - NO Mock Data.
 *
 * @module pages/BenchmarkDashboard
 */

import { useState, useMemo, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import type { AIProvider } from '@/types/ai-provider';
import type {
  BenchmarkCategory,
  BenchmarkMode,
  CollaborationMode,
  LeaderboardEntry,
  CollaborationPairMetrics,
} from '@/lib/benchmark/types';
import {
  useBenchmarkDashboard,
  useBenchmarkTestCases,
  useStartBenchmark,
  useQuickTest,
  formatCategoryName,
  formatCollaborationMode,
  formatProviderName,
  getScoreColor,
  getRankMedal,
  getSynergyColor,
  getTimeSince,
} from '@/hooks/useBenchmark';
import {
  PROVIDER_DETAILS,
  RECOMMENDED_COMBINATIONS,
  type ProviderDetail,
} from '@/lib/benchmark/static-data';
import {
  useRealtimeScores,
  type ProviderRanking,
  type RuleViolation,
  type RecentScore,
} from '@/hooks/useRealtimeScores';

// Lazy load chart components
const LazyRadarChart = lazy(() =>
  import('recharts').then((m) => ({ default: m.RadarChart }))
);
const LazyRadar = lazy(() =>
  import('recharts').then((m) => ({ default: m.Radar }))
);
const LazyPolarGrid = lazy(() =>
  import('recharts').then((m) => ({ default: m.PolarGrid }))
);
const LazyPolarAngleAxis = lazy(() =>
  import('recharts').then((m) => ({ default: m.PolarAngleAxis }))
);
const LazyResponsiveContainer = lazy(() =>
  import('recharts').then((m) => ({ default: m.ResponsiveContainer }))
);

// Loading skeleton
const ChartSkeleton = () => (
  <div className="animate-pulse bg-gray-800/50 rounded-lg h-64 flex items-center justify-center">
    <Activity className="w-8 h-8 text-gray-600 animate-spin" />
  </div>
);

// ============================================================================
// Provider Colors
// ============================================================================

const PROVIDER_COLORS: Record<AIProvider, string> = {
  'claude-code': '#6B46C1',
  gemini: '#4285F4',
  'gemini-api': '#34A853',
  codex: '#00A67E',
  ollama: '#00A0B0',
  copilot: '#7C3AED',
  'cursor-agent': '#F97316',
  aider: '#EC4899',
  opencode: '#06B6D4',
};

// ============================================================================
// Leaderboard Card Component
// ============================================================================

interface LeaderboardCardProps {
  entry: LeaderboardEntry;
  isSelected?: boolean;
  onClick?: () => void;
}

function LeaderboardCard({ entry, isSelected, onClick }: LeaderboardCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      onClick={onClick}
      className={`
        flex items-center gap-4 p-4 rounded-lg cursor-pointer transition-all
        ${isSelected ? 'bg-primary/20 border border-primary' : 'bg-card border border-border hover:bg-accent'}
      `}
    >
      {/* Rank */}
      <div className="text-2xl font-bold w-10 text-center">
        {getRankMedal(entry.overallRank)}
      </div>

      {/* Provider Info */}
      <div className="flex-1">
        <div className="font-semibold text-lg">{formatProviderName(entry.providerId)}</div>
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <span>{entry.totalBenchmarks} tests</span>
          <span className="text-gray-500">•</span>
          <span>{entry.successRate.toFixed(1)}% success</span>
        </div>
      </div>

      {/* Score */}
      <div className="text-right">
        <div
          className="text-2xl font-bold"
          style={{ color: getScoreColor(entry.overallScore) }}
        >
          {entry.overallScore.toFixed(1)}
        </div>
        <div className="text-xs text-muted-foreground">overall score</div>
      </div>

      <ChevronRight className="w-5 h-5 text-muted-foreground" />
    </motion.div>
  );
}

// ============================================================================
// Collaboration Matrix Heatmap Component
// ============================================================================

interface CollaborationMatrixProps {
  pairs: CollaborationPairMetrics[];
  mode: CollaborationMode;
}

function CollaborationMatrixHeatmap({ pairs, mode }: CollaborationMatrixProps) {
  const providers: AIProvider[] = [
    'claude-code',
    'gemini',
    'gemini-api',
    'codex',
    'ollama',
    'copilot',
    'cursor-agent',
    'aider',
    'opencode',
  ];

  // Build matrix data
  const matrix = useMemo(() => {
    const data: Record<string, Record<string, number>> = {};

    for (const p of providers) {
      data[p] = {};
      for (const q of providers) {
        data[p][q] = p === q ? 100 : 0;
      }
    }

    for (const pair of pairs) {
      if (pair.mode === mode) {
        data[pair.providerA][pair.providerB] = pair.synergyScore;
        data[pair.providerB][pair.providerA] = pair.synergyScore;
      }
    }

    return data;
  }, [pairs, mode]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="p-1 text-left w-16"></th>
            {providers.map((p) => (
              <th key={p} className="p-1 text-center w-12">
                <span className="transform -rotate-45 inline-block origin-left whitespace-nowrap">
                  {formatProviderName(p).slice(0, 6)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {providers.map((rowProvider) => (
            <tr key={rowProvider}>
              <td className="p-1 font-medium text-right pr-2">
                {formatProviderName(rowProvider).slice(0, 8)}
              </td>
              {providers.map((colProvider) => {
                const score = matrix[rowProvider]?.[colProvider] ?? 0;
                const isIdentity = rowProvider === colProvider;

                return (
                  <td
                    key={colProvider}
                    className="p-0"
                    title={`${formatProviderName(rowProvider)} + ${formatProviderName(colProvider)}: ${score.toFixed(1)}`}
                  >
                    <div
                      className={`
                        w-10 h-10 flex items-center justify-center text-xs font-medium
                        ${isIdentity ? 'bg-gray-700 text-gray-400' : ''}
                      `}
                      style={!isIdentity ? { backgroundColor: getSynergyColor(score) } : undefined}
                    >
                      {isIdentity ? '-' : score > 0 ? score.toFixed(0) : ''}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============================================================================
// Category Stats Card Component
// ============================================================================

interface CategoryStatsCardProps {
  category: BenchmarkCategory;
  winner: AIProvider | undefined;
  score: number;
  count: number;
}

function CategoryStatsCard({ category, winner, score, count }: CategoryStatsCardProps) {
  return (
    <div className="bg-card border rounded-lg p-4">
      <div className="text-sm text-muted-foreground mb-1">{formatCategoryName(category)}</div>
      {winner ? (
        <>
          <div className="font-semibold">{formatProviderName(winner)}</div>
          <div className="flex items-center gap-2 mt-1">
            <div
              className="text-lg font-bold"
              style={{ color: getScoreColor(score) }}
            >
              {score.toFixed(1)}
            </div>
            <span className="text-xs text-muted-foreground">({count} tests)</span>
          </div>
        </>
      ) : (
        <div className="text-muted-foreground text-sm">No data</div>
      )}
    </div>
  );
}

// ============================================================================
// Quick Test Panel Component
// ============================================================================

function QuickTestPanel() {
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('gemini');
  const [prompt, setPrompt] = useState('');
  const { mutate: runTest, isPending, data: result } = useQuickTest();

  const providers: AIProvider[] = [
    'claude-code',
    'gemini',
    'gemini-api',
    'codex',
    'ollama',
    'copilot',
    'cursor-agent',
    'aider',
    'opencode',
  ];

  const handleRunTest = () => {
    if (!prompt.trim()) return;
    runTest({
      provider: selectedProvider,
      prompt: prompt.trim(),
      category: 'general',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Zap className="h-5 w-5 text-yellow-500" />
        Quick Test
      </h3>

      <div className="space-y-4">
        {/* Provider Selection */}
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">AI Provider</label>
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value as AIProvider)}
            className="w-full px-3 py-2 bg-background border rounded-lg"
          >
            {providers.map((p) => (
              <option key={p} value={p}>
                {formatProviderName(p)}
              </option>
            ))}
          </select>
        </div>

        {/* Prompt Input */}
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">Test Prompt</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Enter a prompt to test..."
            className="w-full px-3 py-2 bg-background border rounded-lg min-h-[80px] resize-none"
          />
        </div>

        {/* Run Button */}
        <button
          onClick={handleRunTest}
          disabled={isPending || !prompt.trim()}
          className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Testing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Run Test
            </>
          )}
        </button>

        {/* Result */}
        {result && (
          <div className={`p-3 rounded-lg ${result.success ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
            {result.success && result.result ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-green-500">
                  <CheckCircle className="w-4 h-4" />
                  <span className="font-medium">Test Completed</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Score:</span>{' '}
                    <span
                      className="font-bold"
                      style={{ color: getScoreColor(result.result.scores.total) }}
                    >
                      {result.result.scores.total.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Latency:</span>{' '}
                    <span className="font-medium">{result.result.latencyMs}ms</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-red-500">
                <XCircle className="w-4 h-4" />
                <span>{result.error || 'Test failed'}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ============================================================================
// Running Benchmark Banner Component
// ============================================================================

interface RunningBenchmarkBannerProps {
  runs: Array<{
    id: string;
    name: string;
    status: string;
    progressPercent: number;
    currentTestCase?: string;
    currentProvider?: string;
  }>;
  onRefresh: () => void;
}

function RunningBenchmarkBanner({ runs, onRefresh }: RunningBenchmarkBannerProps) {
  const runningRuns = runs.filter((r) => r.status === 'running');

  if (runningRuns.length === 0) return null;

  return (
    <div className="mb-6 space-y-3">
      {runningRuns.map((run) => (
        <motion.div
          key={run.id}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
              <div>
                <span className="font-semibold text-blue-400">{run.name}</span>
                <span className="text-muted-foreground ml-2">진행 중</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold text-blue-400">
                {run.progressPercent}%
              </span>
              <button
                onClick={onRefresh}
                className="p-1.5 hover:bg-blue-500/20 rounded transition-colors"
                title="새로고침"
              >
                <RefreshCw className="h-4 w-4 text-blue-400" />
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-2 bg-blue-500/20 rounded-full overflow-hidden mb-2">
            <motion.div
              className="h-full bg-blue-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${run.progressPercent}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>

          {/* Current Task Info */}
          {(run.currentTestCase || run.currentProvider) && (
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              {run.currentTestCase && (
                <span className="flex items-center gap-1">
                  <Target className="h-3.5 w-3.5" />
                  테스트: <code className="text-blue-300">{run.currentTestCase}</code>
                </span>
              )}
              {run.currentProvider && (
                <span className="flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5" />
                  AI: <code className="text-blue-300">{run.currentProvider}</code>
                </span>
              )}
            </div>
          )}
        </motion.div>
      ))}

      {runningRuns.length > 1 && (
        <div className="text-sm text-muted-foreground text-center">
          {runningRuns.length}개의 벤치마크가 병렬로 실행 중
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Recent Runs Panel Component
// ============================================================================

interface RecentRunsPanelProps {
  runs: Array<{
    id: string;
    name: string;
    status: string;
    progressPercent: number;
    currentTestCase?: string;
    currentProvider?: string;
    startedAt?: Date;
    completedAt?: Date;
  }>;
}

function RecentRunsPanel({ runs }: RecentRunsPanelProps) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'running':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'cancelled':
        return <XCircle className="w-4 h-4 text-orange-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <ListOrdered className="h-5 w-5 text-primary" />
        Recent Benchmark Runs
      </h3>

      {runs.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <Timer className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>No benchmark runs yet.</p>
          <p className="text-sm">Start a benchmark to see results here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {runs.map((run) => (
            <div
              key={run.id}
              className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg"
            >
              {getStatusIcon(run.status)}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{run.name}</div>
                <div className="text-xs text-muted-foreground">
                  {run.status === 'running'
                    ? `${run.progressPercent}% complete`
                    : getTimeSince(run.completedAt || run.startedAt)}
                </div>
              </div>
              {run.status === 'running' && (
                <div className="w-20 h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${run.progressPercent}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ============================================================================
// Start Benchmark Panel Component
// ============================================================================

function StartBenchmarkPanel() {
  const { data: testCases, isLoading: loadingTestCases } = useBenchmarkTestCases();
  const { mutate: startBenchmark, isPending } = useStartBenchmark();

  const [selectedProviders, setSelectedProviders] = useState<AIProvider[]>(['gemini', 'claude-code', 'opencode']);
  const [mode, setMode] = useState<BenchmarkMode>('individual');
  const [collaborationMode, setCollaborationMode] = useState<CollaborationMode>('parallel');

  const providers: AIProvider[] = [
    'claude-code',
    'gemini',
    'gemini-api',
    'codex',
    'ollama',
    'copilot',
    'cursor-agent',
    'aider',
    'opencode',
  ];

  const toggleProvider = (provider: AIProvider) => {
    setSelectedProviders((prev) =>
      prev.includes(provider)
        ? prev.filter((p) => p !== provider)
        : [...prev, provider]
    );
  };

  const handleStart = () => {
    if (selectedProviders.length === 0 || !testCases?.length) return;

    startBenchmark({
      name: `Benchmark Run ${new Date().toLocaleDateString()}`,
      testCaseIds: testCases.map((tc) => tc.id),
      providerIds: selectedProviders,
      mode,
      collaborationMode: mode === 'collaboration' ? collaborationMode : undefined,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Play className="h-5 w-5 text-green-500" />
        Start Benchmark
      </h3>

      <div className="space-y-4">
        {/* Provider Selection */}
        <div>
          <label className="text-sm text-muted-foreground mb-2 block">Select AI Providers</label>
          <div className="flex flex-wrap gap-2">
            {providers.map((p) => (
              <button
                key={p}
                onClick={() => toggleProvider(p)}
                className={`
                  px-3 py-1 rounded-full text-sm font-medium transition-all
                  ${selectedProviders.includes(p)
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'}
                `}
              >
                {formatProviderName(p)}
              </button>
            ))}
          </div>
        </div>

        {/* Mode Selection */}
        <div>
          <label className="text-sm text-muted-foreground mb-2 block">Benchmark Mode</label>
          <div className="flex gap-2">
            {(['individual', 'parallel', 'collaboration'] as BenchmarkMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`
                  px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1
                  ${mode === m
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'}
                `}
              >
                {m === 'individual' ? '개별' : m === 'parallel' ? '병렬' : '협업'}
              </button>
            ))}
          </div>
        </div>

        {/* Collaboration Mode (if collaboration selected) */}
        {mode === 'collaboration' && (
          <div>
            <label className="text-sm text-muted-foreground mb-2 block">Collaboration Type</label>
            <div className="flex gap-2">
              {(['parallel', 'discussion', 'consensus'] as CollaborationMode[]).map((cm) => (
                <button
                  key={cm}
                  onClick={() => setCollaborationMode(cm)}
                  className={`
                    px-3 py-1 rounded-lg text-sm font-medium transition-all flex-1
                    ${collaborationMode === cm
                      ? 'bg-blue-500 text-white'
                      : 'bg-muted text-muted-foreground hover:bg-accent'}
                  `}
                >
                  {formatCollaborationMode(cm)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Test Case Count */}
        <div className="text-sm text-muted-foreground">
          {loadingTestCases ? (
            <span>Loading test cases...</span>
          ) : (
            <span>{testCases?.length || 0} test cases available</span>
          )}
        </div>

        {/* Start Button */}
        <button
          onClick={handleStart}
          disabled={isPending || selectedProviders.length === 0 || !testCases?.length}
          className="w-full px-4 py-3 bg-green-500 text-white rounded-lg font-medium flex items-center justify-center gap-2 disabled:opacity-50 hover:bg-green-600 transition-colors"
        >
          {isPending ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Starting...
            </>
          ) : (
            <>
              <Play className="w-5 h-5" />
              Start Full Benchmark
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}

// ============================================================================
// Static Data Banner Component
// ============================================================================

function StaticDataBanner() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg flex items-center gap-3"
    >
      <Activity className="h-5 w-5 text-blue-500" />
      <div>
        <span className="font-medium text-blue-400">정적 데이터 모드</span>
        <span className="text-muted-foreground ml-2">
          API 연결 불가 - AI-SELECTION-CRITERIA.md 기준 데이터 표시 중
        </span>
      </div>
    </motion.div>
  );
}

// ============================================================================
// Provider Detail Panel Component
// ============================================================================

interface ProviderDetailPanelProps {
  provider: ProviderDetail | null;
  onClose: () => void;
}

function ProviderDetailPanel({ provider, onClose }: ProviderDetailPanelProps) {
  if (!provider) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="bg-card border rounded-lg p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold flex items-center gap-2">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold"
            style={{ backgroundColor: `${PROVIDER_COLORS[provider.id]}30` }}
          >
            {getRankMedal(provider.rank)}
          </div>
          {provider.name}
        </h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          ✕
        </button>
      </div>

      <div
        className="text-3xl font-bold mb-4"
        style={{ color: getScoreColor(provider.score) }}
      >
        {provider.score} 점
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-muted/50 rounded p-2 text-center">
          <div className="text-xs text-muted-foreground">속도</div>
          <div className="font-medium">{provider.speedRating}</div>
        </div>
        <div className="bg-muted/50 rounded p-2 text-center">
          <div className="text-xs text-muted-foreground">신뢰도</div>
          <div className="font-medium">{provider.reliabilityRating}</div>
        </div>
        <div className="bg-muted/50 rounded p-2 text-center">
          <div className="text-xs text-muted-foreground">Rate Limit</div>
          <div className="font-medium">{provider.rateLimitRisk}</div>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <div className="text-sm font-medium text-green-400 mb-1">장점</div>
          <ul className="text-sm space-y-1">
            {provider.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle className="w-3 h-3 text-green-500 mt-1 flex-shrink-0" />
                {s}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="text-sm font-medium text-red-400 mb-1">단점</div>
          <ul className="text-sm space-y-1">
            {provider.weaknesses.map((w, i) => (
              <li key={i} className="flex items-start gap-2">
                <XCircle className="w-3 h-3 text-red-500 mt-1 flex-shrink-0" />
                {w}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="text-sm font-medium text-blue-400 mb-1">최적 용도</div>
          <div className="flex flex-wrap gap-1">
            {provider.bestFor.map((b, i) => (
              <span key={i} className="px-2 py-0.5 bg-blue-500/20 text-blue-300 rounded text-xs">
                {b}
              </span>
            ))}
          </div>
        </div>

        {provider.avoidFor.length > 0 && (
          <div>
            <div className="text-sm font-medium text-orange-400 mb-1">피해야 할 작업</div>
            <div className="flex flex-wrap gap-1">
              {provider.avoidFor.map((a, i) => (
                <span key={i} className="px-2 py-0.5 bg-orange-500/20 text-orange-300 rounded text-xs">
                  {a}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ============================================================================
// Recommended Combinations Panel
// ============================================================================

function RecommendedCombinationsPanel() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Users className="h-5 w-5 text-purple-500" />
        추천 조합
      </h3>

      <div className="space-y-4">
        {RECOMMENDED_COMBINATIONS.map((combo, idx) => (
          <div key={idx} className="p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`
                  px-2 py-0.5 rounded text-xs font-medium
                  ${combo.mode === 'parallel' ? 'bg-blue-500/20 text-blue-300' : ''}
                  ${combo.mode === 'discussion' ? 'bg-purple-500/20 text-purple-300' : ''}
                  ${combo.mode === 'consensus' ? 'bg-green-500/20 text-green-300' : ''}
                `}
              >
                {formatCollaborationMode(combo.mode)}
              </span>
              <span className="text-sm font-medium">{combo.useCase}</span>
            </div>
            <div className="flex flex-wrap gap-1 mb-2">
              {combo.providers.map((p, i) => (
                <span key={i} className="px-2 py-0.5 bg-background border rounded text-xs">
                  {formatProviderName(p)}
                </span>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{combo.description}</p>
            <div className="mt-2 text-xs">
              시너지: <span className="font-bold" style={{ color: getScoreColor(combo.synergyScore) }}>
                {combo.synergyScore}
              </span>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// ============================================================================
// Real-Time Scoring Components
// ============================================================================

interface RealtimeScoreLeaderboardProps {
  rankings: ProviderRanking[];
  isLoading: boolean;
  onProviderSelect?: (providerId: AIProvider) => void;
  selectedProvider?: AIProvider | null;
}

function RealtimeScoreLeaderboard({
  rankings,
  isLoading,
  onProviderSelect,
  selectedProvider,
}: RealtimeScoreLeaderboardProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (rankings.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p>No real-time scores yet.</p>
        <p className="text-sm">Execute AI tasks to see live rankings.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rankings.map((ranking) => (
        <motion.div
          key={ranking.providerId}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          onClick={() => onProviderSelect?.(ranking.providerId)}
          className={`
            flex items-center gap-4 p-4 rounded-lg cursor-pointer transition-all
            ${selectedProvider === ranking.providerId
              ? 'bg-primary/20 border border-primary'
              : 'bg-card border border-border hover:bg-accent'}
          `}
        >
          {/* Rank */}
          <div className="text-2xl font-bold w-10 text-center">
            {getRankMedal(ranking.rank)}
          </div>

          {/* Provider Info */}
          <div className="flex-1">
            <div className="font-semibold text-lg">{formatProviderName(ranking.providerId)}</div>
            <div className="text-sm text-muted-foreground flex items-center gap-2">
              <span>{ranking.totalWorks} works</span>
              <span className="text-gray-500">•</span>
              <span>{ranking.successRate.toFixed(1)}% success</span>
              {ranking.violations24h > 0 && (
                <>
                  <span className="text-gray-500">•</span>
                  <span className="text-orange-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {ranking.violations24h} violations
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Scores */}
          <div className="text-right space-y-1">
            <div
              className="text-2xl font-bold"
              style={{ color: getScoreColor(ranking.avgTotalScore) }}
            >
              {ranking.avgTotalScore.toFixed(1)}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Shield className="w-3 h-3" />
                {ranking.avgRuleScore.toFixed(0)}
              </span>
              <span className="flex items-center gap-1">
                <Star className="w-3 h-3" />
                {ranking.avgQualityScore.toFixed(0)}
              </span>
            </div>
          </div>

          <ChevronRight className="w-5 h-5 text-muted-foreground" />
        </motion.div>
      ))}
    </div>
  );
}

interface ViolationsListProps {
  violations: RuleViolation[];
  isLoading: boolean;
  limit?: number;
}

function ViolationsList({ violations, isLoading, limit = 5 }: ViolationsListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  const displayViolations = violations.slice(0, limit);

  if (displayViolations.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <CheckCircle className="h-10 w-10 mx-auto mb-2 text-green-500" />
        <p className="text-sm">No rule violations detected.</p>
        <p className="text-xs">All AI work complies with NCO rules.</p>
      </div>
    );
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'medium':
        return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      default:
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    }
  };

  return (
    <div className="space-y-2">
      {displayViolations.map((violation) => (
        <div
          key={violation.id}
          className={`p-3 rounded-lg border ${getSeverityColor(violation.severity)}`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              <span className="font-medium text-sm">{violation.violationType}</span>
            </div>
            <span className="text-xs">{formatProviderName(violation.providerId)}</span>
          </div>
          <p className="text-xs mt-1 opacity-80">{violation.description}</p>
        </div>
      ))}
      {violations.length > limit && (
        <div className="text-xs text-muted-foreground text-center">
          +{violations.length - limit} more violations
        </div>
      )}
    </div>
  );
}

interface RecentScoresListProps {
  scores: RecentScore[];
  isLoading: boolean;
  limit?: number;
}

function RecentScoresList({ scores, isLoading, limit = 10 }: RecentScoresListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-10 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  const displayScores = scores.slice(0, limit);

  if (displayScores.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Clock className="h-10 w-10 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No recent scores.</p>
        <p className="text-xs">AI work scores will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {displayScores.map((score) => (
        <div
          key={score.id}
          className="flex items-center gap-3 p-2 bg-muted/50 rounded-lg"
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold"
            style={{
              backgroundColor: `${PROVIDER_COLORS[score.providerId] || '#6B46C1'}20`,
            }}
          >
            {score.totalScore}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">{formatProviderName(score.providerId)}</span>
              <span className="text-xs px-1.5 py-0.5 bg-background rounded text-muted-foreground">
                {score.workType}
              </span>
            </div>
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <span>Rules: {score.ruleScore}</span>
              <span>Quality: {score.qualityScore}</span>
              {score.violations.length > 0 && (
                <span className="text-orange-400">{score.violations.length} violations</span>
              )}
            </div>
          </div>
          <div className="text-xs text-muted-foreground">
            {getTimeSince(score.timestamp)}
          </div>
        </div>
      ))}
    </div>
  );
}

interface RealtimeScoringStatsProps {
  stats: {
    totalScores: number;
    avgTotalScore: number;
    avgRuleScore: number;
    avgQualityScore: number;
    totalViolations: number;
    last24hScores: number;
  } | null;
  isLoading: boolean;
}

function RealtimeScoringStats({ stats, isLoading }: RealtimeScoringStatsProps) {
  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  const avgScore = stats.avgTotalScore ?? 0;
  const totalScores = stats.totalScores ?? 0;
  const last24h = stats.last24hScores ?? 0;
  const violations = stats.totalViolations ?? 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div className="bg-card border rounded-lg p-4 text-center">
        <div className="text-3xl font-bold" style={{ color: getScoreColor(avgScore) }}>
          {avgScore.toFixed(1)}
        </div>
        <div className="text-xs text-muted-foreground">Average Score</div>
      </div>
      <div className="bg-card border rounded-lg p-4 text-center">
        <div className="text-3xl font-bold text-blue-400">{totalScores}</div>
        <div className="text-xs text-muted-foreground">Total Works</div>
      </div>
      <div className="bg-card border rounded-lg p-4 text-center">
        <div className="text-3xl font-bold text-green-400">{last24h}</div>
        <div className="text-xs text-muted-foreground">Last 24h</div>
      </div>
      <div className="bg-card border rounded-lg p-4 text-center">
        <div className="text-3xl font-bold text-orange-400">{violations}</div>
        <div className="text-xs text-muted-foreground">Violations</div>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function BenchmarkDashboard() {
  const [selectedProvider, setSelectedProvider] = useState<AIProvider | null>(null);
  const [collaborationTab, setCollaborationTab] = useState<CollaborationMode>('parallel');
  const [viewMode, setViewMode] = useState<'realtime' | 'benchmark'>('realtime');

  // Real-time scoring data
  const {
    leaderboard: realtimeLeaderboard,
    violations,
    stats: realtimeStats,
    recentScores,
    isLoading: realtimeLoading,
    error: realtimeError,
    refresh: refreshRealtime,
  } = useRealtimeScores({ refreshInterval: 30000 });

  // Legacy benchmark data
  const {
    leaderboard,
    collaborationMatrix,
    categoryStats,
    recentRuns,
    isLoading,
    isError,
    isUsingStaticData,
    refetchAll,
  } = useBenchmarkDashboard();

  // Get selected provider details
  const selectedProviderDetail = selectedProvider
    ? PROVIDER_DETAILS.find((p) => p.id === selectedProvider) ?? null
    : null;

  const handleRefresh = () => {
    if (viewMode === 'realtime') {
      refreshRealtime();
    } else {
      refetchAll();
    }
  };

  const currentLoading = viewMode === 'realtime' ? realtimeLoading : isLoading;
  const currentError = viewMode === 'realtime' ? realtimeError : isError;

  // Top 3 providers for summary cards
  const topProviders = useMemo(() => {
    return leaderboard.slice(0, 3);
  }, [leaderboard]);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Trophy className="h-8 w-8 text-yellow-500" />
              AI {viewMode === 'realtime' ? 'Real-Time Scoring' : 'Benchmark'} Dashboard
            </h1>
            <p className="text-muted-foreground mt-1">
              {viewMode === 'realtime'
                ? 'Live AI work scoring - Rules (40%) + Quality (60%)'
                : 'AI 성능 비교 및 협업 호환성 분석'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex bg-muted rounded-lg p-1">
              <button
                onClick={() => setViewMode('realtime')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  viewMode === 'realtime'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Activity className="h-4 w-4 inline mr-1" />
                Real-Time
              </button>
              <button
                onClick={() => setViewMode('benchmark')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  viewMode === 'benchmark'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <BarChart3 className="h-4 w-4 inline mr-1" />
                Benchmark
              </button>
            </div>
            <button
              onClick={handleRefresh}
              disabled={currentLoading}
              className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${currentLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Error State */}
        {currentError && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-500" />
            <span className="text-red-500">
              Failed to load {viewMode === 'realtime' ? 'scoring' : 'benchmark'} data. Please try again.
            </span>
          </div>
        )}

        {/* Real-Time Scoring View */}
        {viewMode === 'realtime' && (
          <>
            {/* Real-Time Stats */}
            <div className="mb-8">
              <RealtimeScoringStats stats={realtimeStats} isLoading={realtimeLoading} />
            </div>

            {/* Main Grid - Real-Time */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Leaderboard */}
              <div className="lg:col-span-2 space-y-6">
                {/* Real-Time Leaderboard */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border rounded-lg p-6"
                >
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Award className="h-5 w-5 text-yellow-500" />
                    Live AI Leaderboard
                    <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-400 rounded-full ml-2">
                      LIVE
                    </span>
                  </h2>
                  <RealtimeScoreLeaderboard
                    rankings={realtimeLeaderboard}
                    isLoading={realtimeLoading}
                    onProviderSelect={setSelectedProvider}
                    selectedProvider={selectedProvider}
                  />
                </motion.div>

                {/* Recent Scores */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border rounded-lg p-6"
                >
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Clock className="h-5 w-5 text-blue-500" />
                    Recent Work Scores
                  </h2>
                  <RecentScoresList scores={recentScores} isLoading={realtimeLoading} />
                </motion.div>
              </div>

              {/* Right Column: Violations & Info */}
              <div className="space-y-6">
                {/* Provider Detail Panel (when selected) */}
                {selectedProviderDetail && (
                  <ProviderDetailPanel
                    provider={selectedProviderDetail}
                    onClose={() => setSelectedProvider(null)}
                  />
                )}

                {/* Rule Violations */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border rounded-lg p-6"
                >
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    Rule Violations
                  </h3>
                  <ViolationsList violations={violations} isLoading={realtimeLoading} />
                </motion.div>

                {/* Scoring Info Card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border rounded-lg p-6"
                >
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Shield className="h-5 w-5 text-purple-500" />
                    Scoring Formula
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between p-2 bg-muted/50 rounded">
                      <span className="text-muted-foreground">Rule Compliance</span>
                      <span className="font-bold text-blue-400">40%</span>
                    </div>
                    <ul className="text-xs text-muted-foreground pl-4 space-y-1">
                      <li>• Title format (PREFIX-NUMBER): 25pts</li>
                      <li>• Valid workspace: 25pts</li>
                      <li>• AI assigned: 25pts</li>
                      <li>• Status transitions: 15pts</li>
                      <li>• AI selection match: 10pts</li>
                    </ul>
                    <div className="flex items-center justify-between p-2 bg-muted/50 rounded">
                      <span className="text-muted-foreground">Work Quality</span>
                      <span className="font-bold text-green-400">60%</span>
                    </div>
                    <ul className="text-xs text-muted-foreground pl-4 space-y-1">
                      <li>• Quality: 30%</li>
                      <li>• Accuracy: 20%</li>
                      <li>• Completeness: 20%</li>
                      <li>• Format: 10%</li>
                      <li>• Speed: 20%</li>
                    </ul>
                  </div>
                </motion.div>

                {/* Recommended Combinations */}
                <RecommendedCombinationsPanel />
              </div>
            </div>
          </>
        )}

        {/* Legacy Benchmark View */}
        {viewMode === 'benchmark' && (
          <>
            {/* Static Data Banner */}
            {isUsingStaticData && <StaticDataBanner />}

            {/* Running Benchmark Banner */}
            {!isUsingStaticData && (
              <RunningBenchmarkBanner
                runs={recentRuns as RunningBenchmarkBannerProps['runs']}
                onRefresh={refetchAll}
              />
            )}

            {/* Top 3 Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {topProviders.map((entry, index) => (
            <motion.div
              key={entry.providerId}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-card border rounded-lg p-6 flex items-center gap-4"
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold"
                style={{ backgroundColor: `${PROVIDER_COLORS[entry.providerId]}20` }}
              >
                {getRankMedal(entry.overallRank)}
              </div>
              <div>
                <div className="font-semibold text-lg">{formatProviderName(entry.providerId)}</div>
                <div
                  className="text-2xl font-bold"
                  style={{ color: getScoreColor(entry.overallScore) }}
                >
                  {entry.overallScore.toFixed(1)}
                </div>
                <div className="text-xs text-muted-foreground">
                  Best: {entry.bestCategory || 'N/A'}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Leaderboard */}
          <div className="lg:col-span-2 space-y-6">
            {/* Leaderboard Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border rounded-lg p-6"
            >
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Award className="h-5 w-5 text-yellow-500" />
                AI Leaderboard
              </h2>

              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Trophy className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No benchmark results yet.</p>
                  <p className="text-sm">Run benchmarks to see rankings.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {leaderboard.map((entry) => (
                    <LeaderboardCard
                      key={entry.providerId}
                      entry={entry}
                      isSelected={selectedProvider === entry.providerId}
                      onClick={() => setSelectedProvider(
                        selectedProvider === entry.providerId ? null : entry.providerId
                      )}
                    />
                  ))}
                </div>
              )}
            </motion.div>

            {/* Category Performance */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border rounded-lg p-6"
            >
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-500" />
                Category Winners
              </h2>

              {isLoading || !categoryStats ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {(Object.entries(categoryStats) as [BenchmarkCategory, { provider: AIProvider; score: number; count: number }][]).map(
                    ([category, data]) => (
                      <CategoryStatsCard
                        key={category}
                        category={category as BenchmarkCategory}
                        winner={data?.provider}
                        score={data?.score || 0}
                        count={data?.count || 0}
                      />
                    )
                  )}
                </div>
              )}
            </motion.div>

            {/* Collaboration Matrix */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border rounded-lg p-6"
            >
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Grid3X3 className="h-5 w-5 text-purple-500" />
                Collaboration Synergy Matrix
              </h2>

              {/* Mode Tabs */}
              <div className="flex gap-2 mb-4">
                {(['parallel', 'discussion', 'consensus'] as CollaborationMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setCollaborationTab(m)}
                    className={`
                      px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${collaborationTab === m
                        ? 'bg-purple-500 text-white'
                        : 'bg-muted text-muted-foreground hover:bg-accent'}
                    `}
                  >
                    {formatCollaborationMode(m)}
                  </button>
                ))}
              </div>

              {isLoading || !collaborationMatrix?.pairs ? (
                <div className="h-64 bg-muted animate-pulse rounded-lg" />
              ) : collaborationMatrix.pairs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No collaboration data yet.</p>
                  <p className="text-sm">Run collaboration benchmarks to see synergy scores.</p>
                </div>
              ) : (
                <CollaborationMatrixHeatmap
                  pairs={collaborationMatrix.pairs}
                  mode={collaborationTab}
                />
              )}

              {/* Best Pairs */}
              {collaborationMatrix?.bestPairs && (
                <div className="mt-4 pt-4 border-t">
                  <div className="text-sm text-muted-foreground mb-2">Best Pairs:</div>
                  <div className="flex flex-wrap gap-4">
                    {Object.entries(collaborationMatrix.bestPairs).map(([mode, pair]) =>
                      pair ? (
                        <div key={mode} className="text-sm">
                          <span className="font-medium">{formatCollaborationMode(mode as CollaborationMode)}:</span>{' '}
                          {formatProviderName(pair[0])} + {formatProviderName(pair[1])}
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </div>

          {/* Right Column: Provider Details & Recommendations */}
          <div className="space-y-6">
            {/* Provider Detail Panel (when selected) */}
            {selectedProviderDetail && (
              <ProviderDetailPanel
                provider={selectedProviderDetail}
                onClose={() => setSelectedProvider(null)}
              />
            )}

            {/* Recommended Combinations */}
            <RecommendedCombinationsPanel />

            {/* Test Panels (only when API is available) */}
            {!isUsingStaticData && (
              <>
                <StartBenchmarkPanel />
                <QuickTestPanel />
              </>
            )}

            {/* Recent Runs (only when API is available) */}
            {!isUsingStaticData && recentRuns.length > 0 && (
              <RecentRunsPanel runs={recentRuns as RecentRunsPanelProps['runs']} />
            )}
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}

export default BenchmarkDashboard;
