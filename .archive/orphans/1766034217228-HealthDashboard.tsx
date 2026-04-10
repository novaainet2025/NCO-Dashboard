/**
 * Health Dashboard Component
 *
 * Displays comprehensive system health information
 * - Component status indicators (green/yellow/red)
 * - Uptime statistics
 * - Recent incidents list
 * - Real-time status updates
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  CheckCircle,
  AlertCircle,
  XCircle,
  Clock,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Bell,
  BellOff,
  Database,
  Server,
  Cpu,
  Zap
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/card';
import { healthChecker } from '@/lib/health/health-checker';
import { statusTracker } from '@/lib/health/status-tracker';
import { alertSystem } from '@/lib/health/alert-system';
import type { AggregatedHealth, ComponentStatus } from '@/lib/health/health-checker';
import type { UptimeMetrics } from '@/lib/health/status-tracker';
import type { Alert } from '@/lib/health/alert-system';

export interface HealthDashboardProps {
  refreshInterval?: number;
  autoRefresh?: boolean;
  showAlerts?: boolean;
  className?: string;
}

/**
 * Main Health Dashboard Component
 */
export const HealthDashboard: React.FC<HealthDashboardProps> = ({
  refreshInterval = 30000,
  autoRefresh = true,
  showAlerts = true,
  className = ''
}) => {
  const [health, setHealth] = useState<AggregatedHealth | null>(null);
  const [uptimeMetrics, setUptimeMetrics] = useState<UptimeMetrics[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [alertsEnabled, setAlertsEnabled] = useState(true);

  /**
   * Perform health check
   */
  const performHealthCheck = useCallback(async () => {
    setIsRefreshing(true);

    try {
      const healthResult = await healthChecker.checkHealth();
      setHealth(healthResult);

      // Record in status tracker
      const changes = statusTracker.recordHealth(healthResult);

      // Process alerts
      for (const change of changes) {
        const generatedAlerts = alertSystem.processStatusChange(change);
        if (generatedAlerts.length > 0 && alertsEnabled) {
          setAlerts(prev => [...generatedAlerts, ...prev]);
        }
      }

      // Check for degradation trends
      const trends = statusTracker.detectDegradation();
      for (const trend of trends) {
        const alert = alertSystem.processDegradationTrend(trend);
        if (alert && alertsEnabled) {
          setAlerts(prev => [alert, ...prev]);
        }
      }

      // Update uptime metrics
      const metrics = statusTracker.getAllUptimeMetrics();
      setUptimeMetrics(metrics);

      setLastUpdate(new Date());
    } catch (error) {
      console.error('Health check failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [alertsEnabled]);

  /**
   * Auto-refresh effect
   */
  useEffect(() => {
    performHealthCheck();

    if (autoRefresh) {
      const interval = setInterval(performHealthCheck, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval, performHealthCheck]);

  /**
   * Subscribe to alert system
   */
  useEffect(() => {
    const unsubscribe = alertSystem.subscribe((alert) => {
      if (alertsEnabled) {
        setAlerts(prev => [alert, ...prev].slice(0, 50)); // Keep last 50 alerts
      }
    });

    return unsubscribe;
  }, [alertsEnabled]);

  /**
   * Render component status icon
   */
  const renderStatusIcon = (status: ComponentStatus) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'degraded':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case 'unhealthy':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  /**
   * Get status color class
   */
  const getStatusColorClass = (status: ComponentStatus): string => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'degraded':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'unhealthy':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  /**
   * Get status text color
   */
  const getStatusTextColor = (status: ComponentStatus): string => {
    switch (status) {
      case 'healthy':
        return 'text-green-600';
      case 'degraded':
        return 'text-yellow-600';
      case 'unhealthy':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  /**
   * Format uptime percentage
   */
  const formatUptime = (percentage: number): string => {
    return percentage.toFixed(2) + '%';
  };

  /**
   * Format duration
   */
  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  /**
   * Format time ago
   */
  const formatTimeAgo = (timestamp: number): string => {
    const ms = Date.now() - timestamp;
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return `${seconds}s ago`;
  };

  /**
   * Get component icon
   */
  const getComponentIcon = (componentName: string) => {
    if (componentName.toLowerCase().includes('redis')) {
      return <Database className="w-4 h-4" />;
    }
    if (componentName.toLowerCase().includes('nco') || componentName.toLowerCase().includes('backend')) {
      return <Server className="w-4 h-4" />;
    }
    if (componentName.toLowerCase().includes('ai:') || componentName.toLowerCase().includes('provider')) {
      return <Cpu className="w-4 h-4" />;
    }
    return <Activity className="w-4 h-4" />;
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Health Dashboard</h1>
          <p className="text-sm text-gray-600 mt-1">
            {lastUpdate ? `Last updated: ${lastUpdate.toLocaleTimeString()}` : 'Loading...'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAlertsEnabled(!alertsEnabled)}
            className={`p-2 rounded-lg transition-colors ${
              alertsEnabled
                ? 'bg-blue-100 text-blue-600 hover:bg-blue-200'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            title={alertsEnabled ? 'Alerts enabled' : 'Alerts disabled'}
          >
            {alertsEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
          </button>
          <button
            onClick={performHealthCheck}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Overall Status */}
      {health && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Overall System Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border ${getStatusColorClass(health.overall)}`}>
              {renderStatusIcon(health.overall)}
              <span className="font-semibold capitalize">{health.overall}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Component Health Grid */}
      {health && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* NCO Backend */}
          <ComponentHealthCard
            name={health.components.nco.name}
            status={health.components.nco.status}
            message={health.components.nco.message}
            responseTime={health.components.nco.responseTime}
            icon={<Server className="w-5 h-5" />}
            metadata={health.components.nco.metadata}
          />

          {/* Redis */}
          <ComponentHealthCard
            name={health.components.redis.name}
            status={health.components.redis.status}
            message={health.components.redis.message}
            responseTime={health.components.redis.responseTime}
            icon={<Database className="w-5 h-5" />}
            metadata={{
              latency: health.components.redis.latency,
              connected: health.components.redis.connected
            }}
          />

          {/* AI Providers */}
          {health.components.aiProviders.map((provider) => (
            <ComponentHealthCard
              key={provider.provider}
              name={provider.name}
              status={provider.status}
              message={provider.message}
              responseTime={provider.responseTime}
              icon={<Cpu className="w-5 h-5" />}
              metadata={{
                provider: provider.provider,
                queueSize: provider.queueSize,
                availability: provider.availability
              }}
            />
          ))}
        </div>
      )}

      {/* Uptime Statistics */}
      {uptimeMetrics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Uptime Statistics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3 text-sm font-semibold text-gray-700">Component</th>
                    <th className="text-right py-2 px-3 text-sm font-semibold text-gray-700">Uptime</th>
                    <th className="text-right py-2 px-3 text-sm font-semibold text-gray-700">Total Checks</th>
                    <th className="text-right py-2 px-3 text-sm font-semibold text-gray-700">Current Streak</th>
                    <th className="text-right py-2 px-3 text-sm font-semibold text-gray-700">MTBF</th>
                    <th className="text-right py-2 px-3 text-sm font-semibold text-gray-700">MTTR</th>
                  </tr>
                </thead>
                <tbody>
                  {uptimeMetrics.map((metric) => (
                    <tr key={metric.component} className="border-b hover:bg-gray-50">
                      <td className="py-2 px-3 text-sm">
                        <div className="flex items-center gap-2">
                          {getComponentIcon(metric.component)}
                          <span className="font-medium">
                            {metric.component.startsWith('ai:')
                              ? metric.component.substring(3)
                              : metric.component}
                          </span>
                        </div>
                      </td>
                      <td className="text-right py-2 px-3 text-sm">
                        <span className={metric.uptimePercentage >= 99 ? 'text-green-600 font-semibold' : metric.uptimePercentage >= 95 ? 'text-yellow-600' : 'text-red-600'}>
                          {formatUptime(metric.uptimePercentage)}
                        </span>
                      </td>
                      <td className="text-right py-2 px-3 text-sm text-gray-600">
                        {metric.totalChecks}
                      </td>
                      <td className="text-right py-2 px-3 text-sm">
                        <span className={getStatusTextColor(metric.currentStreak.status)}>
                          {metric.currentStreak.count} ({metric.currentStreak.status})
                        </span>
                      </td>
                      <td className="text-right py-2 px-3 text-sm text-gray-600">
                        {metric.mtbf ? formatDuration(metric.mtbf) : '-'}
                      </td>
                      <td className="text-right py-2 px-3 text-sm text-gray-600">
                        {metric.mttr ? formatDuration(metric.mttr) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Alerts */}
      {showAlerts && alerts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Recent Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {alerts.slice(0, 10).map((alert) => (
                <AlertItem
                  key={alert.id}
                  alert={alert}
                  onAcknowledge={() => {
                    alertSystem.acknowledgeAlert(alert.id);
                    setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, acknowledged: true } : a));
                  }}
                  onResolve={() => {
                    alertSystem.resolveAlert(alert.id);
                    setAlerts(prev => prev.filter(a => a.id !== alert.id));
                  }}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

/**
 * Component Health Card
 */
interface ComponentHealthCardProps {
  name: string;
  status: ComponentStatus;
  message: string;
  responseTime?: number;
  icon: React.ReactNode;
  metadata?: Record<string, any>;
}

const ComponentHealthCard: React.FC<ComponentHealthCardProps> = ({
  name,
  status,
  message,
  responseTime,
  icon,
  metadata
}) => {
  const getStatusColorClass = (status: ComponentStatus): string => {
    switch (status) {
      case 'healthy':
        return 'border-green-300 bg-green-50';
      case 'degraded':
        return 'border-yellow-300 bg-yellow-50';
      case 'unhealthy':
        return 'border-red-300 bg-red-50';
      default:
        return 'border-gray-300 bg-gray-50';
    }
  };

  const getStatusIcon = (status: ComponentStatus) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'degraded':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />;
      case 'unhealthy':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  return (
    <div className={`border-2 rounded-lg p-4 ${getStatusColorClass(status)}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="font-semibold text-gray-900">{name}</h3>
        </div>
        {getStatusIcon(status)}
      </div>

      <p className="text-sm text-gray-700 mb-2">{message}</p>

      {responseTime !== undefined && (
        <div className="text-xs text-gray-600">
          Response: {responseTime}ms
        </div>
      )}

      {metadata && Object.keys(metadata).length > 0 && (
        <div className="mt-2 pt-2 border-t border-gray-300">
          {Object.entries(metadata).map(([key, value]) => (
            <div key={key} className="text-xs text-gray-600">
              <span className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>{' '}
              {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Alert Item Component
 */
interface AlertItemProps {
  alert: Alert;
  onAcknowledge: () => void;
  onResolve: () => void;
}

const AlertItem: React.FC<AlertItemProps> = ({ alert, onAcknowledge, onResolve }) => {
  const getSeverityColor = () => {
    switch (alert.severity) {
      case 'critical':
        return 'border-l-red-500 bg-red-50';
      case 'warning':
        return 'border-l-yellow-500 bg-yellow-50';
      default:
        return 'border-l-blue-500 bg-blue-50';
    }
  };

  const getSeverityIcon = () => {
    switch (alert.severity) {
      case 'critical':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />;
      default:
        return <CheckCircle className="w-5 h-5 text-blue-600" />;
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  return (
    <div className={`border-l-4 rounded p-3 ${getSeverityColor()} ${alert.acknowledged ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2 flex-1">
          {getSeverityIcon()}
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-sm text-gray-900">{alert.title}</h4>
              <span className="text-xs text-gray-500">{formatTimestamp(alert.timestamp)}</span>
            </div>
            <p className="text-sm text-gray-700 mt-1">{alert.message}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-2">
          {!alert.acknowledged && (
            <button
              onClick={onAcknowledge}
              className="text-xs px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50"
              title="Acknowledge"
            >
              Ack
            </button>
          )}
          <button
            onClick={onResolve}
            className="text-xs px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50"
            title="Resolve"
          >
            ✓
          </button>
        </div>
      </div>
    </div>
  );
};

export default HealthDashboard;
