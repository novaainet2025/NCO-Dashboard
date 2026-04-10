/**
import { Edit } from 'lucide-react';

 * Agent Workflow System
 *
 * Cursor 2.0 / Windsurf Cascade 스타일의 에이전트 워크플로우
 * - ReAct (Reason + Act) 패턴
 * - Plan → Edit → Test → Iterate 사이클
 * - Tool Calling 아키텍처
 * - 실시간 진행 상태 스트리밍
 */

import { ncoClient, type AIProvider, type TaskResult } from './nco-client';
import { getSystemPrompt } from './chat-config';
import { chatSessionManager } from './chat-session-manager';

// ============================================================================
// Types
// ============================================================================

/** 에이전트 상태 */
export type AgentPhase =
  | 'idle'
  | 'thinking'      // 분석 중
  | 'planning'      // 계획 수립 중
  | 'executing'     // 실행 중
  | 'testing'       // 테스트 중
  | 'reviewing'     // 검토 중
  | 'iterating'     // 반복 개선 중
  | 'completed'
  | 'failed'
  | 'awaiting_input'; // 사용자 입력 대기

/** Tool Call 타입 */
export type ToolType =
  | 'read_file'
  | 'write_file'
  | 'edit_file'
  | 'search_code'
  | 'run_command'
  | 'run_test'
  | 'git_status'
  | 'git_commit'
  | 'ask_user'
  | 'create_checkpoint';

/** Tool Call */
export interface ToolCall {
  id: string;
  type: ToolType;
  params: Record<string, unknown>;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  result?: unknown;
  error?: string;
  startTime?: number;
  endTime?: number;
}

/** 실행 단계 */
export interface ExecutionStep {
  id: string;
  phase: AgentPhase;
  description: string;
  reasoning?: string;
  toolCalls: ToolCall[];
  output?: string;
  startTime: number;
  endTime?: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
}

/** 에이전트 계획 */
export interface AgentPlan {
  id: string;
  goal: string;
  steps: Array<{
    id: string;
    description: string;
    tools: ToolType[];
    dependencies?: string[];
    estimatedDuration?: number;
  }>;
  estimatedTotalDuration?: number;
  createdAt: number;
  updatedAt: number;
}

/** 워크플로우 상태 */
export interface WorkflowState {
  id: string;
  sessionId: string;
  phase: AgentPhase;
  input: string;
  plan?: AgentPlan;
  steps: ExecutionStep[];
  currentStepIndex: number;
  iterations: number;
  maxIterations: number;
  startTime: number;
  endTime?: number;
  error?: string;
  result?: {
    summary: string;
    changes: Array<{
      file: string;
      action: 'created' | 'modified' | 'deleted';
      description: string;
    }>;
    testsRun?: number;
    testsPassed?: number;
    gitCommit?: string;
  };
}

/** 워크플로우 이벤트 */
export type WorkflowEvent =
  | { type: 'phase_change'; phase: AgentPhase; description?: string }
  | { type: 'step_start'; step: ExecutionStep }
  | { type: 'step_complete'; step: ExecutionStep }
  | { type: 'tool_call'; tool: ToolCall }
  | { type: 'tool_result'; tool: ToolCall }
  | { type: 'thinking'; content: string }
  | { type: 'plan_created'; plan: AgentPlan }
  | { type: 'iteration_complete'; iteration: number }
  | { type: 'user_input_required'; question: string; options?: string[] }
  | { type: 'complete'; result: WorkflowState['result'] }
  | { type: 'error'; error: string };

// ============================================================================
// Tool Implementations
// ============================================================================

