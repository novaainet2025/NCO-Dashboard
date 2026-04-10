/**
 * NCO Workflow Automation Plugin
 *
 * Discussion ↔ Plan ↔ Kanban 워크플로우 자동화
 *
 * @module plugin-system/plugins/workflow-automation
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import { WorkflowManager, getWorkflowManager, resetWorkflowManager } from './engine';
import type {
  WorkflowDefinition,
  WorkflowInstance,
  WorkflowContext,
  WorkflowEvent,
} from './types';
import { WORKFLOW_TEMPLATES } from './types';

// Re-export
export * from './types';
export * from './engine';

/**
 * Workflow Automation Plugin API
 */
interface WorkflowAutomationAPI {
  [key: string]: (...args: any[]) => any;

  /** 워크플로우 등록 */
  register(definition: WorkflowDefinition): void;

  /** 워크플로우 해제 */
  unregister(workflowId: string): void;

  /** 워크플로우 실행 */
  execute(
    workflowId: string,
    context?: Partial<WorkflowContext>
  ): Promise<WorkflowInstance>;

  /** 실행 일시정지 */
  pause(instanceId: string): Promise<void>;

  /** 실행 재개 */
  resume(instanceId: string): Promise<void>;

  /** 실행 취소 */
  cancel(instanceId: string): Promise<void>;

  /** 인스턴스 조회 */
  getInstance(instanceId: string): WorkflowInstance | undefined;

  /** 실행 중인 인스턴스 목록 */
  getRunningInstances(): WorkflowInstance[];

  /** 템플릿 목록 */
  getTemplates(): typeof WORKFLOW_TEMPLATES;

  /** 이벤트 구독 */
  onEvent(handler: (event: WorkflowEvent) => void): () => void;
}

/**
 * 워크플로우 자동화 플러그인
 */
export const workflowAutomationPlugin = createPlugin({
  metadata: {
    id: 'nco-workflow-automation',
    name: 'NCO Workflow Automation',
    version: '1.0.0',
    description: 'Discussion ↔ Plan ↔ Kanban 워크플로우 자동화',
    category: 'workflow',
    author: 'NCO Team',
    tags: ['workflow', 'automation', 'discussion', 'plan', 'kanban'],
    dependencies: ['nco-centralization', 'nco-parallel-optimizer'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      preventDuplicates: true,
      defaultTimeout: 300000, // 5분
      maxRetries: 3,
      continueOnError: false,
    },
    priority: 30,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Workflow Automation plugin loading...');

    getWorkflowManager();

    await ctx.storage.set('initialized', true);
    ctx.logger.info('Workflow manager initialized');
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Workflow Automation plugin unloading...');
    resetWorkflowManager();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Workflow Automation plugin enabled');

    const manager = getWorkflowManager();

    // 기본 워크플로우 템플릿 등록
    registerBuiltinWorkflows(manager);

    // 이벤트 포워딩
    manager.onEvent((event) => {
      ctx.events.emit(`workflow:${event.type}`, event);
    });

    // 트리거 이벤트 리스닝
    ctx.events.on('discussion:completed', (data) => {
      ctx.logger.debug('Discussion completed, checking for workflow triggers');
      // 자동 워크플로우 트리거 가능
    });

    ctx.events.on('plan:approved', (data) => {
      ctx.logger.debug('Plan approved, checking for workflow triggers');
      // 자동 워크플로우 트리거 가능
    });

    ctx.events.emit('workflow-automation:ready', {
      templates: Object.keys(WORKFLOW_TEMPLATES),
    });
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Workflow Automation plugin disabled');

    // 실행 중인 워크플로우 취소
    const manager = getWorkflowManager();
    const running = manager.getRunningInstances();

    for (const instance of running) {
      await manager.cancel(instance.id);
    }

    ctx.events.emit('workflow-automation:disabled', {});
  },

  getAPI: (ctx: PluginContext): WorkflowAutomationAPI => {
    const manager = getWorkflowManager();

    return {
      register: (definition: WorkflowDefinition) => {
        ctx.logger.info(`Registering workflow: ${definition.id}`);
        manager.register(definition);
      },

      unregister: (workflowId: string) => {
        ctx.logger.info(`Unregistering workflow: ${workflowId}`);
        manager.unregister(workflowId);
      },

      execute: async (
        workflowId: string,
        context?: Partial<WorkflowContext>
      ) => {
        ctx.logger.info(`Executing workflow: ${workflowId}`);
        return manager.execute(workflowId, context);
      },

      pause: async (instanceId: string) => {
        ctx.logger.info(`Pausing workflow: ${instanceId}`);
        return manager.pause(instanceId);
      },

      resume: async (instanceId: string) => {
        ctx.logger.info(`Resuming workflow: ${instanceId}`);
        return manager.resume(instanceId);
      },

      cancel: async (instanceId: string) => {
        ctx.logger.info(`Cancelling workflow: ${instanceId}`);
        return manager.cancel(instanceId);
      },

      getInstance: (instanceId: string) => manager.getInstance(instanceId),

      getRunningInstances: () => manager.getRunningInstances(),

      getTemplates: () => WORKFLOW_TEMPLATES,

      onEvent: (handler) => manager.onEvent(handler),
    };
  },
});

