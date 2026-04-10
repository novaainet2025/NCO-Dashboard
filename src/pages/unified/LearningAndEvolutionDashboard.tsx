import { Brain, History } from 'lucide-react';

import { useState, useEffect } from 'react';
import { HistoryTab } from './tabs/HistoryTab';
import { EvolutionTab } from './tabs/EvolutionTab';
import { InsightsTab } from './tabs/InsightsTab';
import { normalizeAIName } from '@/lib/utils';

import { componentLogger } from '@/lib/logger';
interface HistoryStat {
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  overall_success_rate: number;
  avg_duration_ms: number;
  distinct_task_types: number;
  distinct_ais: number;
  total_strategies: number;
  total_patterns: number;
  earliest_task: number;
  latest_task: number;
}

interface Strategy {
  strategy_id: number;
  task_type: string;
  strategy_description: string;
  success_rate: number;
  usage_count: number;
  last_used: number;
  created_at: number;
}

interface Task {
  task_id: string;
  task_desc: string;
  task_type: string;
  ai_name: string;
  status: string;
  duration_ms: number;
  error_message: string | null;
  timestamp: number;
  fingerprint: string;
}

interface SuccessRate {
  category: string;
  total_tasks: number;
  successful_tasks: number;
  success_rate: number;
  avg_success_duration: number | null;
  avg_failure_duration: number | null;
}

interface KnowledgeEntry {
  key: string;
  type: 'decision' | 'pattern' | 'failure' | 'ai_performance';
  timestamp: number;
  data: any;
}

interface MetricEntry {
  ai_name: string;
  total_tasks: number;
  successful_tasks: number;
  avg_response_time_ms: number;
  success_rate_percent: number;
}

type TabType = 'history' | 'evolution' | 'insights';
type TimeWindow = '1h' | '24h' | '7d' | '30d';
type GroupBy = 'task_type' | 'ai_name';

export function LearningAndEvolutionDashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('history');

  // History tab state
  const [stats, setStats] = useState<HistoryStat | null>(null);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [successRates, setSuccessRates] = useState<SuccessRate[]>([]);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('24h');
  const [groupBy, setGroupBy] = useState<GroupBy>('task_type');

  // Evolution tab state
  const [knowledgeEntries, setKnowledgeEntries] = useState<KnowledgeEntry[]>([]);
  const [metrics, setMetrics] = useState<MetricEntry[]>([]);
  const [autoExecutorStatus, setAutoExecutorStatus] = useState<'running' | 'stopped' | 'unknown'>('unknown');

  const [loading, setLoading] = useState(true);

  // Fetch history data
  const fetchHistoryData = async () => {
    try {
      const [statsRes, strategiesRes, tasksRes, ratesRes] = await Promise.all([
        fetch('/api/history/stats'),
        fetch('/api/history/strategies?limit=10'),
        fetch('/api/history/tasks?limit=20'),
        fetch(`/api/history/success-rate?groupBy=${groupBy}&window=${timeWindow}`)
      ]);

      if (statsRes.ok) {
        const data = await statsRes.json();
        setStats(data);
      }

      if (strategiesRes.ok) {
        const data = await strategiesRes.json();
        setStrategies(data.strategies || []);
      }

      if (tasksRes.ok) {
        const data = await tasksRes.json();
        const tasks = (data.tasks || []).map((task: Task) => ({
          ...task,
          ai_name: normalizeAIName(task.ai_name),
        }));
        setRecentTasks(tasks);
      }

      if (ratesRes.ok) {
        const data = await ratesRes.json();
        const rates = (data.success_rates || []).map((rate: SuccessRate) => ({
          ...rate,
          category:
            groupBy === 'ai_name'
              ? normalizeAIName(rate.category)
              : rate.category,
        }));
        setSuccessRates(rates);
      }
    } catch (error) {
      componentLogger.error('Error fetching history data:', error);
    }
  };

  // Fetch evolution data
  const fetchEvolutionData = async () => {
    try {
      const [knowledgeRes, metricsRes, statusRes] = await Promise.all([
        fetch('/api/self-evolving/knowledge'),
        fetch('/api/self-evolving/metrics'),
        fetch('/api/self-evolving/auto-executor-status')
      ]);

      if (knowledgeRes.ok) {
        const data = await knowledgeRes.json();
        setKnowledgeEntries(data.entries || []);
      }

      if (metricsRes.ok) {
        const data = await metricsRes.json();
        setMetrics(data.metrics || []);
      }

      if (statusRes.ok) {
        const data = await statusRes.json();
        setAutoExecutorStatus(data.status);
      }
    } catch (error) {
      componentLogger.error('Failed to fetch evolution data:', error);
    }
  };

  // Fetch all data
  const fetchData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchHistoryData(),
        fetchEvolutionData(),
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(() => {
    //   fetchHistoryData();
    //   fetchEvolutionData();
    // }, 15000);
    // return () => clearInterval(interval);
  }, [timeWindow, groupBy]);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading learning and evolution data...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Brain className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-bold tracking-tight">Learning & Evolution Dashboard</h2>
        </div>
        <p className="text-muted-foreground">
          Historical learning, knowledge evolution, and strategic insights
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('history')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'history'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            History
          </button>
          <button
            onClick={() => setActiveTab('evolution')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'evolution'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Evolution
          </button>
          <button
            onClick={() => setActiveTab('insights')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'insights'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Insights
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'history' && (
        <HistoryTab
          stats={stats}
          recentTasks={recentTasks}
          successRates={successRates}
          timeWindow={timeWindow}
          groupBy={groupBy}
          onTimeWindowChange={setTimeWindow}
          onGroupByChange={setGroupBy}
        />
      )}

      {activeTab === 'evolution' && (
        <EvolutionTab
          knowledgeEntries={knowledgeEntries}
          metrics={metrics}
          autoExecutorStatus={autoExecutorStatus}
        />
      )}

      {activeTab === 'insights' && (
        <InsightsTab strategies={strategies} />
      )}
    </div>
  );
}

export default LearningAndEvolutionDashboard;
