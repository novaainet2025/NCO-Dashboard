/**
import { Check, Filter } from 'lucide-react';

 * Task Master Engine
 * 모든 AI와 NCO Dashboard 기능을 테스트하고 협업하는 핵심 엔진
 */

import { ncoClient, type AIProvider } from '../nco-client';
import type {
  TaskDefinition,
  TaskResult,
  TaskPhase,
  TaskError,
  TaskMasterEvent,
  TaskMasterEventType,
  PipelineConfig,
  PipelineState,
  PipelineStage,
  AICapability,
  AIAssignment,
  TaskMasterReport,
} from './types';
import { ALL_TASKS, getTaskById } from './task-definitions';

// ============ AI Capability Configuration ============

const AI_CAPABILITIES: AICapability[] = [
  {
    ai: 'gemini',
    strengths: ['api-test', 'e2e-test', 'performance'],
    availability: true,
    currentLoad: 0,
    avgResponseTime: 8000,
    successRate: 0.9,
  },
  {
    ai: 'codex',
    strengths: ['code-review', 'optimization'],
    availability: false, // Rate limited
    currentLoad: 0,
    avgResponseTime: 15000,
    successRate: 0.7,
  },
  {
    ai: 'ollama',
    strengths: ['worker-test', 'performance', 'api-test'],
    availability: true,
    currentLoad: 0,
    avgResponseTime: 4000,
    successRate: 0.95,
  },
  {
    ai: 'claude-code',
    strengths: ['code-review', 'error-analysis', 'optimization', 'integration'],
    availability: true,
    currentLoad: 0,
    avgResponseTime: 6000,
    successRate: 0.95,
  },
  {
    ai: 'copilot',
    strengths: ['code-review', 'e2e-test', 'integration'],
    availability: true,
    currentLoad: 0,
    avgResponseTime: 7000,
    successRate: 0.9,
  },
  {
    ai: 'cursor-agent',
    strengths: ['websocket-test', 'error-analysis', 'optimization', 'integration'],
    availability: true,
    currentLoad: 0,
    avgResponseTime: 7500,
    successRate: 0.88,
  },
];

// ============ Default Pipeline Configuration ============

const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  id: 'task-master-pipeline',
  name: 'NCO Complete Test Pipeline',
  stages: [
    'init',
    'api-testing',
    'worker-testing',
    'integration',
    'analysis',
    'review',
    'optimization',
    'report',
    'complete',
  ],
  autoProgress: true,
  stopOnError: false,
  parallelTasks: true,
  maxConcurrent: 4,
};

// ============ Task Master Engine Class ============

