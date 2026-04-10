import { Check, Expand, User } from 'lucide-react';

import type * as monacoEditor from 'monaco-editor';

/**
 * Selection context information for AI processing
 */
export interface SelectionContext {
  selectedText: string;
  contextBefore: string;
  contextAfter: string;
  language: string;
  filePath: string;
  selection: {
    startLine: number;
    startColumn: number;
    endLine: number;
    endColumn: number;
  };
  fullContext: string;
  lineCount: number;
}

/**
 * Options for extracting selection context
 */
export interface SelectionContextOptions {
  contextLines?: number; // Number of lines before and after to include (default: 10)
  includeFullFile?: boolean; // Include entire file content (default: false)
  maxContextSize?: number; // Maximum context size in characters (default: 10000)
}

/**
 * Extract selected code with surrounding context from Monaco editor
 * Provides structured context for AI processing
 */
export function extractSelectionContext(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  options: SelectionContextOptions = {}
): SelectionContext | null {
  const {
    contextLines = 10,
    includeFullFile = false,
    maxContextSize = 10000,
  } = options;

  const model = editor.getModel();
  const selection = editor.getSelection();

  if (!model || !selection) {
    return null;
  }

  // Get selected text
  const selectedText = model.getValueInRange(selection);

  // Handle empty selection
  if (!selectedText.trim()) {
    return null;
  }

  // Get file metadata
  const language = model.getLanguageId();
  const filePath = model.uri.path;
  const totalLines = model.getLineCount();

  // Calculate context boundaries
  const startLineNumber = Math.max(1, selection.startLineNumber - contextLines);
  const endLineNumber = Math.min(totalLines, selection.endLineNumber + contextLines);

  // Extract context before selection
  let contextBefore = '';
  if (selection.startLineNumber > 1) {
    const contextBeforeRange: monacoEditor.IRange = {
      startLineNumber,
      startColumn: 1,
      endLineNumber: selection.startLineNumber - 1,
      endColumn: model.getLineMaxColumn(selection.startLineNumber - 1),
    };
    contextBefore = model.getValueInRange(contextBeforeRange);
  }

  // Extract context after selection
  let contextAfter = '';
  if (selection.endLineNumber < totalLines) {
    const contextAfterRange: monacoEditor.IRange = {
      startLineNumber: selection.endLineNumber + 1,
      startColumn: 1,
      endLineNumber,
      endColumn: model.getLineMaxColumn(endLineNumber),
    };
    contextAfter = model.getValueInRange(contextAfterRange);
  }

  // Build full context
  let fullContext = includeFullFile
    ? model.getValue()
    : `${contextBefore}\n${selectedText}\n${contextAfter}`;

  // Truncate if exceeds max size
  if (fullContext.length > maxContextSize) {
    const truncateAmount = fullContext.length - maxContextSize;
    const halfTruncate = Math.floor(truncateAmount / 2);

    // Try to truncate from both ends while keeping selection in center
    if (contextBefore.length > halfTruncate) {
      contextBefore = '...\n' + contextBefore.slice(halfTruncate);
    }
    if (contextAfter.length > halfTruncate) {
      contextAfter = contextAfter.slice(0, -halfTruncate) + '\n...';
    }

    fullContext = `${contextBefore}\n${selectedText}\n${contextAfter}`;
  }

  return {
    selectedText,
    contextBefore,
    contextAfter,
    language,
    filePath,
    selection: {
      startLine: selection.startLineNumber,
      startColumn: selection.startColumn,
      endLine: selection.endLineNumber,
      endColumn: selection.endColumn,
    },
    fullContext,
    lineCount: selection.endLineNumber - selection.startLineNumber + 1,
  };
}

/**
 * Get the word or identifier at the current cursor position
 * Useful for quick edits without selection
 */
export function getWordAtPosition(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  position?: monacoEditor.IPosition
): { word: string; range: monacoEditor.IRange } | null {
  const model = editor.getModel();
  if (!model) return null;

  const pos = position || editor.getPosition();
  if (!pos) return null;

  const wordInfo = model.getWordAtPosition(pos);
  if (!wordInfo) return null;

  const range: monacoEditor.IRange = {
    startLineNumber: pos.lineNumber,
    startColumn: wordInfo.startColumn,
    endLineNumber: pos.lineNumber,
    endColumn: wordInfo.endColumn,
  };

  return {
    word: wordInfo.word,
    range,
  };
}

