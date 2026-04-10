/**
import { Check, Route } from 'lucide-react';

 * Agent Selector - Parse @mentions and route to appropriate AI agents
 *
 * Features:
 * - Parse @mentions (@Claude, @Gemini, @GPT, etc.)
 * - Route to appropriate AI agent
 * - Fallback handling
 * - Agent capability mapping
 * - Smart agent selection based on task type
 */

import type { AIProvider } from '../nco-client';

export interface AgentMention {
  agent: AIProvider;
  alias: string;
  position: {
    start: number;
    end: number;
  };
}

export interface AgentCapability {
  agent: AIProvider;
  capabilities: {
    codeCompletion: number; // 0-1 score
    codeEdit: number;
    chat: number;
    reasoning: number;
    speed: number;
    contextWindow: number; // in tokens
  };
  costTier: 'low' | 'medium' | 'high';
  availability: boolean;
}

// Agent aliases mapping
const AGENT_ALIASES: Record<string, AIProvider> = {
  // Claude variants
  '@claude': 'claude-code',
  '@claude-code': 'claude-code',
  '@anthropic': 'claude-code',
  '@sonnet': 'claude-code',

  // Gemini variants
  '@gemini': 'gemini',
  '@google': 'gemini',
  '@bard': 'gemini',

  // OpenAI variants
  '@gpt': 'codex',
  '@openai': 'codex',
  '@chatgpt': 'codex',
  '@codex': 'codex',

  // Copilot variants
  '@copilot': 'copilot',
  '@github': 'copilot',

  // Cursor variants
  '@cursor': 'cursor-agent',

  // Ollama (local)
  '@ollama': 'ollama',
  '@local': 'ollama',
};

// Agent capabilities configuration
const AGENT_CAPABILITIES: Record<AIProvider, AgentCapability> = {
  'claude-code': {
    agent: 'claude-code',
    capabilities: {
      codeCompletion: 0.95,
      codeEdit: 0.98,
      chat: 0.95,
      reasoning: 0.98,
      speed: 0.7,
      contextWindow: 200000,
    },
    costTier: 'high',
    availability: true,
  },
  'gemini': {
    agent: 'gemini',
    capabilities: {
      codeCompletion: 0.85,
      codeEdit: 0.9,
      chat: 0.9,
      reasoning: 0.92,
      speed: 0.8,
      contextWindow: 1000000,
    },
    costTier: 'medium',
    availability: true,
  },
  'codex': {
    agent: 'codex',
    capabilities: {
      codeCompletion: 0.9,
      codeEdit: 0.88,
      chat: 0.85,
      reasoning: 0.85,
      speed: 0.75,
      contextWindow: 128000,
    },
    costTier: 'high',
    availability: true,
  },
  'copilot': {
    agent: 'copilot',
    capabilities: {
      codeCompletion: 0.92,
      codeEdit: 0.85,
      chat: 0.8,
      reasoning: 0.78,
      speed: 0.9,
      contextWindow: 8000,
    },
    costTier: 'medium',
    availability: true,
  },
  'cursor-agent': {
    agent: 'cursor-agent',
    capabilities: {
      codeCompletion: 0.88,
      codeEdit: 0.9,
      chat: 0.85,
      reasoning: 0.82,
      speed: 0.85,
      contextWindow: 32000,
    },
    costTier: 'medium',
    availability: true,
  },
  'ollama': {
    agent: 'ollama',
    capabilities: {
      codeCompletion: 0.7,
      codeEdit: 0.75,
      chat: 0.75,
      reasoning: 0.7,
      speed: 0.95,
      contextWindow: 4096,
    },
    costTier: 'low',
    availability: true,
  },
  'gemini-api': {
    agent: 'gemini-api',
    capabilities: {
      codeCompletion: 0.85,
      codeEdit: 0.9,
      chat: 0.9,
      reasoning: 0.92,
      speed: 0.85,
      contextWindow: 1000000,
    },
    costTier: 'medium',
    availability: true,
  },
  'aider': {
    agent: 'aider',
    capabilities: {
      codeCompletion: 0.8,
      codeEdit: 0.85,
      chat: 0.75,
      reasoning: 0.8,
      speed: 0.7,
      contextWindow: 32000,
    },
    costTier: 'low',
    availability: true,
  },
  'opencode': {
    agent: 'opencode',
    capabilities: {
      codeCompletion: 0.9,
      codeEdit: 0.92,
      chat: 0.88,
      reasoning: 0.9,
      speed: 0.85,
      contextWindow: 128000,
    },
    costTier: 'medium',
    availability: true,
  },
};

