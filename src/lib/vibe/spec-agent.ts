/**
 * Spec Agent v1.0
 *
 * Socratic PRD Generation Agent:
 * - Iterative clarification through questions
 * - Automatic PRD document generation
 * - User story extraction
 * - Requirement prioritization
 */

import type { AIProvider } from '@/types/ai-provider';
import { vibeLogger } from '../logger';

// ============================================
// Types
// ============================================

export interface SpecQuestion {
  id: string;
  category: QuestionCategory;
  question: string;
  options?: string[];
  required: boolean;
  answer?: string;
  followUp?: string[];
}

export type QuestionCategory =
  | 'goal'           // 프로젝트 목표
  | 'user'           // 타겟 사용자
  | 'feature'        // 핵심 기능
  | 'constraint'     // 제약 조건
  | 'technical'      // 기술 스택
  | 'timeline'       // 일정
  | 'integration'    // 외부 연동
  | 'security'       // 보안 요구사항
  | 'design'         // 디자인/비주얼
  | 'responsive'     // 반응형/디바이스
  | 'animation'      // 애니메이션/인터랙션
  | 'reference';     // 참고 사이트/스타일

export interface PRDDocument {
  id: string;
  title: string;
  version: string;
  createdAt: number;
  updatedAt: number;

  // Core sections
  overview: PRDOverview;
  userStories: UserStory[];
  requirements: Requirement[];
  constraints: Constraint[];
  acceptanceCriteria: AcceptanceCriterion[];

  // Technical
  technicalStack: TechnicalStack;
  architecture: ArchitectureNotes;

  // Metadata
  questionsAnswered: number;
  completeness: number; // 0-100%
  rawAnswers: Map<string, string>;
}

export interface PRDOverview {
  problem: string;
  solution: string;
  targetUsers: string[];
  valueProposition: string;
  successMetrics: string[];
}

export interface UserStory {
  id: string;
  persona: string;
  goal: string;
  benefit: string;
  priority: 'must' | 'should' | 'could' | 'wont';
  acceptanceCriteria: string[];
}

export interface Requirement {
  id: string;
  type: 'functional' | 'non-functional';
  category: string;
  description: string;
  priority: 'P0' | 'P1' | 'P2';
  source: string; // Which question answer led to this
}

export interface Constraint {
  type: 'technical' | 'business' | 'regulatory' | 'time';
  description: string;
  impact: 'high' | 'medium' | 'low';
}

export interface AcceptanceCriterion {
  id: string;
  requirementId: string;
  given: string;
  when: string;
  then: string;
}

export interface TechnicalStack {
  frontend: string[];
  backend: string[];
  database: string[];
  infrastructure: string[];
  tools: string[];
}

export interface ArchitectureNotes {
  patterns: string[];
  components: string[];
  dataFlow: string;
  integrations: string[];
}

export interface SpecAgentConfig {
  maxQuestions: number;
  minCompleteness: number;
  aiProvider: AIProvider;
  language: 'ko' | 'en';
}

export type QuestionCallback = (question: SpecQuestion) => Promise<string>;
export type ProgressCallback = (progress: { current: number; total: number; phase: string }) => void;

// ============================================
// Question Templates
// ============================================

