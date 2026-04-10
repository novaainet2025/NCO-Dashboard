import { Activity, Shield } from 'lucide-react';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { HealthStatusTab } from './tabs/HealthStatusTab';
import { RecoveryActionsTab } from './tabs/RecoveryActionsTab';
import { AlertsTab } from './tabs/AlertsTab';
import { HealthcareDashboard } from '@/components/monitoring/health';
import { getAIDisplayName } from '@/lib/utils';

import { componentLogger } from '@/lib/logger';
interface AIHealthStatus {
  failure_probability: number;
  suggested_action: string;
  status: 'healthy' | 'warning' | 'critical' | 'error';
  is_throttled: boolean;
  is_avoided: boolean;
  last_restart: string | null;
  error?: string;
}

interface DaemonHeartbeat {
  last_beat?: string;
  age_seconds?: number;
  status: 'healthy' | 'stale' | 'not_running' | 'error' | 'unknown';
  message?: string;
}

interface HealthStatusResponse {
  timestamp: string;
  daemon_heartbeat: DaemonHeartbeat;
  ais: Record<string, AIHealthStatus>;
}

interface Alert {
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  ai: string;
  message: string;
  daemon?: string;
  source?: string;
}

interface RecoveryStat {
  ai_name: string;
  total_failures: number;
  successful_recoveries: number;
  success_rate: number;
  avg_recovery_time_ms: number;
  distinct_errors: number;
}

interface TimelineEntry {
  timestamp: number;
  time: string;
  task_id: string;
  ai_name: string;
  error_type: string;
  recovery_success: boolean;
  recovery_time_ms: number;
  delegated_to: string | null;
  task_complexity: string;
}

interface CircuitBreakerStatus {
  status: string;
  healthy: boolean;
  failure_count: number;
  last_failure: string | null;
  state_color: string;
}

interface HealthStatus {
  overall_status: 'healthy' | 'warning' | 'critical' | 'degraded';
  health_percentage: number;
  healthy_ais: number;
  total_ais: number;
  circuit_breakers: Record<string, CircuitBreakerStatus>;
  global_circuit_breaker: {
    status: string;
    failure_count: number;
    healthy: boolean;
  };
  recent_failures: {
    count: number;
    period: string;
  };
}

type TabType = 'health' | 'recovery' | 'alerts' | 'auto-healthcare';
type TimeWindow = '1h' | '24h' | '7d' | '30d';

