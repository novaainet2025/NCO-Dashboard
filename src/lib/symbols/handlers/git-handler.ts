/**
 * Git Handler for @Git symbol
 * Handles git commands via NCO backend
 */

import { ParsedSymbol } from '../symbol-parser';

export interface GitHandlerResult {
  success: boolean;
  output?: string;
  formatted?: GitFormattedOutput;
  error?: string;
  command?: string;
}

export interface GitFormattedOutput {
  type: GitCommandType;
  data: any;
  raw: string;
}

export enum GitCommandType {
  STATUS = 'status',
  DIFF = 'diff',
  LOG = 'log',
  BLAME = 'blame',
  BRANCH = 'branch',
  UNKNOWN = 'unknown',
}

/**
 * Handle @Git symbol references
 */
export class GitHandler {
  private apiBaseUrl: string;
  private supportedCommands: Set<string>;

  constructor(apiBaseUrl: string = '/api') {
    this.apiBaseUrl = apiBaseUrl;
    this.supportedCommands = new Set([
      'status',
      'diff',
      'log',
      'blame',
      'branch',
      'show',
    ]);
  }

  /**
   * Process @Git symbol
   */
  async handle(symbol: ParsedSymbol): Promise<GitHandlerResult> {
    const commandStr = symbol.argument;

    if (!commandStr || commandStr.trim().length === 0) {
      return {
        success: false,
        error: '@Git requires a command (e.g., @Git:status, @Git:diff, @Git:log)',
      };
    }

    // Parse command and arguments
    const { command, args } = this.parseCommand(commandStr);

    // Validate command
    if (!this.supportedCommands.has(command)) {
      return {
        success: false,
        error: `Unsupported git command: ${command}. Supported: ${Array.from(this.supportedCommands).join(', ')}`,
        command,
      };
    }

    // Execute command
    return await this.executeCommand(command, args);
  }

  /**
   * Parse command string into command and arguments
   */
  private parseCommand(commandStr: string): {
    command: string;
    args: string[];
  } {
    const parts = commandStr.trim().split(/\s+/);
    return {
      command: parts[0].toLowerCase(),
      args: parts.slice(1),
    };
  }

