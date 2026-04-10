/**
 * Error Trend Chart Component
 *
 * Displays error occurrence trends over time using line charts.
 *
 * @module components/learning/ErrorTrendChart
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Area,
  AreaChart,
} from 'recharts';
import { TrendingUp, Calendar, Clock } from 'lucide-react';

export interface ErrorTrendDataPoint {
  timestamp: string;
  date: string;
  totalErrors: number;
  resolvedErrors: number;
  preventedErrors: number;
}

export interface ErrorTrendChartProps {
  data: ErrorTrendDataPoint[];
  isLoading?: boolean;
  timeRange?: '24h' | '7d' | '30d';
  onTimeRangeChange?: (range: '24h' | '7d' | '30d') => void;
}

const TIME_RANGES = [
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
] as const;

// Custom tooltip
interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    name: string;
    color: string;
    dataKey: string;
  }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-card border rounded-lg shadow-lg p-3">
      <div className="font-medium mb-2 flex items-center gap-2 text-sm">
        <Calendar className="h-4 w-4" />
        {label}
      </div>
      <div className="space-y-1.5">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center justify-between gap-4 text-sm">
            <span className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-muted-foreground">{entry.name}:</span>
            </span>
            <span className="font-medium">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorTrendChart({
  data,
  isLoading = false,
  timeRange = '7d',
  onTimeRangeChange,
}: ErrorTrendChartProps) {
  const [chartType, setChartType] = useState<'line' | 'area'>('area');

  if (isLoading) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Error Trend</h3>
        <div className="h-72 animate-pulse bg-muted rounded-lg" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Error Trend</h3>
        <div className="text-center py-8 text-muted-foreground">
          <TrendingUp className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>No trend data available yet.</p>
          <p className="text-sm">Data will appear as errors are collected.</p>
        </div>
      </div>
    );
  }

  // Calculate trend summary
  const totalErrors = data.reduce((sum, d) => sum + d.totalErrors, 0);
  const totalPrevented = data.reduce((sum, d) => sum + d.preventedErrors, 0);
  const preventionRate = totalErrors > 0
    ? ((totalPrevented / (totalErrors + totalPrevented)) * 100).toFixed(1)
    : 0;

  // Compare with previous period
  const midpoint = Math.floor(data.length / 2);
  const firstHalf = data.slice(0, midpoint);
  const secondHalf = data.slice(midpoint);
  const firstHalfTotal = firstHalf.reduce((sum, d) => sum + d.totalErrors, 0);
  const secondHalfTotal = secondHalf.reduce((sum, d) => sum + d.totalErrors, 0);
  const trendDirection = secondHalfTotal < firstHalfTotal ? 'down' : secondHalfTotal > firstHalfTotal ? 'up' : 'stable';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold">Error Trend</h3>
          {trendDirection !== 'stable' && (
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                trendDirection === 'down'
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
              }`}
            >
              {trendDirection === 'down' ? 'Decreasing' : 'Increasing'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Time Range Selector */}
          <div className="flex gap-1 bg-muted rounded-md p-1">
            {TIME_RANGES.map((range) => (
              <button
                key={range.value}
                onClick={() => onTimeRangeChange?.(range.value)}
                className={`px-3 py-1 text-sm rounded transition-colors ${
                  timeRange === range.value
                    ? 'bg-card shadow-sm'
                    : 'hover:bg-accent'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
          {/* Chart Type Toggle */}
          <button
            onClick={() => setChartType(chartType === 'line' ? 'area' : 'line')}
            className="p-2 hover:bg-accent rounded-md transition-colors text-sm"
            title={`Switch to ${chartType === 'line' ? 'area' : 'line'} chart`}
          >
            <Clock className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'area' ? (
            <AreaChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="totalErrorsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="resolvedGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="preventedGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey="date"
                tick={{ fill: 'currentColor', fontSize: 11 }}
                tickLine={{ stroke: 'currentColor' }}
              />
              <YAxis
                tick={{ fill: 'currentColor', fontSize: 11 }}
                tickLine={{ stroke: 'currentColor' }}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                formatter={(value: string) => (
                  <span className="text-sm text-foreground">{value}</span>
                )}
              />
              <Area
                type="monotone"
                dataKey="totalErrors"
                name="Total Errors"
                stroke="#EF4444"
                fill="url(#totalErrorsGradient)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="resolvedErrors"
                name="Resolved"
                stroke="#22C55E"
                fill="url(#resolvedGradient)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="preventedErrors"
                name="Prevented"
                stroke="#3B82F6"
                fill="url(#preventedGradient)"
                strokeWidth={2}
              />
            </AreaChart>
          ) : (
            <LineChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey="date"
                tick={{ fill: 'currentColor', fontSize: 11 }}
                tickLine={{ stroke: 'currentColor' }}
              />
              <YAxis
                tick={{ fill: 'currentColor', fontSize: 11 }}
                tickLine={{ stroke: 'currentColor' }}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                formatter={(value: string) => (
                  <span className="text-sm text-foreground">{value}</span>
                )}
              />
              <Line
                type="monotone"
                dataKey="totalErrors"
                name="Total Errors"
                stroke="#EF4444"
                strokeWidth={2}
                dot={{ fill: '#EF4444', strokeWidth: 0, r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="resolvedErrors"
                name="Resolved"
                stroke="#22C55E"
                strokeWidth={2}
                dot={{ fill: '#22C55E', strokeWidth: 0, r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="preventedErrors"
                name="Prevented"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={{ fill: '#3B82F6', strokeWidth: 0, r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Summary Stats */}
      <div className="mt-4 pt-4 border-t grid grid-cols-3 gap-4 text-center">
        <div>
          <div className="text-xl font-bold text-red-600">{totalErrors}</div>
          <div className="text-sm text-muted-foreground">Total Errors</div>
        </div>
        <div>
          <div className="text-xl font-bold text-blue-600">{totalPrevented}</div>
          <div className="text-sm text-muted-foreground">Prevented</div>
        </div>
        <div>
          <div className="text-xl font-bold text-green-600">{preventionRate}%</div>
          <div className="text-sm text-muted-foreground">Prevention Rate</div>
        </div>
      </div>
    </motion.div>
  );
}

export default ErrorTrendChart;
