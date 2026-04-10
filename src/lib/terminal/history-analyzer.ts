/**
import { Check, Import, Terminal } from 'lucide-react';

 * Terminal History Analyzer
 * Analyzes command history patterns to identify common workflows and sequences
 */

export interface CommandEntry {
  command: string;
  timestamp: number;
  cwd: string;
  exitCode?: number;
  duration?: number;
}

export interface CommandPattern {
  sequence: string[];
  frequency: number;
  lastUsed: number;
  avgDuration?: number;
}

export interface CommandFrequency {
  command: string;
  count: number;
  lastUsed: number;
  avgExitCode: number;
  contexts: Set<string>; // Different cwds where used
}

export interface WorkflowPattern {
  id: string;
  name: string;
  commands: string[];
  frequency: number;
  confidence: number; // 0-1 score based on how often sequence completes
}

export interface HistoryAnalysis {
  totalCommands: number;
  uniqueCommands: number;
  mostFrequent: CommandFrequency[];
  commonSequences: CommandPattern[];
  workflows: WorkflowPattern[];
  recentCommands: string[];
}

/**
 * History Analyzer Configuration
 */
export interface HistoryAnalyzerConfig {
  maxHistorySize: number;
  sequenceLength: number; // Max length of command sequences to track
  minSequenceFrequency: number; // Min frequency to consider a sequence
  workflowDetectionThreshold: number; // Min confidence for workflow detection
  recentCommandsCount: number;
}

const DEFAULT_CONFIG: HistoryAnalyzerConfig = {
  maxHistorySize: 1000,
  sequenceLength: 5,
  minSequenceFrequency: 2,
  workflowDetectionThreshold: 0.6,
  recentCommandsCount: 20,
};

/**
 * Known workflow patterns (predefined common sequences)
 */
const KNOWN_WORKFLOWS: Omit<WorkflowPattern, 'frequency' | 'confidence'>[] = [
  {
    id: 'npm-init',
    name: 'NPM Project Setup',
    commands: ['npm init', 'npm install', 'git init'],
  },
  {
    id: 'npm-dev',
    name: 'NPM Development',
    commands: ['npm install', 'npm run dev'],
  },
  {
    id: 'npm-build',
    name: 'NPM Build & Test',
    commands: ['npm run test', 'npm run build'],
  },
  {
    id: 'git-commit',
    name: 'Git Commit Flow',
    commands: ['git add', 'git commit', 'git push'],
  },
  {
    id: 'git-branch',
    name: 'Git Branch Workflow',
    commands: ['git checkout -b', 'git add', 'git commit'],
  },
  {
    id: 'docker-build',
    name: 'Docker Build & Run',
    commands: ['docker build', 'docker run'],
  },
  {
    id: 'python-venv',
    name: 'Python Virtual Environment',
    commands: ['python -m venv', 'source', 'pip install'],
  },
];

/**
 * Terminal History Analyzer
 * Tracks and analyzes command history to identify patterns and workflows
 */
export class HistoryAnalyzer {
  private history: CommandEntry[] = [];
  private config: HistoryAnalyzerConfig;
  private commandFrequencyMap: Map<string, CommandFrequency> = new Map();
  private sequenceMap: Map<string, CommandPattern> = new Map();

