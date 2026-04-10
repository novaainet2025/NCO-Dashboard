/**
 * vite-subagent-plugin.ts
 *
 * NCO Subagent Orchestration API
 * Allows any AI (Gemini, Ollama, Codex, Copilot, etc.) to spawn and control
 * Claude Code subagents through the NCO gateway.
 *
 * Endpoints:
 * - POST /api/subagent/spawn - Create and run a subagent
 * - POST /api/subagent/parallel - Run multiple subagents in parallel
 * - GET /api/subagent/list - List running subagents
 * - POST /api/subagent/:id/stop - Stop a running subagent
 * - POST /api/subagent/:id/resume - Resume a stopped subagent
 * - GET /api/agents - List registered custom agents
 * - POST /api/agents/register - Register a custom agent
 */

import type { Plugin, ViteDevServer } from 'vite';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';

const _execAsync = promisify(exec);

// Subagent state management
interface SubagentState {
  id: string;
  type: string;
  prompt: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped';
  progress: number;
  result?: string;
  error?: string;
  startedAt: number;
  completedAt?: number;
  caller?: string;
  pid?: number;
}

interface CustomAgent {
  name: string;
  description: string;
  tools: string[];
  model: string;
  prompt: string;
  scope: 'project' | 'user';
  createdAt: number;
}

// In-memory stores
const runningSubagents = new Map<string, SubagentState>();
const customAgents = new Map<string, CustomAgent>();

// Generate unique ID
function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

// Load custom agents from .claude/agents directory
async function loadCustomAgents(workspacePath: string): Promise<void> {
  const agentsDir = path.join(workspacePath, '.claude', 'agents');

  try {
    if (fs.existsSync(agentsDir)) {
      const files = fs.readdirSync(agentsDir).filter(f => f.endsWith('.md'));

      for (const file of files) {
        const content = fs.readFileSync(path.join(agentsDir, file), 'utf-8');
        const agent = parseAgentDefinition(content, file);
        if (agent) {
          customAgents.set(agent.name, agent);
        }
      }

      console.log(`[SubagentPlugin] Loaded ${customAgents.size} custom agents from ${agentsDir}`);
    }
  } catch (error) {
    console.warn('[SubagentPlugin] Failed to load custom agents:', error);
  }
}

// Parse agent markdown definition
function parseAgentDefinition(content: string, filename: string): CustomAgent | null {
  try {
    // Extract YAML frontmatter
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
    if (!frontmatterMatch) return null;

    const frontmatter = frontmatterMatch[1];
    const body = content.slice(frontmatterMatch[0].length).trim();

    // Parse YAML fields (simple parser)
    const name = frontmatter.match(/name:\s*(.+)/)?.[1]?.trim() || filename.replace('.md', '');
    const description = frontmatter.match(/description:\s*(.+)/)?.[1]?.trim() || '';
    const toolsMatch = frontmatter.match(/tools:\s*(.+)/)?.[1]?.trim() || '';
    const tools = toolsMatch.split(',').map(t => t.trim()).filter(Boolean);
    const model = frontmatter.match(/model:\s*(.+)/)?.[1]?.trim() || 'sonnet';

    return {
      name,
      description,
      tools,
      model,
      prompt: body,
      scope: 'project',
      createdAt: Date.now()
    };
  } catch (error) {
    console.error(`[SubagentPlugin] Failed to parse agent ${filename}:`, error);
    return null;
  }
}

const execAsync = promisify(exec);

