/**
 * AI Tool Executor - Execute tools on behalf of chat AIs
 * Provides MCP, Skill, File, Terminal, Search capabilities
 */

import type { ToolCall, ToolResult, ToolCategory } from './ai-orchestrator';
import type { AIProvider } from './nco-client';
import { getAIOrchestrator, AVAILABLE_TOOLS } from './ai-orchestrator';

// ============================================================================
// Tool Execution Functions
// ============================================================================

async function executeFileRead(params: { path: string; encoding?: string }): Promise<unknown> {
  const response = await fetch(`/api/file-tree/read?path=${encodeURIComponent(params.path)}`);
  if (!response.ok) throw new Error(`Failed to read file: ${response.statusText}`);
  return response.json();
}

async function executeFileWrite(params: { path: string; content: string }): Promise<unknown> {
  const response = await fetch('/api/file-tree/write', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!response.ok) throw new Error(`Failed to write file: ${response.statusText}`);
  return response.json();
}

async function executeListDirectory(params: {
  path: string;
  recursive?: boolean;
}): Promise<unknown> {
  const url = `/api/file-tree/list?path=${encodeURIComponent(params.path)}${params.recursive ? '&recursive=true' : ''}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to list directory: ${response.statusText}`);
  return response.json();
}

async function executeSearchFiles(params: { pattern: string; path?: string }): Promise<unknown> {
  const basePath = params.path || '/mnt/d/NCO-Dashboard';
  const response = await fetch(
    `/api/file-tree/search?pattern=${encodeURIComponent(params.pattern)}&path=${encodeURIComponent(basePath)}`
  );
  if (!response.ok) throw new Error(`Failed to search files: ${response.statusText}`);
  return response.json();
}

async function executeSearchContent(params: {
  query: string;
  path?: string;
  fileTypes?: string[];
}): Promise<unknown> {
  const basePath = params.path || '/mnt/d/NCO-Dashboard';
  let url = `/api/file-tree/grep?query=${encodeURIComponent(params.query)}&path=${encodeURIComponent(basePath)}`;
  if (params.fileTypes?.length) {
    url += `&types=${params.fileTypes.join(',')}`;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to search content: ${response.statusText}`);
  return response.json();
}

async function executeListMCPs(): Promise<unknown> {
  const response = await fetch('/api/mcps');
  if (!response.ok) throw new Error(`Failed to list MCPs: ${response.statusText}`);
  return response.json();
}

async function executeMCP(params: {
  server: string;
  tool: string;
  args?: Record<string, unknown>;
}): Promise<unknown> {
  const response = await fetch('/api/mcps/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!response.ok) throw new Error(`Failed to execute MCP: ${response.statusText}`);
  return response.json();
}

async function executeListSkills(params: { category?: string }): Promise<unknown> {
  let url = '/api/skills';
  if (params.category) {
    url += `?category=${encodeURIComponent(params.category)}`;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to list skills: ${response.statusText}`);
  return response.json();
}

async function executeSkill(params: { skill: string; input: string }): Promise<unknown> {
  // First get skill content
  const contentResponse = await fetch(`/api/skills/${encodeURIComponent(params.skill)}/content`);
  if (!contentResponse.ok) throw new Error(`Failed to get skill: ${contentResponse.statusText}`);
  const skillContent = await contentResponse.json();

  // Return skill info + execution context
  return {
    skill: params.skill,
    content: skillContent,
    input: params.input,
    executed: true,
    timestamp: Date.now(),
  };
}

async function executeTerminalCommand(params: {
  command: string;
  cwd?: string;
  timeout?: number;
}): Promise<unknown> {
  const response = await fetch('/api/terminal/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      command: params.command,
      cwd: params.cwd || '/mnt/d/NCO-Dashboard',
      timeout: params.timeout || 30000,
    }),
  });
  if (!response.ok) throw new Error(`Failed to execute command: ${response.statusText}`);
  return response.json();
}

async function executeNCOAPI(params: {
  endpoint: string;
  method?: string;
  body?: unknown;
}): Promise<unknown> {
  const response = await fetch(params.endpoint, {
    method: params.method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: params.body ? JSON.stringify(params.body) : undefined,
  });
  if (!response.ok) throw new Error(`API call failed: ${response.statusText}`);
  return response.json();
}

