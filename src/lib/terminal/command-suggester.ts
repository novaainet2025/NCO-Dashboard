/**
import { Filter, Workflow } from 'lucide-react';

 * Command Suggester
 * Context-aware command suggestions based on history, workflows, and current state
 */

import type { HistoryAnalyzer } from './history-analyzer';
import type { ScriptIntegrator, PackageScript } from './script-integrator';

export interface CommandSuggestion {
  command: string;
  description: string;
  source: SuggestionSource;
  confidence: number; // 0-1 score
  category: SuggestionCategory;
  metadata?: {
    frequency?: number;
    lastUsed?: number;
    scriptName?: string;
    workflowId?: string;
  };
}

export type SuggestionSource =
  | 'history'
  | 'workflow'
  | 'script'
  | 'context'
  | 'error'
  | 'builtin';

export type SuggestionCategory =
  | 'git'
  | 'npm'
  | 'yarn'
  | 'docker'
  | 'python'
  | 'filesystem'
  | 'system'
  | 'custom';

export interface SuggestionContext {
  lastCommand?: string;
  lastExitCode?: number;
  cwd: string;
  projectType?: ProjectType;
  hasPackageJson?: boolean;
  hasGitRepo?: boolean;
  recentError?: string;
}

export type ProjectType = 'node' | 'python' | 'rust' | 'go' | 'docker' | 'generic';

/**
 * Error-triggered suggestions
 */
const ERROR_SUGGESTIONS: Record<string, CommandSuggestion[]> = {
  'command not found': [
    {
      command: 'npm install',
      description: 'Install missing dependencies',
      source: 'error',
      confidence: 0.8,
      category: 'npm',
    },
    {
      command: 'which',
      description: 'Check if command is in PATH',
      source: 'error',
      confidence: 0.6,
      category: 'system',
    },
  ],
  'EACCES': [
    {
      command: 'sudo',
      description: 'Run with elevated privileges',
      source: 'error',
      confidence: 0.7,
      category: 'system',
    },
    {
      command: 'chmod +x',
      description: 'Add execute permissions',
      source: 'error',
      confidence: 0.8,
      category: 'filesystem',
    },
  ],
  'port already in use': [
    {
      command: 'lsof -i',
      description: 'Find process using the port',
      source: 'error',
      confidence: 0.9,
      category: 'system',
    },
    {
      command: 'kill',
      description: 'Kill the process using the port',
      source: 'error',
      confidence: 0.7,
      category: 'system',
    },
  ],
  'no such file or directory': [
    {
      command: 'ls -la',
      description: 'List files in current directory',
      source: 'error',
      confidence: 0.8,
      category: 'filesystem',
    },
    {
      command: 'pwd',
      description: 'Print working directory',
      source: 'error',
      confidence: 0.7,
      category: 'filesystem',
    },
  ],
  'npm ERR!': [
    {
      command: 'npm cache clean --force',
      description: 'Clear npm cache',
      source: 'error',
      confidence: 0.7,
      category: 'npm',
    },
    {
      command: 'rm -rf node_modules package-lock.json && npm install',
      description: 'Reinstall dependencies',
      source: 'error',
      confidence: 0.8,
      category: 'npm',
    },
  ],
  'git merge conflict': [
    {
      command: 'git status',
      description: 'Check merge conflict status',
      source: 'error',
      confidence: 0.9,
      category: 'git',
    },
    {
      command: 'git diff',
      description: 'View conflicting changes',
      source: 'error',
      confidence: 0.8,
      category: 'git',
    },
  ],
};

/**
 * Context-based suggestions by last command
 */
