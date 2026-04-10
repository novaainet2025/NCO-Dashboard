/**
import { Code, File } from 'lucide-react';

 * Auto-Orchestrator - Smart AI Selection Logic
 *
 * Automatically determines:
 * - How many AIs to use (1-4)
 * - Which orchestration mode (individual/parallel/discussion/consensus)
 * - Based on intent classification and query complexity
 */

import type { AIProvider } from './nco-client';
import type { OrchestrationMode, RateLimitState } from '@/stores/unified-chat-store';

// ============================================================================
// Types
// ============================================================================

/** Intent classification (from code-agent.ts pattern) */
export type IntentType =
  | 'code_review'
  | 'bug_fix'
  | 'feature_impl'
  | 'refactor'
  | 'explain'
  | 'optimize'
  | 'test'
  | 'document'
  | 'general'
  | 'simple_question'
  | 'file_operation'
  | 'broadcast'          // 모든 AI에게 동시에
  | 'multi_ai_discuss'   // AI들끼리 토론/협업
  | 'consensus_request'; // 합의 요청

/** Complexity level */
export type ComplexityLevel = 'simple' | 'moderate' | 'complex' | 'critical';

/** Classification result */
export interface InputClassification {
  intent: IntentType;
  complexity: ComplexityLevel;
  confidence: number;
  keywords: string[];
  requiresFileAccess: boolean;
  estimatedTokens: number;
}

/** Orchestration decision */
export interface OrchestrationDecision {
  mode: OrchestrationMode;
  selectedAIs: AIProvider[];
  reasoning: string;
  confidence: number;
  estimatedLatency: 'fast' | 'medium' | 'slow';
}

// ============================================================================
// Intent Patterns (Korean + English)
// ============================================================================

