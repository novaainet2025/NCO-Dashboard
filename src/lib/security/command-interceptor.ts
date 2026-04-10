/**
import { Check, Split } from 'lucide-react';

 * Command Interceptor
 *
 * Intercepts commands before execution to check for destructive patterns
 * and determine whether they should be allowed, blocked, or require confirmation.
 *
 * @module command-interceptor
 */

import {
  type DestructivePattern,
  RiskLevel,
  findDestructivePatterns,
  getHighestRiskLevel,
  isWhitelisted
} from './destructive-patterns';

/**
 * Interception decision
 */
export const InterceptionDecision = {
  /** Allow the command to execute immediately */
  ALLOW: 'allow',
  /** Block the command from executing */
  BLOCK: 'block',
  /** Prompt the user for confirmation */
  PROMPT: 'prompt'
} as const;

export type InterceptionDecision = typeof InterceptionDecision[keyof typeof InterceptionDecision];

/**
 * Result of command interception
 */
export interface InterceptionResult {
  /** The interception decision */
  decision: InterceptionDecision;
  /** The original command */
  command: string;
  /** Matched destructive patterns */
  patterns: DestructivePattern[];
  /** Highest risk level detected */
  riskLevel: RiskLevel | null;
  /** Reason for the decision */
  reason: string;
  /** Whether the command is whitelisted */
  isWhitelisted: boolean;
  /** Timestamp of interception */
  timestamp: Date;
  /** Suggested safe alternative (if any) */
  safeAlternative?: string;
}

/**
 * Configuration for command interceptor
 */
export interface InterceptorConfig {
  /** Whether interception is enabled */
  enabled: boolean;
  /** Whether to block critical commands automatically */
  blockCritical: boolean;
  /** Whether to prompt for dangerous commands */
  promptForDangerous: boolean;
  /** Whether to prompt for warning-level commands */
  promptForWarnings: boolean;
  /** Custom patterns to block (regex strings) */
  customBlockPatterns?: string[];
  /** Commands to always allow (even if they match patterns) */
  allowedCommands?: string[];
  /** Maximum command length to intercept (prevents DOS) */
  maxCommandLength?: number;
}

/**
 * Default interceptor configuration
 */
export const DEFAULT_CONFIG: InterceptorConfig = {
  enabled: true,
  blockCritical: false, // Don't auto-block, always prompt
  promptForDangerous: true,
  promptForWarnings: true,
  maxCommandLength: 10000
};

/**
 * Command Interceptor class
 */
export class CommandInterceptor {
  private config: InterceptorConfig;
  private customBlockPatterns: RegExp[];
  private allowedCommandsSet: Set<string>;

  constructor(config: Partial<InterceptorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.customBlockPatterns = (config.customBlockPatterns || []).map(
      pattern => new RegExp(pattern, 'i')
    );
    this.allowedCommandsSet = new Set(config.allowedCommands || []);
  }

  /**
   * Update interceptor configuration
   */
  public updateConfig(config: Partial<InterceptorConfig>): void {
    this.config = { ...this.config, ...config };

    if (config.customBlockPatterns) {
      this.customBlockPatterns = config.customBlockPatterns.map(
        pattern => new RegExp(pattern, 'i')
      );
    }

    if (config.allowedCommands) {
      this.allowedCommandsSet = new Set(config.allowedCommands);
    }
  }

  /**
   * Get current configuration
   */
  public getConfig(): InterceptorConfig {
    return { ...this.config };
  }

