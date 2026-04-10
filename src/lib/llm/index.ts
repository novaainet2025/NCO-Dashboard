/**
 * NCO Dashboard LLM Orchestrator Module
 *
 * 4-Layer LLM 오케스트레이션 시스템
 *
 * Layers:
 * - Layer 1: Prompt Registry (프롬프트 템플릿 관리)
 * - Layer 2: Model Selector (AI 프로바이더 선택)
 * - Layer 3: Context Manager (세션 상태 및 토큰 관리)
 * - Layer 4: Tool Executor (도구 실행 및 MCP 통합)
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

// ============================================
// Layer 1: Prompt Registry
// ============================================

export {
  promptRegistry,
  getSystemPrompt,
  buildPrompt,
  registerPromptTemplate,
  PromptRegistry,
  type PromptMode,
  type PromptLanguage,
  type PromptTemplate,
  type PromptVersion,
  type PromptContext,
} from './prompt-registry';

// ============================================
// Layer 2: Model Selector
// ============================================

export {
  modelSelector,
  selectModel,
  selectForCategory,
  selectWithFallback,
  recordModelSuccess,
  recordModelFailure,
  ModelSelector,
  type TaskCategory,
  type ProviderCapability,
  type SelectionCriteria,
  type SelectionResult,
} from './model-selector';

// ============================================
// Layer 3: Context Manager
// ============================================

export {
  contextManager,
  createSession,
  getSession,
  updateSession,
  endSession,
  addMessage,
  getMessages,
  getContextWindow,
  summarizeContext,
  ContextManager,
  TokenCounter,
  type ChatMode,
  type ContextMessage,
  type SessionContext,
  type TokenMetrics,
  type SummarizationOptions,
  type SummarizedContext,
  type ContextManagerConfig,
} from './context-manager';

// ============================================
// Layer 4: Tool Executor
// ============================================

export {
  toolExecutor,
  registerTool,
  getTool,
  listTools,
  executeTool,
  executeToolWithRetry,
  parseToolCalls,
  formatToolResult,
  registerMCPServer,
  ToolExecutor,
  ToolParser,
  type ToolCategory,
  type ToolProvider,
  type JSONSchema,
  type ToolSchema,
  type ToolCall,
  type ToolResult,
  type MCPServer,
  type ToolExecutionOptions,
  type ValidationResult,
} from './tool-executor';

// ============================================
// Unified Orchestrator Interface
// ============================================

import { promptRegistry } from './prompt-registry';
import { modelSelector, type TaskCategory as TC } from './model-selector';
import { contextManager } from './context-manager';
import { toolExecutor } from './tool-executor';
import type { AIProvider } from '@/types/ai-provider';

export interface OrchestratorConfig {
  defaultProvider?: AIProvider;
  defaultMode?: 'individual' | 'parallel' | 'discussion' | 'consensus' | 'agent' | 'delegation';
  defaultLanguage?: 'ko' | 'en';
  enableTools?: boolean;
  maxTokens?: number;
}

export interface OrchestrateRequest {
  prompt: string;
  mode?: OrchestratorConfig['defaultMode'];
  providers?: AIProvider[];
  taskCategory?: TC;
  sessionId?: string;
  tools?: string[];
}

export interface OrchestrateResult {
  sessionId: string;
  provider: AIProvider;
  systemPrompt: string;
  contextWindow: { used: number; max: number; percentage: number };
  availableTools: string[];
}

/**
 * Unified LLM Orchestrator
 *
 * Combines all 4 layers into a single interface
 */
class LLMOrchestrator {
  private static instance: LLMOrchestrator;
  private config: Required<OrchestratorConfig>;

  private constructor(config: OrchestratorConfig = {}) {
    this.config = {
      defaultProvider: config.defaultProvider ?? 'claude-code',
      defaultMode: config.defaultMode ?? 'individual',
      defaultLanguage: config.defaultLanguage ?? 'ko',
      enableTools: config.enableTools ?? true,
      maxTokens: config.maxTokens ?? 128000,
    };
  }

  static getInstance(config?: OrchestratorConfig): LLMOrchestrator {
    if (!LLMOrchestrator.instance) {
      LLMOrchestrator.instance = new LLMOrchestrator(config);
    }
    return LLMOrchestrator.instance;
  }

  /**
   * Orchestrate a request through all layers
   */
  orchestrate(request: OrchestrateRequest): OrchestrateResult {
    const mode = request.mode ?? this.config.defaultMode;
    const language = this.config.defaultLanguage;

    // Layer 1: Get system prompt
    const systemPrompt = promptRegistry.getSystemPrompt({
      mode,
      language,
    });

    // Layer 2: Select best provider
    const selection = modelSelector.select({
      taskCategory: request.taskCategory,
      preferredProviders: request.providers,
      requiresTools: request.tools && request.tools.length > 0,
    });

    // Layer 3: Create or get session
    let sessionId = request.sessionId;
    if (!sessionId) {
      const session = contextManager.createSession(
        `session_${Date.now()}`,
        mode,
        [selection.provider],
        { maxTokens: this.config.maxTokens }
      );
      sessionId = session.sessionId;
    }

    const contextWindow = contextManager.getContextWindow(sessionId);

    // Layer 4: Get available tools
    const availableTools = this.config.enableTools
      ? toolExecutor.listTools().map((t) => t.name)
      : [];

    return {
      sessionId,
      provider: selection.provider,
      systemPrompt,
      contextWindow,
      availableTools: request.tools
        ? availableTools.filter((t) => request.tools!.includes(t))
        : availableTools,
    };
  }

  /**
   * Get layers for direct access
   */
  get layers() {
    return {
      prompts: promptRegistry,
      models: modelSelector,
      context: contextManager,
      tools: toolExecutor,
    };
  }
}

// ============================================
// Singleton Export
// ============================================

export const llmOrchestrator = LLMOrchestrator.getInstance();

// Export class for testing
export { LLMOrchestrator };
