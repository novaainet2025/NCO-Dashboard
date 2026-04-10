/**
import { Check, Network, Pause } from 'lucide-react';

 * Workflow Engine (LangGraph-style)
 *
 * State machine for orchestrating the composer workflow:
 * analyze → plan → generate → validate → apply
 *
 * Part of the Composer Orchestrator (AG-06) - TASK-P4-002
 */

import type { Result } from '../types/result';
import { Result as R } from '../types/result';
import type { AnalyzedRequest } from './request-analyzer';
import type { FilePlan } from './file-planner';

/**
 * Workflow states
 */
export type WorkflowState =
  | 'idle'
  | 'analyzing'
  | 'planning'
  | 'generating'
  | 'validating'
  | 'applying'
  | 'completed'
  | 'failed'
  | 'rollback'
  | 'paused';

/**
 * Workflow events (triggers for state transitions)
 */
export type WorkflowEvent =
  | 'start'
  | 'analyze_complete'
  | 'plan_complete'
  | 'generate_complete'
  | 'validate_complete'
  | 'apply_complete'
  | 'error'
  | 'retry'
  | 'pause'
  | 'resume'
  | 'cancel'
  | 'rollback_complete';

/**
 * Workflow context - carries data through the workflow
 */
export interface WorkflowContext {
  requestId: string;
  userRequest: string;
  currentState: WorkflowState;
  analyzedRequest?: AnalyzedRequest;
  filePlan?: FilePlan;
  generatedFiles?: GeneratedFile[];
  validationResults?: ValidationResult[];
  appliedFiles?: AppliedFile[];
  errors: WorkflowError[];
  startTime: number;
  endTime?: number;
  metadata: {
    retryCount: number;
    rollbackCount: number;
    pauseCount: number;
  };
}

/**
 * Generated file data
 */
export interface GeneratedFile {
  planItemId: string;
  filePath: string;
  content: string;
  generatedBy: string; // Agent name
  generatedAt: number;
  metadata: {
    linesOfCode: number;
    complexity: string;
    imports: string[];
    exports: string[];
  };
}

/**
 * Validation result
 */
export interface ValidationResult {
  fileId: string;
  filePath: string;
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  score: number; // 0-100
}

/**
 * Validation error
 */
export interface ValidationError {
  type: 'syntax' | 'type' | 'lint' | 'import' | 'security';
  message: string;
  line?: number;
  column?: number;
  severity: 'error' | 'warning';
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  type: 'style' | 'performance' | 'best-practice' | 'accessibility';
  message: string;
  line?: number;
  suggestion?: string;
}

/**
 * Applied file
 */
export interface AppliedFile {
  filePath: string;
  operation: 'created' | 'modified' | 'deleted' | 'backed-up';
  success: boolean;
  error?: string;
  appliedAt: number;
}

/**
 * Workflow error
 */
export interface WorkflowError {
  state: WorkflowState;
  message: string;
  error: Error;
  timestamp: number;
  recoverable: boolean;
}

/**
 * State transition
 */
export interface StateTransition {
  from: WorkflowState;
  to: WorkflowState;
  event: WorkflowEvent;
  condition?: (context: WorkflowContext) => boolean;
  action?: (context: WorkflowContext) => Promise<void>;
}

/**
 * Workflow configuration
 */
export interface WorkflowConfig {
  maxRetries: number;
  timeoutMinutes: number;
  enableRollback: boolean;
  enableValidation: boolean;
  autoApply: boolean;
  parallelGeneration: boolean;
}

/**
 * Workflow result
 */
export interface WorkflowResult {
  success: boolean;
  context: WorkflowContext;
  summary: {
    totalFiles: number;
    successfulFiles: number;
    failedFiles: number;
    duration: number; // milliseconds
    finalState: WorkflowState;
  };
}

/**
 * State machine definition
 */
export class WorkflowStateMachine {
  private transitions: StateTransition[];

  constructor() {
    this.transitions = this.defineTransitions();
  }