const INTENT_PATTERNS: Record<IntentType, RegExp[]> = {
  // 🔥 Multi-AI interaction patterns (highest priority - check first)
  broadcast: [
    // Korean patterns
    /모든\s*ai|all\s*ai|every\s*ai|각\s*ai/i,
    /모두에게|다같이|다\s*같이|함께|전부|everybody/i,
    /브로드캐스트|broadcast/i,
    /ai들?에게.*물어|ai들?한테|ask.*all/i,
    /각자.*대답|각자.*응답|each.*respond/i,
    /모든.*응답|all.*respond/i,
    // 🔥 NEW: Explicit mode keywords
    /병렬.*처리|병렬로|parallel/i,
    /동시에.*물어|동시.*질문/i,
    /ai들?과.*물어|ai들?에게.*질문/i,
    /여러.*ai|multiple.*ai/i,
    // 🔥 NEW: Implicit multi-AI patterns
    /ai들?과|ai들?한테|ai들?에게/i,
    /다.*물어|전부.*물어/i,
  ],
  multi_ai_discuss: [
    /토론해|토론하자|discuss|debate/i,
    /ai들?끼리|ai.*서로|between.*ai/i,
    /협업해|협력해|collaborate|협동/i,
    /의견.*나눠|의견.*교환|share.*opinion/i,
    /같이.*생각|함께.*생각|think.*together/i,
    /ai.*대화|conversation.*ai/i,
    // 🔥 NEW: Review/analysis patterns that benefit from discussion
    /리뷰.*해|review/i,
    /분석.*해|analyze/i,
    /검토.*해|examine/i,
  ],
  consensus_request: [
    /합의|동의|consensus|agree/i,
    /의견.*일치|같은.*의견|same.*opinion/i,
    /결정해|결론.*내|decide.*together/i,
    /투표|vote|다수결/i,
    /최선.*답|best.*answer|가장.*좋은/i,
    // 🔥 NEW: Agreement patterns
    /어떤.*게.*좋|which.*better/i,
    /추천.*해|recommend/i,
  ],
  simple_question: [
    /^(뭐야|뭐지|뭔가요|what is|what's|what are)/i,
    /^(어떻게|how to|how do|how can)/i,
    /^(왜|why)/i,
    /설명해|explain|tell me about/i,
  ],
  code_review: [
    /리뷰|review|검토|체크|check.*code/i,
    /코드.*분석|analyze.*code|code.*analysis/i,
    /이상.*없|문제.*없|괜찮/i,
    /best.*practice|코드.*품질/i,
  ],
  bug_fix: [
    /버그|bug|오류|error|에러|fix|수정|고쳐|안.*돼|안.*됨|작동.*안/i,
    /crash|크래시|fail|실패|broken|깨진/i,
    /왜.*안|doesn't.*work|not.*working/i,
  ],
  feature_impl: [
    /구현|implement|만들어|추가|add|create|기능.*추가/i,
    /새로운.*기능|new.*feature|build|개발/i,
    /~해줘|~해 줘|~하자|let's/i,
  ],
  refactor: [
    /리팩토|refactor|개선|improve|정리|clean.*up/i,
    /구조.*변경|restructure|reorganize/i,
    /더.*좋게|better.*way|optimize.*structure/i,
  ],
  explain: [
    /설명|explain|이해|understand|뭐야|무엇|어떻게.*동작|how.*work/i,
    /의미|mean|왜.*이렇게|why.*this/i,
    /~가 뭐야|what is/i,
  ],
  optimize: [
    /최적화|optimize|성능|performance|빠르게|faster|효율/i,
    /memory|메모리|속도|speed|느려/i,
  ],
  test: [
    /테스트|test|unit.*test|integration|e2e|spec/i,
    /커버리지|coverage|assertion|jest|playwright/i,
  ],
  document: [
    /문서|document|주석|comment|readme|설명.*추가/i,
    /jsdoc|docstring|annotation/i,
  ],
  file_operation: [
    /파일.*만들|create.*file|새.*파일/i,
    /파일.*수정|edit.*file|modify.*file/i,
    /파일.*삭제|delete.*file|remove.*file/i,
    /파일.*읽|read.*file|파일.*보여/i,
  ],
  general: [],
};

const COMPLEXITY_INDICATORS: Record<ComplexityLevel, RegExp[]> = {
  simple: [
    /간단|simple|quick|빨리|하나만|one.*thing/i,
    /작은.*변경|minor|small.*change/i,
    /^.{0,50}$/,  // Short queries are usually simple
  ],
  moderate: [
    /몇.*가지|several|multiple|여러/i,
    /좀.*더|a bit|some/i,
  ],
  complex: [
    /전체|entire|all|모든|대규모|large.*scale/i,
    /아키텍처|architecture|시스템.*전체/i,
    /리팩토.*전체|refactor.*everything/i,
  ],
  critical: [
    /긴급|urgent|critical|즉시|immediately|production/i,
    /보안|security|취약점|vulnerability/i,
    /배포|deploy|프로덕션/i,
  ],
};

// AI provider priorities (generally faster/more reliable first)
const AI_PRIORITY: AIProvider[] = [
  'gemini',
  'claude-code',
  'copilot',
  'cursor-agent',
  'codex',
  'ollama',
];

// AI Intelligence Ranking (for supervisor selection - smartest first)
export const AI_INTELLIGENCE_RANKING: Record<AIProvider, number> = {
  'claude-code': 100,   // Claude - strongest reasoning, best supervisor
  'gemini': 95,         // Gemini - excellent multi-task
  'gemini-api': 93,     // Gemini API - direct API access
  'opencode': 90,       // OpenCode - versatile supervisor
  'copilot': 85,        // GitHub Copilot - good code understanding
  'cursor-agent': 80,   // Cursor - fast and capable
  'codex': 75,          // Codex - code focused
  'aider': 72,          // Aider - code assistance
  'ollama': 70,         // Ollama - local, variable quality
};

// AI Capabilities for auto-tool-trigger
export const AI_CAPABILITIES: Record<AIProvider, {
  canUseTools: boolean;
  canReadFiles: boolean;
  canExecuteCLI: boolean;
  canUseMCP: boolean;
  canUseSkills: boolean;
  maxContextLength: number;
  responseSpeed: 'fast' | 'medium' | 'slow';
}> = {
  'claude-code': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: true,
    canUseMCP: true,
    canUseSkills: true,
    maxContextLength: 200000,
    responseSpeed: 'medium',
  },
  'gemini': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: true,
    canUseMCP: true,
    canUseSkills: true,
    maxContextLength: 1000000,
    responseSpeed: 'fast',
  },
  'copilot': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: false,
    canUseMCP: false,
    canUseSkills: false,
    maxContextLength: 8000,
    responseSpeed: 'fast',
  },
  'cursor-agent': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: true,
    canUseMCP: true,
    canUseSkills: true,
    maxContextLength: 100000,
    responseSpeed: 'fast',
  },
  'codex': {
    canUseTools: false,
    canReadFiles: false,
    canExecuteCLI: false,
    canUseMCP: false,
    canUseSkills: false,
    maxContextLength: 8000,
    responseSpeed: 'medium',
  },
  'ollama': {
    canUseTools: false,
    canReadFiles: true,
    canExecuteCLI: false,
    canUseMCP: false,
    canUseSkills: false,
    maxContextLength: 4000,
    responseSpeed: 'slow',
  },
  'gemini-api': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: true,
    canUseMCP: true,
    canUseSkills: true,
    maxContextLength: 1000000,
    responseSpeed: 'fast',
  },
  'aider': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: true,
    canUseMCP: false,
    canUseSkills: false,
    maxContextLength: 32000,
    responseSpeed: 'medium',
  },
  'opencode': {
    canUseTools: true,
    canReadFiles: true,
    canExecuteCLI: true,
    canUseMCP: true,
    canUseSkills: true,
    maxContextLength: 128000,
    responseSpeed: 'fast',
  },
};

