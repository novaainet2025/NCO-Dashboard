/**
 * Provider Error Stats Component
 *
 * Displays error statistics per AI provider using bar or pie charts.
 *
 * @module components/learning/ProviderErrorStats
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { BarChart2, PieChart as PieChartIcon, Server } from 'lucide-react';
import type { AIProvider } from '@/lib/learning/types';

export interface ProviderErrorData {
  provider: AIProvider;
  totalErrors: number;
  resolvedErrors: number;
  unresolvedErrors: number;
  successRate: number;
}

export interface ProviderErrorStatsProps {
  data: ProviderErrorData[];
  isLoading?: boolean;
}

// Provider color scheme
const PROVIDER_COLORS: Record<string, string> = {
  'claude-code': '#7C3AED',
  gemini: '#4285F4',
  'gemini-api': '#34A853',
  codex: '#10A37F',
  ollama: '#FF6B35',
  copilot: '#1F6FEB',
  'cursor-agent': '#F97316',
  aider: '#6366F1',
};

const DEFAULT_COLOR = '#6B7280';

function getProviderColor(provider: string): string {
  return PROVIDER_COLORS[provider] || DEFAULT_COLOR;
}

// Custom tooltip for charts
interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    name: string;
    dataKey: string;
    payload: ProviderErrorData;
  }>;
  label?: string;
}

function CustomBarTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const data = payload[0].payload;

  return (
    <div className="bg-card border rounded-lg shadow-lg p-3">
      <div className="font-medium mb-2 flex items-center gap-2">
        <Server className="h-4 w-4" />
        {label}
      </div>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Total Errors:</span>
          <span className="font-medium">{data.totalErrors}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Resolved:</span>
          <span className="font-medium text-green-600">{data.resolvedErrors}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Unresolved:</span>
          <span className="font-medium text-red-600">{data.unresolvedErrors}</span>
        </div>
        <div className="flex justify-between gap-4 pt-1 border-t">
          <span className="text-muted-foreground">Success Rate:</span>
          <span className="font-medium">{data.successRate.toFixed(1)}%</span>
        </div>
      </div>
    </div>
  );
}

interface PieTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    payload: {
      provider: string;
      totalErrors: number;
      fill: string;
    };
  }>;
}

function CustomPieTooltip({ active, payload }: PieTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const data = payload[0];

  return (
    <div className="bg-card border rounded-lg shadow-lg p-3">
      <div className="font-medium mb-1 flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: data.payload.fill }}
        />
        {data.name}
      </div>
      <div className="text-sm text-muted-foreground">
        {data.value} errors
      </div>
    </div>
  );
}

export function ProviderErrorStats({
  data,
  isLoading = false,
}: ProviderErrorStatsProps) {
  const [chartType, setChartType] = useState<'bar' | 'pie'>('bar');

  if (isLoading) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Provider Error Statistics</h3>
        <div className="h-64 animate-pulse bg-muted rounded-lg" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Provider Error Statistics</h3>
        <div className="text-center py-8 text-muted-foreground">
          <Server className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>No error statistics available yet.</p>
        </div>
      </div>
    );
  }

  // Prepare pie chart data
  const pieData = data.map((item) => ({
    ...item,
    fill: getProviderColor(item.provider),
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Provider Error Statistics</h3>
        <div className="flex gap-1">
          <button
            onClick={() => setChartType('bar')}
            className={`p-2 rounded-md transition-colors ${
              chartType === 'bar'
                ? 'bg-primary text-primary-foreground'
                : 'hover:bg-accent'
            }`}
            title="Bar Chart"
          >
            <BarChart2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setChartType('pie')}
            className={`p-2 rounded-md transition-colors ${
              chartType === 'pie'
                ? 'bg-primary text-primary-foreground'
                : 'hover:bg-accent'
            }`}
            title="Pie Chart"
          >
            <PieChartIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'bar' ? (
            <BarChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey="provider"
                tick={{ fill: 'currentColor', fontSize: 12 }}
                tickLine={{ stroke: 'currentColor' }}
              />
              <YAxis
                tick={{ fill: 'currentColor', fontSize: 12 }}
                tickLine={{ stroke: 'currentColor' }}
              />
              <Tooltip content={<CustomBarTooltip />} />
              <Bar
                dataKey="resolvedErrors"
                stackId="errors"
                fill="#22C55E"
                name="Resolved"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="unresolvedErrors"
                stackId="errors"
                fill="#EF4444"
                name="Unresolved"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          ) : (
            <PieChart>
              <Pie
                data={pieData}
                dataKey="totalErrors"
                nameKey="provider"
                cx="50%"
                cy="50%"
                outerRadius={80}
                innerRadius={40}
                paddingAngle={2}
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip content={<CustomPieTooltip />} />
              <Legend
                formatter={(value: string) => (
                  <span className="text-sm text-foreground">{value}</span>
                )}
              />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Summary Stats */}
      <div className="mt-4 pt-4 border-t grid grid-cols-3 gap-4 text-center">
        <div>
          <div className="text-2xl font-bold">
            {data.reduce((sum, d) => sum + d.totalErrors, 0)}
          </div>
          <div className="text-sm text-muted-foreground">Total Errors</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-green-600">
            {data.reduce((sum, d) => sum + d.resolvedErrors, 0)}
          </div>
          <div className="text-sm text-muted-foreground">Resolved</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-red-600">
            {data.reduce((sum, d) => sum + d.unresolvedErrors, 0)}
          </div>
          <div className="text-sm text-muted-foreground">Unresolved</div>
        </div>
      </div>
    </motion.div>
  );
}

export default ProviderErrorStats;
