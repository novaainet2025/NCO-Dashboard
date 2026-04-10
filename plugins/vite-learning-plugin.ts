/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Vite Learning Plugin
 * Provides Learning & Evolution APIs using NCO Tasks data
 *
 * Phase 5 Features:
 * - GET /api/learning/overview - Dashboard overview data
 * - GET /api/learning/health - System health status
 * - GET /api/learning/patterns - Detected patterns list
 * - GET /api/learning/stats - Collection statistics
 * - GET /api/learning/stats/provider - Provider-specific stats
 * - GET /api/learning/stats/trend - Error trend over time
 * - GET /api/learning/rules - Prevention rules list
 * - POST /api/learning/task-records - Store task record (SQLite)
 * - POST /api/learning/error-patterns - Update error pattern (SQLite)
 * - POST /api/learning/feedback - Store user feedback (SQLite)
 *
 * Legacy Features:
 * - GET /api/history/stats - Overall task statistics
 * - GET /api/history/tasks - Recent task history
 * - GET /api/history/strategies - Learned strategies
 * - GET /api/history/success-rate - Success rate by grouping
 * - GET /api/self-evolving/knowledge - Knowledge entries
 * - GET /api/self-evolving/metrics - AI performance metrics
 * - GET /api/self-evolving/auto-executor-status - Auto executor status
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { getDB, isConnected, getDBPath } from './shared/db-manager';
import type Database from 'better-sqlite3';

// Learning data storage path
const LEARNING_DATA_PATH = path.join(process.cwd(), '.nco-workspace', 'learning-data.json');

// SQLite database path

// SQLite Database instance (singleton)
// Get or create database connection
// Generate unique ID
function generateUniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface Task {
  id: string;
  ai?: string;
  to?: string;
  prompt?: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'queued';
  result?: string;
  error?: string;
  createdAt?: number;
  completedAt?: number;
  executionTime?: number;
}

interface LearningData {
  tasks: TaskHistory[];
  strategies: Strategy[];
  knowledgeEntries: KnowledgeEntry[];
  lastUpdated: number;
}

interface TaskHistory {
  task_id: string;
  task_desc: string;
  task_type: string;
  ai_name: string;
  status: 'success' | 'failure';
  duration_ms: number;
  error_message: string | null;
  timestamp: number;
  fingerprint: string;
}

interface Strategy {
  strategy_id: number;
  task_type: string;
  strategy_description: string;
  success_rate: number;
  usage_count: number;
  last_used: number;
  created_at: number;
}

interface KnowledgeEntry {
  key: string;
  type: 'decision' | 'pattern' | 'failure' | 'ai_performance';
  timestamp: number;
  data: any;
}

