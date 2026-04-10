/**
 * NCO Workflow Engine
 *
 * 워크플로우 실행 엔진 구현
 *
 * @module plugin-system/plugins/workflow-automation/engine
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid';
import type {
  IWorkflowManager,
  WorkflowDefinition,
  WorkflowInstance,
  WorkflowContext,
  WorkflowStep,
  WorkflowStepResult,
  WorkflowEvent,
  WorkflowStatus,
} from './types';

import { pluginLogger } from '../../logger';
// ============================================================================
// Event Emitter
// ============================================================================

type EventHandler = (event: WorkflowEvent) => void;

class WorkflowEventEmitter {
  private handlers = new Set<EventHandler>();

  on(handler: EventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  emit(event: WorkflowEvent): void {
    for (const handler of this.handlers) {
      try {
        handler(event);
      } catch (error) {
        pluginLogger.error('Workflow event handler error:', error);
      }
    }
  }
}

// ============================================================================
// Workflow Manager Implementation
// ============================================================================

/**
 * 워크플로우 관리자
 */
export class WorkflowManager implements IWorkflowManager {
  private definitions = new Map<string, WorkflowDefinition>();
  private instances = new Map<string, WorkflowInstance>();
  private events = new WorkflowEventEmitter();
  private locks = new Set<string>(); // 중복 실행 방지

  /**
   * 워크플로우 등록
   */
  register(definition: WorkflowDefinition): void {
    this.definitions.set(definition.id, definition);
    this.events.emit({ type: 'workflow:registered', workflowId: definition.id });
  }

  /**
   * 워크플로우 해제
   */
  unregister(workflowId: string): void {
    this.definitions.delete(workflowId);
  }

  /**
   * 워크플로우 실행
   */
  async execute(
    workflowId: string,
    context?: Partial<WorkflowContext>
  ): Promise<WorkflowInstance> {
    const definition = this.definitions.get(workflowId);
    if (!definition) {
      throw new Error(`Workflow not found: ${workflowId}`);
    }

    // 중복 실행 방지
    if (definition.settings?.preventDuplicates && this.locks.has(workflowId)) {
      throw new Error(`Workflow already running: ${workflowId}`);
    }

    if (definition.settings?.preventDuplicates) {
      this.locks.add(workflowId);
    }

    // 인스턴스 생성
    const instance: WorkflowInstance = {
      id: uuidv4(),
      workflowId,
      version: definition.version,
      status: 'running',
      context: {
        workspace: context?.workspace || 'default',
        sessionId: context?.sessionId,
        triggerData: context?.triggerData,
        variables: context?.variables || {},
      },
      stepResults: new Map(),
      startedAt: new Date().toISOString(),
    };

    this.instances.set(instance.id, instance);
    this.events.emit({ type: 'workflow:start', instanceId: instance.id, workflowId });

    try {
      // 첫 번째 단계 실행
      await this.executeWorkflow(instance, definition);

      instance.status = 'completed';
      instance.completedAt = new Date().toISOString();
      this.events.emit({ type: 'workflow:complete', instanceId: instance.id, success: true });
    } catch (error) {
      instance.status = 'failed';
      instance.error = error instanceof Error ? error.message : 'Unknown error';
      instance.completedAt = new Date().toISOString();
      this.events.emit({
        type: 'workflow:error',
        instanceId: instance.id,
        error: instance.error,
      });
    } finally {
      if (definition.settings?.preventDuplicates) {
        this.locks.delete(workflowId);
      }
    }

    return instance;
  }

