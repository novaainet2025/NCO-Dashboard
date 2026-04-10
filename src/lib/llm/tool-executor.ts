/**
 * NCO Dashboard Tool Executor
 *
 * Layer 4: 함수 호출 및 MCP 통합
 *
 * Features:
 * - 도구 레지스트리 및 스키마 검증
 * - 도구 호출 파싱 및 실행
 * - MCP 서버 통합
 * - 결과 포맷팅 및 에러 처리
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

import type { AIProvider } from '@/types/ai-provider';
import { domainEventBus } from '../domain/event-bus';

// ============================================
// Types
// ============================================

export type ToolCategory =
  | 'code_analysis'
  | 'code_generation'
  | 'file_operations'
  | 'web_search'
  | 'data_processing'
  | 'system_operations'
  | 'mcp'
  | 'skill';

export type ToolProvider = 'native' | 'mcp' | 'skill' | 'custom';

export interface JSONSchema {
  type: string;
  properties?: Record<string, JSONSchema & { description?: string }>;
  required?: string[];
  items?: JSONSchema;
  enum?: string[];
  description?: string;
  default?: unknown;
}

export interface ToolSchema {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  provider: ToolProvider;
  mcpServer?: string;
  inputSchema: JSONSchema;
  outputSchema?: JSONSchema;
  requiredCapabilities?: string[];
  requiredPermissions?: string[];
  timeout: number;
  retryable: boolean;
  costEstimate?: number;
  examples?: Array<{ input: Record<string, unknown>; output: unknown }>;
}

export interface ToolCall {
  id: string;
  tool: string;
  category?: ToolCategory;
  parameters: Record<string, unknown>;
  calledBy?: AIProvider;
  timestamp: number;
  executionTime?: number;
  status?: 'pending' | 'executing' | 'completed' | 'failed';
}

export interface ToolResult {
  callId: string;
  toolName: string;
  success: boolean;
  result?: unknown;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  executionTime: number;
  metadata?: Record<string, unknown>;
}

export interface MCPServer {
  serverId: string;
  name: string;
  url: string;
  tools: ToolSchema[];
  status: 'connected' | 'disconnected' | 'error';
  lastChecked: number;
  capabilities?: string[];
}

export interface ToolExecutionOptions {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  validation?: boolean;
  logging?: boolean;
  provider?: AIProvider;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// ============================================
// Built-in Tools Registry
// ============================================

const BUILTIN_TOOLS: ToolSchema[] = [
  {
    id: 'read_file',
    name: 'read_file',
    description: 'Read contents of a file',
    category: 'file_operations',
    provider: 'native',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path to read' },
        encoding: { type: 'string', description: 'File encoding', default: 'utf-8' },
      },
      required: ['path'],
    },
    timeout: 5000,
    retryable: true,
  },
  {
    id: 'write_file',
    name: 'write_file',
    description: 'Write contents to a file',
    category: 'file_operations',
    provider: 'native',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path to write' },
        content: { type: 'string', description: 'Content to write' },
      },
      required: ['path', 'content'],
    },
    timeout: 5000,
    retryable: false,
    requiredPermissions: ['file:write'],
  },
  {
    id: 'search_code',
    name: 'search_code',
    description: 'Search for patterns in code',
    category: 'code_analysis',
    provider: 'native',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Search pattern (regex)' },
        path: { type: 'string', description: 'Directory to search' },
        fileTypes: { type: 'array', items: { type: 'string' }, description: 'File extensions to include' },
      },
      required: ['pattern'],
    },
    timeout: 30000,
    retryable: true,
  },
  {
    id: 'execute_command',
    name: 'execute_command',
    description: 'Execute a shell command',
    category: 'system_operations',
    provider: 'native',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command to execute' },
        cwd: { type: 'string', description: 'Working directory' },
        timeout: { type: 'number', description: 'Timeout in ms' },
      },
      required: ['command'],
    },
    timeout: 60000,
    retryable: false,
    requiredPermissions: ['system:execute'],
  },
];

// ============================================
// Tool Parser
// ============================================

class ToolParser {
  /**
   * Parse tool calls from AI response
   * Supports multiple formats: JSON, XML-style, function call
   */
  parse(response: string): ToolCall[] {
    const calls: ToolCall[] = [];

    // Try JSON format first
    const jsonCalls = this.parseJSON(response);
    if (jsonCalls.length > 0) {
      return jsonCalls;
    }

    // Try XML-style format (Claude)
    const xmlCalls = this.parseXML(response);
    if (xmlCalls.length > 0) {
      return xmlCalls;
    }

    // Try function call format
    const funcCalls = this.parseFunctionCall(response);
    return funcCalls;
  }

  private parseJSON(response: string): ToolCall[] {
    const calls: ToolCall[] = [];

    // Match JSON objects with tool_call or function_call
    const jsonPattern = /\{[\s\S]*?"(?:tool_call|function_call|name)"[\s\S]*?\}/g;
    const matches = response.match(jsonPattern) || [];

    for (const match of matches) {
      try {
        const parsed = JSON.parse(match);
        const toolName = parsed.tool_call?.name || parsed.function_call?.name || parsed.name;
        const parameters = parsed.tool_call?.arguments || parsed.function_call?.arguments || parsed.parameters || {};

        if (toolName) {
          calls.push({
            id: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            tool: toolName,
            parameters: typeof parameters === 'string' ? JSON.parse(parameters) : parameters,
            timestamp: Date.now(),
            status: 'pending',
          });
        }
      } catch {
        // Invalid JSON, skip
      }
    }

    return calls;
  }

  private parseXML(response: string): ToolCall[] {
    const calls: ToolCall[] = [];

    // Match XML-style tool calls
    const xmlPattern = /<tool_call>\s*<name>([^<]+)<\/name>\s*<parameters>([\s\S]*?)<\/parameters>\s*<\/tool_call>/g;
    let match;

    while ((match = xmlPattern.exec(response)) !== null) {
      const toolName = match[1].trim();
      const paramsStr = match[2].trim();

      try {
        const parameters = JSON.parse(paramsStr);
        calls.push({
          id: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          tool: toolName,
          parameters,
          timestamp: Date.now(),
          status: 'pending',
        });
      } catch {
        // Try parsing as XML parameters
        const params: Record<string, string> = {};
        const paramPattern = /<(\w+)>([^<]*)<\/\1>/g;
        let paramMatch;

        while ((paramMatch = paramPattern.exec(paramsStr)) !== null) {
          params[paramMatch[1]] = paramMatch[2];
        }

        if (Object.keys(params).length > 0) {
          calls.push({
            id: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            tool: toolName,
            parameters: params,
            timestamp: Date.now(),
            status: 'pending',
          });
        }
      }
    }

    return calls;
  }

  private parseFunctionCall(response: string): ToolCall[] {
    const calls: ToolCall[] = [];

    // Match function-style calls: tool_name(params)
    const funcPattern = /(\w+)\s*\(\s*(\{[\s\S]*?\})\s*\)/g;
    let match;

    while ((match = funcPattern.exec(response)) !== null) {
      const toolName = match[1];
      const paramsStr = match[2];

      try {
        const parameters = JSON.parse(paramsStr);
        calls.push({
          id: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          tool: toolName,
          parameters,
          timestamp: Date.now(),
          status: 'pending',
        });
      } catch {
        // Invalid params, skip
      }
    }

    return calls;
  }
}