  /**
   * Define all state transitions
   */
  private defineTransitions(): StateTransition[] {
    return [
      // Start workflow
      {
        from: 'idle',
        to: 'analyzing',
        event: 'start',
      },

      // Analyze → Plan
      {
        from: 'analyzing',
        to: 'planning',
        event: 'analyze_complete',
        condition: (ctx) => !!ctx.analyzedRequest,
      },

      // Plan → Generate
      {
        from: 'planning',
        to: 'generating',
        event: 'plan_complete',
        condition: (ctx) => !!ctx.filePlan && ctx.filePlan.files.length > 0,
      },

      // Generate → Validate
      {
        from: 'generating',
        to: 'validating',
        event: 'generate_complete',
        condition: (ctx) => !!ctx.generatedFiles && ctx.generatedFiles.length > 0,
      },

      // Generate → Completed (if validation disabled)
      {
        from: 'generating',
        to: 'completed',
        event: 'generate_complete',
        condition: (ctx) => !ctx.generatedFiles || ctx.generatedFiles.length === 0,
      },

      // Validate → Apply
      {
        from: 'validating',
        to: 'applying',
        event: 'validate_complete',
        condition: (ctx) => this.allValidationsPassed(ctx),
      },

      // Apply → Completed
      {
        from: 'applying',
        to: 'completed',
        event: 'apply_complete',
        condition: (ctx) => !!ctx.appliedFiles && ctx.appliedFiles.every(f => f.success),
      },

      // Error handling - any state → failed
      {
        from: 'analyzing',
        to: 'failed',
        event: 'error',
      },
      {
        from: 'planning',
        to: 'failed',
        event: 'error',
      },
      {
        from: 'generating',
        to: 'failed',
        event: 'error',
      },
      {
        from: 'validating',
        to: 'failed',
        event: 'error',
      },
      {
        from: 'applying',
        to: 'rollback',
        event: 'error',
      },

      // Retry transitions
      {
        from: 'failed',
        to: 'analyzing',
        event: 'retry',
        condition: (ctx) => ctx.metadata.retryCount < 3,
      },

      // Rollback
      {
        from: 'rollback',
        to: 'failed',
        event: 'rollback_complete',
      },

      // Pause/Resume
      {
        from: 'analyzing',
        to: 'paused',
        event: 'pause',
      },
      {
        from: 'planning',
        to: 'paused',
        event: 'pause',
      },
      {
        from: 'generating',
        to: 'paused',
        event: 'pause',
      },
      {
        from: 'paused',
        to: 'analyzing',
        event: 'resume',
        condition: (ctx) => ctx.currentState === 'analyzing',
      },
      {
        from: 'paused',
        to: 'planning',
        event: 'resume',
        condition: (ctx) => ctx.currentState === 'planning',
      },
      {
        from: 'paused',
        to: 'generating',
        event: 'resume',
        condition: (ctx) => ctx.currentState === 'generating',
      },

      // Cancel
      {
        from: 'analyzing',
        to: 'failed',
        event: 'cancel',
      },
      {
        from: 'planning',
        to: 'failed',
        event: 'cancel',
      },
      {
        from: 'generating',
        to: 'failed',
        event: 'cancel',
      },
      {
        from: 'paused',
        to: 'failed',
        event: 'cancel',
      },
    ];
  }

  /**
   * Check if all validations passed
   */
  private allValidationsPassed(context: WorkflowContext): boolean {
    if (!context.validationResults) return false;
    return context.validationResults.every(r => r.valid && r.errors.length === 0);
  }

  /**
   * Get valid transitions from current state
   */
  public getValidTransitions(currentState: WorkflowState): StateTransition[] {
    return this.transitions.filter(t => t.from === currentState);
  }

  /**
   * Check if transition is valid
   */
  public canTransition(
    from: WorkflowState,
    event: WorkflowEvent,
    context: WorkflowContext
  ): boolean {
    const transition = this.transitions.find(
      t => t.from === from && t.event === event
    );

    if (!transition) return false;
    if (!transition.condition) return true;

    return transition.condition(context);
  }

