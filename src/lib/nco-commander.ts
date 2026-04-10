/// <reference lib="dom" />
/**
import { Check, Component, Filter, Map, Reply } from 'lucide-react';

 * NCO Commander - Central AI Coordination & Auto-Recovery System
 *
 * Features:
 * - Supervisor/Commander hierarchy with role-based permissions
 * - Auto-recovery and self-healing capabilities
 * - Centralized logging integration
 * - AI collaboration modes: parallel, discussion, consensus, agent
 * - Systematic verification framework
 * - Dependency management and task orchestration
 */

import { systemLogger, createLogger, type LogEntry, type LogLevel, configureLogger } from './logger';
import { registerCleanup, shutdownManager } from './shutdown-handler';
import {
  getAIOrchestrator,
  type AIAgent,
  type OrchestratorTask,
  type CollaborationMode,
} from './ai-orchestrator';
import { ncoClient, type AIProvider, type TaskResult, type TaskStatus } from './nco-client';

// ============================================================================
// Types
// ============================================================================

export type CommanderRole = 'commander' | 'supervisor' | 'coordinator' | 'worker' | 'analyst';
export type RecoveryAction = 'retry' | 'failover' | 'skip' | 'abort' | 'manual';
export type VerificationStatus = 'pending' | 'passed' | 'failed' | 'skipped';
export type SystemHealth = 'healthy' | 'degraded' | 'critical' | 'offline';

/** System-wide configuration */
export interface CommanderConfig {
  maxRetries: number;
  retryDelayMs: number;
  healthCheckIntervalMs: number;
  taskTimeoutMs: number;
  enableAutoRecovery: boolean;
  enableVerification: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

/** Health status for a component */
export interface HealthStatus {
  component: string;
  status: SystemHealth;
  lastCheck: number;
  latency?: number;
  error?: string;
  metrics?: Record<string, number>;
}

/** Recovery event record */
export interface RecoveryEvent {
  id: string;
  timestamp: number;
  component: string;
  issue: string;
  action: RecoveryAction;
  success: boolean;
  details?: string;
}

/** Verification result */
export interface VerificationResult {
  taskId: string;
  status: VerificationStatus;
  checks: VerificationCheck[];
  timestamp: number;
  duration: number;
}

export interface VerificationCheck {
  name: string;
  passed: boolean;
  message?: string;
  expected?: unknown;
  actual?: unknown;
}

/** Task execution context */
export interface ExecutionContext {
  taskId: string;
  sessionId: string;
  mode: CollaborationMode;
  commander?: AIProvider;
  supervisor?: AIProvider;
  workers: AIProvider[];
  startTime: number;
  phase: 'planning' | 'executing' | 'reviewing' | 'verifying' | 'completed' | 'failed';
}

/** AI collaboration result */
export interface CollaborationResult {
  context: ExecutionContext;
  responses: Map<AIProvider, TaskResult>;
  consensus?: ConsensusData;
  synthesis?: string;
  verification?: VerificationResult;
  duration: number;
  success: boolean;
  error?: string;
}

export interface ConsensusData {
  topic: string;
  votes: Map<AIProvider, { agree: boolean; reason: string }>;
  agreed: boolean;
  finalDecision: string;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: CommanderConfig = {
  maxRetries: 3,
  retryDelayMs: 2000,
  healthCheckIntervalMs: 30000,
  taskTimeoutMs: 120000,
  enableAutoRecovery: true,
  enableVerification: true,
  logLevel: 'info',
};

const AI_PRIORITY_ORDER: AIProvider[] = [
  'claude-code',
  'gemini',
  'codex',
  'copilot',
  'cursor-agent',
  'ollama',
];

// ============================================================================
// NCO Commander Class
// ============================================================================

class NCOCommander {
  private config: CommanderConfig;
  private commanderLog = systemLogger.child('Commander');
  private orchestrator = getAIOrchestrator();
  private healthStatus: Map<string, HealthStatus> = new Map();
  private recoveryHistory: RecoveryEvent[] = [];
  private activeContexts: Map<string, ExecutionContext> = new Map();
  private healthCheckTimer: ReturnType<typeof setInterval> | null = null;
  private isInitialized = false;

  constructor(config: Partial<CommanderConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    // Configure global log level
    configureLogger({ minLevel: this.config.logLevel });
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      this.commanderLog.warn('Commander already initialized');
      return;
    }

    this.commanderLog.info('Initializing NCO Commander');

    // Register cleanup handler
    registerCleanup('nco-commander', async () => {
      await this.shutdown();
    });