const QUESTION_TEMPLATES: Record<QuestionCategory, SpecQuestion[]> = {
  goal: [
    {
      id: 'goal_1',
      category: 'goal',
      question: '이 프로젝트로 해결하려는 핵심 문제는 무엇인가요?',
      required: true,
      followUp: ['구체적인 사례를 들어주실 수 있나요?', '현재 이 문제를 어떻게 해결하고 있나요?'],
    },
    {
      id: 'goal_2',
      category: 'goal',
      question: '프로젝트의 성공을 어떻게 측정할 수 있나요? (KPI)',
      required: true,
      followUp: ['수치화할 수 있는 목표가 있나요?'],
    },
    {
      id: 'goal_3',
      category: 'goal',
      question: '프로젝트의 MVP(최소 기능 제품) 범위는 어디까지인가요?',
      required: false,
    },
  ],
  user: [
    {
      id: 'user_1',
      category: 'user',
      question: '주요 사용자는 누구인가요? (페르소나를 설명해주세요)',
      required: true,
      followUp: ['사용자의 기술 수준은 어떤가요?', '사용자의 주요 pain point는 무엇인가요?'],
    },
    {
      id: 'user_2',
      category: 'user',
      question: '예상 사용자 수는 얼마나 되나요?',
      required: false,
      options: ['1-100명', '100-1000명', '1000-10000명', '10000명 이상'],
    },
    {
      id: 'user_3',
      category: 'user',
      question: '사용자가 이 서비스를 사용하는 주요 시나리오는 무엇인가요?',
      required: true,
    },
  ],
  feature: [
    {
      id: 'feature_1',
      category: 'feature',
      question: '반드시 있어야 하는 핵심 기능 3가지는 무엇인가요?',
      required: true,
    },
    {
      id: 'feature_2',
      category: 'feature',
      question: '있으면 좋지만 필수는 아닌 기능은 무엇인가요?',
      required: false,
    },
    {
      id: 'feature_3',
      category: 'feature',
      question: '절대 포함하면 안 되는 기능이나 제한사항이 있나요?',
      required: false,
    },
  ],
  constraint: [
    {
      id: 'constraint_1',
      category: 'constraint',
      question: '예산이나 리소스 제약이 있나요?',
      required: false,
    },
    {
      id: 'constraint_2',
      category: 'constraint',
      question: '기존 시스템과의 호환성 요구사항이 있나요?',
      required: false,
    },
    {
      id: 'constraint_3',
      category: 'constraint',
      question: '법적/규제 준수 요구사항이 있나요? (GDPR, 개인정보보호법 등)',
      required: false,
    },
  ],
  technical: [
    {
      id: 'technical_1',
      category: 'technical',
      question: '선호하는 기술 스택이 있나요?',
      required: false,
      options: ['React', 'Vue', 'Next.js', 'Node.js', 'Python', '상관없음'],
    },
    {
      id: 'technical_2',
      category: 'technical',
      question: '반드시 사용해야 하거나, 피해야 하는 기술이 있나요?',
      required: false,
    },
    {
      id: 'technical_3',
      category: 'technical',
      question: '배포 환경은 어떻게 되나요?',
      required: false,
      options: ['Vercel', 'AWS', 'GCP', 'On-premise', '미정'],
    },
  ],
  timeline: [
    {
      id: 'timeline_1',
      category: 'timeline',
      question: '프로젝트 마감일이나 중요한 일정이 있나요?',
      required: false,
    },
    {
      id: 'timeline_2',
      category: 'timeline',
      question: '단계별 출시 계획이 있나요? (알파, 베타, 정식 등)',
      required: false,
    },
  ],
  integration: [
    {
      id: 'integration_1',
      category: 'integration',
      question: '연동해야 하는 외부 서비스가 있나요? (결제, 소셜 로그인, API 등)',
      required: false,
    },
    {
      id: 'integration_2',
      category: 'integration',
      question: '데이터 마이그레이션이 필요한가요?',
      required: false,
    },
  ],
  security: [
    {
      id: 'security_1',
      category: 'security',
      question: '민감한 데이터를 다루나요? (개인정보, 결제정보 등)',
      required: true,
    },
    {
      id: 'security_2',
      category: 'security',
      question: '인증/인가 요구사항이 있나요?',
      required: false,
      options: ['이메일/비밀번호', '소셜 로그인', 'SSO', '2FA', '없음'],
    },
  ],
  design: [
    {
      id: 'design_1',
      category: 'design',
      question: '색상 테마가 있나요? (밝은/어두운/특정 브랜드 색상)',
      required: false,
      options: ['밝은 테마', '어두운 테마', '브랜드 색상 있음', '상관없음'],
      followUp: ['브랜드 색상의 HEX 코드를 알려주실 수 있나요?'],
    },
    {
      id: 'design_2',
      category: 'design',
      question: '전반적인 디자인 스타일 선호는? (미니멀/모던/글래스모피즘/뉴모피즘)',
      required: false,
      options: ['미니멀', '모던', '글래스모피즘', '뉴모피즘', '상관없음'],
    },
  ],
  responsive: [
    {
      id: 'responsive_1',
      category: 'responsive',
      question: '주요 타겟 디바이스는? (모바일 우선 / 데스크톱 우선)',
      required: false,
      options: ['모바일 우선', '데스크톱 우선', '둘 다 동일하게 중요'],
    },
    {
      id: 'responsive_2',
      category: 'responsive',
      question: '지원해야 하는 최소 화면 크기가 있나요?',
      required: false,
      options: ['320px (소형 모바일)', '375px (표준 모바일)', '768px (태블릿)', '1024px (데스크톱만)'],
    },
  ],
  animation: [
    {
      id: 'animation_1',
      category: 'animation',
      question: '애니메이션 스타일 선호는? (미니멀 / 풍부한 인터랙션)',
      required: false,
      options: ['미니멀 (페이드인 정도)', '중간 (스크롤 애니메이션)', '풍부함 (Framer Motion 수준)', '없음'],
    },
    {
      id: 'animation_2',
      category: 'animation',
      question: '특별히 원하는 애니메이션 효과가 있나요? (패럴랙스, 모핑, 3D 등)',
      required: false,
    },
  ],
  reference: [
    {
      id: 'reference_1',
      category: 'reference',
      question: '참고할 웹사이트가 있나요? (URL 또는 스타일 설명)',
      required: false,
      followUp: ['해당 사이트에서 특히 마음에 드는 부분은 어디인가요?'],
    },
    {
      id: 'reference_2',
      category: 'reference',
      question: '비슷하게 만들고 싶은 유명 서비스가 있나요? (예: Notion, Linear, Stripe 등)',
      required: false,
    },
  ],
};