// ============================================================================
// Main Tool Executor
// ============================================================================

export async function executeTool(call: ToolCall, agentId: AIProvider): Promise<ToolResult> {
  const startTime = Date.now();
  const orchestrator = getAIOrchestrator();

  // Find the tool
  const tool = AVAILABLE_TOOLS.find((t) => t.name === call.tool);
  if (!tool) {
    return {
      callId: call.id,
      success: false,
      error: `Unknown tool: ${call.tool}`,
      executionTime: Date.now() - startTime,
    };
  }

  // Check permissions
  if (!orchestrator.canUseTool(agentId, tool)) {
    return {
      callId: call.id,
      success: false,
      error: `Agent ${agentId} does not have permission to use tool: ${call.tool}`,
      executionTime: Date.now() - startTime,
    };
  }

  try {
    let result: unknown;

    switch (call.tool) {
      case 'readFile':
        result = await executeFileRead(call.parameters as { path: string; encoding?: string });
        break;
      case 'writeFile':
        result = await executeFileWrite(call.parameters as { path: string; content: string });
        break;
      case 'listDirectory':
        result = await executeListDirectory(
          call.parameters as { path: string; recursive?: boolean }
        );
        break;
      case 'searchFiles':
        result = await executeSearchFiles(call.parameters as { pattern: string; path?: string });
        break;
      case 'searchContent':
        result = await executeSearchContent(
          call.parameters as {
            query: string;
            path?: string;
            fileTypes?: string[];
          }
        );
        break;
      case 'listMCPs':
        result = await executeListMCPs();
        break;
      case 'executeMCP':
        result = await executeMCP(
          call.parameters as {
            server: string;
            tool: string;
            args?: Record<string, unknown>;
          }
        );
        break;
      case 'listSkills':
        result = await executeListSkills(call.parameters as { category?: string });
        break;
      case 'executeSkill':
        result = await executeSkill(call.parameters as { skill: string; input: string });
        break;
      case 'executeCommand':
        result = await executeTerminalCommand(
          call.parameters as {
            command: string;
            cwd?: string;
            timeout?: number;
          }
        );
        break;
      case 'callNCOAPI':
        result = await executeNCOAPI(
          call.parameters as {
            endpoint: string;
            method?: string;
            body?: unknown;
          }
        );
        break;
      default:
        throw new Error(`Tool not implemented: ${call.tool}`);
    }

    // Record the tool call
    orchestrator.recordToolCall({
      ...call,
      calledBy: agentId,
    });

    return {
      callId: call.id,
      success: true,
      result,
      executionTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      callId: call.id,
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: Date.now() - startTime,
    };
  }
}

// ============================================================================
// Batch Tool Execution
// ============================================================================

export async function executeToolCalls(
  calls: ToolCall[],
  agentId: AIProvider
): Promise<ToolResult[]> {
  return Promise.all(calls.map((call) => executeTool(call, agentId)));
}

// ============================================================================
// Tool Result Formatter
// ============================================================================

export function formatToolResults(results: ToolResult[]): string {
  return results
    .map((r) => {
      if (r.success) {
        const resultStr =
          typeof r.result === 'string' ? r.result : JSON.stringify(r.result, null, 2);
        return `✅ Tool executed successfully (${r.executionTime}ms):\n${resultStr.substring(0, 2000)}${resultStr.length > 2000 ? '...(truncated)' : ''}`;
      } else {
        return `❌ Tool execution failed: ${r.error}`;
      }
    })
    .join('\n\n');
}

// ============================================================================
// Create Enhanced Prompt with Tool Results
// ============================================================================

export function createEnhancedPrompt(originalPrompt: string, toolResults: ToolResult[]): string {
  if (toolResults.length === 0) return originalPrompt;

  const formattedResults = formatToolResults(toolResults);
  return `${originalPrompt}

---
[도구 실행 결과]
${formattedResults}
---

위 도구 실행 결과를 참고하여 답변해주세요.`;
}