  constructor(config: Partial<HistoryAnalyzerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Add a command to history
   */
  addCommand(entry: CommandEntry): void {
    // Normalize command (trim whitespace)
    const normalized = {
      ...entry,
      command: entry.command.trim(),
    };

    // Add to history
    this.history.push(normalized);

    // Maintain max history size
    if (this.history.length > this.config.maxHistorySize) {
      this.history.shift();
    }

    // Update frequency map
    this.updateFrequencyMap(normalized);

    // Update sequence patterns
    this.updateSequencePatterns();
  }

  /**
   * Update command frequency tracking
   */
  private updateFrequencyMap(entry: CommandEntry): void {
    const cmd = this.extractBaseCommand(entry.command);

    if (this.commandFrequencyMap.has(cmd)) {
      const freq = this.commandFrequencyMap.get(cmd)!;
      freq.count++;
      freq.lastUsed = entry.timestamp;
      freq.contexts.add(entry.cwd);

      // Update average exit code
      if (entry.exitCode !== undefined) {
        freq.avgExitCode = (freq.avgExitCode * (freq.count - 1) + entry.exitCode) / freq.count;
      }
    } else {
      this.commandFrequencyMap.set(cmd, {
        command: cmd,
        count: 1,
        lastUsed: entry.timestamp,
        avgExitCode: entry.exitCode ?? 0,
        contexts: new Set([entry.cwd]),
      });
    }
  }

  /**
   * Extract base command (without arguments)
   */
  private extractBaseCommand(command: string): string {
    // Handle common patterns
    const trimmed = command.trim();

    // Handle npm/yarn scripts
    if (trimmed.startsWith('npm run ') || trimmed.startsWith('yarn run ')) {
      return trimmed.split(' ').slice(0, 2).join(' ');
    }

    // Handle git commands
    if (trimmed.startsWith('git ')) {
      const parts = trimmed.split(' ');
      return parts.slice(0, 2).join(' ');
    }

    // Return first word (base command)
    return trimmed.split(' ')[0];
  }

  /**
   * Update sequence patterns based on recent history
   */
  private updateSequencePatterns(): void {
    if (this.history.length < 2) return;

    // Analyze sequences of different lengths
    for (let len = 2; len <= Math.min(this.config.sequenceLength, this.history.length); len++) {
      const recent = this.history.slice(-len);
      const sequence = recent.map(e => this.extractBaseCommand(e.command));
      const key = sequence.join(' -> ');

      if (this.sequenceMap.has(key)) {
        const pattern = this.sequenceMap.get(key)!;
        pattern.frequency++;
        pattern.lastUsed = Date.now();

        // Update average duration
        const totalDuration = recent.reduce((sum, e) => sum + (e.duration ?? 0), 0);
        if (totalDuration > 0) {
          pattern.avgDuration = totalDuration / len;
        }
      } else {
        this.sequenceMap.set(key, {
          sequence,
          frequency: 1,
          lastUsed: Date.now(),
          avgDuration: recent.reduce((sum, e) => sum + (e.duration ?? 0), 0) / len,
        });
      }
    }
  }

  /**
   * Get most frequent commands
   */
  getMostFrequent(limit: number = 10): CommandFrequency[] {
    return Array.from(this.commandFrequencyMap.values())
      .sort((a, b) => {
        // Sort by frequency, then by recency
        if (b.count !== a.count) {
          return b.count - a.count;
        }
        return b.lastUsed - a.lastUsed;
      })
      .slice(0, limit);
  }

  /**
   * Get common command sequences
   */
  getCommonSequences(limit: number = 10): CommandPattern[] {
    return Array.from(this.sequenceMap.values())
      .filter(p => p.frequency >= this.config.minSequenceFrequency)
      .sort((a, b) => {
        // Sort by frequency, then by recency
        if (b.frequency !== a.frequency) {
          return b.frequency - a.frequency;
        }
        return b.lastUsed - a.lastUsed;
      })
      .slice(0, limit);
  }

  /**
   * Detect workflow patterns in history
   */
  detectWorkflows(): WorkflowPattern[] {
    const workflows: WorkflowPattern[] = [];

    // Check known workflow patterns
    for (const knownWorkflow of KNOWN_WORKFLOWS) {
      const matches = this.findWorkflowMatches(knownWorkflow.commands);

      if (matches.frequency > 0) {
        const confidence = this.calculateWorkflowConfidence(
          knownWorkflow.commands,
          matches.frequency
        );

        if (confidence >= this.config.workflowDetectionThreshold) {
          workflows.push({
            ...knownWorkflow,
            frequency: matches.frequency,
            confidence,
          });
        }
      }
    }

    // Sort by confidence and frequency
    return workflows.sort((a, b) => {
      if (b.confidence !== a.confidence) {
        return b.confidence - a.confidence;
      }
      return b.frequency - a.frequency;
    });
  }

  /**
   * Find matches for a workflow pattern in history
   */
  private findWorkflowMatches(workflowCommands: string[]): { frequency: number } {
    let matches = 0;
    const windowSize = workflowCommands.length;

    // Sliding window over history
    for (let i = 0; i <= this.history.length - windowSize; i++) {
      const window = this.history.slice(i, i + windowSize);
      const windowCommands = window.map(e => this.extractBaseCommand(e.command));

      // Check if window matches workflow pattern (fuzzy match)
      if (this.matchesWorkflowPattern(windowCommands, workflowCommands)) {
        matches++;
      }
    }

    return { frequency: matches };
  }

  /**
   * Check if command sequence matches workflow pattern
   */
  private matchesWorkflowPattern(commands: string[], pattern: string[]): boolean {
    if (commands.length !== pattern.length) return false;

    for (let i = 0; i < commands.length; i++) {
      // Fuzzy match: check if command starts with pattern
      if (!commands[i].toLowerCase().startsWith(pattern[i].toLowerCase())) {
        return false;
      }
    }

    return true;
  }

  /**
   * Calculate confidence score for a workflow
   */
  private calculateWorkflowConfidence(commands: string[], frequency: number): number {
    // Base confidence from frequency
    const freqScore = Math.min(frequency / 10, 1.0);

    // Bonus for recent usage
    const recentCommands = this.history.slice(-commands.length * 3);
    const recentMatches = recentCommands.filter(e =>
      commands.some(cmd => this.extractBaseCommand(e.command).toLowerCase().startsWith(cmd.toLowerCase()))
    ).length;
    const recencyScore = Math.min(recentMatches / commands.length, 1.0);

    // Combined score
    return (freqScore * 0.7 + recencyScore * 0.3);
  }

  /**
   * Get recent commands
   */
  getRecentCommands(limit?: number): string[] {
    const count = limit ?? this.config.recentCommandsCount;
    return this.history
      .slice(-count)
      .reverse()
      .map(e => e.command);
  }

  /**
   * Get next likely commands based on current context
   */
  predictNextCommands(lastCommand: string, limit: number = 5): string[] {
    const baseCmd = this.extractBaseCommand(lastCommand);
    const predictions: Map<string, number> = new Map();

    // Find sequences containing the last command
    for (const [, pattern] of this.sequenceMap) {
      const idx = pattern.sequence.findIndex(cmd => cmd === baseCmd);

      if (idx !== -1 && idx < pattern.sequence.length - 1) {
        // Next command in sequence
        const nextCmd = pattern.sequence[idx + 1];
        const score = pattern.frequency * (pattern.sequence.length - idx);

        predictions.set(nextCmd, (predictions.get(nextCmd) ?? 0) + score);
      }
    }

    // Sort by prediction score
    return Array.from(predictions.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([cmd]) => cmd);
  }

  /**
   * Get full history analysis
   */
  analyze(): HistoryAnalysis {
    return {
      totalCommands: this.history.length,
      uniqueCommands: this.commandFrequencyMap.size,
      mostFrequent: this.getMostFrequent(10),
      commonSequences: this.getCommonSequences(10),
      workflows: this.detectWorkflows(),
      recentCommands: this.getRecentCommands(10),
    };
  }

  /**
   * Clear history
   */
  clear(): void {
    this.history = [];
    this.commandFrequencyMap.clear();
    this.sequenceMap.clear();
  }

  /**
   * Export history data
   */
  exportHistory(): CommandEntry[] {
    return [...this.history];
  }

  /**
   * Import history data
   */
  importHistory(entries: CommandEntry[]): void {
    this.clear();
    entries.forEach(entry => this.addCommand(entry));
  }

  /**
   * Get history size
   */
  size(): number {
    return this.history.length;
  }
}

/**
 * Create a new history analyzer instance
 */
export function createHistoryAnalyzer(
  config?: Partial<HistoryAnalyzerConfig>
): HistoryAnalyzer {
  return new HistoryAnalyzer(config);
}

export default HistoryAnalyzer;