// ============================================
// Spec Agent Class
// ============================================

export class SpecAgent {
  private config: SpecAgentConfig;
  private questions: SpecQuestion[] = [];
  private currentIndex = 0;
  private answers: Map<string, string> = new Map();
  private prd: PRDDocument | null = null;
  private sendToAI: ((provider: AIProvider, prompt: string) => Promise<string>) | null = null;

  constructor(config: Partial<SpecAgentConfig> = {}) {
    this.config = {
      maxQuestions: config.maxQuestions ?? 15,
      minCompleteness: config.minCompleteness ?? 70,
      aiProvider: config.aiProvider ?? 'claude-code',
      language: config.language ?? 'ko',
    };

    this.initializeQuestions();
  }

  /**
   * Initialize question pool
   */
  private initializeQuestions(): void {
    // Collect required questions first
    const required: SpecQuestion[] = [];
    const optional: SpecQuestion[] = [];

    for (const category of Object.keys(QUESTION_TEMPLATES) as QuestionCategory[]) {
      for (const q of QUESTION_TEMPLATES[category]) {
        if (q.required) {
          required.push({ ...q });
        } else {
          optional.push({ ...q });
        }
      }
    }

    // Prioritize required, then fill with optional up to maxQuestions
    this.questions = [
      ...required,
      ...optional.slice(0, Math.max(0, this.config.maxQuestions - required.length)),
    ];
  }

  /**
   * Set AI communication function
   */
  setAIFunction(fn: (provider: AIProvider, prompt: string) => Promise<string>): void {
    this.sendToAI = fn;
  }

  /**
   * Get next question (Socratic method)
   */
  getNextQuestion(): SpecQuestion | null {
    if (this.currentIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentIndex];
  }

