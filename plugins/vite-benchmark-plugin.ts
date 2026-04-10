/**
 * Vite Benchmark Plugin
 *
 * Provides REST API endpoints for the NCO AI Benchmark System.
 *
 * IMPORTANT: NO Mock Data - All operations use actual SQLite database.
 *
 * API Endpoints:
 * - GET /api/benchmark/test-cases - List test cases
 * - POST /api/benchmark/test-cases - Create test case
 * - GET /api/benchmark/runs - List benchmark runs
 * - POST /api/benchmark/runs - Start new benchmark
 * - GET /api/benchmark/runs/:id - Get run details
 * - POST /api/benchmark/runs/:id/cancel - Cancel running benchmark
 * - GET /api/benchmark/results/:runId - Get results for run
 * - GET /api/benchmark/leaderboard - Provider rankings
 * - GET /api/benchmark/collaboration-matrix - Compatibility matrix
 * - GET /api/benchmark/provider-summary/:id - Provider details
 * - POST /api/benchmark/quick-test - Run single quick test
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

export function benchmarkPlugin(): Plugin {
  // Track running benchmarks for cancellation
  const runningBenchmarks = new Map<string, AbortController>();

  return {
    name: 'vite-benchmark-plugin',

    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const parsedUrl = url.parse(req.url || '', true);
        const pathname = parsedUrl.pathname || '';

        // Only handle /api/benchmark/* routes
        if (!pathname.startsWith('/api/benchmark')) {
          return next();
        }

        try {
          // ================================================================
          // GET /api/benchmark/test-cases
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/benchmark/test-cases') {
            const db = getDB();
            const testCases = db
              .prepare(
                `
              SELECT * FROM benchmark_test_cases
              WHERE is_active = TRUE
              ORDER BY category, difficulty
            `
              )
              .all();

            sendJson(res, {
              success: true,
              testCases: testCases.map((tc: any) => ({
                ...tc,
                expectedKeywords: tc.expected_output_keywords
                  ? JSON.parse(tc.expected_output_keywords)
                  : [],
                expectedFormat: tc.expected_format ? JSON.parse(tc.expected_format) : null,
                evaluationCriteria: JSON.parse(tc.evaluation_criteria),
              })),
            });
            return;
          }

          // ================================================================
          // POST /api/benchmark/test-cases
          // ================================================================
          if (req.method === 'POST' && pathname === '/api/benchmark/test-cases') {
            const body = await parseBody(req);
            const db = getDB();

            const id = generateId('tc');
            const evaluationCriteria = body.evaluationCriteria || {
              qualityWeight: 0.3,
              accuracyWeight: 0.2,
              completenessWeight: 0.2,
              formatWeight: 0.1,
              speedWeight: 0.2,
              rubric: [],
            };

            db.prepare(
              `
              INSERT INTO benchmark_test_cases (
                id, name, category, difficulty, prompt, system_prompt,
                expected_output_keywords, expected_format, evaluation_criteria,
                max_tokens, timeout_ms, is_active
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
            `
            ).run(
              id,
              body.name,
              body.category || 'general',
              body.difficulty || 'medium',
              body.prompt,
              body.systemPrompt || null,
              body.expectedKeywords ? JSON.stringify(body.expectedKeywords) : null,
              body.expectedFormat ? JSON.stringify(body.expectedFormat) : null,
              JSON.stringify(evaluationCriteria),
              body.maxTokens || 4096,
              body.timeoutMs || 60000
            );

            sendJson(res, { success: true, id });
            return;
          }

          // ================================================================
          // GET /api/benchmark/runs
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/benchmark/runs') {
            const limit = parseInt(parsedUrl.query.limit as string) || 20;
            const db = getDB();

            const runs = db
              .prepare(
                `
              SELECT * FROM benchmark_runs
              ORDER BY created_at DESC
              LIMIT ?
            `
              )
              .all(limit);

            sendJson(res, {
              success: true,
              runs: runs.map((run: any) => ({
                ...run,
                testCaseIds: JSON.parse(run.test_case_ids),
                providerIds: JSON.parse(run.provider_ids),
                resultsSummary: run.results_summary ? JSON.parse(run.results_summary) : null,
              })),
            });
            return;
          }

          // ================================================================
          // POST /api/benchmark/runs - Start new benchmark
          // ================================================================
          if (req.method === 'POST' && pathname === '/api/benchmark/runs') {
            const body = await parseBody(req);
            const db = getDB();

            const id = generateId('run');
            db.prepare(
              `
              INSERT INTO benchmark_runs (
                id, name, description, test_case_ids, provider_ids,
                mode, collaboration_mode, status, progress_percent, started_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'running', 0, datetime('now'))
            `
            ).run(
              id,
              body.name || `Benchmark ${new Date().toISOString().slice(0, 16)}`,
              body.description || '',
              JSON.stringify(body.testCaseIds),
              JSON.stringify(body.providerIds),
              body.mode || 'individual',
              body.collaborationMode || null
            );

            // Start async benchmark execution
            const abortController = new AbortController();
            runningBenchmarks.set(id, abortController);

            executeBenchmarkRun(
              id,
              body.testCaseIds as string[],
              body.providerIds as string[],
              body.mode as string,
              abortController.signal
            )
              .catch((err) => console.error('[Benchmark] Run failed:', err))
              .finally(() => runningBenchmarks.delete(id));

            sendJson(res, { success: true, runId: id });
            return;
          }

          // ================================================================
          // GET /api/benchmark/runs/:id
          // ================================================================
          const runIdMatch = pathname.match(/^\/api\/benchmark\/runs\/([^/]+)$/);
          if (req.method === 'GET' && runIdMatch) {
            const runId = runIdMatch[1];
            const db = getDB();

            const run = db.prepare('SELECT * FROM benchmark_runs WHERE id = ?').get(runId);

            if (!run) {
              sendError(res, 'Run not found', 404);
              return;
            }

            const results = db
              .prepare('SELECT * FROM benchmark_results WHERE run_id = ? ORDER BY created_at')
              .all(runId);

            sendJson(res, {
              success: true,
              run: {
                ...(run as any),
                testCaseIds: JSON.parse((run as any).test_case_ids),
                providerIds: JSON.parse((run as any).provider_ids),
                resultsSummary: (run as any).results_summary
                  ? JSON.parse((run as any).results_summary)
                  : null,
              },
              results,
            });
            return;
          }

          // ================================================================
          // POST /api/benchmark/runs/:id/cancel
          // ================================================================
          const cancelMatch = pathname.match(/^\/api\/benchmark\/runs\/([^/]+)\/cancel$/);
          if (req.method === 'POST' && cancelMatch) {
            const runId = cancelMatch[1];
            const controller = runningBenchmarks.get(runId);

            if (controller) {
              controller.abort();
              runningBenchmarks.delete(runId);

              const db = getDB();
              db.prepare("UPDATE benchmark_runs SET status = 'cancelled' WHERE id = ?").run(runId);

              sendJson(res, { success: true, message: 'Benchmark cancelled' });
            } else {
              sendError(res, 'Benchmark not running or not found', 404);
            }
            return;
          }

          // ================================================================
          // GET /api/benchmark/leaderboard
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/benchmark/leaderboard') {
            const db = getDB();

            try {
              const leaderboard = db.prepare('SELECT * FROM vw_benchmark_leaderboard LIMIT 20').all();
              sendJson(res, { success: true, leaderboard });
            } catch {
              // View might not exist yet, calculate from results
              const providers = db
                .prepare(
                  `
                SELECT
                  provider_id,
                  COUNT(*) as total_benchmarks,
                  AVG(total_score) as overall_score,
                  SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate
                FROM benchmark_results
                GROUP BY provider_id
                ORDER BY overall_score DESC
              `
                )
                .all();

              const ranked = providers.map((p: any, i: number) => ({
                ...p,
                overall_rank: i + 1,
              }));

              sendJson(res, { success: true, leaderboard: ranked });
            }
            return;
          }

          // ================================================================
          // GET /api/benchmark/collaboration-matrix
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/benchmark/collaboration-matrix') {
            const db = getDB();

            try {
              const matrix = db
                .prepare(
                  `
                SELECT * FROM ai_collaboration_matrix
                WHERE sample_count >= 1
                ORDER BY synergy_score DESC
              `
                )
                .all();

              sendJson(res, {
                success: true,
                matrix: matrix.map((m: any) => ({
                  ...m,
                  recommendedFor: m.recommended_for ? JSON.parse(m.recommended_for) : [],
                  avoidFor: m.avoid_for ? JSON.parse(m.avoid_for) : [],
                })),
              });
            } catch {
              sendJson(res, { success: true, matrix: [] });
            }
            return;
          }

          // ================================================================
          // GET /api/benchmark/provider-summary/:id
          // ================================================================
          const providerMatch = pathname.match(/^\/api\/benchmark\/provider-summary\/(.+)$/);
          if (req.method === 'GET' && providerMatch) {
            const providerId = providerMatch[1];
            const db = getDB();

            const summary = db
              .prepare('SELECT * FROM ai_provider_benchmark_summary WHERE provider_id = ?')
              .get(providerId);

            if (!summary) {
              // Calculate from results
              const stats = db
                .prepare(
                  `
                SELECT
                  provider_id,
                  COUNT(*) as total_benchmarks,
                  AVG(total_score) as overall_score,
                  AVG(quality_score) as avg_quality,
                  AVG(speed_score) as avg_speed,
                  SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate,
                  SUM(CASE WHEN status = 'timeout' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as timeout_rate,
                  SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as error_rate
                FROM benchmark_results
                WHERE provider_id = ?
                GROUP BY provider_id
              `
                )
                .get(providerId);

              if (!stats) {
                sendJson(res, {
                  success: true,
                  summary: { providerId, totalBenchmarks: 0, message: 'No benchmark data yet' },
                });
              } else {
                sendJson(res, { success: true, summary: stats });
              }
            } else {
              sendJson(res, {
                success: true,
                summary: {
                  ...(summary as any),
                  strengths: (summary as any).strengths
                    ? JSON.parse((summary as any).strengths)
                    : [],
                  weaknesses: (summary as any).weaknesses
                    ? JSON.parse((summary as any).weaknesses)
                    : [],
                },
              });
            }
            return;
          }

          // ================================================================
          // POST /api/benchmark/quick-test - Single AI test
          // ================================================================
          if (req.method === 'POST' && pathname === '/api/benchmark/quick-test') {
            const body = await parseBody(req);
            const { provider, prompt, category, systemPrompt, timeoutMs } = body as {
              provider: string;
              prompt: string;
              category?: string;
              systemPrompt?: string;
              timeoutMs?: number;
            };

            if (!provider || !prompt) {
              sendError(res, 'provider and prompt are required');
              return;
            }

            const startTime = Date.now();

            try {
              // Call chat API directly
              const chatResponse = await fetch('http://localhost:6260/api/chat/messages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  workspace: 'NCO-Dashboard',
                  message: systemPrompt ? `[System: ${systemPrompt}]\n\n${prompt}` : prompt,
                  ai: provider,
                  metadata: {
                    source: 'QuickBenchmark',
                    category: category || 'general',
                    workspaceId: 'NCO-Dashboard',
                  },
                }),
                signal: AbortSignal.timeout(timeoutMs || 60000),
              });

              const latencyMs = Date.now() - startTime;

              if (!chatResponse.ok) {
                const errorData = await chatResponse.json().catch(() => ({}));
                sendJson(res, {
                  success: false,
                  error: (errorData as any).error || `HTTP ${chatResponse.status}`,
                  latencyMs,
                  status: chatResponse.status === 429 ? 'rate_limited' : 'error',
                });
                return;
              }

              const result = await chatResponse.json();

              // Calculate basic scores
              const response = (result as any).response || '';
              const tokenCount = Math.ceil(response.length / 4);
              const speedScore = Math.max(0, Math.round(100 * (1 - latencyMs / 60000)));
              const qualityScore = Math.min(100, Math.round((response.length / 500) * 50 + 25));

              sendJson(res, {
                success: true,
                result: {
                  provider,
                  status: 'success',
                  response: response.substring(0, 5000),
                  latencyMs,
                  tokenCount,
                  scores: {
                    quality: qualityScore,
                    speed: speedScore,
                    total: Math.round((qualityScore + speedScore) / 2),
                  },
                },
              });
            } catch (error) {
              const latencyMs = Date.now() - startTime;
              const message = error instanceof Error ? error.message : String(error);
              const status = message.includes('timeout') ? 'timeout' : 'error';

              sendJson(res, {
                success: false,
                error: message,
                latencyMs,
                status,
              });
            }
            return;
          }

          // ================================================================
          // GET /api/benchmark/category-stats
          // ================================================================
          if (req.method === 'GET' && pathname === '/api/benchmark/category-stats') {
            const db = getDB();

            try {
              const stats = db.prepare('SELECT * FROM vw_provider_category_performance').all();
              sendJson(res, { success: true, stats });
            } catch {
              sendJson(res, { success: true, stats: [] });
            }
            return;
          }

          // Not handled
          next();
        } catch (error) {
          console.error('[Benchmark Plugin] Error:', error);
          sendError(res, error instanceof Error ? error.message : 'Unknown error', 500);
        }
      });

      console.log('[vite-benchmark-plugin] Initialized');
    },
  };
}

// ============================================================================
// Benchmark Execution
// ============================================================================

async function executeBenchmarkRun(
  runId: string,
  testCaseIds: string[],
  providerIds: string[],
  mode: string,
  signal: AbortSignal
): Promise<void> {
  const db = getDB();

  try {
    // Load test cases
    const placeholders = testCaseIds.map(() => '?').join(',');
    const testCases = db
      .prepare(
        `
      SELECT * FROM benchmark_test_cases
      WHERE id IN (${placeholders})
    `
      )
      .all(...testCaseIds);

    let completed = 0;
    const totalTests = testCases.length * providerIds.length;

    for (const testCase of testCases) {
      if (signal.aborted) break;

      for (const provider of providerIds) {
        if (signal.aborted) break;

        // Update current status
        db.prepare(
          `
          UPDATE benchmark_runs
          SET current_test_case = ?, current_provider = ?
          WHERE id = ?
        `
        ).run((testCase as any).id, provider, runId);

        try {
          // Execute test via chat API
          const tc = testCase as any;
          const startTime = Date.now();

          const response = await fetch('http://localhost:6260/api/chat/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              workspace: 'NCO-Dashboard',
              message: tc.system_prompt
                ? `[System: ${tc.system_prompt}]\n\n${tc.prompt}`
                : tc.prompt,
              ai: provider,
              metadata: {
                source: 'Benchmark',
                benchmarkRunId: runId,
                testCaseId: tc.id,
                workspaceId: 'NCO-Dashboard',
              },
            }),
            signal: AbortSignal.timeout(tc.timeout_ms || 60000),
          });

          const latencyMs = Date.now() - startTime;
          let status = 'success';
          let responseText = '';
          let errorMessage = null;

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            status = response.status === 429 ? 'rate_limited' : 'error';
            errorMessage = (errorData as any).error || `HTTP ${response.status}`;
          } else {
            const result = await response.json();
            responseText = (result as any).response || '';
            if (!responseText) {
              status = 'failure';
              errorMessage = 'Empty response';
            }
          }

          // Calculate scores
          const tokenCount = Math.ceil(responseText.length / 4);
          const speedScore = Math.max(0, Math.round(100 * (1 - latencyMs / (tc.timeout_ms || 60000))));
          const qualityScore =
            status === 'success'
              ? Math.min(100, Math.round((responseText.length / 500) * 40 + 30))
              : 0;
          const totalScore = status === 'success' ? Math.round((qualityScore + speedScore) / 2) : 0;

          // Store result
          const resultId = generateId('br');
          db.prepare(
            `
            INSERT INTO benchmark_results (
              id, run_id, test_case_id, provider_id, status, response,
              error_message, latency_ms, token_count,
              quality_score, speed_score, total_score, evaluated_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'auto')
          `
          ).run(
            resultId,
            runId,
            tc.id,
            provider,
            status,
            responseText.substring(0, 10000),
            errorMessage,
            latencyMs,
            tokenCount,
            qualityScore,
            speedScore,
            totalScore
          );
        } catch (error) {
          // Record error
          const resultId = generateId('br');
          const errorMessage = error instanceof Error ? error.message : String(error);
          const status = errorMessage.includes('timeout') ? 'timeout' : 'error';

          db.prepare(
            `
            INSERT INTO benchmark_results (
              id, run_id, test_case_id, provider_id, status,
              error_message, latency_ms, total_score, evaluated_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'auto')
          `
          ).run(resultId, runId, (testCase as any).id, provider, status, errorMessage, 0);
        }

        completed++;
        const progress = Math.round((completed / totalTests) * 100);

        // Update progress
        db.prepare('UPDATE benchmark_runs SET progress_percent = ? WHERE id = ?').run(progress, runId);

        // Small delay between requests
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    // Calculate summary
    const results = db.prepare('SELECT * FROM benchmark_results WHERE run_id = ?').all(runId);

    const providerScores = new Map<string, number[]>();
    for (const r of results) {
      const result = r as any;
      if (!providerScores.has(result.provider_id)) {
        providerScores.set(result.provider_id, []);
      }
      if (result.status === 'success') {
        providerScores.get(result.provider_id)!.push(result.total_score);
      }
    }

    const rankings = Array.from(providerScores.entries())
      .map(([provider, scores]) => ({
        provider,
        averageScore: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
        testCount: scores.length,
      }))
      .sort((a, b) => b.averageScore - a.averageScore);

    const summary = {
      topProvider: rankings[0]?.provider || null,
      providerRankings: rankings,
      totalTests: results.length,
      successfulTests: results.filter((r: any) => r.status === 'success').length,
    };

    // Mark completed
    db.prepare(
      `
      UPDATE benchmark_runs
      SET status = 'completed',
          completed_at = datetime('now'),
          progress_percent = 100,
          results_summary = ?,
          total_duration_ms = (
            SELECT (julianday(datetime('now')) - julianday(started_at)) * 86400000
          )
      WHERE id = ?
    `
    ).run(JSON.stringify(summary), runId);

    // Update provider summaries
    await updateProviderSummaries(db, providerIds);
  } catch (error) {
    console.error('[Benchmark] Run execution failed:', error);
    db.prepare("UPDATE benchmark_runs SET status = 'failed' WHERE id = ?").run(runId);
  }
}

async function updateProviderSummaries(db: Database.Database, providerIds: string[]): Promise<void> {
  for (const providerId of providerIds) {
    const stats = db
      .prepare(
        `
      SELECT
        COUNT(*) as total,
        AVG(total_score) as avg_score,
        SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate,
        SUM(CASE WHEN status = 'timeout' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as timeout_rate,
        SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as error_rate,
        SUM(CASE WHEN status = 'rate_limited' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as rate_limit_rate
      FROM benchmark_results
      WHERE provider_id = ?
    `
      )
      .get(providerId) as any;

    if (!stats || stats.total === 0) continue;

    // Check if summary exists
    const existing = db
      .prepare('SELECT id FROM ai_provider_benchmark_summary WHERE provider_id = ?')
      .get(providerId);

    if (existing) {
      db.prepare(
        `
        UPDATE ai_provider_benchmark_summary
        SET overall_score = ?,
            success_rate = ?,
            timeout_rate = ?,
            error_rate = ?,
            rate_limit_rate = ?,
            total_benchmarks = ?,
            last_benchmark_at = datetime('now'),
            updated_at = datetime('now')
        WHERE provider_id = ?
      `
      ).run(
        stats.avg_score || 0,
        stats.success_rate || 0,
        stats.timeout_rate || 0,
        stats.error_rate || 0,
        stats.rate_limit_rate || 0,
        stats.total || 0,
        providerId
      );
    } else {
      db.prepare(
        `
        INSERT INTO ai_provider_benchmark_summary (
          id, provider_id, overall_score, success_rate, timeout_rate,
          error_rate, rate_limit_rate, total_benchmarks, last_benchmark_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `
      ).run(
        generateId('sum'),
        providerId,
        stats.avg_score || 0,
        stats.success_rate || 0,
        stats.timeout_rate || 0,
        stats.error_rate || 0,
        stats.rate_limit_rate || 0,
        stats.total || 0
      );
    }
  }

  // Update rankings
  db.prepare(
    `
    UPDATE ai_provider_benchmark_summary
    SET overall_rank = (
      SELECT COUNT(*) + 1
      FROM ai_provider_benchmark_summary b
      WHERE b.overall_score > ai_provider_benchmark_summary.overall_score
    )
  `
  ).run();
}