    // Initialize health monitoring
    await this.initializeHealthMonitoring();

    // Start health check loop
    if (this.config.healthCheckIntervalMs > 0) {
      this.startHealthCheckLoop();
    }

    this.isInitialized = true;
    this.commanderLog.info('NCO Commander initialized', {
      config: this.config,
      agents: this.orchestrator.getAgents().length,
    });
  }

  private async initializeHealthMonitoring(): Promise<void> {
    // Initialize health status for all components
    const components = [
      'nco-api',
      'nco-websocket',
      'redis',
      'database',
      ...AI_PRIORITY_ORDER.map((ai) => `ai-${ai}`),
    ];

    for (const component of components) {
      this.healthStatus.set(component, {
        component,
        status: 'pending' as SystemHealth,
        lastCheck: 0,
      });
    }

    // Perform initial health check
    await this.performHealthCheck();
  }

  private startHealthCheckLoop(): void {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
    }

    this.healthCheckTimer = setInterval(async () => {
      await this.performHealthCheck();
    }, this.config.healthCheckIntervalMs);
  }

  // ============================================================================
  // Health Monitoring
  // ============================================================================

  async performHealthCheck(): Promise<Map<string, HealthStatus>> {
    const startTime = Date.now();

    // Check NCO API
    try {
      const apiHealth = await ncoClient.checkHealth();
      this.updateHealth('nco-api', apiHealth ? 'healthy' : 'degraded');
    } catch (error) {
      this.updateHealth('nco-api', 'offline', (error as Error).message);
      if (this.config.enableAutoRecovery) {
        await this.attemptRecovery('nco-api', 'API health check failed');
      }
    }

    // Check AI providers
    for (const ai of AI_PRIORITY_ORDER) {
      const agent = this.orchestrator.getAgent(ai);
      if (agent) {
        const status: SystemHealth =
          agent.status === 'idle'
            ? 'healthy'
            : agent.status === 'working'
              ? 'healthy'
              : agent.status === 'rate_limited'
                ? 'degraded'
                : 'offline';
        this.updateHealth(`ai-${ai}`, status);
      }
    }

    this.commanderLog.debug('Health check completed', {
      duration: Date.now() - startTime,
      components: this.healthStatus.size,
    });

    return new Map(this.healthStatus);
  }

  private updateHealth(component: string, status: SystemHealth, error?: string): void {
    const current = this.healthStatus.get(component);
    const previousStatus = current?.status;

    this.healthStatus.set(component, {
      component,
      status,
      lastCheck: Date.now(),
      error,
    });

    // Log status changes
    if (previousStatus && previousStatus !== status) {
      if (status === 'healthy') {
        this.commanderLog.info(`Component recovered: ${component}`, {
          previousStatus,
        });
      } else if (status === 'offline' || status === 'critical') {
        this.commanderLog.error(`Component degraded: ${component}`, undefined, {
          status,
          error,
        });
      }
    }
  }

  getHealth(component: string): HealthStatus | undefined {
    return this.healthStatus.get(component);
  }

  getOverallHealth(): SystemHealth {
    const statuses = Array.from(this.healthStatus.values()).map((h) => h.status);

    if (statuses.includes('offline') || statuses.includes('critical')) {
      return 'critical';
    }
    if (statuses.includes('degraded')) {
      return 'degraded';
    }
    return 'healthy';
  }

  // ============================================================================
  // Auto-Recovery System
  // ============================================================================

