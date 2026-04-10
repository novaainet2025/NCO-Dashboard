/**
 * Parallel Chat Supervisor Service
 *
 * 감독 AI가 작업을 분배하고 중복/충돌을 방지하는 시스템
 *
 * 아키텍처:
 * 1. Supervisor AI (기본: Gemini) - 작업 분석 및 분배
 * 2. Worker AIs - 실제 작업 수행
 * 3. Aggregator - 결과 수집 및 통합
 */

import type { AIProvider } from './nco-client';

// AI 역할 정의
export type AIRole = 'supervisor' | 'worker' | 'aggregator';

// 작업 타입 정의
export type TaskType =
  | 'code'           // 코드 작성/분석
  | 'research'       // 조사/검색
  | 'creative'       // 창작/아이디어
  | 'analysis'       // 분석/비교
  | 'translation'    // 번역
  | 'general';       // 일반

// AI 특성 맵
const AI_CAPABILITIES: Record<AIProvider, {
  strengths: TaskType[];
  speed: 'fast' | 'medium' | 'slow';
  cost: 'low' | 'medium' | 'high';
}> = {
  'gemini': {
    strengths: ['research', 'translation', 'general'],
    speed: 'medium',
    cost: 'low'
  },
  'codex': {
    strengths: ['code', 'analysis'],
    speed: 'fast',
    cost: 'medium'
  },
  'ollama': {
    strengths: ['general', 'creative'],
    speed: 'fast',
    cost: 'low'
  },
  'claude-code': {
    strengths: ['code', 'analysis', 'creative'],
    speed: 'slow',
    cost: 'high'
  },
  'copilot': {
    strengths: ['code'],
    speed: 'medium',
    cost: 'medium'
  },
  'cursor-agent': {
    strengths: ['code', 'analysis'],
    speed: 'medium',
    cost: 'medium'
  },
  'gemini-api': {
    strengths: ['research', 'translation', 'general'],
    speed: 'fast',
    cost: 'low'
  },
  'aider': {
    strengths: ['code', 'general'],
    speed: 'medium',
    cost: 'low'
  },
  'opencode': {
    strengths: ['code', 'analysis', 'research', 'general'],
    speed: 'fast',
    cost: 'medium'
  },
};

// 작업 할당
export interface TaskAssignment {
  ai: AIProvider;
  role: AIRole;
  specificTask: string;
  priority: number;
}

// 분배 계획
export interface DistributionPlan {
  originalPrompt: string;
  taskType: TaskType;
  supervisor: AIProvider;
  assignments: TaskAssignment[];
  timestamp: number;
}

// 작업 결과
export interface WorkerResult {
  ai: AIProvider;
  assignment: string;
  response: string;
  status: 'success' | 'error' | 'timeout';
  latency: number;
  error?: string;
}

// 최종 결과
export interface SupervisedResult {
  plan: DistributionPlan;
  results: WorkerResult[];
  aggregatedSummary?: string;
  totalLatency: number;
  successRate: number;
}

/**
 * 프롬프트에서 작업 타입 감지
 */
function detectTaskType(prompt: string): TaskType {
  const lowerPrompt = prompt.toLowerCase();

  // 코드 관련 키워드
  const codeKeywords = ['code', 'function', 'implement', 'debug', 'fix', 'write', 'program', 'script', 'api', 'class', 'method'];
  if (codeKeywords.some(kw => lowerPrompt.includes(kw))) return 'code';

  // 조사 관련 키워드
  const researchKeywords = ['search', 'find', 'research', 'investigate', 'lookup', 'what is', 'explain'];
  if (researchKeywords.some(kw => lowerPrompt.includes(kw))) return 'research';

  // 창작 관련 키워드
  const creativeKeywords = ['create', 'design', 'imagine', 'story', 'idea', 'brainstorm'];
  if (creativeKeywords.some(kw => lowerPrompt.includes(kw))) return 'creative';

  // 분석 관련 키워드
  const analysisKeywords = ['analyze', 'compare', 'evaluate', 'review', 'assess', 'audit'];
  if (analysisKeywords.some(kw => lowerPrompt.includes(kw))) return 'analysis';

  // 번역 관련 키워드
  const translationKeywords = ['translate', 'translation', '번역', '翻訳'];
  if (translationKeywords.some(kw => lowerPrompt.includes(kw))) return 'translation';

  return 'general';
}

/**
 * 작업 타입에 적합한 AI 선택
 */
