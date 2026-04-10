/**
 * AI Task Matcher
 * Task 유형에 따라 최적의 AI Provider를 자동 할당합니다.
 *
 * NCO AI 강점:
 * - claude-code (95): 복잡한 로직, 아키텍처, 버그 수정, 코드 리뷰
 * - opencode (90): 대량 작업, 폴백, 다양한 모델 필요 시
 * - gemini (85): 일반 구현, 문서화, API 작업
 * - aider (82): 코드 편집, 리팩토링
 * - cursor-agent (78): IDE 통합, 파일 수정
 * - copilot (75): 코드 자동완성, 간단한 구현
 * - codex (75): 코드 생성
 * - ollama (70): 로컬 작업, 간단한 태스크
 */

import type { AIProvider } from '../types/ai-provider';

/** Task 카테고리 정의 */
export type TaskCategory =
  | 'architecture'    // 설계, 구조
  | 'implementation'  // 구현
  | 'refactoring'     // 리팩토링
  | 'bugfix'          // 버그 수정
  | 'review'          // 코드 리뷰
  | 'testing'         // 테스트
  | 'documentation'   // 문서화
  | 'simple'          // 간단한 작업
  | 'parallel'        // 병렬 처리 (대량 작업)
  | 'unknown';        // 알 수 없음

/** AI Provider별 강점 카테고리 매핑 */
export const AI_STRENGTHS: Record<AIProvider, TaskCategory[]> = {
  'claude-code': ['architecture', 'bugfix', 'review', 'implementation'],
  'opencode': ['parallel', 'implementation', 'simple'],
  'gemini': ['implementation', 'documentation', 'testing'],
  'gemini-api': ['implementation', 'documentation', 'testing'],
  'aider': ['refactoring', 'implementation', 'bugfix'],
  'cursor-agent': ['implementation', 'refactoring', 'simple'],
  'copilot': ['simple', 'implementation'],
  'codex': ['implementation', 'simple'],
  'ollama': ['simple', 'documentation'],
};

/** 카테고리별 최적 AI (우선순위 순) */
export const CATEGORY_BEST_AI: Record<TaskCategory, AIProvider[]> = {
  'architecture': ['claude-code', 'gemini', 'opencode'],
  'implementation': ['gemini', 'aider', 'cursor-agent', 'codex'],
  'refactoring': ['aider', 'claude-code', 'cursor-agent'],
  'bugfix': ['claude-code', 'aider', 'gemini'],
  'review': ['claude-code', 'gemini', 'cursor-agent'],
  'testing': ['gemini', 'claude-code', 'cursor-agent'],
  'documentation': ['gemini', 'ollama', 'opencode'],
  'simple': ['copilot', 'ollama', 'codex', 'cursor-agent'],
  'parallel': ['opencode', 'gemini', 'codex'],
  'unknown': ['claude-code', 'gemini', 'opencode'],
};

/** Task 제목/설명에서 카테고리 감지하는 키워드 */
const CATEGORY_KEYWORDS: Record<TaskCategory, string[]> = {
  'architecture': ['architect', 'design', 'structure', 'plan', 'system', '설계', '구조', '아키텍처'],
  'implementation': ['implement', 'create', 'add', 'build', 'develop', 'feature', '구현', '개발', '추가', '기능'],
  'refactoring': ['refactor', 'improve', 'optimize', 'clean', 'reorganize', '리팩토링', '개선', '최적화', '정리'],
  'bugfix': ['fix', 'bug', 'error', 'issue', 'debug', 'resolve', 'patch', '수정', '버그', '오류', '에러', '해결'],
  'review': ['review', 'check', 'verify', 'audit', 'inspect', '리뷰', '검토', '확인', '검사'],
  'testing': ['test', 'spec', 'e2e', 'unit', 'integration', '테스트', '검증'],
  'documentation': ['doc', 'readme', 'comment', 'document', 'write', '문서', '주석', 'changelog'],
  'simple': ['simple', 'basic', 'minor', 'small', 'quick', '간단', '단순', '작은'],
  'parallel': ['parallel', 'batch', 'bulk', 'multiple', 'mass', '병렬', '대량', '일괄'],
  'unknown': [],
};