// ============================================
// Tool Executor Implementation
// ============================================

class ToolExecutor {
  private static instance: ToolExecutor;
  private tools: Map<string, ToolSchema>;
  private mcpServers: Map<string, MCPServer>;
  private toolParser: ToolParser;
  private executionHistory: ToolResult[];
  private maxHistorySize = 100;

  private constructor() {
    this.tools = new Map();
    this.mcpServers = new Map();
    this.toolParser = new ToolParser();
    this.executionHistory = [];

    // Register built-in tools
    for (const tool of BUILTIN_TOOLS) {
      this.registerTool(tool);
    }
  }

  static getInstance(): ToolExecutor {
    if (!ToolExecutor.instance) {
      ToolExecutor.instance = new ToolExecutor();
    }
    return ToolExecutor.instance;
  }

  // ============================================
  // Tool Registry
  // ============================================

  /**
   * Register a tool
   */
  registerTool(schema: ToolSchema): void {
    this.tools.set(schema.name, schema);
  }

  /**
   * Unregister a tool
   */
  unregisterTool(name: string): void {
    this.tools.delete(name);
  }

  /**
   * Get tool by name
   */
  getTool(name: string): ToolSchema | null {
    return this.tools.get(name) ?? null;
  }

  /**
   * List all tools
   */
  listTools(category?: ToolCategory, provider?: ToolProvider): ToolSchema[] {
    let tools = Array.from(this.tools.values());

    if (category) {
      tools = tools.filter((t) => t.category === category);
    }

    if (provider) {
      tools = tools.filter((t) => t.provider === provider);
    }

    return tools;
  }

