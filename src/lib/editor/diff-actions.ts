import { Check, Merge, Move, Undo } from 'lucide-react';

import type * as monacoEditor from 'monaco-editor';

/**
 * Represents a pending change that can be accepted or rejected
 */
export interface PendingChange {
  id: string;
  originalText: string;
  modifiedText: string;
  range: monacoEditor.IRange;
  timestamp: number;
  decorationIds?: string[];
}

/**
 * Manager for tracking and applying diff changes in Monaco editor
 */
export class DiffActionManager {
  private editor: monacoEditor.editor.IStandaloneCodeEditor;
  private monaco: typeof monacoEditor;
  private pendingChanges: Map<string, PendingChange>;
  private changeHistory: PendingChange[];
  private maxHistorySize: number;

  constructor(
    editor: monacoEditor.editor.IStandaloneCodeEditor,
    monaco: typeof monacoEditor,
    maxHistorySize = 50
  ) {
    this.editor = editor;
    this.monaco = monaco;
    this.pendingChanges = new Map();
    this.changeHistory = [];
    this.maxHistorySize = maxHistorySize;
  }

  /**
   * Generate unique ID for a change
   */
  private generateChangeId(): string {
    return `change-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add a pending change
   */
  addPendingChange(
    originalText: string,
    modifiedText: string,
    range: monacoEditor.IRange
  ): string {
    const id = this.generateChangeId();
    const change: PendingChange = {
      id,
      originalText,
      modifiedText,
      range,
      timestamp: Date.now(),
    };

    this.pendingChanges.set(id, change);
    this.highlightPendingChange(change);

    return id;
  }

  /**
   * Highlight a pending change in the editor
   */
  private highlightPendingChange(change: PendingChange): void {
    const model = this.editor.getModel();
    if (!model) return;

    const decorations = this.editor.deltaDecorations(
      [],
      [
        {
          range: change.range,
          options: {
            className: 'pending-change-highlight',
            isWholeLine: false,
            inlineClassName: 'pending-change-inline',
            glyphMarginClassName: 'pending-change-glyph',
            hoverMessage: {
              value: '**Pending AI Change**\n\nClick to accept or reject',
            },
          },
        },
      ]
    );

    change.decorationIds = decorations;
  }

  /**
   * Remove highlighting from a change
   */
  private removeHighlight(change: PendingChange): void {
    if (change.decorationIds) {
      this.editor.deltaDecorations(change.decorationIds, []);
      change.decorationIds = undefined;
    }
  }

  /**
   * Accept a pending change - apply it to the editor
   */
  acceptChange(changeId: string): boolean {
    const change = this.pendingChanges.get(changeId);
    if (!change) return false;

    const model = this.editor.getModel();
    if (!model) return false;

    try {
      // Apply the change using edit operation
      const success = this.editor.executeEdits(
        'inline-edit-accept',
        [
          {
            range: change.range,
            text: change.modifiedText,
            forceMoveMarkers: true,
          },
        ]
      );

      if (success) {
        // Remove highlighting
        this.removeHighlight(change);

        // Move to history
        this.addToHistory(change);

        // Remove from pending
        this.pendingChanges.delete(changeId);

        return true;
      }

      return false;
    } catch (error) {
      // [REMOVED] console.error('Failed to accept change:', error);
      return false;
    }
  }

  /**
   * Reject a pending change - remove it without applying
   */
  rejectChange(changeId: string): boolean {
    const change = this.pendingChanges.get(changeId);
    if (!change) return false;

    try {
      // Remove highlighting
      this.removeHighlight(change);

      // Remove from pending
      this.pendingChanges.delete(changeId);

      return true;
    } catch (error) {
      // [REMOVED] console.error('Failed to reject change:', error);
      return false;
    }
  }

  /**
   * Add change to history for undo support
   */
  private addToHistory(change: PendingChange): void {
    this.changeHistory.push(change);

    // Limit history size
    if (this.changeHistory.length > this.maxHistorySize) {
      this.changeHistory.shift();
    }
  }

  /**
   * Undo the last accepted change
   */
  undoLastChange(): boolean {
    const lastChange = this.changeHistory.pop();
    if (!lastChange) return false;

    const model = this.editor.getModel();
    if (!model) return false;

    try {
      // Calculate the current range (might have shifted)
      const currentRange = this.findRangeForText(lastChange.modifiedText);
      if (!currentRange) {
        // [REMOVED] console.warn('Could not find range for undo operation');
        return false;
      }

      // Revert to original text
      const success = this.editor.executeEdits(
        'inline-edit-undo',
        [
          {
            range: currentRange,
            text: lastChange.originalText,
            forceMoveMarkers: true,
          },
        ]
      );

      return success;
    } catch (error) {
      // [REMOVED] console.error('Failed to undo change:', error);
      return false;
    }
  }

  /**
   * Find the range containing specific text
   * Used for undo operations when ranges might have shifted
   */
  private findRangeForText(text: string): monacoEditor.IRange | null {
    const model = this.editor.getModel();
    if (!model) return null;

    const matches = model.findMatches(
      text,
      false,
      false,
      true, // match case
      null,
      true // match whole word
    );

    return matches.length > 0 ? matches[0].range : null;
  }

  /**
   * Get all pending changes
   */
  getPendingChanges(): PendingChange[] {
    return Array.from(this.pendingChanges.values());
  }

  /**
   * Get a specific pending change
   */
  getPendingChange(changeId: string): PendingChange | undefined {
    return this.pendingChanges.get(changeId);
  }

  /**
   * Clear all pending changes
   */
  clearPendingChanges(): void {
    // Remove all highlights
    this.pendingChanges.forEach(change => this.removeHighlight(change));

    // Clear the map
    this.pendingChanges.clear();
  }

  /**
   * Get change history
   */
  getHistory(): PendingChange[] {
    return [...this.changeHistory];
  }

  /**
   * Clear change history
   */
  clearHistory(): void {
    this.changeHistory = [];
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.clearPendingChanges();
    this.clearHistory();
  }
}

/**
 * Create a DiffActionManager instance for an editor
 */
export function createDiffActionManager(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  monaco: typeof monacoEditor
): DiffActionManager {
  return new DiffActionManager(editor, monaco);
}

/**
 * Apply a text replacement with proper undo support
 */
export function applyTextReplacement(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  range: monacoEditor.IRange,
  newText: string,
  source = 'inline-edit'
): boolean {
  try {
    const success = editor.executeEdits(source, [
      {
        range,
        text: newText,
        forceMoveMarkers: true,
      },
    ]);

    // Push to undo stack
    if (success) {
      editor.pushUndoStop();
    }

    return success;
  } catch (error) {
    // [REMOVED] console.error('Failed to apply text replacement:', error);
    return false;
  }
}

/**
 * Apply multiple text replacements in a single operation
 */
export function applyMultipleReplacements(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  replacements: Array<{ range: monacoEditor.IRange; text: string }>,
  source = 'inline-edit'
): boolean {
  if (replacements.length === 0) return true;

  try {
    const edits = replacements.map(({ range, text }) => ({
      range,
      text,
      forceMoveMarkers: true,
    }));

    const success = editor.executeEdits(source, edits);

    // Push to undo stack
    if (success) {
      editor.pushUndoStop();
    }

    return success;
  } catch (error) {
    // [REMOVED] console.error('Failed to apply multiple replacements:', error);
    return false;
  }
}

/**
 * Revert changes in a range back to original text
 */
export function revertRange(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  range: monacoEditor.IRange,
  originalText: string
): boolean {
  return applyTextReplacement(editor, range, originalText, 'inline-edit-revert');
}

/**
 * Calculate the new range after text replacement
 * Useful for tracking changes across edits
 */
export function calculateNewRange(
  range: monacoEditor.IRange,
  originalText: string,
  newText: string
): monacoEditor.IRange {
  const originalLines = originalText.split('\n');
  const newLines = newText.split('\n');

  const lineDiff = newLines.length - originalLines.length;

  if (lineDiff === 0 && originalLines.length === 1) {
    // Single line replacement
    const colDiff = newText.length - originalText.length;
    return {
      ...range,
      endColumn: range.endColumn + colDiff,
    };
  }

  // Multi-line replacement
  return {
    startLineNumber: range.startLineNumber,
    startColumn: range.startColumn,
    endLineNumber: range.endLineNumber + lineDiff,
    endColumn:
      newLines.length === 1
        ? range.startColumn + newLines[0].length
        : newLines[newLines.length - 1].length + 1,
  };
}

/**
 * Check if two ranges overlap
 */
export function rangesOverlap(
  range1: monacoEditor.IRange,
  range2: monacoEditor.IRange
): boolean {
  return !(
    range1.endLineNumber < range2.startLineNumber ||
    range2.endLineNumber < range1.startLineNumber ||
    (range1.endLineNumber === range2.startLineNumber &&
      range1.endColumn <= range2.startColumn) ||
    (range2.endLineNumber === range1.startLineNumber &&
      range2.endColumn <= range1.startColumn)
  );
}

/**
 * Merge adjacent or overlapping ranges
 */
export function mergeRanges(
  ranges: monacoEditor.IRange[]
): monacoEditor.IRange[] {
  if (ranges.length <= 1) return ranges;

  // Sort ranges by start position
  const sorted = [...ranges].sort((a, b) => {
    if (a.startLineNumber !== b.startLineNumber) {
      return a.startLineNumber - b.startLineNumber;
    }
    return a.startColumn - b.startColumn;
  });

  const merged: monacoEditor.IRange[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const last = merged[merged.length - 1];

    if (rangesOverlap(last, current)) {
      // Merge overlapping ranges
      merged[merged.length - 1] = {
        startLineNumber: last.startLineNumber,
        startColumn: last.startColumn,
        endLineNumber: Math.max(last.endLineNumber, current.endLineNumber),
        endColumn:
          last.endLineNumber === current.endLineNumber
            ? Math.max(last.endColumn, current.endColumn)
            : last.endLineNumber > current.endLineNumber
            ? last.endColumn
            : current.endColumn,
      };
    } else {
      merged.push(current);
    }
  }

  return merged;
}
