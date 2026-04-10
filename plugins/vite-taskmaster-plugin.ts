/**
 * Vite Plugin: Task Master Projects API
 * 프로젝트 기반 작업 관리 API 제공
 *
 * DB Centralization: All TaskMaster data persisted to SQLite (single source of truth)
 *
 * Features:
 * - Task retry with history tracking
 * - AI-assisted task analysis and fix
 * - Progress tracking with checkpoints
 * - Approval workflow
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';

// SQLite database path (single source of truth)

// JSON fallback for project definitions (kept for backwards compatibility)
const PROJECTS_FILE = '.nco-workspace/task-master/projects.json';

// NCO Backend authentication - read from env file
const NCO_API_TOKEN = process.env.NCO_API_TOKEN || 'nco_secret_key_change_me_in_production';
const NCO_AUTH_HEADERS = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${NCO_API_TOKEN}`,
};

// Initialize database connection
// Types
interface TaskMasterProject {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  status: 'active' | 'completed' | 'archived';
  primaryAI?: string;
  color?: string;
  taskFilter?: {
    keywords?: string[];
    aiList?: string[];
  };
  stats: {
    total: number;
    completed: number;
    failed: number;
    running: number;
  };
  documents: Array<{
    id: string;
    title: string;
    content?: string;
    type: string;
    createdAt: number;
  }>;
}

interface TaskRetryHistoryEntry {
  id: string;
  taskId: string;
  newTaskId?: string; // For reference
  attemptNumber: number;
  aiProvider: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  error?: string;
  analysis?: string;
  startedAt: number;
  completedAt?: number;
  executionTimeMs?: number;
}

interface TaskCheckpoint {
  id: string;
  taskId: string;
  phase: number;
  phaseName?: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  progress: number; // 0-100
  data?: Record<string, unknown>;
  createdAt: number;
}

interface TaskApproval {
  id: string;
  taskId: string;
  type: 'fix' | 'retry' | 'result';
  status: 'pending' | 'approved' | 'rejected';
  proposedFix?: string;
  aiAnalysis?: string;
  reviewedBy?: string;
  reviewComment?: string;
  createdAt: number;
  reviewedAt?: number;
}

interface ProjectsData {
  projects: TaskMasterProject[];
  meta: {
    version: string;
    lastUpdated: number;
  };
}

// =============== SQLite Functions ===============

// Ensure project exists in TaskMasterProject table before foreign key operations
function ensureProjectExists(projectId: string): void {
  try {
    const db = getDB();
    const exists = db.prepare('SELECT id FROM TaskMasterProject WHERE id = ?').get(projectId);
    if (!exists) {
      const now = new Date().toISOString();
      db.prepare(
        `
        INSERT INTO TaskMasterProject (id, name, description, status, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?)
      `
      ).run(
        projectId,
        projectId === 'default-project' ? 'Default Project' : `Project ${projectId.slice(0, 8)}`,
        'Auto-created project for task tracking',
        'active',
        now,
        now
      );
      console.log(`[TaskMaster Plugin] Created project placeholder: ${projectId}`);
    }
  } catch (e) {
    console.error(`[TaskMaster Plugin] Failed to create project: ${e}`);
  }
}

// Ensure task exists in TaskMasterTask table before foreign key operations
function ensureTaskExists(
  taskId: string,
  projectId: string,
  taskInfo?: { title?: string; ai?: string; prompt?: string; status?: string }
): void {
  try {
    const db = getDB();
    const exists = db.prepare('SELECT id FROM TaskMasterTask WHERE id = ?').get(taskId);
    if (!exists) {
      // First ensure project exists (foreign key constraint)
      ensureProjectExists(projectId);

      const now = new Date().toISOString();
      db.prepare(
        `
        INSERT INTO TaskMasterTask (id, projectId, title, status, assignedAI, prompt, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `
      ).run(
        taskId,
        projectId,
        taskInfo?.title || `Task ${taskId.slice(0, 8)}`,
        taskInfo?.status || 'pending',
        taskInfo?.ai || 'gemini',
        taskInfo?.prompt || 'N/A',
        now
      );
      console.log(`[TaskMaster Plugin] Created task placeholder: ${taskId}`);
    }
  } catch (e) {
    console.error(`[TaskMaster Plugin] Failed to ensure task exists: ${e}`);
  }
}

// Get task from SQLite TaskMasterTask table
interface TaskFromSQLite {
  id: string;
  projectId: string;
  title: string;
  status: string;
  ai: string;
  originalPrompt: string;
  result: string | null;
  error: string | null;
}

function getTaskFromSQLite(taskId: string): TaskFromSQLite | null {
  try {
    const db = getDB();
    const row = db
      .prepare(
        `
      SELECT id, projectId, title, status, ai, originalPrompt, result, error
      FROM TaskMasterTask
      WHERE id = ?
    `
      )
      .get(taskId) as TaskFromSQLite | undefined;

    if (row) {
      console.log(`[TaskMaster Plugin] Found task in SQLite: ${taskId}`);
      return row;
    }
    return null;
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to get task from SQLite:', e);
    return null;
  }
}

// Save retry history to SQLite
function saveRetryHistory(entry: TaskRetryHistoryEntry, projectId?: string): void {
  try {
    const db = getDB();

    // Ensure task exists before inserting retry history (foreign key constraint)
    if (projectId) {
      ensureTaskExists(entry.taskId, projectId);
    }

    db.prepare(
      `
      INSERT INTO TaskRetryHistory (id, taskId, attemptNumber, aiProvider, status, error, analysis, startedAt, completedAt, executionTimeMs)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      entry.id,
      entry.taskId,
      entry.attemptNumber,
      entry.aiProvider,
      entry.status,
      entry.error || null,
      entry.analysis || null,
      new Date(entry.startedAt).toISOString(),
      entry.completedAt ? new Date(entry.completedAt).toISOString() : null,
      entry.executionTimeMs || null
    );
    console.log(`[TaskMaster Plugin] Saved retry history: ${entry.id}`);
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to save retry history:', e);
  }
}

// Load retry history from SQLite
function loadRetryHistory(taskId: string): TaskRetryHistoryEntry[] {
  try {
    const db = getDB();
    const rows = db
      .prepare(
        `
      SELECT id, taskId, attemptNumber, aiProvider, status, error, analysis, startedAt, completedAt, executionTimeMs
      FROM TaskRetryHistory
      WHERE taskId = ?
      ORDER BY attemptNumber DESC
    `
      )
      .all(taskId) as Array<{
      id: string;
      taskId: string;
      attemptNumber: number;
      aiProvider: string;
      status: string;
      error: string | null;
      analysis: string | null;
      startedAt: string;
      completedAt: string | null;
      executionTimeMs: number | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      taskId: row.taskId,
      attemptNumber: row.attemptNumber,
      aiProvider: row.aiProvider,
      status: row.status as 'pending' | 'running' | 'success' | 'failed',
      error: row.error || undefined,
      analysis: row.analysis || undefined,
      startedAt: new Date(row.startedAt).getTime(),
      completedAt: row.completedAt ? new Date(row.completedAt).getTime() : undefined,
      executionTimeMs: row.executionTimeMs || undefined,
    }));
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to load retry history:', e);
    return [];
  }
}

// Save checkpoint to SQLite
function saveCheckpoint(checkpoint: TaskCheckpoint): void {
  try {
    const db = getDB();
    db.prepare(
      `
      INSERT INTO TaskCheckpoint (id, taskId, phase, phaseName, status, progress, data, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      checkpoint.id,
      checkpoint.taskId,
      checkpoint.phase,
      checkpoint.phaseName || null,
      checkpoint.status,
      checkpoint.progress,
      checkpoint.data ? JSON.stringify(checkpoint.data) : null,
      new Date(checkpoint.createdAt).toISOString()
    );
    console.log(`[TaskMaster Plugin] Saved checkpoint: ${checkpoint.id}`);
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to save checkpoint:', e);
  }
}

// Load checkpoints for task
function loadCheckpoints(taskId: string): TaskCheckpoint[] {
  try {
    const db = getDB();
    const rows = db
      .prepare(
        `
      SELECT id, taskId, phase, phaseName, status, progress, data, createdAt
      FROM TaskCheckpoint
      WHERE taskId = ?
      ORDER BY phase ASC
    `
      )
      .all(taskId) as Array<{
      id: string;
      taskId: string;
      phase: number;
      phaseName: string | null;
      status: string;
      progress: number;
      data: string | null;
      createdAt: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      taskId: row.taskId,
      phase: row.phase,
      phaseName: row.phaseName || undefined,
      status: row.status as 'pending' | 'active' | 'completed' | 'failed',
      progress: row.progress,
      data: row.data ? JSON.parse(row.data) : undefined,
      createdAt: new Date(row.createdAt).getTime(),
    }));
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to load checkpoints:', e);
    return [];
  }
}

// Update checkpoint status
function updateCheckpointStatus(id: string, status: string, progress?: number): void {
  try {
    const db = getDB();
    db.prepare(
      `
      UPDATE TaskCheckpoint
      SET status = ?, progress = COALESCE(?, progress)
      WHERE id = ?
    `
    ).run(status, progress || null, id);
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to update checkpoint:', e);
  }
}

// Save approval to SQLite
function saveApproval(approval: TaskApproval): void {
  try {
    const db = getDB();
    db.prepare(
      `
      INSERT INTO TaskApproval (id, taskId, type, status, proposedFix, aiAnalysis, reviewedBy, reviewComment, createdAt, reviewedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      approval.id,
      approval.taskId,
      approval.type,
      approval.status,
      approval.proposedFix || null,
      approval.aiAnalysis || null,
      approval.reviewedBy || null,
      approval.reviewComment || null,
      new Date(approval.createdAt).toISOString(),
      approval.reviewedAt ? new Date(approval.reviewedAt).toISOString() : null
    );
    console.log(`[TaskMaster Plugin] Saved approval: ${approval.id}`);
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to save approval:', e);
  }
}

// Load approvals for task
function loadApprovals(taskId: string): TaskApproval[] {
  try {
    const db = getDB();
    const rows = db
      .prepare(
        `
      SELECT id, taskId, type, status, proposedFix, aiAnalysis, reviewedBy, reviewComment, createdAt, reviewedAt
      FROM TaskApproval
      WHERE taskId = ?
      ORDER BY createdAt DESC
    `
      )
      .all(taskId) as Array<{
      id: string;
      taskId: string;
      type: string;
      status: string;
      proposedFix: string | null;
      aiAnalysis: string | null;
      reviewedBy: string | null;
      reviewComment: string | null;
      createdAt: string;
      reviewedAt: string | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      taskId: row.taskId,
      type: row.type as 'fix' | 'retry' | 'result',
      status: row.status as 'pending' | 'approved' | 'rejected',
      proposedFix: row.proposedFix || undefined,
      aiAnalysis: row.aiAnalysis || undefined,
      reviewedBy: row.reviewedBy || undefined,
      reviewComment: row.reviewComment || undefined,
      createdAt: new Date(row.createdAt).getTime(),
      reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).getTime() : undefined,
    }));
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to load approvals:', e);
    return [];
  }
}

// Get retry count for a task
function getRetryCount(taskId: string): number {
  try {
    const db = getDB();
    const result = db
      .prepare(
        `
      SELECT COALESCE(MAX(attemptNumber), 0) as count FROM TaskRetryHistory WHERE taskId = ?
    `
      )
      .get(taskId) as { count: number };
    return result.count;
  } catch (e) {
    return 0;
  }
}

// =============== JSON Functions (backwards compatibility) ===============

function loadProjects(baseDir: string): ProjectsData {
  const filePath = path.join(baseDir, PROJECTS_FILE);
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to load projects:', e);
  }
  return {
    projects: [],
    meta: { version: '1.0.0', lastUpdated: Date.now() },
  };
}

function saveProjects(baseDir: string, data: ProjectsData): void {
  const filePath = path.join(baseDir, PROJECTS_FILE);
  const dir = path.dirname(filePath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  data.meta.lastUpdated = Date.now();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function generateId(): string {
  return `proj-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
}

// =============== NCO Backend Integration ===============

// 작업 데이터와 프로젝트 필터 매칭
async function fetchTasksForProject(project: TaskMasterProject): Promise<any[]> {
  try {
    // Read tasks from SQLite (single source of truth)
    const database = getDB();
    const tasks = database
      .prepare(
        `
      SELECT
        id,
        ai,
        prompt,
        response,
        status,
        priority,
        workspace,
        "group",
        title,
        createdAt,
        startedAt,
        completedAt,
        executionTime,
        tokenCount,
        error,
        retryCount,
        metadata,
        tags
      FROM Task
      ORDER BY createdAt DESC
      LIMIT 500
    `
      )
      .all() as any[];

    // Normalize task fields for UI compatibility
    const normalizedTasks = tasks.map((task: any) => ({
      ...task,
      prompt: task.prompt || '',
      ai: task.ai || '',
      response: task.response || '',
      createdAt: task.createdAt ? new Date(task.createdAt).getTime() : Date.now(),
      completedAt: task.completedAt ? new Date(task.completedAt).getTime() : undefined,
      executionTime: task.executionTime || 0,
    }));

    // 필터 적용
    if (!project.taskFilter) return normalizedTasks;

    return normalizedTasks.filter((task: any) => {
      const prompt = (task.prompt || '').toLowerCase();
      const title = (task.title || '').toLowerCase();
      const ai = task.ai || '';

      // Parse tags if stored as JSON string
      let tags: string[] = [];
      if (task.tags) {
        try {
          tags = typeof task.tags === 'string' ? JSON.parse(task.tags) : task.tags;
        } catch {
          tags = [];
        }
      }

      // 키워드 매칭 (prompt, title, OR tags)
      if (project.taskFilter?.keywords?.length) {
        const hasKeyword = project.taskFilter.keywords.some((kw) => {
          const kwLower = kw.toLowerCase();
          return (
            prompt.includes(kwLower) ||
            title.includes(kwLower) ||
            tags.some((tag) => tag.toLowerCase().includes(kwLower))
          );
        });
        if (!hasKeyword) return false;
      }

      // AI 매칭
      if (project.taskFilter?.aiList?.length) {
        if (!project.taskFilter.aiList.includes(ai)) return false;
      }

      return true;
    });
  } catch (e) {
    console.error('[TaskMaster Plugin] Failed to fetch tasks from SQLite:', e);
    return [];
  }
}

// AI-assisted task analysis
async function analyzeTaskWithAI(
  task: any,
  ai: string
): Promise<{ analysis: string; suggestion: string; fixedPrompt?: string }> {
  try {
    const analysisPrompt = `Analyze this failed task and suggest how to fix it:

Task ID: ${task.id}
Original Prompt: ${task.prompt}
Error: ${task.error || 'Unknown error'}
AI Used: ${task.ai}
Status: ${task.status}

Please provide:
1. Root cause analysis
2. Suggested fix
3. Improved prompt (if applicable)

Respond in a structured format.`;

    // Try to get AI analysis via NCO Gateway
    const response = await fetch('http://localhost:6200/api/chat/messages', {
      method: 'POST',
      headers: NCO_AUTH_HEADERS,
      body: JSON.stringify({
        message: analysisPrompt,
        ai: ai,
        workspace: 'taskmaster-analysis',
        metadata: { type: 'task-analysis', taskId: task.id },
      }),
      signal: AbortSignal.timeout(60000), // 60 second timeout
    });

    if (response.ok) {
      const result = (await response.json()) as { response?: string };
      return {
        analysis: result.response || 'Analysis completed',
        suggestion: 'Review the AI analysis above for suggestions',
        fixedPrompt: undefined,
      };
    }

    // Fallback analysis
    return {
      analysis: `Task failed with error: ${task.error || 'Unknown'}`,
      suggestion: 'Try retrying with a different AI or modifying the prompt',
      fixedPrompt: undefined,
    };
  } catch (e) {
    console.error('[TaskMaster Plugin] AI analysis failed:', e);
    return {
      analysis: `Analysis failed: ${e}`,
      suggestion: 'Manual review recommended',
      fixedPrompt: undefined,
    };
  }
}

// Error type detection for intelligent retry
function detectErrorType(error: string | undefined): 'rate_limit' | 'timeout' | 'logic' | 'network' | 'unknown' {
  if (!error) return 'unknown';
  const errorLower = error.toLowerCase();
  if (errorLower.includes('rate limit') || errorLower.includes('429') || errorLower.includes('quota')) {
    return 'rate_limit';
  }
  if (errorLower.includes('timeout') || errorLower.includes('timed out') || errorLower.includes('etimedout')) {
    return 'timeout';
  }
  if (errorLower.includes('network') || errorLower.includes('econnrefused') || errorLower.includes('fetch failed')) {
    return 'network';
  }
  return 'logic';
}

// Get retry delay based on error type and attempt (Exponential Backoff)
function getRetryDelay(errorType: string, attempt: number): number {
  const baseDelays: Record<string, number> = {
    rate_limit: 60000,  // 1 minute for rate limits
    timeout: 5000,      // 5 seconds for timeouts
    network: 3000,      // 3 seconds for network errors
    logic: 2000,        // 2 seconds for logic errors
    unknown: 5000,
  };
  const base = baseDelays[errorType] || 5000;
  return Math.min(base * Math.pow(2, attempt - 1), 300000); // Max 5 minutes
}

// Select best AI for retry based on error type and previous failures
function selectBestAIForRetry(originalAI: string, errorType: string, failedAIs: string[]): string {
  const aiPriority: Record<string, string[]> = {
    rate_limit: ['ollama', 'codex', 'gemini', 'claude-code'],
    timeout: ['gemini', 'codex', 'ollama', 'claude-code'],
    logic: ['claude-code', 'gemini', 'codex', 'ollama'],
    network: ['ollama', 'gemini', 'codex', 'claude-code'],
    unknown: ['gemini', 'claude-code', 'codex', 'ollama'],
  };
  const candidates = aiPriority[errorType] || aiPriority.unknown;
  // Filter out failed AIs and original AI
  const available = candidates.filter(ai => ai !== originalAI && !failedAIs.includes(ai));
  return available[0] || 'gemini';
}

// AI-assisted task fix - create improved task with intelligent retry
async function fixTaskWithAI(
  task: any,
  analysis: string,
  targetAI: string
): Promise<{ success: boolean; newTaskId?: string; error?: string; retryInfo?: any }> {
  const errorType = detectErrorType(task.error);
  const maxAttempts = 3;
  const failedAIs: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Select AI based on error type and previous failures
      const selectedAI = attempt === 1 ? targetAI : selectBestAIForRetry(task.ai, errorType, failedAIs);

      // Calculate delay for exponential backoff
      if (attempt > 1) {
        const delay = getRetryDelay(errorType, attempt);
        console.log(`[TaskMaster Plugin] Retry attempt ${attempt}/${maxAttempts} for task ${task.id}, waiting ${delay}ms, using AI: ${selectedAI}`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      // Create enhanced fix prompt based on error type
      const fixPrompt = `Fix this task based on the analysis:

Original Prompt: ${task.prompt}
Error Type: ${errorType}
Error Details: ${task.error || 'Unknown'}
Analysis: ${analysis}
Previous AI: ${task.ai}
Retry Attempt: ${attempt}/${maxAttempts}

Instructions:
${errorType === 'rate_limit' ? '- Simplify the request to reduce API load' : ''}
${errorType === 'timeout' ? '- Break down into smaller, faster operations' : ''}
${errorType === 'logic' ? '- Review the logic and correct any errors' : ''}
${errorType === 'network' ? '- Ensure request is properly formatted' : ''}

Provide a corrected response.`;

      const response = await fetch('http://localhost:6200/api/tasks', {
        method: 'POST',
        headers: NCO_AUTH_HEADERS,
        body: JSON.stringify({
          prompt: fixPrompt,
          ai: selectedAI,
          priority: 'high',
          metadata: {
            type: 'ai-fix',
            originalTaskId: task.id,
            analysis: analysis,
            fixedAt: Date.now(),
            errorType: errorType,
            retryAttempt: attempt,
            selectedAI: selectedAI,
          },
        }),
        signal: AbortSignal.timeout(120000), // 2 minute timeout
      });

      if (response.ok) {
        const result = (await response.json()) as {
          taskId?: string;
          id?: string;
        };
        console.log(`[TaskMaster Plugin] Fix succeeded on attempt ${attempt} using AI: ${selectedAI}`);
        return {
          success: true,
          newTaskId: result.taskId || result.id,
          retryInfo: { attempt, selectedAI, errorType }
        };
      }

      failedAIs.push(selectedAI);
    } catch (e) {
      console.error(`[TaskMaster Plugin] Fix attempt ${attempt} failed:`, e);
      failedAIs.push(targetAI);
    }
  }

  return {
    success: false,
    error: `All ${maxAttempts} fix attempts failed`,
    retryInfo: { attempts: maxAttempts, failedAIs, errorType }
  };
}

// =============== Plugin Export ===============

export function taskMasterPlugin(): Plugin {
  const baseDir = process.cwd();

  return {
    name: 'vite-taskmaster-plugin',

    configureServer(server: ViteDevServer) {
      console.log('[TaskMaster Plugin] Initialized with SQLite persistence');

      // 모든 Task Master API 요청을 하나의 미들웨어에서 처리
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        // Task Master API가 아니면 다음으로
        if (!url.startsWith('/api/task-master/')) {
          return next();
        }

        // URL 파싱
        const urlWithoutQuery = url.split('?')[0];

        // =============== NEW: Task Analysis Endpoint ===============
        // POST /api/task-master/tasks/:taskId/analyze
        const analyzeMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/analyze/);
        if (analyzeMatch && req.method === 'POST') {
          const taskId = analyzeMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', async () => {
            try {
              const input = body ? JSON.parse(body) : {};
              const analyzerAI = input.ai || 'gemini';

              // First try to get task from SQLite (TaskMaster tasks)
              let task: any = null;
              const sqliteTask = getTaskFromSQLite(taskId);

              if (sqliteTask) {
                // Use TaskMaster SQLite task data
                task = {
                  id: sqliteTask.id,
                  prompt: sqliteTask.originalPrompt || sqliteTask.title,
                  ai: sqliteTask.ai,
                  status: sqliteTask.status,
                  error: sqliteTask.error,
                  result: sqliteTask.result,
                  projectId: sqliteTask.projectId,
                };
                console.log(`[TaskMaster Plugin] Using SQLite task: ${taskId}`);
              } else {
                // Fallback to NCO Backend - search in task list (the /api/tasks/:id endpoint requires ai parameter)
                const taskListResponse = await fetch(`http://localhost:6200/api/tasks?limit=500`, {
                  headers: NCO_AUTH_HEADERS,
                });

                if (!taskListResponse.ok) {
                  res.statusCode = 404;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      error: 'Failed to fetch tasks from NCO Backend',
                      taskId,
                    })
                  );
                  return;
                }

                const taskListData = (await taskListResponse.json()) as {
                  tasks?: any[];
                };
                const foundTask = (taskListData.tasks || []).find((t: any) => t.id === taskId);

                if (!foundTask) {
                  res.statusCode = 404;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      error: 'Task not found in SQLite or NCO Backend',
                      taskId,
                    })
                  );
                  return;
                }

                task = foundTask;
                console.log(`[TaskMaster Plugin] Found task in NCO Backend task list: ${taskId}`);
              }

              if (!task) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Task not found', taskId }));
                return;
              }

              // Create checkpoint for analysis start
              const checkpointId = `cp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
              saveCheckpoint({
                id: checkpointId,
                taskId,
                phase: 1,
                phaseName: 'analysis_started',
                status: 'active',
                progress: 10,
                data: { analyzer: analyzerAI, startedAt: Date.now() },
                createdAt: Date.now(),
              });

              // Perform AI analysis
              const analysis = await analyzeTaskWithAI(task, analyzerAI);

              // Update checkpoint
              updateCheckpointStatus(checkpointId, 'completed', 100);

              // Save analysis checkpoint
              saveCheckpoint({
                id: `cp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
                taskId,
                phase: 2,
                phaseName: 'analysis_completed',
                status: 'completed',
                progress: 100,
                data: {
                  analysis: analysis.analysis,
                  suggestion: analysis.suggestion,
                },
                createdAt: Date.now(),
              });

              console.log(`[TaskMaster Plugin] Analyzed task ${taskId} with ${analyzerAI}`);

              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: true,
                  taskId,
                  analysis: analysis.analysis,
                  suggestion: analysis.suggestion,
                  fixedPrompt: analysis.fixedPrompt,
                  analyzer: analyzerAI,
                })
              );
            } catch (e) {
              console.error('[TaskMaster Plugin] Analysis error:', e);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Analysis failed',
                  details: String(e),
                })
              );
            }
          });
          return;
        }

        // =============== NEW: AI-assisted Fix Endpoint ===============
        // POST /api/task-master/tasks/:taskId/fix
        const fixMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/fix/);
        if (fixMatch && req.method === 'POST') {
          const taskId = fixMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', async () => {
            try {
              const input = body ? JSON.parse(body) : {};
              const targetAI = input.ai || 'gemini';
              const analysis = input.analysis || '';
              const projectId = input.projectId || 'default-project';

              // Get task details
              const taskResponse = await fetch(`http://localhost:6200/api/tasks/${taskId}`, {
                headers: NCO_AUTH_HEADERS,
              });

              if (!taskResponse.ok) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Task not found', taskId }));
                return;
              }

              const taskData = (await taskResponse.json()) as { task?: any };
              const task = taskData.task;

              // Create checkpoint for fix start
              const checkpointId = `cp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
              saveCheckpoint({
                id: checkpointId,
                taskId,
                phase: 1,
                phaseName: 'fix_started',
                status: 'active',
                progress: 10,
                data: { targetAI, analysis },
                createdAt: Date.now(),
              });

              // Attempt AI-assisted fix
              const fixResult = await fixTaskWithAI(task, analysis, targetAI);

              if (fixResult.success) {
                // Save retry history
                const retryId = `retry-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
                const attemptNumber = getRetryCount(taskId) + 1;
                saveRetryHistory(
                  {
                    id: retryId,
                    taskId,
                    newTaskId: fixResult.newTaskId!,
                    attemptNumber,
                    aiProvider: targetAI,
                    status: 'pending',
                    analysis,
                    startedAt: Date.now(),
                  },
                  projectId
                );

                // Update checkpoint
                updateCheckpointStatus(checkpointId, 'completed', 100);

                // Create approval request
                const approvalId = `appr-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
                saveApproval({
                  id: approvalId,
                  taskId: fixResult.newTaskId!,
                  type: 'fix',
                  status: 'pending',
                  aiAnalysis: `AI-fixed task from ${taskId}`,
                  createdAt: Date.now(),
                });

                console.log(
                  `[TaskMaster Plugin] AI-fixed task ${taskId} -> ${fixResult.newTaskId}`
                );

                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    success: true,
                    originalTaskId: taskId,
                    newTaskId: fixResult.newTaskId,
                    retryId,
                    approvalId,
                    message: 'Task fixed with AI assistance',
                  })
                );
              } else {
                updateCheckpointStatus(checkpointId, 'failed', Date.now());
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: fixResult.error }));
              }
            } catch (e) {
              console.error('[TaskMaster Plugin] Fix error:', e);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Fix failed', details: String(e) }));
            }
          });
          return;
        }

        // =============== NEW: Retry History Endpoint ===============
        // GET /api/task-master/tasks/:taskId/history
        const historyMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/history/);
        if (historyMatch && req.method === 'GET') {
          const taskId = historyMatch[1];

          try {
            const history = loadRetryHistory(taskId);
            const checkpoints = loadCheckpoints(taskId);
            const approvals = loadApprovals(taskId);

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                taskId,
                retryHistory: history,
                checkpoints,
                approvals,
                retryCount: history.length,
              })
            );
          } catch (e) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: 'Failed to load history',
                details: String(e),
              })
            );
          }
          return;
        }

        // =============== NEW: Checkpoints Endpoint ===============
        // POST /api/task-master/tasks/:taskId/checkpoints
        const checkpointMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/checkpoints/);
        if (checkpointMatch && req.method === 'POST') {
          const taskId = checkpointMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const input = JSON.parse(body);
              const checkpoint: TaskCheckpoint = {
                id: `cp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
                taskId,
                phase: input.phase || 1,
                phaseName: input.phaseName || input.stage || 'custom',
                status: input.status || 'active',
                progress: input.progress || 0,
                data: input.data || {},
                createdAt: Date.now(),
              };

              saveCheckpoint(checkpoint);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, checkpoint }));
            } catch (e) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Invalid request body' }));
            }
          });
          return;
        }

        // GET /api/task-master/tasks/:taskId/checkpoints
        if (checkpointMatch && req.method === 'GET') {
          const taskId = checkpointMatch[1];
          const checkpoints = loadCheckpoints(taskId);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, checkpoints }));
          return;
        }

        // =============== NEW: Approval Workflow Endpoints ===============
        // POST /api/task-master/tasks/:taskId/approve
        const approveMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/approve/);
        if (approveMatch && req.method === 'POST') {
          const taskId = approveMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const input = JSON.parse(body);
              const approval: TaskApproval = {
                id: `appr-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
                taskId,
                type: input.type || 'result',
                status: input.status || 'approved',
                proposedFix: input.proposedFix,
                aiAnalysis: input.aiAnalysis,
                reviewedBy: input.reviewedBy || input.approver || 'user',
                reviewComment: input.reviewComment || input.comments,
                createdAt: Date.now(),
                reviewedAt: Date.now(),
              };

              saveApproval(approval);

              // If approved, mark related retry as success
              if (approval.status === 'approved') {
                try {
                  const db = getDB();
                  db.prepare(
                    `
                    UPDATE TaskRetryHistory SET status = 'success', completedAt = ?
                    WHERE taskId = ?
                  `
                  ).run(new Date().toISOString(), taskId);
                } catch (e) {
                  // Ignore if no retry history exists
                }
              }

              console.log(
                `[TaskMaster Plugin] Task ${taskId} ${approval.status} by ${approval.reviewedBy}`
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, approval }));
            } catch (e) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Invalid request body' }));
            }
          });
          return;
        }

        // GET /api/task-master/tasks/:taskId/approvals
        const approvalsMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/approvals/);
        if (approvalsMatch && req.method === 'GET') {
          const taskId = approvalsMatch[1];
          const approvals = loadApprovals(taskId);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, approvals }));
          return;
        }

        // =============== NEW: Pending Approvals List ===============
        // GET /api/task-master/approvals/pending
        if (url === '/api/task-master/approvals/pending' && req.method === 'GET') {
          try {
            const db = getDB();
            const rows = db
              .prepare(
                `
              SELECT id, taskId, type, status, proposedFix, aiAnalysis, reviewedBy, reviewComment, createdAt, reviewedAt
              FROM TaskApproval
              WHERE status = 'pending'
              ORDER BY createdAt DESC
              LIMIT 100
            `
              )
              .all() as Array<{
              id: string;
              taskId: string;
              type: string;
              status: string;
              proposedFix: string | null;
              aiAnalysis: string | null;
              reviewedBy: string | null;
              reviewComment: string | null;
              createdAt: string;
              reviewedAt: string | null;
            }>;

            const approvals = rows.map((row) => ({
              id: row.id,
              taskId: row.taskId,
              type: row.type,
              status: row.status,
              proposedFix: row.proposedFix || undefined,
              aiAnalysis: row.aiAnalysis || undefined,
              reviewedBy: row.reviewedBy || undefined,
              reviewComment: row.reviewComment || undefined,
              createdAt: new Date(row.createdAt).getTime(),
              reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).getTime() : undefined,
            }));

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                approvals,
                count: approvals.length,
              })
            );
          } catch (e) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Failed to load pending approvals' }));
          }
          return;
        }

        // =============== NEW: Task Progress Monitoring ===============
        // GET /api/task-master/tasks/:taskId/progress
        const progressMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/progress/);
        if (progressMatch && req.method === 'GET') {
          const taskId = progressMatch[1];

          try {
            // Get task from NCO
            const taskResponse = await fetch(`http://localhost:6200/api/tasks/${taskId}`, {
              headers: NCO_AUTH_HEADERS,
            });

            const taskData = taskResponse.ok
              ? ((await taskResponse.json()) as { task?: any })
              : { task: null };
            const task = taskData.task;

            // Get related data from SQLite
            const checkpoints = loadCheckpoints(taskId);
            const approvals = loadApprovals(taskId);
            const history = loadRetryHistory(taskId);

            // Calculate progress
            let progress = 0;
            let stage = 'unknown';

            if (task) {
              if (task.status === 'completed' || task.status === 'success') {
                progress = 100;
                stage = 'completed';
              } else if (
                task.status === 'active' ||
                task.status === 'running' ||
                task.status === 'processing'
              ) {
                progress = 50;
                stage = 'running';
              } else if (task.status === 'queued' || task.status === 'pending') {
                progress = 10;
                stage = 'queued';
              } else if (task.status === 'failed') {
                progress = 0;
                stage = 'failed';
              }
            }

            // Check if awaiting approval
            const pendingApprovals = approvals.filter((a) => a.status === 'pending');
            if (pendingApprovals.length > 0) {
              stage = 'awaiting_approval';
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                taskId,
                task,
                progress,
                stage,
                checkpoints,
                approvals,
                retryHistory: history,
                stats: {
                  totalRetries: history.length,
                  successfulRetries: history.filter((h) => h.status === 'success').length,
                  pendingApprovals: pendingApprovals.length,
                  completedCheckpoints: checkpoints.filter((c) => c.status === 'completed').length,
                },
              })
            );
          } catch (e) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: 'Failed to get progress',
                details: String(e),
              })
            );
          }
          return;
        }

        // =============== EXISTING: Documents Endpoint ===============
        // /api/task-master/projects/:id/documents
        const documentsMatch = url.match(/^\/api\/task-master\/projects\/([^/]+)\/documents/);
        if (documentsMatch && req.method === 'POST') {
          const projectId = documentsMatch[1];
          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const input = JSON.parse(body);
              const data = loadProjects(baseDir);
              const project = data.projects.find((p) => p.id === projectId);

              if (!project) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Project not found' }));
                return;
              }

              const newDoc = {
                id: `doc-${Date.now()}`,
                title: input.title || 'Untitled',
                content: input.content || '',
                type: input.type || 'notes',
                createdAt: Date.now(),
              };

              project.documents.push(newDoc);
              project.updatedAt = Date.now();
              saveProjects(baseDir, data);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ document: newDoc }));
            } catch (e) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Invalid request body' }));
            }
          });
          return;
        }

        // =============== NEW: Add Tasks to Project ===============
        // POST /api/task-master/projects/:id/tasks - 프로젝트에 태스크 직접 추가
        const addTaskMatch = url.match(/^\/api\/task-master\/projects\/([^/]+)\/tasks$/);
        if (addTaskMatch && req.method === 'POST') {
          const projectId = addTaskMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const input = JSON.parse(body);
              const data = loadProjects(baseDir);
              const project = data.projects.find((p) => p.id === projectId);

              if (!project) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Project not found' }));
                return;
              }

              // Generate task ID
              const taskId = `task-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

              // Map input status to valid DB status
              const statusMap: Record<string, string> = {
                completed: 'completed',
                success: 'completed',
                failed: 'failed',
                running: 'active',
                pending: 'queued',
                in_progress: 'active',
              };
              const dbStatus = statusMap[input.status] || 'completed';

              // Insert task into SQLite Task table
              const database = getDB();
              const now = new Date().toISOString();

              database
                .prepare(
                  `
                INSERT INTO Task (id, ai, prompt, response, status, priority, workspace, title, createdAt, completedAt, tags)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `
                )
                .run(
                  taskId,
                  input.ai || project.primaryAI || 'claude-code',
                  input.description || input.name,
                  input.result || `Task "${input.name}" completed`,
                  dbStatus,
                  input.priority || 'normal',
                  'default', // Use 'default' workspace to avoid FK constraint issues
                  input.name,
                  now,
                  dbStatus === 'completed' ? now : null,
                  JSON.stringify(['taskmaster', 'project-task', projectId])
                );

              // Update project taskFilter to include this task's keywords
              if (!project.taskFilter) {
                project.taskFilter = { keywords: [], aiList: [] };
              }
              if (!project.taskFilter.keywords) {
                project.taskFilter.keywords = [];
              }
              // Add taskmaster tag as keyword filter
              if (!project.taskFilter.keywords.includes('taskmaster')) {
                project.taskFilter.keywords.push('taskmaster');
              }
              if (!project.taskFilter.keywords.includes(projectId)) {
                project.taskFilter.keywords.push(projectId);
              }

              project.updatedAt = Date.now();
              saveProjects(baseDir, data);

              console.log(`[TaskMaster Plugin] Added task ${taskId} to project ${projectId}`);

              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: true,
                  task: {
                    id: taskId,
                    name: input.name,
                    description: input.description,
                    status: input.status || 'completed',
                    ai: input.ai || project.primaryAI || 'claude-code',
                    projectId,
                  },
                })
              );
            } catch (e) {
              console.error('[TaskMaster Plugin] Add task error:', e);
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Invalid request body',
                  details: String(e),
                })
              );
            }
          });
          return;
        }

        // =============== EXISTING: Single Project Endpoint ===============
        // /api/task-master/projects/:id (단일 프로젝트)
        const singleProjectMatch = url.match(/^\/api\/task-master\/projects\/([^/?]+)(?:\?.*)?$/);
        if (singleProjectMatch) {
          const projectId = singleProjectMatch[1];

          // GET - 프로젝트 상세
          if (req.method === 'GET') {
            const data = loadProjects(baseDir);
            const project = data.projects.find((p) => p.id === projectId);

            if (!project) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Project not found' }));
              return;
            }

            // 프로젝트에 해당하는 작업 가져오기
            const tasks = await fetchTasksForProject(project);

            // 통계 업데이트 (completed, success, cancelled 모두 완료로 처리)
            project.stats = {
              total: tasks.length,
              completed: tasks.filter(
                (t: any) =>
                  t.status === 'completed' || t.status === 'success' || t.status === 'cancelled'
              ).length,
              failed: tasks.filter((t: any) => t.status === 'failed' || t.status === 'timeout')
                .length,
              running: tasks.filter(
                (t: any) =>
                  t.status === 'active' || t.status === 'running' || t.status === 'processing'
              ).length,
            };

            // 타임라인 이벤트 생성 (NCO status -> UI status 매핑) - 모든 Task 표시
            const timeline = tasks.map((t: any) => {
              let uiStatus = 'running';
              if (t.status === 'completed' || t.status === 'success' || t.status === 'cancelled')
                uiStatus = 'success';
              else if (t.status === 'failed' || t.status === 'timeout') uiStatus = 'failed';
              else if (t.status === 'active' || t.status === 'running' || t.status === 'processing')
                uiStatus = 'running';
              else if (t.status === 'queued' || t.status === 'pending') uiStatus = 'pending';

              return {
                id: `event-${t.id}`,
                timestamp: t.createdAt || Date.now(),
                actor: t.ai || 'System',
                action: (t.prompt || '').substring(0, 60),
                status: uiStatus,
                message: t.response?.substring(0, 150),
                taskId: t.id,
                projectId: project.id,
              };
            });

            // 이슈 로그 (실패한 작업) - 이제 retry history도 포함
            const issues = tasks
              .filter((t: any) => t.status === 'failed' && t.error)
              .map((t: any) => {
                const retryHistory = loadRetryHistory(t.id);
                return {
                  id: `issue-${t.id}`,
                  level: 'error',
                  timestamp: t.completedAt || t.createdAt || Date.now(),
                  source: t.ai || 'unknown',
                  message: t.error,
                  taskId: t.id,
                  aiId: t.ai,
                  projectId: project.id,
                  retryCount: retryHistory.length,
                  lastRetry: retryHistory[0]?.startedAt,
                };
              });

            console.log(`[TaskMaster Plugin] GET project ${projectId}: ${tasks.length} tasks`);

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                project,
                tasks: tasks.map((t: any) => {
                  // NCO status -> UI status 매핑
                  let uiStatus = t.status;
                  if (t.status === 'completed' || t.status === 'cancelled') uiStatus = 'success';
                  else if (t.status === 'timeout') uiStatus = 'failed';
                  else if (t.status === 'active' || t.status === 'processing') uiStatus = 'running';
                  else if (t.status === 'queued') uiStatus = 'pending';

                  // Load task-specific data from SQLite
                  const retryHistory = loadRetryHistory(t.id);
                  const checkpoints = loadCheckpoints(t.id);
                  const approvals = loadApprovals(t.id);

                  return {
                    id: t.id,
                    title: (t.prompt || '').substring(0, 60) || t.task_name || 'Untitled',
                    description: t.prompt || '',
                    status: uiStatus,
                    assignedAI: t.ai,
                    createdAt: t.createdAt,
                    completedAt: t.completedAt,
                    executionTime: t.executionTime,
                    result: t.response,
                    error: t.error,
                    // NEW: Include retry and progress data
                    retryCount: retryHistory.length,
                    checkpointCount: checkpoints.length,
                    hasPendingApproval: approvals.some((a) => a.status === 'pending'),
                    lastRetry: retryHistory[0],
                  };
                }),
                timeline,
                issues,
              })
            );
            return;
          }

          // PUT - 프로젝트 수정
          if (req.method === 'PUT') {
            let body = '';
            req.on('data', (chunk: Buffer) => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const input = JSON.parse(body);
                const data = loadProjects(baseDir);
                const index = data.projects.findIndex((p) => p.id === projectId);

                if (index === -1) {
                  res.statusCode = 404;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: 'Project not found' }));
                  return;
                }

                data.projects[index] = {
                  ...data.projects[index],
                  ...input,
                  id: projectId,
                  updatedAt: Date.now(),
                };

                saveProjects(baseDir, data);
                console.log(`[TaskMaster Plugin] PUT project ${projectId}`);

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ project: data.projects[index] }));
              } catch (e) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Invalid request body' }));
              }
            });
            return;
          }

          // DELETE - 프로젝트 삭제
          if (req.method === 'DELETE') {
            const data = loadProjects(baseDir);
            const index = data.projects.findIndex((p) => p.id === projectId);

            if (index === -1) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Project not found' }));
              return;
            }

            data.projects.splice(index, 1);
            saveProjects(baseDir, data);
            console.log(`[TaskMaster Plugin] DELETE project ${projectId}`);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
            return;
          }
        }

        // =============== ENHANCED: Retry Endpoint with History ===============
        // /api/task-master/tasks/:taskId/retry - Retry a failed task
        const retryMatch = url.match(/^\/api\/task-master\/tasks\/([^/]+)\/retry/);
        if (retryMatch && req.method === 'POST') {
          const taskId = retryMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', async () => {
            try {
              const input = body ? JSON.parse(body) : {};
              const targetAI = input.ai; // Optional: switch to different AI
              const reason = input.reason || 'Manual retry';
              let projectId = input.projectId || 'default-project';

              // First try to get original task from SQLite (TaskMaster tasks)
              let originalTask: {
                prompt?: string;
                ai?: string;
                error?: string;
              } | null = null;
              const sqliteTask = getTaskFromSQLite(taskId);

              if (sqliteTask) {
                // Use TaskMaster SQLite task data
                originalTask = {
                  prompt: sqliteTask.originalPrompt || sqliteTask.title,
                  ai: sqliteTask.ai,
                  error: sqliteTask.error || undefined,
                };
                projectId = sqliteTask.projectId || projectId;
                console.log(`[TaskMaster Plugin] Using SQLite task for retry: ${taskId}`);
              } else {
                // Fallback to NCO Backend - search in task list (the /api/tasks/:id endpoint requires ai parameter)
                const taskListResponse = await fetch(`http://localhost:6200/api/tasks?limit=500`, {
                  headers: NCO_AUTH_HEADERS,
                });
                if (!taskListResponse.ok) {
                  res.statusCode = 404;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      error: 'Failed to fetch tasks from NCO Backend',
                      taskId,
                    })
                  );
                  return;
                }

                const taskListData = (await taskListResponse.json()) as {
                  tasks?: any[];
                };
                const foundTask = (taskListData.tasks || []).find((t: any) => t.id === taskId);

                if (!foundTask) {
                  res.statusCode = 404;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      error: 'Original task not found in SQLite or NCO Backend',
                      taskId,
                    })
                  );
                  return;
                }

                // Normalize NCO backend fields (description -> prompt, to -> ai)
                originalTask = {
                  prompt: foundTask.prompt || foundTask.description || '',
                  ai: foundTask.ai || foundTask.to || '',
                  error: foundTask.error || '',
                };
                console.log(
                  `[TaskMaster Plugin] Found task in NCO Backend task list for retry: ${taskId}`
                );
              }

              if (!originalTask || !originalTask.prompt) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    error: 'Task has no prompt to retry',
                    taskId,
                  })
                );
                return;
              }

              // Create checkpoint for retry start
              const checkpointId = `cp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
              saveCheckpoint({
                id: checkpointId,
                taskId,
                phase: 1,
                phaseName: 'retry_started',
                status: 'active',
                progress: 10,
                data: { targetAI: targetAI || originalTask.ai, reason },
                createdAt: Date.now(),
              });

              // Create new task with same prompt
              const newTaskResponse = await fetch('http://localhost:6200/api/tasks', {
                method: 'POST',
                headers: NCO_AUTH_HEADERS,
                body: JSON.stringify({
                  prompt: originalTask.prompt,
                  ai: targetAI || originalTask.ai || 'gemini',
                  priority: 'high',
                  metadata: {
                    retryOf: taskId,
                    retryAt: Date.now(),
                    retryReason: reason,
                  },
                }),
              });

              if (!newTaskResponse.ok) {
                updateCheckpointStatus(checkpointId, 'failed', 0);
                const errorText = await newTaskResponse.text();
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    error: 'Failed to create retry task',
                    details: errorText,
                  })
                );
                return;
              }

              const newTask = (await newTaskResponse.json()) as {
                taskId?: string;
                id?: string;
              };
              const newTaskId = newTask.taskId || newTask.id || '';

              // Save retry history to SQLite
              const attemptNumber = getRetryCount(taskId) + 1;
              const retryId = `retry-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
              saveRetryHistory(
                {
                  id: retryId,
                  taskId,
                  newTaskId,
                  attemptNumber,
                  aiProvider: targetAI || originalTask.ai || 'gemini',
                  status: 'pending',
                  error: originalTask.error,
                  startedAt: Date.now(),
                },
                projectId
              );

              // Update checkpoint
              updateCheckpointStatus(checkpointId, 'completed', 100);

              console.log(
                `[TaskMaster Plugin] Retried task ${taskId} as ${newTaskId} (retry #${attemptNumber})`
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: true,
                  originalTaskId: taskId,
                  newTask,
                  retryId,
                  retryCount: attemptNumber,
                  message: `Task retried successfully with ${targetAI || originalTask.ai}`,
                })
              );
            } catch (e) {
              console.error('[TaskMaster Plugin] Retry error:', e);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Retry failed', details: String(e) }));
            }
          });
          return;
        }

        // =============== EXISTING: Retry All Failed ===============
        // /api/task-master/tasks/retry-all-failed - Retry all failed tasks for a project
        const retryAllMatch = url.match(/^\/api\/task-master\/projects\/([^/]+)\/retry-failed/);
        if (retryAllMatch && req.method === 'POST') {
          const projectId = retryAllMatch[1];

          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', async () => {
            try {
              const input = body ? JSON.parse(body) : {};
              const targetAI = input.ai; // Optional: switch all to different AI
              const limit = input.limit || 10; // Max tasks to retry at once

              const data = loadProjects(baseDir);
              const project = data.projects.find((p) => p.id === projectId);

              if (!project) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Project not found' }));
                return;
              }

              // Get failed tasks for this project
              const tasks = await fetchTasksForProject(project);
              const failedTasks = tasks
                .filter((t: any) => t.status === 'failed' || t.status === 'timeout')
                .slice(0, limit);

              if (failedTasks.length === 0) {
                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    success: true,
                    retriedCount: 0,
                    message: 'No failed tasks to retry',
                  })
                );
                return;
              }

              // Retry each failed task
              const results: Array<{
                originalId: string;
                newTaskId?: string;
                retryId?: string;
                error?: string;
              }> = [];
              for (const task of failedTasks) {
                try {
                  const newTaskResponse = await fetch('http://localhost:6200/api/tasks', {
                    method: 'POST',
                    headers: NCO_AUTH_HEADERS,
                    body: JSON.stringify({
                      prompt: task.prompt,
                      ai: targetAI || task.ai || 'gemini',
                      priority: 'normal',
                      metadata: {
                        retryOf: task.id,
                        retryAt: Date.now(),
                        projectId,
                      },
                    }),
                  });

                  if (newTaskResponse.ok) {
                    const newTask = (await newTaskResponse.json()) as {
                      taskId?: string;
                      id?: string;
                    };
                    const newTaskId = newTask.taskId || newTask.id || '';

                    // Save retry history
                    const attemptNumber = getRetryCount(task.id) + 1;
                    const retryId = `retry-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
                    saveRetryHistory(
                      {
                        id: retryId,
                        taskId: task.id,
                        newTaskId,
                        attemptNumber,
                        aiProvider: targetAI || task.ai || 'gemini',
                        status: 'pending',
                        error: task.error,
                        startedAt: Date.now(),
                      },
                      projectId
                    );

                    results.push({ originalId: task.id, newTaskId, retryId });
                  } else {
                    results.push({
                      originalId: task.id,
                      error: 'Failed to create',
                    });
                  }
                } catch (e) {
                  results.push({ originalId: task.id, error: String(e) });
                }
              }

              const successCount = results.filter((r) => r.newTaskId).length;
              console.log(
                `[TaskMaster Plugin] Retried ${successCount}/${failedTasks.length} failed tasks for project ${projectId}`
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: true,
                  retriedCount: successCount,
                  totalFailed: failedTasks.length,
                  results,
                  message: `Retried ${successCount} of ${failedTasks.length} failed tasks`,
                })
              );
            } catch (e) {
              console.error('[TaskMaster Plugin] Retry-all error:', e);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Retry-all failed',
                  details: String(e),
                })
              );
            }
          });
          return;
        }

        // =============== NEW: Daemon Stats Endpoint ===============
        // GET /api/task-master/daemon-stats
        if (urlWithoutQuery === '/api/task-master/daemon-stats' && req.method === 'GET') {
          try {
            const database = getDB();

            // Get total count
            const totalResult = database.prepare('SELECT COUNT(*) as count FROM Task').get() as {
              count: number;
            };

            // Get counts by status
            const statusCounts = database
              .prepare(
                `
              SELECT status, COUNT(*) as count
              FROM Task
              GROUP BY status
            `
              )
              .all() as Array<{ status: string; count: number }>;

            const byStatus: { [key: string]: number } = {};
            for (const row of statusCounts) {
              byStatus[row.status || 'unknown'] = row.count;
            }

            // Get unique workspaces
            const workspaceRows = database
              .prepare(
                `
              SELECT DISTINCT workspace FROM Task WHERE workspace IS NOT NULL
            `
              )
              .all() as Array<{ workspace: string }>;
            const workspaces = workspaceRows.map((row) => row.workspace).filter(Boolean);

            console.log(
              `[TaskMaster Plugin] daemon-stats: total=${totalResult.count}, statuses=${Object.keys(byStatus).length}`
            );

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                stats: {
                  total: totalResult.count,
                  byStatus,
                  workspaces,
                },
              })
            );
          } catch (e) {
            console.error('[TaskMaster Plugin] daemon-stats error:', e);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: false,
                error: 'Failed to fetch daemon stats',
                stats: { total: 0, byStatus: {}, workspaces: [] },
              })
            );
          }
          return;
        }

        // =============== NEW: Bulk Task Resolution ===============
        // POST /api/task-master/tasks/bulk-resolve - 다수의 실패 태스크를 한번에 처리
        if (urlWithoutQuery === '/api/task-master/tasks/bulk-resolve' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const input = JSON.parse(body);
              const database = getDB();

              // Options:
              // - action: 'archive' | 'acknowledge' | 'retry' | 'cancel'
              // - filter: { status?: string[], ai?: string[], olderThan?: string }
              // - taskIds?: string[] (specific tasks)
              const { action, filter, taskIds, reason } = input;

              let whereClause = '1=1';
              const params: any[] = [];

              if (taskIds && taskIds.length > 0) {
                whereClause = `id IN (${taskIds.map(() => '?').join(',')})`;
                params.push(...taskIds);
              } else if (filter) {
                if (filter.status && filter.status.length > 0) {
                  whereClause += ` AND status IN (${filter.status.map(() => '?').join(',')})`;
                  params.push(...filter.status);
                }
                if (filter.ai && filter.ai.length > 0) {
                  whereClause += ` AND ai IN (${filter.ai.map(() => '?').join(',')})`;
                  params.push(...filter.ai);
                }
                if (filter.olderThan) {
                  whereClause += ` AND createdAt < ?`;
                  params.push(filter.olderThan);
                }
              }

              // Get count before update
              const _countBefore = database
                .prepare(`SELECT COUNT(*) as count FROM Task WHERE ${whereClause}`)
                .get(...params) as { count: number };

              let newStatus = 'cancelled';
              let updateMetadata = '';

              switch (action) {
                case 'archive':
                  newStatus = 'cancelled';
                  updateMetadata = JSON.stringify({
                    resolution: 'archived',
                    resolvedAt: new Date().toISOString(),
                    reason: reason || 'Bulk archived',
                  });
                  break;
                case 'acknowledge':
                  // Keep status but mark as acknowledged in metadata
                  const ackResult = database
                    .prepare(
                      `
                    UPDATE Task
                    SET metadata = json_set(COALESCE(metadata, '{}'), '$.acknowledged', true, '$.acknowledgedAt', ?)
                    WHERE ${whereClause}
                  `
                    )
                    .run(new Date().toISOString(), ...params);

                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      success: true,
                      action: 'acknowledge',
                      affected: ackResult.changes,
                      message: `${ackResult.changes}개 태스크가 확인됨으로 표시되었습니다`,
                    })
                  );
                  return;
                case 'cancel':
                  newStatus = 'cancelled';
                  updateMetadata = JSON.stringify({
                    resolution: 'cancelled',
                    resolvedAt: new Date().toISOString(),
                    reason: reason || 'Bulk cancelled',
                  });
                  break;
                default:
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      error: 'Invalid action. Use: archive, acknowledge, or cancel',
                    })
                  );
                  return;
              }

              // Update tasks
              const result = database
                .prepare(
                  `
                UPDATE Task
                SET status = ?, metadata = ?
                WHERE ${whereClause}
              `
                )
                .run(newStatus, updateMetadata, ...params);

              console.log(
                `[TaskMaster Plugin] Bulk resolve: ${action} - ${result.changes} tasks affected`
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: true,
                  action,
                  affected: result.changes,
                  message: `${result.changes}개 태스크가 ${action === 'archive' ? '보관' : '취소'}되었습니다`,
                })
              );
            } catch (e) {
              console.error('[TaskMaster Plugin] Bulk resolve error:', e);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Bulk resolve failed',
                  details: String(e),
                })
              );
            }
          });
          return;
        }

        // =============== NEW: Task Status Summary ===============
        // GET /api/task-master/tasks/summary - 태스크 상태 요약 (해결 필요한 태스크 수)
        if (urlWithoutQuery === '/api/task-master/tasks/summary' && req.method === 'GET') {
          try {
            const database = getDB();

            // Get comprehensive summary
            const summary = {
              total: (
                database.prepare('SELECT COUNT(*) as c FROM Task').get() as {
                  c: number;
                }
              ).c,
              byStatus: {} as Record<string, number>,
              byAI: {} as Record<string, { total: number; failed: number; completed: number }>,
              unresolved: {
                failed: 0,
                timeout: 0,
                stuck: 0, // active for more than 1 hour
              },
              resolved: {
                completed: 0,
                cancelled: 0,
                acknowledged: 0,
              },
            };

            // By status
            const statusRows = database
              .prepare('SELECT status, COUNT(*) as count FROM Task GROUP BY status')
              .all() as Array<{ status: string; count: number }>;
            statusRows.forEach((row) => {
              summary.byStatus[row.status || 'unknown'] = row.count;
              if (row.status === 'failed') summary.unresolved.failed = row.count;
              if (row.status === 'timeout') summary.unresolved.timeout = row.count;
              if (row.status === 'completed') summary.resolved.completed = row.count;
              if (row.status === 'cancelled') summary.resolved.cancelled = row.count;
            });

            // By AI with failure rates
            const aiRows = database
              .prepare(
                `
              SELECT ai, status, COUNT(*) as count
              FROM Task
              GROUP BY ai, status
            `
              )
              .all() as Array<{ ai: string; status: string; count: number }>;

            aiRows.forEach((row) => {
              const ai = row.ai || 'unknown';
              if (!summary.byAI[ai]) {
                summary.byAI[ai] = { total: 0, failed: 0, completed: 0 };
              }
              summary.byAI[ai].total += row.count;
              if (row.status === 'failed' || row.status === 'timeout') {
                summary.byAI[ai].failed += row.count;
              }
              if (row.status === 'completed') {
                summary.byAI[ai].completed += row.count;
              }
            });

            // Acknowledged count
            const ackCount = database
              .prepare(
                `
              SELECT COUNT(*) as c FROM Task
              WHERE json_extract(metadata, '$.acknowledged') = true
            `
              )
              .get() as { c: number };
            summary.resolved.acknowledged = ackCount.c;

            // Calculate resolution rate
            const totalUnresolved = summary.unresolved.failed + summary.unresolved.timeout;
            const resolutionRate =
              summary.total > 0
                ? Math.round(
                    ((summary.resolved.completed + summary.resolved.cancelled) / summary.total) *
                      100
                  )
                : 100;

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                summary,
                resolutionRate,
                needsAttention: totalUnresolved,
                recommendations:
                  totalUnresolved > 50
                    ? ['대량의 실패 태스크가 있습니다. bulk-resolve API로 일괄 처리를 권장합니다.']
                    : [],
              })
            );
          } catch (e) {
            console.error('[TaskMaster Plugin] Summary error:', e);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Failed to get summary' }));
          }
          return;
        }

        // =============== NEW: Daemon Tasks Endpoint ===============
        // GET /api/task-master/daemon-tasks?limit=50&status=completed
        if (urlWithoutQuery === '/api/task-master/daemon-tasks' && req.method === 'GET') {
          try {
            const database = getDB();
            const urlParams = new URL(url, 'http://localhost').searchParams;
            const limit = parseInt(urlParams.get('limit') || '50', 10);
            const statusFilter = urlParams.get('status');

            let query = `
              SELECT
                id,
                ai,
                prompt,
                response,
                status,
                priority,
                workspace,
                "group",
                title,
                createdAt,
                startedAt,
                completedAt,
                executionTime,
                tokenCount,
                error,
                retryCount,
                metadata,
                tags
              FROM Task
            `;

            const params: any[] = [];
            if (statusFilter && statusFilter !== 'all') {
              query += ' WHERE status = ?';
              params.push(statusFilter);
            }

            query += ' ORDER BY createdAt DESC LIMIT ?';
            params.push(limit);

            const tasks = database.prepare(query).all(...params) as any[];

            // Transform to daemon task format
            const daemonTasks = tasks.map((task) => ({
              id: task.id,
              key: `taskmaster:task:${task.id}`,
              status: task.status || 'unknown',
              updated_at: task.completedAt
                ? String(Math.floor(new Date(task.completedAt).getTime() / 1000))
                : task.startedAt
                  ? String(Math.floor(new Date(task.startedAt).getTime() / 1000))
                  : task.createdAt
                    ? String(Math.floor(new Date(task.createdAt).getTime() / 1000))
                    : undefined,
              completed_at: task.completedAt
                ? String(Math.floor(new Date(task.completedAt).getTime() / 1000))
                : undefined,
              result: task.response ? '100' : undefined,
              error: task.error || undefined,
              // Additional fields
              ai: task.ai,
              prompt: task.prompt,
              workspace: task.workspace,
              title: task.title,
              executionTime: task.executionTime,
              retryCount: task.retryCount,
              metadata: task.metadata ? JSON.parse(task.metadata) : undefined,
            }));

            console.log(
              `[TaskMaster Plugin] daemon-tasks: ${daemonTasks.length} tasks (filter: ${statusFilter || 'all'})`
            );

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                tasks: daemonTasks,
                count: daemonTasks.length,
              })
            );
          } catch (e) {
            console.error('[TaskMaster Plugin] daemon-tasks error:', e);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: false,
                error: 'Failed to fetch daemon tasks',
                tasks: [],
              })
            );
          }
          return;
        }

        // =============== EXISTING: Projects List ===============
        // /api/task-master/projects (프로젝트 목록)
        if (urlWithoutQuery === '/api/task-master/projects') {
          // GET - 프로젝트 목록
          if (req.method === 'GET') {
            const data = loadProjects(baseDir);

            // 각 프로젝트의 실시간 통계 업데이트 (completed, success, cancelled 모두 완료로 처리)
            for (const project of data.projects) {
              const tasks = await fetchTasksForProject(project);
              project.stats = {
                total: tasks.length,
                completed: tasks.filter(
                  (t: any) =>
                    t.status === 'completed' || t.status === 'success' || t.status === 'cancelled'
                ).length,
                failed: tasks.filter((t: any) => t.status === 'failed' || t.status === 'timeout')
                  .length,
                running: tasks.filter(
                  (t: any) =>
                    t.status === 'active' || t.status === 'running' || t.status === 'processing'
                ).length,
              };
            }

            console.log(`[TaskMaster Plugin] GET projects: ${data.projects.length} projects`);

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                projects: data.projects,
                total: data.projects.length,
              })
            );
            return;
          }

          // POST - 새 프로젝트 생성
          if (req.method === 'POST') {
            let body = '';
            req.on('data', (chunk: Buffer) => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const input = JSON.parse(body);
                const data = loadProjects(baseDir);

                const newProject: TaskMasterProject = {
                  id: generateId(),
                  name: input.name || 'New Project',
                  description: input.description || '',
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
                  status: 'active',
                  primaryAI: input.primaryAI,
                  color: input.color || '#3B82F6',
                  taskFilter: input.taskFilter || {},
                  stats: { total: 0, completed: 0, failed: 0, running: 0 },
                  documents: [],
                };

                data.projects.unshift(newProject);
                saveProjects(baseDir, data);
                console.log(`[TaskMaster Plugin] POST new project: ${newProject.id}`);

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ project: newProject }));
              } catch (e) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Invalid request body' }));
              }
            });
            return;
          }
        }

        // 매칭되지 않은 요청은 다음 미들웨어로
        next();
      });
    },
  };
}

export default taskMasterPlugin;
