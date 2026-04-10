/**
import { Check, Key, Target, Type } from 'lucide-react';

 * NCO AI Commander System
 *
 * Manages AI collaboration hierarchy with a primary commander and deputy.
 * Commander responsibilities:
 * - Maintain context across discussions
 * - Control discussion flow and direction
 * - Ensure AIs stay on topic
 * - Aggregate and summarize conclusions
 *
 * @module ai/commander
 */

import type { AIProvider } from '@/types/ai-provider';
import { AI_INTELLIGENCE_RANKING, AI_DISPLAY_NAMES, NCO_GATEWAY_URL } from '../constants';

// ============================================================================
// Types
// ============================================================================

export interface CommanderConfig {
  /** Primary commander AI (highest intelligence) */
  primary: AIProvider;
  /** Deputy commander AI (second highest) */
  deputy: AIProvider;
  /** Maximum context tokens to maintain */
  maxContextTokens: number;
  /** Auto-intervene when discussion goes off-topic */
  autoIntervene: boolean;
  /** Summary interval (every N rounds) */
  summaryInterval: number;
}

export interface CollaborationContext {
  /** Session ID */
  sessionId: string;
  /** Main topic of discussion */
  topic: string;
  /** Sub-topics identified */
  subTopics: string[];
  /** Key points raised */
  keyPoints: string[];
  /** Areas of agreement */
  agreements: string[];
  /** Areas of disagreement */
  disagreements: string[];
  /** Current direction/focus */
  currentFocus: string;
  /** Round number */
  round: number;
  /** Total messages processed */
  messageCount: number;
  /** Context tokens used */
  tokensUsed: number;
}

export interface CommanderDirective {
  /** Type of directive */
  type: 'guide' | 'redirect' | 'summarize' | 'conclude' | 'intervene';
  /** Directive content */
  content: string;
  /** Target AI (if specific) */
  targetAI?: AIProvider;
  /** Priority level */
  priority: 'low' | 'normal' | 'high' | 'urgent';
  /** Timestamp */
  timestamp: number;
}

export interface CollaborationSummary {
  /** Session ID */
  sessionId: string;
  /** Topic */
  topic: string;
  /** Round summaries */
  roundSummaries: {
    round: number;
    summary: string;
    keyInsights: string[];
  }[];
  /** Final conclusion */
  conclusion: string;
  /** Action items */
  actionItems: string[];
  /** Participating AIs */
  participants: AIProvider[];
  /** Commander who generated summary */
  generatedBy: AIProvider;
}

export type CommanderStatus = 'active' | 'standby' | 'unavailable' | 'rate_limited';

// ============================================================================
// Commander Hierarchy
// ============================================================================

/**
 * Get commander hierarchy based on intelligence ranking
 */
export function getCommanderHierarchy(): { primary: AIProvider; deputy: AIProvider } {
  const rankings = Object.entries(AI_INTELLIGENCE_RANKING)
    .sort(([, a], [, b]) => b - a);

  return {
    primary: rankings[0][0] as AIProvider, // claude-code (95)
    deputy: rankings[1][0] as AIProvider,  // opencode (90)
  };
}

/**
 * Default commander configuration
 */
export const DEFAULT_COMMANDER_CONFIG: CommanderConfig = {
  ...getCommanderHierarchy(),
  maxContextTokens: 8000,
  autoIntervene: true,
  summaryInterval: 3, // Summarize every 3 rounds
};

// ============================================================================
// Commander Class
// ============================================================================

export class AICommander {
  private config: CommanderConfig;
  private context: CollaborationContext | null = null;
  private directives: CommanderDirective[] = [];
  private primaryStatus: CommanderStatus = 'standby';
  private deputyStatus: CommanderStatus = 'standby';

  constructor(config: Partial<CommanderConfig> = {}) {
    this.config = { ...DEFAULT_COMMANDER_CONFIG, ...config };
  }