/**
 * Select the smartest available AI as supervisor
 */
export function selectSupervisorAI(availableAIs: AIProvider[]): AIProvider | null {
  if (availableAIs.length === 0) return null;

  // Sort by intelligence ranking (descending)
  const sorted = [...availableAIs].sort((a, b) =>
    AI_INTELLIGENCE_RANKING[b] - AI_INTELLIGENCE_RANKING[a]
  );

  return sorted[0];
}

/**
 * Get worker AIs (all except supervisor)
 */
export function getWorkerAIs(availableAIs: AIProvider[], supervisor: AIProvider): AIProvider[] {
  return availableAIs.filter(ai => ai !== supervisor);
}

// ============================================================================
// Classification Functions
// ============================================================================

/**
 * Classify user input to determine intent and complexity
 */
export function classifyInput(input: string): InputClassification {
  const trimmedInput = input.trim();
  const inputLower = trimmedInput.toLowerCase();

  // Intent detection
  let intent: IntentType = 'general';
  let maxMatches = 0;
  const keywords: string[] = [];

  for (const [intentType, patterns] of Object.entries(INTENT_PATTERNS)) {
    let matches = 0;
    for (const pattern of patterns) {
      const match = input.match(pattern);
      if (match) {
        matches++;
        keywords.push(match[0]);
      }
    }
    if (matches > maxMatches) {
      maxMatches = matches;
      intent = intentType as IntentType;
    }
  }

  // Complexity detection
  let complexity: ComplexityLevel = 'moderate';
  for (const [level, patterns] of Object.entries(COMPLEXITY_INDICATORS)) {
    for (const pattern of patterns) {
      if (pattern.test(input)) {
        complexity = level as ComplexityLevel;
        break;
      }
    }
  }

  // Short simple questions default to simple complexity
  if (intent === 'simple_question' || intent === 'explain') {
    if (trimmedInput.length < 100) {
      complexity = 'simple';
    }
  }

  // File operations need higher complexity if multiple files mentioned
  const fileRefs = input.match(/\.[a-z]{2,5}\b/gi) || [];
  if (fileRefs.length > 2) {
    complexity = complexity === 'simple' ? 'moderate' : complexity;
  }

  // Confidence calculation
  const confidence = calculateConfidence(maxMatches, keywords.length, intent);

  // File access detection
  const requiresFileAccess =
    intent === 'file_operation' ||
    intent === 'code_review' ||
    intent === 'bug_fix' ||
    intent === 'feature_impl' ||
    intent === 'refactor' ||
    fileRefs.length > 0;

  // Estimated tokens (rough estimation)
  const estimatedTokens = Math.ceil(trimmedInput.length / 4) * 2; // Input + expected output

  return {
    intent,
    complexity,
    confidence,
    keywords: [...new Set(keywords)],
    requiresFileAccess,
    estimatedTokens,
  };
}

function calculateConfidence(matches: number, keywordCount: number, intent: IntentType): number {
  if (intent === 'general') return 0.5;

  const baseConfidence = Math.min(matches * 0.3 + 0.4, 0.95);
  const keywordBonus = Math.min(keywordCount * 0.05, 0.15);

  return Math.min(baseConfidence + keywordBonus, 0.98);
}