  /**
   * Get next state for an event
   */
  public getNextState(
    currentState: WorkflowState,
    event: WorkflowEvent,
    context: WorkflowContext
  ): WorkflowState | null {
    const transition = this.transitions.find(
      t => t.from === currentState && t.event === event
    );

    if (!transition) return null;
    if (transition.condition && !transition.condition(context)) return null;

    return transition.to;
  }
}

/**
 * Workflow Engine
 */
export class WorkflowEngine {
  private stateMachine: WorkflowStateMachine;
  private config: WorkflowConfig;
  private context: WorkflowContext | null = null;
  private stateListeners: Map<WorkflowState, Array<(context: WorkflowContext) => void>> = new Map();

  constructor(config: Partial<WorkflowConfig> = {}) {
    this.stateMachine = new WorkflowStateMachine();
    this.config = {
      maxRetries: config.maxRetries ?? 3,
      timeoutMinutes: config.timeoutMinutes ?? 30,
      enableRollback: config.enableRollback ?? true,
      enableValidation: config.enableValidation ?? true,
      autoApply: config.autoApply ?? false,
      parallelGeneration: config.parallelGeneration ?? true,
    };
  }

  /**
   * Initialize workflow with a request
   */
  public async initialize(requestId: string, userRequest: string): Promise<WorkflowContext> {
    this.context = {
      requestId,
      userRequest,
      currentState: 'idle',
      errors: [],
      startTime: Date.now(),
      metadata: {
        retryCount: 0,
        rollbackCount: 0,
        pauseCount: 0,
      },
    };

    return this.context;
  }

  /**
   * Transition to next state
   */
  public async transition(event: WorkflowEvent): Promise<Result<WorkflowContext, Error>> {
    if (!this.context) {
      return R.err(new Error('Workflow not initialized'));
    }

    const currentState = this.context.currentState;
    const nextState = this.stateMachine.getNextState(currentState, event, this.context);

    if (!nextState) {
      return R.err(new Error(`Invalid transition: ${currentState} -> ${event}`));
    }

    // Update state
    this.context.currentState = nextState;

    // Notify listeners
    this.notifyStateListeners(nextState, this.context);

    return R.ok(this.context);
  }

  /**
   * Execute the complete workflow
   */
  public async execute(requestId: string, userRequest: string): Promise<Result<WorkflowResult, Error>> {
    try {
      // Initialize
      await this.initialize(requestId, userRequest);

      // Start workflow
      await this.transition('start');

      // Execute each phase
      const phases: Array<() => Promise<void>> = [
        () => this.executeAnalyze(),
        () => this.executePlan(),
        () => this.executeGenerate(),
        () => this.executeValidate(),
        () => this.executeApply(),
      ];

      for (const phase of phases) {
        if (this.context!.currentState === 'failed' || this.context!.currentState === 'paused') {
          break;
        }

        try {
          await phase();
        } catch (error) {
          await this.handleError(error as Error);
          break;
        }
      }

      // Complete
      this.context!.endTime = Date.now();

      const result: WorkflowResult = {
        success: this.context!.currentState === 'completed',
        context: this.context!,
        summary: {
          totalFiles: this.context!.filePlan?.totalFiles || 0,
          successfulFiles: this.context!.appliedFiles?.filter(f => f.success).length || 0,
          failedFiles: this.context!.appliedFiles?.filter(f => !f.success).length || 0,
          duration: this.context!.endTime! - this.context!.startTime,
          finalState: this.context!.currentState,
        },
      };

      return R.ok(result);
    } catch (error) {
      return R.err(error instanceof Error ? error : new Error('Workflow execution failed'));
    }
  }

  /**
   * Execute analyze phase
   */
  private async executeAnalyze(): Promise<void> {
    if (this.context!.currentState !== 'analyzing') return;

    // Simulated - actual implementation would call RequestAnalyzer
    // const analyzer = new RequestAnalyzer();
    // const result = await analyzer.analyze(this.context!.userRequest);

    // For now, just transition
    await this.transition('analyze_complete');
  }