export type TaskType = 'completion' | 'edit' | 'chat' | 'reasoning' | 'quick';

export class AgentSelector {
  private defaultAgent: AIProvider = 'claude-code';
  private capabilities: Record<AIProvider, AgentCapability>;

  constructor(customCapabilities?: Partial<Record<AIProvider, AgentCapability>>) {
    this.capabilities = { ...AGENT_CAPABILITIES, ...customCapabilities };
  }

  /**
   * Parse @mentions from text
   */
  parseMessage(text: string): AgentMention[] {
    const mentions: AgentMention[] = [];
    const mentionRegex = /@[\w-]+/g;
    let match;

    while ((match = mentionRegex.exec(text)) !== null) {
      const mention = match[0].toLowerCase();
      const agent = AGENT_ALIASES[mention];

      if (agent) {
        mentions.push({
          agent,
          alias: match[0],
          position: {
            start: match.index,
            end: match.index + match[0].length,
          },
        });
      }
    }

    return mentions;
  }

  /**
   * Remove @mentions from text
   */
  removeMentions(text: string): string {
    return text.replace(/@[\w-]+/g, '').replace(/\s+/g, ' ').trim();
  }

  /**
   * Select agent from mentions (first mention wins)
   */
  selectFromMentions(text: string, fallback?: AIProvider): AIProvider {
    const mentions = this.parseMessage(text);
    return mentions.length > 0 ? mentions[0].agent : (fallback || this.defaultAgent);
  }

  /**
   * Select best agent for a specific task type
   */
  selectForTask(taskType: TaskType, constraints?: {
    maxCost?: 'low' | 'medium' | 'high';
    minSpeed?: number;
    minContextWindow?: number;
    preferredAgents?: AIProvider[];
  }): AIProvider {
    const availableAgents = Object.values(this.capabilities)
      .filter(cap => cap.availability);

    // Apply constraints
    let filtered = availableAgents;

    if (constraints?.maxCost) {
      const costOrder = { low: 0, medium: 1, high: 2 };
      const maxCostValue = costOrder[constraints.maxCost];
      filtered = filtered.filter(cap => costOrder[cap.costTier] <= maxCostValue);
    }

    if (constraints?.minSpeed) {
      filtered = filtered.filter(cap => cap.capabilities.speed >= constraints!.minSpeed!);
    }

    if (constraints?.minContextWindow) {
      filtered = filtered.filter(cap => cap.capabilities.contextWindow >= constraints!.minContextWindow!);
    }

    if (constraints?.preferredAgents && constraints.preferredAgents.length > 0) {
      const preferred = filtered.filter(cap =>
        constraints.preferredAgents!.includes(cap.agent)
      );
      if (preferred.length > 0) {
        filtered = preferred;
      }
    }

    if (filtered.length === 0) {
      return this.defaultAgent;
    }

    // Score agents based on task type
    const scored = filtered.map(cap => {
      let score = 0;

      switch (taskType) {
        case 'completion':
          score = cap.capabilities.codeCompletion * 0.7 + cap.capabilities.speed * 0.3;
          break;
        case 'edit':
          score = cap.capabilities.codeEdit * 0.8 + cap.capabilities.reasoning * 0.2;
          break;
        case 'chat':
          score = cap.capabilities.chat * 0.6 + cap.capabilities.reasoning * 0.4;
          break;
        case 'reasoning':
          score = cap.capabilities.reasoning * 0.9 + cap.capabilities.chat * 0.1;
          break;
        case 'quick':
          score = cap.capabilities.speed * 0.7 + cap.capabilities.codeCompletion * 0.3;
          break;
      }

      return { agent: cap.agent, score };
    });

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    return scored[0].agent;
  }

  /**
   * Select agent for code completion (optimized for speed)
   */
  selectForCompletion(): AIProvider {
    return this.selectForTask('completion', { minSpeed: 0.8 });
  }

