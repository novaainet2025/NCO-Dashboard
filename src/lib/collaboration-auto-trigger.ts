/**
 * Collaboration Auto-Trigger System
 *
 * CLI/Chat 입력 시 자동으로 NCO AI 협업을 트리거합니다.
 * - 입력 분석 → 협업 필요 여부 판단
 * - 모드 자동 선택 (parallel/discussion/consensus)
 * - AI 자동 라우팅 및 실행
 *
 * 이 모듈은 auto-orchestrator.ts의 결정 로직을 실제로 실행합니다.
 */

import type { AIProvider } from './nco-client';
import {
  autoOrchestrator,
  classifyInput,
  type InputClassification,
  type OrchestrationDecision,
  type IntentType,
  type ComplexityLevel,
} from './auto-orchestrator';

// =======================
// Types
// =======================

export type CollaborationMode = 'individual' | 'parallel' | 'discussion' | 'consensus';

export interface CollaborationTriggerResult {
  shouldCollaborate: boolean;
  mode: CollaborationMode;
  selectedAIs: AIProvider[];
  reasoning: string;
  confidence: number;
  classification: InputClassification;
}

export interface CollaborationExecutionResult {
  success: boolean;
  mode: CollaborationMode;
  sessionId?: string;
  taskIds?: string[];
  responses?: Array<{
    ai: AIProvider;
    response: string;
    status: 'success' | 'error' | 'pending';
  }>;
  error?: string;
}

export interface CollaborationConfig {
  /** 자동 트리거 활성화 여부 (기본: true) */
  enabled: boolean;
  /** 최소 협업 AI 수 (기본: 2) */
  minAIs: number;
  /** 최대 협업 AI 수 (기본: 4) */
  maxAIs: number;
  /** 자동 실행 여부 - false면 제안만 함 (기본: false) */
  autoExecute: boolean;
  /** 기본 워크스페이스 */
  defaultWorkspace: string;
  /** 협업이 필요한 최소 복잡도 */
  minComplexityForCollaboration: ComplexityLevel;
  /** 협업 트리거 커스텀 규칙 */
  customRules: CollaborationRule[];
}

export interface CollaborationRule {
  id: string;
  name: string;
  /** 패턴 매칭 (정규식 문자열) */
  pattern: string;
  /** 트리거할 모드 */
  mode: CollaborationMode;
  /** 선호 AI 목록 */
  preferredAIs?: AIProvider[];
  /** 우선순위 (높을수록 먼저 매칭) */
  priority: number;
}

// =======================
// Default Configuration
// =======================

const DEFAULT_CONFIG: CollaborationConfig = {
  enabled: true,
  minAIs: 2,
  maxAIs: 4,
  autoExecute: false, // 기본은 제안만
  defaultWorkspace: 'NCO-Dashboard',
  minComplexityForCollaboration: 'moderate',
  customRules: [],
};

// =======================
// Enhanced Trigger Patterns
// =======================

/**
 * 협업 강제 트리거 패턴 (CLAUDE.md Auto-Trigger Rules 기반)
 */
