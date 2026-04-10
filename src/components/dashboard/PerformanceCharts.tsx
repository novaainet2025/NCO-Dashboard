import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useStats, useTasks } from '@/lib/hooks';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import type { AIName } from '@/types/app';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

// Type definitions for chart data
interface TooltipPayload {
  color?: string;
  name?: string;
  value: number;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly TooltipPayload[];
  label?: string;
}

interface PieLabelProps {
  cx: number;
  cy: number;
  midAngle?: number;
  outerRadius: number;
  name?: string;
  percent?: number;
}

interface TimelineDataItem {
  time: Date | string;
  pending: number;
  running: number;
  completed: number;
  failed: number;
  invalid: number;
}

// Custom Tooltip component with proper dark mode support
const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-card border border-border rounded-md p-3 shadow-lg">
      {label && (
        <p className="text-foreground font-medium mb-2">{label}</p>
      )}
      {payload.map((entry: TooltipPayload, index: number) => (
        <div key={`item-${index}`} className="flex items-center gap-2 text-sm">
          <div
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-foreground">
            {entry.name}: <span className="font-semibold text-foreground">{entry.value}</span>
          </span>
        </div>
      ))}
    </div>
  );
};

const COLORS = {
  pending: '#eab308',
  running: '#3b82f6',
  completed: '#22c55e',
  failed: '#ef4444',
  invalid: '#6b7280',
};

export function PerformanceCharts() {
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: tasksData, isLoading: tasksLoading } = useTasks();

  const aiPerformanceData = useMemo(() => {
    if (!stats?.byAI) return [];

      const merged = Object.entries(stats.byAI).reduce<
        Record<
          AIName,
          { total: number; completed: number; failed: number; avg_duration_ms?: number }
        >
      >((acc, [name, aiStats]) => {
        const normalizedKey = normalizeAIName(name);
        const existing = acc[normalizedKey];

        acc[normalizedKey] = existing
          ? {
              total: existing.total + aiStats.total,
              completed: existing.completed + aiStats.completed,
              failed: existing.failed + aiStats.failed,
              avg_duration_ms: aiStats.avg_duration_ms ?? existing.avg_duration_ms,
            }
          : { ...aiStats };

        return acc;
      }, {} as Record<AIName, { total: number; completed: number; failed: number; avg_duration_ms?: number }>);

      return Object.entries(merged).map(([name, aiStats]) => ({
        name: getAIDisplayName(name),
      completed: aiStats.completed,
      failed: aiStats.failed,
      total: aiStats.total,
      successRate: aiStats.total > 0 ? Math.round((aiStats.completed / aiStats.total) * 100) : 0,
      avgDuration: aiStats.avg_duration_ms ? aiStats.avg_duration_ms / 1000 : 0,
    }));
  }, [stats]);

  const statusDistribution = useMemo(() => {
    if (!stats) return [];

    return [
      { name: 'Pending', value: stats.pending, color: COLORS.pending },
      { name: 'Running', value: stats.running, color: COLORS.running },
      { name: 'Completed', value: stats.completed, color: COLORS.completed },
      { name: 'Failed', value: stats.failed, color: COLORS.failed },
      { name: 'Invalid', value: stats.invalid, color: COLORS.invalid },
    ].filter((item) => item.value > 0);
  }, [stats]);

  const timelineData = useMemo(() => {
    if (!tasksData?.tasks) return [];

    // Group tasks by hour
    const hourlyData = tasksData.tasks.reduce((acc, task) => {
      // Skip tasks without valid created_at
      if (!task.created_at) return acc;

      const date = new Date(task.created_at);
      // Skip invalid dates
      if (isNaN(date.getTime())) return acc;

      const hour = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours());
      const key = hour.toISOString();

      if (!acc[key]) {
        acc[key] = {
          time: hour,
          pending: 0,
          running: 0,
          completed: 0,
          failed: 0,
          invalid: 0,
        };
      }

      acc[key][task.status]++;
      return acc;
    }, {} as Record<string, TimelineDataItem>);

    return Object.values(hourlyData)
      .sort((a: TimelineDataItem, b: TimelineDataItem) => {
        const aTime = a.time instanceof Date ? a.time.getTime() : new Date(a.time).getTime();
        const bTime = b.time instanceof Date ? b.time.getTime() : new Date(b.time).getTime();
        return aTime - bTime;
      })
      .slice(-24) // Last 24 hours
      .map((item: TimelineDataItem) => ({
        ...item,
        time: new Date(item.time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      }));
  }, [tasksData]);

  if (statsLoading || tasksLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* AI Performance Bar Chart */}
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">AI Performance</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={aiPerformanceData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="name" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar dataKey="completed" fill={COLORS.completed} name="Completed" />
            <Bar dataKey="failed" fill={COLORS.failed} name="Failed" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Status Distribution Pie Chart */}
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Task Status Distribution</h3>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={statusDistribution}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={(props: PieLabelProps) => {
                const { cx, cy, midAngle = 0, outerRadius, name, percent } = props;
                const RADIAN = Math.PI / 180;
                const radius = outerRadius + 25;
                const x = cx + radius * Math.cos(-midAngle * RADIAN);
                const y = cy + radius * Math.sin(-midAngle * RADIAN);

                return (
                  <text
                    x={x}
                    y={y}
                    fill="currentColor"
                    textAnchor={x > cx ? 'start' : 'end'}
                    dominantBaseline="central"
                    className="fill-foreground text-sm font-medium"
                  >
                    {`${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                  </text>
                );
              }}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
            >
              {statusDistribution.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Success Rate by AI */}
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Success Rate by AI</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={aiPerformanceData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="name" className="text-xs" />
            <YAxis className="text-xs" domain={[0, 100]} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar dataKey="successRate" fill={COLORS.completed} name="Success Rate (%)" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Timeline Chart */}
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Task Timeline (Last 24h)</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={timelineData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="time" className="text-xs" />
            <YAxis className="text-xs" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Line type="monotone" dataKey="completed" stroke={COLORS.completed} name="Completed" />
            <Line type="monotone" dataKey="failed" stroke={COLORS.failed} name="Failed" />
            <Line type="monotone" dataKey="running" stroke={COLORS.running} name="Running" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Average Response Time */}
      <div className="bg-card border rounded-lg p-6 lg:col-span-2">
        <h3 className="text-lg font-semibold mb-4">Average Response Time by AI</h3>
        {aiPerformanceData.length === 0 || aiPerformanceData.every(d => d.avgDuration === 0) ? (
          <div className="flex items-center justify-center h-[300px] text-muted-foreground">
            <div className="text-center">
              <p className="text-lg mb-2">No response time data available</p>
              <p className="text-sm">Complete some tasks to see average response times</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={aiPerformanceData.filter((d) => d.total > 0)}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="name" className="text-xs" />
              <YAxis className="text-xs" label={{ value: 'Seconds', angle: -90, position: 'insideLeft' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Bar dataKey="avgDuration" fill={COLORS.running} name="Avg Duration (s)" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
