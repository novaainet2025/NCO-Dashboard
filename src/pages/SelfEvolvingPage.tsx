import { Activity, AlertCircle, Brain, CheckCircle, Clock, Database, TrendingUp, Zap } from 'lucide-react';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';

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

export function SelfEvolvingPage() {
  const { t } = useTranslation();
  const [knowledgeEntries, setKnowledgeEntries] = useState<KnowledgeEntry[]>([]);
  const [metrics, setMetrics] = useState<MetricEntry[]>([]);
  const [autoExecutorStatus, setAutoExecutorStatus] = useState<'running' | 'stopped' | 'unknown'>('unknown');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'knowledge' | 'metrics' | 'auto-executor'>('knowledge');

  useEffect(() => {
    fetchData();
    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(fetchData, 5000);
    // return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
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

      setLoading(false);
    } catch (error) {
      // [REMOVED] console.error('Failed to fetch self-evolving data:', error);
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'decision':
        return <Brain className="h-4 w-4" />;
      case 'pattern':
        return <TrendingUp className="h-4 w-4" />;
      case 'failure':
        return <AlertCircle className="h-4 w-4" />;
      case 'ai_performance':
        return <Activity className="h-4 w-4" />;
      default:
        return <Database className="h-4 w-4" />;
    }
  };

  const getTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'decision':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'pattern':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'failure':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'ai_performance':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('selfEvolving.loadingData')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight dark:text-foreground flex items-center gap-2">
          <Brain className="h-8 w-8" />
          {t('selfEvolving.title')}
        </h2>
        <p className="text-muted-foreground mt-1">
          {t('selfEvolving.subtitle')}
        </p>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Auto-Executor Status */}
        <div className="bg-card rounded-lg border p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{t('selfEvolving.autoExecutor')}</p>
              <h3 className="text-2xl font-bold mt-1">
                {autoExecutorStatus === 'running' ? (
                  <span className="text-green-600 dark:text-green-400 flex items-center gap-2">
                    <CheckCircle className="h-6 w-6" />
                    {t('selfEvolving.status.running')}
                  </span>
                ) : autoExecutorStatus === 'stopped' ? (
                  <span className="text-red-600 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle className="h-6 w-6" />
                    {t('selfEvolving.status.stopped')}
                  </span>
                ) : (
                  <span className="text-gray-600 dark:text-gray-400">{t('selfEvolving.status.unknown')}</span>
                )}
              </h3>
            </div>
            <Zap className="h-8 w-8 text-yellow-500" />
          </div>
        </div>

        {/* Knowledge Entries */}
        <div className="bg-card rounded-lg border p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{t('selfEvolving.knowledgeEntries')}</p>
              <h3 className="text-2xl font-bold mt-1">{knowledgeEntries.length}</h3>
            </div>
            <Database className="h-8 w-8 text-blue-500" />
          </div>
        </div>

        {/* AI Metrics */}
        <div className="bg-card rounded-lg border p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{t('selfEvolving.trackedAIs')}</p>
              <h3 className="text-2xl font-bold mt-1">{metrics.length}</h3>
            </div>
            <Activity className="h-8 w-8 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('knowledge')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'knowledge'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4" />
              {t('selfEvolving.tab.knowledgeBase')}
            </div>
          </button>
          <button
            onClick={() => setActiveTab('metrics')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'metrics'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              {t('selfEvolving.tab.performanceMetrics')}
            </div>
          </button>
          <button
            onClick={() => setActiveTab('auto-executor')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'auto-executor'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              {t('selfEvolving.tab.autoExecutor')}
            </div>
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'knowledge' && (
        <div className="bg-card rounded-lg border">
          <div className="p-6">
            <h3 className="text-xl font-semibold mb-4">{t('selfEvolving.knowledgeEntries')}</h3>
            {knowledgeEntries.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">{t('selfEvolving.noKnowledgeEntries')}</p>
            ) : (
              <div className="space-y-3">
                {knowledgeEntries.slice(0, 50).map((entry, index) => (
                  <div
                    key={`${entry.key}-${index}`}
                    className="border border-border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {getTypeIcon(entry.type)}
                        <span className={`px-2 py-1 rounded text-xs font-medium ${getTypeBadgeColor(entry.type)}`}>
                          {entry.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatTimestamp(entry.timestamp)}
                      </div>
                    </div>
                    <div className="text-sm">
                      <p className="font-mono text-xs text-muted-foreground mb-2">{entry.key}</p>
                      <pre className="bg-muted p-2 rounded text-xs overflow-x-auto">
                        {JSON.stringify(entry.data, null, 2)}
                      </pre>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'metrics' && (
        <div className="bg-card rounded-lg border">
          <div className="p-6">
            <h3 className="text-xl font-semibold mb-4">{t('selfEvolving.aiPerformanceMetrics')}</h3>
            {metrics.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">{t('selfEvolving.noMetrics')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 font-medium">{t('selfEvolving.aiName')}</th>
                      <th className="text-right py-3 px-4 font-medium">{t('selfEvolving.totalTasks')}</th>
                      <th className="text-right py-3 px-4 font-medium">{t('selfEvolving.successRate')}</th>
                      <th className="text-right py-3 px-4 font-medium">{t('selfEvolving.avgResponseTime')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((metric, index) => (
                      <tr key={`${metric.ai_name}-${index}`} className="border-b border-border hover:bg-accent/50">
                        <td className="py-3 px-4 font-medium">{metric.ai_name}</td>
                        <td className="py-3 px-4 text-right">{metric.total_tasks}</td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${
                              metric.success_rate_percent >= 90
                                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                                : metric.success_rate_percent >= 70
                                ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
                                : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                            }`}
                          >
                            {metric.success_rate_percent.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-muted-foreground">
                          {metric.avg_response_time_ms.toFixed(0)}ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'auto-executor' && (
        <div className="bg-card rounded-lg border">
          <div className="p-6">
            <h3 className="text-xl font-semibold mb-4">{t('selfEvolving.autoExecutorStatus')}</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div>
                  <p className="font-medium">{t('common.status')}</p>
                  <p className="text-sm text-muted-foreground">{t('selfEvolving.currentDaemonStatus')}</p>
                </div>
                <div>
                  {autoExecutorStatus === 'running' ? (
                    <span className="flex items-center gap-2 text-green-600 dark:text-green-400">
                      <CheckCircle className="h-5 w-5" />
                      {t('selfEvolving.status.running')}
                    </span>
                  ) : autoExecutorStatus === 'stopped' ? (
                    <span className="flex items-center gap-2 text-red-600 dark:text-red-400">
                      <AlertCircle className="h-5 w-5" />
                      {t('selfEvolving.status.stopped')}
                    </span>
                  ) : (
                    <span className="text-gray-600 dark:text-gray-400">{t('selfEvolving.status.unknown')}</span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-muted rounded-lg">
                <p className="font-medium mb-2">{t('selfEvolving.aboutAutoExecutor')}</p>
                <p className="text-sm text-muted-foreground">
                  {t('selfEvolving.autoExecutorDescription')}
                </p>
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  <li>• {t('selfEvolving.feature.pollingInterval')}</li>
                  <li>• {t('selfEvolving.feature.aiSelection')}</li>
                  <li>• {t('selfEvolving.feature.knowledgeBased')}</li>
                  <li>• {t('selfEvolving.feature.selfHealing')}</li>
                </ul>
              </div>

              <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg">
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">{t('selfEvolving.quickStart')}</p>
                <code className="text-xs text-blue-800 dark:text-blue-200 block bg-blue-100 dark:bg-blue-900 p-2 rounded">
                  /opt/neural-cli-orchestrator/auto-executor-daemon.sh start
                </code>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