  /**
   * Intercept a command and determine if it should be allowed
   */
  public intercept(command: string): InterceptionResult {
    const timestamp = new Date();

    // If interception is disabled, allow everything
    if (!this.config.enabled) {
      return {
        decision: InterceptionDecision.ALLOW,
        command,
        patterns: [],
        riskLevel: null,
        reason: 'Interception disabled',
        isWhitelisted: false,
        timestamp
      };
    }

    // Check command length
    if (this.config.maxCommandLength && command.length > this.config.maxCommandLength) {
      return {
        decision: InterceptionDecision.BLOCK,
        command: command.substring(0, 100) + '...',
        patterns: [],
        riskLevel: RiskLevel.CRITICAL,
        reason: 'Command exceeds maximum allowed length',
        isWhitelisted: false,
        timestamp
      };
    }

    // Trim and normalize command
    const normalizedCommand = command.trim();

    // Check if command is in allowed list
    if (this.allowedCommandsSet.has(normalizedCommand)) {
      return {
        decision: InterceptionDecision.ALLOW,
        command,
        patterns: [],
        riskLevel: null,
        reason: 'Command is in allowed list',
        isWhitelisted: false,
        timestamp
      };
    }

    // Check if command is whitelisted (safe variant)
    const whitelistEntry = isWhitelisted(normalizedCommand);
    if (whitelistEntry) {
      return {
        decision: InterceptionDecision.ALLOW,
        command,
        patterns: [],
        riskLevel: null,
        reason: `Safe variant: ${whitelistEntry.reason}`,
        isWhitelisted: true,
        timestamp
      };
    }

    // Check for custom block patterns
    for (const pattern of this.customBlockPatterns) {
      if (pattern.test(normalizedCommand)) {
        return {
          decision: InterceptionDecision.BLOCK,
          command,
          patterns: [],
          riskLevel: RiskLevel.CRITICAL,
          reason: 'Matches custom block pattern',
          isWhitelisted: false,
          timestamp
        };
      }
    }

    // Find matching destructive patterns
    const patterns = findDestructivePatterns(normalizedCommand);

    // If no patterns matched, allow
    if (patterns.length === 0) {
      return {
        decision: InterceptionDecision.ALLOW,
        command,
        patterns: [],
        riskLevel: null,
        reason: 'No destructive patterns detected',
        isWhitelisted: false,
        timestamp
      };
    }

    // Determine highest risk level
    const riskLevel = getHighestRiskLevel(patterns);

    // Get safe alternative from first pattern that has one
    const safeAlternative = patterns.find(p => p.safeAlternative)?.safeAlternative;

    // Make decision based on risk level and configuration
    let decision: InterceptionDecision;
    let reason: string;

    switch (riskLevel) {
      case RiskLevel.CRITICAL:
        if (this.config.blockCritical) {
          decision = InterceptionDecision.BLOCK;
          reason = 'Critical risk command blocked by policy';
        } else {
          decision = InterceptionDecision.PROMPT;
          reason = 'Critical risk command requires confirmation';
        }
        break;

      case RiskLevel.DANGEROUS:
        if (this.config.promptForDangerous) {
          decision = InterceptionDecision.PROMPT;
          reason = 'Dangerous command requires confirmation';
        } else {
          decision = InterceptionDecision.ALLOW;
          reason = 'Dangerous command allowed by policy';
        }
        break;

      case RiskLevel.WARNING:
        if (this.config.promptForWarnings) {
          decision = InterceptionDecision.PROMPT;
          reason = 'Warning-level command requires confirmation';
        } else {
          decision = InterceptionDecision.ALLOW;
          reason = 'Warning-level command allowed by policy';
        }
        break;

      default:
        decision = InterceptionDecision.ALLOW;
        reason = 'Unknown risk level, defaulting to allow';
    }

    return {
      decision,
      command,
      patterns,
      riskLevel,
      reason,
      isWhitelisted: false,
      timestamp,
      safeAlternative
    };
  }

  /**
   * Intercept multiple commands (separated by &&, ||, ;, etc.)
   */
  public interceptMultiple(commandString: string): InterceptionResult[] {
    // Split on common command separators, but be careful with quoted strings
    const commands = this.splitCommands(commandString);
    return commands.map(cmd => this.intercept(cmd));
  }

  /**
   * Check if any command in a chain would be blocked or require prompt
   */
  public wouldBlockOrPrompt(commandString: string): boolean {
    const results = this.interceptMultiple(commandString);
    return results.some(
      r => r.decision === InterceptionDecision.BLOCK ||
           r.decision === InterceptionDecision.PROMPT
    );
  }

  /**
   * Get summary of interception results
   */
  public getSummary(results: InterceptionResult[]): {
    total: number;
    allowed: number;
    blocked: number;
    prompted: number;
    criticalCount: number;
    dangerousCount: number;
    warningCount: number;
  } {
    const summary = {
      total: results.length,
      allowed: 0,
      blocked: 0,
      prompted: 0,
      criticalCount: 0,
      dangerousCount: 0,
      warningCount: 0
    };

    for (const result of results) {
      switch (result.decision) {
        case InterceptionDecision.ALLOW:
          summary.allowed++;
          break;
        case InterceptionDecision.BLOCK:
          summary.blocked++;
          break;
        case InterceptionDecision.PROMPT:
          summary.prompted++;
          break;
      }

      switch (result.riskLevel) {
        case RiskLevel.CRITICAL:
          summary.criticalCount++;
          break;
        case RiskLevel.DANGEROUS:
          summary.dangerousCount++;
          break;
        case RiskLevel.WARNING:
          summary.warningCount++;
          break;
      }
    }

    return summary;
  }

