/**
import { Check, Code, File, Files, Search, Terminal } from 'lucide-react';

 * AI Orchestrator - Complete AI Collaboration System
 * Enables chat AIs to use all NCO features: MCP, Skills, Files, Tools
 *
 * Features:
 * - Supervisor/Commander hierarchy
 * - Tool execution for all AIs
 * - MCP integration
 * - Skill execution
 * - File operations
 * - Parallel/Discussion/Consensus modes
 */

import type { AIProvider } from './nco-client';

// ============================================================================
// Types
// ============================================================================

export type OrchestratorRole = 'commander' | 'supervisor' | 'worker' | 'analyst';
export type CollaborationMode =
  | 'individual'
  | 'parallel'
  | 'discussion'
  | 'consensus'
  | 'delegation';
export type ToolCategory = 'mcp' | 'skill' | 'file' | 'terminal' | 'search' | 'api';

export interface AIAgent {
  id: AIProvider;
  name: string;
  role: OrchestratorRole;
  capabilities: ToolCategory[];
  permissions: AIPermissions;
  status: 'idle' | 'working' | 'rate_limited' | 'offline';
  currentTask?: string;
}

export interface AIPermissions {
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

export interface Tool {
  name: string;
  category: ToolCategory;
  description: string;
  parameters: ToolParameter[];
  requiredPermission: keyof AIPermissions;
}

export interface ToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  required: boolean;
  default?: unknown;
}

export interface ToolCall {
  id: string;
  tool: string;
  category: ToolCategory;
  parameters: Record<string, unknown>;
  calledBy: AIProvider;
  timestamp: number;
}

export interface ToolResult {
  callId: string;
  success: boolean;
  result?: unknown;
  error?: string;
  executionTime: number;
}

export interface OrchestratorTask {
  id: string;
  prompt: string;
  mode: CollaborationMode;
  commander?: AIProvider;
  supervisor?: AIProvider;
  workers: AIProvider[];
  status: 'planning' | 'executing' | 'reviewing' | 'completed' | 'failed';
  subtasks: SubTask[];
  results: TaskResult[];
  consensus?: ConsensusResult;
  createdAt: number;
  updatedAt: number;
}

export interface SubTask {
  id: string;
  parentId: string;
  assignedTo: AIProvider;
  description: string;
  tools: string[];
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  result?: string;
  toolCalls: ToolCall[];
}

export interface TaskResult {
  aiId: AIProvider;
  response: string;
  toolsUsed: string[];
  executionTime: number;
  quality?: number;
}

export interface ConsensusResult {
  agreed: boolean;
  votes: Record<AIProvider, boolean>;
  finalDecision: string;
  discussionSummary: string;
}

export interface WorkflowStep {
  id: string;
  type: 'analyze' | 'plan' | 'execute' | 'review' | 'synthesize';
  assignedTo: AIProvider | 'all';
  input: string;
  output?: string;
  tools?: string[];
  dependsOn?: string[];
}

// ============================================================================
// Default Configurations
// ============================================================================

const DEFAULT_COMMANDER: AIProvider = 'claude-code';
const DEFAULT_SUPERVISOR: AIProvider = 'gemini';

const AI_ROLE_ASSIGNMENTS: Record<AIProvider, OrchestratorRole> = {
  'claude-code': 'commander',
  gemini: 'supervisor',
  'gemini-api': 'supervisor',  // Gemini API: Supervisor 역할
  codex: 'worker',
  ollama: 'worker',
  copilot: 'worker',
  'cursor-agent': 'analyst',
  aider: 'worker',  // Aider: 리팩토링 전문 Worker
  opencode: 'supervisor',  // OpenCode: 다목적 Supervisor
};

