import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
} from 'recharts';
import { Activity, Zap, AlertCircle } from 'lucide-react';

export interface AIMetrics {
  aiId: string;
  aiName: string;
  taskCount: number;
  completedCount: number;
  failedCount: number;
  avgResponseTime: number;
  errorRate: number;
  status: 'idle' | 'busy' | 'offline' | 'error';
}

interface AIDistributionChartProps {
  metrics: AIMetrics[];
  refreshInterval?: number;
  chartType?: 'bar' | 'pie';
}

const STATUS_COLORS: Record<AIMetrics['status'], string> = {
  idle: '#6B7280',    // gray
  busy: '#10B981',    // green
  offline: '#9CA3AF', // light gray
  error: '#EF4444',   // red
};

const AI_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
];

const formatResponseTime = (ms: number): string => {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

const CustomTooltip: React.FC<any> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload as AIMetrics;

  return (
    <div className="bg-popover border border-border rounded-lg shadow-lg p-3 text-sm">
      <p className="font-semibold text-foreground mb-2">{data.aiName}</p>
      <div className="space-y-1 text-muted-foreground">
        <div className="flex justify-between gap-4">
          <span>Total Tasks:</span>
          <span className="font-medium text-foreground">{data.taskCount}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Completed:</span>
          <span className="font-medium text-green-600">{data.completedCount}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Failed:</span>
          <span className="font-medium text-red-600">{data.failedCount}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Avg Response:</span>
          <span className="font-medium text-foreground">{formatResponseTime(data.avgResponseTime)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Error Rate:</span>
          <span className={`font-medium ${data.errorRate > 0.1 ? 'text-red-600' : 'text-foreground'}`}>
            {(data.errorRate * 100).toFixed(1)}%
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Status:</span>
          <span className={`font-medium capitalize`} style={{ color: STATUS_COLORS[data.status] }}>
            {data.status}
          </span>
        </div>
      </div>
    </div>
  );
};

const StatusIndicator: React.FC<{ status: AIMetrics['status'] }> = ({ status }) => {
  const colors = {
    idle: 'bg-gray-400',
    busy: 'bg-green-500 animate-pulse',
    offline: 'bg-gray-300',
    error: 'bg-red-500',
  };

  return (
    <span className={`inline-block w-2 h-2 rounded-full ${colors[status]}`} />
  );
};

export const AIDistributionChart: React.FC<AIDistributionChartProps> = ({
  metrics,
  refreshInterval = 30000,
  chartType = 'bar',
}) => {
  const chartData = useMemo(() => {
    return metrics.map((m, i) => ({
      ...m,
      color: AI_COLORS[i % AI_COLORS.length],
      shortName: m.aiId.replace('-', '').substring(0, 6),
    }));
  }, [metrics]);

  const totalTasks = useMemo(() => {
    return metrics.reduce((sum, m) => sum + m.taskCount, 0);
  }, [metrics]);

  const pieData = useMemo(() => {
    return chartData.map(d => ({
      name: d.aiName,
      value: d.taskCount,
      color: d.color,
    }));
  }, [chartData]);

  if (metrics.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
        <Activity className="w-8 h-8 mb-2" />
        <span>No AI metrics available</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-muted/50 rounded-lg p-2">
          <div className="text-lg font-bold text-foreground">{totalTasks}</div>
          <div className="text-xs text-muted-foreground">Total Tasks</div>
        </div>
        <div className="bg-muted/50 rounded-lg p-2">
          <div className="text-lg font-bold text-green-600">
            {metrics.filter(m => m.status === 'busy').length}
          </div>
          <div className="text-xs text-muted-foreground">Active</div>
        </div>
        <div className="bg-muted/50 rounded-lg p-2">
          <div className="text-lg font-bold text-foreground">{metrics.length}</div>
          <div className="text-xs text-muted-foreground">AI Providers</div>
        </div>
      </div>

      {/* Chart */}
      <div className="h-40">
        {chartType === 'bar' ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey="shortName"
                tick={{ fontSize: 10, fill: 'currentColor' }}
                className="text-muted-foreground"
              />
              <YAxis tick={{ fontSize: 10, fill: 'currentColor' }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="taskCount" radius={[4, 4, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={30}
                outerRadius={60}
                paddingAngle={2}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                iconSize={8}
                wrapperStyle={{ fontSize: '10px' }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* AI Status List */}
      <div className="space-y-1">
        {chartData.map((ai) => (
          <div
            key={ai.aiId}
            className="flex items-center justify-between text-sm py-1 px-2 rounded hover:bg-muted/50"
          >
            <div className="flex items-center gap-2">
              <StatusIndicator status={ai.status} />
              <span className="text-foreground">{ai.aiName}</span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground">
              <span className="flex items-center gap-1">
                <Zap className="w-3 h-3" />
                {formatResponseTime(ai.avgResponseTime)}
              </span>
              {ai.errorRate > 0.05 && (
                <span className="flex items-center gap-1 text-red-500">
                  <AlertCircle className="w-3 h-3" />
                  {(ai.errorRate * 100).toFixed(0)}%
                </span>
              )}
              <span className="font-medium text-foreground w-8 text-right">
                {ai.taskCount}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AIDistributionChart;