  /**
   * Get tools for AI (formatted for system prompt)
   */
  getToolsForPrompt(): string {
    const tools = this.listTools();
    return tools
      .map(
        (t) =>
          `- ${t.name}: ${t.description}\n  Parameters: ${JSON.stringify(t.inputSchema.properties || {}, null, 2)}`
      )
      .join('\n\n');
  }

  // ============================================
  // MCP Server Management
  // ============================================

  /**
   * Register MCP server
   */
  async registerMCPServer(server: Omit<MCPServer, 'status' | 'lastChecked'>): Promise<void> {
    const mcpServer: MCPServer = {
      ...server,
      status: 'disconnected',
      lastChecked: Date.now(),
    };

    this.mcpServers.set(server.serverId, mcpServer);

    // Register MCP tools
    for (const tool of server.tools) {
      this.registerTool({
        ...tool,
        provider: 'mcp',
        mcpServer: server.serverId,
      });
    }

    // Try to connect
    await this.connectMCPServer(server.serverId);
  }

  /**
   * Connect to MCP server
   */
  async connectMCPServer(serverId: string): Promise<boolean> {
    const server = this.mcpServers.get(serverId);
    if (!server) return false;

    try {
      // Ping server
      const response = await fetch(`${server.url}/ping`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        server.status = 'connected';
        server.lastChecked = Date.now();

        domainEventBus.publish({
          type: 'mcp.server.connected',
          source: 'tool-executor',
          payload: { serverId, serverName: server.name },
        });

        return true;
      }
    } catch {
      server.status = 'error';
      server.lastChecked = Date.now();
    }

    return false;
  }

  /**
   * Disconnect MCP server
   */
  disconnectMCPServer(serverId: string): void {
    const server = this.mcpServers.get(serverId);
    if (!server) return;

    server.status = 'disconnected';

    // Remove MCP tools
    for (const tool of server.tools) {
      this.unregisterTool(tool.name);
    }

    this.mcpServers.delete(serverId);
  }

  /**
   * Get MCP server status
   */
  getMCPServerStatus(serverId: string): MCPServer | null {
    return this.mcpServers.get(serverId) ?? null;
  }

  // ============================================
  // Validation
  // ============================================

  /**
   * Validate tool call
   */
  validateToolCall(call: ToolCall): ValidationResult {
    const errors: string[] = [];

    const tool = this.getTool(call.tool);
    if (!tool) {
      errors.push(`Tool not found: ${call.tool}`);
      return { valid: false, errors };
    }

    return this.validateParameters(call.tool, call.parameters);
  }

