import { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Line,
} from 'recharts';

interface PerformanceMetrics {
  memory: { usage: number; unit: string };
  cpu: { usage: number; unit: string };
  redis: { memory: string };
}

interface MetricDataPoint {
  time: string;
  cpu: number;
  memory: number;
}

interface PerformanceDashboardProps {
  apiBase?: string;
}

export function PerformanceDashboard({ apiBase = '' }: PerformanceDashboardProps) {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [history, setHistory] = useState<MetricDataPoint[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const response = await fetch(`${apiBase}/api/debug/performance/metrics`);
        const data = await response.json();

        if (data.success) {
          setMetrics(data.metrics);
          setError(null);

          // Add to history (keep last 30 data points)
          const now = new Date();
          const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

          setHistory(prev => {
            const newHistory = [
              ...prev,
              {
                time: timeStr,
                cpu: data.metrics.cpu.usage,
                memory: data.metrics.memory.usage
              }
            ];
            return newHistory.slice(-30); // Keep last 30 points
          });
        } else {
          setError(data.error || 'Failed to fetch metrics');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, [apiBase]);

  const getStatusColor = (value: number, threshold: number) => {
    if (value >= threshold) return 'text-red-400';
    if (value >= threshold * 0.7) return 'text-yellow-400';
    return 'text-green-400';
  };

  const getStatusBg = (value: number, threshold: number) => {
    if (value >= threshold) return 'bg-red-900/20 border-red-500';
    if (value >= threshold * 0.7) return 'bg-yellow-900/20 border-yellow-500';
    return 'bg-green-900/20 border-green-500';
  };

  if (error) {
    return (
      <div className="p-4 bg-red-900/20 border border-red-500 rounded">
        <p className="text-red-400">Error: {error}</p>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="p-4 bg-gray-800 border border-gray-700 rounded">
        <p className="text-gray-400">Loading metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* CPU Card */}
        <div className={`border rounded-lg p-4 ${getStatusBg(metrics.cpu.usage, 80)}`}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-400">CPU Usage</h3>
            <span className="text-2xl">🔥</span>
          </div>
          <div className={`text-3xl font-bold ${getStatusColor(metrics.cpu.usage, 80)}`}>
            {metrics.cpu.usage.toFixed(1)}%
          </div>
          <div className="mt-2 text-xs text-gray-500">
            {metrics.cpu.usage >= 80 ? 'High load' : metrics.cpu.usage >= 56 ? 'Moderate' : 'Normal'}
          </div>
        </div>

        {/* Memory Card */}
        <div className={`border rounded-lg p-4 ${getStatusBg(metrics.memory.usage, 90)}`}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-400">Memory Usage</h3>
            <span className="text-2xl">💾</span>
          </div>
          <div className={`text-3xl font-bold ${getStatusColor(metrics.memory.usage, 90)}`}>
            {metrics.memory.usage.toFixed(1)}%
          </div>
          <div className="mt-2 text-xs text-gray-500">
            {metrics.memory.usage >= 90 ? 'Critical' : metrics.memory.usage >= 63 ? 'Warning' : 'Normal'}
          </div>
        </div>

        {/* Redis Memory Card */}
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-400">Redis Memory</h3>
            <span className="text-2xl">📊</span>
          </div>
          <div className="text-3xl font-bold text-blue-400">
            {metrics.redis.memory}
          </div>
          <div className="mt-2 text-xs text-gray-500">
            In-memory database
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-4">Performance History</h3>

        {history.length < 2 ? (
          <div className="h-64 flex items-center justify-center text-gray-500">
            Collecting data... (need at least 2 data points)
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis
                dataKey="time"
                stroke="#9CA3AF"
                tick={{ fill: '#9CA3AF' }}
              />
              <YAxis
                stroke="#9CA3AF"
                tick={{ fill: '#9CA3AF' }}
                domain={[0, 100]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1F2937',
                  border: '1px solid #374151',
                  borderRadius: '0.5rem'
                }}
                labelStyle={{ color: '#9CA3AF' }}
              />
              <Legend
                wrapperStyle={{ color: '#9CA3AF' }}
              />
              <Line
                type="monotone"
                dataKey="cpu"
                stroke="#EF4444"
                name="CPU %"
                strokeWidth={2}
                dot={{ fill: '#EF4444', r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="memory"
                stroke="#3B82F6"
                name="Memory %"
                strokeWidth={2}
                dot={{ fill: '#3B82F6', r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* System Info */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-3">System Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-400">Data Points:</span>
            <span className="text-gray-300 ml-2">{history.length} / 30</span>
          </div>
          <div>
            <span className="text-gray-400">Update Interval:</span>
            <span className="text-gray-300 ml-2">5 seconds</span>
          </div>
          <div>
            <span className="text-gray-400">CPU Threshold:</span>
            <span className="text-gray-300 ml-2">80% (warning), 100% (critical)</span>
          </div>
          <div>
            <span className="text-gray-400">Memory Threshold:</span>
            <span className="text-gray-300 ml-2">63% (warning), 90% (critical)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