/** Priority 키워드 */
const PRIORITY_KEYWORDS = {
  critical: ['critical', 'urgent', 'asap', 'P0', '긴급', '중요'],
  high: ['high', 'important', 'P1', '높음'],
  medium: ['medium', 'normal', 'P2', '중간', '보통'],
  low: ['low', 'minor', 'P3', '낮음'],
};

/**
 * Task 제목/설명에서 카테고리 감지
 */
export function detectTaskCategory(title: string, description?: string): TaskCategory {
  const text = `${title} ${description || ''}`.toLowerCase();

  // 키워드 매칭으로 카테고리 결정
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [TaskCategory, string[]][]) {
    if (category === 'unknown') continue;
    for (const keyword of keywords) {
      if (text.includes(keyword.toLowerCase())) {
        return category;
      }
    }
  }

  return 'unknown';
}

/**
 * Task 제목에서 우선순위 감지
 */
export function detectTaskPriority(title: string): 'critical' | 'high' | 'medium' | 'low' {
  const text = title.toLowerCase();

  for (const [priority, keywords] of Object.entries(PRIORITY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (text.includes(keyword.toLowerCase())) {
        return priority as 'critical' | 'high' | 'medium' | 'low';
      }
    }
  }

  return 'medium';
}

/**
 * Task에 최적의 AI Provider 할당
 */
export function assignBestAI(
  title: string,
  description?: string,
  excludeProviders: AIProvider[] = []
): AIProvider {
  const category = detectTaskCategory(title, description);
  const candidates = CATEGORY_BEST_AI[category];

  // 제외된 프로바이더를 필터링
  for (const ai of candidates) {
    if (!excludeProviders.includes(ai)) {
      return ai;
    }
  }

  // 모든 후보가 제외되면 기본값 반환
  return 'claude-code';
}

/**
 * 여러 Task에 AI를 분산 할당 (로드 밸런싱)
 * 각 AI의 강점과 워크로드를 고려하여 배분
 */
export function assignAIsToTasks(
  tasks: Array<{ index: number; title: string; description?: string; phase?: string }>,
  options: {
    maxTasksPerAI?: number;       // AI당 최대 task 수
    preferredAIs?: AIProvider[];  // 선호 AI 목록
    excludeAIs?: AIProvider[];    // 제외할 AI 목록
  } = {}
): Map<number, AIProvider> {
  const {
    maxTasksPerAI = 5,
    preferredAIs = ['claude-code', 'gemini', 'aider', 'cursor-agent', 'opencode'],
    excludeAIs = [],
  } = options;

  const assignments = new Map<number, AIProvider>();
  const aiWorkload = new Map<AIProvider, number>();

  // 워크로드 초기화
  for (const ai of preferredAIs) {
    if (!excludeAIs.includes(ai)) {
      aiWorkload.set(ai, 0);
    }
  }

  // 우선순위별로 task 정렬 (critical > high > medium > low)
  const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  const sortedTasks = [...tasks].sort((a, b) => {
    const aPriority = detectTaskPriority(a.title);
    const bPriority = detectTaskPriority(b.title);
    return priorityOrder[aPriority] - priorityOrder[bPriority];
  });

  for (const task of sortedTasks) {
    const category = detectTaskCategory(task.title, task.description);
    const candidates = CATEGORY_BEST_AI[category].filter(
      ai => !excludeAIs.includes(ai) && aiWorkload.has(ai)
    );

    // 워크로드가 가장 적은 후보 선택
    let bestAI: AIProvider = 'claude-code';
    let minWorkload = Infinity;

    for (const ai of candidates) {
      const workload = aiWorkload.get(ai) || 0;
      if (workload < minWorkload && workload < maxTasksPerAI) {
        minWorkload = workload;
        bestAI = ai;
      }
    }

    assignments.set(task.index, bestAI);
    aiWorkload.set(bestAI, (aiWorkload.get(bestAI) || 0) + 1);
  }

  return assignments;
}

