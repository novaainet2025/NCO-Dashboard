/**
 * Vite AI Orchestrator Plugin
 * Provides AI orchestration APIs for chat system
 *
 * Endpoints:
 * - GET /api/orchestrator/agents - List all AI agents with roles
 * - GET /api/orchestrator/tools - List available tools
 * - POST /api/orchestrator/execute - Execute tool
 * - POST /api/orchestrator/task - Create orchestrated task
 * - GET /api/orchestrator/workflow/:taskId - Get workflow status
 * - GET /api/orchestrator/scores/leaderboard - Provider score rankings
 * - GET /api/orchestrator/scores/stats - Aggregated scoring statistics
 * - GET /api/orchestrator/scores/recent - Recent work scores
 * - GET /api/orchestrator/scores/provider/:id - Provider-specific scores
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { getDB } from './shared/db-manager';

// ============================================================================
// Types (mirrored from ai-orchestrator.ts for server-side use)
// ============================================================================

type AIProvider = 'gemini' | 'gemini-api' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent' | 'aider';
type OrchestratorRole = 'commander' | 'supervisor' | 'worker' | 'analyst';
type ToolCategory = 'mcp' | 'skill' | 'file' | 'terminal' | 'search' | 'api';

interface AIAgent {
  id: AIProvider;
  name: string;
  role: OrchestratorRole;
  capabilities: ToolCategory[];
  permissions: AIPermissions;
  status: 'idle' | 'working' | 'rate_limited' | 'offline';
}

interface AIPermissions {
  canExecuteMCP: boolean;
  canExecuteSkills: boolean;
  canReadFiles: boolean;
  canWriteFiles: boolean;
  canExecuteTerminal: boolean;
  canDelegateToOthers: boolean;
  canSupervise: boolean;
  allowedMCPs: string[];
  allowedSkills: string[];
  allowedPaths: string[];
}

interface Tool {
  name: string;
  category: ToolCategory;
  description: string;
  parameters: Array<{
    name: string;
    type: string;
    description: string;
    required: boolean;
  }>;
}

// ============================================================================
// Configuration
// ============================================================================

const AI_AGENTS: AIAgent[] = [
  {
    id: 'claude-code',
    name: 'Claude Code (Commander)',
    role: 'commander',
    capabilities: ['mcp', 'skill', 'file', 'terminal', 'search', 'api'],
    permissions: {
      canExecuteMCP: true,
      canExecuteSkills: true,
      canReadFiles: true,
      canWriteFiles: true,
      canExecuteTerminal: true,
      canDelegateToOthers: true,
      canSupervise: true,
      allowedMCPs: ['*'],
      allowedSkills: ['*'],
      allowedPaths: ['*'],
    },
    status: 'idle',
  },
  {
    id: 'gemini',
    name: 'Gemini Pro (Supervisor)',
    role: 'supervisor',
    capabilities: ['mcp', 'skill', 'file', 'search', 'api'],
    permissions: {
      canExecuteMCP: true,
      canExecuteSkills: true,
      canReadFiles: true,
      canWriteFiles: true,
      canExecuteTerminal: false,
      canDelegateToOthers: true,
      canSupervise: true,
      allowedMCPs: ['*'],
      allowedSkills: ['*'],
      allowedPaths: ['/mnt/d/NCO-Dashboard', '/opt/neural-cli-orchestrator'],
    },
    status: 'idle',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex (Worker)',
    role: 'worker',
    capabilities: ['mcp', 'skill', 'file', 'terminal', 'api'],
    permissions: {
      canExecuteMCP: true,
      canExecuteSkills: true,
      canReadFiles: true,
      canWriteFiles: false,
      canExecuteTerminal: false,
      canDelegateToOthers: false,
      canSupervise: false,
      allowedMCPs: ['*'],
      allowedSkills: ['*'],
      allowedPaths: ['/mnt/d/NCO-Dashboard'],
    },
    status: 'idle',
  },
  {
    id: 'ollama',
    name: 'Ollama Local (Worker)',
    role: 'worker',
    capabilities: ['skill', 'file', 'search'],
    permissions: {
      canExecuteMCP: false,
      canExecuteSkills: true,
      canReadFiles: true,
      canWriteFiles: false,
      canExecuteTerminal: false,
      canDelegateToOthers: false,
      canSupervise: false,
      allowedMCPs: [],
      allowedSkills: ['*'],
      allowedPaths: ['/mnt/d/NCO-Dashboard'],
    },
    status: 'idle',
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot (Worker)',
    role: 'worker',
    capabilities: ['mcp', 'skill', 'file', 'terminal'],
    permissions: {
      canExecuteMCP: true,
      canExecuteSkills: true,
      canReadFiles: true,
      canWriteFiles: false,
      canExecuteTerminal: false,
      canDelegateToOthers: false,
      canSupervise: false,
      allowedMCPs: ['*'],
      allowedSkills: ['*'],
      allowedPaths: ['/mnt/d/NCO-Dashboard'],
    },
    status: 'idle',
  },
  {
    id: 'cursor-agent',
    name: 'Cursor Agent (Analyst)',
    role: 'analyst',
    capabilities: ['mcp', 'skill', 'file', 'terminal', 'api'],
    permissions: {
      canExecuteMCP: true,
      canExecuteSkills: true,
      canReadFiles: true,
      canWriteFiles: true,
      canExecuteTerminal: true,
      canDelegateToOthers: false,
      canSupervise: false,
      allowedMCPs: ['*'],
      allowedSkills: ['*'],
      allowedPaths: ['/mnt/d/NCO-Dashboard'],
    },
    status: 'idle',
  },
];

const AVAILABLE_TOOLS: Tool[] = [
  {
    name: 'readFile',
    category: 'file',
    description: 'Read contents of a file',
    parameters: [
      {
        name: 'path',
        type: 'string',
        description: 'File path to read',
        required: true,
      },
    ],
  },
  {
    name: 'writeFile',
    category: 'file',
    description: 'Write contents to a file',
    parameters: [
      {
        name: 'path',
        type: 'string',
        description: 'File path to write',
        required: true,
      },
      {
        name: 'content',
        type: 'string',
        description: 'Content to write',
        required: true,
      },
    ],
  },
  {
    name: 'listDirectory',
    category: 'file',
    description: 'List files in a directory',
    parameters: [
      {
        name: 'path',
        type: 'string',
        description: 'Directory path',
        required: true,
      },
    ],
  },
  {
    name: 'searchFiles',
    category: 'search',
    description: 'Search for files matching a pattern',
    parameters: [
      {
        name: 'pattern',
        type: 'string',
        description: 'Search pattern (glob)',
        required: true,
      },
      {
        name: 'path',
        type: 'string',
        description: 'Base path to search',
        required: false,
      },
    ],
  },
  {
    name: 'searchContent',
    category: 'search',
    description: 'Search for content in files (grep)',
    parameters: [
      {
        name: 'query',
        type: 'string',
        description: 'Search query',
        required: true,
      },
      {
        name: 'path',
        type: 'string',
        description: 'Base path to search',
        required: false,
      },
    ],
  },
  {
    name: 'executeCommand',
    category: 'terminal',
    description: 'Execute a terminal command',
    parameters: [
      {
        name: 'command',
        type: 'string',
        description: 'Command to execute',
        required: true,
      },
      {
        name: 'cwd',
        type: 'string',
        description: 'Working directory',
        required: false,
      },
    ],
  },
  {
    name: 'listMCPs',
    category: 'mcp',
    description: 'List available MCP servers',
    parameters: [],
  },
  {
    name: 'listSkills',
    category: 'skill',
    description: 'List available skills',
    parameters: [
      {
        name: 'category',
        type: 'string',
        description: 'Filter by category',
        required: false,
      },
    ],
  },
  {
    name: 'getSkillContent',
    category: 'skill',
    description: 'Get skill definition content',
    parameters: [
      {
        name: 'skill',
        type: 'string',
        description: 'Skill name',
        required: true,
      },
    ],
  },
];

// ============================================================================
// Tool Execution
// ============================================================================

const BASE_PATH = process.cwd();

function checkPermission(agent: AIAgent, tool: Tool): boolean {
  switch (tool.category) {
    case 'file':
      return tool.name === 'readFile'
        ? agent.permissions.canReadFiles
        : agent.permissions.canWriteFiles;
    case 'terminal':
      return agent.permissions.canExecuteTerminal;
    case 'mcp':
      return agent.permissions.canExecuteMCP;
    case 'skill':
      return agent.permissions.canExecuteSkills;
    case 'search':
      return agent.permissions.canReadFiles;
    case 'api':
      return agent.permissions.canExecuteMCP;
    default:
      return false;
  }
}

async function executeTool(
  toolName: string,
  params: Record<string, unknown>,
  agentId: AIProvider
): Promise<{ success: boolean; result?: unknown; error?: string }> {
  const agent = AI_AGENTS.find((a) => a.id === agentId);
  const tool = AVAILABLE_TOOLS.find((t) => t.name === toolName);

  if (!agent) {
    return { success: false, error: `Unknown agent: ${agentId}` };
  }
  if (!tool) {
    return { success: false, error: `Unknown tool: ${toolName}` };
  }
  if (!checkPermission(agent, tool)) {
    return {
      success: false,
      error: `Agent ${agentId} does not have permission to use ${toolName}`,
    };
  }

  try {
    switch (toolName) {
      case 'readFile': {
        const filePath = params.path as string;
        const fullPath = filePath.startsWith('/') ? filePath : path.join(BASE_PATH, filePath);
        const content = fs.readFileSync(fullPath, 'utf-8');
        return {
          success: true,
          result: { content, path: fullPath, size: content.length },
        };
      }

      case 'writeFile': {
        const filePath = params.path as string;
        const content = params.content as string;
        const fullPath = filePath.startsWith('/') ? filePath : path.join(BASE_PATH, filePath);
        fs.writeFileSync(fullPath, content, 'utf-8');
        return {
          success: true,
          result: { path: fullPath, written: content.length },
        };
      }

      case 'listDirectory': {
        const dirPath = params.path as string;
        const fullPath = dirPath.startsWith('/') ? dirPath : path.join(BASE_PATH, dirPath);
        const entries = fs.readdirSync(fullPath, { withFileTypes: true });
        const files = entries.map((e) => ({
          name: e.name,
          type: e.isDirectory() ? 'directory' : 'file',
          path: path.join(fullPath, e.name),
        }));
        return { success: true, result: { path: fullPath, entries: files } };
      }

      case 'searchFiles': {
        const pattern = params.pattern as string;
        const searchPath = (params.path as string) || BASE_PATH;
        // Use find command for glob search
        const cmd = `find "${searchPath}" -name "${pattern}" -type f 2>/dev/null | head -100`;
        const output = execSync(cmd, { encoding: 'utf-8', timeout: 10000 });
        const files = output.trim().split('\n').filter(Boolean);
        return {
          success: true,
          result: { pattern, files, count: files.length },
        };
      }

      case 'searchContent': {
        const query = params.query as string;
        const searchPath = (params.path as string) || BASE_PATH;
        // Use grep command
        const cmd = `grep -r -l "${query}" "${searchPath}" 2>/dev/null | head -50`;
        try {
          const output = execSync(cmd, { encoding: 'utf-8', timeout: 30000 });
          const files = output.trim().split('\n').filter(Boolean);
          return {
            success: true,
            result: { query, files, count: files.length },
          };
        } catch {
          return { success: true, result: { query, files: [], count: 0 } };
        }
      }

      case 'executeCommand': {
        const command = params.command as string;
        const cwd = (params.cwd as string) || BASE_PATH;
        // Security: Block dangerous commands
        const dangerous = ['rm -rf', 'sudo', 'mkfs', 'dd if=', '> /dev'];
        if (dangerous.some((d) => command.includes(d))) {
          return { success: false, error: 'Dangerous command blocked' };
        }
        const output = execSync(command, {
          cwd,
          encoding: 'utf-8',
          timeout: 30000,
        });
        return {
          success: true,
          result: { command, output: output.substring(0, 10000) },
        };
      }

      case 'listMCPs': {
        const mcpConfigPath = path.join(BASE_PATH, '.nco-workspace', 'mcp-config.json');
        if (fs.existsSync(mcpConfigPath)) {
          const config = JSON.parse(fs.readFileSync(mcpConfigPath, 'utf-8'));
          return { success: true, result: config };
        }
        return { success: true, result: { mcpServers: {} } };
      }

      case 'listSkills': {
        // Unified skills directory (primary location)
        const skillsDir = path.join(BASE_PATH, '.nco-workspace', 'skills', 'installed');
        // Legacy directory for backward compatibility
        const legacySkillsDir = path.join(BASE_PATH, '.nco-skills');

        const category = params.category as string | undefined;
        const skills: Array<{ name: string; category: string; path: string }> = [];

        // Scan unified directory first
        if (fs.existsSync(skillsDir)) {
          const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
          for (const entry of entries) {
            if (entry.isDirectory()) {
              const skillPath = path.join(skillsDir, entry.name, 'SKILL.md');
              if (fs.existsSync(skillPath)) {
                const content = fs.readFileSync(skillPath, 'utf-8');
                const categoryMatch = content.match(/category:\s*(\w+)/i);
                const skillCategory = categoryMatch?.[1] || 'general';
                if (!category || skillCategory === category) {
                  skills.push({
                    name: entry.name,
                    category: skillCategory,
                    path: skillPath,
                  });
                }
              }
            }
          }
        }

        // Scan legacy directory if it exists and is not a symlink
        if (fs.existsSync(legacySkillsDir) && !fs.lstatSync(legacySkillsDir).isSymbolicLink()) {
          const seenNames = new Set(skills.map((s) => s.name));
          const entries = fs.readdirSync(legacySkillsDir, {
            withFileTypes: true,
          });
          for (const entry of entries) {
            if (entry.isDirectory() && !seenNames.has(entry.name)) {
              const skillPath = path.join(legacySkillsDir, entry.name, 'SKILL.md');
              if (fs.existsSync(skillPath)) {
                const content = fs.readFileSync(skillPath, 'utf-8');
                const categoryMatch = content.match(/category:\s*(\w+)/i);
                const skillCategory = categoryMatch?.[1] || 'general';
                if (!category || skillCategory === category) {
                  skills.push({
                    name: entry.name,
                    category: skillCategory,
                    path: skillPath,
                  });
                }
              }
            }
          }
        }

        return { success: true, result: { skills, count: skills.length } };
      }

      case 'getSkillContent': {
        const skillName = params.skill as string;
        // Try unified directory first
        let skillPath = path.join(
          BASE_PATH,
          '.nco-workspace',
          'skills',
          'installed',
          skillName,
          'SKILL.md'
        );

        // Fall back to legacy directory if not found
        if (!fs.existsSync(skillPath)) {
          skillPath = path.join(BASE_PATH, '.nco-skills', skillName, 'SKILL.md');
        }

        if (fs.existsSync(skillPath)) {
          const content = fs.readFileSync(skillPath, 'utf-8');
          return { success: true, result: { skill: skillName, content } };
        }
        return { success: false, error: `Skill not found: ${skillName}` };
      }

      default:
        return { success: false, error: `Tool not implemented: ${toolName}` };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// ============================================================================
// Task Management
// ============================================================================

interface OrchestratorTask {
  id: string;
  prompt: string;
  mode: string;
  commander: AIProvider;
  supervisor: AIProvider;
  workers: AIProvider[];
  status: 'planning' | 'executing' | 'reviewing' | 'completed' | 'failed';
  workflow: WorkflowStep[];
  results: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

interface WorkflowStep {
  id: string;
  type: string;
  assignedTo: AIProvider;
  status: 'pending' | 'running' | 'completed' | 'failed';
  input?: string;
  output?: string;
}

const activeTasks = new Map<string, OrchestratorTask>();

function createTask(prompt: string, mode: string, selectedAIs: AIProvider[]): OrchestratorTask {
  const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Assign roles
  const commander =
    selectedAIs.find((ai) => AI_AGENTS.find((a) => a.id === ai)?.role === 'commander') ||
    'claude-code';
  const supervisor =
    selectedAIs.find((ai) => AI_AGENTS.find((a) => a.id === ai)?.role === 'supervisor') || 'gemini';
  const workers = selectedAIs.filter((ai) => ai !== commander && ai !== supervisor);

  // Generate workflow
  const workflow: WorkflowStep[] = [];

  if (mode === 'parallel' || mode === 'discussion' || mode === 'consensus') {
    workflow.push({
      id: 'analyze',
      type: 'analyze',
      assignedTo: commander,
      status: 'pending',
      input: prompt,
    });
    workflow.push({
      id: 'plan',
      type: 'plan',
      assignedTo: supervisor,
      status: 'pending',
    });
    for (const worker of workers) {
      workflow.push({
        id: `execute_${worker}`,
        type: 'execute',
        assignedTo: worker,
        status: 'pending',
      });
    }
    workflow.push({
      id: 'synthesize',
      type: 'synthesize',
      assignedTo: supervisor,
      status: 'pending',
    });
  } else {
    workflow.push({
      id: 'execute',
      type: 'execute',
      assignedTo: selectedAIs[0] || 'gemini',
      status: 'pending',
      input: prompt,
    });
  }

  const task: OrchestratorTask = {
    id,
    prompt,
    mode,
    commander,
    supervisor,
    workers,
    status: 'planning',
    workflow,
    results: {},
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  activeTasks.set(id, task);
  return task;
}

// ============================================================================
// HTTP Helpers
// ============================================================================

function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, data: unknown, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// ============================================================================
// Plugin Export
// ============================================================================

export function viteOrchestratorPlugin(): Plugin {
  return {
    name: 'vite-orchestrator-plugin',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        if (!url.startsWith('/api/orchestrator')) {
          return next();
        }

        console.log(`[Orchestrator] ${req.method} ${url}`);

        try {
          // GET /api/orchestrator/agents - List all AI agents
          if (url === '/api/orchestrator/agents' && req.method === 'GET') {
            return sendJson(res, {
              success: true,
              agents: AI_AGENTS,
              roles: {
                commander: AI_AGENTS.filter((a) => a.role === 'commander').map((a) => a.id),
                supervisor: AI_AGENTS.filter((a) => a.role === 'supervisor').map((a) => a.id),
                workers: AI_AGENTS.filter((a) => a.role === 'worker').map((a) => a.id),
                analysts: AI_AGENTS.filter((a) => a.role === 'analyst').map((a) => a.id),
              },
            });
          }

          // GET /api/orchestrator/tools - List available tools
          if (url === '/api/orchestrator/tools' && req.method === 'GET') {
            return sendJson(res, {
              success: true,
              tools: AVAILABLE_TOOLS,
              categories: [...new Set(AVAILABLE_TOOLS.map((t) => t.category))],
            });
          }

          // GET /api/orchestrator/tools/:agentId - Get tools for specific agent
          if (url.match(/\/api\/orchestrator\/tools\/\w+/) && req.method === 'GET') {
            const agentId = url.split('/').pop() as AIProvider;
            const agent = AI_AGENTS.find((a) => a.id === agentId);
            if (!agent) {
              return sendJson(res, { success: false, error: 'Agent not found' }, 404);
            }
            const availableTools = AVAILABLE_TOOLS.filter((t) => checkPermission(agent, t));
            return sendJson(res, {
              success: true,
              agent: agentId,
              tools: availableTools,
            });
          }

          // POST /api/orchestrator/execute - Execute a tool
          if (url === '/api/orchestrator/execute' && req.method === 'POST') {
            const body = await parseBody(req);
            const { tool, parameters, agentId } = body as {
              tool: string;
              parameters: Record<string, unknown>;
              agentId: AIProvider;
            };

            if (!tool || !agentId) {
              return sendJson(res, { success: false, error: 'tool and agentId are required' }, 400);
            }

            const startTime = Date.now();
            const result = await executeTool(tool, parameters || {}, agentId);
            const executionTime = Date.now() - startTime;

            return sendJson(res, {
              ...result,
              tool,
              agentId,
              executionTime,
              timestamp: Date.now(),
            });
          }

          // POST /api/orchestrator/task - Create orchestrated task
          if (url === '/api/orchestrator/task' && req.method === 'POST') {
            const body = await parseBody(req);
            const { prompt, mode, selectedAIs } = body as {
              prompt: string;
              mode: string;
              selectedAIs: AIProvider[];
            };

            if (!prompt || !mode) {
              return sendJson(res, { success: false, error: 'prompt and mode are required' }, 400);
            }

            const task = createTask(prompt, mode, selectedAIs || ['gemini']);
            return sendJson(res, {
              success: true,
              task,
            });
          }

          // GET /api/orchestrator/task/:taskId - Get task status
          if (url.match(/\/api\/orchestrator\/task\/\w+/) && req.method === 'GET') {
            const taskId = url.split('/').pop();
            const task = activeTasks.get(taskId || '');
            if (!task) {
              return sendJson(res, { success: false, error: 'Task not found' }, 404);
            }
            return sendJson(res, { success: true, task });
          }

          // GET /api/orchestrator/hierarchy - Get current hierarchy
          if (url === '/api/orchestrator/hierarchy' && req.method === 'GET') {
            const hierarchy = {
              commander: AI_AGENTS.find((a) => a.role === 'commander'),
              supervisors: AI_AGENTS.filter((a) => a.role === 'supervisor'),
              workers: AI_AGENTS.filter((a) => a.role === 'worker'),
              analysts: AI_AGENTS.filter((a) => a.role === 'analyst'),
            };
            return sendJson(res, { success: true, hierarchy });
          }

          // POST /api/orchestrator/delegate - Commander delegates task
          if (url === '/api/orchestrator/delegate' && req.method === 'POST') {
            const body = await parseBody(req);
            const { commanderId, taskDescription, targetAIs } = body as {
              commanderId: AIProvider;
              taskDescription: string;
              targetAIs: AIProvider[];
            };

            const commander = AI_AGENTS.find((a) => a.id === commanderId);
            if (!commander || commander.role !== 'commander') {
              return sendJson(res, { success: false, error: 'Invalid commander' }, 403);
            }

            // Create delegated subtasks
            const delegations = targetAIs.map((aiId) => ({
              id: `delegation_${Date.now()}_${aiId}`,
              from: commanderId,
              to: aiId,
              task: taskDescription,
              status: 'pending',
              createdAt: Date.now(),
            }));

            return sendJson(res, {
              success: true,
              delegations,
              message: `Task delegated to ${targetAIs.length} agents`,
            });
          }

          // ==================================================================
          // Scoring API Routes (/api/orchestrator/scores/*)
          // Mirrors scoring plugin endpoints for Gateway accessibility
          // ==================================================================

          // GET /api/orchestrator/scores/leaderboard - Provider rankings
          if (url === '/api/orchestrator/scores/leaderboard' && req.method === 'GET') {
            try {
              const db = getDB();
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

              return sendJson(res, {
                success: true,
                leaderboard: enhancedLeaderboard,
                lastUpdated: new Date().toISOString(),
              });
            } catch (err: any) {
              return sendJson(res, { success: false, error: err.message }, 500);
            }
          }

          // GET /api/orchestrator/scores/stats - Aggregated statistics
          if (url === '/api/orchestrator/scores/stats' && req.method === 'GET') {
            try {
              const db = getDB();
              const stats = db.prepare(`
                SELECT
                  COUNT(*) as totalScores,
                  ROUND(AVG(total_score), 1) as avgScore,
                  ROUND(AVG(rule_total), 1) as avgRuleScore,
                  ROUND(AVG(quality_total), 1) as avgQualityScore,
                  COUNT(DISTINCT provider_id) as activeProviders,
                  MAX(total_score) as maxScore,
                  MIN(total_score) as minScore,
                  SUM(CASE WHEN total_score >= 60 THEN 1 ELSE 0 END) * 100.0 / MAX(COUNT(*), 1) as successRate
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

              return sendJson(res, {
                success: true,
                stats: {
                  ...stats,
                  violations24h: violationStats?.totalViolations || 0,
                  providersWithViolations: violationStats?.providersWithViolations || 0,
                  topViolationTypes,
                },
              });
            } catch (err: any) {
              return sendJson(res, { success: false, error: err.message }, 500);
            }
          }

          // GET /api/orchestrator/scores/recent - Recent work scores
          if (url.startsWith('/api/orchestrator/scores/recent') && req.method === 'GET') {
            try {
              const parsedUrl = new URL(url, 'http://localhost');
              const limit = parseInt(parsedUrl.searchParams.get('limit') || '50', 10);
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

              const parsedScores = scores.map((score: any) => ({
                ...score,
                ruleViolations: score.ruleViolations ? JSON.parse(score.ruleViolations) : [],
              }));

              return sendJson(res, {
                success: true,
                scores: parsedScores,
                total: parsedScores.length,
              });
            } catch (err: any) {
              return sendJson(res, { success: false, error: err.message }, 500);
            }
          }

          // GET /api/orchestrator/scores/provider/:id - Provider-specific scores
          const scoringProviderMatch = url.match(/^\/api\/orchestrator\/scores\/provider\/(.+)$/);
          if (req.method === 'GET' && scoringProviderMatch) {
            try {
              const providerId = decodeURIComponent(scoringProviderMatch[1]);
              const db = getDB();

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

              return sendJson(res, {
                success: true,
                providerId,
                summary: summary || { providerId, totalWorks: 0 },
                recentScores,
                taskPerformance,
              });
            } catch (err: any) {
              return sendJson(res, { success: false, error: err.message }, 500);
            }
          }

          return next();
        } catch (error) {
          console.error('[Orchestrator] Error:', error);
          return sendJson(res, { error: 'Internal server error', details: String(error) }, 500);
        }
      });

      console.log('[Orchestrator Plugin] Initialized with AI hierarchy system + scoring API');
    },
  };
}

export default viteOrchestratorPlugin;