  /**
   * Validate parameters against schema
   */
  validateParameters(toolName: string, parameters: Record<string, unknown>): ValidationResult {
    const errors: string[] = [];
    const tool = this.getTool(toolName);

    if (!tool) {
      errors.push(`Tool not found: ${toolName}`);
      return { valid: false, errors };
    }

    const schema = tool.inputSchema;

    // Check required fields
    if (schema.required) {
      for (const field of schema.required) {
        if (!(field in parameters)) {
          errors.push(`Missing required parameter: ${field}`);
        }
      }
    }

    // Check types (basic validation)
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in parameters) {
          const value = parameters[key];
          const expectedType = propSchema.type;

          if (expectedType === 'string' && typeof value !== 'string') {
            errors.push(`Parameter ${key} should be string`);
          } else if (expectedType === 'number' && typeof value !== 'number') {
            errors.push(`Parameter ${key} should be number`);
          } else if (expectedType === 'boolean' && typeof value !== 'boolean') {
            errors.push(`Parameter ${key} should be boolean`);
          } else if (expectedType === 'array' && !Array.isArray(value)) {
            errors.push(`Parameter ${key} should be array`);
          } else if (expectedType === 'object' && typeof value !== 'object') {
            errors.push(`Parameter ${key} should be object`);
          }

          // Check enum
          if (propSchema.enum && !propSchema.enum.includes(value as string)) {
            errors.push(`Parameter ${key} must be one of: ${propSchema.enum.join(', ')}`);
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  // ============================================
  // Execution
  // ============================================

  /**
   * Execute a tool call
   */
  async executeTool(call: ToolCall, options: ToolExecutionOptions = {}): Promise<ToolResult> {
    const tool = this.getTool(call.tool);
    if (!tool) {
      return {
        callId: call.id,
        toolName: call.tool,
        success: false,
        error: { code: 'TOOL_NOT_FOUND', message: `Tool not found: ${call.tool}` },
        executionTime: 0,
      };
    }

    // Validate if enabled
    if (options.validation !== false) {
      const validation = this.validateToolCall(call);
      if (!validation.valid) {
        return {
          callId: call.id,
          toolName: call.tool,
          success: false,
          error: { code: 'VALIDATION_ERROR', message: validation.errors.join('; ') },
          executionTime: 0,
        };
      }
    }

    const startTime = performance.now();
    call.status = 'executing';

    try {
      let result: unknown;
      const timeout = options.timeout ?? tool.timeout;

      switch (tool.provider) {
        case 'native':
          result = await this.executeNativeTool(tool, call.parameters, timeout);
          break;
        case 'mcp':
          result = await this.executeMCPTool(tool, call.parameters, timeout);
          break;
        case 'skill':
          result = await this.executeSkillTool(tool, call.parameters, timeout);
          break;
        case 'custom':
          result = await this.executeCustomTool(tool, call.parameters, timeout);
          break;
      }

      const executionTime = performance.now() - startTime;
      call.status = 'completed';
      call.executionTime = executionTime;

      const toolResult: ToolResult = {
        callId: call.id,
        toolName: call.tool,
        success: true,
        result,
        executionTime,
        metadata: { provider: options.provider },
      };

      this.recordExecution(toolResult);

      domainEventBus.publish({
        type: 'tool.execution.completed',
        source: 'tool-executor',
        payload: {
          toolName: call.tool,
          callId: call.id,
          success: true,
          executionTime,
        },
      });

      return toolResult;
    } catch (error) {
      const executionTime = performance.now() - startTime;
      call.status = 'failed';
      call.executionTime = executionTime;

      const toolResult: ToolResult = {
        callId: call.id,
        toolName: call.tool,
        success: false,
        error: {
          code: 'EXECUTION_ERROR',
          message: error instanceof Error ? error.message : String(error),
          details: error,
        },
        executionTime,
      };

      this.recordExecution(toolResult);

      domainEventBus.publish({
        type: 'tool.execution.failed',
        source: 'tool-executor',
        payload: {
          toolName: call.tool,
          callId: call.id,
          error: toolResult.error,
          executionTime,
        },
      });

      return toolResult;
    }
  }

  /**
   * Execute with retry
   */
  async executeToolWithRetry(call: ToolCall, options: ToolExecutionOptions = {}): Promise<ToolResult> {
    const maxRetries = options.retries ?? 3;
    const retryDelay = options.retryDelay ?? 1000;
    const tool = this.getTool(call.tool);

    if (!tool?.retryable) {
      return this.executeTool(call, options);
    }

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const result = await this.executeTool(call, options);

      if (result.success) {
        return result;
      }

      if (attempt < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay * (attempt + 1)));
      }
    }

