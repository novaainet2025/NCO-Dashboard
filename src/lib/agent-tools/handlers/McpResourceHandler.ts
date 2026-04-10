/**
 * MCP Resource Handler
 *
 * Bridges the agent tool system to the MCP Hub for reading MCP server resources.
 * Design Reference: docs/02-design/cline-nco-integration-design.md Section 4.8
 */

import type { ToolHandler, ToolResult, ToolContext, ApprovalLevel } from '../../agent-loop/types';

export const McpResourceHandler: ToolHandler = {
  name: 'access_mcp_resource',
  description: 'Read a resource from an MCP server. Returns the resource content as text.',
  inputSchema: {
    type: 'object',
    properties: {
      server_name: { type: 'string', description: 'Name of the MCP server providing the resource' },
      uri: { type: 'string', description: 'URI of the resource to read' },
    },
    required: ['server_name', 'uri'],
  },

  requiresApproval: (_input: Record<string, unknown>, _level: ApprovalLevel): boolean => {
    return false; // Read-only operation, never requires approval
  },

  execute: async (input: Record<string, unknown>, context: ToolContext): Promise<ToolResult> => {
    const serverName = input.server_name as string;
    const uri = input.uri as string;

    const mcpHub = (context as unknown as Record<string, unknown>).mcpHub as
      | { readResource: (server: string, uri: string) => Promise<{ uri: string; mimeType: string; content: string }> }
      | undefined;

    if (!mcpHub) {
      return { success: false, output: 'Error: MCP Hub not available. No MCP servers are configured.' };
    }

    try {
      const resource = await mcpHub.readResource(serverName, uri);
      return {
        success: true,
        output: resource.content,
        metadata: { durationMs: Date.now() },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, output: `Error reading MCP resource "${uri}" from "${serverName}": ${message}` };
    }
  },
};