function selectBestAIsForTask(
  taskType: TaskType,
  availableAIs: AIProvider[],
  count: number
): AIProvider[] {
  // 각 AI의 적합도 점수 계산
  const scored = availableAIs.map(ai => {
    const caps = AI_CAPABILITIES[ai];
    let score = 0;

    // 강점에 해당하면 +3점
    if (caps.strengths.includes(taskType)) score += 3;

    // 속도 보너스
    if (caps.speed === 'fast') score += 2;
    else if (caps.speed === 'medium') score += 1;

    // 비용 효율 보너스
    if (caps.cost === 'low') score += 1;

    return { ai, score };
  });

  // 점수순 정렬 후 상위 N개 선택
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(s => s.ai);
}

// 프롬프트 최적화 (길이 제한)
const MAX_PROMPT_LENGTH = 500;

function truncatePrompt(prompt: string): string {
  if (prompt.length <= MAX_PROMPT_LENGTH) return prompt;
  return prompt.substring(0, MAX_PROMPT_LENGTH) + '...';
}

// 작업 지시사항 (간결하게)
const TASK_ASPECTS: Record<TaskType, string[]> = {
  code: ['구현', '에러처리', '최적화', '테스트', '보안', '문서화'],
  analysis: ['장점', '단점', '경쟁분석', '기술분석', 'UX분석', '비즈니스'],
  creative: ['혁신적', '실용적', '미래지향', '역사참조', 'UX중심', '기술실현'],
  research: ['정의', '배경', '사례', '비교', '전망', '결론'],
  translation: ['직역', '의역', '문맥', '뉘앙스', '문화', '전문용어'],
  general: ['핵심', '세부', '예시', '비교', '응용', '요약']
};

/**
 * 중복 방지를 위한 작업 분배 생성 (최적화된 버전)
 */
function createNonOverlappingTasks(
  prompt: string,
  taskType: TaskType,
  selectedAIs: AIProvider[]
): TaskAssignment[] {
  const assignments: TaskAssignment[] = [];
  const aspects = TASK_ASPECTS[taskType] || TASK_ASPECTS['general'];
  const truncatedPrompt = truncatePrompt(prompt);

  selectedAIs.forEach((ai, index) => {
    const aspect = aspects[index % aspects.length];
    // 간결한 프롬프트 형식
    const specificTask = `[${aspect}] ${truncatedPrompt}`;

    assignments.push({
      ai,
      role: 'worker',
      specificTask,
      priority: index + 1
    });
  });

  return assignments;
}

/**
 * Parallel Supervisor - 메인 클래스
 */
export class ParallelSupervisor {
  private defaultSupervisor: AIProvider = 'gemini';

  /**
   * 작업 분배 계획 생성
   */
  createDistributionPlan(
    prompt: string,
    selectedAIs: AIProvider[],
    options: {
      supervisor?: AIProvider;
      preventDuplication?: boolean;
    } = {}
  ): DistributionPlan {
    const taskType = detectTaskType(prompt);
    const supervisor = options.supervisor || this.defaultSupervisor;

    let assignments: TaskAssignment[];

    if (options.preventDuplication !== false) {
      // 중복 방지 모드: 각 AI에게 다른 작업 할당
      assignments = createNonOverlappingTasks(prompt, taskType, selectedAIs);
    } else {
      // 단순 브로드캐스트 모드: 모든 AI에게 동일한 작업
      assignments = selectedAIs.map((ai, index) => ({
        ai,
        role: 'worker' as AIRole,
        specificTask: prompt,
        priority: index + 1
      }));
    }

    return {
      originalPrompt: prompt,
      taskType,
      supervisor,
      assignments,
      timestamp: Date.now()
    };
  }

  /**
   * AI 능력에 따른 최적 선택 추천
   */
  recommendAIs(
    prompt: string,
    availableAIs: AIProvider[],
    count: number = 3
  ): AIProvider[] {
    const taskType = detectTaskType(prompt);
    return selectBestAIsForTask(taskType, availableAIs, count);
  }

  /**
   * 결과 집계 및 요약
   */
  aggregateResults(
    plan: DistributionPlan,
    results: WorkerResult[]
  ): SupervisedResult {
    const successfulResults = results.filter(r => r.status === 'success');
    const totalLatency = results.reduce((sum, r) => sum + r.latency, 0);
    const successRate = results.length > 0
      ? successfulResults.length / results.length
      : 0;

    // 간단한 요약 생성 (실제로는 supervisor AI가 생성할 수 있음)
    let aggregatedSummary: string | undefined;
    if (successfulResults.length > 0) {
      aggregatedSummary = `## 결과 요약\n\n`;
      aggregatedSummary += `- 총 ${results.length}개 AI 중 ${successfulResults.length}개 성공 (${Math.round(successRate * 100)}%)\n`;
      aggregatedSummary += `- 평균 응답 시간: ${Math.round(totalLatency / results.length / 1000)}초\n\n`;

      successfulResults.forEach(r => {
        aggregatedSummary += `### ${r.ai.toUpperCase()}\n${r.response.slice(0, 200)}...\n\n`;
      });
    }

    return {
      plan,
      results,
      aggregatedSummary,
      totalLatency,
      successRate
    };
  }
}