  /**
   * 실행 일시정지
   */
  async pause(instanceId: string): Promise<void> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance not found: ${instanceId}`);
    }

    if (instance.status === 'running') {
      instance.status = 'paused';
      this.events.emit({ type: 'workflow:paused', instanceId });
    }
  }

  /**
   * 실행 재개
   */
  async resume(instanceId: string): Promise<void> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance not found: ${instanceId}`);
    }

    if (instance.status === 'paused') {
      instance.status = 'running';
      this.events.emit({ type: 'workflow:resumed', instanceId });

      // 현재 단계부터 재개
      const definition = this.definitions.get(instance.workflowId);
      if (definition && instance.currentStepId) {
        await this.executeFromStep(instance, definition, instance.currentStepId);
      }
    }
  }

  /**
   * 실행 취소
   */
  async cancel(instanceId: string): Promise<void> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Instance not found: ${instanceId}`);
    }

    instance.status = 'cancelled';
    instance.completedAt = new Date().toISOString();
    this.events.emit({ type: 'workflow:cancelled', instanceId });
  }

  /**
   * 인스턴스 조회
   */
  getInstance(instanceId: string): WorkflowInstance | undefined {
    return this.instances.get(instanceId);
  }

  /**
   * 실행 중인 인스턴스 목록
   */
  getRunningInstances(): WorkflowInstance[] {
    return Array.from(this.instances.values()).filter((i) => i.status === 'running');
  }

  /**
   * 이벤트 구독
   */
  onEvent(handler: (event: WorkflowEvent) => void): () => void {
    return this.events.on(handler);
  }

  // ============================================================================
  // Private: Execution
  // ============================================================================

  private async executeWorkflow(
    instance: WorkflowInstance,
    definition: WorkflowDefinition
  ): Promise<void> {
    if (definition.steps.length === 0) {
      return;
    }

    // 첫 번째 단계부터 시작
    const firstStep = definition.steps[0];
    await this.executeFromStep(instance, definition, firstStep.id);
  }

  private async executeFromStep(
    instance: WorkflowInstance,
    definition: WorkflowDefinition,
    startStepId: string
  ): Promise<void> {
    let currentStepId: string | undefined = startStepId;

    while (currentStepId && instance.status === 'running') {
      const step = definition.steps.find((s) => s.id === currentStepId);
      if (!step) {
        throw new Error(`Step not found: ${currentStepId}`);
      }

      instance.currentStepId = currentStepId;

      try {
        const result = await this.executeStep(instance, step);
        instance.stepResults.set(step.id, result);

        if (!result.success && step.onError) {
          currentStepId = step.onError;
        } else {
          currentStepId = this.getNextStep(step, result, instance.context);
        }
      } catch (error) {
        const errorResult: WorkflowStepResult = {
          stepId: step.id,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          executionTime: 0,
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          retryCount: 0,
        };
        instance.stepResults.set(step.id, errorResult);

        if (step.onError) {
          currentStepId = step.onError;
        } else if (!definition.settings?.continueOnError) {
          throw error;
        } else {
          currentStepId = this.getNextStep(step, errorResult, instance.context);
        }
      }
    }
  }

  private async executeStep(
    instance: WorkflowInstance,
    step: WorkflowStep
  ): Promise<WorkflowStepResult> {
    this.events.emit({ type: 'step:start', instanceId: instance.id, stepId: step.id });

    const startTime = Date.now();
    const maxRetries = step.retry?.maxAttempts || 0;
    let lastError: string | undefined;
    let retryCount = 0;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const output = await this.executeStepByType(instance, step);

        const result: WorkflowStepResult = {
          stepId: step.id,
          success: true,
          output,
          executionTime: Date.now() - startTime,
          startedAt: new Date(startTime).toISOString(),
          completedAt: new Date().toISOString(),
          retryCount,
        };

        this.events.emit({
          type: 'step:complete',
          instanceId: instance.id,
          stepId: step.id,
          success: true,
        });

        return result;
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'Unknown error';
        retryCount = attempt;

        if (attempt < maxRetries) {
          this.events.emit({
            type: 'step:retry',
            instanceId: instance.id,
            stepId: step.id,
            retryCount: attempt + 1,
          });

          const delay = step.retry?.delay || 1000;
          const backoff = step.retry?.backoff === 'exponential' ? Math.pow(2, attempt) : 1;
          await this.delay(delay * backoff);
        }
      }
    }

    const failedResult: WorkflowStepResult = {
      stepId: step.id,
      success: false,
      error: lastError,
      executionTime: Date.now() - startTime,
      startedAt: new Date(startTime).toISOString(),
      completedAt: new Date().toISOString(),
      retryCount,
    };

    this.events.emit({
      type: 'step:error',
      instanceId: instance.id,
      stepId: step.id,
      error: lastError || 'Unknown error',
    });

    return failedResult;
  }

  private async executeStepByType(
    instance: WorkflowInstance,
    step: WorkflowStep
  ): Promise<unknown> {
    const config = step.config;

    switch (config.type) {
      case 'discussion':
        return this.executeDiscussionStep(instance, config);

      case 'plan':
        return this.executePlanStep(instance, config);

      case 'task':
        return this.executeTaskStep(instance, config);

      case 'ai_execute':
        return this.executeAIStep(instance, config);

      case 'condition':
        return this.executeConditionStep(instance, config);

      case 'parallel':
        return this.executeParallelStep(instance, config);

      case 'wait':
        return this.executeWaitStep(instance, config);

      case 'notify':
        return this.executeNotifyStep(instance, config);

      case 'custom':
        return this.executeCustomStep(instance, config);

      default:
        throw new Error(`Unknown step type: ${(config as { type: string }).type}`);
    }
  }

  // ============================================================================
  // Private: Step Executors
  // ============================================================================

  private async executeDiscussionStep(
    instance: WorkflowInstance,
    config: { type: 'discussion'; topic: string; participants: string[]; mode: string; rounds?: number }
  ): Promise<unknown> {
    // 실제 구현에서는 NCO Discussion API 호출
    const topic = this.interpolate(config.topic, instance.context);

    pluginLogger.info(`[Workflow] Creating discussion: ${topic}`);
    pluginLogger.info(`[Workflow] Participants: ${config.participants.join(', ')}`);

    // 시뮬레이션: 토론 결과
    const result = {
      id: uuidv4(),
      topic,
      participants: config.participants,
      summary: `Discussion completed on: ${topic}`,
      messages: [],
    };

    // 컨텍스트에 저장
    instance.context.discussionResult = result;

    return result;
  }

  private async executePlanStep(
    instance: WorkflowInstance,
    config: { type: 'plan'; action: string; planData?: Record<string, unknown>; fromDiscussion?: boolean }
  ): Promise<unknown> {
    // 실제 구현에서는 NCO Plan API 호출
    pluginLogger.info(`[Workflow] Plan action: ${config.action}`);

    if (config.fromDiscussion && instance.context.discussionResult) {
      // 토론 결과에서 계획 생성
      const plan = {
        id: uuidv4(),
        title: instance.context.discussionResult.topic,
        phases: [],
        fromDiscussion: instance.context.discussionResult.id,
      };
      instance.context.planData = plan;
      return plan;
    }

    return { action: config.action, data: config.planData };
  }

  private async executeTaskStep(
    instance: WorkflowInstance,
    config: { type: 'task'; action: string; taskData?: Record<string, unknown>; fromPlan?: boolean; batch?: boolean }
  ): Promise<unknown> {
    // 실제 구현에서는 NCO Task/Kanban API 호출
    pluginLogger.info(`[Workflow] Task action: ${config.action}`);

    if (config.fromPlan && instance.context.planData) {
      // 계획에서 태스크 생성
      const tasks = [
        {
          id: uuidv4(),
          title: `Task from plan: ${instance.context.planData.title}`,
          status: 'pending',
        },
      ];
      instance.context.tasks = tasks;
      return tasks;
    }

    return { action: config.action, data: config.taskData };
  }

  private async executeAIStep(
    instance: WorkflowInstance,
    config: { type: 'ai_execute'; provider: string; prompt: string; timeout?: number }
  ): Promise<unknown> {
    // 실제 구현에서는 CLI Adapter를 통해 AI 실행
    const prompt = this.interpolate(config.prompt, instance.context);
    pluginLogger.info(`[Workflow] AI Execute: ${config.provider}`);
    pluginLogger.info(`[Workflow] Prompt: ${prompt.substring(0, 100)}...`);

    // 시뮬레이션
    await this.delay(500);
    return { provider: config.provider, response: `AI response for: ${prompt.substring(0, 50)}...` };
  }

  private async executeConditionStep(
    instance: WorkflowInstance,
    config: { type: 'condition'; expression: string; onTrue: string; onFalse: string }
  ): Promise<unknown> {
    // 조건 평가 (간단한 구현)
    const result = this.evaluateExpression(config.expression, instance.context);
    return { condition: config.expression, result, nextStep: result ? config.onTrue : config.onFalse };
  }

  private async executeParallelStep(
    instance: WorkflowInstance,
    config: { type: 'parallel'; branches: string[]; waitFor: string }
  ): Promise<unknown> {
    // 병렬 실행 (여기서는 시뮬레이션)
    pluginLogger.info(`[Workflow] Parallel execution: ${config.branches.join(', ')}`);
    return { branches: config.branches, waitFor: config.waitFor };
  }

  private async executeWaitStep(
    instance: WorkflowInstance,
    config: { type: 'wait'; duration?: number; event?: string; timeout?: number }
  ): Promise<unknown> {
    if (config.duration) {
      await this.delay(config.duration);
    }
    return { waited: config.duration || 0 };
  }

  private async executeNotifyStep(
    instance: WorkflowInstance,
    config: { type: 'notify'; channel: string; message: string; webhookUrl?: string }
  ): Promise<unknown> {
    const message = this.interpolate(config.message, instance.context);

    switch (config.channel) {
      case 'console':
        pluginLogger.info(`[Workflow Notify] ${message}`);
        break;
      case 'event':
        // 이벤트 발행
        break;
      case 'webhook':
        // 웹훅 호출
        break;
    }

    return { channel: config.channel, message };
  }

  private async executeCustomStep(
    instance: WorkflowInstance,
    config: { type: 'custom'; handlerId: string; params?: Record<string, unknown> }
  ): Promise<unknown> {
    pluginLogger.info(`[Workflow] Custom step: ${config.handlerId}`);
    return { handlerId: config.handlerId, params: config.params };
  }

  // ============================================================================
  // Private: Utilities
  // ============================================================================

  private getNextStep(
    step: WorkflowStep,
    result: WorkflowStepResult,
    context: WorkflowContext
  ): string | undefined {
    if (!step.next) {
      return undefined;
    }

    if (typeof step.next === 'string') {
      return step.next;
    }

    // 조건부 다음 단계
    for (const condition of step.next) {
      if (this.evaluateExpression(condition.condition, context)) {
        return condition.next;
      }
    }

    return undefined;
  }

  private interpolate(template: string, context: WorkflowContext): string {
    return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
      const value = this.getNestedValue(context as unknown as Record<string, unknown>, key.trim());
      return value !== undefined ? String(value) : `{{${key}}}`;
    });
  }

  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce((acc: unknown, part) => {
      if (acc && typeof acc === 'object' && part in acc) {
        return (acc as Record<string, unknown>)[part];
      }
      return undefined;
    }, obj);
  }

  private evaluateExpression(expression: string, context: WorkflowContext): boolean {
    // 간단한 표현식 평가 (실제 구현에서는 안전한 평가 필요)
    try {
      // 변수 치환
      const replaced = expression.replace(/\b([a-zA-Z_][a-zA-Z0-9_.]*)\b/g, (match) => {
        const value = this.getNestedValue(context as unknown as Record<string, unknown>, match);
        if (value === undefined) return match;
        if (typeof value === 'string') return `"${value}"`;
        return String(value);
      });

      // 주의: eval은 보안 위험이 있으므로 실제 구현에서는 안전한 파서 사용
      return Boolean(eval(replaced));
    } catch {
      return false;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Singleton
// ============================================================================

let managerInstance: WorkflowManager | null = null;

export function getWorkflowManager(): WorkflowManager {
  if (!managerInstance) {
    managerInstance = new WorkflowManager();
  }
  return managerInstance;
}

export function resetWorkflowManager(): void {
  managerInstance = null;
}
