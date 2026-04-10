/**
 * Agent Loop Core Types
 *
 * Cline-style agent loop type definitions for NCO.
 * Design Reference: docs/02-design/cline-nco-integration-design.md Section 1.1
 */

import type { AIProvider } from '../../types/ai-provider';

// ─── Agent Loop States ───
export type AgentLoopStatus =
  | 'idle'
  | 'thinking'
  | 'tool_executing'
  | 'waiting_approval'
  | 'completed'
  | 'error'
  | 'aborted';

export type AgentMode = 'plan' | 'act';

export type ApprovalLevel = 'strict' | 'auto-safe' | 'yolo';

// ─── Agent Configuration ───
export interface AgentConfig {
  provider: AIProvider;
  model?: string;
  mode: AgentMode;
  approvalLevel: ApprovalLevel;
  maxIterations: number;
  maxTokenBudget: number;
  timeoutMs: number;
  workspaceId: string;
  workspacePath: string;
  systemPromptOverride?: string;
  enableCheckpoints: boolean;
  allowedTools?: string[];
}

export const DEFAULT_AGENT_CONFIG: Omit<AgentConfig, 'workspaceId' | 'workspacePath'> = {
  provider: 'claude-code',
  mode: 'act',
  approvalLevel: 'auto-safe',
  maxIterations: 25,
  maxTokenBudget: 200_000,
  timeoutMs: 600_000,
  enableCheckpoints: true,
};

// ─── Agent State ───
export interface AgentState {
  sessionId: string;
  status: AgentLoopStatus;
  mode: AgentMode;
  currentIteration: number;
  totalTokensUsed: number;
  totalCostUsd: number;
  toolExecutions: ToolExecution[];
  filesModified: string[];
  filesRead: string[];
  errors: AgentError[];
  checkpointId?: string;
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
}

// ─── Agent Events (WebSocket Streaming) ───
export type AgentEventType =
  | 'agent:started'
  | 'agent:thinking'
  | 'agent:tool_call'
  | 'agent:tool_result'
  | 'agent:approval_required'
  | 'agent:iteration_complete'
  | 'agent:completed'
  | 'agent:error'
  | 'agent:aborted'
  | 'agent:checkpoint_created'
  | 'agent:context_summarized';

export interface AgentEvent {
  type: AgentEventType;
  sessionId: string;
  timestamp: number;
  data: AgentEventData;
}

export type AgentEventData =
  | AgentThinkingData
  | AgentToolCallData
  | AgentToolResultData
  | AgentApprovalData
  | AgentCompletionData
  | AgentErrorData;

export interface AgentThinkingData {
  chunk: string;
  provider: AIProvider;
  tokenCount?: number;
}

export interface AgentToolCallData {
  toolName: string;
  toolInput: Record<string, unknown>;
  requiresApproval: boolean;
}

export interface AgentToolResultData {
  toolName: string;
  success: boolean;
  output: string;
  durationMs: number;
}

export interface AgentApprovalData {
  toolName: string;
  toolInput: Record<string, unknown>;
  reason: string;
}

export interface AgentCompletionData {
  result: string;
  totalIterations: number;
  totalTokens: number;
  totalCostUsd: number;
  filesModified: string[];
  toolsUsed: string[];
  durationMs: number;
}

export interface AgentErrorData {
  message: string;
  code: string;
  recoverable: boolean;
  iteration: number;
}

// ─── Agent Error ───
export interface AgentError {
  code: 'MAX_ITERATIONS' | 'TOKEN_BUDGET' | 'TIMEOUT' | 'TOOL_FAILED'
      | 'LLM_ERROR' | 'ABORTED' | 'WORKSPACE_VIOLATION';
  message: string;
  timestamp: number;
  iteration: number;
}

// ─── Tool System Types ───
export interface ToolHandler {
  name: string;
  description: string;
  inputSchema: ToolInputSchema;
  requiresApproval: (input: Record<string, unknown>, level: ApprovalLevel) => boolean;
  execute: (input: Record<string, unknown>, context: ToolContext) => Promise<ToolResult>;
}

export interface ToolInputSchema {
  type: 'object';
  properties: Record<string, {
    type: string;
    description: string;
    required?: boolean;
    enum?: string[];
  }>;
  required: string[];
}

export interface ToolContext {
  workspacePath: string;
  workspaceId: string;
  sessionId: string;
  agentState: AgentState;
  fileTracker?: { trackAccess: (path: string, action: 'read' | 'write' | 'patch', content?: string) => void };
  onProgress?: (message: string) => void;
}

export interface ToolResult {
  success: boolean;
  output: string;
  metadata?: {
    filesChanged?: string[];
    bytesWritten?: number;
    exitCode?: number;
    durationMs?: number;
  };
}

export interface ToolExecution {
  id: string;
  toolName: string;
  input: Record<string, unknown>;
  result: ToolResult;
  approved: boolean;
  approvedBy: 'auto' | 'user';
  startedAt: number;
  completedAt: number;
  iteration: number;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: ToolInputSchema;
}

// ─── LLM Message Protocol ───
export interface LLMMessage {
  role: 'user' | 'assistant';
  content: LLMContent[];
}

export type LLMContent =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };

export interface LLMStreamChunk {
  type: 'text_delta' | 'tool_use_start' | 'tool_use_delta' | 'tool_use_end' | 'message_stop';
  text?: string;
  toolUseId?: string;
  toolName?: string;
  inputDelta?: string;
}

// ─── Parsed Response ───
export interface ParsedResponse {
  textBlocks: string[];
  toolCalls: ToolCall[];
  stopReason: 'end_turn' | 'tool_use' | 'max_tokens';
  tokenCount: number;
}

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}