// Singleton instance
let supervisorInstance: ParallelSupervisor | null = null;

export function getParallelSupervisor(): ParallelSupervisor {
  if (!supervisorInstance) {
    supervisorInstance = new ParallelSupervisor();
  }
  return supervisorInstance;
}

/**
 * 편의 함수: 감독된 병렬 실행
 */
export async function executeSupervisedParallel(
  prompt: string,
  selectedAIs: AIProvider[],
  sendMessage: (message: string, ai: string, options?: { supervisorMode?: boolean }) => Promise<{ response: string; latency: number }>,
  options: {
    preventDuplication?: boolean;
    onProgress?: (ai: AIProvider, status: string) => void;
    useSupervisorAI?: boolean; // 감독관 AI 실제 호출 여부
  } = {}
): Promise<SupervisedResult> {
  const supervisor = getParallelSupervisor();
  const { useSupervisorAI = false } = options;

  // 1. 분배 계획 생성
  const plan = supervisor.createDistributionPlan(prompt, selectedAIs, {
    preventDuplication: options.preventDuplication
  });

  // [REMOVED] console.log(`[ParallelSupervisor] Created plan for ${plan.taskType} task with ${plan.assignments.length} workers (supervisor: ${plan.supervisor})`);

  // 2. (선택적) 감독관 AI에게 작업 분배 질의
  let supervisorGuidance = '';
  if (useSupervisorAI && !selectedAIs.includes(plan.supervisor)) {
    try {
      // [REMOVED] console.log(`[ParallelSupervisor] Consulting supervisor AI: ${plan.supervisor}`);
      options.onProgress?.(plan.supervisor, 'supervising');

      const supervisorPrompt = `다음 작업을 ${selectedAIs.length}개 AI에게 분배해야 합니다.
작업: ${truncatePrompt(prompt)}
AI: ${selectedAIs.join(', ')}
작업유형: ${plan.taskType}

각 AI에게 어떤 관점을 맡기면 좋을지 간략히 제안해주세요. (50자 이내로)`;

      const result = await sendMessage(supervisorPrompt, plan.supervisor, { supervisorMode: true });
      supervisorGuidance = result.response;
      // [REMOVED] console.log(`[ParallelSupervisor] Supervisor guidance received`);
    } catch (error) {
      // [REMOVED] console.warn(`[ParallelSupervisor] Supervisor consultation failed, using default plan`);
    }
  }

  // 3. 병렬 실행
  const startTime = Date.now();
  const results: WorkerResult[] = [];

  const promises = plan.assignments.map(async (assignment) => {
    const aiStartTime = Date.now();
    options.onProgress?.(assignment.ai, 'processing');

    try {
      const result = await sendMessage(assignment.specificTask, assignment.ai, { supervisorMode: true });

      const workerResult: WorkerResult = {
        ai: assignment.ai,
        assignment: assignment.specificTask,
        response: result.response,
        status: 'success',
        latency: result.latency || (Date.now() - aiStartTime)
      };

      results.push(workerResult);
      options.onProgress?.(assignment.ai, 'completed');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const isTimeout = errorMessage.includes('timeout') || errorMessage.includes('Timeout') || errorMessage.includes('타임아웃');

      const workerResult: WorkerResult = {
        ai: assignment.ai,
        assignment: assignment.specificTask,
        response: '',
        status: isTimeout ? 'timeout' : 'error',
        latency: Date.now() - aiStartTime,
        error: errorMessage
      };

      results.push(workerResult);
      options.onProgress?.(assignment.ai, isTimeout ? 'timeout' : 'error');
    }
  });

  await Promise.allSettled(promises);

  // 4. 결과 집계
  const supervisedResult = supervisor.aggregateResults(plan, results);

  // 감독관 가이던스가 있으면 요약에 추가
  if (supervisorGuidance && supervisedResult.aggregatedSummary) {
    supervisedResult.aggregatedSummary = `### 감독관 가이던스\n${supervisorGuidance}\n\n` + supervisedResult.aggregatedSummary;
  }

  // [REMOVED] console.log(`[ParallelSupervisor] Completed: ${supervisedResult.successRate * 100}% success rate in ${(Date.now() - startTime)}ms`);

  return supervisedResult;
}