  async attemptRecovery(component: string, issue: string): Promise<boolean> {
    const recoveryId = `recovery_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    this.commanderLog.info('Attempting recovery', {
      component,
      issue,
      recoveryId,
    });

    let action: RecoveryAction = 'retry';
    let success = false;
    let details: string | undefined;

    try {
      // Determine recovery strategy based on component
      if (component === 'nco-api') {
        // Try to reconnect to API
        for (let i = 0; i < this.config.maxRetries; i++) {
          await this.delay(this.config.retryDelayMs * (i + 1));
          try {
            await ncoClient.checkHealth();
            success = true;
            details = `Recovered after ${i + 1} retries`;
            break;
          } catch {
            // Continue retrying
          }
        }
      } else if (component.startsWith('ai-')) {
        const ai = component.replace('ai-', '') as AIProvider;
        action = 'failover';

        // Find alternative AI
        const alternative = this.findAlternativeAI(ai);
        if (alternative) {
          details = `Failover to ${alternative}`;
          success = true;
        } else {
          action = 'skip';
          details = 'No alternative AI available';
        }
      } else {
        action = 'manual';
        details = 'Manual intervention required';
      }
    } catch (error) {
      action = 'abort';
      details = (error as Error).message;
    }

    // Record recovery event
    const event: RecoveryEvent = {
      id: recoveryId,
      timestamp: Date.now(),
      component,
      issue,
      action,
      success,
      details,
    };
    this.recoveryHistory.push(event);

    // Keep only last 100 recovery events
    if (this.recoveryHistory.length > 100) {
      this.recoveryHistory = this.recoveryHistory.slice(-100);
    }

    this.commanderLog.info('Recovery completed', { ...event });
    return success;
  }

  private findAlternativeAI(failedAI: AIProvider): AIProvider | null {
    for (const ai of AI_PRIORITY_ORDER) {
      if (ai === failedAI) continue;

      const health = this.healthStatus.get(`ai-${ai}`);
      if (health?.status === 'healthy') {
        return ai;
      }
    }
    return null;
  }

  getRecoveryHistory(): RecoveryEvent[] {
    return [...this.recoveryHistory];
  }

  // ============================================================================
  // AI Collaboration Orchestration
  // ============================================================================

  async executeCollaboration(
    prompt: string,
    mode: CollaborationMode,
    selectedAIs: AIProvider[],
    sessionId: string,
    options: {
      onProgress?: (phase: string, detail?: string) => void;
      onResponse?: (ai: AIProvider, response: string) => void;
    } = {}
  ): Promise<CollaborationResult> {
    const startTime = Date.now();
    const taskId = `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    this.commanderLog.info('Starting collaboration', {
      taskId,
      mode,
      selectedAIs,
      prompt: prompt.slice(0, 100),
    });

    // Filter to healthy AIs only
    const healthyAIs = selectedAIs.filter((ai) => {
      const health = this.healthStatus.get(`ai-${ai}`);
      return health?.status === 'healthy' || health?.status === 'degraded';
    });

    if (healthyAIs.length === 0) {
      return {
        context: this.createContext(taskId, sessionId, mode, []),
        responses: new Map(),
        duration: Date.now() - startTime,
        success: false,
        error: 'No healthy AI providers available',
      };
    }

    // Create execution context
    const context = this.createContext(taskId, sessionId, mode, healthyAIs);
    this.activeContexts.set(taskId, context);

    try {
      let result: CollaborationResult;

      switch (mode) {
        case 'parallel':
          result = await this.executeParallel(context, prompt, options);
          break;
        case 'discussion':
          result = await this.executeDiscussion(context, prompt, options);
          break;
        case 'consensus':
          result = await this.executeConsensus(context, prompt, options);
          break;
        default:
          result = await this.executeIndividual(context, prompt, options);
      }

      // Verification phase
      if (this.config.enableVerification && result.success) {
        context.phase = 'verifying';
        options.onProgress?.('verifying', 'Running verification checks');
        result.verification = await this.verifyResults(context, result);
      }

      context.phase = result.success ? 'completed' : 'failed';
      return result;
    } catch (error) {
      context.phase = 'failed';

      if (this.config.enableAutoRecovery) {
        await this.attemptRecovery(`task-${taskId}`, (error as Error).message);
      }

      return {
        context,
        responses: new Map(),
        duration: Date.now() - startTime,
        success: false,
        error: (error as Error).message,
      };
    } finally {
      this.activeContexts.delete(taskId);
    }
  }

  private createContext(
    taskId: string,
    sessionId: string,
    mode: CollaborationMode,
    ais: AIProvider[]
  ): ExecutionContext {
    // Assign roles based on mode
    let commander: AIProvider | undefined;
    let supervisor: AIProvider | undefined;
    const workers: AIProvider[] = [];

    if (mode === 'parallel' || mode === 'discussion' || mode === 'consensus') {
      commander = ais.find((ai) => ai === 'claude-code') || ais[0];
      supervisor = ais.find((ai) => ai === 'gemini' && ai !== commander) || ais[1];
      workers.push(...ais.filter((ai) => ai !== commander && ai !== supervisor));
    } else {
      workers.push(...ais);
    }

    return {
      taskId,
      sessionId,
      mode,
      commander,
      supervisor,
      workers,
      startTime: Date.now(),
      phase: 'planning',
    };
  }

