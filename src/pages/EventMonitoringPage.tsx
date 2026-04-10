import { Activity, AlertTriangle, CheckCircle2, Clock, ExternalLink, Eye, Filter, Monitor, Shield, XCircle } from 'lucide-react';

import React, { useState, useEffect, useCallback } from 'react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { EventDetailModal, type EventDetail } from '@/components/monitoring/events';
import { useTranslation } from '@/lib/i18n';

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

const EventMonitoringPage: React.FC = () => {
  const { t } = useTranslation();
  const [monitoringStatus, setMonitoringStatus] = useState<MonitoringStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<EventDetail[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventDetail | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [daemonFilter, setDaemonFilter] = useState<string>('all'); // Phase 2: Daemon filter
  const [timeRangeFilter, setTimeRangeFilter] = useState<string>('all'); // Phase 2: Time range filter

  // Phase 2: Calculate event statistics
  const eventStats = React.useMemo(() => {
    const stats: Record<string, number> = {};
    events.forEach(event => {
      stats[event.type] = (stats[event.type] || 0) + 1;
    });
    return stats;
  }, [events]);

  const fetchMonitoringStatus = useCallback(async () => {
    // NCO-only mode: Monitoring endpoints not available
    // /api/monitoring/* and /api/tasks/queue/summary don't exist in NCO Gateway
    // Set default values without making API calls
    setMonitoringStatus({
      autoRecoveryRunning: false,
      lastHeartbeat: undefined,
      queueSummary: null
    });
    setError(null);
    setLoading(false);
  }, []);

  const fetchEvents = useCallback(async () => {
    // NCO-only mode: /api/monitoring/events not available
    // Set empty events list without making API calls
    setEventsLoading(false);
    setEvents([]);
  }, [eventTypeFilter, daemonFilter, timeRangeFilter]);

  useEffect(() => {
    // NCO-only mode: Just set initial state, no polling needed
    // since monitoring endpoints are not available
    fetchMonitoringStatus();
    fetchEvents();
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
    return 'text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-background/20 border-gray-200 dark:border-gray-800';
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
          <p className="font-semibold">{t('monitoring.events.error.loading')}</p>
          <p className="text-sm mt-1">{error}</p>
          <button
            onClick={fetchMonitoringStatus}
            className="mt-2 px-3 py-1 bg-destructive text-destructive-foreground rounded text-sm hover:bg-destructive/90"
          >
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3 dark:text-foreground">
            <Shield className="h-8 w-8 text-primary" />
            {t('monitoring.events.title')}
          </h2>
          <p className="text-muted-foreground mt-1">
            {t('monitoring.events.subtitle')}
          </p>
        </div>
        <a
          href="/docs/06-operations/EVENT-DRIVEN-MONITORING.md"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium"
        >
          <span>{t('common.documentation')}</span>
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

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
              <h3 className="text-lg font-semibold dark:text-foreground">{t('monitoring.events.autoRecovery.title')}</h3>
              <p className="text-sm text-muted-foreground">
                {monitoringStatus?.autoRecoveryRunning
                  ? t('monitoring.events.autoRecovery.active')
                  : t('monitoring.events.autoRecovery.inactive')}
              </p>
            </div>
          </div>
          <span className={`px-4 py-2 rounded-full text-sm font-medium ${
            monitoringStatus?.autoRecoveryRunning
              ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200'
              : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200'
          }`}>
            {monitoringStatus?.autoRecoveryRunning ? t('common.status.running') : t('common.status.stopped')}
          </span>
        </div>

        {monitoringStatus?.lastHeartbeat && (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>{t('monitoring.events.lastHeartbeat')}: {new Date(monitoringStatus.lastHeartbeat).toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Queue Status Summary */}
      {monitoringStatus?.queueSummary && (
        <div className="bg-card border rounded-lg p-6 dark:border-border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold flex items-center gap-2 dark:text-foreground">
              <Activity className="h-5 w-5" />
              {t('monitoring.events.queueStatus.title')}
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
              <span className="text-muted-foreground">{t('monitoring.events.queueStatus.totalQueued')}:</span>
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

      {/* Phase 2: Event Statistics */}
      {!eventsLoading && events.length > 0 && (
        <div className="bg-card border rounded-lg p-6 dark:border-border mb-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 dark:text-foreground">
            <Activity className="h-5 w-5" />
            {t('monitoring.events.statistics.title')}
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
              <div className="text-xs text-muted-foreground mb-1">{t('common.total')}</div>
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
            {t('monitoring.events.recent.title')}
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-4 w-4 text-muted-foreground" />

            {/* Event Type Filter */}
            <select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-md border bg-background text-sm dark:border-border"
            >
              <option value="all">{t('monitoring.events.filter.allTypes')}</option>
              <option value="daemon_starting">{t('monitoring.events.filter.daemonStarting')}</option>
              <option value="daemon_ready">{t('monitoring.events.filter.daemonReady')}</option>
              <option value="daemon_death">{t('monitoring.events.filter.daemonDeath')}</option>
              <option value="daemon_recovered">{t('monitoring.events.filter.daemonRecovered')}</option>
              <option value="daemon_health_degraded">{t('monitoring.events.filter.healthDegraded')}</option>
              <option value="task_failed">{t('monitoring.events.filter.taskFailed')}</option>
            </select>

            {/* Daemon Filter - Phase 2 */}
            <select
              value={daemonFilter}
              onChange={(e) => setDaemonFilter(e.target.value)}
              className="px-3 py-1.5 rounded-md border bg-background text-sm dark:border-border"
            >
              <option value="all">{t('monitoring.events.filter.allDaemons')}</option>
              <option value="gemini">Gemini</option>
              <option value="codex">Codex</option>
              <option value="ollama">Ollama</option>
              <option value="cursor-agent">Cursor Agent</option>
              <option value="claude-code">Claude Code</option>
            </select>

            {/* Time Range Filter - Phase 2 */}
            <select
              value={timeRangeFilter}
              onChange={(e) => setTimeRangeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-md border bg-background text-sm dark:border-border"
            >
              <option value="all">{t('monitoring.events.filter.allTime')}</option>
              <option value="1h">{t('monitoring.events.filter.lastHour')}</option>
              <option value="24h">{t('monitoring.events.filter.last24Hours')}</option>
              <option value="7d">{t('monitoring.events.filter.last7Days')}</option>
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
            <p>{t('monitoring.events.recent.noEvents')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b dark:border-border">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">{t('monitoring.events.table.time')}</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">{t('monitoring.events.table.type')}</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">{t('monitoring.events.table.daemon')}</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">{t('monitoring.events.table.details')}</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-muted-foreground">{t('monitoring.events.table.action')}</th>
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
                        {t('monitoring.events.table.viewDetails')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Event-Driven Monitoring Info */}
      <div className="bg-muted/50 border rounded-lg p-6 dark:border-border">
        <h3 className="text-lg font-semibold mb-3 dark:text-foreground">{t('monitoring.events.features.title')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">{t('monitoring.events.features.instantDetection.title')}</div>
            <div className="text-muted-foreground">{t('monitoring.events.features.instantDetection.desc')}</div>
          </div>
          <div>
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">{t('monitoring.events.features.autoRecovery.title')}</div>
            <div className="text-muted-foreground">{t('monitoring.events.features.autoRecovery.desc')}</div>
          </div>
          <div>
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">{t('monitoring.events.features.taskFailureTracking.title')}</div>
            <div className="text-muted-foreground">{t('monitoring.events.features.taskFailureTracking.desc')}</div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t dark:border-border">
          <p className="text-xs text-muted-foreground">
            <strong>{t('common.note')}:</strong> {t('monitoring.events.features.note')}
          </p>
        </div>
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

export default EventMonitoringPage;