// Execute subagent
async function executeSubagent(state: SubagentState): Promise<void> {
  // Update to running
  state.status = 'running';
  state.progress = 10;
  runningSubagents.set(state.id, state);

  try {
    console.log(`[SubagentPlugin] Updating @anthropic-ai/claude-code...`);
    await execAsync('npm update -g @anthropic-ai/claude-code');
    console.log(`[SubagentPlugin] Finished updating @anthropic-ai/claude-code.`);
    state.progress = 25;

    const claudeProcess = spawn('claude', [state.type, state.prompt], {
      cwd: process.cwd(),
      env: { ...process.env },
      shell: true
    });

    state.pid = claudeProcess.pid;

    let stdout = '';
    let stderr = '';

    claudeProcess.stdout?.on('data', (data) => {
      stdout += data.toString();
      // Heuristic for progress
      if (state.progress < 90) {
        state.progress += 5;
      }
    });

    claudeProcess.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    claudeProcess.on('close', (code) => {
      if (state.status === 'stopped') {
        console.log(`[SubagentPlugin] Subagent ${state.id} was stopped.`);
        return;
      }
      if (code === 0) {
        state.result = stdout;
        state.status = 'completed';
      } else {
        state.error = stderr || `Exit code: ${code}`;
        state.status = 'failed';
      }
      state.progress = 100;
      state.completedAt = Date.now();
    });

    claudeProcess.on('error', (err) => {
      if (state.status !== 'stopped') {
        state.error = err.message;
        state.status = 'failed';
      }
      state.progress = 100;
      state.completedAt = Date.now();
    });

  } catch (error) {
    state.error = error instanceof Error ? error.message : 'Failed to execute subagent';
    state.status = 'failed';
    state.progress = 100;
    state.completedAt = Date.now();
    console.error(`[SubagentPlugin] Error executing subagent ${state.id}:`, error);
  }
}