/**
 * 기본 워크플로우 템플릿 등록
 */
function registerBuiltinWorkflows(manager: WorkflowManager): void {
  // 1. 토론 → 계획 → 칸반 전체 흐름
  manager.register({
    id: WORKFLOW_TEMPLATES.DISCUSSION_TO_KANBAN,
    name: 'Discussion to Kanban',
    version: '1.0.0',
    description: '토론 결과를 계획으로 변환하고 칸반 태스크로 생성',
    triggers: [{ type: 'manual' }],
    settings: {
      preventDuplicates: true,
      continueOnError: false,
    },
    steps: [
      {
        id: 'discussion',
        name: 'Start Discussion',
        type: 'discussion',
        config: {
          type: 'discussion',
          topic: '{{topic}}',
          participants: ['claude-code', 'gemini'],
          mode: 'discussion',
          rounds: 3,
          realtime: true,
        },
        next: 'create-plan',
      },
      {
        id: 'create-plan',
        name: 'Create Plan from Discussion',
        type: 'plan',
        config: {
          type: 'plan',
          action: 'create',
          fromDiscussion: true,
        },
        next: 'create-tasks',
      },
      {
        id: 'create-tasks',
        name: 'Create Kanban Tasks',
        type: 'task',
        config: {
          type: 'task',
          action: 'create',
          fromPlan: true,
          batch: true,
        },
        next: 'notify',
      },
      {
        id: 'notify',
        name: 'Notify Completion',
        type: 'notify',
        config: {
          type: 'notify',
          channel: 'console',
          message: 'Workflow completed: Discussion → Plan → Kanban',
        },
      },
    ],
  });

  // 2. 계획 승인 후 태스크 생성
  manager.register({
    id: WORKFLOW_TEMPLATES.PLAN_TO_TASKS,
    name: 'Plan to Tasks',
    version: '1.0.0',
    description: '승인된 계획에서 칸반 태스크 자동 생성',
    triggers: [{ type: 'plan_approved' }],
    steps: [
      {
        id: 'create-tasks',
        name: 'Create Tasks from Plan',
        type: 'task',
        config: {
          type: 'task',
          action: 'create',
          fromPlan: true,
          batch: true,
        },
      },
    ],
  });

  // 3. 자동 코드 리뷰
  manager.register({
    id: WORKFLOW_TEMPLATES.AUTO_CODE_REVIEW,
    name: 'Auto Code Review',
    version: '1.0.0',
    description: '여러 AI를 통한 자동 코드 리뷰',
    triggers: [{ type: 'manual' }],
    steps: [
      {
        id: 'review',
        name: 'Multi-AI Code Review',
        type: 'discussion',
        config: {
          type: 'discussion',
          topic: 'Code Review: {{files}}',
          participants: ['claude-code', 'gemini', 'cursor-agent'],
          mode: 'parallel',
        },
      },
    ],
  });

  // 4. 버그 자동 수정
  manager.register({
    id: WORKFLOW_TEMPLATES.AUTO_BUG_FIX,
    name: 'Auto Bug Fix',
    version: '1.0.0',
    description: 'AI를 통한 자동 버그 수정',
    triggers: [{ type: 'manual' }],
    settings: {
      retries: 2,
    },
    steps: [
      {
        id: 'analyze',
        name: 'Analyze Bug',
        type: 'ai_execute',
        config: {
          type: 'ai_execute',
          provider: 'claude-code',
          prompt: 'Analyze this bug and suggest a fix: {{bugDescription}}',
        },
        next: 'fix',
        retry: {
          maxAttempts: 2,
          delay: 1000,
          backoff: 'exponential',
        },
      },
      {
        id: 'fix',
        name: 'Apply Fix',
        type: 'ai_execute',
        config: {
          type: 'ai_execute',
          provider: 'claude-code',
          prompt: 'Apply the suggested fix',
        },
      },
    ],
  });
}

export default workflowAutomationPlugin;