  /**
   * Execute plan phase
   */
  private async executePlan(): Promise<void> {
    if (this.context!.currentState !== 'planning') return;

    // Simulated - actual implementation would call FilePlanner
    // const planner = new FilePlanner();
    // const result = await planner.plan(this.context!.analyzedRequest!);

    await this.transition('plan_complete');
  }

  /**
   * Execute generate phase
   */
  private async executeGenerate(): Promise<void> {
    if (this.context!.currentState !== 'generating') return;

    // Simulated - actual implementation would call AgentDispatcher
    // const dispatcher = new AgentDispatcher();
    // const result = await dispatcher.dispatch(this.context!.filePlan!);

    await this.transition('generate_complete');
  }

  /**
   * Execute validate phase
   */
  private async executeValidate(): Promise<void> {
    if (this.context!.currentState !== 'validating') return;

    if (!this.config.enableValidation) {
      // Skip validation
      this.context!.validationResults = [];
      await this.transition('validate_complete');
      return;
    }

    // Simulated validation
    await this.transition('validate_complete');
  }

  /**
   * Execute apply phase
   */
  private async executeApply(): Promise<void> {
    if (this.context!.currentState !== 'applying') return;

    // Simulated file application
    await this.transition('apply_complete');
  }

  /**
   * Handle errors during workflow execution
   */
  private async handleError(error: Error): Promise<void> {
    const workflowError: WorkflowError = {
      state: this.context!.currentState,
      message: error.message,
      error,
      timestamp: Date.now(),
      recoverable: this.isRecoverable(error),
    };

    this.context!.errors.push(workflowError);

    // Attempt retry if recoverable
    if (workflowError.recoverable && this.context!.metadata.retryCount < this.config.maxRetries) {
      this.context!.metadata.retryCount++;
      await this.transition('retry');
    } else {
      await this.transition('error');
    }
  }

  /**
   * Check if error is recoverable
   */
  private isRecoverable(error: Error): boolean {
    // Network errors, temporary failures are recoverable
    const recoverablePatterns = [
      /network/i,
      /timeout/i,
      /temporary/i,
      /rate limit/i,
    ];

    return recoverablePatterns.some(pattern => pattern.test(error.message));
  }

  /**
   * Add state listener
   */
  public onState(state: WorkflowState, callback: (context: WorkflowContext) => void): void {
    if (!this.stateListeners.has(state)) {
      this.stateListeners.set(state, []);
    }
    this.stateListeners.get(state)!.push(callback);
  }

  /**
   * Notify state listeners
   */
  private notifyStateListeners(state: WorkflowState, context: WorkflowContext): void {
    const listeners = this.stateListeners.get(state) || [];
    for (const listener of listeners) {
      try {
        listener(context);
      } catch (error) {
        // [REMOVED] console.error('State listener error:', error);
      }
    }
  }

  /**
   * Get current context
   */
  public getContext(): WorkflowContext | null {
    return this.context;
  }

  /**
   * Pause workflow
   */
  public async pause(): Promise<Result<WorkflowContext, Error>> {
    if (!this.context) {
      return R.err(new Error('Workflow not initialized'));
    }

    this.context.metadata.pauseCount++;
    return this.transition('pause');
  }

  /**
   * Resume workflow
   */
  public async resume(): Promise<Result<WorkflowContext, Error>> {
    if (!this.context) {
      return R.err(new Error('Workflow not initialized'));
    }

    return this.transition('resume');
  }

  /**
   * Cancel workflow
   */
  public async cancel(): Promise<Result<WorkflowContext, Error>> {
    if (!this.context) {
      return R.err(new Error('Workflow not initialized'));
    }

    return this.transition('cancel');
  }
}

/**
 * Convenience function to create and execute a workflow
 */
export async function executeWorkflow(
  requestId: string,
  userRequest: string,
  config?: Partial<WorkflowConfig>
): Promise<Result<WorkflowResult, Error>> {
  const engine = new WorkflowEngine(config);
  return engine.execute(requestId, userRequest);
}