  /**
   * Execute git command via backend
   */
  private async executeCommand(
    command: string,
    args: string[]
  ): Promise<GitHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/git/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command,
          args,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Git command failed: ${response.statusText}`,
          command,
        };
      }

      const data = await response.json();
      const formatted = this.formatOutput(command, data.output || '');

      return {
        success: true,
        output: data.output,
        formatted,
        command,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error executing git command',
        command,
      };
    }
  }

  /**
   * Format git command output for chat display
   */
  private formatOutput(command: string, output: string): GitFormattedOutput {
    const type = this.getCommandType(command);

    switch (type) {
      case GitCommandType.STATUS:
        return this.formatStatus(output);
      case GitCommandType.DIFF:
        return this.formatDiff(output);
      case GitCommandType.LOG:
        return this.formatLog(output);
      case GitCommandType.BLAME:
        return this.formatBlame(output);
      case GitCommandType.BRANCH:
        return this.formatBranch(output);
      default:
        return {
          type: GitCommandType.UNKNOWN,
          data: { raw: output },
          raw: output,
        };
    }
  }

  /**
   * Get command type from command string
   */
  private getCommandType(command: string): GitCommandType {
    const cmd = command.toLowerCase();
    if (cmd === 'status') return GitCommandType.STATUS;
    if (cmd === 'diff') return GitCommandType.DIFF;
    if (cmd === 'log') return GitCommandType.LOG;
    if (cmd === 'blame') return GitCommandType.BLAME;
    if (cmd === 'branch') return GitCommandType.BRANCH;
    return GitCommandType.UNKNOWN;
  }

  /**
   * Format git status output
   */
  private formatStatus(output: string): GitFormattedOutput {
    const lines = output.split('\n');
    const data = {
      branch: '',
      staged: [] as string[],
      unstaged: [] as string[],
      untracked: [] as string[],
    };

    let section = '';

    for (const line of lines) {
      if (line.startsWith('On branch ')) {
        data.branch = line.replace('On branch ', '').trim();
      } else if (line.includes('Changes to be committed:')) {
        section = 'staged';
      } else if (line.includes('Changes not staged for commit:')) {
        section = 'unstaged';
      } else if (line.includes('Untracked files:')) {
        section = 'untracked';
      } else if (line.trim() && section) {
        const file = line.trim().replace(/^(modified:|new file:|deleted:)\s+/, '');
        if (file && !file.startsWith('(')) {
          if (section === 'staged') data.staged.push(file);
          else if (section === 'unstaged') data.unstaged.push(file);
          else if (section === 'untracked') data.untracked.push(file);
        }
      }
    }

    return {
      type: GitCommandType.STATUS,
      data,
      raw: output,
    };
  }

  /**
   * Format git diff output
   */
  private formatDiff(output: string): GitFormattedOutput {
    const files: Array<{
      file: string;
      additions: number;
      deletions: number;
      chunks: string[];
    }> = [];

    const lines = output.split('\n');
    let currentFile = '';
    let additions = 0;
    let deletions = 0;
    let currentChunk: string[] = [];

    for (const line of lines) {
      if (line.startsWith('diff --git')) {
        if (currentFile) {
          files.push({
            file: currentFile,
            additions,
            deletions,
            chunks: [currentChunk.join('\n')],
          });
        }
        currentFile = line.split(' b/')[1] || '';
        additions = 0;
        deletions = 0;
        currentChunk = [];
      } else if (line.startsWith('+') && !line.startsWith('+++')) {
        additions++;
        currentChunk.push(line);
      } else if (line.startsWith('-') && !line.startsWith('---')) {
        deletions++;
        currentChunk.push(line);
      } else if (line.startsWith('@@')) {
        currentChunk.push(line);
      }
    }

    if (currentFile) {
      files.push({
        file: currentFile,
        additions,
        deletions,
        chunks: [currentChunk.join('\n')],
      });
    }

    return {
      type: GitCommandType.DIFF,
      data: { files },
      raw: output,
    };
  }

  /**
   * Format git log output
   */
  private formatLog(output: string): GitFormattedOutput {
    const commits: Array<{
      hash: string;
      author: string;
      date: string;
      message: string;
    }> = [];

    const commitBlocks = output.split(/(?=commit [a-f0-9]{40})/);

    for (const block of commitBlocks) {
      const lines = block.split('\n');
      const commit: any = {};

      for (const line of lines) {
        if (line.startsWith('commit ')) {
          commit.hash = line.replace('commit ', '').trim();
        } else if (line.startsWith('Author: ')) {
          commit.author = line.replace('Author: ', '').trim();
        } else if (line.startsWith('Date: ')) {
          commit.date = line.replace('Date: ', '').trim();
        } else if (line.trim() && !line.startsWith('commit') && commit.hash) {
          commit.message = (commit.message || '') + line.trim() + ' ';
        }
      }

      if (commit.hash) {
        commits.push({
          hash: commit.hash,
          author: commit.author || '',
          date: commit.date || '',
          message: (commit.message || '').trim(),
        });
      }
    }

    return {
      type: GitCommandType.LOG,
      data: { commits },
      raw: output,
    };
  }

  /**
   * Format git blame output
   */
  private formatBlame(output: string): GitFormattedOutput {
    const lines = output.split('\n').map((line) => {
      const match = line.match(/^([a-f0-9]+)\s+\((.+?)\s+(\d{4}-\d{2}-\d{2})\s+(\d+)\)\s+(.*)$/);
      if (match) {
        return {
          hash: match[1],
          author: match[2].trim(),
          date: match[3],
          lineNumber: parseInt(match[4], 10),
          content: match[5],
        };
      }
      return null;
    }).filter(Boolean);

    return {
      type: GitCommandType.BLAME,
      data: { lines },
      raw: output,
    };
  }

  /**
   * Format git branch output
   */
  private formatBranch(output: string): GitFormattedOutput {
    const branches = output
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => ({
        name: line.replace(/^\*?\s+/, '').trim(),
        current: line.startsWith('*'),
      }));

    return {
      type: GitCommandType.BRANCH,
      data: { branches },
      raw: output,
    };
  }

  /**
   * Get supported git commands
   */
  getSupportedCommands(): string[] {
    return Array.from(this.supportedCommands);
  }
}
