/**
 * vite-stats-plugin.ts - NCO Stats Plugin
 *
 * Provides task statistics from SQLite database.
 * Falls back to NCO Gateway if available.
 *
 * Endpoints:
 * - GET /api/stats - Task statistics with AI performance metrics
 * - GET /api/ai-performance - AI performance metrics
 * - GET /api/ai-leaderboard - AI leaderboard with rankings
 */

import type { Plugin, ViteDevServer } from 'vite';
import { fetchNCO } from './vite-plugin-utils';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';
import * as path from 'path';

// Default AI providers (8 providers)
const AI_PROVIDERS = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];

interface AIStats {
  total: number;
  completed: number;
  failed: number;
  avg_duration_ms?: number;
}

interface Stats {
  total: number;
  pending: number;
  running: number;
  completed: number;
  failed: number;
  invalid: number;
  byAI: Record<string, AIStats>;
}

// Database singleton
/**
 * Get real stats from SQLite database
 */
function getStatsFromDB(): Stats {
  const database = getDB();

  // Get total counts by status
  const statusCounts = database
    .prepare(
      `
    SELECT status, COUNT(*) as count
    FROM Task
    GROUP BY status
  `
    )
    .all() as { status: string; count: number }[];

  const statusMap: Record<string, number> = {};
  statusCounts.forEach((row) => {
    statusMap[row.status] = row.count;
  });

  // Get stats by AI (using executionTime column)
  const aiCounts = database
    .prepare(
      `
    SELECT
      ai,
      COUNT(*) as total,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
      AVG(CASE WHEN executionTime > 0 THEN executionTime ELSE NULL END) as avg_duration
    FROM Task
    WHERE ai IS NOT NULL AND ai != ''
    GROUP BY ai
  `
    )
    .all() as {
    ai: string;
    total: number;
    completed: number;
    failed: number;
    avg_duration: number | null;
  }[];

  const byAI: Record<string, AIStats> = {};

  // Initialize all providers
  AI_PROVIDERS.forEach((ai) => {
    byAI[ai] = { total: 0, completed: 0, failed: 0, avg_duration_ms: 0 };
  });

  // Fill in actual data
  aiCounts.forEach((row) => {
    if (row.ai) {
      byAI[row.ai] = {
        total: row.total,
        completed: row.completed,
        failed: row.failed,
        avg_duration_ms: row.avg_duration ? Math.round(row.avg_duration) : 0,
      };
    }
  });

  const total = statusCounts.reduce((sum, r) => sum + r.count, 0);

  return {
    total,
    pending: (statusMap['pending'] || 0) + (statusMap['queued'] || 0),
    running: statusMap['active'] || statusMap['running'] || 0,
    completed: statusMap['completed'] || 0,
    failed: statusMap['failed'] || 0,
    invalid: statusMap['invalid'] || statusMap['timeout'] || 0,
    byAI,
  };
}

/**
 * Get AI performance metrics from SQLite
 *
 * Performance Score Formula (matches UI display):
 * - Success Rate × 40%: Task completion rate
 * - Speed Score × 30%: Faster response = higher score (normalized to 0-100)
 * - Stability × 20%: Low error rate = higher stability
 * - Activity × 10%: More tasks = higher activity score
 */