export function subagentPlugin(): Plugin {
  return {
    name: 'vite-subagent-plugin',

    configureServer(server: ViteDevServer) {
      // Load custom agents on startup
      loadCustomAgents(process.cwd());

      // POST /api/subagent/spawn - Create and run a subagent
      server.middlewares.use('/api/subagent/spawn', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
          try {
            const { type, prompt, options: _options = {}, caller } = JSON.parse(body);

            if (!type || !prompt) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'type and prompt are required' }));
              return;
            }

            const id = generateId();
            const state: SubagentState = {
              id,
              type,
              prompt,
              status: 'pending',
              progress: 0,
              startedAt: Date.now(),
              caller
            };

            runningSubagents.set(id, state);

            // Start async execution
            executeSubagent(state);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              agentId: id,
              message: `Subagent spawned successfully`,
              type,
              status: 'pending'
            }));

            console.log(`[SubagentPlugin] Spawned ${type} subagent: ${id} (caller: ${caller || 'unknown'})`);
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: error instanceof Error ? error.message : 'Failed to spawn subagent'
            }));
          }
        });
      });

      // POST /api/subagent/parallel - Run multiple subagents
      server.middlewares.use('/api/subagent/parallel', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
          try {
            const { agents, max_concurrent = 4, caller } = JSON.parse(body);

            if (!Array.isArray(agents) || agents.length === 0) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'agents array is required' }));
              return;
            }

            const batchId = generateId();
            const spawnedAgents: Array<{ id: string; type: string; status: string }> = [];

            // Spawn agents (max 10)
            const agentsToSpawn = agents.slice(0, 10);

            for (const agent of agentsToSpawn) {
              const id = agent.id || generateId();
              const state: SubagentState = {
                id,
                type: agent.type || 'general-purpose',
                prompt: agent.prompt,
                status: 'pending',
                progress: 0,
                startedAt: Date.now(),
                caller
              };

              runningSubagents.set(id, state);
              spawnedAgents.push({ id, type: state.type, status: 'pending' });

              // Start execution
              executeSubagent(state);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              batchId,
              agents: spawnedAgents,
              total: spawnedAgents.length,
              max_concurrent
            }));

            console.log(`[SubagentPlugin] Spawned ${spawnedAgents.length} parallel subagents (batch: ${batchId})`);
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: error instanceof Error ? error.message : 'Failed to spawn parallel subagents'
            }));
          }
        });
      });

      // GET /api/subagent/list - List running subagents
      server.middlewares.use('/api/subagent/list', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        const agents = Array.from(runningSubagents.values()).map(a => ({
          id: a.id,
          type: a.type,
          status: a.status,
          progress: a.progress,
          caller: a.caller,
          startedAt: a.startedAt,
          completedAt: a.completedAt
        }));

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          success: true,
          agents,
          total: agents.length,
          running: agents.filter(a => a.status === 'running').length,
          completed: agents.filter(a => a.status === 'completed').length
        }));
      });

      // GET /api/subagent/:id - Get subagent status
      server.middlewares.use('/api/subagent/status', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        const url = new URL(req.url || '', `http://${req.headers.host}`);
        const id = url.searchParams.get('id');

        if (!id) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'id parameter is required' }));
          return;
        }

        const agent = runningSubagents.get(id);

        if (!agent) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Subagent not found' }));
          return;
        }

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          success: true,
          ...agent
        }));
      });

      // POST /api/subagent/stop - Stop a subagent
      server.middlewares.use('/api/subagent/stop', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            const { id } = JSON.parse(body);

            const agent = runningSubagents.get(id);
            if (!agent) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Subagent not found' }));
              return;
            }

            agent.status = 'stopped';

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              message: `Subagent ${id} stopped`
            }));

            console.log(`[SubagentPlugin] Stopped subagent: ${id}`);
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: error instanceof Error ? error.message : 'Failed to stop subagent'
            }));
          }
        });
      });

      // GET /api/agents - List registered custom agents
      server.middlewares.use('/api/agents', async (req, res, next) => {
        if (req.url?.includes('/register')) {
          return next();
        }

        if (req.method !== 'GET') {
          return next();
        }

        const agents = Array.from(customAgents.entries()).map(([name, agent]) => ({
          name,
          description: agent.description,
          tools: agent.tools,
          model: agent.model,
          scope: agent.scope,
          createdAt: agent.createdAt
        }));

        // Add built-in agents
        const builtInAgents = [
          { name: 'Explore', description: 'Fast codebase exploration and search', tools: ['Read', 'Grep', 'Glob', 'Bash'], model: 'haiku', scope: 'builtin' },
          { name: 'Plan', description: 'Implementation planning and design', tools: ['Read', 'Glob', 'Grep', 'Bash'], model: 'sonnet', scope: 'builtin' },
          { name: 'general-purpose', description: 'Complex multi-step tasks', tools: ['*'], model: 'sonnet', scope: 'builtin' }
        ];

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          success: true,
          agents: [...builtInAgents, ...agents],
          total: builtInAgents.length + agents.length
        }));
      });

      // POST /api/agents/register - Register a custom agent
      server.middlewares.use('/api/agents/register', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            const { name, description, tools, model, prompt, scope = 'project' } = JSON.parse(body);

            if (!name || !description) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'name and description are required' }));
              return;
            }

            const agent: CustomAgent = {
              name,
              description,
              tools: tools || [],
              model: model || 'sonnet',
              prompt: prompt || '',
              scope,
              createdAt: Date.now()
            };

            customAgents.set(name, agent);

            // Optionally save to .claude/agents/
            if (scope === 'project') {
              const agentsDir = path.join(process.cwd(), '.claude', 'agents');
              if (!fs.existsSync(agentsDir)) {
                fs.mkdirSync(agentsDir, { recursive: true });
              }

              const content = `---
name: ${name}
description: ${description}
tools: ${tools?.join(', ') || ''}
model: ${model || 'sonnet'}
---

${prompt || ''}
`;
              fs.writeFileSync(path.join(agentsDir, `${name}.md`), content);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              message: `Agent "${name}" registered successfully`,
              agent: {
                name,
                description,
                tools: agent.tools,
                model: agent.model,
                scope
              }
            }));

            console.log(`[SubagentPlugin] Registered custom agent: ${name}`);
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: error instanceof Error ? error.message : 'Failed to register agent'
            }));
          }
        });
      });

      console.log('[SubagentPlugin] Subagent orchestration API endpoints registered');
      console.log('  POST /api/subagent/spawn - Spawn a subagent');
      console.log('  POST /api/subagent/parallel - Run parallel subagents');
      console.log('  GET  /api/subagent/list - List subagents');
      console.log('  GET  /api/subagent/status?id=X - Get subagent status');
      console.log('  POST /api/subagent/stop - Stop a subagent');
      console.log('  GET  /api/agents - List custom agents');
      console.log('  POST /api/agents/register - Register custom agent');
    }
  };
}
