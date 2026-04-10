/**
 * Context Pruner - Intelligently prune context to fit token limits
 *
 * Responsibilities:
 * - Prune context to fit within token limits
 * - Priority-based removal of less relevant content
 * - Keep most relevant chunks
 * - Maintain context coherence and readability
 *
 * Pruning strategies:
 * 1. Remove low-priority sections first
 * 2. Keep code around cursor/selection
 * 3. Keep high-relevance related files
 * 4. Summarize or truncate remaining content
 */

import { TokenCounter, type TokenCountResult, type ModelType } from './token-counter';
import { type CodeContext, type RelatedFile, type Range } from './context-builder';

export type PruneStrategy = 'aggressive' | 'balanced' | 'conservative';

export interface PruneOptions {
  maxTokens: number;
  strategy?: PruneStrategy;
  model?: ModelType;
  preserveSelection?: boolean;
  preserveCursor?: boolean;
  minContextLines?: number;
}

export interface PruneResult {
  context: CodeContext;
  tokensRemoved: number;
  tokensBefore: number;
  tokensAfter: number;
  itemsRemoved: string[];
  strategy: PruneStrategy;
}

export interface ContentPriority {
  type: 'main' | 'selection' | 'cursor' | 'related' | 'structure';
  content: string;
  priority: number; // 0-10, higher = more important
  tokens: number;
  identifier: string;
  canTruncate: boolean;
  canRemove: boolean;
}

/**
 * Context Pruner - Main class for pruning context
 */
export class ContextPruner {
  private tokenCounter: TokenCounter;

  constructor(tokenCounter?: TokenCounter) {
    this.tokenCounter = tokenCounter || new TokenCounter({ strategy: 'balanced' });
  }

  /**
   * Prune context to fit within token limits
   */
  prune(context: CodeContext, options: PruneOptions): PruneResult {
    const strategy = options.strategy || 'balanced';
    const model = options.model || 'auto';

    // Calculate initial token count
    const tokensBefore = this.countContextTokens(context, model);

    // If already within limit, return as-is
    if (tokensBefore <= options.maxTokens) {
      return {
        context,
        tokensRemoved: 0,
        tokensBefore,
        tokensAfter: tokensBefore,
        itemsRemoved: [],
        strategy,
      };
    }

    // Build priority list
    const priorities = this.buildPriorityList(context, options);

    // Sort by priority (lowest first for removal)
    priorities.sort((a, b) => a.priority - b.priority);

    // Remove items until within limit
    const prunedContext = { ...context };
    const itemsRemoved: string[] = [];
    let currentTokens = tokensBefore;

    for (const item of priorities) {
      if (currentTokens <= options.maxTokens) break;
      if (!item.canRemove) continue;

      // Try truncating first if allowed
      if (item.canTruncate && item.tokens > 200) {
        const truncateRatio = Math.min(0.5, (currentTokens - options.maxTokens) / item.tokens);
        const truncated = this.truncateContent(item.content, truncateRatio);
        const tokensSaved = item.tokens - this.tokenCounter.count(truncated, { model }).tokens;

        if (tokensSaved > 0) {
          this.applyTruncation(prunedContext, item, truncated);
          currentTokens -= tokensSaved;
          itemsRemoved.push(`${item.identifier} (truncated)`);
          continue;
        }
      }

      // Remove item entirely
      const removed = this.removeItem(prunedContext, item);
      if (removed) {
        currentTokens -= item.tokens;
        itemsRemoved.push(item.identifier);
      }
    }

    // Final token count
    const tokensAfter = this.countContextTokens(prunedContext, model);

    return {
      context: prunedContext,
      tokensRemoved: tokensBefore - tokensAfter,
      tokensBefore,
      tokensAfter,
      itemsRemoved,
      strategy,
    };
  }

