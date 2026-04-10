/**
 * MCP Tool Handler
 *
 * Bridges the agent tool system to the MCP Hub for executing MCP server tools.
 * Design Reference: docs/02-design/cline-nco-integration-design.md Section 4.7
 */

import type { ToolHandler, ToolResult, ToolContext, ApprovalLevel } from '../../agent-loop/types';

export const McpToolHandler: ToolHandler = {
  name: 'use_mcp_tool',
  description: 'Execute a tool provided by an MCP server. Requires server_name, tool_name, and arguments.',
  inputSchema: {
    type: 'object',
    properties: {
      server_name: { type: 'string', description: 'Name of the MCP server providing the tool' },
      tool_name: { type: 'string', description: 'Name of the tool to execute' },
      arguments: { type: 'string', description: 'JSON string of tool arguments' },
    },
    required: ['server_name', 'tool_name'],
  },

  requiresApproval: (_input: Record<string, unknown>, level: ApprovalLevel): boolean => {
    // In strict/auto-safe mode, MCP tools always require approval
    // In YOLO mode, check server autoApprove list (handled externally)
    return level !== 'yolo';
  },

  execute: async (input: Record<string, unknown>, context: ToolContext): Promise<ToolResult> => {
    const serverName = input.server_name as string;
    const toolName = input.tool_name as string;
    const rawArgs = input.arguments as string | undefined;

    let args: Record<string, unknown> = {};
    if (rawArgs) {
      try {
        args = JSON.parse(rawArgs);
      } catch {
        return { success: false, output: `Error: Invalid JSON arguments: ${rawArgs}` };
      }
    }

    // Access McpHub from ToolContext or ToolRegistry (injected externally)
    const mcpHub = (context as unknown as Record<string, unknown>).mcpHub as
      | { callTool: (server: string, tool: string, args: Record<string, unknown>) => Promise<{ success: boolean; content: Array<{ type: string; text?: string }>; isError?: boolean }> }
      | undefined;

    if (!mcpHub) {
      return { success: false, output: 'Error: MCP Hub not available. No MCP servers are configured.' };
    }

    try {
      const result = await mcpHub.callTool(serverName, toolName, args);

      const outputParts: string[] = [];
      for (const item of result.content) {
        if (item.text) {
          outputParts.push(item.text);
        }
      }

      return {
        success: result.success && !result.isError,
        output: outputParts.join('\n') || (result.success ? 'Tool executed successfully (no output)' : 'Tool execution failed'),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, output: `Error executing MCP tool "${toolName}" on "${serverName}": ${message}` };
    }
  },
};
