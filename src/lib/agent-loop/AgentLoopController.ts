/**
 * Agent Loop Controller
 *
 * Core think → act → observe loop that enables Cline-style autonomous agent execution.
 * Each iteration: call LLM → parse response → execute tools → feed results back.
 * Design Reference: docs/02-design/cline-nco-integration-design.md Section 2.1
 */

import { v4 as uuidv4 } from 'uuid';
import type {
  AgentConfig,
  AgentState,
  AgentEvent,
  AgentEventType,
  AgentCompletionData,
  AgentMode,
  LLMMessage,
  LLMContent,
  LLMStreamChunk,
  ParsedResponse,
  ToolCall,
  ToolResult,
  ToolExecution,
  ToolHandler,
  ToolContext,
  ToolDefinition,
} from './types';
import { AgentStateManager } from './AgentState';
import { StreamResponseParser } from './StreamResponseParser';
import { shouldAutoApprove } from './auto-approve';
import { buildAgentSystemPrompt } from './prompts/system-prompt';
import { ContextManager } from '../agent-context/ContextManager';

// ─── LLM Adapter Interface ───
// Implementations will be provided per-provider (Anthropic, OpenAI, NCO Gateway, etc.)
export interface LLMAdapter {
  createStream(
    messages: LLMMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
  ): AsyncIterable<LLMStreamChunk>;
}

// ─── Tool Registry (simplified inline for Phase 1) ───
export class ToolRegistry {
  private handlers = new Map<string, ToolHandler>();

  register(handler: ToolHandler): void {
    this.handlers.set(handler.name, handler);
  }

  get(name: string): ToolHandler | undefined {
    return this.handlers.get(name);
  }

  getAll(): ToolHandler[] {
    return Array.from(this.handlers.values());
  }

  getAllToolDefinitions(): ToolDefinition[] {
    return this.getAll().map(h => ({
      name: h.name,
      description: h.description,
      inputSchema: h.inputSchema,
    }));
  }

  has(name: string): boolean {
    return this.handlers.has(name);
  }
}

// ─── Event Emitter ───
type EventHandler = (event: AgentEvent) => void;

class AgentEventEmitter {
  private handlers = new Map<AgentEventType, Set<EventHandler>>();
  private allHandlers = new Set<EventHandler>();

  on(type: AgentEventType, handler: EventHandler): () => void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);
    return () => { this.handlers.get(type)?.delete(handler); };
  }

  onAny(handler: EventHandler): () => void {
    this.allHandlers.add(handler);
    return () => { this.allHandlers.delete(handler); };
  }

  emit(event: AgentEvent): void {
    const typeHandlers = this.handlers.get(event.type);
    if (typeHandlers) {
      for (const handler of typeHandlers) handler(event);
    }
    for (const handler of this.allHandlers) handler(event);
  }
}

// ─── Approval Resolver ───
interface PendingApproval {
  executionId: string;
  toolCall: ToolCall;
  resolve: (approved: boolean, reason?: string) => void;
}

// ─── Main Controller ───
export class AgentLoopController {
  private stateManager: AgentStateManager;
  private config: AgentConfig;
  private toolRegistry: ToolRegistry;
  private llmAdapter: LLMAdapter;
  private contextManager: ContextManager;
  private eventEmitter = new AgentEventEmitter();
  private abortController: AbortController | null = null;
  private pendingApproval: PendingApproval | null = null;
  private sessionId: string;

  constructor(
    config: AgentConfig,
    toolRegistry: ToolRegistry,
    llmAdapter: LLMAdapter,
  ) {
    this.sessionId = uuidv4();
    this.config = config;
    this.toolRegistry = toolRegistry;
    this.llmAdapter = llmAdapter;
    this.stateManager = new AgentStateManager(this.sessionId, config);
    this.contextManager = new ContextManager(config.maxTokenBudget);
  }

  // ─── Public API ───

  async start(prompt: string): Promise<AgentCompletionData> {
    this.abortController = new AbortController();
    this.stateManager.setStatus('thinking');

    this.emitEvent('agent:started', {
      sessionId: this.sessionId,
      prompt: prompt.substring(0, 200),
    });

    const systemPrompt = buildAgentSystemPrompt({
      mode: this.config.mode,
      tools: this.toolRegistry.getAllToolDefinitions(),
      mcpTools: [],
      workspacePath: this.config.workspacePath,
    });

    const messages: LLMMessage[] = [
      { role: 'user', content: [{ type: 'text', text: prompt }] },
    ];

    try {
      await this.runLoop(messages, systemPrompt);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.stateManager.setStatus('error');
      this.stateManager.addError({
        code: 'LLM_ERROR',
        message,
        timestamp: Date.now(),
        iteration: this.stateManager.getState().currentIteration,
      });
      this.emitEvent('agent:error', {
        message,
        code: 'LLM_ERROR',
        recoverable: false,
        iteration: this.stateManager.getState().currentIteration,
      });
    }

    const state = this.stateManager.getState();
    const completionData: AgentCompletionData = {
      result: state.status === 'completed' ? 'Task completed successfully' : `Task ended: ${state.status}`,
      totalIterations: state.currentIteration,
      totalTokens: state.totalTokensUsed,
      totalCostUsd: state.totalCostUsd,
      filesModified: [...state.filesModified],
      toolsUsed: [...new Set(state.toolExecutions.map(e => e.toolName))],
      durationMs: (state.completedAt ?? Date.now()) - state.startedAt,
    };

    this.emitEvent('agent:completed', completionData);
    return completionData;
  }

