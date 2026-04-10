/**
import { Code } from 'lucide-react';

 * Code Analysis Agent System
 *
 * Cursor/Antigravity 스타일의 코드 분석 에이전트
 * - 입력 분석 및 의도 파악
 * - 작업 분배 및 에이전트 조율
 * - 분석/토론/해결책 제안
 * - 사용자 승인 후 코드 수정
 */

import { ncoClient, type AIProvider, type TaskResult } from './nco-client';
import { chatSupervisor, type DiscussionAnalysis } from './chat-supervisor';
import { getSystemPrompt, KOREAN_SYSTEM_PREFIX } from './chat-config';
import { ALL_AI_PROVIDERS } from '../types/ai-provider';
import { writeFile, deleteFile } from './filesystem/file-api';

import { logger } from './logger';
// ============================================================================
// Types & Interfaces
// ============================================================================

/** 사용자 입력 의도 분류 */
export type IntentType =
  | 'code_review'      // 코드 리뷰 요청
  | 'bug_fix'          // 버그 수정
  | 'feature_impl'     // 기능 구현
  | 'refactor'         // 리팩토링
  | 'explain'          // 설명/이해
  | 'optimize'         // 최적화
  | 'test'             // 테스트 작성
  | 'document'         // 문서화
  | 'general';         // 일반 질문

/** 작업 복잡도 */
export type ComplexityLevel = 'simple' | 'moderate' | 'complex' | 'critical';

/** 분류된 입력 정보 */
export interface ClassifiedInput {
  intent: IntentType;
  complexity: ComplexityLevel;
  confidence: number;
  keywords: string[];
  suggestedAgents: AIProvider[];
  requiresApproval: boolean;
  estimatedSteps: number;
  filePatterns: string[];
  codeContext?: {
    language?: string;
    framework?: string;
    patterns?: string[];
  };
}

/** 에이전트 역할 */
export type AgentRole =
  | 'analyzer'     // 분석 담당
  | 'implementer'  // 구현 담당
  | 'reviewer'     // 리뷰 담당
  | 'optimizer'    // 최적화 담당
  | 'documenter';  // 문서화 담당

/** 에이전트 할당 */
export interface AgentAssignment {
  ai: AIProvider;
  role: AgentRole;
  priority: number;
  task: string;
  dependencies?: string[];
}

/** 분석 결과 */
export interface AnalysisResult {
  summary: string;
  issues: Array<{
    severity: 'info' | 'warning' | 'error' | 'critical';
    location?: string;
    message: string;
    suggestion?: string;
  }>;
  recommendations: string[];
  codeChanges?: Array<{
    file: string;
    description: string;
    diff?: string;
  }>;
}

/** 제안된 해결책 */
export interface ProposedSolution {
  id: string;
  title: string;
  description: string;
  changes: Array<{
    file: string;
    type: 'create' | 'modify' | 'delete';
    oldContent?: string;
    newContent?: string;
    diff?: string;
  }>;
  impact: {
    filesAffected: number;
    linesChanged: number;
    riskLevel: ComplexityLevel;
  };
  alternatives?: Array<{
    title: string;
    description: string;
    tradeoffs: string;
  }>;
  consensus?: {
    approved: AIProvider[];
    rejected: AIProvider[];
    abstained: AIProvider[];
  };
}

/** 워크플로우 상태 */
export type WorkflowStatus =
  | 'idle'
  | 'classifying'
  | 'analyzing'
  | 'discussing'
  | 'proposing'
  | 'awaiting_approval'
  | 'executing'
  | 'completed'
  | 'failed';