  /**
   * Get currently active commander
   */
  getActiveCommander(): AIProvider {
    if (this.primaryStatus === 'active' || this.primaryStatus === 'standby') {
      return this.config.primary;
    }
    // Failover to deputy
    if (this.deputyStatus === 'active' || this.deputyStatus === 'standby') {
      return this.config.deputy;
    }
    // Last resort: return primary anyway
    return this.config.primary;
  }

  /**
   * Check if failover to deputy is needed
   */
  needsFailover(): boolean {
    return this.primaryStatus === 'unavailable' || this.primaryStatus === 'rate_limited';
  }

  /**
   * Update commander status
   */
  updateStatus(commander: 'primary' | 'deputy', status: CommanderStatus): void {
    if (commander === 'primary') {
      this.primaryStatus = status;
    } else {
      this.deputyStatus = status;
    }
  }

  /**
   * Initialize collaboration context
   */
  initializeContext(sessionId: string, topic: string): CollaborationContext {
    this.context = {
      sessionId,
      topic,
      subTopics: [],
      keyPoints: [],
      agreements: [],
      disagreements: [],
      currentFocus: topic,
      round: 0,
      messageCount: 0,
      tokensUsed: 0,
    };
    this.primaryStatus = 'active';
    return this.context;
  }

  /**
   * Get current context
   */
  getContext(): CollaborationContext | null {
    return this.context;
  }

  /**
   * Update context with new message
   */
  updateContext(message: {
    ai: AIProvider;
    content: string;
    round: number;
  }): void {
    if (!this.context) return;

    this.context.messageCount++;
    this.context.round = message.round;
    this.context.tokensUsed += Math.ceil(message.content.length / 4);

    // Extract key points (simple heuristic)
    const sentences = message.content.split(/[.!?]+/).filter(s => s.trim().length > 20);
    if (sentences.length > 0) {
      const keyPoint = `[${AI_DISPLAY_NAMES[message.ai]}] ${sentences[0].trim()}`;
      if (!this.context.keyPoints.includes(keyPoint)) {
        this.context.keyPoints.push(keyPoint);
        // Keep only last 10 key points
        if (this.context.keyPoints.length > 10) {
          this.context.keyPoints.shift();
        }
      }
    }
  }

  /**
   * Generate commander directive for discussion control
   */
  async generateDirective(
    type: CommanderDirective['type'],
    currentState: { messages: Array<{ ai: AIProvider; content: string }>; round: number }
  ): Promise<CommanderDirective> {
    const commander = this.getActiveCommander();
    let content = '';

    switch (type) {
      case 'guide':
        content = await this.generateGuidance(currentState);
        break;
      case 'redirect':
        content = await this.generateRedirection(currentState);
        break;
      case 'summarize':
        content = await this.generateRoundSummary(currentState);
        break;
      case 'conclude':
        content = await this.generateConclusion(currentState);
        break;
      case 'intervene':
        content = await this.generateIntervention(currentState);
        break;
    }

    const directive: CommanderDirective = {
      type,
      content,
      priority: type === 'intervene' ? 'high' : 'normal',
      timestamp: Date.now(),
    };

    this.directives.push(directive);
    return directive;
  }

  /**
   * Generate guidance for next speaker
   */
  private async generateGuidance(state: { messages: Array<{ ai: AIProvider; content: string }>; round: number }): Promise<string> {
    if (!this.context) return '';

    const prompt = `토론 지휘관으로서, 다음 발언자에게 가이던스를 제공합니다.

주제: ${this.context.topic}
현재 라운드: ${state.round}
현재 초점: ${this.context.currentFocus}
주요 포인트: ${this.context.keyPoints.slice(-3).join(', ')}

가이던스:`;

    try {
      const response = await this.callCommander(prompt);
      return response || '다른 AI들의 의견을 참고하여 새로운 관점을 제시해주세요.';
    } catch {
      return '이전 의견들을 발전시켜 구체적인 해결책을 제안해주세요.';
    }
  }