  private async executeParallel(
    context: ExecutionContext,
    prompt: string,
    options: {
      onProgress?: (phase: string, detail?: string) => void;
      onResponse?: (ai: AIProvider, response: string) => void;
    }
  ): Promise<CollaborationResult> {
    context.phase = 'executing';
    options.onProgress?.('executing', `Sending to ${context.workers.length + 1} AIs in parallel`);

    const allAIs = [context.commander, context.supervisor, ...context.workers].filter(
      Boolean
    ) as AIProvider[];
    const responses = new Map<AIProvider, TaskResult>();

    // Execute all AIs in parallel
    const promises = allAIs.map(async (ai) => {
      try {
        const result = await this.executeWithTimeout(ai, prompt);
        responses.set(ai, result);
        options.onResponse?.(ai, result.response || result.error || '');
        return result;
      } catch (error) {
        const errorResult: TaskResult = {
          status: 'failed',
          progress: 0,
          error: (error as Error).message,
        };
        responses.set(ai, errorResult);
        return errorResult;
      }
    });

    await Promise.all(promises);

    // Synthesize results if supervisor available
    let synthesis: string | undefined;
    if (context.supervisor) {
      context.phase = 'reviewing';
      options.onProgress?.('reviewing', `${context.supervisor} synthesizing results`);
      synthesis = await this.synthesizeResults(context.supervisor, responses);
    }

    const successCount = Array.from(responses.values()).filter(
      (r) => r.status === 'completed'
    ).length;

    return {
      context,
      responses,
      synthesis,
      duration: Date.now() - context.startTime,
      success: successCount > 0,
    };
  }

  private async executeDiscussion(
    context: ExecutionContext,
    prompt: string,
    options: {
      onProgress?: (phase: string, detail?: string) => void;
      onResponse?: (ai: AIProvider, response: string) => void;
    }
  ): Promise<CollaborationResult> {
    context.phase = 'executing';
    const allAIs = [context.commander, context.supervisor, ...context.workers].filter(
      Boolean
    ) as AIProvider[];
    const responses = new Map<AIProvider, TaskResult>();
    const discussionRounds = 2;

    // Initial responses
    options.onProgress?.('executing', 'Round 1: Gathering initial perspectives');

    for (const ai of allAIs) {
      const result = await this.executeWithTimeout(ai, prompt);
      responses.set(ai, result);
      options.onResponse?.(ai, result.response || '');
    }

    // Discussion rounds
    for (let round = 2; round <= discussionRounds; round++) {
      options.onProgress?.('executing', `Round ${round}: AIs reviewing each other's responses`);

      const previousResponses = Array.from(responses.entries())
        .map(([ai, r]) => `[${ai}]: ${r.response?.slice(0, 500) || 'No response'}`)
        .join('\n\n');

      const discussionPrompt = `Based on the following discussion:\n\n${previousResponses}\n\nProvide your refined perspective on: ${prompt}`;

      for (const ai of allAIs) {
        const result = await this.executeWithTimeout(ai, discussionPrompt);
        responses.set(ai, result);
        options.onResponse?.(ai, result.response || '');
      }
    }

    // Supervisor synthesis
    context.phase = 'reviewing';
    options.onProgress?.('reviewing', 'Supervisor synthesizing discussion');

    const synthesis = await this.synthesizeResults(context.supervisor || 'gemini', responses);

    return {
      context,
      responses,
      synthesis,
      duration: Date.now() - context.startTime,
      success: true,
    };
  }