const MANDATORY_COLLABORATION_PATTERNS: Array<{
  pattern: RegExp;
  mode: CollaborationMode;
  minAIs: number;
  description: string;
}> = [
  // Architecture/Design → Discussion (CLAUDE.md 규칙)
  {
    pattern: /아키텍처|architecture|설계|design|시스템.*구조|system.*structure/i,
    mode: 'discussion',
    minAIs: 3,
    description: '아키텍처/설계 작업 - 다중 AI 토론 필요',
  },
  // Complex Bug/Root Cause → Consensus (CLAUDE.md 규칙)
  {
    pattern: /복잡한.*버그|complex.*bug|root.*cause|근본.*원인|원인.*분석/i,
    mode: 'consensus',
    minAIs: 3,
    description: '복잡한 버그/근본 원인 분석 - AI 합의 필요',
  },
  // Security/Vulnerability → Parallel (CLAUDE.md 규칙)
  {
    pattern: /보안|security|취약점|vulnerability|xss|sql.*injection|csrf/i,
    mode: 'parallel',
    minAIs: 2,
    description: '보안 분석 - 병렬 검토 필요',
  },
  // Production/Deploy → Consensus (고위험 작업)
  {
    pattern: /프로덕션|production|배포|deploy|롤백|rollback|릴리즈|release/i,
    mode: 'consensus',
    minAIs: 3,
    description: '프로덕션 작업 - AI 합의 필수',
  },
  // Critical/Urgent → Consensus
  {
    pattern: /긴급|urgent|critical|크리티컬|즉시|immediately/i,
    mode: 'consensus',
    minAIs: 2,
    description: '긴급 작업 - AI 합의 권장',
  },
  // Review/Analysis → Discussion
  {
    pattern: /리뷰|review|분석|analyze|검토|examine|코드.*검사/i,
    mode: 'discussion',
    minAIs: 2,
    description: '리뷰/분석 작업 - 다중 관점 필요',
  },
  // Planning → Discussion
  {
    pattern: /계획|plan|기획|strategy|전략|로드맵|roadmap/i,
    mode: 'discussion',
    minAIs: 2,
    description: '계획/전략 작업 - 다중 AI 토론',
  },
  // Optimization → Parallel
  {
    pattern: /최적화|optimize|성능.*개선|performance|튜닝|tuning/i,
    mode: 'parallel',
    minAIs: 2,
    description: '최적화 작업 - 병렬 분석',
  },
  // Refactoring → Discussion
  {
    pattern: /리팩토링|refactor|구조.*변경|restructure|재설계/i,
    mode: 'discussion',
    minAIs: 2,
    description: '리팩토링 - 다중 AI 토론',
  },
  // Testing → Parallel
  {
    pattern: /테스트.*작성|write.*test|테스트.*추가|add.*test|단위.*테스트|unit.*test/i,
    mode: 'parallel',
    minAIs: 2,
    description: '테스트 작성 - 병렬 작업',
  },
];

/**
 * 단독 작업 패턴 (협업 불필요)
 */