const AI_CAPABILITIES: Record<AIProvider, ToolCategory[]> = {
  'claude-code': ['mcp', 'skill', 'file', 'terminal', 'search', 'api'],
  gemini: ['mcp', 'skill', 'file', 'search', 'api'],  // Gemini: Supervisor - 전체 도구 접근 (via NCO Proxy)
  'gemini-api': ['mcp', 'skill', 'file', 'search', 'api'],  // Gemini API: 같은 capabilities
  codex: ['mcp', 'skill', 'file', 'terminal', 'api'],
  ollama: ['skill', 'file', 'search'],
  copilot: ['mcp', 'skill', 'file', 'terminal'],
  'cursor-agent': ['mcp', 'skill', 'file', 'terminal', 'api'],
  aider: ['mcp', 'skill', 'file', 'terminal', 'search', 'api'],  // Aider: 전체 도구 접근 (via NCO Proxy)
  opencode: ['mcp', 'skill', 'file', 'terminal', 'search', 'api'],  // OpenCode: 전체 도구 접근
};

const DEFAULT_PERMISSIONS: AIPermissions = {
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
};

const COMMANDER_PERMISSIONS: AIPermissions = {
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
};

const SUPERVISOR_PERMISSIONS: AIPermissions = {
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
};

// ============================================================================
// Available Tools
// ============================================================================

export const AVAILABLE_TOOLS: Tool[] = [
  // File Tools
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
      {
        name: 'encoding',
        type: 'string',
        description: 'File encoding',
        required: false,
        default: 'utf-8',
      },
    ],
    requiredPermission: 'canReadFiles',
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
    requiredPermission: 'canWriteFiles',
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
      {
        name: 'recursive',
        type: 'boolean',
        description: 'Include subdirectories',
        required: false,
        default: false,
      },
    ],
    requiredPermission: 'canReadFiles',
  },
  // MCP Tools
  {
    name: 'executeMCP',
    category: 'mcp',
    description: 'Execute an MCP server tool',
    parameters: [
      {
        name: 'server',
        type: 'string',
        description: 'MCP server name',
        required: true,
      },
      {
        name: 'tool',
        type: 'string',
        description: 'Tool name to execute',
        required: true,
      },
      {
        name: 'args',
        type: 'object',
        description: 'Tool arguments',
        required: false,
      },
    ],
    requiredPermission: 'canExecuteMCP',
  },
  {
    name: 'listMCPs',
    category: 'mcp',
    description: 'List available MCP servers',
    parameters: [],
    requiredPermission: 'canExecuteMCP',
  },
  // Skill Tools
  {
    name: 'executeSkill',
    category: 'skill',
    description: 'Execute an NCO skill',
    parameters: [
      {
        name: 'skill',
        type: 'string',
        description: 'Skill name',
        required: true,
      },
      {
        name: 'input',
        type: 'string',
        description: 'Input for the skill',
        required: true,
      },
    ],
    requiredPermission: 'canExecuteSkills',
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
    requiredPermission: 'canExecuteSkills',
  },
  // Terminal Tools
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
      {
        name: 'timeout',
        type: 'number',
        description: 'Timeout in ms',
        required: false,
        default: 30000,
      },
    ],
    requiredPermission: 'canExecuteTerminal',
  },
  // Search Tools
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
    requiredPermission: 'canReadFiles',
  },
  {
    name: 'searchContent',
    category: 'search',
    description: 'Search for content in files',
    parameters: [
      {
        name: 'query',
        type: 'string',
        description: 'Search query (regex)',
        required: true,
      },
      {
        name: 'path',
        type: 'string',
        description: 'Base path to search',
        required: false,
      },
      {
        name: 'fileTypes',
        type: 'array',
        description: 'File extensions to include',
        required: false,
      },
    ],
    requiredPermission: 'canReadFiles',
  },
  // API Tools
  {
    name: 'callNCOAPI',
    category: 'api',
    description: 'Call NCO Gateway API',
    parameters: [
      {
        name: 'endpoint',
        type: 'string',
        description: 'API endpoint',
        required: true,
      },
      {
        name: 'method',
        type: 'string',
        description: 'HTTP method',
        required: false,
        default: 'GET',
      },
      {
        name: 'body',
        type: 'object',
        description: 'Request body',
        required: false,
      },
    ],
    requiredPermission: 'canExecuteMCP',
  },
];