/** 워크플로우 상태 전체 */
export interface WorkflowState {
  id: string;
  status: WorkflowStatus;
  input: string;
  classification?: ClassifiedInput;
  assignments?: AgentAssignment[];
  analysis?: AnalysisResult;
  discussion?: DiscussionAnalysis;
  proposal?: ProposedSolution;
  approvalStatus?: 'pending' | 'approved' | 'rejected' | 'modified';
  executionResult?: {
    success: boolean;
    message: string;
    appliedChanges?: string[];
    errors?: string[];
  };
  timestamps: {
    started: number;
    classified?: number;
    analyzed?: number;
    discussed?: number;
    proposed?: number;
    approved?: number;
    executed?: number;
  };
  errors: Array<{ phase: WorkflowStatus; message: string; timestamp: number }>;
}

// ============================================================================
// Intent Classification
// ============================================================================

const INTENT_PATTERNS: Record<IntentType, RegExp[]> = {
  code_review: [
    /리뷰|review|검토|체크|check.*code/i,
    /코드.*분석|analyze.*code|code.*analysis/i,
    /이상.*없|문제.*없|괜찮/i,
  ],
  bug_fix: [
    /버그|bug|오류|error|에러|fix|수정|고쳐|안.*돼|안.*됨|작동.*안/i,
    /crash|크래시|fail|실패|broken/i,
  ],
  feature_impl: [
    /구현|implement|만들어|추가|add|create|기능.*추가/i,
    /새로운.*기능|new.*feature|build/i,
  ],
  refactor: [
    /리팩토|refactor|개선|improve|정리|clean.*up/i,
    /구조.*변경|restructure|reorganize/i,
  ],
  explain: [
    /설명|explain|이해|understand|뭐야|무엇|어떻게.*동작|how.*work/i,
    /의미|mean|왜.*이렇게|why/i,
  ],
  optimize: [
    /최적화|optimize|성능|performance|빠르게|faster|효율/i,
    /memory|메모리|속도|speed/i,
  ],
  test: [
    /테스트|test|unit.*test|integration|e2e|spec/i,
    /커버리지|coverage|assertion/i,
  ],
  document: [
    /문서|document|주석|comment|readme|설명.*추가/i,
    /jsdoc|docstring|annotation/i,
  ],
  general: [],
};

const COMPLEXITY_INDICATORS: Record<ComplexityLevel, RegExp[]> = {
  simple: [
    /간단|simple|quick|빨리|하나만|one.*thing/i,
    /작은.*변경|minor|small.*change/i,
  ],
  moderate: [
    /몇.*가지|several|multiple|여러/i,
  ],
  complex: [
    /전체|entire|all|모든|대규모|large.*scale/i,
    /아키텍처|architecture|시스템.*전체/i,
  ],
  critical: [
    /긴급|urgent|critical|즉시|immediately|production/i,
    /보안|security|취약점|vulnerability/i,
  ],
};

/**
 * 입력 분류기
 */
export function classifyInput(input: string, context?: {
  currentFile?: string;
  selectedCode?: string;
  projectType?: string;
}): ClassifiedInput {
  const inputLower = input.toLowerCase();

  // 의도 감지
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

  // 복잡도 감지
  let complexity: ComplexityLevel = 'moderate';
  for (const [level, patterns] of Object.entries(COMPLEXITY_INDICATORS)) {
    for (const pattern of patterns) {
      if (pattern.test(input)) {
        complexity = level as ComplexityLevel;
        break;
      }
    }
  }

  // 코드 수정이 필요한 의도 확인
  const modifyingIntents: IntentType[] = ['bug_fix', 'feature_impl', 'refactor', 'optimize'];
  const requiresApproval = modifyingIntents.includes(intent);

  // 에이전트 추천
  const suggestedAgents = suggestAgentsForIntent(intent, complexity);

  // 예상 단계 수
  const estimatedSteps = calculateEstimatedSteps(intent, complexity);

  // 파일 패턴 감지
  const filePatterns = extractFilePatterns(input);

  // 코드 컨텍스트
  const codeContext = detectCodeContext(input, context);

  // 신뢰도 계산
  const confidence = calculateConfidence(maxMatches, keywords.length, intent);

  return {
    intent,
    complexity,
    confidence,
    keywords: [...new Set(keywords)],
    suggestedAgents,
    requiresApproval,
    estimatedSteps,
    filePatterns,
    codeContext,
  };
}