  /**
   * Generate redirection when discussion goes off-topic
   */
  private async generateRedirection(state: { messages: Array<{ ai: AIProvider; content: string }>; round: number }): Promise<string> {
    if (!this.context) return '';

    const recentMessages = state.messages.slice(-3).map(m => m.content).join('\n');

    const prompt = `토론이 원래 주제에서 벗어나고 있습니다. 방향을 수정해주세요.

원래 주제: ${this.context.topic}
최근 내용: ${recentMessages.slice(0, 500)}

방향 수정 지시:`;

    try {
      const response = await this.callCommander(prompt);
      return response || `주제로 돌아가겠습니다: "${this.context.topic}"에 대해 집중해주세요.`;
    } catch {
      return `주제로 돌아가겠습니다. "${this.context.topic}"에 초점을 맞춰 논의를 진행하겠습니다.`;
    }
  }

  /**
   * Generate round summary
   */
  private async generateRoundSummary(state: { messages: Array<{ ai: AIProvider; content: string }>; round: number }): Promise<string> {
    if (!this.context) return '';

    const roundMessages = state.messages.map(m => `${m.ai}: ${m.content.slice(0, 200)}`).join('\n');

    const prompt = `라운드 ${state.round} 요약을 작성해주세요.

주제: ${this.context.topic}
이번 라운드 의견들:
${roundMessages}

요약 (핵심 포인트와 합의/불일치 사항):`;

    try {
      const response = await this.callCommander(prompt);
      return response || `라운드 ${state.round} 완료. 다양한 관점이 제시되었습니다.`;
    } catch {
      return `라운드 ${state.round} 요약: ${this.context.keyPoints.slice(-3).join('. ')}`;
    }
  }

  /**
   * Generate final conclusion
   */
  private async generateConclusion(state: { messages: Array<{ ai: AIProvider; content: string }>; round: number }): Promise<string> {
    if (!this.context) return '';

    const prompt = `토론 최종 결론을 작성해주세요.

주제: ${this.context.topic}
총 라운드: ${state.round}
주요 포인트: ${this.context.keyPoints.join('\n')}
합의 사항: ${this.context.agreements.join(', ') || '미확정'}

최종 결론 및 액션 아이템:`;

    try {
      const response = await this.callCommander(prompt);
      return response || this.generateDefaultConclusion();
    } catch {
      return this.generateDefaultConclusion();
    }
  }

  /**
   * Generate intervention when needed
   */
  private async generateIntervention(state: { messages: Array<{ ai: AIProvider; content: string }>; round: number }): Promise<string> {
    if (!this.context) return '';

    const prompt = `토론 지휘관으로서 개입이 필요합니다.

상황: 토론이 원활하지 않거나 방향 수정이 필요합니다.
주제: ${this.context.topic}
현재 라운드: ${state.round}

개입 메시지:`;

    try {
      const response = await this.callCommander(prompt);
      return response || '지휘관: 논의를 정리하고 다음 단계로 진행하겠습니다.';
    } catch {
      return '지휘관: 현재까지의 논의를 바탕으로 구체적인 결론을 도출하겠습니다.';
    }
  }

  /**
   * Call commander AI via NCO Gateway
   */
  private async callCommander(prompt: string): Promise<string> {
    const commander = this.getActiveCommander();

    try {
      const response = await fetch(`${NCO_GATEWAY_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: commander,
          message: prompt,
          stream: false,
          role: 'commander',
        }),
      });

      if (!response.ok) {
        // Mark commander as unavailable and try deputy
        if (commander === this.config.primary) {
          this.primaryStatus = 'unavailable';
          return this.callDeputy(prompt);
        }
        throw new Error(`Commander response failed: ${response.status}`);
      }

      const data = await response.json();
      return data.response || data.content || data.message || '';
    } catch (error) {
      if (commander === this.config.primary) {
        this.primaryStatus = 'unavailable';
        return this.callDeputy(prompt);
      }
      throw error;
    }
  }

  /**
   * Call deputy commander as fallback
   */
  private async callDeputy(prompt: string): Promise<string> {
    try {
      const response = await fetch(`${NCO_GATEWAY_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: this.config.deputy,
          message: prompt,
          stream: false,
          role: 'deputy-commander',
        }),
      });