/**
 * Expand selection to include full lines
 * Useful for operations that work better with complete lines
 */
export function expandSelectionToFullLines(
  editor: monacoEditor.editor.IStandaloneCodeEditor
): monacoEditor.IRange | null {
  const model = editor.getModel();
  const selection = editor.getSelection();

  if (!model || !selection) return null;

  return {
    startLineNumber: selection.startLineNumber,
    startColumn: 1,
    endLineNumber: selection.endLineNumber,
    endColumn: model.getLineMaxColumn(selection.endLineNumber),
  };
}

/**
 * Format context for AI prompt
 * Creates a well-structured prompt with file info and context
 */
export function formatContextForAI(context: SelectionContext, userPrompt: string): string {
  const { language, filePath, selection, contextBefore, selectedText, contextAfter } = context;

  return `File: ${filePath}
Language: ${language}
Lines: ${selection.startLine}-${selection.endLine}

Context Before:
\`\`\`${language}
${contextBefore}
\`\`\`

Selected Code:
\`\`\`${language}
${selectedText}
\`\`\`

Context After:
\`\`\`${language}
${contextAfter}
\`\`\`

User Request: ${userPrompt}

Please provide only the modified version of the selected code, maintaining the same indentation and style.`;
}

/**
 * Check if selection is valid for inline editing
 * Returns error message if invalid, null if valid
 */
export function validateSelection(
  editor: monacoEditor.editor.IStandaloneCodeEditor
): string | null {
  const model = editor.getModel();
  const selection = editor.getSelection();

  if (!model) {
    return 'No editor model available';
  }

  if (!selection) {
    return 'No selection available';
  }

  if (selection.isEmpty()) {
    return 'Please select some code to edit';
  }

  const selectedText = model.getValueInRange(selection);
  if (!selectedText.trim()) {
    return 'Selected text is empty';
  }

  // Check if selection is too large (e.g., > 1000 lines)
  const lineCount = selection.endLineNumber - selection.startLineNumber + 1;
  if (lineCount > 1000) {
    return 'Selection is too large (max 1000 lines)';
  }

  return null;
}

/**
 * Get smart context based on cursor position and language
 * Attempts to expand selection to include relevant code blocks
 */
export function getSmartContext(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  monaco: typeof monacoEditor
): SelectionContext | null {
  const model = editor.getModel();
  const position = editor.getPosition();

  if (!model || !position) return null;

  // First try to get current selection
  const selection = editor.getSelection();
  if (selection && !selection.isEmpty()) {
    return extractSelectionContext(editor);
  }

  // If no selection, try to select the current word/identifier
  const wordInfo = getWordAtPosition(editor, position);
  if (wordInfo) {
    editor.setSelection(wordInfo.range);
    return extractSelectionContext(editor);
  }

  // Fallback: select current line
  const currentLine = position.lineNumber;
  const lineRange: monacoEditor.IRange = {
    startLineNumber: currentLine,
    startColumn: 1,
    endLineNumber: currentLine,
    endColumn: model.getLineMaxColumn(currentLine),
  };

  editor.setSelection(lineRange);
  return extractSelectionContext(editor);
}

/**
 * Calculate the indentation level of the selected text
 * Useful for maintaining consistent indentation in AI responses
 */
export function getSelectionIndentation(context: SelectionContext): string {
  const lines = context.selectedText.split('\n');
  const firstNonEmptyLine = lines.find(line => line.trim().length > 0);

  if (!firstNonEmptyLine) return '';

  const match = firstNonEmptyLine.match(/^(\s+)/);
  return match ? match[1] : '';
}

/**
 * Apply indentation to each line of text
 */
export function applyIndentation(text: string, indentation: string): string {
  return text
    .split('\n')
    .map((line, index) => {
      // Don't indent empty lines or first line if it's already indented
      if (line.trim().length === 0) return line;
      if (index === 0 && line.startsWith(indentation)) return line;
      return indentation + line;
    })
    .join('\n');
}