  /**
   * Select agent for code editing (optimized for quality)
   */
  selectForEdit(): AIProvider {
    return this.selectForTask('edit');
  }

  /**
   * Select agent for chat (balanced)
   */
  selectForChat(): AIProvider {
    return this.selectForTask('chat');
  }

  /**
   * Select agent for complex reasoning
   */
  selectForReasoning(): AIProvider {
    return this.selectForTask('reasoning');
  }

  /**
   * Get agent capabilities
   */
  getCapabilities(agent: AIProvider): AgentCapability | null {
    return this.capabilities[agent] || null;
  }

  /**
   * Get all available agents
   */
  getAvailableAgents(): AIProvider[] {
    return Object.values(this.capabilities)
      .filter(cap => cap.availability)
      .map(cap => cap.agent);
  }

  /**
   * Check if agent is available
   */
  isAvailable(agent: AIProvider): boolean {
    return this.capabilities[agent]?.availability ?? false;
  }

  /**
   * Set agent availability
   */
  setAvailability(agent: AIProvider, available: boolean): void {
    if (this.capabilities[agent]) {
      this.capabilities[agent].availability = available;
    }
  }

  /**
   * Get default agent
   */
  getDefault(): AIProvider {
    return this.defaultAgent;
  }

  /**
   * Set default agent
   */
  setDefault(agent: AIProvider): void {
    if (this.isAvailable(agent)) {
      this.defaultAgent = agent;
    } else {
      throw new Error(`Cannot set unavailable agent ${agent} as default`);
    }
  }

  /**
   * Select default agent with fallback
   */
  selectDefault(): AIProvider {
    if (this.isAvailable(this.defaultAgent)) {
      return this.defaultAgent;
    }

    // Fallback to first available agent
    const available = this.getAvailableAgents();
    if (available.length > 0) {
      return available[0];
    }

    // Last resort
    return 'claude-code';
  }

  /**
   * Get agent recommendation with explanation
   */
  recommend(
    taskType: TaskType,
    requirements?: {
      contextSize?: 'small' | 'medium' | 'large';
      priority?: 'speed' | 'quality' | 'cost';
    }
  ): {
    agent: AIProvider;
    reason: string;
    alternatives: AIProvider[];
  } {
    const constraints: any = {};

    // Set constraints based on requirements
    if (requirements?.contextSize === 'large') {
      constraints.minContextWindow = 100000;
    } else if (requirements?.contextSize === 'medium') {
      constraints.minContextWindow = 32000;
    }

    if (requirements?.priority === 'speed') {
      constraints.minSpeed = 0.8;
    } else if (requirements?.priority === 'cost') {
      constraints.maxCost = 'medium';
    }

    const selected = this.selectForTask(taskType, constraints);
    const capabilities = this.getCapabilities(selected);

    // Generate reason
    let reason = `Selected ${selected} for ${taskType}`;
    if (capabilities) {
      const strengths: string[] = [];
      if (capabilities.capabilities.speed > 0.85) strengths.push('fast response time');
      if (capabilities.capabilities.reasoning > 0.9) strengths.push('strong reasoning');
      if (capabilities.capabilities.contextWindow > 100000) strengths.push('large context window');
      if (capabilities.costTier === 'low') strengths.push('cost-effective');

      if (strengths.length > 0) {
        reason += ` (${strengths.join(', ')})`;
      }
    }

    // Get alternatives
    const allSuitable = Object.values(this.capabilities)
      .filter(cap => cap.availability && cap.agent !== selected)
      .map(cap => {
        let score = 0;
        switch (taskType) {
          case 'completion': score = cap.capabilities.codeCompletion; break;
          case 'edit': score = cap.capabilities.codeEdit; break;
          case 'chat': score = cap.capabilities.chat; break;
          case 'reasoning': score = cap.capabilities.reasoning; break;
          case 'quick': score = cap.capabilities.speed; break;
        }
        return { agent: cap.agent, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map(item => item.agent);

    return {
      agent: selected,
      reason,
      alternatives: allSuitable,
    };
  }
}

/**
 * Singleton instance
 */
export const agentSelector = new AgentSelector();