export class TaskMasterEngine {
  private pipeline: PipelineState | null = null;
  private eventListeners: Map<TaskMasterEventType | '*', Array<(event: TaskMasterEvent) => void>> = new Map();
  private aiCapabilities: AICapability[] = [...AI_CAPABILITIES];
  private taskQueue: TaskDefinition[] = [];
  private runningTasks: Map<string, { taskId: string; ncoTaskId: string; ai: AIProvider }> = new Map();
  private pollInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.updateAIAvailability();
  }

  // ============ Event System ============

  on(eventType: TaskMasterEventType | '*', callback: (event: TaskMasterEvent) => void): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  off(eventType: TaskMasterEventType | '*', callback: (event: TaskMasterEvent) => void): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  private emit(event: TaskMasterEvent): void {
    // Emit to specific listeners
    const listeners = this.eventListeners.get(event.type) || [];
    listeners.forEach(cb => cb(event));

    // Emit to wildcard listeners
    const wildcardListeners = this.eventListeners.get('*') || [];
    wildcardListeners.forEach(cb => cb(event));
  }

  // ============ Pipeline Management ============

  async startPipeline(config: Partial<PipelineConfig> = {}): Promise<string> {
    const pipelineConfig = { ...DEFAULT_PIPELINE_CONFIG, ...config };

    this.pipeline = {
      id: `pipeline-${Date.now()}`,
      config: pipelineConfig,
      currentStage: 'init',
      stageProgress: {} as Record<PipelineStage, number>,
      tasks: new Map(),
      startTime: Date.now(),
      status: 'running',
      errors: [],
    };

    // Initialize stage progress
    pipelineConfig.stages.forEach(stage => {
      this.pipeline!.stageProgress[stage] = 0;
    });

    this.emit({
      type: 'pipeline:start',
      timestamp: Date.now(),
      data: { pipelineId: this.pipeline.id },
    });

    // Start the pipeline execution
    await this.executePipeline();

    return this.pipeline.id;
  }

  async pausePipeline(): Promise<void> {
    if (this.pipeline && this.pipeline.status === 'running') {
      this.pipeline.status = 'paused';
      if (this.pollInterval) {
        clearInterval(this.pollInterval);
        this.pollInterval = null;
      }
    }
  }

  async resumePipeline(): Promise<void> {
    if (this.pipeline && this.pipeline.status === 'paused') {
      this.pipeline.status = 'running';
      await this.executePipeline();
    }
  }

  async stopPipeline(): Promise<void> {
    if (this.pipeline) {
      this.pipeline.status = 'failed';
      this.pipeline.endTime = Date.now();
      if (this.pollInterval) {
        clearInterval(this.pollInterval);
        this.pollInterval = null;
      }
    }
  }

  getPipelineState(): PipelineState | null {
    return this.pipeline;
  }

  // ============ Pipeline Execution ============

  private async executePipeline(): Promise<void> {
    if (!this.pipeline || this.pipeline.status !== 'running') return;

    const stages = this.pipeline.config.stages;

    for (let i = 0; i < stages.length; i++) {
      if (this.pipeline.status !== 'running') break;

      const stage = stages[i];
      this.pipeline.currentStage = stage;

      this.emit({
        type: 'pipeline:stage-change',
        timestamp: Date.now(),
        data: { pipelineId: this.pipeline.id, stage },
      });

      await this.executeStage(stage);
      this.pipeline.stageProgress[stage] = 100;

      // Check if we should stop on errors
      if (this.pipeline.config.stopOnError && this.pipeline.errors.length > 0) {
        this.pipeline.status = 'failed';
        break;
      }
    }

    if (this.pipeline.status === 'running') {
      this.pipeline.status = 'completed';
      this.pipeline.endTime = Date.now();

      this.emit({
        type: 'pipeline:complete',
        timestamp: Date.now(),
        data: { pipelineId: this.pipeline.id },
      });
    }
  }

  private async executeStage(stage: PipelineStage): Promise<void> {
    if (!this.pipeline) return;

    const stageTasks = this.getTasksForStage(stage);
    if (stageTasks.length === 0) return;

    // Sort by priority
    stageTasks.sort((a, b) => b.priority - a.priority);

    // Filter out tasks with unmet dependencies
    const executableTasks = stageTasks.filter(task => {
      if (!task.dependencies || task.dependencies.length === 0) return true;
      return task.dependencies.every(depId => {
        const depResult = this.pipeline!.tasks.get(depId);
        return depResult && depResult.phase === 'completed';
      });
    });

    if (this.pipeline.config.parallelTasks) {
      // Execute tasks in parallel with max concurrent limit
      const batches = this.chunkArray(executableTasks, this.pipeline.config.maxConcurrent);
      for (const batch of batches) {
        await Promise.all(batch.map(task => this.executeTask(task)));
        // Update stage progress
        const completedInStage = stageTasks.filter(t => {
          const result = this.pipeline!.tasks.get(t.id);
          return result && (result.phase === 'completed' || result.phase === 'failed');
        }).length;
        this.pipeline.stageProgress[stage] = Math.round((completedInStage / stageTasks.length) * 100);
      }
    } else {
      // Execute tasks sequentially
      for (const task of executableTasks) {
        await this.executeTask(task);
        const completedInStage = stageTasks.filter(t => {
          const result = this.pipeline!.tasks.get(t.id);
          return result && (result.phase === 'completed' || result.phase === 'failed');
        }).length;
        this.pipeline.stageProgress[stage] = Math.round((completedInStage / stageTasks.length) * 100);
      }
    }
  }

  private getTasksForStage(stage: PipelineStage): TaskDefinition[] {
    const stageMapping: Record<PipelineStage, string[]> = {
      'init': [],
      'api-testing': ['api-test'],
      'worker-testing': ['worker-test'],
      'integration': ['integration', 'websocket-test'],
      'analysis': ['e2e-test', 'performance'],
      'review': ['code-review'],
      'optimization': ['optimization', 'error-analysis'],
      'report': [],
      'complete': [],
    };

    const categories = stageMapping[stage] || [];
    return ALL_TASKS.filter(task => categories.includes(task.category));
  }

  // ============ Task Execution ============

  private async executeTask(task: TaskDefinition): Promise<TaskResult> {
    if (!this.pipeline) throw new Error('No pipeline running');

    const assignment = this.assignAI(task);
    const ai = assignment.primaryAI;

    const taskResult: TaskResult = {
      taskId: task.id,
      phase: 'running',
      ai,
      startTime: Date.now(),
      retryCount: 0,
    };

    this.pipeline.tasks.set(task.id, taskResult);

    this.emit({
      type: 'task:start',
      timestamp: Date.now(),
      data: { taskId: task.id, ai, pipelineId: this.pipeline.id },
    });

    try {
      // Submit task to NCO
      const submitResult = await ncoClient.submitTask({
        ai,
        prompt: task.prompt,
        task_name: `TaskMaster: ${task.name}`,
        timeout: task.timeout,
        metadata: {
          source: 'TaskMaster',
          category: task.category,
          taskMasterId: task.id,
        },
      });

      // Poll for result
      const result = await ncoClient.waitForTask(submitResult.taskId, ai, {
        maxWaitTime: task.timeout || 60000,
        onProgress: (progress) => {
          this.emit({
            type: 'task:progress',
            timestamp: Date.now(),
            data: {
              taskId: task.id,
              ai,
              progress: progress.progress || 0,
              pipelineId: this.pipeline!.id,
            },
          });
        },
      });

      taskResult.endTime = Date.now();
      taskResult.duration = taskResult.endTime - taskResult.startTime;

      if (result.status === 'completed') {
        taskResult.phase = 'completed';
        taskResult.result = result.result?.response || result.response || '';

        // Validate result if validator exists
        if (task.validator && !task.validator(taskResult.result)) {
          taskResult.phase = 'failed';
          taskResult.error = 'Validation failed';
          this.recordError(task.id, ai, 'VALIDATION_FAILED', 'Task validator returned false');
        }

        this.emit({
          type: 'task:complete',
          timestamp: Date.now(),
          data: {
            taskId: task.id,
            ai,
            result: taskResult.result,
            pipelineId: this.pipeline!.id,
          },
        });
      } else {
        taskResult.phase = 'failed';
        taskResult.error = result.error || result.result?.error || 'Task failed';
        this.recordError(task.id, ai, 'TASK_FAILED', taskResult.error);

        // Try fallback AI if available
        if (assignment.fallbackAI && taskResult.retryCount < (task.retryCount || 1)) {
          taskResult.retryCount++;
          return this.executeTaskWithAI(task, assignment.fallbackAI, taskResult);
        }
      }
    } catch (error) {
      taskResult.phase = 'failed';
      taskResult.error = error instanceof Error ? error.message : String(error);
      taskResult.endTime = Date.now();
      taskResult.duration = taskResult.endTime - taskResult.startTime;

      this.recordError(task.id, ai, 'EXECUTION_ERROR', taskResult.error);

      this.emit({
        type: 'task:error',
        timestamp: Date.now(),
        data: {
          taskId: task.id,
          ai,
          error: taskResult.error,
          pipelineId: this.pipeline!.id,
        },
      });
    }

    this.pipeline.tasks.set(task.id, taskResult);
    return taskResult;
  }

  private async executeTaskWithAI(
    task: TaskDefinition,
    ai: AIProvider,
    existingResult: TaskResult
  ): Promise<TaskResult> {
    existingResult.ai = ai;
    existingResult.startTime = Date.now();
    existingResult.phase = 'running';

    try {
      const submitResult = await ncoClient.submitTask({
        ai,
        prompt: task.prompt,
        task_name: `TaskMaster: ${task.name} (Retry)`,
        timeout: task.timeout,
      });

      const result = await ncoClient.waitForTask(submitResult.taskId, ai, {
        maxWaitTime: task.timeout || 60000,
      });

      existingResult.endTime = Date.now();
      existingResult.duration = existingResult.endTime - existingResult.startTime;

      if (result.status === 'completed') {
        existingResult.phase = 'completed';
        existingResult.result = result.result?.response || result.response || '';
      } else {
        existingResult.phase = 'failed';
        existingResult.error = result.error || 'Retry failed';
      }
    } catch (error) {
      existingResult.phase = 'failed';
      existingResult.error = error instanceof Error ? error.message : String(error);
      existingResult.endTime = Date.now();
    }

    return existingResult;
  }

  // ============ AI Assignment ============

  private assignAI(task: TaskDefinition): AIAssignment {
    if (task.assignedAI === 'auto') {
      return this.autoAssignAI(task);
    }

    if (Array.isArray(task.assignedAI)) {
      // For parallel/consensus tasks, return the first available
      const available = task.assignedAI.find(ai =>
        this.aiCapabilities.find(cap => cap.ai === ai && cap.availability)
      );
      return {
        taskId: task.id,
        primaryAI: available || task.assignedAI[0],
        fallbackAI: task.assignedAI[1],
        mode: task.assignedAI.length > 1 ? 'parallel' : 'single',
      };
    }

    return {
      taskId: task.id,
      primaryAI: task.assignedAI,
      mode: 'single',
    };
  }

  private autoAssignAI(task: TaskDefinition): AIAssignment {
    // Find best AI based on category strengths and availability
    const candidates = this.aiCapabilities
      .filter(cap => cap.availability)
      .filter(cap => cap.strengths.includes(task.category))
      .sort((a, b) => {
        // Score based on success rate, response time, and current load
        const scoreA = a.successRate * 100 - a.currentLoad - (a.avgResponseTime / 1000);
        const scoreB = b.successRate * 100 - b.currentLoad - (b.avgResponseTime / 1000);
        return scoreB - scoreA;
      });

    if (candidates.length === 0) {
      // Fallback to any available AI
      const available = this.aiCapabilities.filter(cap => cap.availability);
      return {
        taskId: task.id,
        primaryAI: available[0]?.ai || 'ollama',
        mode: 'single',
      };
    }

    return {
      taskId: task.id,
      primaryAI: candidates[0].ai,
      fallbackAI: candidates[1]?.ai,
      mode: 'single',
    };
  }

  private async updateAIAvailability(): Promise<void> {
    try {
      const response = await fetch('/api/daemons');
      const data = await response.json();

      if (data.daemons) {
        for (const daemon of data.daemons) {
          const ai = daemon.name.replace('nco-', '').replace('-worker', '') as AIProvider;
          const capability = this.aiCapabilities.find(c => c.ai === ai);
          if (capability) {
            capability.availability = daemon.status === 'online';
          }
        }
      }
    } catch (error) {
      // [REMOVED] console.warn('Failed to update AI availability:', error);
    }
  }

  // ============ Error Handling ============

  private recordError(taskId: string, ai: AIProvider, code: string, message: string): void {
    if (!this.pipeline) return;

    const error: TaskError = {
      taskId,
      ai,
      code,
      message,
      timestamp: Date.now(),
      recoverable: code !== 'CRITICAL_ERROR',
    };

    this.pipeline.errors.push(error);

    this.emit({
      type: 'pipeline:error',
      timestamp: Date.now(),
      data: {
        pipelineId: this.pipeline.id,
        taskId,
        ai,
        error: message,
      },
    });
  }

  // ============ Report Generation ============

  generateReport(): TaskMasterReport | null {
    if (!this.pipeline) return null;

    const tasks = Array.from(this.pipeline.tasks.values());
    const completed = tasks.filter(t => t.phase === 'completed').length;
    const failed = tasks.filter(t => t.phase === 'failed').length;
    const skipped = tasks.filter(t => t.phase === 'skipped').length;

    const aiStats: TaskMasterReport['aiStats'] = {} as TaskMasterReport['aiStats'];
    const categoryStats: TaskMasterReport['categoryStats'] = {} as TaskMasterReport['categoryStats'];

    // Calculate AI stats
    for (const cap of this.aiCapabilities) {
      const aiTasks = tasks.filter(t => t.ai === cap.ai);
      aiStats[cap.ai] = {
        tasksAssigned: aiTasks.length,
        tasksCompleted: aiTasks.filter(t => t.phase === 'completed').length,
        avgResponseTime: aiTasks.length > 0
          ? aiTasks.reduce((sum, t) => sum + (t.duration || 0), 0) / aiTasks.length
          : 0,
        errors: aiTasks.filter(t => t.phase === 'failed').length,
      };
    }

    // Calculate category stats
    for (const task of ALL_TASKS) {
      if (!categoryStats[task.category]) {
        categoryStats[task.category] = { total: 0, passed: 0, failed: 0 };
      }
      categoryStats[task.category].total++;

      const result = this.pipeline.tasks.get(task.id);
      if (result?.phase === 'completed') {
        categoryStats[task.category].passed++;
      } else if (result?.phase === 'failed') {
        categoryStats[task.category].failed++;
      }
    }

    // Generate recommendations
    const recommendations: string[] = [];

    if (failed > 0) {
      recommendations.push(`${failed}개의 실패한 태스크를 검토하세요.`);
    }

    for (const [ai, stats] of Object.entries(aiStats)) {
      if (stats.errors > stats.tasksCompleted) {
        recommendations.push(`${ai}의 에러율이 높습니다. 설정을 확인하세요.`);
      }
      if (stats.avgResponseTime > 30000) {
        recommendations.push(`${ai}의 평균 응답 시간이 30초를 초과합니다. 최적화가 필요합니다.`);
      }
    }

    return {
      pipelineId: this.pipeline.id,
      startTime: this.pipeline.startTime,
      endTime: this.pipeline.endTime || Date.now(),
      duration: (this.pipeline.endTime || Date.now()) - this.pipeline.startTime,
      summary: {
        totalTasks: tasks.length,
        completed,
        failed,
        skipped,
        successRate: tasks.length > 0 ? completed / tasks.length : 0,
      },
      aiStats,
      categoryStats,
      errors: this.pipeline.errors,
      recommendations,
      visualData: {
        progressTimeline: [],
        aiWorkload: Object.fromEntries(
          this.aiCapabilities.map(cap => [cap.ai, aiStats[cap.ai]?.tasksAssigned || 0])
        ) as Record<AIProvider, number>,
        stageResults: Object.fromEntries(
          this.pipeline.config.stages.map(stage => [
            stage,
            this.pipeline!.stageProgress[stage] === 100 ? 'passed' : 'skipped'
          ])
        ) as Record<PipelineStage, 'passed' | 'failed' | 'skipped'>,
      },
    };
  }

  // ============ Utility Methods ============

  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
}

// ============ Singleton Instance ============

export const taskMaster = new TaskMasterEngine();