      if (!response.ok) {
        this.deputyStatus = 'unavailable';
        throw new Error(`Deputy response failed: ${response.status}`);
      }

      this.deputyStatus = 'active';
      const data = await response.json();
      return data.response || data.content || data.message || '';
    } catch (error) {
      this.deputyStatus = 'unavailable';
      throw error;
    }
  }

  /**
   * Generate default conclusion when AI unavailable
   */
  private generateDefaultConclusion(): string {
    if (!this.context) return '토론이 종료되었습니다.';

    return `
## 토론 결론

**주제**: ${this.context.topic}
**라운드**: ${this.context.round}
**총 메시지**: ${this.context.messageCount}

### 주요 포인트
${this.context.keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

### 다음 단계
- 제시된 의견들을 종합하여 실행 계획 수립 필요
- 각 AI의 전문 영역을 활용한 세부 작업 분배 검토
`.trim();
  }

  /**
   * Generate collaboration summary
   */
  async generateSummary(): Promise<CollaborationSummary> {
    if (!this.context) {
      throw new Error('No active collaboration context');
    }

    const conclusion = await this.generateConclusion({
      messages: [],
      round: this.context.round,
    });

    return {
      sessionId: this.context.sessionId,
      topic: this.context.topic,
      roundSummaries: [], // Would be populated during discussion
      conclusion,
      actionItems: this.extractActionItems(conclusion),
      participants: [], // Would be populated from session
      generatedBy: this.getActiveCommander(),
    };
  }

  /**
   * Extract action items from conclusion
   */
  private extractActionItems(conclusion: string): string[] {
    const items: string[] = [];
    const lines = conclusion.split('\n');

    for (const line of lines) {
      if (line.match(/^[-•*]\s/) || line.match(/^\d+\.\s/)) {
        items.push(line.replace(/^[-•*\d.]\s*/, '').trim());
      }
    }

    return items.filter(item => item.length > 10);
  }

  /**
   * Get commander info for display
   */
  getCommanderInfo(): {
    primary: { id: AIProvider; name: string; status: CommanderStatus; intelligence: number };
    deputy: { id: AIProvider; name: string; status: CommanderStatus; intelligence: number };
    active: AIProvider;
  } {
    return {
      primary: {
        id: this.config.primary,
        name: AI_DISPLAY_NAMES[this.config.primary],
        status: this.primaryStatus,
        intelligence: AI_INTELLIGENCE_RANKING[this.config.primary],
      },
      deputy: {
        id: this.config.deputy,
        name: AI_DISPLAY_NAMES[this.config.deputy],
        status: this.deputyStatus,
        intelligence: AI_INTELLIGENCE_RANKING[this.config.deputy],
      },
      active: this.getActiveCommander(),
    };
  }

  /**
   * Reset commander state
   */
  reset(): void {
    this.context = null;
    this.directives = [];
    this.primaryStatus = 'standby';
    this.deputyStatus = 'standby';
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let commanderInstance: AICommander | null = null;

/**
 * Get singleton commander instance
 */
export function getCommander(config?: Partial<CommanderConfig>): AICommander {
  if (!commanderInstance) {
    commanderInstance = new AICommander(config);
  }
  return commanderInstance;
}

/**
 * Reset commander instance (for testing)
 */
export function resetCommander(): void {
  if (commanderInstance) {
    commanderInstance.reset();
  }
  commanderInstance = null;
}

export default AICommander;