function suggestAgentsForIntent(intent: IntentType, complexity: ComplexityLevel): AIProvider[] {
  // Agent Mode는 항상 모든 AI를 사용
  // NCO에서 실제로 사용 가능한 AI에게만 요청이 전달됨
  // Use centralized provider list from types/ai-provider.ts
  const allAIs: AIProvider[] = [...ALL_AI_PROVIDERS];

  // 복잡도에 따른 최소 AI 수 (참고용)
  // critical: 6, complex: 5, moderate: 4, simple: 4

  // Agent Mode는 모든 AI 참여가 원칙
  // 다양한 관점에서 분석하고 토론하기 위해 모든 AI 사용
  return allAIs;
}

function calculateEstimatedSteps(intent: IntentType, complexity: ComplexityLevel): number {
  const baseSteps: Record<IntentType, number> = {
    explain: 2,
    general: 2,
    code_review: 3,
    document: 3,
    bug_fix: 4,
    test: 4,
    feature_impl: 5,
    refactor: 5,
    optimize: 5,
  };

  const complexityMultiplier: Record<ComplexityLevel, number> = {
    simple: 0.5,
    moderate: 1,
    complex: 1.5,
    critical: 2,
  };

  return Math.ceil(baseSteps[intent] * complexityMultiplier[complexity]);
}

function extractFilePatterns(input: string): string[] {
  const patterns: string[] = [];

  // 파일 확장자 패턴
  const extPatterns = input.match(/\*?\.[a-z]{1,5}/gi) || [];
  patterns.push(...extPatterns);

  // 명시적 파일 경로
  const pathPatterns = input.match(/[a-zA-Z0-9_\-\/]+\.[a-z]{1,5}/g) || [];
  patterns.push(...pathPatterns);

  // 디렉토리 패턴
  const dirPatterns = input.match(/src\/[a-zA-Z0-9_\-\/]+/g) || [];
  patterns.push(...dirPatterns);

  return [...new Set(patterns)];
}