const CONTEXT_SUGGESTIONS: Record<string, CommandSuggestion[]> = {
  'git clone': [
    {
      command: 'cd',
      description: 'Navigate to cloned repository',
      source: 'context',
      confidence: 0.9,
      category: 'filesystem',
    },
    {
      command: 'npm install',
      description: 'Install project dependencies',
      source: 'context',
      confidence: 0.8,
      category: 'npm',
    },
  ],
  'git init': [
    {
      command: 'git add .',
      description: 'Stage all files',
      source: 'context',
      confidence: 0.8,
      category: 'git',
    },
    {
      command: 'git commit',
      description: 'Create initial commit',
      source: 'context',
      confidence: 0.9,
      category: 'git',
    },
  ],
  'git add': [
    {
      command: 'git commit -m',
      description: 'Commit staged changes',
      source: 'context',
      confidence: 0.95,
      category: 'git',
    },
    {
      command: 'git status',
      description: 'Check staged files',
      source: 'context',
      confidence: 0.7,
      category: 'git',
    },
  ],
  'git commit': [
    {
      command: 'git push',
      description: 'Push commits to remote',
      source: 'context',
      confidence: 0.9,
      category: 'git',
    },
    {
      command: 'git log',
      description: 'View commit history',
      source: 'context',
      confidence: 0.6,
      category: 'git',
    },
  ],
  'npm install': [
    {
      command: 'npm run dev',
      description: 'Start development server',
      source: 'context',
      confidence: 0.8,
      category: 'npm',
    },
    {
      command: 'npm run build',
      description: 'Build for production',
      source: 'context',
      confidence: 0.6,
      category: 'npm',
    },
  ],
  'npm init': [
    {
      command: 'npm install',
      description: 'Install dependencies',
      source: 'context',
      confidence: 0.8,
      category: 'npm',
    },
    {
      command: 'git init',
      description: 'Initialize git repository',
      source: 'context',
      confidence: 0.7,
      category: 'git',
    },
  ],
  'docker build': [
    {
      command: 'docker run',
      description: 'Run built container',
      source: 'context',
      confidence: 0.9,
      category: 'docker',
    },
    {
      command: 'docker images',
      description: 'List built images',
      source: 'context',
      confidence: 0.6,
      category: 'docker',
    },
  ],
  'docker ps': [
    {
      command: 'docker logs',
      description: 'View container logs',
      source: 'context',
      confidence: 0.7,
      category: 'docker',
    },
    {
      command: 'docker exec -it',
      description: 'Execute command in container',
      source: 'context',
      confidence: 0.8,
      category: 'docker',
    },
  ],
  'python -m venv': [
    {
      command: 'source venv/bin/activate',
      description: 'Activate virtual environment',
      source: 'context',
      confidence: 0.95,
      category: 'python',
    },
  ],
  'source': [
    {
      command: 'pip install',
      description: 'Install Python packages',
      source: 'context',
      confidence: 0.8,
      category: 'python',
    },
  ],
};

/**
 * Built-in suggestions by project type
 */
const BUILTIN_SUGGESTIONS: Record<ProjectType, CommandSuggestion[]> = {
  node: [
    {
      command: 'npm run dev',
      description: 'Start development server',
      source: 'builtin',
      confidence: 0.7,
      category: 'npm',
    },
    {
      command: 'npm run build',
      description: 'Build for production',
      source: 'builtin',
      confidence: 0.7,
      category: 'npm',
    },
    {
      command: 'npm test',
      description: 'Run tests',
      source: 'builtin',
      confidence: 0.7,
      category: 'npm',
    },
  ],
  python: [
    {
      command: 'python -m venv venv',
      description: 'Create virtual environment',
      source: 'builtin',
      confidence: 0.7,
      category: 'python',
    },
    {
      command: 'pip install -r requirements.txt',
      description: 'Install dependencies',
      source: 'builtin',
      confidence: 0.7,
      category: 'python',
    },
  ],
  docker: [
    {
      command: 'docker-compose up',
      description: 'Start services',
      source: 'builtin',
      confidence: 0.7,
      category: 'docker',
    },
    {
      command: 'docker-compose down',
      description: 'Stop services',
      source: 'builtin',
      confidence: 0.7,
      category: 'docker',
    },
  ],
  rust: [
    {
      command: 'cargo build',
      description: 'Build project',
      source: 'builtin',
      confidence: 0.7,
      category: 'custom',
    },
    {
      command: 'cargo run',
      description: 'Run project',
      source: 'builtin',
      confidence: 0.7,
      category: 'custom',
    },
  ],
  go: [
    {
      command: 'go build',
      description: 'Build project',
      source: 'builtin',
      confidence: 0.7,
      category: 'custom',
    },
    {
      command: 'go run .',
      description: 'Run project',
      source: 'builtin',
      confidence: 0.7,
      category: 'custom',
    },
  ],
  generic: [
    {
      command: 'ls -la',
      description: 'List files',
      source: 'builtin',
      confidence: 0.5,
      category: 'filesystem',
    },
    {
      command: 'git status',
      description: 'Check git status',
      source: 'builtin',
      confidence: 0.5,
      category: 'git',
    },
  ],
};