/**
 * Phase별로 Task를 그룹화
 */
export function groupTasksByPhase(
  tasks: Array<{ index: number; title: string; phase?: string }>
): Map<string, number[]> {
  const phases = new Map<string, number[]>();

  for (const task of tasks) {
    const phase = task.phase || 'Phase 1';
    const normalized = normalizePhase(phase);

    if (!phases.has(normalized)) {
      phases.set(normalized, []);
    }
    phases.get(normalized)!.push(task.index);
  }

  return phases;
}

/**
 * Phase 이름 정규화 (정렬 가능하도록)
 */
function normalizePhase(phase: string): string {
  // "Phase 1: Setup" -> "Phase 1"
  // "1. Analysis" -> "Phase 1"
  const match = phase.match(/(?:Phase\s*)?(\d+)/i);
  if (match) {
    return `Phase ${match[1]}`;
  }
  return phase;
}

/**
 * Phase 순서대로 정렬
 */
export function sortPhases(phases: string[]): string[] {
  return [...phases].sort((a, b) => {
    const aNum = parseInt(a.match(/\d+/)?.[0] || '0');
    const bNum = parseInt(b.match(/\d+/)?.[0] || '0');
    return aNum - bNum;
  });
}

/**
 * Task 분석 결과 타입
 */
export interface TaskAnalysis {
  index: number;
  title: string;
  category: TaskCategory;
  priority: 'critical' | 'high' | 'medium' | 'low';
  recommendedAI: AIProvider;
  phase: string;
  isParallelizable: boolean;
}

/**
 * Task 목록 분석 및 AI 할당 추천
 */
export function analyzeTasksForExecution(
  tasks: Array<{ index: number; title: string; description?: string; phase?: string; isSequential?: boolean }>
): {
  analysis: TaskAnalysis[];
  aiAssignments: Map<number, AIProvider>;
  phaseGroups: Map<string, number[]>;
  executionPlan: {
    phase: string;
    parallelTasks: number[];
    sequentialTasks: number[];
  }[];
} {
  const analysis: TaskAnalysis[] = [];
  const phaseGroups = new Map<string, number[]>();

  // Task 분석
  for (const task of tasks) {
    const category = detectTaskCategory(task.title, task.description);
    const priority = detectTaskPriority(task.title);
    const recommendedAI = assignBestAI(task.title, task.description);
    const phase = task.phase || 'Phase 1';
    const normalizedPhase = normalizePhase(phase);

    analysis.push({
      index: task.index,
      title: task.title,
      category,
      priority,
      recommendedAI,
      phase: normalizedPhase,
      isParallelizable: !task.isSequential,
    });

    // Phase별 그룹화
    if (!phaseGroups.has(normalizedPhase)) {
      phaseGroups.set(normalizedPhase, []);
    }
    phaseGroups.get(normalizedPhase)!.push(task.index);
  }

  // AI 분산 할당
  const aiAssignments = assignAIsToTasks(tasks);

  // 실행 계획 생성
  const sortedPhases = sortPhases(Array.from(phaseGroups.keys()));
  const executionPlan = sortedPhases.map(phase => {
    const taskIndices = phaseGroups.get(phase) || [];
    const parallelTasks: number[] = [];
    const sequentialTasks: number[] = [];

    for (const idx of taskIndices) {
      const taskAnalysis = analysis.find(a => a.index === idx);
      if (taskAnalysis?.isParallelizable) {
        parallelTasks.push(idx);
      } else {
        sequentialTasks.push(idx);
      }
    }

    return { phase, parallelTasks, sequentialTasks };
  });

  return { analysis, aiAssignments, phaseGroups, executionPlan };
}