export function HealthAndRecoveryDashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('health');
  const [healthStatus, setHealthStatus] = useState<HealthStatusResponse | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [stats, setStats] = useState<RecoveryStat[]>([]);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [reliability, setReliability] = useState<Record<string, number>>({});
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('24h');
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState<Record<string, boolean>>({});

  const toNumber = (value: unknown, fallback = 0): number => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
  };

  const parseStatsResponse = (data: unknown): RecoveryStat[] => {
    if (!data || typeof data !== 'object') {
      return [];
    }
    const payload = data as Record<string, unknown>;
    if (Array.isArray(payload.stats)) {
      return payload.stats as RecoveryStat[];
    }
    if (payload.by_ai && typeof payload.by_ai === 'object') {
      const byAI = payload.by_ai as Record<string, unknown>;
      return Object.entries(byAI).map(([ai, rawValue]) => {
        const value = (typeof rawValue === 'object' && rawValue !== null)
          ? (rawValue as Record<string, unknown>)
          : {};
        const successful = toNumber(value.successful);
        const failed = toNumber(value.failed);
        return {
          ai_name: ai,
          total_failures: failed,
          successful_recoveries: successful,
          success_rate: toNumber(value.success_rate),
          avg_recovery_time_ms: toNumber(value.avg_recovery_time_ms),
          distinct_errors: toNumber(value.distinct_errors)
        };
      });
    }
    return [];
  };

  const parseTimelineResponse = (data: unknown): TimelineEntry[] => {
    if (!data || typeof data !== 'object') {
      return [];
    }
    const payload = data as Record<string, unknown>;
    if (Array.isArray(payload.timeline)) {
      return payload.timeline as TimelineEntry[];
    }
    if (Array.isArray(payload.events)) {
      return payload.events as TimelineEntry[];
    }
    return [];
  };

  const parseReliabilityResponse = (data: unknown): Record<string, number> => {
    if (!data || typeof data !== 'object') {
      return {};
    }
    const payload = data as Record<string, unknown>;
    const entries = Array.isArray(payload.scores)
      ? (payload.scores as Array<Record<string, unknown>>)
      : Array.isArray(payload.reliability)
        ? (payload.reliability as Array<Record<string, unknown>>)
        : [];
    return entries.reduce<Record<string, number>>((acc, item) => {
      const ai = (item.ai ?? item.ai_name) as string | undefined;
      if (ai) {
        const score = item.score ?? item.reliability_score;
        acc[ai] = toNumber(score);
      }
      return acc;
    }, {});
  };

  const fetchHealthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/health/status');
      if (res.ok) {
        const data = await res.json();
        setHealthStatus(data);
      }
    } catch (error) {
      componentLogger.error('Error fetching health status:', error);
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/health/alerts?limit=20');
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts);
      }
    } catch (error) {
      componentLogger.error('Error fetching alerts:', error);
    }
  }, []);

  const fetchRecoveryData = useCallback(async () => {
    try {
      const [statsRes, timelineRes, reliabilityRes, healthRes] = await Promise.all([
        fetch(`/api/recovery/stats?window=${timeWindow}`),
        fetch(`/api/recovery/timeline?window=${timeWindow}&limit=20`),
        fetch(`/api/recovery/reliability?window=${timeWindow}`),
        fetch('/api/recovery/health')
      ]);

      if (statsRes.ok) {
        const data = await statsRes.json();
        setStats(parseStatsResponse(data));
      }

      if (timelineRes.ok) {
        const data = await timelineRes.json();
        setTimeline(parseTimelineResponse(data));
      }

      if (reliabilityRes.ok) {
        const data = await reliabilityRes.json();
        setReliability(parseReliabilityResponse(data));
      }

      if (healthRes.ok) {
        const data = await healthRes.json();
        setHealth(data);
      }
    } catch (error) {
      componentLogger.error('Error fetching recovery data:', error);
    }
  }, [timeWindow]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchHealthStatus(),
        fetchAlerts(),
        fetchRecoveryData(),
      ]);
    } finally {
      setLoading(false);
    }
  }, [fetchHealthStatus, fetchAlerts, fetchRecoveryData]);

  useEffect(() => {
    fetchData();
    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(() => {
    //   fetchHealthStatus();
    //   fetchAlerts();
    //   fetchRecoveryData();
    // }, 5000);
    // return () => clearInterval(interval);
  }, [fetchData, fetchHealthStatus, fetchAlerts, fetchRecoveryData]);

  const handleRestart = async (aiName: string) => {
    const displayName = getAIDisplayName(aiName);
    if (!confirm(`Are you sure you want to restart ${displayName}?`)) return;

    setActionInProgress(prev => ({ ...prev, [aiName]: true }));
    try {
      const res = await fetch('/api/health/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai: aiName })
      });
      if (res.ok) {
        alert(`${displayName} restart initiated successfully`);
        await fetchHealthStatus();
      } else {
        const error = await res.json();
        alert(`Failed to restart ${displayName}: ${error.error || 'Unknown error'}`);
      }
    } catch (error) {
      componentLogger.error('Error restarting AI:', error);
      alert(`Error restarting ${displayName}`);
    } finally {
      setActionInProgress(prev => ({ ...prev, [aiName]: false }));
    }
  };

  const handleThrottle = async (aiName: string) => {
    const displayName = getAIDisplayName(aiName);
    const duration = prompt('Enter throttle duration in seconds (60-1800):', '300');
    if (!duration) return;

    const durationNum = parseInt(duration);
    if (isNaN(durationNum) || durationNum < 60 || durationNum > 1800) {
      alert('Invalid duration. Must be between 60 and 1800 seconds.');
      return;
    }

    setActionInProgress(prev => ({ ...prev, [aiName]: true }));
    try {
      const res = await fetch(`/api/health/throttle/${aiName}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration: durationNum })
      });
      if (res.ok) {
        alert(`${displayName} throttled for ${durationNum} seconds`);
        await fetchHealthStatus();
      } else {
        const error = await res.json();
        alert(`Failed to throttle ${displayName}: ${error.error}`);
      }
    } catch (error) {
      componentLogger.error('Error throttling AI:', error);
      alert(`Error throttling ${displayName}`);
    } finally {
      setActionInProgress(prev => ({ ...prev, [aiName]: false }));
    }
  };

  const handleUnthrottle = async (aiName: string) => {
    const displayName = getAIDisplayName(aiName);
    setActionInProgress(prev => ({ ...prev, [aiName]: true }));
    try {
      const res = await fetch(`/api/health/throttle/${aiName}`, { method: 'DELETE' });
      if (res.ok) {
        alert(`${displayName} throttle removed`);
        await fetchHealthStatus();
      } else {
        const error = await res.json();
        alert(`Failed to remove throttle for ${displayName}: ${error.error}`);
      }
    } catch (error) {
      componentLogger.error('Error removing throttle:', error);
      alert(`Error removing throttle`);
    } finally {
      setActionInProgress(prev => ({ ...prev, [aiName]: false }));
    }
  };

  if (loading && !healthStatus) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading health and recovery data...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Activity className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-bold tracking-tight">Health & Recovery Dashboard</h2>
        </div>
        <p className="text-muted-foreground">
          Unified health monitoring, recovery analytics, and alert management
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('health')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'health'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            System Health
          </button>
          <button
            onClick={() => setActiveTab('recovery')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'recovery'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Recovery Actions
          </button>
          <button
            onClick={() => setActiveTab('alerts')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'alerts'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Alerts
          </button>
          <button
            onClick={() => setActiveTab('auto-healthcare')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-1.5 ${
              activeTab === 'auto-healthcare'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <Shield className="h-4 w-4" />
            Auto Healthcare
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-600 dark:text-green-400 font-semibold">
              New
            </span>
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'health' && (
        <HealthStatusTab
          healthStatus={healthStatus}
          actionInProgress={actionInProgress}
          onRestart={handleRestart}
          onThrottle={handleThrottle}
          onUnthrottle={handleUnthrottle}
        />
      )}

      {activeTab === 'recovery' && (
        <RecoveryActionsTab
          stats={stats}
          timeline={timeline}
          reliability={reliability}
          health={health}
          timeWindow={timeWindow}
          onTimeWindowChange={setTimeWindow}
        />
      )}

      {activeTab === 'alerts' && (
        <AlertsTab alerts={alerts} />
      )}

      {activeTab === 'auto-healthcare' && (
        <HealthcareDashboard />
      )}
    </div>
  );
}

export default HealthAndRecoveryDashboard;