/**
 * Command Suggester Configuration
 */
export interface CommandSuggesterConfig {
  maxSuggestions: number;
  minConfidence: number;
  enableHistorySuggestions: boolean;
  enableWorkflowSuggestions: boolean;
  enableScriptSuggestions: boolean;
  enableContextSuggestions: boolean;
  enableErrorSuggestions: boolean;
  enableBuiltinSuggestions: boolean;
}

const DEFAULT_CONFIG: CommandSuggesterConfig = {
  maxSuggestions: 10,
  minConfidence: 0.3,
  enableHistorySuggestions: true,
  enableWorkflowSuggestions: true,
  enableScriptSuggestions: true,
  enableContextSuggestions: true,
  enableErrorSuggestions: true,
  enableBuiltinSuggestions: true,
};

/**
 * Command Suggester
 * Provides context-aware command suggestions
 */
export class CommandSuggester {
  private config: CommandSuggesterConfig;
  private historyAnalyzer?: HistoryAnalyzer;
  private scriptIntegrator?: ScriptIntegrator;

  constructor(
    config: Partial<CommandSuggesterConfig> = {},
    historyAnalyzer?: HistoryAnalyzer,
    scriptIntegrator?: ScriptIntegrator
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.historyAnalyzer = historyAnalyzer;
    this.scriptIntegrator = scriptIntegrator;
  }

