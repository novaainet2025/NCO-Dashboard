import React, { useState, useEffect, useCallback } from 'react';
import { Activity, CheckCircle2, XCircle, Clock, AlertTriangle, Eye, Filter } from 'lucide-react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { EventDetailModal, type EventDetail } from '@/components/monitoring/EventDetailModal';

interface QueueStatus {
  length: number;
  status: 'idle' | 'active' | 'busy' | 'overloaded';
}

interface QueueSummary {
  total_queued: number;
  queues: Record<string, QueueStatus>;
  health: string;
  timestamp: string;
}

interface MonitoringStatus {
  autoRecoveryRunning: boolean;
  lastHeartbeat?: string;
  queueSummary: QueueSummary | null;
}

export const EventsTab: React.FC = () => {
  const [monitoringStatus, setMonitoringStatus] = useState<MonitoringStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<EventDetail[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventDetail | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [daemonFilter, setDaemonFilter] = useState<string>('all');
  const [timeRangeFilter, setTimeRangeFilter] = useState<string>('all');

  const eventStats = React.useMemo(() => {
    const stats: Record<string, number> = {};
    events.forEach(event => {
      stats[event.type] = (stats[event.type] || 0) + 1;
    });
    return stats;
  }, [events]);

  const fetchMonitoringStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/monitor/status');
      if (res.ok) {
        const data = await res.json();
        setMonitoringStatus({
          autoRecoveryRunning: data.autoRecoveryRunning ?? false,
          lastHeartbeat: data.lastHeartbeat,
          queueSummary: data.queueSummary
        });
        setError(null);
      } else {
        setMonitoringStatus({
          autoRecoveryRunning: false,
          lastHeartbeat: undefined,
          queueSummary: null
        });
      }
    } catch (err) {
      console.error('Error fetching monitoring status:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch monitoring status');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    setEventsLoading(true);
    try {
      const params = new URLSearchParams();
      if (eventTypeFilter && eventTypeFilter !== 'all') params.append('type', eventTypeFilter);
      if (daemonFilter && daemonFilter !== 'all') params.append('daemon', daemonFilter);
      if (timeRangeFilter && timeRangeFilter !== 'all') params.append('timeRange', timeRangeFilter);
      params.append('limit', '100');

      const res = await fetch(`/api/monitor/events?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      } else {
        setEvents([]);
      }
    } catch (err) {
      console.error('Error fetching events:', err);
      setEvents([]);
    } finally {
      setEventsLoading(false);
    }
  }, [eventTypeFilter, daemonFilter, timeRangeFilter]);

  useEffect(() => {
    // Initial fetch
    fetchMonitoringStatus();
    fetchEvents();

    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(() => {
    //   fetchMonitoringStatus();
    //   fetchEvents();
    // }, 10000);
    // return () => clearInterval(interval);
  }, [fetchMonitoringStatus, fetchEvents]);

  const getHealthColor = (health: string) => {
    switch (health) {
      case 'critical': return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      case 'warning': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
      case 'moderate': return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800';
      default: return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
    }
  };

  const getQueueStatusColor = (length: number) => {
    if (length >= 100) return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
    if (length >= 50) return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
    return 'text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
          <p className="font-semibold">Error loading monitoring status</p>
          <p className="text-sm mt-1">{error}</p>
          <button
            onClick={fetchMonitoringStatus}
            className="mt-2 px-3 py-1 bg-destructive text-destructive-foreground rounded text-sm hover:bg-destructive/90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Auto-Recovery Monitor Status */}
      <div className={`border rounded-lg p-6 ${monitoringStatus?.autoRecoveryRunning ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {monitoringStatus?.autoRecoveryRunning ? (
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            ) : (
              <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            )}
            <div>
              <h3 className="text-lg font-semibold dark:text-foreground">Auto-Recovery Monitor</h3>
              <p className="text-sm text-muted-foreground">
                {monitoringStatus?.autoRecoveryRunning
                  ? 'Real-time event-driven monitoring active (0sec delay)'
                  : 'Monitor is not running - daemons may not auto-recover'}
              </p>
            </div>
          </div>
          <span className={`px-4 py-2 rounded-full text-sm font-medium ${
            monitoringStatus?.autoRecoveryRunning
              ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200'
              : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200'
          }`}>
            {monitoringStatus?.autoRecoveryRunning ? 'Running' : 'Stopped'}
          </span>
        </div>

        {monitoringStatus?.lastHeartbeat && (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>Last Heartbeat: {new Date(monitoringStatus.lastHeartbeat).toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Queue Status Summary */}
      {monitoringStatus?.queueSummary && (
        <div className="bg-card border rounded-lg p-6 dark:border-border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold flex items-center gap-2 dark:text-foreground">
              <Activity className="h-5 w-5" />
              Queue Status
            </h3>
            <span className={`px-3 py-1 rounded text-sm font-medium ${getHealthColor(monitoringStatus.queueSummary.health)}`}>
              {monitoringStatus.queueSummary.health.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
            {Object.entries(monitoringStatus.queueSummary.queues).map(([ai, queue]) => (
              <div
                key={ai}
                className={`border rounded-lg p-4 ${getQueueStatusColor(queue.length)}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium capitalize dark:text-foreground">{ai}</span>
                  {queue.length >= 100 && (
                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  )}
                  {queue.length >= 50 && queue.length < 100 && (
                    <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                  )}
                </div>
                <div className={`text-2xl font-bold mb-1 ${
                  queue.length >= 100 ? 'text-red-600 dark:text-red-400' :
                  queue.length >= 50 ? 'text-yellow-600 dark:text-yellow-400' :
                  'text-gray-700 dark:text-gray-300'
                }`}>
                  {queue.length}
                </div>
                <div className="text-xs text-muted-foreground capitalize">{queue.status}</div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t dark:border-border">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total Queued Tasks:</span>
              <span className={`font-bold ${
                monitoringStatus.queueSummary.total_queued >= 100 ? 'text-red-600 dark:text-red-400' :
                monitoringStatus.queueSummary.total_queued >= 50 ? 'text-yellow-600 dark:text-yellow-400' :
                'text-gray-700 dark:text-gray-300'
              }`}>
                {monitoringStatus.queueSummary.total_queued}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Event Statistics */}
      {!eventsLoading && events.length > 0 && (
        <div className="bg-card border rounded-lg p-6 dark:border-border">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 dark:text-foreground">
            <Activity className="h-5 w-5" />
            Event Statistics (Current View)
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {Object.entries(eventStats).map(([type, count]) => (
              <div
                key={type}
                className="p-3 rounded-lg bg-muted/50 border dark:border-border"
              >
                <div className="text-xs text-muted-foreground mb-1 truncate" title={type}>
                  {type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </div>
                <div className="text-2xl font-bold dark:text-foreground">{count}</div>
              </div>
            ))}
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
              <div className="text-xs text-muted-foreground mb-1">Total</div>
              <div className="text-2xl font-bold text-primary">{events.length}</div>
            </div>
          </div>
        </div>
      )}

      {/* Events List */}
      <div className="bg-card border rounded-lg p-6 dark:border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold flex items-center gap-2 dark:text-foreground">
            <Activity className="h-5 w-5" />
            Recent Events
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-4 w-4 text-muted-foreground" />

            <select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-md border bg-background text-sm dark:border-border"
            >
              <option value="all">All Types</option>
              <option value="daemon_starting">Daemon Starting</option>
              <option value="daemon_ready">Daemon Ready</option>
              <option value="daemon_death">Daemon Death</option>
              <option value="daemon_recovered">Daemon Recovered</option>
              <option value="daemon_health_degraded">Health Degraded</option>
              <option value="task_failed">Task Failed</option>
            </select>

            <select
              value={daemonFilter}
              onChange={(e) => setDaemonFilter(e.target.value)}
              className="px-3 py-1.5 rounded-md border bg-background text-sm dark:border-border"
            >
              <option value="all">All Daemons</option>
              <option value="gemini">Gemini</option>
              <option value="codex">Codex</option>
              <option value="ollama">Ollama</option>
              <option value="cursor-agent">Cursor Agent</option>
              <option value="claude-code">Claude Code</option>
            </select>

            <select
              value={timeRangeFilter}
              onChange={(e) => setTimeRangeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-md border bg-background text-sm dark:border-border"
            >
              <option value="all">All Time</option>
              <option value="1h">Last Hour</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
            </select>
          </div>
        </div>

        {eventsLoading ? (
          <div className="flex items-center justify-center h-32">
            <LoadingSpinner size="lg" />
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No events found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b dark:border-border">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Time</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Type</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Daemon</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Details</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-muted-foreground">Action</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="border-b hover:bg-muted/50 transition-colors dark:border-border"
                  >
                    <td className="py-3 px-4 text-sm dark:text-foreground">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        {new Date(event.timestamp).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium ${
                        event.type === 'daemon_death' || event.type === 'task_failed'
                          ? 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200'
                          : event.type === 'daemon_recovered'
                          ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200'
                          : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200'
                      }`}>
                        {event.type === 'daemon_death' && <XCircle className="h-3 w-3" />}
                        {event.type === 'daemon_recovered' && <CheckCircle2 className="h-3 w-3" />}
                        {event.type === 'daemon_health_degraded' && <AlertTriangle className="h-3 w-3" />}
                        {event.type === 'task_failed' && <XCircle className="h-3 w-3" />}
                        {event.type ? event.type.replace(/_/g, ' ') : 'unknown'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm capitalize dark:text-foreground">
                      {event.daemon || event.ai || '-'}
                    </td>
                    <td className="py-3 px-4 text-sm text-muted-foreground">
                      {event.exitReason || event.error || event.issue || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedEvent(event)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium transition-colors"
                      >
                        <Eye className="h-4 w-4" />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Event Detail Modal */}
      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
};