const INDIVIDUAL_PATTERNS: RegExp[] = [
  // 간단한 질문
  /^(뭐야|뭐지|what is|what's)\s*.{0,30}$/i,
  // 간단한 설명 요청
  /설명해줘|explain\s+.{0,20}$/i,
  // 단순 확인
  /확인해|check\s+.{0,20}$/i,
  // 짧은 명령
  /^.{0,50}$/,
];

// =======================
// Collaboration Auto-Trigger Class
// =======================

export class CollaborationAutoTrigger {
  private config: CollaborationConfig;
  private ncoApiUrl: string;
  private dashboardUrl: string;

  constructor(config: Partial<CollaborationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.ncoApiUrl = 'http://localhost:6200';
    this.dashboardUrl = 'http://localhost:6260';
  }

  /**
   * 입력 분석 및 협업 필요 여부 판단
   */
  analyze(input: string): CollaborationTriggerResult {
    if (!this.config.enabled) {
      return this.createIndividualResult(input, '자동 협업 트리거 비활성화');
    }

    const trimmedInput = input.trim();

    // 1. 단독 작업 패턴 체크 (협업 불필요)
    if (this.shouldBeIndividual(trimmedInput)) {
      return this.createIndividualResult(input, '간단한 작업 - 단독 처리 적합');
    }

    // 2. 강제 협업 패턴 체크
    const mandatoryMatch = this.checkMandatoryCollaboration(trimmedInput);
    if (mandatoryMatch) {
      return mandatoryMatch;
    }

    // 3. 커스텀 규칙 체크
    const customMatch = this.checkCustomRules(trimmedInput);
    if (customMatch) {
      return customMatch;
    }

    // 4. auto-orchestrator 기반 분석
    const orchestratorDecision = autoOrchestrator.decide(input);
    const classification = classifyInput(input);

    // 5. 복잡도 기반 협업 결정
    if (this.shouldCollaborateByComplexity(classification)) {
      return {
        shouldCollaborate: true,
        mode: orchestratorDecision.mode as CollaborationMode,
        selectedAIs: orchestratorDecision.selectedAIs,
        reasoning: orchestratorDecision.reasoning,
        confidence: orchestratorDecision.confidence,
        classification,
      };
    }

    // 6. 의도 기반 협업 결정
    if (this.shouldCollaborateByIntent(classification)) {
      return {
        shouldCollaborate: true,
        mode: this.getModeForIntent(classification.intent),
        selectedAIs: autoOrchestrator.getAvailableAIs().slice(0, this.config.maxAIs),
        reasoning: `${classification.intent} 작업 - 협업 권장`,
        confidence: classification.confidence,
        classification,
      };
    }

    // 기본: 단독 작업
    return this.createIndividualResult(input, '협업 조건 미충족 - 단독 처리');
  }

  /**
   * 협업 실행 (analyze 결과 기반)
   */
  async execute(
    input: string,
    triggerResult?: CollaborationTriggerResult
  ): Promise<CollaborationExecutionResult> {
    const result = triggerResult || this.analyze(input);

    if (!result.shouldCollaborate || result.mode === 'individual') {
      return {
        success: true,
        mode: 'individual',
        responses: [],
      };
    }

    try {
      switch (result.mode) {
        case 'parallel':
          return await this.executeParallel(input, result.selectedAIs);
        case 'discussion':
          return await this.executeDiscussion(input, result.selectedAIs);
        case 'consensus':
          return await this.executeConsensus(input, result.selectedAIs);
        default:
          return { success: false, mode: result.mode, error: '지원하지 않는 모드' };
      }
    } catch (error) {
      return {
        success: false,
        mode: result.mode,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Parallel 모드 실행
   */
  private async executeParallel(
    input: string,
    ais: AIProvider[]
  ): Promise<CollaborationExecutionResult> {
    const response = await fetch(`${this.dashboardUrl}/api/chat/parallel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input,
        providers: ais,
        workspace: this.config.defaultWorkspace,
      }),
    });

    if (!response.ok) {
      throw new Error(`Parallel 실행 실패: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      success: true,
      mode: 'parallel',
      sessionId: data.sessionId,
      taskIds: data.tasks?.map((t: { taskId: string }) => t.taskId),
    };
  }

  /**
   * Discussion 모드 실행
   */
  private async executeDiscussion(
    input: string,
    ais: AIProvider[]
  ): Promise<CollaborationExecutionResult> {
    const response = await fetch(`${this.dashboardUrl}/api/chat/discussion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: input,
        participants: ais,
        rounds: 2,
        workspaceId: this.config.defaultWorkspace,
      }),
    });

    if (!response.ok) {
      throw new Error(`Discussion 실행 실패: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      success: true,
      mode: 'discussion',
      sessionId: data.discussion_id || data.sessionId,
    };
  }

  /**
   * Consensus 모드 실행
   */
  private async executeConsensus(
    input: string,
    ais: AIProvider[]
  ): Promise<CollaborationExecutionResult> {
    const response = await fetch(`${this.dashboardUrl}/api/chat/consensus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: input,
        participants: ais,
        threshold: 0.7,
        workspaceId: this.config.defaultWorkspace,
      }),
    });

    if (!response.ok) {
      throw new Error(`Consensus 실행 실패: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      success: true,
      mode: 'consensus',
      sessionId: data.consensus_id || data.sessionId,
    };
  }

  // =======================
  // Helper Methods
  // =======================

  private shouldBeIndividual(input: string): boolean {
    // 짧은 입력
    if (input.length < 30) return true;

    // 단독 패턴 매칭
    return INDIVIDUAL_PATTERNS.some((pattern) => pattern.test(input));
  }

  private checkMandatoryCollaboration(input: string): CollaborationTriggerResult | null {
    for (const rule of MANDATORY_COLLABORATION_PATTERNS) {
      if (rule.pattern.test(input)) {
        const availableAIs = autoOrchestrator.getAvailableAIs();
        const selectedAIs = availableAIs.slice(0, Math.max(rule.minAIs, this.config.minAIs));

        if (selectedAIs.length < 2) {
          // AI가 부족하면 단독으로 폴백
          return null;
        }

        return {
          shouldCollaborate: true,
          mode: rule.mode,
          selectedAIs,
          reasoning: rule.description,
          confidence: 0.95,
          classification: classifyInput(input),
        };
      }
    }
    return null;
  }

  private checkCustomRules(input: string): CollaborationTriggerResult | null {
    const sortedRules = [...this.config.customRules].sort((a, b) => b.priority - a.priority);

    for (const rule of sortedRules) {
      const regex = new RegExp(rule.pattern, 'i');
      if (regex.test(input)) {
        const availableAIs = autoOrchestrator.getAvailableAIs();
        const selectedAIs = rule.preferredAIs
          ? rule.preferredAIs.filter((ai) => availableAIs.includes(ai))
          : availableAIs.slice(0, this.config.maxAIs);

        if (selectedAIs.length < 2) {
          return null;
        }

        return {
          shouldCollaborate: true,
          mode: rule.mode,
          selectedAIs,
          reasoning: rule.name,
          confidence: 0.9,
          classification: classifyInput(input),
        };
      }
    }
    return null;
  }

  private shouldCollaborateByComplexity(classification: InputClassification): boolean {
    const complexityOrder: ComplexityLevel[] = ['simple', 'moderate', 'complex', 'critical'];
    const minIndex = complexityOrder.indexOf(this.config.minComplexityForCollaboration);
    const currentIndex = complexityOrder.indexOf(classification.complexity);

    return currentIndex >= minIndex && classification.complexity !== 'simple';
  }

  private shouldCollaborateByIntent(classification: InputClassification): boolean {
    const collaborativeIntents: IntentType[] = [
      'code_review',
      'bug_fix',
      'feature_impl',
      'refactor',
      'optimize',
      'broadcast',
      'multi_ai_discuss',
      'consensus_request',
    ];

    return collaborativeIntents.includes(classification.intent);
  }

  private getModeForIntent(intent: IntentType): CollaborationMode {
    switch (intent) {
      case 'broadcast':
        return 'parallel';
      case 'multi_ai_discuss':
        return 'discussion';
      case 'consensus_request':
        return 'consensus';
      case 'code_review':
      case 'bug_fix':
        return 'parallel';
      case 'feature_impl':
      case 'refactor':
        return 'discussion';
      case 'optimize':
        return 'parallel';
      default:
        return 'parallel';
    }
  }

  private createIndividualResult(input: string, reasoning: string): CollaborationTriggerResult {
    return {
      shouldCollaborate: false,
      mode: 'individual',
      selectedAIs: [],
      reasoning,
      confidence: 1.0,
      classification: classifyInput(input),
    };
  }

  // =======================
  // Configuration Methods
  // =======================

  updateConfig(config: Partial<CollaborationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): CollaborationConfig {
    return { ...this.config };
  }

  addCustomRule(rule: CollaborationRule): void {
    this.config.customRules.push(rule);
  }

  removeCustomRule(ruleId: string): void {
    this.config.customRules = this.config.customRules.filter((r) => r.id !== ruleId);
  }
}

// =======================
// Singleton Instance
// =======================

export const collaborationTrigger = new CollaborationAutoTrigger();

// =======================
// Helper Functions
// =======================

/**
 * 빠른 협업 분석 (UI에서 사용)
 */
export function analyzeForCollaboration(input: string): CollaborationTriggerResult {
  return collaborationTrigger.analyze(input);
}

/**
 * 협업 실행 (분석 + 실행)
 */
export async function executeCollaboration(
  input: string
): Promise<CollaborationExecutionResult> {
  const analysis = collaborationTrigger.analyze(input);
  return collaborationTrigger.execute(input, analysis);
}

/**
 * 모드 표시 이름 (한국어)
 */
export function getCollaborationModeDisplayName(mode: CollaborationMode): string {
  const names: Record<CollaborationMode, string> = {
    individual: '단독',
    parallel: '병렬',
    discussion: '토론',
    consensus: '합의',
  };
  return names[mode];
}

/**
 * 모드 아이콘
 */
export function getCollaborationModeIcon(mode: CollaborationMode): string {
  const icons: Record<CollaborationMode, string> = {
    individual: '1',
    parallel: '||',
    discussion: '?',
    consensus: 'O',
  };
  return icons[mode];
}