  /**
   * Get command suggestions based on current context
   */
  getSuggestions(context: SuggestionContext): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];

    // 1. Error-triggered suggestions (highest priority)
    if (this.config.enableErrorSuggestions && context.recentError) {
      suggestions.push(...this.getErrorSuggestions(context.recentError));
    }

    // 2. Context-based suggestions (based on last command)
    if (this.config.enableContextSuggestions && context.lastCommand) {
      suggestions.push(...this.getContextSuggestions(context.lastCommand));
    }

    // 3. History-based predictions
    if (this.config.enableHistorySuggestions && this.historyAnalyzer && context.lastCommand) {
      suggestions.push(...this.getHistorySuggestions(context.lastCommand));
    }

    // 4. Workflow suggestions
    if (this.config.enableWorkflowSuggestions && this.historyAnalyzer) {
      suggestions.push(...this.getWorkflowSuggestions());
    }

    // 5. Script suggestions
    if (this.config.enableScriptSuggestions && this.scriptIntegrator && context.hasPackageJson) {
      suggestions.push(...this.getScriptSuggestions());
    }

    // 6. Built-in suggestions (lowest priority)
    if (this.config.enableBuiltinSuggestions && context.projectType) {
      suggestions.push(...this.getBuiltinSuggestions(context.projectType));
    }

    // Deduplicate and rank suggestions
    return this.rankAndFilter(suggestions);
  }

  /**
   * Get error-triggered suggestions
   */
  private getErrorSuggestions(error: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];
    const errorLower = error.toLowerCase();

    // Find matching error patterns
    for (const [pattern, errorSuggestions] of Object.entries(ERROR_SUGGESTIONS)) {
      if (errorLower.includes(pattern.toLowerCase())) {
        suggestions.push(...errorSuggestions);
      }
    }

    return suggestions;
  }

  /**
   * Get context-based suggestions
   */
  private getContextSuggestions(lastCommand: string): CommandSuggestion[] {
    const suggestions: CommandSuggestion[] = [];
    const cmdLower = lastCommand.trim().toLowerCase();

    // Find matching context patterns
    for (const [pattern, contextSuggestions] of Object.entries(CONTEXT_SUGGESTIONS)) {
      if (cmdLower.startsWith(pattern.toLowerCase())) {
        suggestions.push(...contextSuggestions);
      }
    }

    return suggestions;
  }

  /**
   * Get history-based suggestions
   */
  private getHistorySuggestions(lastCommand: string): CommandSuggestion[] {
    if (!this.historyAnalyzer) return [];

    const predictions = this.historyAnalyzer.predictNextCommands(lastCommand, 5);
    const mostFrequent = this.historyAnalyzer.getMostFrequent(5);

    const suggestions: CommandSuggestion[] = [];

    // Add predicted next commands
    predictions.forEach((cmd, index) => {
      const freq = mostFrequent.find(f => f.command === cmd);
      suggestions.push({
        command: cmd,
        description: 'Frequently follows this command',
        source: 'history',
        confidence: 0.7 - index * 0.1,
        category: this.categorizeCommand(cmd),
        metadata: {
          frequency: freq?.count,
          lastUsed: freq?.lastUsed,
        },
      });
    });

    return suggestions;
  }

  /**
   * Get workflow-based suggestions
   */
  private getWorkflowSuggestions(): CommandSuggestion[] {
    if (!this.historyAnalyzer) return [];

    const workflows = this.historyAnalyzer.detectWorkflows();
    const suggestions: CommandSuggestion[] = [];

    // Suggest first command of detected workflows
    workflows.slice(0, 3).forEach(workflow => {
      if (workflow.commands.length > 0) {
        suggestions.push({
          command: workflow.commands[0],
          description: `Start ${workflow.name} workflow`,
          source: 'workflow',
          confidence: workflow.confidence,
          category: this.categorizeCommand(workflow.commands[0]),
          metadata: {
            workflowId: workflow.id,
            frequency: workflow.frequency,
          },
        });
      }
    });

    return suggestions;
  }

  /**
   * Get script-based suggestions
   */
  private getScriptSuggestions(): CommandSuggestion[] {
    if (!this.scriptIntegrator) return [];

    const scripts = this.scriptIntegrator.getAvailableScripts();
    const suggestions: CommandSuggestion[] = [];

    scripts.forEach(script => {
      suggestions.push({
        command: script.command,
        description: script.description || `Run ${script.name} script`,
        source: 'script',
        confidence: 0.8,
        category: 'npm',
        metadata: {
          scriptName: script.name,
        },
      });
    });

    return suggestions;
  }

  /**
   * Get built-in suggestions for project type
   */
  private getBuiltinSuggestions(projectType: ProjectType): CommandSuggestion[] {
    return BUILTIN_SUGGESTIONS[projectType] || [];
  }

  /**
   * Categorize command by prefix
   */
  private categorizeCommand(command: string): SuggestionCategory {
    const cmd = command.trim().toLowerCase();

    if (cmd.startsWith('git ')) return 'git';
    if (cmd.startsWith('npm ') || cmd.startsWith('npx ')) return 'npm';
    if (cmd.startsWith('yarn ')) return 'yarn';
    if (cmd.startsWith('docker ')) return 'docker';
    if (cmd.startsWith('python ') || cmd.startsWith('pip ')) return 'python';
    if (cmd.startsWith('ls ') || cmd.startsWith('cd ') || cmd.startsWith('mkdir ')) {
      return 'filesystem';
    }

    return 'custom';
  }

  /**
   * Rank and filter suggestions
   */
  private rankAndFilter(suggestions: CommandSuggestion[]): CommandSuggestion[] {
    // Deduplicate by command
    const uniqueMap = new Map<string, CommandSuggestion>();

    for (const suggestion of suggestions) {
      const existing = uniqueMap.get(suggestion.command);

      if (!existing || existing.confidence < suggestion.confidence) {
        uniqueMap.set(suggestion.command, suggestion);
      }
    }

    // Filter by confidence and sort
    return Array.from(uniqueMap.values())
      .filter(s => s.confidence >= this.config.minConfidence)
      .sort((a, b) => {
        // Sort by confidence, then by source priority
        if (b.confidence !== a.confidence) {
          return b.confidence - a.confidence;
        }

        // Source priority: error > context > history > workflow > script > builtin
        const sourcePriority = { error: 6, context: 5, history: 4, workflow: 3, script: 2, builtin: 1 };
        return (sourcePriority[b.source] || 0) - (sourcePriority[a.source] || 0);
      })
      .slice(0, this.config.maxSuggestions);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<CommandSuggesterConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Set history analyzer
   */
  setHistoryAnalyzer(analyzer: HistoryAnalyzer): void {
    this.historyAnalyzer = analyzer;
  }

  /**
   * Set script integrator
   */
  setScriptIntegrator(integrator: ScriptIntegrator): void {
    this.scriptIntegrator = integrator;
  }
}

/**
 * Create a new command suggester instance
 */
export function createCommandSuggester(
  config?: Partial<CommandSuggesterConfig>,
  historyAnalyzer?: HistoryAnalyzer,
  scriptIntegrator?: ScriptIntegrator
): CommandSuggester {
  return new CommandSuggester(config, historyAnalyzer, scriptIntegrator);
}

export default CommandSuggester;