// ============================================================================
// Capability-Based AI Selection
// ============================================================================

/**
 * Select AIs based on capability matching for the given task requirements
 * Considers both intelligence ranking and specific capability needs
 */
export function selectAIsByCapability(
  availableAIs: AIProvider[],
  requirements: {
    needsTools?: boolean;
    needsFiles?: boolean;
    needsCLI?: boolean;
    needsMCP?: boolean;
    minContextLength?: number;
    preferSpeed?: boolean;
  },
  maxCount: number
): AIProvider[] {
  // Score each AI based on capability match
  const scored = availableAIs.map(ai => {
    const caps = AI_CAPABILITIES[ai];
    const intelligence = AI_INTELLIGENCE_RANKING[ai] || 50;
    let score = intelligence;

    // Capability match bonuses/penalties
    if (requirements.needsTools && !caps.canUseTools) score -= 30;
    if (requirements.needsFiles && !caps.canReadFiles) score -= 20;
    if (requirements.needsCLI && !caps.canExecuteCLI) score -= 25;
    if (requirements.needsMCP && !caps.canUseMCP) score -= 20;
    if (requirements.minContextLength && caps.maxContextLength < requirements.minContextLength) score -= 15;
    if (requirements.preferSpeed) {
      if (caps.responseSpeed === 'fast') score += 10;
      else if (caps.responseSpeed === 'slow') score -= 10;
    }

    return { ai, score };
  });

  // Sort by score descending and take top N
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .map(s => s.ai);
}

/**
 * Infer task requirements from intent classification
 */
export function inferRequirements(classification: InputClassification): {
  needsTools: boolean;
  needsFiles: boolean;
  needsCLI: boolean;
  needsMCP: boolean;
  minContextLength: number;
  preferSpeed: boolean;
} {
  const { intent, complexity } = classification;
  return {
    needsTools: ['code_review', 'bug_fix', 'feature_impl', 'refactor', 'optimize', 'test'].includes(intent),
    needsFiles: ['code_review', 'bug_fix', 'feature_impl', 'refactor', 'file_operation'].includes(intent),
    needsCLI: ['bug_fix', 'test', 'feature_impl'].includes(intent),
    needsMCP: complexity === 'complex' || complexity === 'critical',
    minContextLength: complexity === 'complex' ? 32000 : complexity === 'critical' ? 100000 : 4000,
    preferSpeed: complexity === 'simple',
  };
}

// ============================================================================
// Auto-Orchestrator
// ============================================================================

/**
 * AutoOrchestrator - Determines optimal AI configuration for each query
 */
export class AutoOrchestrator {
  private rateLimits: Map<AIProvider, RateLimitState> = new Map();
  private enabledProviders: Set<AIProvider> = new Set(AI_PRIORITY);

  /**
   * Set current rate limit states
   */
  setRateLimits(limits: Map<AIProvider, RateLimitState>): void {
    this.rateLimits = limits;
  }

  /**
   * Set enabled providers
   */
  setEnabledProviders(providers: AIProvider[]): void {
    this.enabledProviders = new Set(providers);
  }

  /**
   * Get available (healthy) AIs
   */
  getAvailableAIs(): AIProvider[] {
    const now = Date.now();
    return AI_PRIORITY.filter(ai => {
      // Must be enabled
      if (!this.enabledProviders.has(ai)) return false;

      // Must not be rate-limited
      const rateLimit = this.rateLimits.get(ai);
      if (rateLimit?.isLimited && rateLimit.resetTime > now) {
        return false;
      }

      return true;
    });
  }

  /**
   * Main decision function - determines optimal AI configuration
   */
  decide(input: string): OrchestrationDecision {
    const classification = classifyInput(input);
    const availableAIs = this.getAvailableAIs();

    // No AIs available
    if (availableAIs.length === 0) {
      return {
        mode: 'individual',
        selectedAIs: [],
        reasoning: '모든 AI가 rate-limited 상태입니다',
        confidence: 0,
        estimatedLatency: 'slow',
      };
    }

    // Determine optimal configuration based on intent and complexity
    const decision = this.selectConfiguration(classification, availableAIs);

    return decision;
  }

