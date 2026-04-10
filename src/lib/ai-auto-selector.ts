/**
 * NCO AI Auto Selector
 * 작업 유형과 복잡도를 분석하여 최적의 AI를 자동 선택
 * AI 토론 합의에 따른 역할 기반 분배 규칙 적용
 */

import { ALL_AI_PROVIDERS, type AIProvider } from '../types/ai-provider';

// AI 역할 정의
interface AIRole {
  id: AIProvider;
  role: 'commander' | 'supervisor' | 'worker';
  priority: number;
  excellent: string[];
  keywords: string[];
}

// AI 역할 매핑 (ai-providers.json 기반)
const AI_ROLES: AIRole[] = [
  {
    id: 'claude-code',
    role: 'commander',
    priority: 1,
    excellent: ['architecture-design', 'code-review', 'complex-analysis', 'security-analysis', 'final-verification'],
    keywords: ['아키텍처', '설계', '최종', '품질', '보안', '분석', 'architecture', 'design', 'review', 'security', 'critical'],
  },
  {
    id: 'gemini',
    role: 'supervisor',
    priority: 2,
    excellent: ['coordination', 'result-synthesis', 'discussion', 'documentation'],
    keywords: ['조율', '종합', '요약', '위임', '토론', 'coordinate', 'summarize', 'discussion'],
  },
  {
    id: 'codex',
    role: 'worker',
    priority: 3,
    excellent: ['code-generation', 'api-implementation', 'testing', 'typescript'],
    keywords: ['구현', '코드', '함수', 'API', '테스트', 'implement', 'code', 'function', 'api', 'test'],
  },
  {
    id: 'ollama',
    role: 'worker',
    priority: 4,
    excellent: ['fast-validation', 'simple-tasks', 'quick-checks'],
    keywords: ['빠르게', '간단', '확인', '검증', 'quick', 'simple', 'check', 'verify'],
  },
  {
    id: 'aider',
    role: 'worker',
    priority: 3,
    excellent: ['large-refactoring', 'migration', 'multi-file-changes'],
    keywords: ['리팩토링', '마이그레이션', '업그레이드', '전체', '일괄', 'refactor', 'migrate', 'upgrade'],
  },
  {
    id: 'copilot',
    role: 'worker',
    priority: 5,
    excellent: ['auto-completion', 'snippets'],
    keywords: ['자동완성', '패턴', 'autocomplete', 'snippet'],
  },
  {
    id: 'cursor-agent',
    role: 'worker',
    priority: 5,
    excellent: ['ide-integration', 'real-time-editing'],
    keywords: ['IDE', 'Cursor', '편집기', 'editor'],
  },
];

// 복잡도 수준
type Complexity = 'low' | 'medium' | 'high' | 'critical';

// 복잡도 분석
function analyzeComplexity(message: string): Complexity {
  const lowPatterns = /빠르게|간단|확인|quick|simple|check/i;
  const criticalPatterns = /아키텍처|보안|프로덕션|critical|security|production|architecture/i;
  const highPatterns = /설계|분석|리팩토링|design|analysis|refactor/i;

  if (criticalPatterns.test(message)) return 'critical';
  if (highPatterns.test(message)) return 'high';
  if (lowPatterns.test(message)) return 'low';
  return 'medium';
}

// 파일 수 분석 (메시지에서 추정)
function estimateFileCount(message: string): number {
  const numberMatch = message.match(/(\d+)\s*(개|파일|files?)/i);
  if (numberMatch) {
    return parseInt(numberMatch[1], 10);
  }

  if (/전체|모든|all|every/i.test(message)) return 20;
  if (/여러|multiple|several/i.test(message)) return 5;
  return 1;
}

// 작업 유형 분석
interface TaskAnalysis {
  taskType: string;
  complexity: Complexity;
  estimatedFiles: number;
  suggestedMode: 'subagent' | 'parallel' | 'discussion' | 'consensus';
  matchedKeywords: string[];
}