  private async executeConsensus(
    context: ExecutionContext,
    prompt: string,
    options: {
      onProgress?: (phase: string, detail?: string) => void;
      onResponse?: (ai: AIProvider, response: string) => void;
    }
  ): Promise<CollaborationResult> {
    context.phase = 'executing';
    const allAIs = [context.commander, context.supervisor, ...context.workers].filter(
      Boolean
    ) as AIProvider[];
    const responses = new Map<AIProvider, TaskResult>();

    // Phase 1: Initial proposals
    options.onProgress?.('executing', 'Phase 1: Gathering proposals');

    for (const ai of allAIs) {
      const result = await this.executeWithTimeout(ai, `Propose a solution for: ${prompt}`);
      responses.set(ai, result);
      options.onResponse?.(ai, result.response || '');
    }

    // Phase 2: Voting
    options.onProgress?.('executing', 'Phase 2: Voting on proposals');

    const proposals = Array.from(responses.entries())
      .map(([ai, r]) => `[${ai}]: ${r.response?.slice(0, 500) || 'No proposal'}`)
      .join('\n\n');

    const consensus: ConsensusData = {
      topic: prompt,
      votes: new Map(),
      agreed: false,
      finalDecision: '',
    };

    const votePrompt = `Given these proposals:\n\n${proposals}\n\nVote on the best approach. Reply with JSON: {"agree": true/false, "reason": "your reasoning", "choice": "best proposal summary"}`;

    for (const ai of allAIs) {
      try {
        const voteResult = await this.executeWithTimeout(ai, votePrompt);
        const voteText = voteResult.response || '';

        // Parse vote (simple extraction)
        const agree =
          voteText.toLowerCase().includes('"agree": true') ||
          voteText.toLowerCase().includes('"agree":true');
        consensus.votes.set(ai, {
          agree,
          reason: voteText.slice(0, 200),
        });
      } catch {
        consensus.votes.set(ai, { agree: false, reason: 'Failed to vote' });
      }
    }

    // Calculate consensus
    const agreeCount = Array.from(consensus.votes.values()).filter((v) => v.agree).length;
    consensus.agreed = agreeCount >= Math.ceil(allAIs.length / 2);

    // Phase 3: Final synthesis
    context.phase = 'reviewing';
    options.onProgress?.(
      'reviewing',
      `Consensus ${consensus.agreed ? 'reached' : 'not reached'}: finalizing decision`
    );

    const synthesis = await this.synthesizeResults(context.commander || 'claude-code', responses);
    consensus.finalDecision = synthesis;

    return {
      context,
      responses,
      consensus,
      synthesis,
      duration: Date.now() - context.startTime,
      success: consensus.agreed,
    };
  }

  private async executeIndividual(
    context: ExecutionContext,
    prompt: string,
    options: {
      onProgress?: (phase: string, detail?: string) => void;
      onResponse?: (ai: AIProvider, response: string) => void;
    }
  ): Promise<CollaborationResult> {
    context.phase = 'executing';
    const ai = context.workers[0] || 'gemini';

    options.onProgress?.('executing', `Sending to ${ai}`);

    const responses = new Map<AIProvider, TaskResult>();
    const result = await this.executeWithTimeout(ai, prompt);
    responses.set(ai, result);
    options.onResponse?.(ai, result.response || '');

    return {
      context,
      responses,
      synthesis: result.response,
      duration: Date.now() - context.startTime,
      success: result.status === 'completed',
      error: result.error,
    };
  }

  private async executeWithTimeout(ai: AIProvider, prompt: string): Promise<TaskResult> {
    const timeoutPromise = new Promise<TaskResult>((_, reject) => {
      setTimeout(() => reject(new Error('Task timeout')), this.config.taskTimeoutMs);
    });

    const taskPromise = (async () => {
      const submitResponse = await ncoClient.submitTask({ ai, prompt });
      return ncoClient.waitForTask(submitResponse.taskId, ai, {
        maxWaitTime: this.config.taskTimeoutMs,
      });
    })();

    return Promise.race([taskPromise, timeoutPromise]);
  }

  private async synthesizeResults(
    synthesizer: AIProvider,
    responses: Map<AIProvider, TaskResult>
  ): Promise<string> {
    const responseTexts = Array.from(responses.entries())
      .map(([ai, r]) => `[${ai}]: ${r.response || r.error || 'No response'}`)
      .join('\n\n---\n\n');

    const synthesisPrompt = `As a supervisor, synthesize and summarize the following AI responses into a coherent final answer. Highlight key agreements and resolve any contradictions:\n\n${responseTexts}\n\nProvide a clear, unified response:`;

    try {
      const result = await this.executeWithTimeout(synthesizer, synthesisPrompt);
      return result.response || 'Failed to synthesize results';
    } catch {
      return `Synthesis failed. Individual responses:\n${responseTexts}`;
    }
  }

  // ============================================================================
  // Verification System
  // ============================================================================