  async abort(): Promise<void> {
    this.abortController?.abort();
    this.stateManager.setStatus('aborted');
    this.emitEvent('agent:aborted', {});

    // Reject any pending approval
    if (this.pendingApproval) {
      this.pendingApproval.resolve(false, 'Session aborted');
      this.pendingApproval = null;
    }
  }

  async approveToolExecution(executionId: string): Promise<void> {
    if (this.pendingApproval?.executionId === executionId) {
      this.pendingApproval.resolve(true);
      this.pendingApproval = null;
    }
  }

  async rejectToolExecution(executionId: string, reason?: string): Promise<void> {
    if (this.pendingApproval?.executionId === executionId) {
      this.pendingApproval.resolve(false, reason);
      this.pendingApproval = null;
    }
  }

  switchMode(mode: AgentMode): void {
    this.stateManager.setMode(mode);
    this.config = { ...this.config, mode };
  }

  on(event: AgentEventType, handler: (data: AgentEvent) => void): () => void {
    return this.eventEmitter.on(event, handler);
  }

  onAny(handler: (data: AgentEvent) => void): () => void {
    return this.eventEmitter.onAny(handler);
  }

  getState(): Readonly<AgentState> {
    return this.stateManager.getState();
  }

  getSessionId(): string {
    return this.sessionId;
  }

  // ─── Internal Loop ───

  private async runLoop(messages: LLMMessage[], systemPrompt: string): Promise<void> {
    while (!this.abortController?.signal.aborted) {
      // Safety limits
      this.checkSafetyLimits();

      const iteration = this.stateManager.incrementIteration();
      this.stateManager.setStatus('thinking');

      // Call LLM with streaming
      const parser = new StreamResponseParser({
        onTextDelta: (text) => {
          this.emitEvent('agent:thinking', {
            chunk: text,
            provider: this.config.provider,
          });
        },
        onToolCallStart: (id, name) => {
          this.emitEvent('agent:tool_call', {
            toolName: name,
            toolInput: {},
            requiresApproval: false,
          });
        },
      });

      const tools = this.toolRegistry.getAllToolDefinitions();
      const stream = this.llmAdapter.createStream(messages, systemPrompt, tools);
      const parsed = await parser.parseStream(stream);

      // Track token usage
      if (parsed.tokenCount > 0) {
        this.stateManager.addTokens(parsed.tokenCount, 0);
      }

      // Build assistant message for conversation history
      const assistantContent: LLMContent[] = [];
      for (const text of parsed.textBlocks) {
        assistantContent.push({ type: 'text', text });
      }
      for (const tc of parsed.toolCalls) {
        assistantContent.push({ type: 'tool_use', id: tc.id, name: tc.name, input: tc.input });
      }
      messages.push({ role: 'assistant', content: assistantContent });

      // If no tool calls, the agent is done thinking
      if (parsed.toolCalls.length === 0) {
        this.stateManager.setStatus('completed');
        break;
      }

      // Execute tool calls and collect results
      const toolResultContent: LLMContent[] = [];

      for (const toolCall of parsed.toolCalls) {
        // Check for attempt_completion (loop exit signal)
        if (toolCall.name === 'attempt_completion') {
          this.stateManager.setStatus('completed');
          return;
        }

        // Check for ask_followup_question (pause for user input)
        if (toolCall.name === 'ask_followup_question') {
          this.stateManager.setStatus('waiting_approval');
          this.emitEvent('agent:approval_required', {
            toolName: toolCall.name,
            toolInput: toolCall.input,
            reason: (toolCall.input.question as string) ?? 'Agent has a question',
          });
          // For now, return. The controller should be resumed with user answer.
          return;
        }

        // Execute the tool
        const result = await this.executeToolWithApproval(toolCall, iteration);

        toolResultContent.push({
          type: 'tool_result',
          tool_use_id: toolCall.id,
          content: result.output,
          is_error: !result.success,
        });

        this.emitEvent('agent:tool_result', {
          toolName: toolCall.name,
          success: result.success,
          output: result.output.substring(0, 500),
          durationMs: result.metadata?.durationMs ?? 0,
        });
      }

      // Add tool results as user message for next iteration
      messages.push({ role: 'user', content: toolResultContent });

      // Update context tracking and summarize if needed
      this.contextManager.updateMessageTokens(messages);
      if (this.contextManager.needsSummarization()) {
        const { summary, newMessages } = await this.contextManager.summarize(
          messages,
          this.config.provider,
        );
        if (summary) {
          messages.length = 0;
          messages.push(...newMessages);
          this.emitEvent('agent:context_summarized', { summary });
        }
      }

      this.emitEvent('agent:iteration_complete', { iteration });
    }
  }

