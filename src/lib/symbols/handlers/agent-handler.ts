/**
import { Check, Route } from 'lucide-react';

 * Agent Handler for @Claude, @Gemini, @Codex symbols
 * Routes messages to specific AI agents and tracks state
 */

import { ParsedSymbol, SymbolType } from '../symbol-parser';

export interface AgentHandlerResult {
  success: boolean;
  agent?: AgentType;
  state?: AgentState;
  error?: string;
}

export enum AgentType {
  CLAUDE = 'claude',
  GEMINI = 'gemini',
  CODEX = 'codex',
}

export interface AgentState {
  agent: AgentType;
  active: boolean;
  lastUsed?: Date;
  messageCount: number;
  context?: string;
}

export interface AgentRouteResult {
  success: boolean;
  agent: AgentType;
  routed: boolean;
  error?: string;
}

/**
 * Handle agent-specific @symbols (@Claude, @Gemini, @Codex)
 */
export class AgentHandler {
  private apiBaseUrl: string;
  private agentStates: Map<AgentType, AgentState>;
  private currentAgent?: AgentType;

  constructor(apiBaseUrl: string = '/api') {
    this.apiBaseUrl = apiBaseUrl;
    this.agentStates = new Map();
    this.initializeAgentStates();
  }

  /**
   * Initialize agent states
   */
  private initializeAgentStates(): void {
    for (const agent of Object.values(AgentType)) {
      this.agentStates.set(agent, {
        agent,
        active: false,
        messageCount: 0,
      });
    }
  }

  /**
   * Process agent symbol
   */
  async handle(symbol: ParsedSymbol): Promise<AgentHandlerResult> {
    const agent = this.symbolTypeToAgent(symbol.type);

    if (!agent) {
      return {
        success: false,
        error: 'Invalid agent symbol',
      };
    }

    // Set current agent
    this.setCurrentAgent(agent);

    // Update agent state
    this.updateAgentState(agent);

    return {
      success: true,
      agent,
      state: this.agentStates.get(agent),
    };
  }

  /**
   * Convert symbol type to agent type
   */
  private symbolTypeToAgent(symbolType: SymbolType): AgentType | null {
    switch (symbolType) {
      case SymbolType.CLAUDE:
        return AgentType.CLAUDE;
      case SymbolType.GEMINI:
        return AgentType.GEMINI;
      case SymbolType.CODEX:
        return AgentType.CODEX;
      default:
        return null;
    }
  }

  /**
   * Set current active agent
   */
  setCurrentAgent(agent: AgentType): void {
    // Deactivate all agents
    for (const state of this.agentStates.values()) {
      state.active = false;
    }

    // Activate selected agent
    const state = this.agentStates.get(agent);
    if (state) {
      state.active = true;
      this.currentAgent = agent;
    }
  }

  /**
   * Update agent state
   */
  private updateAgentState(agent: AgentType): void {
    const state = this.agentStates.get(agent);
    if (state) {
      state.lastUsed = new Date();
      state.messageCount++;
    }
  }

  /**
   * Get current active agent
   */
  getCurrentAgent(): AgentType | undefined {
    return this.currentAgent;
  }

  /**
   * Get agent state
   */
  getAgentState(agent: AgentType): AgentState | undefined {
    return this.agentStates.get(agent);
  }

  /**
   * Get all agent states
   */
  getAllAgentStates(): AgentState[] {
    return Array.from(this.agentStates.values());
  }

  /**
   * Route message to specific agent
   */
  async routeMessage(
    agent: AgentType,
    message: string,
    context?: string
  ): Promise<AgentRouteResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/agents/route`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          agent,
          message,
          context,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          agent,
          routed: false,
          error: errorData.error || `Failed to route to ${agent}: ${response.statusText}`,
        };
      }

      // Update agent state with context
      const state = this.agentStates.get(agent);
      if (state) {
        state.context = context;
      }

      return {
        success: true,
        agent,
        routed: true,
      };
    } catch (error) {
      return {
        success: false,
        agent,
        routed: false,
        error: error instanceof Error ? error.message : 'Unknown error routing message',
      };
    }
  }

  /**
   * Reset agent state
   */
  resetAgent(agent: AgentType): void {
    this.agentStates.set(agent, {
      agent,
      active: agent === this.currentAgent,
      messageCount: 0,
    });
  }

  /**
   * Reset all agent states
   */
  resetAllAgents(): void {
    this.initializeAgentStates();
    this.currentAgent = undefined;
  }

  /**
   * Check if agent is available
   */
  async isAgentAvailable(agent: AgentType): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/agents/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ agent }),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.available === true;
    } catch {
      return false;
    }
  }

  /**
   * Get agent capabilities
   */
  async getAgentCapabilities(agent: AgentType): Promise<{
    success: boolean;
    capabilities?: string[];
    error?: string;
  }> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/agents/capabilities`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ agent }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Failed to get capabilities: ${response.statusText}`,
        };
      }

      const data = await response.json();
      return {
        success: true,
        capabilities: data.capabilities || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error getting capabilities',
      };
    }
  }

  /**
   * Get agent statistics
   */
  getAgentStatistics(agent: AgentType): {
    messageCount: number;
    lastUsed?: Date;
    active: boolean;
  } {
    const state = this.agentStates.get(agent);
    return {
      messageCount: state?.messageCount || 0,
      lastUsed: state?.lastUsed,
      active: state?.active || false,
    };
  }

  /**
   * Switch to different agent
   */
  async switchAgent(newAgent: AgentType): Promise<AgentHandlerResult> {
    const isAvailable = await this.isAgentAvailable(newAgent);

    if (!isAvailable) {
      return {
        success: false,
        error: `Agent ${newAgent} is not available`,
        agent: newAgent,
      };
    }

    this.setCurrentAgent(newAgent);
    this.updateAgentState(newAgent);

    return {
      success: true,
      agent: newAgent,
      state: this.agentStates.get(newAgent),
    };
  }

  /**
   * Get supported agents
   */
  getSupportedAgents(): AgentType[] {
    return Object.values(AgentType);
  }

  /**
   * Format agent name for display
   */
  formatAgentName(agent: AgentType): string {
    switch (agent) {
      case AgentType.CLAUDE:
        return 'Claude';
      case AgentType.GEMINI:
        return 'Gemini';
      case AgentType.CODEX:
        return 'Codex';
      default:
        return agent;
    }
  }
}