// ============================================================================
// AI Orchestrator Class
// ============================================================================

class AIOrchestrator {
  private agents: Map<AIProvider, AIAgent> = new Map();
  private currentTask: OrchestratorTask | null = null;
  private toolCallHistory: ToolCall[] = [];

  constructor() {
    this.initializeAgents();
  }

  private initializeAgents(): void {
    const providers: AIProvider[] = [
      'gemini',
      'gemini-api',
      'codex',
      'ollama',
      'claude-code',
      'copilot',
      'cursor-agent',
      'aider',
      'opencode',
    ];

    for (const id of providers) {
      const role = AI_ROLE_ASSIGNMENTS[id];
      let permissions: AIPermissions;

      if (role === 'commander') {
        permissions = { ...COMMANDER_PERMISSIONS };
      } else if (role === 'supervisor') {
        permissions = { ...SUPERVISOR_PERMISSIONS };
      } else {
        permissions = { ...DEFAULT_PERMISSIONS };
      }

      this.agents.set(id, {
        id,
        name: this.getAgentName(id),
        role,
        capabilities: AI_CAPABILITIES[id],
        permissions,
        status: 'idle',
      });
    }
  }

  private getAgentName(id: AIProvider): string {
    const names: Record<AIProvider, string> = {
      gemini: 'Gemini Pro (Supervisor)',
      'gemini-api': 'Gemini API (Supervisor)',
      codex: 'OpenAI Codex',
      ollama: 'Ollama Local',
      'claude-code': 'Claude Code (Commander)',
      copilot: 'GitHub Copilot',
      'cursor-agent': 'Cursor Agent',
      aider: 'Aider (Refactoring Specialist)',
      opencode: 'OpenCode (Supervisor)',
    };
    return names[id] || id;
  }

  // Get all agents
  getAgents(): AIAgent[] {
    return Array.from(this.agents.values());
  }

  // Get agent by ID
  getAgent(id: AIProvider): AIAgent | undefined {
    return this.agents.get(id);
  }

  // Get commander
  getCommander(): AIAgent | undefined {
    return Array.from(this.agents.values()).find((a) => a.role === 'commander');
  }

  // Get supervisor
  getSupervisor(): AIAgent | undefined {
    return Array.from(this.agents.values()).find((a) => a.role === 'supervisor');
  }

  // Get workers
  getWorkers(): AIAgent[] {
    return Array.from(this.agents.values()).filter((a) => a.role === 'worker');
  }

  // Update agent status
  updateAgentStatus(id: AIProvider, status: AIAgent['status'], task?: string): void {
    const agent = this.agents.get(id);
    if (agent) {
      agent.status = status;
      agent.currentTask = task;
    }
  }

  // Check if agent can use tool
  canUseTool(agentId: AIProvider, tool: Tool): boolean {
    const agent = this.agents.get(agentId);
    if (!agent) return false;

    // Check capability
    if (!agent.capabilities.includes(tool.category)) return false;

    // Check permission
    return agent.permissions[tool.requiredPermission] === true;
  }

  // Get available tools for agent
  getAvailableTools(agentId: AIProvider): Tool[] {
    return AVAILABLE_TOOLS.filter((tool) => this.canUseTool(agentId, tool));
  }