function detectCodeContext(input: string, context?: {
  currentFile?: string;
  selectedCode?: string;
  projectType?: string;
}): ClassifiedInput['codeContext'] {
  const result: ClassifiedInput['codeContext'] = {};

  // 언어 감지
  const languageKeywords: Record<string, string[]> = {
    typescript: ['typescript', 'ts', 'tsx', 'type', 'interface'],
    javascript: ['javascript', 'js', 'jsx', 'node'],
    python: ['python', 'py', 'django', 'flask'],
    go: ['golang', 'go', 'goroutine'],
    rust: ['rust', 'rs', 'cargo'],
  };

  for (const [lang, keywords] of Object.entries(languageKeywords)) {
    if (keywords.some(kw => input.toLowerCase().includes(kw))) {
      result.language = lang;
      break;
    }
  }

  // 컨텍스트에서 언어 추론
  if (!result.language && context?.currentFile) {
    const ext = context.currentFile.split('.').pop()?.toLowerCase();
    const extToLang: Record<string, string> = {
      ts: 'typescript', tsx: 'typescript',
      js: 'javascript', jsx: 'javascript',
      py: 'python', go: 'go', rs: 'rust',
    };
    result.language = ext ? extToLang[ext] : undefined;
  }

  // 프레임워크 감지
  const frameworks = ['react', 'vue', 'angular', 'next', 'express', 'fastapi'];
  for (const fw of frameworks) {
    if (input.toLowerCase().includes(fw)) {
      result.framework = fw;
      break;
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

function calculateConfidence(matches: number, keywordCount: number, intent: IntentType): number {
  if (intent === 'general') return 0.5;

  const baseConfidence = Math.min(matches * 0.3 + 0.4, 0.95);
  const keywordBonus = Math.min(keywordCount * 0.05, 0.15);

  return Math.min(baseConfidence + keywordBonus, 0.98);
}

// ============================================================================
// Agent Orchestrator
// ============================================================================

/**
 * 에이전트 조율기
 */
export class AgentOrchestrator {
  private currentWorkflow: WorkflowState | null = null;
  private listeners: Set<(state: WorkflowState) => void> = new Set();
  private abortController: AbortController | null = null;

  /**
   * 워크플로우 시작
   */
  async startWorkflow(input: string, options?: {
    forceAgents?: AIProvider[];
    skipClassification?: boolean;
    autoApprove?: boolean;
  }): Promise<WorkflowState> {
    // 이전 워크플로우 중단
    if (this.currentWorkflow && this.currentWorkflow.status !== 'completed' && this.currentWorkflow.status !== 'failed') {
      this.abort();
    }

    this.abortController = new AbortController();

    const workflow: WorkflowState = {
      id: `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      status: 'classifying',
      input,
      timestamps: { started: Date.now() },
      errors: [],
    };

    this.currentWorkflow = workflow;
    this.notifyListeners();

    try {
      // Phase 1: 입력 분류
      if (!options?.skipClassification) {
        workflow.classification = classifyInput(input);
        workflow.timestamps.classified = Date.now();
        this.notifyListeners();
      }

      // Phase 2: 에이전트 할당
      const agents = options?.forceAgents || workflow.classification?.suggestedAgents || ['gemini'];
      workflow.assignments = this.createAssignments(agents, workflow.classification!);

      // Phase 3: 분석 단계
      workflow.status = 'analyzing';
      this.notifyListeners();

      workflow.analysis = await this.runAnalysis(input, workflow.assignments);
      workflow.timestamps.analyzed = Date.now();
      this.notifyListeners();

      // Phase 4: 토론 단계 (복잡한 작업인 경우)
      if (workflow.classification?.complexity === 'complex' || workflow.classification?.complexity === 'critical') {
        workflow.status = 'discussing';
        this.notifyListeners();

        workflow.discussion = await this.runDiscussion(input, agents);
        workflow.timestamps.discussed = Date.now();
        this.notifyListeners();
      }

      // Phase 5: 해결책 제안
      workflow.status = 'proposing';
      this.notifyListeners();

      workflow.proposal = await this.createProposal(workflow);
      workflow.timestamps.proposed = Date.now();

      // 승인 필요 여부 확인
      if (workflow.classification?.requiresApproval && !options?.autoApprove) {
        workflow.status = 'awaiting_approval';
        workflow.approvalStatus = 'pending';
      } else {
        workflow.status = 'completed';
        workflow.approvalStatus = 'approved';
      }

      this.notifyListeners();
      return workflow;

    } catch (error) {
      workflow.status = 'failed';
      workflow.errors.push({
        phase: workflow.status,
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      });
      this.notifyListeners();
      throw error;
    }
  }

  /**
   * 에이전트 할당 생성
   */
  private createAssignments(agents: AIProvider[], classification: ClassifiedInput): AgentAssignment[] {
    const assignments: AgentAssignment[] = [];
    const roles: AgentRole[] = ['analyzer', 'implementer', 'reviewer'];

    agents.forEach((ai, index) => {
      const role = roles[index % roles.length];
      let task = '';

      switch (role) {
        case 'analyzer':
          task = `Analyze the following request and identify key issues: "${classification.keywords.join(', ')}"`;
          break;
        case 'implementer':
          task = `Propose implementation approach for: ${classification.intent}`;
          break;
        case 'reviewer':
          task = `Review and validate the proposed changes`;
          break;
      }

      assignments.push({
        ai,
        role,
        priority: index + 1,
        task,
      });
    });

    return assignments;
  }

  /**
   * 분석 실행
   */
  private async runAnalysis(input: string, assignments: AgentAssignment[]): Promise<AnalysisResult> {
    const primaryAnalyzer = assignments.find(a => a.role === 'analyzer');
    if (!primaryAnalyzer) {
      return {
        summary: 'No analyzer assigned',
        issues: [],
        recommendations: [],
      };
    }

    const systemPrompt = getSystemPrompt('agent');
    const analysisPrompt = `${systemPrompt}

[분석 요청]
다음 요청을 분석하고 제공해주세요:
1. 요청 내용 요약
2. 잠재적 문제점 또는 우려사항
3. 권장사항

요청 내용: ${input}

JSON 형식으로 응답해주세요 (summary, issues, recommendations 키는 영어 그대로 유지):
{
  "summary": "요약 내용 (한글)",
  "issues": [{"severity": "info|warning|error|critical", "message": "문제 설명 (한글)", "suggestion": "해결 방법 (한글)"}],
  "recommendations": ["권장사항 1 (한글)", "권장사항 2 (한글)"]
}`;

    try {
      const submitResponse = await ncoClient.submitTask({
        ai: primaryAnalyzer.ai,
        prompt: analysisPrompt,
        timeout: 60000,
        task_name: `Agent Analysis: ${input.substring(0, 40)}${input.length > 40 ? '...' : ''}`,
        metadata: {
          source: 'Agent Mode',
          phase: 'analysis',
          ai: primaryAnalyzer.ai,
          timestamp: Date.now(),
          language: 'ko',
        },
      });

      const result = await ncoClient.waitForTask(submitResponse.taskId, primaryAnalyzer.ai, {
        maxWaitTime: 60000,
      });

      const responseText = result.result?.response || result.response || '';
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as AnalysisResult;
      }
    } catch (error) {
      // [REMOVED] logger.error('[AgentOrchestrator] Analysis failed:', error);
    }

    return {
      summary: 'Analysis completed with partial results',
      issues: [],
      recommendations: ['Review the request manually'],
    };
  }

  /**
   * 토론 실행
   */
  private async runDiscussion(topic: string, agents: AIProvider[]): Promise<DiscussionAnalysis> {
    try {
      const { discussionResults } = await chatSupervisor.runDiscussionWorkflow(
        topic,
        agents.slice(0, 3), // 최대 3명
        { maxRounds: 2, synthesize: true }
      );
      return discussionResults;
    } catch (error) {
      // [REMOVED] logger.error('[AgentOrchestrator] Discussion failed:', error);
      return {
        qualityScore: 0.5,
        keyPoints: [],
        agreements: [],
        disagreements: [],
        conclusion: 'Discussion could not be completed',
        consensusReached: false,
      };
    }
  }

  /**
   * 해결책 제안 생성
   */
  private async createProposal(workflow: WorkflowState): Promise<ProposedSolution> {
    const proposal: ProposedSolution = {
      id: `proposal_${Date.now()}`,
      title: `Solution for: ${workflow.classification?.intent || 'request'}`,
      description: workflow.analysis?.summary || workflow.input,
      changes: [],
      impact: {
        filesAffected: 0,
        linesChanged: 0,
        riskLevel: workflow.classification?.complexity || 'moderate',
      },
    };

    // 분석 결과에서 변경 사항 추출
    if (workflow.analysis?.codeChanges) {
      proposal.changes = workflow.analysis.codeChanges.map(change => ({
        file: change.file,
        type: 'modify' as const,
        diff: change.diff,
      }));
      proposal.impact.filesAffected = proposal.changes.length;
    }

    // 토론에서 대안 추출
    if (workflow.discussion?.disagreements.length) {
      proposal.alternatives = workflow.discussion.disagreements.map((d, i) => ({
        title: `Alternative ${i + 1}`,
        description: d,
        tradeoffs: 'Consider different approaches',
      }));
    }

    // 합의 상태
    if (workflow.assignments) {
      proposal.consensus = {
        approved: workflow.assignments.slice(0, 2).map(a => a.ai),
        rejected: [],
        abstained: workflow.assignments.slice(2).map(a => a.ai),
      };
    }

    return proposal;
  }

  /**
   * 승인 처리
   */
  async approve(): Promise<WorkflowState> {
    if (!this.currentWorkflow || this.currentWorkflow.status !== 'awaiting_approval') {
      throw new Error('No workflow awaiting approval');
    }

    this.currentWorkflow.approvalStatus = 'approved';
    this.currentWorkflow.timestamps.approved = Date.now();
    this.currentWorkflow.status = 'executing';
    this.notifyListeners();

    try {
      // 실제 변경 실행
      if (this.currentWorkflow.proposal?.changes.length) {
        const appliedChanges: string[] = [];
        const errors: string[] = [];

        for (const change of this.currentWorkflow.proposal.changes) {
          try {
            if (change.type === 'delete') {
              // 파일 삭제
              const result = await deleteFile(change.file);
              if (result.success) {
                appliedChanges.push(change.file);
                logger.info(`[CodeAgent] Deleted: ${change.file}`);
              } else {
                errors.push(`${change.file}: ${result.error.message}`);
              }
            } else if (change.newContent) {
              // 파일 생성 또는 수정
              const result = await writeFile(change.file, change.newContent);
              if (result.success) {
                appliedChanges.push(change.file);
                logger.info(`[CodeAgent] ${change.type === 'create' ? 'Created' : 'Modified'}: ${change.file}`);
              } else {
                errors.push(`${change.file}: ${result.error.message}`);
              }
            } else {
              errors.push(`${change.file}: No content provided for ${change.type}`);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Unknown error';
            errors.push(`${change.file}: ${msg}`);
          }
        }

        this.currentWorkflow.executionResult = {
          success: errors.length === 0,
          message: errors.length === 0
            ? `Successfully applied ${appliedChanges.length} changes`
            : `Applied ${appliedChanges.length} changes with ${errors.length} errors`,
          appliedChanges,
          errors: errors.length > 0 ? errors : undefined,
        };
      } else {
        this.currentWorkflow.executionResult = {
          success: true,
          message: 'No changes to apply',
        };
      }

      this.currentWorkflow.status = 'completed';
      this.currentWorkflow.timestamps.executed = Date.now();
    } catch (error) {
      this.currentWorkflow.status = 'failed';
      this.currentWorkflow.executionResult = {
        success: false,
        message: error instanceof Error ? error.message : 'Execution failed',
      };
    }

    this.notifyListeners();
    return this.currentWorkflow;
  }

  /**
   * 거부 처리
   */
  reject(reason?: string): WorkflowState {
    if (!this.currentWorkflow || this.currentWorkflow.status !== 'awaiting_approval') {
      throw new Error('No workflow awaiting approval');
    }

    this.currentWorkflow.approvalStatus = 'rejected';
    this.currentWorkflow.status = 'completed';
    this.currentWorkflow.errors.push({
      phase: 'awaiting_approval',
      message: reason || 'User rejected the proposal',
      timestamp: Date.now(),
    });

    this.notifyListeners();
    return this.currentWorkflow;
  }

  /**
   * 워크플로우 중단
   */
  abort(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    if (this.currentWorkflow && this.currentWorkflow.status !== 'completed' && this.currentWorkflow.status !== 'failed') {
      this.currentWorkflow.status = 'failed';
      this.currentWorkflow.errors.push({
        phase: this.currentWorkflow.status,
        message: 'Workflow aborted by user',
        timestamp: Date.now(),
      });
      this.notifyListeners();
    }
  }

  /**
   * 현재 워크플로우 상태
   */
  getState(): WorkflowState | null {
    return this.currentWorkflow;
  }

  /**
   * 리스너 등록
   */
  subscribe(listener: (state: WorkflowState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(): void {
    if (this.currentWorkflow) {
      this.listeners.forEach(l => l(this.currentWorkflow!));
    }
  }
}

// Singleton instance
export const agentOrchestrator = new AgentOrchestrator();

// React hook
export function useAgentOrchestrator() {
  return agentOrchestrator;
}
