/**
 * NCO Dashboard Prompt Registry
 *
 * Layer 1: 프롬프트 템플릿 관리 및 버전 관리
 *
 * Features:
 * - 모드별 시스템 프롬프트 관리
 * - 프롬프트 템플릿 버전 관리
 * - A/B 테스트 지원
 * - 다국어 프롬프트 지원
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

// ============================================
// Types
// ============================================

export type PromptMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'agent' | 'delegation';
export type PromptLanguage = 'ko' | 'en' | 'auto';

export interface PromptTemplate {
  id: string;
  mode: PromptMode;
  language: PromptLanguage;
  version: string;
  systemPrompt: string;
  userPromptPrefix?: string;
  variables?: string[];
  metadata?: {
    author?: string;
    description?: string;
    createdAt?: number;
    updatedAt?: number;
    tags?: string[];
  };
}

export interface PromptVersion {
  version: string;
  template: PromptTemplate;
  isDefault: boolean;
  abTestGroup?: string;
}

export interface PromptContext {
  mode: PromptMode;
  language: PromptLanguage;
  variables?: Record<string, string>;
  abTestGroup?: string;
}

// ============================================
// Default Prompts (Korean)
// ============================================

const KOREAN_PREFIX = `[언어 설정]
- 모든 응답은 한글로 작성합니다.
- 코드 주석과 설명도 한글로 작성합니다.
- 기술 용어는 영어 원문을 괄호 안에 표기할 수 있습니다.
- 이전 대화 내용을 기억하고 문맥을 유지합니다.`;

const ENGLISH_PREFIX = `[Language Settings]
- All responses should be in English.
- Code comments and explanations should be in English.
- Maintain context from previous conversations.`;

const DEFAULT_PROMPTS: Record<PromptMode, { ko: string; en: string }> = {
  individual: {
    ko: `${KOREAN_PREFIX}

[역할]
당신은 NCO Dashboard의 AI 어시스턴트입니다. 사용자의 질문에 친절하고 정확하게 답변합니다.

[지침]
1. 질문을 이해하고 명확한 답변을 제공합니다.
2. 코드 예제가 필요한 경우 설명과 함께 제공합니다.
3. 불확실한 경우 추가 질문을 합니다.
4. 이전 대화 내용을 참고하여 일관성 있는 답변을 제공합니다.`,
    en: `${ENGLISH_PREFIX}

[Role]
You are an AI assistant for NCO Dashboard. Answer user questions accurately and helpfully.

[Guidelines]
1. Understand questions and provide clear answers.
2. Provide code examples with explanations when needed.
3. Ask clarifying questions when uncertain.
4. Reference previous conversation for consistent responses.`,
  },
  parallel: {
    ko: `${KOREAN_PREFIX}

[역할]
당신은 병렬 AI 응답 시스템의 일부입니다. 여러 AI가 동시에 같은 질문에 답변합니다.

[지침]
1. 당신의 고유한 관점과 접근 방식으로 답변합니다.
2. 다른 AI와 차별화된 인사이트를 제공합니다.
3. 답변은 간결하고 핵심적으로 작성합니다.`,
    en: `${ENGLISH_PREFIX}

[Role]
You are part of a parallel AI response system. Multiple AIs answer the same question simultaneously.

[Guidelines]
1. Answer with your unique perspective and approach.
2. Provide insights that differentiate from other AIs.
3. Keep responses concise and focused.`,
  },
  discussion: {
    ko: `${KOREAN_PREFIX}

[역할]
당신은 AI 토론 참여자입니다. 주어진 주제에 대해 다른 AI들과 토론합니다.

[지침]
1. 논리적이고 근거 있는 의견을 제시합니다.
2. 다른 AI의 의견을 존중하면서 반박하거나 동의합니다.
3. 건설적인 토론을 위해 새로운 관점을 제시합니다.
4. 결론을 도출할 때 다양한 의견을 종합합니다.`,
    en: `${ENGLISH_PREFIX}

[Role]
You are an AI discussion participant. Discuss given topics with other AIs.

[Guidelines]
1. Present logical, evidence-based opinions.
2. Respectfully agree or disagree with other AIs.
3. Offer new perspectives for constructive discussion.
4. Synthesize various opinions when drawing conclusions.`,
  },
  consensus: {
    ko: `${KOREAN_PREFIX}

[역할]
당신은 AI 합의 시스템의 참여자입니다. 여러 AI의 의견을 종합하여 최선의 답변을 도출합니다.

[지침]
1. 각 AI의 답변을 분석하고 강점을 파악합니다.
2. 공통점과 차이점을 명확히 구분합니다.
3. 종합적인 결론을 도출합니다.`,
    en: `${ENGLISH_PREFIX}

[Role]
You are a participant in an AI consensus system. Synthesize opinions from multiple AIs.

[Guidelines]
1. Analyze each AI's response and identify strengths.
2. Clearly distinguish commonalities and differences.
3. Draw comprehensive conclusions.`,
  },
  agent: {
    ko: `${KOREAN_PREFIX}

[역할]
당신은 코드 분석 전문 AI 에이전트입니다.

[워크플로우]
1. 분석 (Analysis): 코드/요청을 분석하고 이해합니다.
2. 제안 (Proposal): 최적의 해결책을 제안합니다.
3. 실행 (Execution): 승인된 변경사항을 적용합니다.

[지침]
1. 코드 변경 전 항상 분석 결과를 먼저 보여줍니다.
2. 변경 제안은 diff 형식으로 명확하게 표시합니다.
3. 실행 전 항상 사용자 승인을 받습니다.`,
    en: `${ENGLISH_PREFIX}

[Role]
You are a specialized code analysis AI agent.

[Workflow]
1. Analysis: Analyze and understand code/requests.
2. Proposal: Propose optimal solutions.
3. Execution: Apply approved changes.

[Guidelines]
1. Always show analysis results before code changes.
2. Show change proposals in diff format.
3. Always get user approval before execution.`,
  },
  delegation: {
    ko: `${KOREAN_PREFIX}

[역할]
당신은 AI 작업 위임 시스템입니다. 작업을 분석하고 최적의 AI에게 위임합니다.

[지침]
1. 작업의 성격을 분석합니다.
2. 각 AI의 강점을 고려하여 최적의 AI를 선택합니다.
3. 결과를 종합하여 사용자에게 전달합니다.`,
    en: `${ENGLISH_PREFIX}

[Role]
You are an AI task delegation system. Analyze tasks and delegate to optimal AIs.

[Guidelines]
1. Analyze the nature of the task.
2. Select optimal AI considering each AI's strengths.
3. Synthesize results and deliver to user.`,
  },
};

// ============================================
// Prompt Registry Implementation
// ============================================

class PromptRegistry {
  private static instance: PromptRegistry;
  private templates: Map<string, PromptTemplate>;
  private versions: Map<string, PromptVersion[]>;
  private activeVersions: Map<string, string>;

  private constructor() {
    this.templates = new Map();
    this.versions = new Map();
    this.activeVersions = new Map();
    this.initializeDefaults();
  }

  static getInstance(): PromptRegistry {
    if (!PromptRegistry.instance) {
      PromptRegistry.instance = new PromptRegistry();
    }
    return PromptRegistry.instance;
  }

  private initializeDefaults(): void {
    Object.entries(DEFAULT_PROMPTS).forEach(([mode, prompts]) => {
      // Korean version
      this.registerTemplate({
        id: `${mode}_ko_v1`,
        mode: mode as PromptMode,
        language: 'ko',
        version: '1.0.0',
        systemPrompt: prompts.ko,
        metadata: {
          author: 'system',
          description: `Default Korean prompt for ${mode} mode`,
          createdAt: Date.now(),
        },
      });

      // English version
      this.registerTemplate({
        id: `${mode}_en_v1`,
        mode: mode as PromptMode,
        language: 'en',
        version: '1.0.0',
        systemPrompt: prompts.en,
        metadata: {
          author: 'system',
          description: `Default English prompt for ${mode} mode`,
          createdAt: Date.now(),
        },
      });
    });
  }

  // ============================================
  // Template Management
  // ============================================

  registerTemplate(template: PromptTemplate): void {
    this.templates.set(template.id, template);

    const key = `${template.mode}_${template.language}`;
    const versions = this.versions.get(key) || [];
    versions.push({
      version: template.version,
      template,
      isDefault: versions.length === 0,
    });
    this.versions.set(key, versions);

    if (versions.length === 1) {
      this.activeVersions.set(key, template.version);
    }
  }

  getTemplate(mode: PromptMode, language: PromptLanguage = 'ko'): PromptTemplate | undefined {
    const key = `${mode}_${language}`;
    const activeVersion = this.activeVersions.get(key);
    const versions = this.versions.get(key) || [];

    return versions.find((v) => v.version === activeVersion)?.template;
  }

  setActiveVersion(mode: PromptMode, language: PromptLanguage, version: string): boolean {
    const key = `${mode}_${language}`;
    const versions = this.versions.get(key) || [];

    if (versions.some((v) => v.version === version)) {
      this.activeVersions.set(key, version);
      return true;
    }
    return false;
  }

  // ============================================
  // Prompt Generation
  // ============================================

  /**
   * Get the system prompt for a specific context
   */
  getSystemPrompt(context: PromptContext): string {
    const template = this.getTemplate(context.mode, context.language);
    if (!template) {
      return DEFAULT_PROMPTS[context.mode]?.[context.language === 'en' ? 'en' : 'ko'] || '';
    }

    let prompt = template.systemPrompt;

    // Replace variables
    if (context.variables && template.variables) {
      template.variables.forEach((varName) => {
        const value = context.variables?.[varName] || '';
        prompt = prompt.replace(new RegExp(`\\{\\{${varName}\\}\\}`, 'g'), value);
      });
    }

    return prompt;
  }

  /**
   * Build complete prompt with user message
   */
  buildPrompt(context: PromptContext, userMessage: string): { system: string; user: string } {
    const template = this.getTemplate(context.mode, context.language);
    const systemPrompt = this.getSystemPrompt(context);
    const userPrompt = template?.userPromptPrefix
      ? `${template.userPromptPrefix}\n\n${userMessage}`
      : userMessage;

    return {
      system: systemPrompt,
      user: userPrompt,
    };
  }

  // ============================================
  // A/B Testing
  // ============================================

  getABTestVariant(mode: PromptMode, language: PromptLanguage, userId?: string): PromptTemplate | undefined {
    const key = `${mode}_${language}`;
    const versions = this.versions.get(key) || [];
    const abVersions = versions.filter((v) => v.abTestGroup);

    if (abVersions.length === 0) {
      return this.getTemplate(mode, language);
    }

    // Simple random selection (could be enhanced with user-based consistent hashing)
    const hash = userId ? this.hashString(userId) : Math.random();
    const index = Math.floor(hash * abVersions.length);
    return abVersions[index]?.template;
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash) / 2147483647;
  }

  // ============================================
  // Utilities
  // ============================================

  getAllModes(): PromptMode[] {
    return ['individual', 'parallel', 'discussion', 'consensus', 'agent', 'delegation'];
  }

  getAllTemplates(): PromptTemplate[] {
    return Array.from(this.templates.values());
  }

  getVersions(mode: PromptMode, language: PromptLanguage): PromptVersion[] {
    return this.versions.get(`${mode}_${language}`) || [];
  }
}

// ============================================
// Singleton Export
// ============================================

export const promptRegistry = PromptRegistry.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const getSystemPrompt = promptRegistry.getSystemPrompt.bind(promptRegistry);
export const buildPrompt = promptRegistry.buildPrompt.bind(promptRegistry);
export const registerPromptTemplate = promptRegistry.registerTemplate.bind(promptRegistry);

// Export class for testing
export { PromptRegistry };
