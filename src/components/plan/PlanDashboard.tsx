/**
 * PlanDashboard Component
 *
 * Summary dashboard showing plan analytics:
 * - Total plans, status breakdown
 * - Average completeness score
 * - AI distribution
 * - Progress visualization
 */

import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Gauge,
  Layers,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type { PlanItem } from '@/stores/plan-store';
import { usePlanAnalytics, usePlansCompleteness } from '@/hooks/usePlanCompleteness';
import { getGradeColor } from '@/lib/plan-completeness';
import { cn } from '@/lib/utils';
import { CircularProgress } from './CircularProgress';

interface PlanDashboardProps {
  plans: PlanItem[];
  className?: string;
}

// AI Provider icons mapping
const AI_ICONS: Record<string, string> = {
  'claude-code': 'C',
  'gemini': 'G',
  'gemini-api': 'G',
  'ollama': 'O',
  'copilot': 'CP',
  'cursor-agent': 'CR',
  'aider': 'A',
  'codex': 'CX',
  'opencode': 'OC',
};

const AI_COLORS: Record<string, string> = {
  'claude-code': 'bg-orange-500',
  'gemini': 'bg-blue-500',
  'gemini-api': 'bg-blue-400',
  'ollama': 'bg-purple-500',
  'copilot': 'bg-gray-600',
  'cursor-agent': 'bg-cyan-500',
  'aider': 'bg-green-500',
  'codex': 'bg-emerald-500',
  'opencode': 'bg-indigo-500',
};

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  subValue,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
  subValue?: string;
}) {
  return (
    <motion.div
      className="flex items-center gap-3 px-4 py-3 rounded-lg border bg-card"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className={cn('p-2 rounded-lg', color)}>
        <Icon className="h-4 w-4 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className="text-lg font-bold">{value}</p>
        {subValue && <p className="text-xs text-muted-foreground">{subValue}</p>}
      </div>
    </motion.div>
  );
}

function ProgressBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const percentage = max > 0 ? (value / max) * 100 : 0;

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{value}/{max}</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <motion.div
          className={cn('h-full rounded-full', color)}
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}

function AIDistributionPill({ ai, count, total }: { ai: string; count: number; total: number }) {
  const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
  const bgColor = AI_COLORS[ai] || 'bg-gray-500';
  const icon = AI_ICONS[ai] || ai.charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-muted/50 text-xs">
      <div className={cn('w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-bold', bgColor)}>
        {icon}
      </div>
      <span className="font-medium">{ai}</span>
      <span className="text-muted-foreground">{percentage}%</span>
    </div>
  );
}

