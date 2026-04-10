/**
 * Vite Real-Time Scoring Plugin
 *
 * Provides REST API endpoints for the real-time AI work scoring system.
 *
 * API Endpoints:
 * - GET /api/scores/leaderboard - Provider rankings
 * - GET /api/scores/recent - Recent work scores
 * - GET /api/scores/provider/:id - Provider-specific scores
 * - GET /api/scores/violations - Rule violations list
 * - POST /api/scores/record - Record new score
 * - PATCH /api/scores/record/:id - Update existing score
 *
 * @module vite-realtime-scoring-plugin
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';
import * as path from 'path';
import * as url from 'url';

// ============================================================================
// Types
// ============================================================================

interface RequestBody {
  [key: string]: unknown;
}

// ============================================================================
// Configuration
// ============================================================================


// ============================================================================
// Utilities
// ============================================================================

function initializeTables(db: Database.Database): void {
  // Create tables if they don't exist (basic version)
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_work_scores (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      work_type TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      rule_total INTEGER DEFAULT 0,
      rule_title_format INTEGER DEFAULT 0,
      rule_workspace_valid INTEGER DEFAULT 0,
      rule_ai_assigned INTEGER DEFAULT 0,
      rule_status_valid INTEGER DEFAULT 0,
      rule_ai_selection INTEGER DEFAULT 0,
      rule_violations TEXT,
      quality_total INTEGER DEFAULT 0,
      quality_output INTEGER DEFAULT 0,
      quality_accuracy INTEGER DEFAULT 0,
      quality_completeness INTEGER DEFAULT 0,
      quality_format INTEGER DEFAULT 0,
      quality_speed INTEGER DEFAULT 0,
      total_score INTEGER DEFAULT 0,
      session_id TEXT,
      workspace TEXT,
      task_type TEXT,
      latency_ms INTEGER,
      token_count INTEGER,
      prompt_preview TEXT,
      response_preview TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_work_scores_provider ON ai_work_scores(provider_id);
    CREATE INDEX IF NOT EXISTS idx_work_scores_total ON ai_work_scores(total_score DESC);
    CREATE INDEX IF NOT EXISTS idx_work_scores_created ON ai_work_scores(created_at DESC);

    CREATE TABLE IF NOT EXISTS ai_provider_realtime_summary (
      provider_id TEXT PRIMARY KEY,
      total_works INTEGER DEFAULT 0,
      avg_total_score REAL DEFAULT 0,
      avg_rule_score REAL DEFAULT 0,
      avg_quality_score REAL DEFAULT 0,
      success_rate REAL DEFAULT 0,
      violation_rate REAL DEFAULT 0,
      current_rank INTEGER DEFAULT 0,
      best_task_type TEXT,
      worst_task_type TEXT,
      last_work_at TEXT,
      last_updated TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_rule_violations (
      id TEXT PRIMARY KEY,
      work_score_id TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      violation_type TEXT NOT NULL,
      violation_message TEXT NOT NULL,
      severity TEXT DEFAULT 'warning',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseBody(req: IncomingMessage): Promise<RequestBody> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, data: unknown, status = 200): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, message: string, status = 400): void {
  sendJson(res, { success: false, error: message }, status);
}

// ============================================================================
// Plugin
// ============================================================================

export function realtimeScoringPlugin(): Plugin {
  return {
    name: 'vite-realtime-scoring-plugin',

    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const parsedUrl = url.parse(req.url || '', true);
        const pathname = parsedUrl.pathname || '';

        // Only handle /api/scores/* routes
        if (!pathname.startsWith('/api/scores')) {
          return next();
        }

        try {
          // ================================================================
          // GET /api/scores/leaderboard - Provider rankings
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/scores/leaderboard') {
            const db = getDB();

            // Get provider summaries with rankings
            const leaderboard = db.prepare(`
              SELECT
                provider_id as providerId,
                current_rank as rank,
                total_works as totalWorks,
                ROUND(avg_total_score, 1) as avgTotalScore,
                ROUND(avg_rule_score, 1) as avgRuleScore,
                ROUND(avg_quality_score, 1) as avgQualityScore,
                ROUND(success_rate, 1) as successRate,
                ROUND(violation_rate, 1) as violationRate,
                best_task_type as bestTaskType,
                last_work_at as lastWorkAt
              FROM ai_provider_realtime_summary
              WHERE total_works > 0
              ORDER BY avg_total_score DESC
              LIMIT 20
            `).all();

            // Add violations in last 24h
            const enhancedLeaderboard = leaderboard.map((entry: any) => {
              const violations24h = db.prepare(`
                SELECT COUNT(*) as count
                FROM ai_rule_violations
                WHERE provider_id = ?
                AND created_at > datetime('now', '-24 hours')
              `).get(entry.providerId) as { count: number } | undefined;

              return {
                ...entry,
                violations24h: violations24h?.count || 0,
              };
            });

            sendJson(res, {
              success: true,
              leaderboard: enhancedLeaderboard,
              lastUpdated: new Date().toISOString(),
            });
            return;
          }

          // ================================================================
          // GET /api/scores/recent - Recent work scores
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/scores/recent') {
            const limit = parseInt(parsedUrl.query.limit as string) || 50;
            const db = getDB();

            const scores = db.prepare(`
              SELECT
                id,
                work_id as workId,
                work_type as workType,
                provider_id as providerId,
                total_score as totalScore,
                rule_total as ruleScore,
                quality_total as qualityScore,
                rule_violations as ruleViolations,
                task_type as taskType,
                workspace,
                latency_ms as latencyMs,
                created_at as createdAt
              FROM ai_work_scores
              ORDER BY created_at DESC
              LIMIT ?
            `).all(limit);

            // Parse JSON fields
            const parsedScores = scores.map((score: any) => ({
              ...score,
              ruleViolations: score.ruleViolations ? JSON.parse(score.ruleViolations) : [],
            }));

            sendJson(res, {
              success: true,
              scores: parsedScores,
              total: parsedScores.length,
            });
            return;
          }

          // ================================================================
          // GET /api/scores/provider/:id - Provider-specific scores
          // ================================================================
          const providerMatch = pathname.match(/^\/api\/scores\/provider\/(.+)$/);
          if (req.method === 'GET' && providerMatch) {
            const providerId = decodeURIComponent(providerMatch[1]);
            const db = getDB();

            // Get summary
            const summary = db.prepare(`
              SELECT
                provider_id as providerId,
                total_works as totalWorks,
                ROUND(avg_total_score, 1) as avgTotalScore,
                ROUND(avg_rule_score, 1) as avgRuleScore,
                ROUND(avg_quality_score, 1) as avgQualityScore,
                ROUND(success_rate, 1) as successRate,
                ROUND(violation_rate, 1) as violationRate,
                current_rank as currentRank,
                best_task_type as bestTaskType,
                worst_task_type as worstTaskType,
                last_work_at as lastWorkAt
              FROM ai_provider_realtime_summary
              WHERE provider_id = ?
            `).get(providerId);

            // Get recent scores
            const recentScores = db.prepare(`
              SELECT
                id,
                work_id as workId,
                work_type as workType,
                total_score as totalScore,
                rule_total as ruleScore,
                quality_total as qualityScore,
                task_type as taskType,
                created_at as createdAt
              FROM ai_work_scores
              WHERE provider_id = ?
              ORDER BY created_at DESC
              LIMIT 20
            `).all(providerId);

            // Get task type performance
            const taskPerformance = db.prepare(`
              SELECT
                task_type as taskType,
                COUNT(*) as taskCount,
                ROUND(AVG(total_score), 1) as avgScore
              FROM ai_work_scores
              WHERE provider_id = ? AND task_type IS NOT NULL
              GROUP BY task_type
              ORDER BY avgScore DESC
            `).all(providerId);

            sendJson(res, {
              success: true,
              providerId,
              summary: summary || { providerId, totalWorks: 0 },
              recentScores,
              taskPerformance,
            });
            return;
          }

          // ================================================================
          // GET /api/scores/violations - Rule violations list
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/scores/violations') {
            const limit = parseInt(parsedUrl.query.limit as string) || 50;
            const providerId = parsedUrl.query.provider as string;
            const db = getDB();

            let query = `
              SELECT
                id,
                work_score_id as workScoreId,
                provider_id as providerId,
                violation_type as violationType,
                violation_message as violationMessage,
                severity,
                created_at as createdAt
              FROM ai_rule_violations
            `;

            const params: any[] = [];

            if (providerId) {
              query += ' WHERE provider_id = ?';
              params.push(providerId);
            }

            query += ' ORDER BY created_at DESC LIMIT ?';
            params.push(limit);

            const violations = db.prepare(query).all(...params);

            sendJson(res, {
              success: true,
              violations,
              total: violations.length,
            });
            return;
          }

          // ================================================================
          // POST /api/scores/record - Record new score
          // ================================================================
          if (req.method === 'POST' && pathname === '/api/scores/record') {
            const body = await parseBody(req);
            const db = getDB();

            const score = body as any;
            const id = score.id || generateId('score');

            // Insert score
            db.prepare(`
              INSERT INTO ai_work_scores (
                id, work_id, work_type, provider_id,
                rule_total, rule_title_format, rule_workspace_valid,
                rule_ai_assigned, rule_status_valid, rule_ai_selection,
                rule_violations,
                quality_total, quality_output, quality_accuracy,
                quality_completeness, quality_format, quality_speed,
                total_score,
                session_id, workspace, task_type, latency_ms, token_count,
                prompt_preview, response_preview
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              id,
              score.workId,
              score.workType,
              score.providerId,
              score.ruleCompliance?.total || 0,
              score.ruleCompliance?.titleFormat || 0,
              score.ruleCompliance?.workspaceValid || 0,
              score.ruleCompliance?.aiAssigned || 0,
              score.ruleCompliance?.statusValid || 0,
              score.ruleCompliance?.aiSelection || 0,
              JSON.stringify(score.ruleCompliance?.violations || []),
              score.workQuality?.total || 0,
              score.workQuality?.quality || 0,
              score.workQuality?.accuracy || 0,
              score.workQuality?.completeness || 0,
              score.workQuality?.format || 0,
              score.workQuality?.speed || 0,
              score.totalScore || 0,
              score.metadata?.sessionId || null,
              score.metadata?.workspace || null,
              score.metadata?.taskType || null,
              score.metadata?.latencyMs || null,
              score.metadata?.tokenCount || null,
              score.metadata?.promptPreview || null,
              score.metadata?.responsePreview || null
            );

            // Record violations
            const violations = score.ruleCompliance?.violations || [];
            if (violations.length > 0) {
              const insertViolation = db.prepare(`
                INSERT INTO ai_rule_violations (id, work_score_id, provider_id, violation_type, violation_message, severity)
                VALUES (?, ?, ?, ?, ?, ?)
              `);

              for (const violation of violations) {
                const violationType = violation.toLowerCase().includes('forbidden') ||
                  violation.toLowerCase().includes('missing')
                  ? 'error'
                  : 'warning';

                insertViolation.run(
                  generateId('viol'),
                  id,
                  score.providerId,
                  extractViolationType(violation),
                  violation,
                  violationType.includes('error') ? 'error' : 'warning'
                );
              }
            }

            // Update provider summary
            updateProviderSummary(db, score.providerId);

            sendJson(res, { success: true, id });
            return;
          }

          // ================================================================
          // PATCH /api/scores/record/:id - Update existing score
          // ================================================================
          const updateMatch = pathname.match(/^\/api\/scores\/record\/(.+)$/);
          if (req.method === 'PATCH' && updateMatch) {
            const scoreId = updateMatch[1];
            const body = await parseBody(req);
            const db = getDB();

            const score = body as any;

            db.prepare(`
              UPDATE ai_work_scores SET
                rule_total = ?,
                quality_total = ?,
                quality_output = ?,
                quality_accuracy = ?,
                quality_completeness = ?,
                quality_format = ?,
                quality_speed = ?,
                total_score = ?,
                latency_ms = ?,
                token_count = ?,
                response_preview = ?
              WHERE id = ?
            `).run(
              score.ruleCompliance?.total || 0,
              score.workQuality?.total || 0,
              score.workQuality?.quality || 0,
              score.workQuality?.accuracy || 0,
              score.workQuality?.completeness || 0,
              score.workQuality?.format || 0,
              score.workQuality?.speed || 0,
              score.totalScore || 0,
              score.metadata?.latencyMs || null,
              score.metadata?.tokenCount || null,
              score.metadata?.responsePreview || null,
              scoreId
            );

            // Update provider summary
            if (score.providerId) {
              updateProviderSummary(db, score.providerId);
            }

            sendJson(res, { success: true, id: scoreId });
            return;
          }

          // ================================================================
          // GET /api/scores/stats - Aggregated statistics
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/scores/stats') {
            const db = getDB();

            const stats = db.prepare(`
              SELECT
                COUNT(*) as totalScores,
                ROUND(AVG(total_score), 1) as avgScore,
                ROUND(AVG(rule_total), 1) as avgRuleScore,
                ROUND(AVG(quality_total), 1) as avgQualityScore,
                COUNT(DISTINCT provider_id) as uniqueProviders,
                SUM(CASE WHEN total_score >= 60 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as successRate
              FROM ai_work_scores
            `).get() as any;

            const violationStats = db.prepare(`
              SELECT
                COUNT(*) as totalViolations,
                COUNT(DISTINCT provider_id) as providersWithViolations
              FROM ai_rule_violations
              WHERE created_at > datetime('now', '-24 hours')
            `).get() as any;

            const topViolationTypes = db.prepare(`
              SELECT violation_type as type, COUNT(*) as count
              FROM ai_rule_violations
              GROUP BY violation_type
              ORDER BY count DESC
              LIMIT 5
            `).all();

            sendJson(res, {
              success: true,
              stats: {
                ...stats,
                violations24h: violationStats?.totalViolations || 0,
                providersWithViolations: violationStats?.providersWithViolations || 0,
                topViolationTypes,
              },
            });
            return;
          }

          // Not handled
          next();
        } catch (error) {
          console.error('[Realtime Scoring Plugin] Error:', error);
          sendError(res, error instanceof Error ? error.message : 'Unknown error', 500);
        }
      });

      console.log('[vite-realtime-scoring-plugin] Initialized');
    },
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

function updateProviderSummary(db: Database.Database, providerId: string): void {
  const stats = db.prepare(`
    SELECT
      COUNT(*) as total,
      AVG(total_score) as avgTotal,
      AVG(rule_total) as avgRule,
      AVG(quality_total) as avgQuality,
      SUM(CASE WHEN total_score >= 60 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as successRate,
      MAX(created_at) as lastWork
    FROM ai_work_scores
    WHERE provider_id = ?
  `).get(providerId) as any;

  const violationCount = db.prepare(`
    SELECT COUNT(DISTINCT work_score_id) as count
    FROM ai_rule_violations
    WHERE provider_id = ?
  `).get(providerId) as { count: number } | undefined;

  const violationRate = stats?.total > 0
    ? ((violationCount?.count || 0) / stats.total) * 100
    : 0;

  // Get best/worst task types
  const taskStats = db.prepare(`
    SELECT task_type, AVG(total_score) as avg
    FROM ai_work_scores
    WHERE provider_id = ? AND task_type IS NOT NULL
    GROUP BY task_type
    HAVING COUNT(*) >= 2
    ORDER BY avg DESC
  `).all(providerId) as any[];

  const bestTaskType = taskStats[0]?.task_type || null;
  const worstTaskType = taskStats.length > 1 ? taskStats[taskStats.length - 1]?.task_type : null;

  // Upsert summary
  db.prepare(`
    INSERT INTO ai_provider_realtime_summary (
      provider_id, total_works, avg_total_score, avg_rule_score, avg_quality_score,
      success_rate, violation_rate, best_task_type, worst_task_type, last_work_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(provider_id) DO UPDATE SET
      total_works = excluded.total_works,
      avg_total_score = excluded.avg_total_score,
      avg_rule_score = excluded.avg_rule_score,
      avg_quality_score = excluded.avg_quality_score,
      success_rate = excluded.success_rate,
      violation_rate = excluded.violation_rate,
      best_task_type = excluded.best_task_type,
      worst_task_type = excluded.worst_task_type,
      last_work_at = excluded.last_work_at,
      last_updated = datetime('now')
  `).run(
    providerId,
    stats?.total || 0,
    stats?.avgTotal || 0,
    stats?.avgRule || 0,
    stats?.avgQuality || 0,
    stats?.successRate || 0,
    violationRate,
    bestTaskType,
    worstTaskType,
    stats?.lastWork || null
  );

  // Update rankings for all providers
  db.prepare(`
    UPDATE ai_provider_realtime_summary
    SET current_rank = (
      SELECT COUNT(*) + 1
      FROM ai_provider_realtime_summary p
      WHERE p.avg_total_score > ai_provider_realtime_summary.avg_total_score
    )
  `).run();
}

function extractViolationType(violation: string): string {
  const lower = violation.toLowerCase();
  if (lower.includes('title')) return 'title_format';
  if (lower.includes('workspace')) return 'workspace_invalid';
  if (lower.includes('ai') && lower.includes('assigned')) return 'ai_not_assigned';
  if (lower.includes('ai') && lower.includes('optimal')) return 'ai_selection';
  if (lower.includes('status')) return 'status_invalid';
  if (lower.includes('consensus')) return 'collaboration_mode';
  if (lower.includes('discussion')) return 'collaboration_mode';
  return 'other';
}

export default realtimeScoringPlugin;