  /**
   * Select optimal configuration based on classification
   */
  private selectConfiguration(
    classification: InputClassification,
    availableAIs: AIProvider[]
  ): OrchestrationDecision {
    const { intent, complexity } = classification;

    // 🔥 Broadcast: "모든 AI", "다같이" → ALL available AIs in parallel
    if (intent === 'broadcast') {
      return {
        mode: 'parallel',
        selectedAIs: availableAIs, // Use ALL available AIs
        reasoning: `🔊 브로드캐스트 - ${availableAIs.length}개 AI 동시 응답`,
        confidence: 0.95,
        estimatedLatency: 'medium',
      };
    }

    // 🔥 Multi-AI Discussion: "토론해", "협업해" → Discussion mode
    if (intent === 'multi_ai_discuss') {
      const aiCount = Math.min(availableAIs.length, 4); // Max 4 for discussion
      return {
        mode: 'discussion',
        selectedAIs: availableAIs.slice(0, aiCount),
        reasoning: `💬 AI 토론 - ${aiCount}개 AI가 서로 의견 교환`,
        confidence: 0.95,
        estimatedLatency: 'slow',
      };
    }

    // 🔥 Consensus Request: "합의", "결정해" → Consensus mode with voting
    if (intent === 'consensus_request') {
      const aiCount = Math.min(availableAIs.length, 4);
      return {
        mode: 'consensus',
        selectedAIs: availableAIs.slice(0, aiCount),
        reasoning: `🤝 합의 모드 - ${aiCount}개 AI 투표 및 합의`,
        confidence: 0.95,
        estimatedLatency: 'slow',
      };
    }

    // Simple questions → 1 AI (fastest available)
    if (
      complexity === 'simple' ||
      intent === 'simple_question' ||
      intent === 'explain'
    ) {
      return {
        mode: 'individual',
        selectedAIs: [availableAIs[0]],
        reasoning: `간단한 질문 - ${availableAIs[0]} 사용`,
        confidence: classification.confidence,
        estimatedLatency: 'fast',
      };
    }

    // Code tasks → 2-3 AI parallel (multiple perspectives)
    if (
      intent === 'code_review' ||
      intent === 'bug_fix' ||
      intent === 'feature_impl' ||
      intent === 'refactor' ||
      intent === 'optimize' ||
      intent === 'test'
    ) {
      const aiCount = complexity === 'moderate' ? 2 : 3;
      const requirements = inferRequirements(classification);
      const selectedAIs = selectAIsByCapability(availableAIs, requirements, aiCount);

      // If we have enough AIs for parallel, use it
      if (selectedAIs.length >= 2) {
        return {
          mode: 'parallel',
          selectedAIs,
          reasoning: `코드 작업 - ${selectedAIs.length}개 AI 병렬 처리`,
          confidence: classification.confidence,
          estimatedLatency: 'medium',
        };
      }

      // Fall back to individual if only 1 AI available
      return {
        mode: 'individual',
        selectedAIs: [selectedAIs[0]],
        reasoning: `코드 작업 - ${selectedAIs[0]} 단독 처리 (다른 AI 사용 불가)`,
        confidence: classification.confidence * 0.8,
        estimatedLatency: 'medium',
      };
    }

    // Complex/critical tasks → 3-4 AI discussion + voting
    if (complexity === 'complex' || complexity === 'critical') {
      const aiCount = complexity === 'critical' ? 4 : 3;
      const requirements = inferRequirements(classification);
      const selectedAIs = selectAIsByCapability(availableAIs, requirements, aiCount);

      // Need at least 2 AIs for discussion
      if (selectedAIs.length >= 2) {
        return {
          mode: complexity === 'critical' ? 'consensus' : 'discussion',
          selectedAIs,
          reasoning: `복잡한 작업 - ${selectedAIs.length}개 AI ${complexity === 'critical' ? '합의' : '토론'}`,
          confidence: classification.confidence,
          estimatedLatency: 'slow',
        };
      }

      // Fall back to individual
      return {
        mode: 'individual',
        selectedAIs: [selectedAIs[0]],
        reasoning: `복잡한 작업 - ${selectedAIs[0]} 단독 처리 (다른 AI 사용 불가)`,
        confidence: classification.confidence * 0.7,
        estimatedLatency: 'medium',
      };
    }

    // File operations → 2 AI parallel (verification)
    if (intent === 'file_operation') {
      const selectedAIs = availableAIs.slice(0, Math.min(2, availableAIs.length));

      if (selectedAIs.length >= 2) {
        return {
          mode: 'parallel',
          selectedAIs,
          reasoning: `파일 작업 - ${selectedAIs.length}개 AI 검증`,
          confidence: classification.confidence,
          estimatedLatency: 'medium',
        };
      }

      return {
        mode: 'individual',
        selectedAIs: [selectedAIs[0]],
        reasoning: `파일 작업 - ${selectedAIs[0]} 처리`,
        confidence: classification.confidence,
        estimatedLatency: 'fast',
      };
    }

    // Documentation → 1-2 AI
    if (intent === 'document') {
      const selectedAIs = availableAIs.slice(0, Math.min(2, availableAIs.length));

      return {
        mode: selectedAIs.length > 1 ? 'parallel' : 'individual',
        selectedAIs,
        reasoning: `문서화 작업 - ${selectedAIs.length}개 AI`,
        confidence: classification.confidence,
        estimatedLatency: 'medium',
      };
    }

    // Default: Use best available AI
    return {
      mode: 'individual',
      selectedAIs: [availableAIs[0]],
      reasoning: `일반 질문 - ${availableAIs[0]} 사용`,
      confidence: classification.confidence,
      estimatedLatency: 'fast',
    };
  }