function PlanDashboardComponent({ plans, className }: PlanDashboardProps) {
  const analytics = usePlanAnalytics(plans);
  const completenessMap = usePlansCompleteness(plans);

  // Calculate grade distribution
  const gradeDistribution = useMemo(() => {
    const dist = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    completenessMap.forEach(score => {
      dist[score.grade]++;
    });
    return dist;
  }, [completenessMap]);

  // Get AI distribution sorted by count
  const sortedAIDistribution = useMemo(() => {
    return Object.entries(analytics.aiDistribution)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);
  }, [analytics.aiDistribution]);

  const totalAIUsage = useMemo(() => {
    return Object.values(analytics.aiDistribution).reduce((a, b) => a + b, 0);
  }, [analytics.aiDistribution]);

  if (plans.length === 0) {
    return null;
  }

  return (
    <motion.div
      className={cn('space-y-4', className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Plan Overview</h2>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          Real-time analytics
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard
          icon={FileText}
          label="Total Plans"
          value={analytics.totalPlans}
          color="bg-blue-500"
        />
        <StatCard
          icon={Activity}
          label="In Progress"
          value={analytics.byStatus['in_progress'] || 0}
          color="bg-yellow-500"
          subValue={`${Math.round(((analytics.byStatus['in_progress'] || 0) / analytics.totalPlans) * 100)}% of total`}
        />
        <StatCard
          icon={AlertTriangle}
          label="Blocked"
          value={analytics.byStatus['blocked'] || 0}
          color="bg-red-500"
        />
        <StatCard
          icon={CheckCircle2}
          label="Completed"
          value={analytics.byStatus['completed'] || 0}
          color="bg-green-500"
        />
        <StatCard
          icon={Target}
          label="Executable"
          value={analytics.canExecuteCount}
          color="bg-purple-500"
          subValue="Pass quality gates"
        />
      </div>

      {/* Detailed Analytics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Completeness Score Card */}
        <div className="p-4 rounded-lg border bg-card">
          <div className="flex items-center gap-2 mb-3">
            <Gauge className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Average Completeness</span>
          </div>
          <div className="flex items-center gap-4">
            <CircularProgress
              value={analytics.averageCompleteness}
              size="lg"
              animate
            />
            <div className="flex-1 space-y-2">
              <ProgressBar
                label="Excellent (80+)"
                value={analytics.completenessDistribution.excellent}
                max={analytics.totalPlans}
                color="bg-green-500"
              />
              <ProgressBar
                label="Good (60-79)"
                value={analytics.completenessDistribution.good}
                max={analytics.totalPlans}
                color="bg-yellow-500"
              />
              <ProgressBar
                label="Needs Work (<60)"
                value={analytics.completenessDistribution.fair + analytics.completenessDistribution.poor}
                max={analytics.totalPlans}
                color="bg-red-500"
              />
            </div>
          </div>
        </div>

        {/* Grade Distribution Card */}
        <div className="p-4 rounded-lg border bg-card">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Grade Distribution</span>
          </div>
          <div className="flex items-center justify-around gap-2">
            {(['A', 'B', 'C', 'D', 'F'] as const).map(grade => (
              <div key={grade} className="text-center">
                <div className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm mb-1',
                  getGradeColor(grade)
                )}>
                  {grade}
                </div>
                <span className="text-xs text-muted-foreground">
                  {gradeDistribution[grade]}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Quality Gate Pass Rate</span>
              <span className="font-medium text-green-600">
                {analytics.totalPlans > 0
                  ? Math.round((analytics.canExecuteCount / analytics.totalPlans) * 100)
                  : 0}%
              </span>
            </div>
          </div>
        </div>

        {/* AI Distribution Card */}
        <div className="p-4 rounded-lg border bg-card">
          <div className="flex items-center gap-2 mb-3">
            <Cpu className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">AI Distribution</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sortedAIDistribution.length > 0 ? (
              sortedAIDistribution.map(([ai, count]) => (
                <AIDistributionPill
                  key={ai}
                  ai={ai}
                  count={count}
                  total={totalAIUsage}
                />
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No AI assignments yet</p>
            )}
          </div>
          {sortedAIDistribution.length > 0 && (
            <div className="mt-3 pt-3 border-t text-xs text-muted-foreground">
              <Layers className="inline h-3 w-3 mr-1" />
              {totalAIUsage} total AI assignments across plans
            </div>
          )}
        </div>
      </div>

      {/* Status Progress Bar */}
      <div className="p-4 rounded-lg border bg-card">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Overall Progress</span>
          <span className="text-xs text-muted-foreground">
            {analytics.byStatus['completed'] || 0} of {analytics.totalPlans} completed
          </span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden flex">
          {/* Completed */}
          <motion.div
            className="h-full bg-green-500"
            initial={{ width: 0 }}
            animate={{
              width: `${((analytics.byStatus['completed'] || 0) / analytics.totalPlans) * 100}%`
            }}
            transition={{ duration: 0.5 }}
            title={`Completed: ${analytics.byStatus['completed'] || 0}`}
          />
          {/* In Progress */}
          <motion.div
            className="h-full bg-yellow-500"
            initial={{ width: 0 }}
            animate={{
              width: `${((analytics.byStatus['in_progress'] || 0) / analytics.totalPlans) * 100}%`
            }}
            transition={{ duration: 0.5, delay: 0.1 }}
            title={`In Progress: ${analytics.byStatus['in_progress'] || 0}`}
          />
          {/* Blocked */}
          <motion.div
            className="h-full bg-red-500"
            initial={{ width: 0 }}
            animate={{
              width: `${((analytics.byStatus['blocked'] || 0) / analytics.totalPlans) * 100}%`
            }}
            transition={{ duration: 0.5, delay: 0.2 }}
            title={`Blocked: ${analytics.byStatus['blocked'] || 0}`}
          />
          {/* Pending (remaining) */}
          <motion.div
            className="h-full bg-gray-400"
            initial={{ width: 0 }}
            animate={{
              width: `${((analytics.byStatus['pending'] || 0) / analytics.totalPlans) * 100}%`
            }}
            transition={{ duration: 0.5, delay: 0.3 }}
            title={`Pending: ${analytics.byStatus['pending'] || 0}`}
          />
        </div>
        <div className="flex gap-4 mt-2 text-xs">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500" /> Completed
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-yellow-500" /> In Progress
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-red-500" /> Blocked
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-gray-400" /> Pending
          </span>
        </div>
      </div>
    </motion.div>
  );
}

export const PlanDashboard = memo(PlanDashboardComponent);
export default PlanDashboard;
