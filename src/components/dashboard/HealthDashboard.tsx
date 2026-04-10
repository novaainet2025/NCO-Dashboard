import React, { useState, useEffect } from 'react';
// import { fetchAPI } from '../../lib/api'; // ?? fetch ??
// import { StatCard } from './StatCard'; // ???? ??
import { LoadingSpinner } from '../common/LoadingSpinner';
import { CopyableAlert } from '../CopyableAlert';

interface HealthStatus {
  name: string;
  running: boolean;
  status: string;
  failure_risk: number;
  last_check: string | null;
  throttled: boolean;
  suggested_action: string;
}

interface DaemonHeartbeat {
  status: 'healthy' | 'stale' | 'not_running' | 'error' | 'unknown';
  age_seconds?: number;
  last_beat?: string;
  message?: string;
}

interface HealthData {
  daemons: Record<string, HealthStatus>;
  daemon_heartbeat?: DaemonHeartbeat;
  timestamp: string;
}

interface Alert {
  type: string;
  ai: string;
  timestamp: string;
  message: string;
}

interface AlertsResponse {
  alerts: Alert[];
  count: number;
  timestamp: string;
}

const HealthDashboard: React.FC = () => {
  const [healthData, setHealthData] = useState<HealthData | null>(null);
  const [alerts, setAlerts] = useState<AlertsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [healthRes, alertsRes] = await Promise.all([
          fetch('/api/health/status'),
          fetch('/api/health/alerts')
        ]);
        if (!healthRes.ok || !alertsRes.ok) throw new Error('Failed to fetch');
        const healthResponse: HealthData = await healthRes.json();
        const alertsResponse: AlertsResponse = await alertsRes.json();
        
        setHealthData(healthResponse);
        setAlerts(alertsResponse);
        setError(null);
      } catch (err) {
        setError('Failed to fetch health data');
        // [REMOVED] console.error('Health data fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(fetchData, 30000);
    // return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <CopyableAlert 
          type="error" 
          title="Health Data Error" 
          message={error} 
        />
      </div>
    );
  }

  if (!healthData || !alerts) {
    return (
      <div className="p-4">
        <CopyableAlert 
          type="error" 
          title="No Data" 
          message="No health data available" 
        />
      </div>
    );
  }

  const getRiskColor = (risk: number) => {
    if (risk >= 70) return 'text-red-500';
    if (risk >= 40) return 'text-yellow-500';
    return 'text-green-500';
  };

  const getRiskLabel = (risk: number) => {
    if (risk >= 70) return 'High';
    if (risk >= 40) return 'Medium';
    return 'Low';
  };

  const getDaemonStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200';
      case 'warning': return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200';
      case 'critical': return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getHeartbeatStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-300 dark:border-green-700';
      case 'stale': return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-300 dark:border-yellow-700';
      case 'not_running': return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-300 dark:border-red-700';
      case 'error': return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-300 dark:border-red-700';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">System Health Dashboard</h2>
        <p className="text-muted-foreground">Monitor the health status of all AI daemons</p>
      </div>

      {/* Health Monitoring Daemon Status */}
      {healthData?.daemon_heartbeat && (
        <div className={`border rounded-lg p-4 ${getHeartbeatStatusColor(healthData.daemon_heartbeat.status)}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Health Monitoring Daemon:</span>
              <span className="text-sm font-medium uppercase">{healthData.daemon_heartbeat.status}</span>
              {healthData.daemon_heartbeat.age_seconds !== undefined && (
                <span className="text-sm opacity-75">
                  (last heartbeat: {healthData.daemon_heartbeat.age_seconds}s ago)
                </span>
              )}
            </div>
            {healthData.daemon_heartbeat.status === 'healthy' && (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
            {(healthData.daemon_heartbeat.status === 'stale' || healthData.daemon_heartbeat.status === 'not_running') && (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            )}
          </div>
          {healthData.daemon_heartbeat.message && (
            <div className="mt-2 text-sm opacity-90">
              {healthData.daemon_heartbeat.message}
            </div>
          )}
        </div>
      )}

      {/* Health Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {Object.entries(healthData.daemons).map(([aiName, daemon]) => (
          <div key={aiName} className={`bg-card text-card-foreground rounded-lg shadow p-6 border-l-4 border ${daemon.running ? 'border-green-500' : 'border-red-500'}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground">{aiName.toUpperCase()} Daemon</h3>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${daemon.running ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
                {daemon.running ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
            </div>
            <div className={`text-2xl font-bold mb-4 ${daemon.running ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {daemon.running ? 'Running' : 'Stopped'}
            </div>
            <div className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Failure Risk:</span>
                <span className={`font-medium ${getRiskColor(daemon.failure_risk)}`}>
                  {daemon.failure_risk}% ({getRiskLabel(daemon.failure_risk)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Throttled:</span>
                <span className={`font-medium ${daemon.throttled ? 'text-yellow-600 dark:text-yellow-400' : 'text-green-600 dark:text-green-400'}`}>
                  {daemon.throttled ? 'Yes' : 'No'}
                </span>
              </div>
              {daemon.suggested_action !== 'none' && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Action:</span>
                  <span className="font-medium text-blue-600 dark:text-blue-400">{daemon.suggested_action}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Health Alerts */}
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <h3 className="text-xl font-semibold text-foreground mb-4">Recent Alerts</h3>
        
        {alerts.alerts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No recent alerts
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.alerts.slice(0, 5).map((alert, index) => (
              <div key={index} className="flex items-start p-4 border rounded-lg bg-muted">
                <div className={`flex-shrink-0 w-3 h-3 rounded-full mt-1.5 ${
                  alert.type === 'critical' ? 'bg-red-500' : 
                  alert.type === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'
                }`}></div>
                <div className="ml-3">
                  <div className="flex items-center">
                    <span className="font-medium text-foreground">{alert.type.toUpperCase()}</span>
                    <span className="mx-2 text-muted-foreground">?</span>
                    <span className="text-sm text-muted-foreground">{alert.ai}</span>
                    <span className="mx-2 text-muted-foreground">?</span>
                    <span className="text-sm text-muted-foreground">{new Date(alert.timestamp).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 text-foreground">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detailed Health Status */}
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <h3 className="text-xl font-semibold text-foreground mb-4">Detailed Daemon Status</h3>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">AI</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Failure Risk</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Throttled</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Last Check</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Suggested Action</th>
              </tr>
            </thead>
            <tbody className="bg-card divide-y divide-border">
              {Object.entries(healthData.daemons).map(([aiName, daemon]) => (
                <tr key={aiName} className="hover:bg-muted/50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                        <span className="text-blue-800 dark:text-blue-200 font-medium">{aiName.charAt(0).toUpperCase()}</span>
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-foreground">{aiName.toUpperCase()}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getDaemonStatusColor(daemon.status)}`}>
                      {daemon.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-24 bg-muted rounded-full h-2.5">
                        <div 
                          className={`h-2.5 rounded-full ${
                            daemon.failure_risk >= 70 ? 'bg-red-600' : 
                            daemon.failure_risk >= 40 ? 'bg-yellow-500' : 'bg-green-500'
                          }`} 
                          style={{ width: `${daemon.failure_risk}%` }}
                        ></div>
                      </div>
                      <span className={`ml-2 ${getRiskColor(daemon.failure_risk)}`}>
                        {daemon.failure_risk}%
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                    {daemon.throttled ? (
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200">
                        Yes
                      </span>
                    ) : (
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200">
                        No
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                    {daemon.last_check ? new Date(daemon.last_check).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                    {daemon.suggested_action !== 'none' ? (
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200">
                        {daemon.suggested_action}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default HealthDashboard;