function analyzeTask(message: string): TaskAnalysis {
  const complexity = analyzeComplexity(message);
  const estimatedFiles = estimateFileCount(message);

  // 키워드 매칭
  const matchedKeywords: string[] = [];
  let taskType = 'general';

  if (/아키텍처|설계|architecture|design/i.test(message)) {
    taskType = 'architecture-design';
    matchedKeywords.push('architecture');
  } else if (/구현|코드|함수|implement|code|function/i.test(message)) {
    taskType = 'code-implementation';
    matchedKeywords.push('implementation');
  } else if (/리팩토링|마이그레이션|refactor|migrate/i.test(message)) {
    taskType = 'refactoring';
    matchedKeywords.push('refactoring');
  } else if (/검증|확인|빠르게|quick|check|verify/i.test(message)) {
    taskType = 'validation';
    matchedKeywords.push('validation');
  } else if (/리뷰|분석|review|analysis/i.test(message)) {
    taskType = 'code-review';
    matchedKeywords.push('review');
  }

  // 모드 결정
  let suggestedMode: TaskAnalysis['suggestedMode'] = 'subagent';
  if (complexity === 'critical' || estimatedFiles > 10) {
    suggestedMode = 'consensus';
  } else if (complexity === 'high' || estimatedFiles > 5) {
    suggestedMode = 'discussion';
  } else if (complexity === 'medium' || estimatedFiles > 2) {
    suggestedMode = 'parallel';
  }

  return {
    taskType,
    complexity,
    estimatedFiles,
    suggestedMode,
    matchedKeywords,
  };
}

// 최적 AI 선택
export interface AISelectionResult {
  selectedAI: AIProvider;
  reason: string;
  taskAnalysis: TaskAnalysis;
  alternativeAIs: AIProvider[];
  suggestedMode: string;
}

export function selectOptimalAI(
  message: string,
  availableProviders: AIProvider[] = [...ALL_AI_PROVIDERS]
): AISelectionResult {
  const taskAnalysis = analyzeTask(message);

  // 복잡도별 기본 AI 분배
  const complexityMapping: Record<Complexity, AIProvider> = {
    low: 'ollama',
    medium: 'codex',
    high: 'claude-code',
    critical: 'claude-code',
  };

  // 작업 유형별 AI 분배
  const taskMapping: Record<string, AIProvider> = {
    'architecture-design': 'claude-code',
    'code-implementation': 'codex',
    'refactoring': 'aider',
    'validation': 'ollama',
    'code-review': 'claude-code',
    'general': 'gemini',
  };

  // 키워드 기반 매칭
  let bestMatch: AIRole | null = null;
  let maxScore = 0;

  for (const aiRole of AI_ROLES) {
    if (!availableProviders.includes(aiRole.id)) continue;

    let score = 0;
    for (const keyword of aiRole.keywords) {
      if (message.toLowerCase().includes(keyword.toLowerCase())) {
        score += 1;
      }
    }

    if (score > maxScore) {
      maxScore = score;
      bestMatch = aiRole;
    }
  }

  // 최종 AI 선택
  let selectedAI: AIProvider;
  let reason: string;

  if (bestMatch && maxScore > 0) {
    selectedAI = bestMatch.id;
    reason = `키워드 매칭 (${maxScore}개): ${bestMatch.excellent[0]}`;
  } else if (taskAnalysis.taskType !== 'general') {
    const mappedAI = taskMapping[taskAnalysis.taskType];
    if (availableProviders.includes(mappedAI)) {
      selectedAI = mappedAI;
      reason = `작업 유형: ${taskAnalysis.taskType}`;
    } else {
      selectedAI = complexityMapping[taskAnalysis.complexity];
      reason = `복잡도 기반: ${taskAnalysis.complexity}`;
    }
  } else {
    selectedAI = complexityMapping[taskAnalysis.complexity];
    reason = `복잡도 기반: ${taskAnalysis.complexity}`;
  }

  // 선택된 AI가 사용 불가능하면 fallback
  if (!availableProviders.includes(selectedAI)) {
    selectedAI = availableProviders[0] || 'gemini';
    reason = `Fallback: ${reason}`;
  }

  // 대체 AI 목록
  const alternativeAIs = availableProviders
    .filter(ai => ai !== selectedAI)
    .slice(0, 3);

  return {
    selectedAI,
    reason,
    taskAnalysis,
    alternativeAIs,
    suggestedMode: taskAnalysis.suggestedMode,
  };
}

// 메시지에서 파일 수 추출 (10+ 파일이면 consensus 권장)
export function shouldUseConsensus(message: string): boolean {
  const analysis = analyzeTask(message);
  return analysis.complexity === 'critical' || analysis.estimatedFiles >= 10;
}

// 협력 필수 여부 판단
export function requiresCollaboration(message: string): {
  required: boolean;
  minAIs: number;
  mode: string;
} {
  const analysis = analyzeTask(message);

  if (analysis.complexity === 'critical') {
    return { required: true, minAIs: 3, mode: 'consensus' };
  }
  if (analysis.complexity === 'high' || analysis.estimatedFiles > 5) {
    return { required: true, minAIs: 2, mode: 'discussion' };
  }
  if (analysis.complexity === 'medium' || analysis.estimatedFiles > 2) {
    return { required: true, minAIs: 2, mode: 'parallel' };
  }

  return { required: false, minAIs: 1, mode: 'subagent' };
}