  private async executeToolWithApproval(toolCall: ToolCall, iteration: number): Promise<ToolResult> {
    const executionId = uuidv4();
    const startedAt = Date.now();

    // Check approval
    const approval = shouldAutoApprove(
      toolCall.name,
      toolCall.input,
      this.config.approvalLevel,
      this.config.workspacePath,
    );

    let approved = approval.approved;
    let approvedBy: 'auto' | 'user' = 'auto';

    if (!approved) {
      // Request user approval
      this.stateManager.setStatus('waiting_approval');
      this.emitEvent('agent:approval_required', {
        toolName: toolCall.name,
        toolInput: toolCall.input,
        reason: approval.reason ?? 'Approval required',
      });

      // Wait for approval
      approved = await new Promise<boolean>((resolve) => {
        this.pendingApproval = {
          executionId,
          toolCall,
          resolve: (ok) => resolve(ok),
        };
      });
      approvedBy = 'user';
    }

    if (!approved) {
      const result: ToolResult = {
        success: false,
        output: `Tool execution rejected: ${approval.reason ?? 'User denied'}`,
      };
      this.recordToolExecution(executionId, toolCall, result, false, approvedBy, startedAt, iteration);
      return result;
    }

    // Execute the tool
    this.stateManager.setStatus('tool_executing');
    const handler = this.toolRegistry.get(toolCall.name);

    if (!handler) {
      const result: ToolResult = {
        success: false,
        output: `Unknown tool: ${toolCall.name}`,
      };
      this.recordToolExecution(executionId, toolCall, result, true, approvedBy, startedAt, iteration);
      return result;
    }

    const context: ToolContext = {
      workspacePath: this.config.workspacePath,
      workspaceId: this.config.workspaceId,
      sessionId: this.sessionId,
      agentState: this.stateManager.getState(),
      fileTracker: {
        trackAccess: (path: string, action: 'read' | 'write' | 'patch', content?: string) => {
          this.contextManager.trackFileAccess(path, action, content);
        },
      },
    };

    try {
      const result = await handler.execute(toolCall.input, context);

      // Track file operations
      if (result.metadata?.filesChanged) {
        for (const f of result.metadata.filesChanged) {
          this.stateManager.trackFileModified(f);
        }
      }
      if (toolCall.name === 'read_file' && toolCall.input.path) {
        this.stateManager.trackFileRead(toolCall.input.path as string);
      }

      this.recordToolExecution(executionId, toolCall, result, true, approvedBy, startedAt, iteration);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const result: ToolResult = {
        success: false,
        output: `Tool execution error: ${message}`,
      };
      this.stateManager.addError({
        code: 'TOOL_FAILED',
        message: `${toolCall.name}: ${message}`,
        timestamp: Date.now(),
        iteration,
      });
      this.recordToolExecution(executionId, toolCall, result, true, approvedBy, startedAt, iteration);
      return result;
    }
  }

  private recordToolExecution(
    id: string,
    toolCall: ToolCall,
    result: ToolResult,
    approved: boolean,
    approvedBy: 'auto' | 'user',
    startedAt: number,
    iteration: number,
  ): void {
    const execution: ToolExecution = {
      id,
      toolName: toolCall.name,
      input: toolCall.input,
      result,
      approved,
      approvedBy,
      startedAt,
      completedAt: Date.now(),
      iteration,
    };
    this.stateManager.addToolExecution(execution);
  }

  private checkSafetyLimits(): void {
    const state = this.stateManager.getState();

    if (state.currentIteration >= this.config.maxIterations) {
      this.stateManager.addError({
        code: 'MAX_ITERATIONS',
        message: `Max iterations reached: ${this.config.maxIterations}`,
        timestamp: Date.now(),
        iteration: state.currentIteration,
      });
      this.stateManager.setStatus('error');
      throw new Error(`Max iterations reached: ${this.config.maxIterations}`);
    }

    if (state.totalTokensUsed >= this.config.maxTokenBudget) {
      this.stateManager.addError({
        code: 'TOKEN_BUDGET',
        message: `Token budget exhausted: ${state.totalTokensUsed}/${this.config.maxTokenBudget}`,
        timestamp: Date.now(),
        iteration: state.currentIteration,
      });
      this.stateManager.setStatus('error');
      throw new Error(`Token budget exhausted`);
    }

    const elapsed = Date.now() - state.startedAt;
    if (elapsed >= this.config.timeoutMs) {
      this.stateManager.addError({
        code: 'TIMEOUT',
        message: `Session timeout: ${elapsed}ms >= ${this.config.timeoutMs}ms`,
        timestamp: Date.now(),
        iteration: state.currentIteration,
      });
      this.stateManager.setStatus('error');
      throw new Error(`Session timeout`);
    }
  }

  private emitEvent(type: AgentEventType, data: unknown): void {
    this.eventEmitter.emit({
      type,
      sessionId: this.sessionId,
      timestamp: Date.now(),
      data: data as AgentEvent['data'],
    });
  }
}