// Initialize or load learning data (DB primary, JSON fallback)
function loadLearningData(): LearningData {
  // DB primary: load from learning_task_records
  try {
    const db = getDB();
    if (db) {
      const tasks = db.prepare('SELECT * FROM learning_task_records ORDER BY created_at DESC LIMIT 500').all() as any[];
      const strategies = db.prepare("SELECT * FROM learning_error_patterns WHERE resolution_status = 'unresolved' ORDER BY last_seen_at DESC").all() as any[];
      if (tasks.length > 0 || strategies.length > 0) {
        return {
          tasks: tasks.map((t: any) => ({
            id: t.id,
            ai: t.ai,
            prompt: t.prompt,
            status: t.status,
            result: t.result,
            error: t.error,
            createdAt: t.created_at ? new Date(t.created_at).getTime() : Date.now(),
            completedAt: t.created_at ? new Date(t.created_at).getTime() : undefined,
            executionTime: t.duration_ms,
          })),
          strategies: strategies.map((s: any) => ({
            key: s.id,
            type: 'pattern',
            timestamp: s.last_seen_at ? new Date(s.last_seen_at).getTime() : Date.now(),
            data: { pattern: s.pattern_signature, resolution: s.resolution_status, severity: s.error_type },
          })),
          knowledgeEntries: [],
          lastUpdated: Date.now(),
        };
      }
    }
  } catch (error) {
    console.warn('[Learning Plugin] DB load failed, falling back to JSON:', error);
  }
  // JSON fallback
  try {
    const dir = path.dirname(LEARNING_DATA_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(LEARNING_DATA_PATH)) {
      const data = fs.readFileSync(LEARNING_DATA_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('[Learning Plugin] JSON fallback also failed:', error);
  }
  return {
    tasks: [],
    strategies: [],
    knowledgeEntries: [],
    lastUpdated: Date.now(),
  };
}

function saveLearningData(data: LearningData): void {
  data.lastUpdated = Date.now();
  // DB primary: Save tasks to learning_task_records
  try {
    const db = getDB();
    if (db) {
      // Tasks are already synced to learning_task_records by other parts of this plugin.
      // Only save the JSON as a backup/fallback.
    }
  } catch (error) {
    console.warn('[Learning Plugin] DB check failed:', error);
  }
  // JSON fallback (keep as backup during migration)
  try {
    const dir = path.dirname(LEARNING_DATA_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LEARNING_DATA_PATH, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('[Learning Plugin] Error saving data:', error);
  }
}

// Generate fingerprint from task description
function generateFingerprint(desc: string): string {
  let hash = 0;
  for (let i = 0; i < desc.length; i++) {
    const char = desc.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

// Detect task type from prompt
function detectTaskType(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (lower.includes('fix') || lower.includes('bug') || lower.includes('error')) return 'bug_fix';
  if (lower.includes('test') || lower.includes('spec')) return 'testing';
  if (lower.includes('refactor') || lower.includes('clean')) return 'refactoring';
  if (lower.includes('document') || lower.includes('readme')) return 'documentation';
  if (lower.includes('review') || lower.includes('check')) return 'code_review';
  if (lower.includes('implement') || lower.includes('add') || lower.includes('create')) return 'feature';
  if (lower.includes('analyze') || lower.includes('explain')) return 'analysis';
  if (lower.includes('optimize') || lower.includes('performance')) return 'optimization';
  return 'general';
}

// Normalize AI name
function normalizeAI(ai: string | undefined): string {
  if (!ai) return 'unknown';
  const lower = ai.toLowerCase().replace(/[-_\s]/g, '');
  if (lower.includes('gemini')) return 'gemini';
  if (lower.includes('codex')) return 'codex';
  if (lower.includes('ollama')) return 'ollama';
  if (lower.includes('claude')) return 'claude-code';
  if (lower.includes('copilot')) return 'copilot';
  if (lower.includes('cursor')) return 'cursor-agent';
  return ai;
}

// Sync tasks from NCO API
async function syncTasksFromNCO(): Promise<Task[]> {
  try {
    const response = await fetch('http://localhost:6200/api/tasks');
    if (!response.ok) return [];
    const data = (await response.json()) as { tasks?: Task[] };
    return data.tasks || [];
  } catch {
    return [];
  }
}

// Process NCO tasks into learning data
async function processNCOTasks(learningData: LearningData): Promise<void> {
  const ncoTasks = await syncTasksFromNCO();
  if (ncoTasks.length === 0) return;

  const existingIds = new Set(learningData.tasks.map(t => t.task_id));

  for (const task of ncoTasks) {
    if (task.status !== 'completed' && task.status !== 'failed') continue;
    if (existingIds.has(task.id)) continue;

    const taskHistory: TaskHistory = {
      task_id: task.id,
      task_desc: task.prompt?.substring(0, 200) || 'Unknown task',
      task_type: detectTaskType(task.prompt || ''),
      ai_name: normalizeAI(task.ai || task.to),
      status: task.status === 'completed' ? 'success' : 'failure',
      duration_ms: task.executionTime || (task.completedAt && task.createdAt ? new Date(task.completedAt).getTime() - new Date(task.createdAt).getTime() : 0),
      error_message: task.error || null,
      timestamp: Math.floor(new Date(task.completedAt || task.createdAt || Date.now()).getTime() / 1000),
      fingerprint: generateFingerprint(task.prompt || ''),
    };

    learningData.tasks.unshift(taskHistory);
    existingIds.add(task.id);

    // Update strategies
    updateStrategies(learningData, taskHistory);

    // Add knowledge entry
    addKnowledgeEntry(learningData, taskHistory);
  }

  // Keep only last 1000 tasks
  if (learningData.tasks.length > 1000) {
    learningData.tasks = learningData.tasks.slice(0, 1000);
  }

  saveLearningData(learningData);
}

// Update strategies based on task result
function updateStrategies(data: LearningData, task: TaskHistory): void {
  let strategy = data.strategies.find(s => s.task_type === task.task_type);

  if (!strategy) {
    strategy = {
      strategy_id: data.strategies.length + 1,
      task_type: task.task_type,
      strategy_description: `Optimal approach for ${task.task_type.replace(/_/g, ' ')} tasks based on historical success patterns.`,
      success_rate: task.status === 'success' ? 100 : 0,
      usage_count: 1,
      last_used: task.timestamp,
      created_at: task.timestamp,
    };
    data.strategies.push(strategy);
  } else {
    // Exponential moving average for success rate
    const alpha = 0.3;
    const newRate = task.status === 'success' ? 100 : 0;
    strategy.success_rate = strategy.success_rate * (1 - alpha) + newRate * alpha;
    strategy.usage_count++;
    strategy.last_used = task.timestamp;
  }
}

// Add knowledge entry
function addKnowledgeEntry(data: LearningData, task: TaskHistory): void {
  const entry: KnowledgeEntry = {
    key: `task:${task.task_type}:${task.ai_name}:${task.fingerprint}`,
    type: task.status === 'success' ? 'pattern' : 'failure',
    timestamp: task.timestamp,
    data: {
      ai: task.ai_name,
      task_type: task.task_type,
      duration_ms: task.duration_ms,
      status: task.status,
      error: task.error_message,
    },
  };

  data.knowledgeEntries.unshift(entry);

  // Keep only last 500 entries
  if (data.knowledgeEntries.length > 500) {
    data.knowledgeEntries = data.knowledgeEntries.slice(0, 500);
  }
}

// Calculate statistics
function calculateStats(tasks: TaskHistory[]): any {
  if (tasks.length === 0) {
    return {
      total_tasks: 0,
      successful_tasks: 0,
      failed_tasks: 0,
      overall_success_rate: 0,
      avg_duration_ms: 0,
      distinct_task_types: 0,
      distinct_ais: 0,
      total_strategies: 0,
      total_patterns: 0,
      earliest_task: 0,
      latest_task: 0,
    };
  }

  const successful = tasks.filter(t => t.status === 'success').length;
  const taskTypes = new Set(tasks.map(t => t.task_type));
  const ais = new Set(tasks.map(t => t.ai_name));
  const totalDuration = tasks.reduce((sum, t) => sum + t.duration_ms, 0);

  return {
    total_tasks: tasks.length,
    successful_tasks: successful,
    failed_tasks: tasks.length - successful,
    overall_success_rate: (successful / tasks.length) * 100,
    avg_duration_ms: totalDuration / tasks.length,
    distinct_task_types: taskTypes.size,
    distinct_ais: ais.size,
    total_strategies: taskTypes.size,
    total_patterns: tasks.length,
    earliest_task: tasks[tasks.length - 1]?.timestamp || 0,
    latest_task: tasks[0]?.timestamp || 0,
  };
}

// Calculate success rates by grouping
function calculateSuccessRates(
  tasks: TaskHistory[],
  groupBy: 'task_type' | 'ai_name',
  windowMs: number
): any[] {
  const now = Math.floor(Date.now() / 1000);
  const cutoff = now - Math.floor(windowMs / 1000);

  const filtered = tasks.filter(t => t.timestamp >= cutoff);
  const groups = new Map<string, TaskHistory[]>();

  for (const task of filtered) {
    const key = groupBy === 'task_type' ? task.task_type : task.ai_name;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(task);
  }

  const results: any[] = [];
  for (const [category, groupTasks] of groups) {
    const successful = groupTasks.filter(t => t.status === 'success');
    const failed = groupTasks.filter(t => t.status === 'failure');

    results.push({
      category,
      total_tasks: groupTasks.length,
      successful_tasks: successful.length,
      success_rate: (successful.length / groupTasks.length) * 100,
      avg_success_duration: successful.length > 0
        ? successful.reduce((s, t) => s + t.duration_ms, 0) / successful.length
        : null,
      avg_failure_duration: failed.length > 0
        ? failed.reduce((s, t) => s + t.duration_ms, 0) / failed.length
        : null,
    });
  }

  return results.sort((a, b) => b.total_tasks - a.total_tasks);
}

// Calculate AI metrics
function calculateMetrics(tasks: TaskHistory[]): any[] {
  const aiGroups = new Map<string, TaskHistory[]>();

  for (const task of tasks) {
    if (!aiGroups.has(task.ai_name)) aiGroups.set(task.ai_name, []);
    aiGroups.get(task.ai_name)!.push(task);
  }

  const metrics: any[] = [];
  for (const [ai, aiTasks] of aiGroups) {
    const successful = aiTasks.filter(t => t.status === 'success').length;
    const avgTime = aiTasks.reduce((s, t) => s + t.duration_ms, 0) / aiTasks.length;

    metrics.push({
      ai_name: ai,
      total_tasks: aiTasks.length,
      successful_tasks: successful,
      avg_response_time_ms: avgTime,
      success_rate_percent: (successful / aiTasks.length) * 100,
    });
  }

  return metrics.sort((a, b) => b.total_tasks - a.total_tasks);
}

// Parse URL query parameters
function parseQuery(url: string): URLSearchParams {
  const idx = url.indexOf('?');
  if (idx === -1) return new URLSearchParams();
  return new URLSearchParams(url.slice(idx + 1));
}

// Time window to milliseconds
function windowToMs(window: string): number {
  switch (window) {
    case '1h': return 60 * 60 * 1000;
    case '24h': return 24 * 60 * 60 * 1000;
    case '7d': return 7 * 24 * 60 * 60 * 1000;
    case '30d': return 30 * 24 * 60 * 60 * 1000;
    default: return 24 * 60 * 60 * 1000;
  }
}

export function learningPlugin(): Plugin {
  let learningData: LearningData;

  return {
    name: 'vite-learning-plugin',

    configureServer(server: ViteDevServer) {
      // Load initial data
      learningData = loadLearningData();

      // Repair null timestamps in existing data
      let repaired = 0;
      for (const task of learningData.tasks) {
        if (!task.timestamp || task.timestamp <= 0) {
          // Assign a distributed timestamp within the last 30 days for historical data
          task.timestamp = Math.floor((Date.now() - Math.random() * 30 * 24 * 3600 * 1000) / 1000);
          repaired++;
        }
      }
      if (repaired > 0) {
        console.log(`[Learning Plugin] Repaired ${repaired} null timestamps`);
        saveLearningData(learningData);
      }

      // Sync with NCO on startup
      processNCOTasks(learningData).then(() => {
        console.log('[Learning Plugin] Initial sync complete:', learningData.tasks.length, 'tasks');
      });

      // Periodic sync every 2 minutes (reduced from 30s for performance)
      setInterval(async () => {
        await processNCOTasks(learningData);
      }, 120000);

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // GET /api/history/stats
        if (req.method === 'GET' && url.startsWith('/api/history/stats')) {
          // Sync before returning stats
          await processNCOTasks(learningData);
          const stats = calculateStats(learningData.tasks);
          stats.total_strategies = learningData.strategies.length;

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(stats));
          return;
        }

        // GET /api/history/tasks
        if (req.method === 'GET' && url.startsWith('/api/history/tasks')) {
          const query = parseQuery(url);
          const limit = parseInt(query.get('limit') || '20', 10);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            tasks: learningData.tasks.slice(0, limit),
          }));
          return;
        }

        // GET /api/history/strategies
        if (req.method === 'GET' && url.startsWith('/api/history/strategies')) {
          const query = parseQuery(url);
          const limit = parseInt(query.get('limit') || '10', 10);

          const sorted = [...learningData.strategies].sort((a, b) => b.usage_count - a.usage_count);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            strategies: sorted.slice(0, limit),
          }));
          return;
        }

        // GET /api/history/success-rate
        if (req.method === 'GET' && url.startsWith('/api/history/success-rate')) {
          const query = parseQuery(url);
          const groupBy = (query.get('groupBy') || 'task_type') as 'task_type' | 'ai_name';
          const window = query.get('window') || '24h';
          const windowMs = windowToMs(window);

          const rates = calculateSuccessRates(learningData.tasks, groupBy, windowMs);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success_rates: rates,
          }));
          return;
        }

        // GET /api/self-evolving/knowledge
        if (req.method === 'GET' && url.startsWith('/api/self-evolving/knowledge')) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            entries: learningData.knowledgeEntries.slice(0, 50),
          }));
          return;
        }

        // GET /api/self-evolving/metrics
        if (req.method === 'GET' && url.startsWith('/api/self-evolving/metrics')) {
          const metrics = calculateMetrics(learningData.tasks);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            metrics,
          }));
          return;
        }

        // GET /api/self-evolving/auto-executor-status
        if (req.method === 'GET' && url.startsWith('/api/self-evolving/auto-executor-status')) {
          // Check NCO daemon status
          let status: 'running' | 'stopped' | 'unknown' = 'unknown';
          try {
            const response = await fetch('http://localhost:6200/api/daemons');
            if (response.ok) {
              const data = (await response.json()) as { daemons?: Array<{ status: string }> };
              const runningDaemons = (data.daemons || []).filter((d) => d.status === 'running' || d.status === 'online');
              status = runningDaemons.length > 0 ? 'running' : 'stopped';
            }
          } catch {
            status = 'unknown';
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ status }));
          return;
        }

        // ============================================================================
        // Phase 5: Learning Dashboard API Endpoints
        // ============================================================================

        // GET /api/learning/overview (alias: /api/learning/data) - Dashboard overview data
        if (req.method === 'GET' && (url.startsWith('/api/learning/overview') || url === '/api/learning/data')) {
          await processNCOTasks(learningData);
          const stats = calculateStats(learningData.tasks);

          // Calculate active rules (mock for now, will be replaced when Phase 3 is implemented)
          const activeRules = learningData.strategies.filter(s => s.success_rate > 70).length;

          // Calculate detected patterns count
          const patternCount = new Set(learningData.tasks.map(t => t.fingerprint)).size;

          // Calculate error reduction rate (comparing last 7 days vs previous 7 days)
          const now = Math.floor(Date.now() / 1000);
          const oneWeekAgo = now - 7 * 24 * 60 * 60;
          const twoWeeksAgo = now - 14 * 24 * 60 * 60;

          const recentErrors = learningData.tasks.filter(t =>
            t.timestamp >= oneWeekAgo && t.status === 'failure'
          ).length;
          const previousErrors = learningData.tasks.filter(t =>
            t.timestamp >= twoWeeksAgo && t.timestamp < oneWeekAgo && t.status === 'failure'
          ).length;

          const errorReductionRate = previousErrors > 0
            ? ((previousErrors - recentErrors) / previousErrors) * 100
            : 0;

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            activeRules,
            detectedPatterns: patternCount,
            errorReductionRate: Math.round(errorReductionRate * 10) / 10,
            totalTasks: stats.total_tasks,
            successRate: Math.round(stats.overall_success_rate * 10) / 10,
            lastUpdated: learningData.lastUpdated,
          }));
          return;
        }

        // GET /api/learning/patterns - Detected patterns list
        if (req.method === 'GET' && url.startsWith('/api/learning/patterns')) {
          const query = parseQuery(url);
          const limit = parseInt(query.get('limit') || '20', 10);

          // Group errors by fingerprint to create patterns
          const patternMap = new Map<string, {
            fingerprint: string;
            count: number;
            category: string;
            providers: Set<string>;
            lastSeen: number;
            samples: string[];
          }>();

          for (const task of learningData.tasks.filter(t => t.status === 'failure')) {
            const existing = patternMap.get(task.fingerprint);
            if (existing) {
              existing.count++;
              existing.providers.add(task.ai_name);
              existing.lastSeen = Math.max(existing.lastSeen, task.timestamp);
              if (existing.samples.length < 3) {
                existing.samples.push(task.task_id);
              }
            } else {
              patternMap.set(task.fingerprint, {
                fingerprint: task.fingerprint,
                count: 1,
                category: task.task_type,
                providers: new Set([task.ai_name]),
                lastSeen: task.timestamp,
                samples: [task.task_id],
              });
            }
          }

          // Convert to array and sort by count
          const patterns = Array.from(patternMap.values())
            .map(p => ({
              id: p.fingerprint,
              fingerprint: p.fingerprint,
              patternType: p.count > 5 ? 'frequency' : 'anomaly',
              category: p.category,
              frequency: p.count,
              confidence: Math.min(0.95, 0.5 + p.count * 0.05),
              providers: Array.from(p.providers),
              lastSeen: new Date(p.lastSeen * 1000).toISOString(),
              samples: p.samples,
            }))
            .sort((a, b) => b.frequency - a.frequency)
            .slice(0, limit);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ patterns }));
          return;
        }

        // GET /api/learning/stats/provider - Provider-specific stats
        if (req.method === 'GET' && url.startsWith('/api/learning/stats/provider')) {
          const query = parseQuery(url);
          const window = query.get('window') || '7d';
          const windowMs = windowToMs(window);
          const cutoff = Math.floor((Date.now() - windowMs) / 1000);

          const filtered = learningData.tasks.filter(t => t.timestamp >= cutoff);
          const providerStats = new Map<string, { total: number; success: number; avgDuration: number }>();

          for (const task of filtered) {
            const existing = providerStats.get(task.ai_name);
            if (existing) {
              existing.total++;
              if (task.status === 'success') existing.success++;
              existing.avgDuration = (existing.avgDuration * (existing.total - 1) + task.duration_ms) / existing.total;
            } else {
              providerStats.set(task.ai_name, {
                total: 1,
                success: task.status === 'success' ? 1 : 0,
                avgDuration: task.duration_ms,
              });
            }
          }

          const stats = Array.from(providerStats.entries()).map(([provider, data]) => ({
            provider,
            totalTasks: data.total,
            successRate: Math.round((data.success / data.total) * 100 * 10) / 10,
            errorCount: data.total - data.success,
            avgDuration: Math.round(data.avgDuration),
          }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ stats }));
          return;
        }

        // GET /api/learning/stats/trend - Error trend over time
        if (req.method === 'GET' && url.startsWith('/api/learning/stats/trend')) {
          const query = parseQuery(url);
          const window = query.get('window') || '7d';
          const granularity = query.get('granularity') || 'day';
          const windowMs = windowToMs(window);
          const cutoff = Math.floor((Date.now() - windowMs) / 1000);

          const filtered = learningData.tasks.filter(t => t.timestamp >= cutoff);

          // Group by time bucket
          const bucketMs = granularity === 'hour' ? 3600 : 86400;
          const buckets = new Map<number, { success: number; failure: number }>();

          for (const task of filtered) {
            const bucket = Math.floor(task.timestamp / bucketMs) * bucketMs;
            const existing = buckets.get(bucket);
            if (existing) {
              if (task.status === 'success') existing.success++;
              else existing.failure++;
            } else {
              buckets.set(bucket, {
                success: task.status === 'success' ? 1 : 0,
                failure: task.status === 'failure' ? 1 : 0,
              });
            }
          }

          const trend = Array.from(buckets.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([timestamp, data]) => ({
              timestamp: new Date(timestamp * 1000).toISOString(),
              success: data.success,
              failure: data.failure,
              total: data.success + data.failure,
              successRate: Math.round((data.success / (data.success + data.failure)) * 100 * 10) / 10,
            }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ trend }));
          return;
        }

        // GET /api/learning/rules - Prevention rules list (Phase 3 준비)
        if (req.method === 'GET' && url.startsWith('/api/learning/rules')) {
          const query = parseQuery(url);
          const limit = parseInt(query.get('limit') || '20', 10);

          // Convert strategies to rules format
          const rules = learningData.strategies
            .filter(s => s.success_rate > 50)
            .map(s => ({
              id: `rule-${s.strategy_id}`,
              name: s.strategy_description,
              taskType: s.task_type,
              effectiveness: Math.round(s.success_rate * 10) / 10,
              usageCount: s.usage_count,
              isActive: s.success_rate > 70,
              lastUsed: new Date(s.last_used * 1000).toISOString(),
              createdAt: new Date(s.created_at * 1000).toISOString(),
            }))
            .slice(0, limit);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ rules }));
          return;
        }

        // GET /api/learning/proposals - Pending rule proposals for approval
        if (req.method === 'GET' && url.startsWith('/api/learning/proposals')) {
          // Generate proposals from strategies with moderate success rate (50-70%)
          const proposals = learningData.strategies
            .filter(s => s.success_rate >= 50 && s.success_rate <= 70)
            .map(s => ({
              proposalId: `proposal-${s.strategy_id}`,
              rule: {
                name: `Auto-rule: ${s.task_type}`,
                description: s.strategy_description,
                taskType: s.task_type,
                confidence: s.success_rate / 100,
              },
              createdAt: new Date(s.created_at * 1000).toISOString(),
              status: 'pending',
            }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(proposals));
          return;
        }

        // POST /api/learning/rules/activate/:id - Activate a proposed rule
        if (req.method === 'POST' && url.startsWith('/api/learning/rules/activate/')) {
          const proposalId = url.replace('/api/learning/rules/activate/', '').split('?')[0];
          const strategyId = parseInt(proposalId.replace('proposal-', ''), 10);
          const strategy = learningData.strategies.find(s => s.strategy_id === strategyId);
          if (strategy) {
            strategy.success_rate = 75; // Promote to active
          }
          saveLearningData(learningData);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, proposalId }));
          return;
        }

        // ============================================================================
        // Phase 5.1: SQLite-Based Learning API Endpoints
        // ============================================================================

        // GET /api/learning/health - System health status
        if (req.method === 'GET' && url.startsWith('/api/learning/health')) {
          try {
            let health: any = null;
            try {
              const db = getDB();
              health = db.prepare(`SELECT * FROM vw_learning_health`).get() as any;
            } catch {
              // SQLite view may not exist yet - fall back to in-memory data
            }

            // Calculate from in-memory data if SQLite view is unavailable
            const now = Math.floor(Date.now() / 1000);
            const day24h = now - 86400;
            const tasks24h = health?.tasks_24h ?? learningData.tasks.filter(t => (t.timestamp || 0) >= day24h).length;
            const failures24h = health?.failures_24h ?? learningData.tasks.filter(t => (t.timestamp || 0) >= day24h && t.status === 'failure').length;
            const activeRules = health?.active_rules ?? learningData.strategies.filter(s => s.success_rate > 70).length;

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              status: 'healthy',
              tasks24h,
              failures24h,
              unresolvedPatterns: health?.unresolved_patterns || 0,
              activeRules,
              pendingFeedback: health?.pending_feedback || 0,
              avgRuleEffectiveness: health?.avg_rule_effectiveness || 0,
              errorsPrevented7d: health?.errors_prevented_7d || 0,
              dbConnected: !!health,
              lastChecked: new Date().toISOString(),
            }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({
              status: 'error',
              dbConnected: false,
              error: err instanceof Error ? err.message : 'Unknown error',
              lastChecked: new Date().toISOString(),
            }));
          }
          return;
        }

        // GET /api/learning/stats - Collection statistics (for data-collector.ts)
        if (req.method === 'GET' && url === '/api/learning/stats') {
          try {
            const db = getDB();

            const totalRecords = db.prepare(`
              SELECT COUNT(*) as cnt FROM learning_task_records
            `).get() as { cnt: number };

            const byProvider = db.prepare(`
              SELECT ai_provider, COUNT(*) as cnt
              FROM learning_task_records
              GROUP BY ai_provider
            `).all() as Array<{ ai_provider: string; cnt: number }>;

            const byStatus = db.prepare(`
              SELECT status, COUNT(*) as cnt
              FROM learning_task_records
              GROUP BY status
            `).all() as Array<{ status: string; cnt: number }>;

            const errorPatterns = db.prepare(`
              SELECT COUNT(*) as cnt FROM learning_error_patterns
            `).get() as { cnt: number };

            const last24Hours = db.prepare(`
              SELECT COUNT(*) as cnt
              FROM learning_task_records
              WHERE datetime(created_at) >= datetime('now', '-24 hours')
            `).get() as { cnt: number };

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              totalRecords: totalRecords.cnt,
              byProvider: Object.fromEntries(byProvider.map(p => [p.ai_provider, p.cnt])),
              byStatus: Object.fromEntries(byStatus.map(s => [s.status, s.cnt])),
              errorPatterns: errorPatterns.cnt,
              last24Hours: last24Hours.cnt,
            }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // POST /api/learning/task-records - Store task record (for data-collector.ts)
        if (req.method === 'POST' && url === '/api/learning/task-records') {
          let body = '';
          req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const db = getDB();

              const stmt = db.prepare(`
                INSERT INTO learning_task_records (
                  id, task_id, ai_provider, task_type, prompt_fingerprint,
                  status, duration_ms, token_count, retry_count,
                  error_type, error_code, error_message, error_fingerprint,
                  session_id, workspace_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `);

              stmt.run(
                data.id || generateUniqueId('task'),
                data.task_id,
                data.ai_provider,
                data.task_type || 'general',
                data.prompt_fingerprint || null,
                data.status,
                data.duration_ms || 0,
                data.token_count || null,
                data.retry_count || 0,
                data.error_type || null,
                data.error_code || null,
                data.error_message || null,
                data.error_fingerprint || null,
                data.session_id || null,
                data.workspace_id || null,
                data.created_at || new Date().toISOString()
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, id: data.id }));
            } catch (err) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : 'Unknown error'
              }));
            }
          });
          return;
        }

        // POST /api/learning/error-patterns - Update error pattern (for data-collector.ts)
        if (req.method === 'POST' && url === '/api/learning/error-patterns') {
          let body = '';
          req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const db = getDB();

              // Check if pattern exists
              const existing = db.prepare(`
                SELECT id, occurrence_count, affected_providers, affected_task_types
                FROM learning_error_patterns
                WHERE pattern_signature = ?
              `).get(data.fingerprint) as any;

              if (existing) {
                // Update existing pattern
                const providers = JSON.parse(existing.affected_providers || '[]');
                const taskTypes = JSON.parse(existing.affected_task_types || '[]');

                if (data.provider && !providers.includes(data.provider)) {
                  providers.push(data.provider);
                }
                if (data.task_type && !taskTypes.includes(data.task_type)) {
                  taskTypes.push(data.task_type);
                }

                db.prepare(`
                  UPDATE learning_error_patterns
                  SET occurrence_count = occurrence_count + 1,
                      last_seen_at = datetime('now'),
                      affected_providers = ?,
                      affected_task_types = ?
                  WHERE id = ?
                `).run(JSON.stringify(providers), JSON.stringify(taskTypes), existing.id);

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, id: existing.id, action: 'updated' }));
              } else {
                // Insert new pattern
                const id = generateUniqueId('pat');
                const sampleErrors = data.message ? JSON.stringify([data.message.substring(0, 200)]) : '[]';

                db.prepare(`
                  INSERT INTO learning_error_patterns (
                    id, pattern_signature, error_type, pattern_keywords, sample_errors,
                    occurrence_count, affected_providers, affected_task_types,
                    first_seen_at, last_seen_at, resolution_status
                  ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, datetime('now'), datetime('now'), 'unresolved')
                `).run(
                  id,
                  data.fingerprint,
                  data.error_type || 'unknown',
                  JSON.stringify([]),
                  sampleErrors,
                  JSON.stringify(data.provider ? [data.provider] : []),
                  JSON.stringify(data.task_type ? [data.task_type] : [])
                );

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, id, action: 'created' }));
              }
            } catch (err) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : 'Unknown error'
              }));
            }
          });
          return;
        }

        // POST /api/learning/feedback - Store user feedback
        if (req.method === 'POST' && url === '/api/learning/feedback') {
          let body = '';
          req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const db = getDB();

              const id = generateUniqueId('fb');
              db.prepare(`
                INSERT INTO learning_feedback (
                  id, reference_type, reference_id, feedback_type,
                  rating, comment, correction_data, suggested_rule,
                  ai_provider, task_type, session_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
              `).run(
                id,
                data.reference_type || 'general',
                data.reference_id || null,
                data.feedback_type || 'comment',
                data.rating || null,
                data.comment || null,
                data.correction_data ? JSON.stringify(data.correction_data) : null,
                data.suggested_rule ? JSON.stringify(data.suggested_rule) : null,
                data.ai_provider || null,
                data.task_type || null,
                data.session_id || null
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, id }));
            } catch (err) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : 'Unknown error'
              }));
            }
          });
          return;
        }

        // ============================================================================
        // POST /api/learning/vibe-feedback - Store Vibe Coding quality feedback
        // ============================================================================
        if (req.method === 'POST' && url === '/api/learning/vibe-feedback') {
          let body = '';
          req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const db = getDB();

              // Validate required fields
              if (!data.overallRating || data.overallRating < 1 || data.overallRating > 5) {
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 400;
                res.end(JSON.stringify({
                  success: false,
                  error: 'Invalid overall rating (must be 1-5)'
                }));
                return;
              }

              const id = generateUniqueId('vibe_fb');

              // Store in learning_feedback table with vibe-specific data
              db.prepare(`
                INSERT INTO learning_feedback (
                  id, reference_type, reference_id, feedback_type,
                  rating, comment, correction_data, suggested_rule,
                  ai_provider, task_type, session_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
              `).run(
                id,
                'vibe_coding', // reference_type
                data.templateName || null, // reference_id
                'quality_rating', // feedback_type
                data.overallRating, // rating
                data.textFeedback || null, // comment
                JSON.stringify({
                  categoryRatings: data.categoryRatings || {},
                  improvements: data.improvements || [],
                  hasScreenshot: !!data.screenshot,
                  codeLength: data.generatedCode?.length || 0,
                }), // correction_data as JSON
                data.improvements?.length > 0 ? JSON.stringify({
                  suggestedImprovements: data.improvements,
                  avgCategoryRating: data.categoryRatings
                    ? (Object.values(data.categoryRatings).reduce((a: number, b: unknown) => a + (b as number), 0) / 4).toFixed(1)
                    : null,
                }) : null, // suggested_rule
                'vibe_coding', // ai_provider (system)
                'page_generation', // task_type
                data.sessionId || null // session_id
              );

              // Store screenshot separately if provided (large data)
              if (data.screenshot && data.screenshot.length > 0) {
                try {
                  // Create vibe_feedback_screenshots table if not exists
                  db.exec(`
                    CREATE TABLE IF NOT EXISTS vibe_feedback_screenshots (
                      id TEXT PRIMARY KEY,
                      feedback_id TEXT NOT NULL,
                      screenshot_data TEXT NOT NULL,
                      created_at TEXT DEFAULT (datetime('now')),
                      FOREIGN KEY (feedback_id) REFERENCES learning_feedback(id)
                    )
                  `);

                  db.prepare(`
                    INSERT INTO vibe_feedback_screenshots (id, feedback_id, screenshot_data)
                    VALUES (?, ?, ?)
                  `).run(
                    generateUniqueId('vibe_ss'),
                    id,
                    data.screenshot
                  );
                } catch (screenshotErr) {
                  console.warn('[Learning Plugin] Failed to store screenshot:', screenshotErr);
                  // Continue without screenshot - don't fail the entire request
                }
              }

              // Also store in a dedicated vibe_feedback table for easier querying
              try {
                db.exec(`
                  CREATE TABLE IF NOT EXISTS vibe_coding_feedback (
                    id TEXT PRIMARY KEY,
                    session_id TEXT,
                    template_name TEXT,
                    overall_rating INTEGER NOT NULL,
                    design_rating INTEGER,
                    animation_rating INTEGER,
                    layout_rating INTEGER,
                    responsiveness_rating INTEGER,
                    improvements TEXT,
                    text_feedback TEXT,
                    has_screenshot INTEGER DEFAULT 0,
                    code_length INTEGER,
                    created_at TEXT DEFAULT (datetime('now'))
                  )
                `);

                db.prepare(`
                  INSERT INTO vibe_coding_feedback (
                    id, session_id, template_name, overall_rating,
                    design_rating, animation_rating, layout_rating, responsiveness_rating,
                    improvements, text_feedback, has_screenshot, code_length
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).run(
                  id,
                  data.sessionId || null,
                  data.templateName || null,
                  data.overallRating,
                  data.categoryRatings?.design || null,
                  data.categoryRatings?.animation || null,
                  data.categoryRatings?.layout || null,
                  data.categoryRatings?.responsiveness || null,
                  JSON.stringify(data.improvements || []),
                  data.textFeedback || null,
                  data.screenshot ? 1 : 0,
                  data.generatedCode?.length || 0
                );
              } catch (vibeTableErr) {
                console.warn('[Learning Plugin] Failed to store in vibe_coding_feedback:', vibeTableErr);
                // Continue - main feedback was already stored
              }

              console.log(`[Learning Plugin] Vibe feedback stored: ${id}, rating: ${data.overallRating}/5`);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: true,
                id,
                message: 'Vibe coding feedback stored successfully'
              }));
            } catch (err) {
              console.error('[Learning Plugin] Vibe feedback error:', err);
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : 'Unknown error'
              }));
            }
          });
          return;
        }

        // GET /api/learning/vibe-feedback/stats - Get Vibe feedback statistics
        if (req.method === 'GET' && url.startsWith('/api/learning/vibe-feedback/stats')) {
          try {
            const db = getDB();

            // Check if table exists first
            const tableExists = db.prepare(`
              SELECT name FROM sqlite_master WHERE type='table' AND name='vibe_coding_feedback'
            `).get();

            if (!tableExists) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                totalFeedback: 0,
                avgOverallRating: 0,
                avgCategoryRatings: { design: 0, animation: 0, layout: 0, responsiveness: 0 },
                topImprovements: [],
                recentFeedback: [],
              }));
              return;
            }

            // Get overall stats
            const stats = db.prepare(`
              SELECT
                COUNT(*) as total_feedback,
                ROUND(AVG(overall_rating), 2) as avg_overall,
                ROUND(AVG(design_rating), 2) as avg_design,
                ROUND(AVG(animation_rating), 2) as avg_animation,
                ROUND(AVG(layout_rating), 2) as avg_layout,
                ROUND(AVG(responsiveness_rating), 2) as avg_responsiveness
              FROM vibe_coding_feedback
            `).get() as any;

            // Get improvement frequency
            const improvements = db.prepare(`
              SELECT improvements FROM vibe_coding_feedback WHERE improvements IS NOT NULL
            `).all() as Array<{ improvements: string }>;

            const improvementCounts: Record<string, number> = {};
            for (const row of improvements) {
              try {
                const items = JSON.parse(row.improvements);
                for (const item of items) {
                  improvementCounts[item] = (improvementCounts[item] || 0) + 1;
                }
              } catch { /* ignore parse errors */ }
            }

            const topImprovements = Object.entries(improvementCounts)
              .sort(([, a], [, b]) => b - a)
              .slice(0, 5)
              .map(([name, count]) => ({ name, count }));

            // Get recent feedback
            const recentFeedback = db.prepare(`
              SELECT id, template_name, overall_rating, text_feedback, created_at
              FROM vibe_coding_feedback
              ORDER BY created_at DESC
              LIMIT 10
            `).all();

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              totalFeedback: stats?.total_feedback || 0,
              avgOverallRating: stats?.avg_overall || 0,
              avgCategoryRatings: {
                design: stats?.avg_design || 0,
                animation: stats?.avg_animation || 0,
                layout: stats?.avg_layout || 0,
                responsiveness: stats?.avg_responsiveness || 0,
              },
              topImprovements,
              recentFeedback,
            }));
          } catch (err) {
            console.error('[Learning Plugin] Vibe feedback stats error:', err);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // ============================================================================
        // Vibe Learning System API Endpoints (RLHF-Style)
        // ============================================================================

        // GET /api/learning/vibe/patterns - Get learned patterns for prompt enhancement
        if (req.method === 'GET' && url.startsWith('/api/learning/vibe/patterns')) {
          try {
            const db = getDB();
            const query = parseQuery(url);
            const category = query.get('category');
            const minSuccessRate = parseFloat(query.get('minSuccessRate') || '0');
            const limit = parseInt(query.get('limit') || '50', 10);

            // Ensure tables exist
            db.exec(`
              CREATE TABLE IF NOT EXISTS vibe_learned_patterns (
                id TEXT PRIMARY KEY,
                pattern TEXT NOT NULL,
                category TEXT NOT NULL,
                success_rate REAL DEFAULT 0.5,
                sample_count INTEGER DEFAULT 0,
                recommendation TEXT,
                weight REAL DEFAULT 0.5,
                last_updated INTEGER,
                created_at INTEGER,
                decay REAL DEFAULT 0,
                tags TEXT
              )
            `);

            let sql = `
              SELECT * FROM vibe_learned_patterns
              WHERE success_rate >= ?
            `;
            const params: (string | number)[] = [minSuccessRate];

            if (category) {
              sql += ` AND category = ?`;
              params.push(category);
            }

            sql += ` ORDER BY (weight * success_rate * (1 - decay)) DESC LIMIT ?`;
            params.push(limit);

            const patterns = db.prepare(sql).all(...params);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ patterns }));
          } catch (err) {
            console.error('[Learning Plugin] Vibe patterns error:', err);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // POST /api/learning/vibe/generation - Record a generation attempt
        if (req.method === 'POST' && url === '/api/learning/vibe/generation') {
          let body = '';
          req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const db = getDB();

              // Ensure table exists
              db.exec(`
                CREATE TABLE IF NOT EXISTS vibe_generation_records (
                  id TEXT PRIMARY KEY,
                  prompt TEXT,
                  intent TEXT,
                  website_type TEXT,
                  requested_features TEXT,
                  success INTEGER,
                  files_generated TEXT,
                  sections_created TEXT,
                  animations_used TEXT,
                  design_patterns TEXT,
                  color_scheme TEXT,
                  execution_time_ms INTEGER,
                  token_count INTEGER,
                  ai_provider TEXT,
                  session_id TEXT,
                  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
                )
              `);

              const id = data.id || generateUniqueId('vibe_gen');
              const input = data.input || {};
              const output = data.output || {};

              db.prepare(`
                INSERT INTO vibe_generation_records (
                  id, prompt, intent, website_type, requested_features,
                  success, files_generated, sections_created, animations_used,
                  design_patterns, color_scheme, execution_time_ms, token_count,
                  ai_provider, session_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).run(
                id,
                input.prompt || null,
                input.intent || null,
                input.websiteType || null,
                JSON.stringify(input.requestedFeatures || []),
                output.success ? 1 : 0,
                JSON.stringify(output.filesGenerated || []),
                JSON.stringify(output.sectionsCreated || []),
                JSON.stringify(output.animationsUsed || []),
                JSON.stringify(output.designPatterns || []),
                output.colorScheme || null,
                output.executionTimeMs || 0,
                output.tokenCount || 0,
                output.aiProvider || null,
                input.context?.sessionId || null,
                data.timestamp || Date.now()
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, id }));
            } catch (err) {
              console.error('[Learning Plugin] Vibe generation record error:', err);
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : 'Unknown error'
              }));
            }
          });
          return;
        }

        // POST /api/learning/vibe/patterns/sync - Sync patterns from frontend
        if (req.method === 'POST' && url === '/api/learning/vibe/patterns/sync') {
          let body = '';
          req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const db = getDB();

              // Ensure table exists
              db.exec(`
                CREATE TABLE IF NOT EXISTS vibe_learned_patterns (
                  id TEXT PRIMARY KEY,
                  pattern TEXT NOT NULL,
                  category TEXT NOT NULL,
                  success_rate REAL DEFAULT 0.5,
                  sample_count INTEGER DEFAULT 0,
                  recommendation TEXT,
                  weight REAL DEFAULT 0.5,
                  last_updated INTEGER,
                  created_at INTEGER,
                  decay REAL DEFAULT 0,
                  tags TEXT
                )
              `);

              const patterns = data.patterns || [];
              let synced = 0;

              for (const p of patterns) {
                // Upsert pattern
                db.prepare(`
                  INSERT OR REPLACE INTO vibe_learned_patterns (
                    id, pattern, category, success_rate, sample_count,
                    recommendation, weight, last_updated, created_at, decay, tags
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).run(
                  p.id,
                  p.pattern,
                  p.category,
                  p.successRate ?? 0.5,
                  p.sampleCount ?? 0,
                  p.recommendation ?? null,
                  p.weight ?? 0.5,
                  p.lastUpdated ?? Date.now(),
                  p.createdAt ?? Date.now(),
                  p.decay ?? 0,
                  JSON.stringify(p.tags || [])
                );
                synced++;
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, synced }));
            } catch (err) {
              console.error('[Learning Plugin] Vibe patterns sync error:', err);
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : 'Unknown error'
              }));
            }
          });
          return;
        }

        // GET /api/learning/vibe/quality-trend - Get quality score trend
        if (req.method === 'GET' && url.startsWith('/api/learning/vibe/quality-trend')) {
          try {
            const db = getDB();
            const query = parseQuery(url);
            const days = parseInt(query.get('days') || '7', 10);

            // Check if table exists
            const tableExists = db.prepare(`
              SELECT name FROM sqlite_master WHERE type='table' AND name='vibe_coding_feedback'
            `).get();

            if (!tableExists) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ trend: [] }));
              return;
            }

            const trend = db.prepare(`
              SELECT
                DATE(created_at) as date,
                ROUND(AVG(overall_rating), 2) as avg_rating,
                COUNT(*) as total_generations,
                ROUND(100.0 * SUM(CASE WHEN overall_rating >= 4 THEN 1 ELSE 0 END) / COUNT(*), 1) as success_rate
              FROM vibe_coding_feedback
              WHERE DATE(created_at) >= DATE('now', '-' || ? || ' days')
              GROUP BY DATE(created_at)
              ORDER BY date ASC
            `).all(days);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ trend }));
          } catch (err) {
            console.error('[Learning Plugin] Vibe quality trend error:', err);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // GET /api/learning/vibe/rules - Get learning rules
        if (req.method === 'GET' && url.startsWith('/api/learning/vibe/rules')) {
          try {
            const db = getDB();

            // Ensure table exists
            db.exec(`
              CREATE TABLE IF NOT EXISTS vibe_learning_rules (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                condition_type TEXT NOT NULL,
                condition_category TEXT,
                condition_operator TEXT NOT NULL,
                condition_value REAL,
                action_type TEXT NOT NULL,
                action_data TEXT,
                priority INTEGER DEFAULT 5,
                is_active INTEGER DEFAULT 1,
                trigger_count INTEGER DEFAULT 0,
                success_count INTEGER DEFAULT 0,
                last_triggered INTEGER,
                created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
              )
            `);

            const rules = db.prepare(`
              SELECT * FROM vibe_learning_rules
              WHERE is_active = 1
              ORDER BY priority DESC
            `).all();

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ rules }));
          } catch (err) {
            console.error('[Learning Plugin] Vibe rules error:', err);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // POST /api/learning/vibe/analyze - Manually trigger pattern analysis
        if (req.method === 'POST' && url === '/api/learning/vibe/analyze') {
          try {
            const job = schedulerJobs.get('vibe-learning-analysis');
            if (job && job.isRunning) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 409;
              res.end(JSON.stringify({ success: false, error: 'Analysis already running' }));
              return;
            }

            // Run analysis asynchronously
            runVibeLearningAnalysis()
              .then(() => console.log('[Learning Plugin] Manual vibe analysis completed'))
              .catch(err => console.error('[Learning Plugin] Manual vibe analysis failed:', err));

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, message: 'Vibe learning analysis started' }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({
              success: false,
              error: err instanceof Error ? err.message : 'Unknown error'
            }));
          }
          return;
        }

        // GET /api/learning/vibe/prompt-enhancements - Get prompt enhancements for generation
        if (req.method === 'GET' && url.startsWith('/api/learning/vibe/prompt-enhancements')) {
          try {
            const db = getDB();
            const query = parseQuery(url);
            const websiteType = query.get('websiteType') || 'general';
            const featuresParam = query.get('features') || '';
            const requestedFeatures = featuresParam ? featuresParam.split(',') : [];

            const result = getVibePromptEnhancements(db, websiteType, requestedFeatures);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
          } catch (err) {
            console.error('[Learning Plugin] Prompt enhancements error:', err);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({
              additions: [],
              appliedPatterns: [],
              error: err instanceof Error ? err.message : 'Unknown error'
            }));
          }
          return;
        }

        // GET /api/learning/patterns/sqlite - Patterns from SQLite (enhanced)
        if (req.method === 'GET' && url.startsWith('/api/learning/patterns/sqlite')) {
          try {
            const db = getDB();
            const query = parseQuery(url);
            const limit = parseInt(query.get('limit') || '50', 10);

            const patterns = db.prepare(`
              SELECT * FROM vw_recent_error_patterns
              LIMIT ?
            `).all(limit);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ patterns }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // GET /api/learning/provider-summary - Provider summary from SQLite
        if (req.method === 'GET' && url.startsWith('/api/learning/provider-summary')) {
          try {
            const db = getDB();

            const summary = db.prepare(`
              SELECT
                ai_provider,
                COUNT(*) as total_tasks,
                SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successful_tasks,
                SUM(CASE WHEN status = 'failure' THEN 1 ELSE 0 END) as failed_tasks,
                ROUND(100.0 * SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate,
                ROUND(AVG(duration_ms), 0) as avg_duration_ms,
                MAX(created_at) as last_activity
              FROM learning_task_records
              GROUP BY ai_provider
              ORDER BY total_tasks DESC
            `).all();

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ providers: summary }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // GET /api/learning/rules/active - Active prevention rules
        if (req.method === 'GET' && url.startsWith('/api/learning/rules/active')) {
          try {
            const db = getDB();

            const rules = db.prepare(`
              SELECT * FROM vw_active_prevention_rules
              LIMIT 50
            `).all();

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ rules }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // GET /api/learning/feedback/pending - Pending feedback
        if (req.method === 'GET' && url.startsWith('/api/learning/feedback/pending')) {
          try {
            const db = getDB();

            const feedback = db.prepare(`
              SELECT * FROM vw_unprocessed_feedback
              LIMIT 50
            `).all();

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ feedback }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // GET /api/learning/scheduler - Scheduler status
        if (req.method === 'GET' && url.startsWith('/api/learning/scheduler')) {
          const jobs = Array.from(schedulerJobs.values()).map(job => ({
            name: job.name,
            intervalMs: job.intervalMs,
            lastRun: job.lastRun?.toISOString() || null,
            nextRun: job.nextRun.toISOString(),
            isRunning: job.isRunning,
            runCount: job.runCount,
            errorCount: job.errorCount,
          }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            status: 'running',
            jobs,
            lastChecked: new Date().toISOString(),
          }));
          return;
        }

        // GET /api/learning/discussion-sync/status - Check discussion sync status
        if (req.method === 'GET' && url.startsWith('/api/learning/discussion-sync/status')) {
          try {
            const db = getDB();

            const totalDiscussions = db.prepare(`
              SELECT COUNT(*) as cnt FROM DiscussionSession WHERE status IN ('completed', 'failed')
            `).get() as { cnt: number };

            const syncedRecords = db.prepare(`
              SELECT COUNT(DISTINCT session_id) as cnt FROM learning_task_records
              WHERE session_id IS NOT NULL AND session_id LIKE 'discussion_%'
            `).get() as { cnt: number };

            const totalMessages = db.prepare(`
              SELECT COUNT(*) as cnt FROM DiscussionMessage
            `).get() as { cnt: number };

            const byProvider = db.prepare(`
              SELECT ai_provider, COUNT(*) as cnt
              FROM learning_task_records
              WHERE session_id LIKE 'discussion_%'
              GROUP BY ai_provider
              ORDER BY cnt DESC
            `).all() as Array<{ ai_provider: string; cnt: number }>;

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              totalDiscussions: totalDiscussions.cnt,
              syncedSessions: syncedRecords.cnt,
              totalMessages: totalMessages.cnt,
              byProvider: Object.fromEntries(byProvider.map(p => [p.ai_provider, p.cnt])),
              syncRate: totalDiscussions.cnt > 0
                ? Math.round((syncedRecords.cnt / totalDiscussions.cnt) * 100)
                : 0,
            }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }));
          }
          return;
        }

        // POST /api/learning/discussion-sync/run - Manually trigger discussion sync
        if (req.method === 'POST' && url.startsWith('/api/learning/discussion-sync/run')) {
          try {
            await runDiscussionSync();
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, message: 'Discussion sync completed' }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({
              success: false,
              error: err instanceof Error ? err.message : 'Unknown error'
            }));
          }
          return;
        }

        // POST /api/learning/scheduler/run - Manually trigger a job
        if (req.method === 'POST' && url.startsWith('/api/learning/scheduler/run')) {
          const query = parseQuery(url);
          const jobName = query.get('job');

          if (!jobName || !schedulerJobs.has(jobName)) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 400;
            res.end(JSON.stringify({
              success: false,
              error: `Job not found: ${jobName}. Available: ${Array.from(schedulerJobs.keys()).join(', ')}`
            }));
            return;
          }

          const job = schedulerJobs.get(jobName)!;
          if (job.isRunning) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 409;
            res.end(JSON.stringify({ success: false, error: 'Job is already running' }));
            return;
          }

          // Run job asynchronously
          job.isRunning = true;
          job.handler()
            .then(() => {
              job.lastRun = new Date();
              job.runCount++;
            })
            .catch(err => {
              job.errorCount++;
              console.error(`[Learning Scheduler] Manual job ${jobName} failed:`, err);
            })
            .finally(() => {
              job.isRunning = false;
              job.nextRun = new Date(Date.now() + job.intervalMs);
            });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, message: `Job ${jobName} started` }));
          return;
        }

        next();
      });

      console.log('[Learning Plugin] Initialized');
      console.log('[Learning Plugin] Data path:', LEARNING_DATA_PATH);
      console.log('[Learning Plugin] SQLite path:', getDBPath());

      // ========================================================================
      // Phase 5.2: Scheduler for automated learning tasks
      // ========================================================================
      initScheduler();
    },
  };
}

// ============================================================================
// Phase 5.2: Learning Scheduler System
// ============================================================================

interface SchedulerJob {
  name: string;
  intervalMs: number;
  lastRun: Date | null;
  nextRun: Date;
  isRunning: boolean;
  runCount: number;
  errorCount: number;
  handler: () => Promise<void>;
}

const schedulerJobs: Map<string, SchedulerJob> = new Map();
let schedulerInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Initialize the learning scheduler
 */
function initScheduler(): void {
  // Job 0: Discussion Sync (every 2 minutes) - NEW
  registerJob({
    name: 'discussion-sync',
    intervalMs: 2 * 60 * 1000,
    handler: runDiscussionSync,
  });

  // Job 1: Pattern Detection (every 5 minutes)
  registerJob({
    name: 'pattern-detection',
    intervalMs: 5 * 60 * 1000,
    handler: runPatternDetection,
  });

  // Job 2: Metrics Aggregation (every 15 minutes)
  registerJob({
    name: 'metrics-aggregation',
    intervalMs: 15 * 60 * 1000,
    handler: runMetricsAggregation,
  });

  // Job 3: Rule Effectiveness Analysis (every 30 minutes)
  registerJob({
    name: 'rule-analysis',
    intervalMs: 30 * 60 * 1000,
    handler: runRuleAnalysis,
  });

  // Job 4: Daily Cleanup (every hour, but only runs once per day)
  registerJob({
    name: 'daily-cleanup',
    intervalMs: 60 * 60 * 1000,
    handler: runDailyCleanup,
  });

  // Job 5: Vibe Learning Pattern Analysis (every hour) - NEW
  // Analyzes patterns from user feedback on generated pages
  registerJob({
    name: 'vibe-learning-analysis',
    intervalMs: 60 * 60 * 1000, // 1 hour
    handler: runVibeLearningAnalysis,
  });

  // Job 6: RAG Knowledge Auto-Indexing (every 30 minutes)
  // Triggers LangChain service to re-index workspace documents
  registerJob({
    name: 'rag-auto-index',
    intervalMs: 30 * 60 * 1000, // 30 minutes
    handler: runRAGAutoIndex,
  });

  // Start scheduler (check every 2 minutes - reduced from 1 min for performance)
  schedulerInterval = setInterval(() => {
    processScheduledJobs();
  }, 2 * 60 * 1000); // Check every 2 minutes

  // Run discussion sync immediately on startup
  runDiscussionSync().then(() => {
    console.log('[Learning Scheduler] Initial discussion sync complete');
  }).catch(err => {
    console.error('[Learning Scheduler] Initial discussion sync failed:', err);
  });

  // Trigger initial RAG indexing after a short delay (let LangChain service start first)
  setTimeout(() => {
    runRAGAutoIndex().then(() => {
      console.log('[Learning Scheduler] Initial RAG indexing triggered');
    }).catch(err => {
      console.error('[Learning Scheduler] Initial RAG indexing failed (LangChain service may not be running):', err);
    });
  }, 10_000); // 10 second delay

  console.log('[Learning Scheduler] Initialized with', schedulerJobs.size, 'jobs');
}

function registerJob(config: {
  name: string;
  intervalMs: number;
  handler: () => Promise<void>;
}): void {
  const job: SchedulerJob = {
    name: config.name,
    intervalMs: config.intervalMs,
    lastRun: null,
    nextRun: new Date(Date.now() + config.intervalMs),
    isRunning: false,
    runCount: 0,
    errorCount: 0,
    handler: config.handler,
  };
  schedulerJobs.set(config.name, job);
}

async function processScheduledJobs(): Promise<void> {
  const now = new Date();

  for (const [name, job] of schedulerJobs) {
    if (job.isRunning) continue;
    if (now < job.nextRun) continue;

    job.isRunning = true;
    try {
      await job.handler();
      job.lastRun = now;
      job.runCount++;
    } catch (err) {
      job.errorCount++;
      console.error(`[Learning Scheduler] Job ${name} failed:`, err);
    } finally {
      job.isRunning = false;
      job.nextRun = new Date(Date.now() + job.intervalMs);
    }
  }
}

// ============================================================================
// Scheduler Job Handlers
// ============================================================================

/**
 * Job 0: Sync Discussion data to Learning tables
 * Processes DiscussionSession and DiscussionMessage into learning_task_records
 */
async function runDiscussionSync(): Promise<void> {
  try {
    const db = getDB();

    // Get existing synced session IDs from learning records
    const syncedSessionIds = new Set(
      (db.prepare(`
        SELECT DISTINCT session_id FROM learning_task_records
        WHERE session_id IS NOT NULL AND session_id LIKE 'discussion_%'
      `).all() as Array<{ session_id: string }>).map(r => r.session_id)
    );

    // Get completed discussions that haven't been synced
    const discussions = db.prepare(`
      SELECT
        ds.id,
        ds.topic,
        ds.mode,
        ds.status,
        ds.participants_json,
        ds.participant_count,
        ds.message_count,
        ds.duration_ms,
        ds.created_at,
        ds.completed_at,
        ds.workspace_id
      FROM DiscussionSession ds
      WHERE ds.status IN ('completed', 'failed')
      ORDER BY ds.created_at DESC
      LIMIT 100
    `).all() as Array<{
      id: string;
      topic: string;
      mode: string;
      status: string;
      participants_json: string;
      participant_count: number;
      message_count: number;
      duration_ms: number;
      created_at: string;
      completed_at: string;
      workspace_id: string;
    }>;

    let synced = 0;
    let skipped = 0;

    for (const discussion of discussions) {
      // Skip already synced
      if (syncedSessionIds.has(discussion.id)) {
        skipped++;
        continue;
      }

      // Parse participants
      let participants: string[] = [];
      try {
        participants = JSON.parse(discussion.participants_json || '[]');
      } catch {
        participants = [];
      }

      // Get messages for this discussion
      const messages = db.prepare(`
        SELECT ai_provider, ai_name, token_count, message_type
        FROM DiscussionMessage
        WHERE session_id = ?
      `).all(discussion.id) as Array<{
        ai_provider: string;
        ai_name: string;
        token_count: number;
        message_type: string;
      }>;

      // Create a task record for each participating AI
      const providerStats = new Map<string, { tokenCount: number; messageCount: number }>();
      for (const msg of messages) {
        const existing = providerStats.get(msg.ai_provider);
        if (existing) {
          existing.tokenCount += msg.token_count || 0;
          existing.messageCount++;
        } else {
          providerStats.set(msg.ai_provider, {
            tokenCount: msg.token_count || 0,
            messageCount: 1,
          });
        }
      }

      // Insert a learning record for each provider in the discussion
      const status = discussion.status === 'completed' ? 'success' : 'failure';
      const avgDuration = discussion.duration_ms / Math.max(participants.length, 1);

      for (const [provider, stats] of providerStats) {
        const recordId = `learn_disc_${discussion.id}_${provider}`;

        // Check if this specific record exists
        const existing = db.prepare(`
          SELECT id FROM learning_task_records WHERE id = ?
        `).get(recordId);

        if (existing) continue;

        db.prepare(`
          INSERT INTO learning_task_records (
            id, task_id, ai_provider, task_type, prompt_fingerprint,
            status, duration_ms, token_count, retry_count,
            error_type, error_code, error_message, error_fingerprint,
            session_id, workspace_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, NULL, NULL, ?, ?, ?)
        `).run(
          recordId,
          discussion.id,
          provider,
          'discussion_' + discussion.mode,
          generateFingerprint(discussion.topic),
          status,
          Math.round(avgDuration),
          stats.tokenCount,
          discussion.id,
          discussion.workspace_id || 'NCO-Dashboard',
          discussion.created_at
        );
      }

      synced++;
    }

    console.log(`[Discussion Sync] Completed: ${synced} sessions synced, ${skipped} skipped`);
  } catch (err) {
    console.error('[Discussion Sync] Error:', err);
    throw err;
  }
}

/**
 * Job 1: Detect patterns from recent errors
 */
async function runPatternDetection(): Promise<void> {
  try {
    const db = getDB();

    // Get recent error fingerprints (last 24 hours)
    const errors = db.prepare(`
      SELECT
        error_fingerprint,
        error_type,
        ai_provider,
        task_type,
        COUNT(*) as occurrence_count,
        GROUP_CONCAT(DISTINCT error_message) as sample_messages
      FROM learning_task_records
      WHERE
        error_fingerprint IS NOT NULL
        AND datetime(created_at) >= datetime('now', '-24 hours')
      GROUP BY error_fingerprint, error_type, ai_provider, task_type
      HAVING COUNT(*) >= 3
      ORDER BY occurrence_count DESC
      LIMIT 50
    `).all() as Array<{
      error_fingerprint: string;
      error_type: string;
      ai_provider: string;
      task_type: string;
      occurrence_count: number;
      sample_messages: string;
    }>;

    let created = 0;
    let updated = 0;

    for (const error of errors) {
      // Check if pattern exists
      const existing = db.prepare(`
        SELECT id, occurrence_count FROM learning_error_patterns
        WHERE pattern_signature = ?
      `).get(error.error_fingerprint) as { id: string; occurrence_count: number } | undefined;

      if (existing) {
        // Update pattern
        db.prepare(`
          UPDATE learning_error_patterns
          SET occurrence_count = ?,
              last_seen_at = datetime('now')
          WHERE id = ?
        `).run(error.occurrence_count, existing.id);
        updated++;
      } else {
        // Create new pattern
        const id = generateUniqueId('pat');
        const samples = error.sample_messages
          ? error.sample_messages.split(',').slice(0, 5)
          : [];

        db.prepare(`
          INSERT INTO learning_error_patterns (
            id, pattern_signature, error_type, sample_errors,
            occurrence_count, affected_providers, affected_task_types,
            first_seen_at, last_seen_at, resolution_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), 'unresolved')
        `).run(
          id,
          error.error_fingerprint,
          error.error_type || 'unknown',
          JSON.stringify(samples),
          error.occurrence_count,
          JSON.stringify([error.ai_provider]),
          JSON.stringify([error.task_type])
        );
        created++;
      }
    }

    console.log(`[Pattern Detection] Completed: ${created} created, ${updated} updated`);
  } catch (err) {
    console.error('[Pattern Detection] Error:', err);
    throw err;
  }
}

/**
 * Job 2: Aggregate metrics for dashboards
 */
async function runMetricsAggregation(): Promise<void> {
  try {
    const db = getDB();
    const today = new Date().toISOString().split('T')[0];

    // Aggregate by provider for today
    const providerStats = db.prepare(`
      SELECT
        ai_provider,
        COUNT(*) as total_tasks,
        SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successful_tasks,
        SUM(CASE WHEN status = 'failure' THEN 1 ELSE 0 END) as failed_tasks,
        SUM(CASE WHEN status = 'partial' THEN 1 ELSE 0 END) as partial_tasks,
        SUM(CASE WHEN status = 'timeout' THEN 1 ELSE 0 END) as timeout_tasks,
        AVG(duration_ms) as avg_duration_ms,
        SUM(COALESCE(token_count, 0)) as total_tokens,
        COUNT(DISTINCT error_fingerprint) as unique_error_patterns,
        COUNT(CASE WHEN error_fingerprint IS NOT NULL THEN 1 END) as total_errors
      FROM learning_task_records
      WHERE DATE(created_at) = ?
      GROUP BY ai_provider
    `).all(today) as any[];

    for (const stats of providerStats) {
      // Upsert metrics
      const existing = db.prepare(`
        SELECT id FROM learning_metrics
        WHERE metric_date = ? AND ai_provider = ? AND task_type IS NULL
      `).get(today, stats.ai_provider) as { id: string } | undefined;

      if (existing) {
        db.prepare(`
          UPDATE learning_metrics SET
            total_tasks = ?,
            successful_tasks = ?,
            failed_tasks = ?,
            partial_tasks = ?,
            timeout_tasks = ?,
            avg_duration_ms = ?,
            total_tokens = ?,
            unique_error_patterns = ?,
            total_errors = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).run(
          stats.total_tasks,
          stats.successful_tasks,
          stats.failed_tasks,
          stats.partial_tasks,
          stats.timeout_tasks,
          stats.avg_duration_ms,
          stats.total_tokens,
          stats.unique_error_patterns,
          stats.total_errors,
          existing.id
        );
      } else {
        const id = generateUniqueId('met');
        db.prepare(`
          INSERT INTO learning_metrics (
            id, metric_date, ai_provider, task_type,
            total_tasks, successful_tasks, failed_tasks, partial_tasks, timeout_tasks,
            avg_duration_ms, total_tokens, unique_error_patterns, total_errors,
            created_at, updated_at
          ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).run(
          id, today, stats.ai_provider,
          stats.total_tasks, stats.successful_tasks, stats.failed_tasks,
          stats.partial_tasks, stats.timeout_tasks, stats.avg_duration_ms,
          stats.total_tokens, stats.unique_error_patterns, stats.total_errors
        );
      }
    }

    console.log(`[Metrics Aggregation] Completed: ${providerStats.length} providers updated`);
  } catch (err) {
    console.error('[Metrics Aggregation] Error:', err);
    throw err;
  }
}

/**
 * Job 3: Analyze rule effectiveness
 */
async function runRuleAnalysis(): Promise<void> {
  try {
    const db = getDB();

    // Get active rules with recent triggers
    const rules = db.prepare(`
      SELECT
        id, name, trigger_count, success_count,
        CASE WHEN trigger_count > 0
          THEN ROUND(100.0 * success_count / trigger_count, 2)
          ELSE 0
        END as effectiveness
      FROM learning_prevention_rules
      WHERE is_active = 1
    `).all() as Array<{
      id: string;
      name: string;
      trigger_count: number;
      success_count: number;
      effectiveness: number;
    }>;

    let deactivated = 0;
    for (const rule of rules) {
      // Deactivate rules with low effectiveness after sufficient triggers
      if (rule.trigger_count >= 10 && rule.effectiveness < 30) {
        db.prepare(`
          UPDATE learning_prevention_rules
          SET is_active = 0, updated_at = datetime('now')
          WHERE id = ?
        `).run(rule.id);
        deactivated++;
        console.log(`[Rule Analysis] Deactivated low-effectiveness rule: ${rule.name} (${rule.effectiveness}%)`);
      }
    }

    console.log(`[Rule Analysis] Completed: ${rules.length} rules analyzed, ${deactivated} deactivated`);
  } catch (err) {
    console.error('[Rule Analysis] Error:', err);
    throw err;
  }
}

/**
 * Job 4: Daily cleanup of old data
 */
let lastCleanupDate: string | null = null;

async function runDailyCleanup(): Promise<void> {
  const today = new Date().toISOString().split('T')[0];

  // Only run once per day
  if (lastCleanupDate === today) {
    return;
  }

  try {
    const db = getDB();

    // Delete task records older than 90 days
    const deleted90 = db.prepare(`
      DELETE FROM learning_task_records
      WHERE datetime(created_at) < datetime('now', '-90 days')
    `).run();

    // Delete metrics older than 30 days (keep summarized data)
    const deleted30 = db.prepare(`
      DELETE FROM learning_metrics
      WHERE datetime(created_at) < datetime('now', '-30 days')
    `).run();

    // Mark stale patterns (not seen in 30 days)
    const stalePatterns = db.prepare(`
      UPDATE learning_error_patterns
      SET resolution_status = 'wontfix'
      WHERE resolution_status = 'unresolved'
        AND datetime(last_seen_at) < datetime('now', '-30 days')
    `).run();

    lastCleanupDate = today;
    console.log(`[Daily Cleanup] Completed: ${deleted90.changes} old records, ${deleted30.changes} old metrics, ${stalePatterns.changes} stale patterns`);
  } catch (err) {
    console.error('[Daily Cleanup] Error:', err);
    throw err;
  }
}

// ============================================================================
// Job 5: Vibe Learning Pattern Analysis (RLHF-Style)
// ============================================================================

/**
 * Vibe Learning Pattern Storage
 */
interface VibeLearnedPattern {
  id: string;
  pattern: string;
  category: string;
  successRate: number;
  sampleCount: number;
  recommendation: string;
  weight: number;
  lastUpdated: number;
  createdAt: number;
  decay: number;
  tags: string;
}

// In-memory cache for vibe patterns (loaded from SQLite)
let vibePatternCache: Map<string, VibeLearnedPattern> = new Map();
let vibePatternCacheLastLoad = 0;

/**
 * Ensure Vibe Learning tables exist
 */
function ensureVibeLearnTables(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS vibe_learned_patterns (
      id TEXT PRIMARY KEY,
      pattern TEXT NOT NULL,
      category TEXT NOT NULL,
      success_rate REAL DEFAULT 0.5,
      sample_count INTEGER DEFAULT 0,
      recommendation TEXT,
      weight REAL DEFAULT 0.5,
      last_updated INTEGER,
      created_at INTEGER,
      decay REAL DEFAULT 0,
      tags TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_vibe_patterns_category ON vibe_learned_patterns(category);
    CREATE INDEX IF NOT EXISTS idx_vibe_patterns_success ON vibe_learned_patterns(success_rate DESC);

    CREATE TABLE IF NOT EXISTS vibe_learning_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      condition_type TEXT NOT NULL,
      condition_category TEXT,
      condition_operator TEXT NOT NULL,
      condition_value REAL,
      action_type TEXT NOT NULL,
      action_data TEXT,
      priority INTEGER DEFAULT 5,
      is_active INTEGER DEFAULT 1,
      trigger_count INTEGER DEFAULT 0,
      success_count INTEGER DEFAULT 0,
      last_triggered INTEGER,
      created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
    );

    CREATE TABLE IF NOT EXISTS vibe_generation_records (
      id TEXT PRIMARY KEY,
      prompt TEXT,
      intent TEXT,
      website_type TEXT,
      requested_features TEXT,
      success INTEGER,
      files_generated TEXT,
      sections_created TEXT,
      animations_used TEXT,
      design_patterns TEXT,
      color_scheme TEXT,
      execution_time_ms INTEGER,
      token_count INTEGER,
      ai_provider TEXT,
      session_id TEXT,
      created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_vibe_gen_success ON vibe_generation_records(success);
    CREATE INDEX IF NOT EXISTS idx_vibe_gen_created ON vibe_generation_records(created_at DESC);
  `);
}

/**
 * Load vibe patterns from database into cache
 */
function loadVibePatternCache(db: Database): void {
  const now = Date.now();
  // Only reload every 5 minutes
  if (now - vibePatternCacheLastLoad < 5 * 60 * 1000 && vibePatternCache.size > 0) {
    return;
  }

  try {
    const patterns = db.prepare(`
      SELECT * FROM vibe_learned_patterns ORDER BY success_rate DESC
    `).all() as VibeLearnedPattern[];

    vibePatternCache.clear();
    for (const p of patterns) {
      vibePatternCache.set(p.id, p);
    }
    vibePatternCacheLastLoad = now;
    console.log(`[Vibe Learning] Loaded ${patterns.length} patterns into cache`);
  } catch (err) {
    console.warn('[Vibe Learning] Failed to load patterns:', err);
  }
}

/**
 * Job 5: Vibe Learning Pattern Analysis
 * Runs hourly to analyze feedback and update prompt templates
 */
async function runVibeLearningAnalysis(): Promise<void> {
  console.log('[Vibe Learning] Starting hourly pattern analysis...');

  try {
    const db = getDB();
    ensureVibeLearnTables(db);

    // 1. Apply decay to old patterns
    const dayMs = 24 * 60 * 60 * 1000;
    const decayRate = 0.02; // 2% per day
    const now = Date.now();

    db.prepare(`
      UPDATE vibe_learned_patterns
      SET decay = MIN(0.8, ? * (? - last_updated) / ?)
      WHERE last_updated < ?
    `).run(decayRate, now, dayMs, now - dayMs);

    // 2. Analyze recent feedback and update success rates
    const recentFeedback = db.prepare(`
      SELECT
        overall_rating,
        design_rating,
        animation_rating,
        layout_rating,
        responsiveness_rating,
        improvements,
        template_name,
        created_at
      FROM vibe_coding_feedback
      WHERE datetime(created_at) >= datetime('now', '-7 days')
    `).all() as Array<{
      overall_rating: number;
      design_rating: number | null;
      animation_rating: number | null;
      layout_rating: number | null;
      responsiveness_rating: number | null;
      improvements: string | null;
      template_name: string | null;
      created_at: string;
    }>;

    // 3. Identify patterns from feedback
    const categoryIssues: Record<string, { low: number; high: number }> = {
      design: { low: 0, high: 0 },
      animation: { low: 0, high: 0 },
      layout: { low: 0, high: 0 },
      responsiveness: { low: 0, high: 0 },
    };

    for (const fb of recentFeedback) {
      if (fb.design_rating !== null) {
        if (fb.design_rating < 3) categoryIssues.design.low++;
        else if (fb.design_rating >= 4) categoryIssues.design.high++;
      }
      if (fb.animation_rating !== null) {
        if (fb.animation_rating < 3) categoryIssues.animation.low++;
        else if (fb.animation_rating >= 4) categoryIssues.animation.high++;
      }
      if (fb.layout_rating !== null) {
        if (fb.layout_rating < 3) categoryIssues.layout.low++;
        else if (fb.layout_rating >= 4) categoryIssues.layout.high++;
      }
      if (fb.responsiveness_rating !== null) {
        if (fb.responsiveness_rating < 3) categoryIssues.responsiveness.low++;
        else if (fb.responsiveness_rating >= 4) categoryIssues.responsiveness.high++;
      }
    }

    // 4. Update or create patterns based on feedback trends
    for (const [category, counts] of Object.entries(categoryIssues)) {
      const total = counts.low + counts.high;
      if (total < 3) continue; // Need minimum samples

      const successRate = counts.high / total;
      const patternId = `pattern-${category}-feedback`;

      const existing = db.prepare(`
        SELECT id, sample_count, success_rate FROM vibe_learned_patterns WHERE id = ?
      `).get(patternId) as { id: string; sample_count: number; success_rate: number } | undefined;

      if (existing) {
        // Exponential moving average update
        const alpha = 0.3;
        const newRate = existing.success_rate * (1 - alpha) + successRate * alpha;
        const newWeight = successRate > 0.6 ? Math.min(1, 0.5 + successRate * 0.5) : Math.max(0.2, successRate);

        db.prepare(`
          UPDATE vibe_learned_patterns
          SET success_rate = ?,
              weight = ?,
              sample_count = sample_count + ?,
              last_updated = ?,
              decay = 0
          WHERE id = ?
        `).run(newRate, newWeight, total, now, patternId);
      } else {
        // Create new pattern
        const recommendations: Record<string, string> = {
          design: 'Enhance visual design with glassmorphism, gradients, and premium aesthetics',
          animation: 'Add more Framer Motion animations with stagger effects and scroll triggers',
          layout: 'Improve layout with proper spacing, grid systems, and visual hierarchy',
          responsiveness: 'Ensure mobile-first responsive design with proper breakpoints',
        };

        db.prepare(`
          INSERT INTO vibe_learned_patterns (
            id, pattern, category, success_rate, sample_count,
            recommendation, weight, last_updated, created_at, decay, tags
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
        `).run(
          patternId,
          `${category} quality pattern from user feedback`,
          category,
          successRate,
          total,
          recommendations[category] || `Improve ${category} quality`,
          successRate > 0.6 ? 0.8 : 0.5,
          now,
          now,
          JSON.stringify([category, 'feedback', 'auto-learned'])
        );
      }
    }

    // 5. Extract improvement suggestions frequency
    const improvementCounts: Record<string, number> = {};
    for (const fb of recentFeedback) {
      if (!fb.improvements) continue;
      try {
        const items = JSON.parse(fb.improvements);
        for (const item of items) {
          improvementCounts[item] = (improvementCounts[item] || 0) + 1;
        }
      } catch { /* ignore */ }
    }

    // Create patterns for frequent improvement requests
    const frequentImprovements = Object.entries(improvementCounts)
      .filter(([, count]) => count >= 3)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);

    for (const [improvement, count] of frequentImprovements) {
      const patternId = `pattern-improvement-${improvement.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

      const existing = db.prepare(`SELECT id FROM vibe_learned_patterns WHERE id = ?`).get(patternId);

      if (!existing) {
        const categoryMap: Record<string, string> = {
          'More Animations': 'animation',
          'Better Colors': 'design',
          'Improved Layout': 'layout',
          'Better Mobile Experience': 'responsiveness',
        };

        db.prepare(`
          INSERT INTO vibe_learned_patterns (
            id, pattern, category, success_rate, sample_count,
            recommendation, weight, last_updated, created_at, decay, tags
          ) VALUES (?, ?, ?, 0.3, ?, ?, 0.7, ?, ?, 0, ?)
        `).run(
          patternId,
          `User frequently requests: ${improvement}`,
          categoryMap[improvement] || 'design',
          count,
          `Address user feedback: ${improvement}`,
          now,
          now,
          JSON.stringify([improvement.toLowerCase(), 'user-request', 'improvement'])
        );

        console.log(`[Vibe Learning] Created pattern for frequent improvement: ${improvement}`);
      }
    }

    // 6. Clean up low-performing patterns
    const deletedPatterns = db.prepare(`
      DELETE FROM vibe_learned_patterns
      WHERE success_rate < 0.2
        AND sample_count >= 10
        AND id NOT LIKE 'pattern-%-feedback'
    `).run();

    // 7. Reload cache
    loadVibePatternCache(db);

    console.log(`[Vibe Learning] Analysis complete:
      - Analyzed ${recentFeedback.length} feedback entries
      - Updated patterns for ${Object.keys(categoryIssues).length} categories
      - Created ${frequentImprovements.length} improvement patterns
      - Cleaned up ${deletedPatterns.changes} low-performing patterns
      - Cache now has ${vibePatternCache.size} patterns`);

  } catch (err) {
    console.error('[Vibe Learning] Pattern analysis failed:', err);
    throw err;
  }
}

/**
 * RAG Auto-Indexing: Triggers the LangChain service to re-index workspace documents.
 * Also indexes learning data (task patterns, error patterns, strategies) into RAG.
 */
async function runRAGAutoIndex(): Promise<void> {
  console.log('[RAG Auto-Index] Starting scheduled knowledge indexing...');

  const LLM_AGENT_URL = 'http://localhost:6210';

  try {
    // 1. Check if LangChain service is available
    const healthRes = await fetch(`${LLM_AGENT_URL}/health`, {
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);

    if (!healthRes || !healthRes.ok) {
      console.log('[RAG Auto-Index] LangChain service not available, skipping');
      return;
    }

    // 2. Trigger re-index of workspace docs
    const reindexRes = await fetch(`${LLM_AGENT_URL}/api/knowledge/reindex`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30000),
    });

    if (reindexRes.ok) {
      const result = await reindexRes.json();
      console.log(`[RAG Auto-Index] Workspace re-indexed: ${result.new_chunks} chunks`);
    }

    // 3. Index learning data (strategies, patterns) from SQLite
    const learningDocs: Array<{ content: string; metadata: Record<string, string> }> = [];

    try {
      const db = getDB();

      // Index active prevention rules
      const rules = db.prepare(`
        SELECT name, description, condition_type, action_type, priority
        FROM learning_prevention_rules
        WHERE is_active = 1
        LIMIT 50
      `).all() as Array<{ name: string; description: string; condition_type: string; action_type: string; priority: string }>;

      for (const rule of rules) {
        learningDocs.push({
          content: `Prevention Rule: ${rule.name}\nDescription: ${rule.description}\nCondition: ${rule.condition_type}\nAction: ${rule.action_type}\nPriority: ${rule.priority}`,
          metadata: { source: 'learning-rules', type: 'prevention-rule' },
        });
      }

      // Index error patterns
      const patterns = db.prepare(`
        SELECT fingerprint, error_category, severity, occurrence_count, last_seen, sample_message
        FROM learning_error_patterns
        WHERE occurrence_count >= 3
        ORDER BY occurrence_count DESC
        LIMIT 30
      `).all() as Array<{ fingerprint: string; error_category: string; severity: string; occurrence_count: number; last_seen: string; sample_message: string }>;

      for (const pattern of patterns) {
        learningDocs.push({
          content: `Error Pattern: ${pattern.error_category} (${pattern.severity})\nOccurrences: ${pattern.occurrence_count}\nSample: ${pattern.sample_message || 'N/A'}\nLast seen: ${pattern.last_seen}`,
          metadata: { source: 'learning-error-patterns', type: 'error-pattern' },
        });
      }

    } catch (dbErr) {
      console.log('[RAG Auto-Index] SQLite data extraction skipped:', dbErr);
    }

    // 4. Index learned strategies from learning-data.json
    try {
      const dataPath = path.join(process.cwd(), '.nco-workspace', 'learning-data.json');
      if (fs.existsSync(dataPath)) {
        const rawData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
        const strategies = rawData.strategies || [];

        for (const strategy of strategies.slice(0, 30)) {
          learningDocs.push({
            content: `Strategy: ${strategy.strategy_description || strategy.task_type}\nTask Type: ${strategy.task_type}\nSuccess Rate: ${(strategy.success_rate * 100).toFixed(1)}%\nUsage Count: ${strategy.usage_count}`,
            metadata: { source: 'learning-strategies', type: 'strategy' },
          });
        }
      }
    } catch {
      // learning-data.json not available
    }

    // 5. Send learning documents to RAG
    if (learningDocs.length > 0) {
      const indexRes = await fetch(`${LLM_AGENT_URL}/api/knowledge/index-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents: learningDocs }),
        signal: AbortSignal.timeout(30000),
      });

      if (indexRes.ok) {
        const result = await indexRes.json();
        console.log(`[RAG Auto-Index] Learning data indexed: ${result.added} docs (rules, patterns, strategies)`);
      }
    }

    console.log('[RAG Auto-Index] Complete');
  } catch (err) {
    console.error('[RAG Auto-Index] Failed:', err);
    throw err;
  }
}