  /**
   * Submit answer and get follow-up if needed
   */
  async submitAnswer(answer: string): Promise<{
    followUp?: SpecQuestion;
    nextQuestion?: SpecQuestion;
    complete: boolean;
  }> {
    const current = this.questions[this.currentIndex];
    if (!current) {
      return { complete: true };
    }

    // Store answer
    current.answer = answer;
    this.answers.set(current.id, answer);

    // Check if follow-up is needed (AI-based decision)
    if (current.followUp && current.followUp.length > 0 && this.sendToAI) {
      const needsFollowUp = await this.checkNeedsFollowUp(current, answer);
      if (needsFollowUp) {
        const followUpQuestion: SpecQuestion = {
          id: `${current.id}_followup`,
          category: current.category,
          question: current.followUp[0],
          required: false,
        };
        return { followUp: followUpQuestion, complete: false };
      }
    }

    // Move to next question
    this.currentIndex++;

    const next = this.getNextQuestion();
    if (!next) {
      return { complete: true };
    }

    return { nextQuestion: next, complete: false };
  }

  /**
   * Check if follow-up question is needed (AI decision)
   */
  private async checkNeedsFollowUp(question: SpecQuestion, answer: string): Promise<boolean> {
    if (!this.sendToAI) return false;

    const prompt = `Analyze this Q&A and determine if a follow-up question is needed.
Question: ${question.question}
Answer: ${answer}

Reply with only "YES" or "NO".
- YES if the answer is vague, incomplete, or raises new questions
- NO if the answer is clear and sufficient`;

    try {
      const response = await this.sendToAI(this.config.aiProvider, prompt);
      return response.toUpperCase().includes('YES');
    } catch {
      return false;
    }
  }

  /**
   * Get current progress
   */
  getProgress(): { current: number; total: number; percentage: number } {
    return {
      current: this.currentIndex,
      total: this.questions.length,
      percentage: Math.round((this.currentIndex / this.questions.length) * 100),
    };
  }

  /**
   * Generate PRD from collected answers
   */
  async generatePRD(): Promise<PRDDocument> {
    if (!this.sendToAI) {
      throw new Error('AI function not set. Call setAIFunction first.');
    }

    // Build context from answers
    const answersContext = Array.from(this.answers.entries())
      .map(([id, answer]) => {
        const question = this.questions.find(q => q.id === id);
        return `Q: ${question?.question}\nA: ${answer}`;
      })
      .join('\n\n');

    // Generate PRD using AI
    const prompt = `Based on the following Q&A, generate a comprehensive PRD (Product Requirements Document).

## Collected Information:
${answersContext}

## Output Format (JSON):
{
  "overview": {
    "problem": "핵심 문제 설명",
    "solution": "제안 솔루션",
    "targetUsers": ["사용자1", "사용자2"],
    "valueProposition": "가치 제안",
    "successMetrics": ["KPI1", "KPI2"]
  },
  "userStories": [
    {
      "persona": "사용자 유형",
      "goal": "목표",
      "benefit": "혜택",
      "priority": "must|should|could|wont",
      "acceptanceCriteria": ["기준1", "기준2"]
    }
  ],
  "requirements": [
    {
      "type": "functional|non-functional",
      "category": "카테고리",
      "description": "요구사항 설명",
      "priority": "P0|P1|P2"
    }
  ],
  "constraints": [
    {
      "type": "technical|business|regulatory|time",
      "description": "제약사항",
      "impact": "high|medium|low"
    }
  ],
  "technicalStack": {
    "frontend": ["React", "TypeScript"],
    "backend": ["Node.js"],
    "database": ["PostgreSQL"],
    "infrastructure": ["AWS"],
    "tools": ["Git", "Docker"]
  }
}

Generate a complete, professional PRD in JSON format:`;

    const response = await this.sendToAI(this.config.aiProvider, prompt);

    // Parse response
    const prdData = this.parsePRDResponse(response);

    // Extract arrays safely with type guards
    const overview = (prdData.overview as PRDOverview) || this.getDefaultOverview();
    const userStoriesRaw = Array.isArray(prdData.userStories) ? prdData.userStories as Array<Record<string, unknown>> : [];
    const requirementsRaw = Array.isArray(prdData.requirements) ? prdData.requirements as Array<Record<string, unknown>> : [];
    const constraintsRaw = Array.isArray(prdData.constraints) ? prdData.constraints as Constraint[] : [];
    const techStack = (prdData.technicalStack as TechnicalStack) || this.getDefaultTechStack();

    // Build final PRD document
    this.prd = {
      id: `prd_${Date.now()}`,
      title: this.extractTitle(prdData),
      version: '1.0.0',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      overview,
      userStories: this.buildUserStories(userStoriesRaw),
      requirements: this.buildRequirements(requirementsRaw),
      constraints: constraintsRaw,
      acceptanceCriteria: this.generateAcceptanceCriteria(userStoriesRaw),
      technicalStack: techStack,
      architecture: {
        patterns: [],
        components: [],
        dataFlow: '',
        integrations: [],
      },
      questionsAnswered: this.answers.size,
      completeness: this.calculateCompleteness(),
      rawAnswers: new Map(this.answers),
    };

    return this.prd as PRDDocument;
  }