  private async verifyResults(
    context: ExecutionContext,
    result: CollaborationResult
  ): Promise<VerificationResult> {
    const startTime = Date.now();
    const checks: VerificationCheck[] = [];

    // Check 1: Response completeness
    const responseCount = result.responses.size;
    const expectedCount = [context.commander, context.supervisor, ...context.workers].filter(
      Boolean
    ).length;
    checks.push({
      name: 'response_completeness',
      passed: responseCount >= Math.ceil(expectedCount * 0.5), // At least 50% responded
      message: `${responseCount}/${expectedCount} AIs responded`,
      expected: expectedCount,
      actual: responseCount,
    });

    // Check 2: Success rate
    const successCount = Array.from(result.responses.values()).filter(
      (r) => r.status === 'completed'
    ).length;
    const successRate = responseCount > 0 ? successCount / responseCount : 0;
    checks.push({
      name: 'success_rate',
      passed: successRate >= 0.5, // At least 50% success
      message: `${(successRate * 100).toFixed(1)}% success rate`,
      expected: 0.5,
      actual: successRate,
    });

    // Check 3: Synthesis availability (for multi-AI modes)
    if (context.mode !== 'individual') {
      checks.push({
        name: 'synthesis_available',
        passed: !!result.synthesis && result.synthesis.length > 0,
        message: result.synthesis ? 'Synthesis generated' : 'No synthesis available',
      });
    }

    // Check 4: Consensus reached (for consensus mode)
    if (context.mode === 'consensus') {
      checks.push({
        name: 'consensus_reached',
        passed: result.consensus?.agreed || false,
        message: result.consensus?.agreed ? 'Consensus reached' : 'No consensus',
      });
    }

    // Check 5: Response quality (basic length check)
    const avgResponseLength =
      Array.from(result.responses.values())
        .map((r) => r.response?.length || 0)
        .reduce((a, b) => a + b, 0) / Math.max(responseCount, 1);
    checks.push({
      name: 'response_quality',
      passed: avgResponseLength > 50, // Minimum 50 chars average
      message: `Average response length: ${avgResponseLength.toFixed(0)} chars`,
      expected: 50,
      actual: avgResponseLength,
    });

    const allPassed = checks.every((c) => c.passed);

    return {
      taskId: context.taskId,
      status: allPassed ? 'passed' : 'failed',
      checks,
      timestamp: Date.now(),
      duration: Date.now() - startTime,
    };
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  getActiveContexts(): ExecutionContext[] {
    return Array.from(this.activeContexts.values());
  }

  getConfig(): CommanderConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<CommanderConfig>): void {
    this.config = { ...this.config, ...updates };
    this.commanderLog.info('Configuration updated', updates);
  }

  // ============================================================================
  // Shutdown
  // ============================================================================

  async shutdown(): Promise<void> {
    this.commanderLog.info('Shutting down NCO Commander');

    // Stop health check loop
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }

    // Wait for active tasks to complete (with timeout)
    if (this.activeContexts.size > 0) {
      this.commanderLog.info(`Waiting for ${this.activeContexts.size} active tasks`);
      await this.delay(5000); // Wait max 5 seconds
    }

    this.isInitialized = false;
    this.commanderLog.info('NCO Commander shutdown complete');
  }

  // ============================================================================
  // Status & Reporting
  // ============================================================================

  getStatus(): {
    initialized: boolean;
    health: SystemHealth;
    activeTaskCount: number;
    recoveryCount: number;
    healthStatuses: HealthStatus[];
  } {
    return {
      initialized: this.isInitialized,
      health: this.getOverallHealth(),
      activeTaskCount: this.activeContexts.size,
      recoveryCount: this.recoveryHistory.length,
      healthStatuses: Array.from(this.healthStatus.values()),
    };
  }

  generateReport(): string {
    const status = this.getStatus();
    const recentRecoveries = this.recoveryHistory.slice(-10);

    return `
# NCO Commander Status Report
Generated: ${new Date().toISOString()}

## System Status
- **Initialized**: ${status.initialized ? '✅' : '❌'}
- **Overall Health**: ${status.health}
- **Active Tasks**: ${status.activeTaskCount}
- **Total Recoveries**: ${status.recoveryCount}

## Component Health
${status.healthStatuses
  .map((h) => `- **${h.component}**: ${h.status} ${h.error ? `(${h.error})` : ''}`)
  .join('\n')}

## Recent Recovery Events
${
  recentRecoveries.length === 0
    ? 'No recent recovery events'
    : recentRecoveries
        .map(
          (r) =>
            `- [${new Date(r.timestamp).toISOString()}] ${r.component}: ${r.action} - ${r.success ? '✅' : '❌'} ${r.details || ''}`
        )
        .join('\n')
}
    `.trim();
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let commanderInstance: NCOCommander | null = null;

export function getNCOCommander(): NCOCommander {
  if (!commanderInstance) {
    commanderInstance = new NCOCommander();
  }
  return commanderInstance;
}

export async function initializeCommander(
  config?: Partial<CommanderConfig>
): Promise<NCOCommander> {
  const commander = getNCOCommander();
  if (config) {
    commander.updateConfig(config);
  }
  await commander.initialize();
  return commander;
}

export default NCOCommander;