  /**
   * Split command string on separators while respecting quotes
   */
  private splitCommands(commandString: string): string[] {
    const commands: string[] = [];
    let current = '';
    let inSingleQuote = false;
    let inDoubleQuote = false;
    let escaped = false;

    for (let i = 0; i < commandString.length; i++) {
      const char = commandString[i];
      const nextChar = commandString[i + 1];

      if (escaped) {
        current += char;
        escaped = false;
        continue;
      }

      if (char === '\\') {
        escaped = true;
        current += char;
        continue;
      }

      if (char === "'" && !inDoubleQuote) {
        inSingleQuote = !inSingleQuote;
        current += char;
        continue;
      }

      if (char === '"' && !inSingleQuote) {
        inDoubleQuote = !inDoubleQuote;
        current += char;
        continue;
      }

      if (!inSingleQuote && !inDoubleQuote) {
        // Check for command separators
        if (char === ';') {
          if (current.trim()) commands.push(current.trim());
          current = '';
          continue;
        }

        if (char === '&' && nextChar === '&') {
          if (current.trim()) commands.push(current.trim());
          current = '';
          i++; // Skip next &
          continue;
        }

        if (char === '|') {
          if (nextChar === '|') {
            if (current.trim()) commands.push(current.trim());
            current = '';
            i++; // Skip next |
            continue;
          }
          // Single | is a pipe, not a separator - treat as part of command
        }
      }

      current += char;
    }

    if (current.trim()) {
      commands.push(current.trim());
    }

    return commands.filter(cmd => cmd.length > 0);
  }

  /**
   * Enable or disable interception
   */
  public setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
  }

  /**
   * Check if interception is enabled
   */
  public isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Add a command to the allowed list
   */
  public allowCommand(command: string): void {
    this.allowedCommandsSet.add(command.trim());
  }

  /**
   * Remove a command from the allowed list
   */
  public disallowCommand(command: string): void {
    this.allowedCommandsSet.delete(command.trim());
  }

  /**
   * Check if a command is in the allowed list
   */
  public isAllowed(command: string): boolean {
    return this.allowedCommandsSet.has(command.trim());
  }

  /**
   * Clear all allowed commands
   */
  public clearAllowedCommands(): void {
    this.allowedCommandsSet.clear();
  }

  /**
   * Get all allowed commands
   */
  public getAllowedCommands(): string[] {
    return Array.from(this.allowedCommandsSet);
  }
}

/**
 * Global singleton instance
 */
let globalInterceptor: CommandInterceptor | null = null;

/**
 * Get the global command interceptor instance
 */
export function getCommandInterceptor(config?: Partial<InterceptorConfig>): CommandInterceptor {
  if (!globalInterceptor) {
    globalInterceptor = new CommandInterceptor(config);
  } else if (config) {
    globalInterceptor.updateConfig(config);
  }
  return globalInterceptor;
}

/**
 * Reset the global interceptor (useful for testing)
 */
export function resetCommandInterceptor(): void {
  globalInterceptor = null;
}

/**
 * Quick check if a command is safe
 */
export function isCommandSafe(command: string): boolean {
  const interceptor = getCommandInterceptor();
  const result = interceptor.intercept(command);
  return result.decision === InterceptionDecision.ALLOW;
}

/**
 * Quick check if a command would be blocked
 */
export function isCommandBlocked(command: string): boolean {
  const interceptor = getCommandInterceptor();
  const result = interceptor.intercept(command);
  return result.decision === InterceptionDecision.BLOCK;
}

/**
 * Quick check if a command requires confirmation
 */
export function doesCommandRequireConfirmation(command: string): boolean {
  const interceptor = getCommandInterceptor();
  const result = interceptor.intercept(command);
  return result.decision === InterceptionDecision.PROMPT;
}