    return {
      callId: call.id,
      toolName: call.tool,
      success: false,
      error: { code: 'MAX_RETRIES', message: 'Max retries exceeded' },
      executionTime: 0,
    };
  }

  // ============================================
  // Tool Type Executors
  // ============================================

  private async executeNativeTool(
    tool: ToolSchema,
    params: Record<string, unknown>,
    timeout: number
  ): Promise<unknown> {
    // Native tools are executed locally
    // This is a placeholder - actual implementation would depend on the tool
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      switch (tool.name) {
        case 'read_file':
          // Simulated file read
          return { content: `File content for ${params.path}`, encoding: params.encoding || 'utf-8' };

        case 'write_file':
          // Simulated file write
          return { success: true, path: params.path, bytesWritten: String(params.content).length };

        case 'search_code':
          // Simulated code search
          return { matches: [], pattern: params.pattern, path: params.path };

        case 'execute_command':
          // Simulated command execution - in production this would actually run the command
          return { stdout: `Executed: ${params.command}`, stderr: '', exitCode: 0 };

        default:
          throw new Error(`Unknown native tool: ${tool.name}`);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async executeMCPTool(
    tool: ToolSchema,
    params: Record<string, unknown>,
    timeout: number
  ): Promise<unknown> {
    if (!tool.mcpServer) {
      throw new Error('MCP server not specified');
    }

    const server = this.mcpServers.get(tool.mcpServer);
    if (!server || server.status !== 'connected') {
      throw new Error(`MCP server not available: ${tool.mcpServer}`);
    }

    const response = await fetch(`${server.url}/tools/${tool.name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeout),
    });

    if (!response.ok) {
      throw new Error(`MCP tool execution failed: ${response.status}`);
    }

    return response.json();
  }

  private async executeSkillTool(
    tool: ToolSchema,
    params: Record<string, unknown>,
    timeout: number
  ): Promise<unknown> {
    // Skill tools are NCO skills
    const response = await fetch(`/api/skills/${tool.name}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeout),
    });

    if (!response.ok) {
      throw new Error(`Skill execution failed: ${response.status}`);
    }

    return response.json();
  }

  private async executeCustomTool(
    tool: ToolSchema,
    params: Record<string, unknown>,
    _timeout: number
  ): Promise<unknown> {
    // Custom tools need a custom handler registered
    throw new Error(`Custom tool handler not implemented: ${tool.name}`);
  }

  // ============================================
  // Parsing & Formatting
  // ============================================

  /**
   * Parse tool calls from AI response
   */
  parseToolCalls(response: string): ToolCall[] {
    return this.toolParser.parse(response);
  }

  /**
   * Format tool result for AI
   */
  formatToolResult(result: ToolResult): string {
    if (result.success) {
      return `<tool_result tool="${result.toolName}" status="success">
${JSON.stringify(result.result, null, 2)}
</tool_result>`;
    } else {
      return `<tool_result tool="${result.toolName}" status="error">
Error: ${result.error?.message}
Code: ${result.error?.code}
</tool_result>`;
    }
  }

  // ============================================
  // History & Metrics
  // ============================================

  private recordExecution(result: ToolResult): void {
    this.executionHistory.push(result);

    // Trim history
    if (this.executionHistory.length > this.maxHistorySize) {
      this.executionHistory = this.executionHistory.slice(-this.maxHistorySize);
    }
  }

  /**
   * Get execution history
   */
  getExecutionHistory(limit?: number): ToolResult[] {
    if (limit) {
      return this.executionHistory.slice(-limit);
    }
    return [...this.executionHistory];
  }

  /**
   * Get execution metrics
   */
  getMetrics(): {
    totalExecutions: number;
    successRate: number;
    avgExecutionTime: number;
    byTool: Record<string, { count: number; successRate: number }>;
  } {
    const history = this.executionHistory;
    if (history.length === 0) {
      return { totalExecutions: 0, successRate: 0, avgExecutionTime: 0, byTool: {} };
    }

    const successful = history.filter((r) => r.success).length;
    const totalTime = history.reduce((sum, r) => sum + r.executionTime, 0);

    const byTool: Record<string, { count: number; successRate: number }> = {};
    for (const result of history) {
      if (!byTool[result.toolName]) {
        byTool[result.toolName] = { count: 0, successRate: 0 };
      }
      byTool[result.toolName].count++;
    }

    for (const toolName of Object.keys(byTool)) {
      const toolResults = history.filter((r) => r.toolName === toolName);
      const toolSuccessful = toolResults.filter((r) => r.success).length;
      byTool[toolName].successRate = (toolSuccessful / toolResults.length) * 100;
    }

    return {
      totalExecutions: history.length,
      successRate: (successful / history.length) * 100,
      avgExecutionTime: totalTime / history.length,
      byTool,
    };
  }
}

// ============================================
// Singleton Export
// ============================================

export const toolExecutor = ToolExecutor.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const registerTool = toolExecutor.registerTool.bind(toolExecutor);
export const getTool = toolExecutor.getTool.bind(toolExecutor);
export const listTools = toolExecutor.listTools.bind(toolExecutor);
export const executeTool = toolExecutor.executeTool.bind(toolExecutor);
export const executeToolWithRetry = toolExecutor.executeToolWithRetry.bind(toolExecutor);
export const parseToolCalls = toolExecutor.parseToolCalls.bind(toolExecutor);
export const formatToolResult = toolExecutor.formatToolResult.bind(toolExecutor);
export const registerMCPServer = toolExecutor.registerMCPServer.bind(toolExecutor);

// Export class for testing
export { ToolExecutor, ToolParser };