  // Create orchestration task
  createTask(prompt: string, mode: CollaborationMode, selectedAIs: AIProvider[]): OrchestratorTask {
    const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Assign roles based on mode
    let commander: AIProvider | undefined;
    let supervisor: AIProvider | undefined;
    const workers: AIProvider[] = [];

    if (mode === 'parallel' || mode === 'discussion' || mode === 'consensus') {
      commander =
        selectedAIs.find((ai) => AI_ROLE_ASSIGNMENTS[ai] === 'commander') || DEFAULT_COMMANDER;
      supervisor =
        selectedAIs.find((ai) => AI_ROLE_ASSIGNMENTS[ai] === 'supervisor') || DEFAULT_SUPERVISOR;
      workers.push(...selectedAIs.filter((ai) => ai !== commander && ai !== supervisor));
    } else {
      workers.push(...selectedAIs);
    }

    const task: OrchestratorTask = {
      id,
      prompt,
      mode,
      commander,
      supervisor,
      workers,
      status: 'planning',
      subtasks: [],
      results: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.currentTask = task;
    return task;
  }

  // Generate workflow for task
  generateWorkflow(task: OrchestratorTask): WorkflowStep[] {
    const steps: WorkflowStep[] = [];

    switch (task.mode) {
      case 'parallel':
        // 1. Commander analyzes and plans
        steps.push({
          id: 'analyze',
          type: 'analyze',
          assignedTo: task.commander || DEFAULT_COMMANDER,
          input: task.prompt,
          tools: ['searchFiles', 'searchContent', 'listSkills'],
        });
        // 2. Supervisor distributes tasks
        steps.push({
          id: 'plan',
          type: 'plan',
          assignedTo: task.supervisor || DEFAULT_SUPERVISOR,
          input: 'Create task distribution plan',
          dependsOn: ['analyze'],
        });
        // 3. Workers execute in parallel
        for (const worker of task.workers) {
          steps.push({
            id: `execute_${worker}`,
            type: 'execute',
            assignedTo: worker,
            input: 'Execute assigned subtask',
            tools: this.getAvailableTools(worker).map((t) => t.name),
            dependsOn: ['plan'],
          });
        }
        // 4. Supervisor reviews and synthesizes
        steps.push({
          id: 'synthesize',
          type: 'synthesize',
          assignedTo: task.supervisor || DEFAULT_SUPERVISOR,
          input: 'Synthesize all worker results',
          dependsOn: task.workers.map((w) => `execute_${w}`),
        });
        break;

      case 'discussion':
        // Round-robin discussion with supervisor moderation
        steps.push({
          id: 'analyze',
          type: 'analyze',
          assignedTo: task.supervisor || DEFAULT_SUPERVISOR,
          input: task.prompt,
        });
        for (let round = 0; round < 3; round++) {
          for (const worker of task.workers) {
            steps.push({
              id: `discuss_${round}_${worker}`,
              type: 'execute',
              assignedTo: worker,
              input: `Round ${round + 1} discussion`,
              dependsOn:
                round === 0
                  ? ['analyze']
                  : [`discuss_${round - 1}_${task.workers[task.workers.length - 1]}`],
            });
          }
        }
        steps.push({
          id: 'review',
          type: 'review',
          assignedTo: task.supervisor || DEFAULT_SUPERVISOR,
          input: 'Analyze discussion quality and extract conclusions',
          dependsOn: [`discuss_2_${task.workers[task.workers.length - 1]}`],
        });
        break;

      case 'consensus':
        // Discussion + voting
        steps.push({
          id: 'analyze',
          type: 'analyze',
          assignedTo: task.commander || DEFAULT_COMMANDER,
          input: task.prompt,
        });
        steps.push({
          id: 'plan',
          type: 'plan',
          assignedTo: task.supervisor || DEFAULT_SUPERVISOR,
          input: 'Create proposal for voting',
          dependsOn: ['analyze'],
        });
        for (const worker of [...task.workers, task.supervisor!]) {
          steps.push({
            id: `vote_${worker}`,
            type: 'execute',
            assignedTo: worker,
            input: 'Vote on proposal',
            dependsOn: ['plan'],
          });
        }
        steps.push({
          id: 'synthesize',
          type: 'synthesize',
          assignedTo: task.commander || DEFAULT_COMMANDER,
          input: 'Finalize consensus decision',
          dependsOn: [...task.workers, task.supervisor!].map((w) => `vote_${w}`),
        });
        break;

      default:
        // Individual mode - simple execution
        steps.push({
          id: 'execute',
          type: 'execute',
          assignedTo: task.workers[0] || 'gemini',
          input: task.prompt,
          tools: this.getAvailableTools(task.workers[0] || 'gemini').map((t) => t.name),
        });
    }

    return steps;
  }

  // Record tool call
  recordToolCall(call: ToolCall): void {
    this.toolCallHistory.push(call);
  }

  // Get tool call history
  getToolCallHistory(): ToolCall[] {
    return this.toolCallHistory;
  }

  // Generate system prompt for AI with tools
  generateSystemPrompt(agentId: AIProvider, task: OrchestratorTask): string {
    const agent = this.agents.get(agentId);
    if (!agent) return '';

    const tools = this.getAvailableTools(agentId);
    const toolDescriptions = tools
      .map(
        (t) =>
          `- ${t.name}: ${t.description}\n  Parameters: ${t.parameters.map((p) => `${p.name}(${p.type}${p.required ? ', required' : ''})`).join(', ')}`
      )
      .join('\n');

    return `[NCO AI Orchestrator System]
당신은 NCO 시스템의 ${agent.name} AI 에이전트입니다.

## 역할: ${agent.role.toUpperCase()}
${
  agent.role === 'commander'
    ? '- 전체 작업 지휘 및 최종 결정권'
    : agent.role === 'supervisor'
      ? '- 작업 감독 및 품질 관리, 결과 종합'
      : agent.role === 'worker'
        ? '- 할당된 작업 실행 및 보고'
        : '- 분석 및 검토 담당'
}

## 현재 모드: ${task.mode.toUpperCase()}
${task.commander ? `Commander: ${task.commander}` : ''}
${task.supervisor ? `Supervisor: ${task.supervisor}` : ''}
Workers: ${task.workers.join(', ')}

## 사용 가능한 도구
${toolDescriptions}

## 도구 사용 방법
도구를 사용하려면 다음 형식으로 요청하세요:
\`\`\`tool
{
  "tool": "도구이름",
  "parameters": {
    "param1": "value1"
  }
}
\`\`\`

## 권한
- MCP 실행: ${agent.permissions.canExecuteMCP ? '✅' : '❌'}
- 스킬 실행: ${agent.permissions.canExecuteSkills ? '✅' : '❌'}
- 파일 읽기: ${agent.permissions.canReadFiles ? '✅' : '❌'}
- 파일 쓰기: ${agent.permissions.canWriteFiles ? '✅' : '❌'}
- 터미널 실행: ${agent.permissions.canExecuteTerminal ? '✅' : '❌'}
- 작업 위임: ${agent.permissions.canDelegateToOthers ? '✅' : '❌'}

## 지침
1. 도구를 적극적으로 활용하여 정확한 정보를 제공하세요.
2. 다른 AI들과 협력하여 최상의 결과를 도출하세요.
3. ${agent.role === 'commander' || agent.role === 'supervisor' ? '하위 에이전트들의 작업을 조율하고 품질을 관리하세요.' : '상위 에이전트의 지시에 따라 할당된 작업을 완수하세요.'}
4. 한국어로 응답하세요.`;
  }

  // Parse tool calls from AI response
  parseToolCalls(response: string): ToolCall[] {
    const toolCallPattern = /```tool\s*([\s\S]*?)```/g;
    const calls: ToolCall[] = [];
    let match;

    while ((match = toolCallPattern.exec(response)) !== null) {
      try {
        const parsed = JSON.parse(match[1]);
        const tool = AVAILABLE_TOOLS.find((t) => t.name === parsed.tool);
        if (tool) {
          calls.push({
            id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            tool: parsed.tool,
            category: tool.category,
            parameters: parsed.parameters || {},
            calledBy: 'gemini', // Will be set by caller
            timestamp: Date.now(),
          });
        }
      } catch {
        // Invalid JSON, skip
      }
    }

    return calls;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let orchestratorInstance: AIOrchestrator | null = null;

export function getAIOrchestrator(): AIOrchestrator {
  if (!orchestratorInstance) {
    orchestratorInstance = new AIOrchestrator();
  }
  return orchestratorInstance;
}

export default AIOrchestrator;