function getAIPerformanceFromDB(): any[] {
  const database = getDB();

  const aiStats = database
    .prepare(
      `
    SELECT
      ai as ai_name,
      COUNT(*) as total_tasks,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_tasks,
      AVG(CASE WHEN executionTime > 0 THEN executionTime ELSE NULL END) as avg_duration_ms,
      MIN(CASE WHEN executionTime > 0 THEN executionTime ELSE NULL END) as min_duration_ms,
      MAX(CASE WHEN executionTime > 0 THEN executionTime ELSE NULL END) as max_duration_ms,
      MAX(completedAt) as last_updated
    FROM Task
    WHERE ai IS NOT NULL AND ai != ''
    GROUP BY ai
    ORDER BY completed_tasks DESC
  `
    )
    .all() as any[];

  // Calculate max tasks for activity normalization
  const maxTasks = Math.max(...aiStats.map((r) => r.total_tasks), 1);

  // Calculate speed normalization (use 60000ms = 1 minute as baseline for "slow")
  const SLOW_THRESHOLD_MS = 60000; // 1 minute considered slow
  const FAST_THRESHOLD_MS = 1000; // 1 second considered fast

  return aiStats.map((row, index) => {
    // 1. Success Rate (40%) - Percentage of completed tasks
    const successRate = row.total_tasks > 0 ? (row.completed_tasks / row.total_tasks) * 100 : 0;
    const successScore = successRate; // 0-100

    // 2. Speed Score (30%) - Faster response = higher score
    // Normalize: 1s or less = 100, 60s or more = 0, linear in between
    const avgDuration = row.avg_duration_ms || SLOW_THRESHOLD_MS;
    let speedScore = 0;
    if (avgDuration <= FAST_THRESHOLD_MS) {
      speedScore = 100;
    } else if (avgDuration >= SLOW_THRESHOLD_MS) {
      speedScore = 0;
    } else {
      // Linear interpolation: faster = higher score
      speedScore =
        100 - ((avgDuration - FAST_THRESHOLD_MS) / (SLOW_THRESHOLD_MS - FAST_THRESHOLD_MS)) * 100;
    }

    // 3. Stability (20%) - Low error rate = high stability
    const errorRate = row.total_tasks > 0 ? row.failed_tasks / row.total_tasks : 0;
    const stabilityScore = (1 - errorRate) * 100; // 0-100

    // 4. Activity (10%) - More tasks = higher activity
    const activityScore = (row.total_tasks / maxTasks) * 100; // 0-100

    // Calculate final performance score using the documented formula
    const performanceScore =
      successScore * 0.4 + // Success Rate × 40%
      speedScore * 0.3 + // Speed Score × 30%
      stabilityScore * 0.2 + // Stability × 20%
      activityScore * 0.1; // Activity × 10%

    return {
      ai_name: row.ai_name,
      total_tasks: row.total_tasks,
      completed_tasks: row.completed_tasks,
      failed_tasks: row.failed_tasks,
      avg_duration_ms: row.avg_duration_ms ? Math.round(row.avg_duration_ms) : 0,
      success_rate: successRate,
      error_rate: errorRate * 100,
      performance_score: performanceScore,
      // Additional metrics for UI display
      metrics: {
        successRate: {
          value: successScore,
          display: `${successScore.toFixed(1)}%`,
        },
        speedScore: { value: speedScore, display: `${speedScore.toFixed(1)}` },
        stabilityScore: {
          value: stabilityScore,
          display: `${stabilityScore.toFixed(1)}%`,
        },
        activityScore: {
          value: activityScore,
          display: `${activityScore.toFixed(1)}%`,
        },
        responseTime: {
          value: avgDuration,
          display: `${(avgDuration / 1000).toFixed(1)}s`,
        },
      },
      last_updated: row.last_updated || new Date().toISOString(),
      rank: index + 1,
    };
  });
}

export function statsPlugin(): Plugin {
  return {
    name: 'stats-plugin',
    configureServer(server: ViteDevServer) {
      /**
       * GET /api/stats
       * Returns task statistics from SQLite database
       */
      server.middlewares.use(async (req, res, next) => {
        // Only handle /api/stats path
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/stats') || reqUrl.startsWith('/api/stats/')) {
          return next();
        }
        if (req.method !== 'GET') return next();

        try {
          // Try NCO Gateway first
          const ncoStats = await fetchNCO<Stats>('/api/stats');
          if (ncoStats && ncoStats.total > 0) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoStats));
            return;
          }

          // Get stats from SQLite database
          console.log('[StatsPlugin] Loading stats from SQLite database');
          const stats = getStatsFromDB();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(stats));
        } catch (error: any) {
          console.error('[StatsPlugin] Error:', error);

          // Return empty stats on error
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              total: 0,
              pending: 0,
              running: 0,
              completed: 0,
              failed: 0,
              invalid: 0,
              byAI: {},
            })
          );
        }
      });

      /**
       * GET /api/ai-performance
       * Returns AI performance metrics from SQLite
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/ai-performance')) return next();
        if (req.method !== 'GET') return next();

        try {
          // Try NCO Gateway first
          const ncoData = await fetchNCO<any>('/api/ai-performance');
          if (ncoData && Array.isArray(ncoData) && ncoData.length > 0) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoData));
            return;
          }

          // Get from SQLite
          console.log('[StatsPlugin] Loading AI performance from SQLite database');
          const performance = getAIPerformanceFromDB();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(performance));
        } catch (error: any) {
          console.error('[StatsPlugin] AI Performance Error:', error);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify([]));
        }
      });

      /**
       * GET /api/ai-leaderboard
       * Returns AI leaderboard with rankings from SQLite
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/ai-leaderboard')) return next();
        if (req.method !== 'GET') return next();

        try {
          // Try NCO Gateway first
          const ncoData = await fetchNCO<any>('/api/ai-leaderboard');
          if (ncoData && Array.isArray(ncoData) && ncoData.length > 0) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoData));
            return;
          }

          // Get from SQLite and add rank emojis
          console.log('[StatsPlugin] Loading AI leaderboard from SQLite database');
          const performance = getAIPerformanceFromDB();
          const leaderboard = performance
            .sort((a, b) => b.performance_score - a.performance_score)
            .map((item, index) => ({
              ...item,
              rank: index + 1,
              rankEmoji: ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣'][index] || `${index + 1}`,
            }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(leaderboard));
        } catch (error: any) {
          console.error('[StatsPlugin] Leaderboard Error:', error);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify([]));
        }
      });

      console.log('[StatsPlugin] SQLite-backed stats endpoints registered');
    },
  };
}