  /**
   * Get classification for input (exposed for UI)
   */
  classify(input: string): InputClassification {
    return classifyInput(input);
  }
}

// Singleton instance
export const autoOrchestrator = new AutoOrchestrator();

// ============================================================================
// React Hook
// ============================================================================

import { useState, useCallback, useMemo } from 'react';

/**
 * Hook for using auto-orchestrator in React components
 */
export function useAutoOrchestrator() {
  const [lastDecision, setLastDecision] = useState<OrchestrationDecision | null>(null);
  const [lastClassification, setLastClassification] = useState<InputClassification | null>(null);

  const classify = useCallback((input: string) => {
    const result = autoOrchestrator.classify(input);
    setLastClassification(result);
    return result;
  }, []);

  const decide = useCallback((input: string) => {
    const result = autoOrchestrator.decide(input);
    setLastDecision(result);
    return result;
  }, []);

  const updateRateLimits = useCallback((limits: Map<AIProvider, RateLimitState>) => {
    autoOrchestrator.setRateLimits(limits);
  }, []);

  const updateEnabledProviders = useCallback((providers: AIProvider[]) => {
    autoOrchestrator.setEnabledProviders(providers);
  }, []);

  const availableAIs = useMemo(() => {
    return autoOrchestrator.getAvailableAIs();
  }, [lastDecision]); // Re-evaluate when decision changes

  return {
    classify,
    decide,
    lastDecision,
    lastClassification,
    availableAIs,
    updateRateLimits,
    updateEnabledProviders,
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get intent display name (Korean)
 */
export function getIntentDisplayName(intent: IntentType): string {
  const names: Record<IntentType, string> = {
    simple_question: '간단한 질문',
    code_review: '코드 리뷰',
    bug_fix: '버그 수정',
    feature_impl: '기능 구현',
    refactor: '리팩토링',
    explain: '설명',
    optimize: '최적화',
    test: '테스트',
    document: '문서화',
    file_operation: '파일 작업',
    general: '일반',
    broadcast: '🔊 브로드캐스트',
    multi_ai_discuss: '💬 AI 토론',
    consensus_request: '🤝 합의 요청',
  };
  return names[intent] || '일반';
}

/**
 * Get complexity display name (Korean)
 */
export function getComplexityDisplayName(complexity: ComplexityLevel): string {
  const names: Record<ComplexityLevel, string> = {
    simple: '간단',
    moderate: '보통',
    complex: '복잡',
    critical: '긴급',
  };
  return names[complexity] || '보통';
}

/**
 * Get orchestration mode display name (Korean)
 */
export function getModeDisplayName(mode: OrchestrationMode): string {
  const names: Record<OrchestrationMode, string> = {
    individual: '단일 AI',
    parallel: '병렬 처리',
    discussion: '토론',
    consensus: '합의',
  };
  return names[mode] || mode;
}