/**
 * Get optimized prompt additions based on learned patterns
 * Called by the frontend Vibe Learning System
 */
export function getVibePromptEnhancements(
  db: Database,
  websiteType: string,
  requestedFeatures: string[]
): { additions: string[]; appliedPatterns: string[] } {
  ensureVibeLearnTables(db);
  loadVibePatternCache(db);

  const additions: string[] = [];
  const appliedPatterns: string[] = [];

  for (const pattern of vibePatternCache.values()) {
    // Skip low-quality patterns
    const effectiveWeight = pattern.weight * (1 - pattern.decay);
    if (effectiveWeight < 0.4 || pattern.successRate < 0.4) continue;

    // Check if pattern is relevant
    const tags = JSON.parse(pattern.tags || '[]');
    const isRelevant = tags.some((tag: string) =>
      requestedFeatures.some(f =>
        f.toLowerCase().includes(tag.toLowerCase()) ||
        tag.toLowerCase().includes(f.toLowerCase())
      )
    ) || pattern.category === 'design'; // Always include design patterns

    if (isRelevant && pattern.recommendation) {
      additions.push(pattern.recommendation);
      appliedPatterns.push(pattern.id);
    }
  }

  return { additions: additions.slice(0, 8), appliedPatterns };
}

// @ts-nocheck