  /**
   * Build priority list from context
   */
  private buildPriorityList(context: CodeContext, options: PruneOptions): ContentPriority[] {
    const priorities: ContentPriority[] = [];
    const model = options.model || 'auto';
    const strategy = options.strategy || 'balanced';

    // Strategy multipliers
    const strategyMultipliers = {
      aggressive: { main: 0.8, selection: 1.0, cursor: 0.9, related: 0.5, structure: 0.3 },
      balanced: { main: 0.9, selection: 1.0, cursor: 0.95, related: 0.7, structure: 0.5 },
      conservative: { main: 1.0, selection: 1.0, cursor: 1.0, related: 0.8, structure: 0.7 },
    };
    const multipliers = strategyMultipliers[strategy];

    // 1. Main file content (split by selection/cursor)
    if (context.content) {
      if (context.selection && options.preserveSelection) {
        // Selected content - HIGHEST priority
        const selectedContent = this.extractRange(context.content, context.selection);
        priorities.push({
          type: 'selection',
          content: selectedContent,
          priority: 10 * multipliers.selection,
          tokens: this.tokenCounter.count(selectedContent, { model }).tokens,
          identifier: 'selection',
          canTruncate: false,
          canRemove: false, // Never remove selection
        });

        // Context around selection - HIGH priority
        const contextLines = options.minContextLines || 10;
        const aroundSelection = this.getContextAroundSelection(
          context.content,
          context.selection,
          contextLines
        );
        if (aroundSelection !== selectedContent) {
          priorities.push({
            type: 'cursor',
            content: aroundSelection,
            priority: 8 * multipliers.cursor,
            tokens: this.tokenCounter.count(aroundSelection, { model }).tokens,
            identifier: 'context-around-selection',
            canTruncate: true,
            canRemove: false,
          });
        }

        // Rest of file - MEDIUM priority
        const restOfFile = this.getContentExcludingRange(context.content, context.selection);
        if (restOfFile.trim()) {
          priorities.push({
            type: 'main',
            content: restOfFile,
            priority: 6 * multipliers.main,
            tokens: this.tokenCounter.count(restOfFile, { model }).tokens,
            identifier: 'main-file-rest',
            canTruncate: true,
            canRemove: true,
          });
        }
      } else if (context.cursorPosition && options.preserveCursor) {
        // Context around cursor - HIGH priority
        const contextLines = options.minContextLines || 20;
        const aroundCursor = this.getContextAroundCursor(
          context.content,
          context.cursorPosition,
          contextLines
        );
        priorities.push({
          type: 'cursor',
          content: aroundCursor,
          priority: 9 * multipliers.cursor,
          tokens: this.tokenCounter.count(aroundCursor, { model }).tokens,
          identifier: 'context-around-cursor',
          canTruncate: true,
          canRemove: false,
        });

        // Rest of file - MEDIUM priority
        const restOfFile = this.getContentExcludingCursor(
          context.content,
          context.cursorPosition,
          contextLines
        );
        if (restOfFile.trim()) {
          priorities.push({
            type: 'main',
            content: restOfFile,
            priority: 6 * multipliers.main,
            tokens: this.tokenCounter.count(restOfFile, { model }).tokens,
            identifier: 'main-file-rest',
            canTruncate: true,
            canRemove: true,
          });
        }
      } else {
        // Full file - MEDIUM-HIGH priority
        priorities.push({
          type: 'main',
          content: context.content,
          priority: 7 * multipliers.main,
          tokens: this.tokenCounter.count(context.content, { model }).tokens,
          identifier: 'main-file',
          canTruncate: true,
          canRemove: false,
        });
      }
    }

    // 2. Related files - MEDIUM to LOW priority
    if (context.relatedFiles) {
      context.relatedFiles.forEach((file, index) => {
        const basePriority = file.relevance * 5; // 0-5 based on relevance
        priorities.push({
          type: 'related',
          content: file.content,
          priority: basePriority * multipliers.related,
          tokens: this.tokenCounter.count(file.content, { model }).tokens,
          identifier: `related-file-${index}: ${file.path}`,
          canTruncate: true,
          canRemove: true,
        });
      });
    }

    // 3. Project structure - LOWEST priority
    if (context.projectStructure) {
      const structureContent = JSON.stringify(context.projectStructure, null, 2);
      priorities.push({
        type: 'structure',
        content: structureContent,
        priority: 2 * multipliers.structure,
        tokens: this.tokenCounter.count(structureContent, { model }).tokens,
        identifier: 'project-structure',
        canTruncate: true,
        canRemove: true,
      });
    }

    return priorities;
  }

  /**
   * Count total tokens in context
   */
  private countContextTokens(context: CodeContext, model: ModelType): number {
    let total = 0;

    if (context.content) {
      total += this.tokenCounter.count(context.content, { model }).tokens;
    }

    if (context.relatedFiles) {
      for (const file of context.relatedFiles) {
        total += this.tokenCounter.count(file.content, { model }).tokens;
      }
    }

    if (context.projectStructure) {
      const structureContent = JSON.stringify(context.projectStructure, null, 2);
      total += this.tokenCounter.count(structureContent, { model }).tokens;
    }

    return total;
  }