const toolImplementations: Record<ToolType, (params: Record<string, unknown>) => Promise<unknown>> = {
  read_file: async (params) => {
    const { path } = params as { path: string };
    try {
      const response = await fetch(`/api/file-tree/read?path=${encodeURIComponent(path)}`);
      if (!response.ok) throw new Error(`Failed to read file: ${path}`);
      const data = await response.json();
      return { success: true, content: data.content };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },

  write_file: async (params) => {
    const { path, content } = params as { path: string; content: string };
    try {
      const response = await fetch('/api/file-tree/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, content }),
      });
      if (!response.ok) throw new Error(`Failed to write file: ${path}`);
      return { success: true, path };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },

  edit_file: async (params) => {
    const { path, oldString, newString } = params as {
      path: string;
      oldString: string;
      newString: string;
    };
    try {
      const response = await fetch('/api/file-tree/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, oldString, newString }),
      });
      if (!response.ok) throw new Error(`Failed to edit file: ${path}`);
      return { success: true, path };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },

  search_code: async (params) => {
    const { query, pattern } = params as { query: string; pattern?: string };
    try {
      const response = await fetch('/api/file-tree/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, pattern }),
      });
      if (!response.ok) throw new Error('Failed to search code');
      const data = await response.json();
      return { success: true, results: data.results };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },

  run_command: async (params) => {
    const { command, cwd } = params as { command: string; cwd?: string };
    try {
      const response = await fetch('/api/terminal/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, cwd }),
      });
      if (!response.ok) throw new Error('Failed to run command');
      const data = await response.json();
      return { success: true, output: data.output, exitCode: data.exitCode };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },

  run_test: async (params) => {
    const { testCommand, testFile } = params as { testCommand?: string; testFile?: string };
    const command = testCommand || `npm test ${testFile || ''}`.trim();
    return toolImplementations.run_command({ command });
  },

  git_status: async () => {
    return toolImplementations.run_command({ command: 'git status --porcelain' });
  },

  git_commit: async (params) => {
    const { message, files } = params as { message: string; files?: string[] };
    const addCommand = files ? `git add ${files.join(' ')}` : 'git add -A';
    const commitCommand = `git commit -m "${message.replace(/"/g, '\\"')}"`;
    return toolImplementations.run_command({ command: `${addCommand} && ${commitCommand}` });
  },

  ask_user: async (params) => {
    const { question } = params as { question: string; options?: string[] };
    // 실제로는 UI를 통해 사용자 입력을 받아야 함
    // 여기서는 이벤트만 발생시킴
    return { success: true, awaitingInput: true, question };
  },

  create_checkpoint: async (params) => {
    const { sessionId, label, gitCommit } = params as {
      sessionId: string;
      label?: string;
      gitCommit?: string;
    };
    const checkpoint = chatSessionManager.createCheckpoint(sessionId, {
      type: gitCommit ? 'git_commit' : 'manual',
      label,
      gitCommit,
    });
    return { success: !!checkpoint, checkpointId: checkpoint?.id };
  },
};

// ============================================================================
// Agent Workflow Class
// ============================================================================

export class AgentWorkflow {
  private state: WorkflowState;
  private eventListeners: Set<(event: WorkflowEvent) => void> = new Set();
  private abortController: AbortController | null = null;
  private userInputResolver: ((input: string) => void) | null = null;

  constructor(sessionId: string, input: string) {
    this.state = {
      id: `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      sessionId,
      phase: 'idle',
      input,
      steps: [],
      currentStepIndex: 0,
      iterations: 0,
      maxIterations: 5,
      startTime: Date.now(),
    };
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * 워크플로우 시작
   */
  async start(options?: {
    primaryAI?: AIProvider;
    autoApprove?: boolean;
    maxIterations?: number;
  }): Promise<WorkflowState> {
    this.abortController = new AbortController();

    if (options?.maxIterations) {
      this.state.maxIterations = options.maxIterations;
    }

    try {
      // Phase 1: Thinking
      await this.runThinkingPhase(options?.primaryAI || 'gemini');

      // Phase 2: Planning
      await this.runPlanningPhase(options?.primaryAI || 'gemini');

      // Phase 3-5: Execute → Test → Iterate
      await this.runExecutionLoop(options?.primaryAI || 'codex');

      // Complete
      this.setPhase('completed');
      this.state.endTime = Date.now();

      this.emit({ type: 'complete', result: this.state.result });

      // 체크포인트 생성
      await this.createCheckpoint('워크플로우 완료');

      return this.state;

    } catch (error) {
      this.state.phase = 'failed';
      this.state.error = error instanceof Error ? error.message : String(error);
      this.emit({ type: 'error', error: this.state.error });
      throw error;
    }
  }

  /**
   * 워크플로우 중단
   */
  abort(): void {
    this.abortController?.abort();
    this.setPhase('failed');
    this.state.error = 'Workflow aborted by user';
    this.emit({ type: 'error', error: this.state.error });
  }

  /**
   * 사용자 입력 제공
   */
  provideUserInput(input: string): void {
    if (this.userInputResolver) {
      this.userInputResolver(input);
      this.userInputResolver = null;
    }
  }

  /**
   * 현재 상태 가져오기
   */
  getState(): WorkflowState {
    return { ...this.state };
  }

  /**
   * 이벤트 구독
   */
  subscribe(listener: (event: WorkflowEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  // -------------------------------------------------------------------------
  // Phase Implementations
  // -------------------------------------------------------------------------

  private async runThinkingPhase(ai: AIProvider): Promise<void> {
    this.setPhase('thinking');

    const systemPrompt = getSystemPrompt('agent');
    const thinkingPrompt = `${systemPrompt}

[분석 요청]
사용자 요청을 분석하고 다음을 파악하세요:

1. **핵심 목표**: 사용자가 달성하려는 것
2. **필요한 작업**: 목표를 달성하기 위해 필요한 작업들
3. **예상 도구**: 사용할 도구들 (read_file, write_file, edit_file, search_code, run_command, run_test, git_status, git_commit)
4. **잠재적 위험**: 주의해야 할 점

사용자 요청: ${this.state.input}

JSON 형식으로 응답하세요:
{
  "goal": "핵심 목표 (한글)",
  "tasks": ["작업1", "작업2", ...],
  "tools": ["tool1", "tool2", ...],
  "risks": ["위험1", "위험2", ...],
  "reasoning": "분석 근거 (한글)"
}`;

    const step = this.createStep('thinking', '요청 분석 및 이해');
    this.emit({ type: 'step_start', step });

    try {
      const response = await this.callAI(ai, thinkingPrompt);
      step.output = response;
      const parsed = this.extractJSON(response);
      step.reasoning = typeof parsed?.reasoning === 'string' ? parsed.reasoning : undefined;

      this.emit({ type: 'thinking', content: response });
      this.completeStep(step);
    } catch (error) {
      this.failStep(step, error);
      throw error;
    }
  }

  private async runPlanningPhase(ai: AIProvider): Promise<void> {
    this.setPhase('planning');

    const thinkingOutput = this.state.steps[0]?.output || '';
    const planPrompt = `이전 분석을 바탕으로 실행 계획을 세우세요.

분석 결과:
${thinkingOutput}

다음 형식의 JSON으로 단계별 계획을 작성하세요:
{
  "goal": "최종 목표",
  "steps": [
    {
      "id": "step_1",
      "description": "단계 설명 (한글)",
      "tools": ["사용할 도구들"],
      "dependencies": ["의존하는 이전 단계 ID (있는 경우)"]
    }
  ]
}

각 단계는 독립적으로 실행 가능해야 하며, 필요한 경우 의존성을 명시하세요.`;

    const step = this.createStep('planning', '실행 계획 수립');
    this.emit({ type: 'step_start', step });

    try {
      const response = await this.callAI(ai, planPrompt);
      const planData = this.extractJSON(response);

      if (planData) {
        const goal = typeof planData.goal === 'string' ? planData.goal : this.state.input;
        const steps = Array.isArray(planData.steps) ? planData.steps.map((s: Record<string, unknown>) => ({
          id: String(s.id || `step_${Date.now()}`),
          description: String(s.description || ''),
          tools: Array.isArray(s.tools) ? s.tools.map(String) as ToolType[] : [],
          dependencies: Array.isArray(s.dependencies) ? s.dependencies.map(String) : undefined,
        })) : [];

        this.state.plan = {
          id: `plan_${Date.now()}`,
          goal,
          steps,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        this.emit({ type: 'plan_created', plan: this.state.plan });
      }

      step.output = response;
      this.completeStep(step);
    } catch (error) {
      this.failStep(step, error);
      throw error;
    }
  }

  private async runExecutionLoop(ai: AIProvider): Promise<void> {
    while (this.state.iterations < this.state.maxIterations) {
      this.state.iterations++;

      // Execute
      await this.runExecutionPhase(ai);

      // Test
      const testResult = await this.runTestingPhase(ai);

      // Review
      const reviewResult = await this.runReviewPhase(ai);

      if (reviewResult.isComplete) {
        // 완료
        this.state.result = {
          summary: reviewResult.summary || '작업이 완료되었습니다.',
          changes: reviewResult.changes || [],
        };
        break;
      }

      if (reviewResult.needsIteration) {
        // 반복 필요
        this.emit({ type: 'iteration_complete', iteration: this.state.iterations });
        continue;
      }

      // 사용자 입력 필요
      if (reviewResult.needsUserInput) {
        await this.waitForUserInput(reviewResult.question || '계속 진행하시겠습니까?');
      }
    }
  }

  private async runExecutionPhase(ai: AIProvider): Promise<void> {
    this.setPhase('executing');

    if (!this.state.plan?.steps.length) {
      return;
    }

    for (const planStep of this.state.plan.steps) {
      const step = this.createStep('executing', planStep.description);
      this.emit({ type: 'step_start', step });

      try {
        // 각 도구 실행
        for (const toolType of planStep.tools) {
          const toolCall = await this.executeToolWithAI(ai, toolType as ToolType, planStep.description);
          step.toolCalls.push(toolCall);
        }

        this.completeStep(step);
      } catch (error) {
        this.failStep(step, error);
        // 개별 단계 실패는 워크플로우 전체 실패가 아님
      }
    }
  }

  private async runTestingPhase(ai: AIProvider): Promise<{ success: boolean; output?: string }> {
    this.setPhase('testing');

    const step = this.createStep('testing', '변경사항 테스트');
    this.emit({ type: 'step_start', step });

    try {
      // 테스트 실행
      const testResult = await this.executeTool('run_test', {});
      step.toolCalls.push({
        id: `tool_${Date.now()}`,
        type: 'run_test',
        params: {},
        status: 'completed',
        result: testResult,
      });

      const success = (testResult as { exitCode?: number })?.exitCode === 0;
      step.output = success ? '테스트 통과' : '테스트 실패';

      this.completeStep(step);
      return { success, output: step.output };
    } catch (error) {
      this.failStep(step, error);
      return { success: false };
    }
  }

  private async runReviewPhase(ai: AIProvider): Promise<{
    isComplete: boolean;
    needsIteration: boolean;
    needsUserInput: boolean;
    summary?: string;
    changes?: Array<{ file: string; action: 'created' | 'modified' | 'deleted'; description: string }>;
    question?: string;
  }> {
    this.setPhase('reviewing');

    const executionSteps = this.state.steps.filter(s => s.phase === 'executing');
    const testingSteps = this.state.steps.filter(s => s.phase === 'testing');

    const reviewPrompt = `작업 결과를 검토하고 다음 단계를 결정하세요.

실행된 작업:
${executionSteps.map(s => `- ${s.description}: ${s.status}`).join('\n')}

테스트 결과:
${testingSteps.map(s => `- ${s.output}`).join('\n')}

원래 목표: ${this.state.plan?.goal || this.state.input}

JSON 형식으로 응답:
{
  "isComplete": true/false,
  "needsIteration": true/false,
  "summary": "완료 시 요약 (한글)",
  "changes": [{"file": "파일경로", "action": "created|modified|deleted", "description": "설명"}],
  "iterationReason": "반복 필요 시 이유",
  "needsUserInput": true/false,
  "question": "사용자 질문 (필요 시)"
}`;

    const step = this.createStep('reviewing', '결과 검토');
    this.emit({ type: 'step_start', step });

    try {
      const response = await this.callAI(ai, reviewPrompt);
      const reviewData = this.extractJSON(response) || {};

      step.output = response;
      this.completeStep(step);

      // Type-safe parsing of review data
      const isComplete = typeof reviewData.isComplete === 'boolean' ? reviewData.isComplete : false;
      const needsIteration = typeof reviewData.needsIteration === 'boolean' ? reviewData.needsIteration : false;
      const needsUserInput = typeof reviewData.needsUserInput === 'boolean' ? reviewData.needsUserInput : false;
      const summary = typeof reviewData.summary === 'string' ? reviewData.summary : undefined;
      const question = typeof reviewData.question === 'string' ? reviewData.question : undefined;
      const changes = Array.isArray(reviewData.changes) ? reviewData.changes.map((c: Record<string, unknown>) => {
        const actionStr = String(c.action || 'modified');
        const action: 'created' | 'modified' | 'deleted' =
          actionStr === 'created' ? 'created' :
          actionStr === 'deleted' ? 'deleted' : 'modified';
        return {
          file: String(c.file || ''),
          action,
          description: String(c.description || ''),
        };
      }) : undefined;

      return {
        isComplete,
        needsIteration,
        needsUserInput,
        summary,
        changes,
        question,
      };
    } catch (error) {
      this.failStep(step, error);
      return { isComplete: false, needsIteration: false, needsUserInput: true };
    }
  }

  // -------------------------------------------------------------------------
  // Tool Execution
  // -------------------------------------------------------------------------

  private async executeToolWithAI(
    ai: AIProvider,
    toolType: ToolType,
    context: string
  ): Promise<ToolCall> {
    const toolCall: ToolCall = {
      id: `tool_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type: toolType,
      params: {},
      status: 'pending',
    };

    this.emit({ type: 'tool_call', tool: toolCall });

    // AI에게 도구 파라미터 요청
    const paramPrompt = `다음 도구를 실행하기 위한 파라미터를 제공하세요.

도구: ${toolType}
컨텍스트: ${context}

JSON 형식으로 파라미터만 응답:
${this.getToolParamsSchema(toolType)}`;

    try {
      const paramsResponse = await this.callAI(ai, paramPrompt);
      const params = this.extractJSON(paramsResponse) || {};

      toolCall.params = params;
      toolCall.status = 'executing';
      toolCall.startTime = Date.now();

      // 도구 실행
      const result = await this.executeTool(toolType, params);

      toolCall.status = 'completed';
      toolCall.result = result;
      toolCall.endTime = Date.now();

    } catch (error) {
      toolCall.status = 'failed';
      toolCall.error = error instanceof Error ? error.message : String(error);
      toolCall.endTime = Date.now();
    }

    this.emit({ type: 'tool_result', tool: toolCall });
    return toolCall;
  }

  private async executeTool(type: ToolType, params: Record<string, unknown>): Promise<unknown> {
    const impl = toolImplementations[type];
    if (!impl) {
      throw new Error(`Unknown tool type: ${type}`);
    }
    return impl(params);
  }

  private getToolParamsSchema(type: ToolType): string {
    const schemas: Record<ToolType, string> = {
      read_file: '{ "path": "파일 경로" }',
      write_file: '{ "path": "파일 경로", "content": "내용" }',
      edit_file: '{ "path": "파일 경로", "oldString": "이전 문자열", "newString": "새 문자열" }',
      search_code: '{ "query": "검색어", "pattern": "파일 패턴 (선택)" }',
      run_command: '{ "command": "명령어", "cwd": "작업 디렉토리 (선택)" }',
      run_test: '{ "testCommand": "테스트 명령어 (선택)", "testFile": "테스트 파일 (선택)" }',
      git_status: '{}',
      git_commit: '{ "message": "커밋 메시지", "files": ["파일 목록 (선택)"] }',
      ask_user: '{ "question": "질문", "options": ["선택지 (선택)"] }',
      create_checkpoint: '{ "sessionId": "세션ID", "label": "라벨 (선택)" }',
    };
    return schemas[type] || '{}';
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  private async callAI(ai: AIProvider, prompt: string): Promise<string> {
    const response = await ncoClient.submitTask({
      ai,
      prompt,
      timeout: 60000,
      metadata: { source: 'AgentWorkflow', workflowId: this.state.id },
    });

    const result = await ncoClient.waitForTask(response.taskId, ai, {
      maxWaitTime: 60000,
    });

    return result.result?.response || result.response || '';
  }

  private createStep(phase: AgentPhase, description: string): ExecutionStep {
    const step: ExecutionStep = {
      id: `step_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      phase,
      description,
      toolCalls: [],
      startTime: Date.now(),
      status: 'running',
    };

    this.state.steps.push(step);
    this.state.currentStepIndex = this.state.steps.length - 1;

    return step;
  }

  private completeStep(step: ExecutionStep): void {
    step.status = 'completed';
    step.endTime = Date.now();
    this.emit({ type: 'step_complete', step });
  }

  private failStep(step: ExecutionStep, error: unknown): void {
    step.status = 'failed';
    step.endTime = Date.now();
    step.output = error instanceof Error ? error.message : String(error);
  }

  private setPhase(phase: AgentPhase): void {
    this.state.phase = phase;
    this.emit({ type: 'phase_change', phase });
  }

  private emit(event: WorkflowEvent): void {
    this.eventListeners.forEach(l => l(event));
  }

  private extractJSON(text: string): Record<string, unknown> | null {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch {
      // Ignore parse errors
    }
    return null;
  }

  private async waitForUserInput(question: string): Promise<string> {
    this.setPhase('awaiting_input');
    this.emit({ type: 'user_input_required', question });

    return new Promise((resolve) => {
      this.userInputResolver = resolve;
    });
  }

  private async createCheckpoint(label: string): Promise<void> {
    // Git 상태 확인
    const gitStatus = await this.executeTool('git_status', {}) as { output?: string };
    const hasChanges = gitStatus.output && gitStatus.output.trim().length > 0;

    let gitCommit: string | undefined;
    if (hasChanges) {
      const commitResult = await this.executeTool('git_commit', {
        message: `[Agent] ${label}`,
      }) as { output?: string };

      // 커밋 해시 추출
      const hashMatch = commitResult.output?.match(/\[[\w-]+\s+([a-f0-9]+)\]/);
      gitCommit = hashMatch?.[1];
    }

    await this.executeTool('create_checkpoint', {
      sessionId: this.state.sessionId,
      label,
      gitCommit,
    });
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useState, useCallback, useRef, useEffect } from 'react';

export function useAgentWorkflow(sessionId: string) {
  const [workflow, setWorkflow] = useState<WorkflowState | null>(null);
  const [events, setEvents] = useState<WorkflowEvent[]>([]);
  const workflowRef = useRef<AgentWorkflow | null>(null);

  const start = useCallback(async (input: string, options?: Parameters<AgentWorkflow['start']>[0]) => {
    const wf = new AgentWorkflow(sessionId, input);
    workflowRef.current = wf;

    // 이벤트 구독
    const unsubscribe = wf.subscribe((event) => {
      setEvents(prev => [...prev, event]);
      setWorkflow(wf.getState());
    });

    try {
      const result = await wf.start(options);
      return result;
    } finally {
      unsubscribe();
    }
  }, [sessionId]);

  const abort = useCallback(() => {
    workflowRef.current?.abort();
  }, []);

  const provideInput = useCallback((input: string) => {
    workflowRef.current?.provideUserInput(input);
  }, []);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  return {
    workflow,
    events,
    start,
    abort,
    provideInput,
    clearEvents,
  };
}