  /**
   * Parse AI response to PRD data
   */
  private parsePRDResponse(response: string): Record<string, unknown> {
    try {
      // Extract JSON from response
      const jsonMatch = response.match(/```json\s*([\s\S]*?)```/) ||
                        response.match(/```\s*([\s\S]*?)```/) ||
                        [null, response];

      let jsonStr = jsonMatch[1] || response;

      // Find JSON object
      const firstBrace = jsonStr.indexOf('{');
      const lastBrace = jsonStr.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
      }

      return JSON.parse(jsonStr);
    } catch (error) {
      vibeLogger.error('[SpecAgent] Failed to parse PRD response:', error);
      return {};
    }
  }

  /**
   * Extract title from PRD data or answers
   */
  private extractTitle(data: Record<string, unknown>): string {
    const overview = data.overview as Record<string, unknown> | undefined;
    if (overview?.solution) {
      return String(overview.solution).substring(0, 100);
    }

    // Fall back to goal answer
    const goalAnswer = this.answers.get('goal_1');
    if (goalAnswer) {
      return goalAnswer.substring(0, 100);
    }

    return 'Untitled Project';
  }

  /**
   * Build user stories with IDs
   */
  private buildUserStories(stories: Array<Record<string, unknown>>): UserStory[] {
    return stories.map((story, index) => ({
      id: `us_${index + 1}`,
      persona: String(story.persona || '사용자'),
      goal: String(story.goal || ''),
      benefit: String(story.benefit || ''),
      priority: (story.priority as UserStory['priority']) || 'should',
      acceptanceCriteria: Array.isArray(story.acceptanceCriteria)
        ? story.acceptanceCriteria.map(String)
        : [],
    }));
  }

  /**
   * Build requirements with IDs
   */
  private buildRequirements(reqs: Array<Record<string, unknown>>): Requirement[] {
    return reqs.map((req, index) => ({
      id: `req_${index + 1}`,
      type: (req.type as Requirement['type']) || 'functional',
      category: String(req.category || 'General'),
      description: String(req.description || ''),
      priority: (req.priority as Requirement['priority']) || 'P1',
      source: 'AI-generated',
    }));
  }

  /**
   * Generate acceptance criteria from user stories
   */
  private generateAcceptanceCriteria(stories: Array<Record<string, unknown>>): AcceptanceCriterion[] {
    const criteria: AcceptanceCriterion[] = [];
    let index = 1;

    for (const story of stories) {
      if (Array.isArray(story.acceptanceCriteria)) {
        for (const ac of story.acceptanceCriteria) {
          criteria.push({
            id: `ac_${index++}`,
            requirementId: `us_${stories.indexOf(story) + 1}`,
            given: '사용자가 시스템에 접근했을 때',
            when: String(ac),
            then: '예상된 결과가 발생한다',
          });
        }
      }
    }

    return criteria;
  }

  /**
   * Calculate PRD completeness
   */
  private calculateCompleteness(): number {
    const requiredQuestions = this.questions.filter(q => q.required);
    const answeredRequired = requiredQuestions.filter(q => q.answer && q.answer.length > 10);

    const baseScore = (answeredRequired.length / requiredQuestions.length) * 70;
    const bonusScore = Math.min(30, (this.answers.size - answeredRequired.length) * 3);

    return Math.round(baseScore + bonusScore);
  }

  /**
   * Get default overview
   */
  private getDefaultOverview(): PRDOverview {
    return {
      problem: this.answers.get('goal_1') || '문제 정의 필요',
      solution: '솔루션 정의 필요',
      targetUsers: [this.answers.get('user_1') || '사용자 정의 필요'],
      valueProposition: '가치 제안 정의 필요',
      successMetrics: [this.answers.get('goal_2') || 'KPI 정의 필요'],
    };
  }

  /**
   * Get default tech stack
   */
  private getDefaultTechStack(): TechnicalStack {
    const techAnswer = this.answers.get('technical_1') || '';
    return {
      frontend: techAnswer.includes('React') ? ['React', 'TypeScript'] : ['미정'],
      backend: techAnswer.includes('Node') ? ['Node.js'] : ['미정'],
      database: ['미정'],
      infrastructure: [this.answers.get('technical_3') || '미정'],
      tools: ['Git'],
    };
  }

  /**
   * Export PRD to Markdown
   */
  exportToMarkdown(): string {
    if (!this.prd) {
      throw new Error('PRD not generated yet. Call generatePRD first.');
    }

    const p = this.prd;

    return `# ${p.title}

**Version:** ${p.version}
**Created:** ${new Date(p.createdAt).toLocaleDateString()}
**Completeness:** ${p.completeness}%

---

## 1. Overview

### Problem Statement
${p.overview.problem}

### Proposed Solution
${p.overview.solution}

### Target Users
${p.overview.targetUsers.map(u => `- ${u}`).join('\n')}

### Value Proposition
${p.overview.valueProposition}

### Success Metrics
${p.overview.successMetrics.map(m => `- ${m}`).join('\n')}

---

## 2. User Stories

${p.userStories.map(us => `
### ${us.id}: ${us.persona}

**As a** ${us.persona}
**I want** ${us.goal}
**So that** ${us.benefit}

**Priority:** ${us.priority.toUpperCase()}

**Acceptance Criteria:**
${us.acceptanceCriteria.map(ac => `- [ ] ${ac}`).join('\n')}
`).join('\n')}

---

## 3. Requirements

### Functional Requirements
${p.requirements.filter(r => r.type === 'functional').map(r => `
- **[${r.priority}] ${r.category}**: ${r.description}
`).join('')}

### Non-Functional Requirements
${p.requirements.filter(r => r.type === 'non-functional').map(r => `
- **[${r.priority}] ${r.category}**: ${r.description}
`).join('')}

---

## 4. Constraints

${p.constraints.map(c => `
- **${c.type.toUpperCase()}** (${c.impact} impact): ${c.description}
`).join('')}

---

## 5. Technical Stack

| Layer | Technologies |
|-------|--------------|
| Frontend | ${p.technicalStack.frontend.join(', ')} |
| Backend | ${p.technicalStack.backend.join(', ')} |
| Database | ${p.technicalStack.database.join(', ')} |
| Infrastructure | ${p.technicalStack.infrastructure.join(', ')} |
| Tools | ${p.technicalStack.tools.join(', ')} |

---

## 6. Acceptance Criteria (Gherkin)

${p.acceptanceCriteria.map(ac => `
### ${ac.id}
\`\`\`gherkin
Given ${ac.given}
When ${ac.when}
Then ${ac.then}
\`\`\`
`).join('')}

---

*Generated by NCO Spec Agent*
`;
  }

  /**
   * Get current PRD
   */
  getPRD(): PRDDocument | null {
    return this.prd;
  }

  /**
   * Reset agent for new project
   */
  reset(): void {
    this.currentIndex = 0;
    this.answers.clear();
    this.prd = null;
    this.initializeQuestions();
  }
}

// ============================================
// Singleton Instance
// ============================================

export const specAgent = new SpecAgent();

export default specAgent;