  /**
   * Truncate content by removing lines from middle
   */
  private truncateContent(content: string, ratio: number): string {
    const lines = content.split('\n');
    const linesToRemove = Math.floor(lines.length * ratio);
    if (linesToRemove === 0) return content;

    // Remove from middle
    const startKeep = Math.floor(lines.length / 3);
    const endKeep = lines.length - Math.floor(lines.length / 3);
    const middleStart = startKeep;
    const middleEnd = Math.min(middleStart + linesToRemove, endKeep);

    const truncated = [
      ...lines.slice(0, middleStart),
      `... [${middleEnd - middleStart} lines omitted] ...`,
      ...lines.slice(middleEnd),
    ];

    return truncated.join('\n');
  }

  /**
   * Apply truncation to context
   */
  private applyTruncation(
    context: CodeContext,
    item: ContentPriority,
    truncated: string
  ): void {
    if (item.type === 'main' && item.identifier === 'main-file') {
      context.content = truncated;
    } else if (item.type === 'related' && context.relatedFiles) {
      const index = parseInt(item.identifier.split('-')[2]);
      if (!isNaN(index) && context.relatedFiles[index]) {
        context.relatedFiles[index].content = truncated;
      }
    }
  }

  /**
   * Remove item from context
   */
  private removeItem(context: CodeContext, item: ContentPriority): boolean {
    if (item.type === 'related' && context.relatedFiles) {
      const index = parseInt(item.identifier.split('-')[2]);
      if (!isNaN(index) && context.relatedFiles[index]) {
        context.relatedFiles.splice(index, 1);
        return true;
      }
    } else if (item.type === 'structure') {
      delete context.projectStructure;
      return true;
    }
    return false;
  }

  /**
   * Extract text within range
   */
  private extractRange(content: string, range: Range): string {
    const lines = content.split('\n');
    const selectedLines = lines.slice(range.start.line, range.end.line + 1);

    if (selectedLines.length === 1) {
      return selectedLines[0].substring(range.start.column, range.end.column);
    }

    selectedLines[0] = selectedLines[0].substring(range.start.column);
    selectedLines[selectedLines.length - 1] = selectedLines[selectedLines.length - 1].substring(
      0,
      range.end.column
    );

    return selectedLines.join('\n');
  }

  /**
   * Get context around selection
   */
  private getContextAroundSelection(
    content: string,
    selection: Range,
    contextLines: number
  ): string {
    const lines = content.split('\n');
    const startLine = Math.max(0, selection.start.line - contextLines);
    const endLine = Math.min(lines.length - 1, selection.end.line + contextLines);
    return lines.slice(startLine, endLine + 1).join('\n');
  }

  /**
   * Get context around cursor
   */
  private getContextAroundCursor(
    content: string,
    cursor: { line: number; column: number },
    contextLines: number
  ): string {
    const lines = content.split('\n');
    const startLine = Math.max(0, cursor.line - contextLines);
    const endLine = Math.min(lines.length - 1, cursor.line + contextLines);
    return lines.slice(startLine, endLine + 1).join('\n');
  }

  /**
   * Get content excluding range
   */
  private getContentExcludingRange(content: string, range: Range): string {
    const lines = content.split('\n');
    const before = lines.slice(0, range.start.line).join('\n');
    const after = lines.slice(range.end.line + 1).join('\n');
    return [before, after].filter(s => s.trim()).join('\n\n');
  }

  /**
   * Get content excluding cursor context
   */
  private getContentExcludingCursor(
    content: string,
    cursor: { line: number; column: number },
    contextLines: number
  ): string {
    const lines = content.split('\n');
    const startLine = Math.max(0, cursor.line - contextLines);
    const endLine = Math.min(lines.length - 1, cursor.line + contextLines);
    const before = lines.slice(0, startLine).join('\n');
    const after = lines.slice(endLine + 1).join('\n');
    return [before, after].filter(s => s.trim()).join('\n\n');
  }
}

// Export singleton
export const contextPruner = new ContextPruner();

// Utility functions
export function pruneContext(
  context: CodeContext,
  options: PruneOptions
): PruneResult {
  return contextPruner.prune(context, options);
}

export function calculatePruneTargetTokens(
  maxTokens: number,
  strategy: PruneStrategy = 'balanced'
): number {
  // Leave buffer for response
  const buffers = {
    aggressive: 0.7, // Use 70% for context, 30% for response
    balanced: 0.75, // Use 75% for context, 25% for response
    conservative: 0.8, // Use 80% for context, 20% for response
  };
  return Math.floor(maxTokens * buffers[strategy]);
}
