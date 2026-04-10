/**
 * Streaming Action Parser (bolt.diy pattern adaptation)
 *
 * Parses AI responses in real-time as they stream in, extracting
 * file write actions and shell commands without waiting for the full response.
 *
 * Supports two formats (auto-detected):
 * - JSON tool calls: NCO's native format ({"tool": "write_file", ...})
 * - XML artifacts: bolt.diy format (<boltArtifact>/<boltAction> tags)
 *
 * Flow:
 *   AI Stream → detectFormat() → [JSON parser | XML artifact parser] → onAction callback → WebContainer
 */

import { detectOutputFormat, ArtifactXMLParser, createArtifactBridge, artifactActionToStreamingAction } from './artifact-system';
import { vibeLogger } from '../logger';
import type { Artifact, ArtifactAction } from './artifact-system';

export type ActionType = 'write_file' | 'search_replace' | 'exec_command';

export interface StreamingAction {
  id: string;
  type: ActionType;
  status: 'pending' | 'running' | 'complete' | 'failed';
  /** For write_file: the file path */
  filePath?: string;
  /** For write_file: accumulated content */
  content: string;
  /** For exec_command: the command */
  command?: string;
  /** For search_replace: the search/replace block */
  searchReplace?: { search: string; replace: string };
  /** Error message if failed */
  error?: string;
  /** Timestamp */
  createdAt: number;
}

export interface StreamingParserCallbacks {
  /** Called when a new action is detected in the stream */
  onActionStart: (action: StreamingAction) => void;
  /** Called when action content is updated (streaming file content) */
  onActionUpdate: (actionId: string, content: string) => void;
  /** Called when an action is complete */
  onActionComplete: (action: StreamingAction) => void;
  /** Called when the entire stream is done */
  onStreamEnd: (actions: StreamingAction[]) => void;
  /** Called on parse error */
  onError?: (error: string) => void;
  /** Called when an XML artifact starts (bolt.diy format) */
  onArtifactStart?: (artifact: Artifact) => void;
  /** Called when an XML artifact ends (bolt.diy format) */
  onArtifactEnd?: (artifact: Artifact) => void;
}

/**
 * StreamingActionParser - Parses AI output in real-time
 *
 * Detects patterns like:
 * - ```json { "tool": "write_file", "path": "...", "content": "..." } ```
 * - Fenced code blocks with file paths
 * - Direct tool call JSON objects
 */
export class StreamingActionParser {
  private buffer = '';
  private actions: StreamingAction[] = [];
  private currentAction: StreamingAction | null = null;
  private callbacks: StreamingParserCallbacks;
  private actionCounter = 0;
  private inCodeBlock = false;
  private codeBlockLang = '';
  private codeBlockContent = '';

  constructor(callbacks: StreamingParserCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * Feed a chunk of streamed text into the parser
   */
  feed(chunk: string): void {
    this.buffer += chunk;
    this.parseBuffer();
  }

  /**
   * Signal that the stream has ended
   */
  end(): void {
    // Flush any remaining action
    if (this.currentAction) {
      this.completeCurrentAction();
    }

    // Try to parse any remaining buffer content
    if (this.buffer.trim()) {
      this.tryParseRemainingBuffer();
    }

    this.callbacks.onStreamEnd(this.actions);
  }

  /**
   * Get all detected actions
   */
  getActions(): StreamingAction[] {
    return [...this.actions];
  }

  /**
   * Reset parser state
   */
  reset(): void {
    this.buffer = '';
    this.actions = [];
    this.currentAction = null;
    this.actionCounter = 0;
    this.inCodeBlock = false;
    this.codeBlockLang = '';
    this.codeBlockContent = '';
  }

  private parseBuffer(): void {
    const lines = this.buffer.split('\n');

    // Keep the last line in buffer (might be incomplete)
    this.buffer = lines.pop() || '';

    for (const line of lines) {
      this.parseLine(line);
    }
  }

  private parseLine(line: string): void {
    const trimmed = line.trim();

    // Detect code block boundaries
    if (trimmed.startsWith('```')) {
      if (this.inCodeBlock) {
        // End of code block
        this.inCodeBlock = false;
        this.handleCodeBlockEnd();
      } else {
        // Start of code block
        this.inCodeBlock = true;
        this.codeBlockLang = trimmed.slice(3).trim().toLowerCase();
        this.codeBlockContent = '';
      }
      return;
    }

    // Accumulate code block content
    if (this.inCodeBlock) {
      this.codeBlockContent += line + '\n';
      return;
    }

    // Detect JSON tool calls inline (not in code blocks)
    if (trimmed.startsWith('{') && trimmed.includes('"tool"')) {
      this.tryParseToolCallJSON(trimmed);
    }

    // Detect file path markers: "// filepath: src/App.jsx"
    const filePathMatch = trimmed.match(/^\/\/\s*filepath:\s*(.+)/i);
    if (filePathMatch) {
      // Start a new write_file action
      const filePath = filePathMatch[1].trim();
      this.startNewAction('write_file', filePath);
    }

    // If we have an active write_file action, accumulate content
    if (this.currentAction?.type === 'write_file' && !this.inCodeBlock) {
      // Don't accumulate non-code lines into write actions
    }
  }

  private handleCodeBlockEnd(): void {
    const content = this.codeBlockContent.trim();

    // JSON code block might be a tool call
    if (this.codeBlockLang === 'json' || this.codeBlockLang === '') {
      if (content.includes('"tool"') || content.includes('"write_file"') || content.includes('"search_replace"')) {
        this.tryParseToolCallJSON(content);
        return;
      }
    }

    // Detect file path from code block language hint (e.g., ```jsx:src/App.jsx)
    let detectedFilePath: string | undefined;
    if (this.codeBlockLang.includes(':')) {
      const colonIndex = this.codeBlockLang.indexOf(':');
      detectedFilePath = this.codeBlockLang.slice(colonIndex + 1).trim();
      // Update codeBlockLang to just the language part
      this.codeBlockLang = this.codeBlockLang.slice(0, colonIndex).trim();
    }

    // Also check for // filepath: comment in the first line of the code block
    if (!detectedFilePath && content) {
      const firstLine = content.split('\n')[0];
      const fpMatch = firstLine.match(/^\/\/\s*filepath:\s*(.+)/i);
      if (fpMatch) {
        detectedFilePath = fpMatch[1].trim();
      }
    }

    // If we detected a file path, start a new write_file action for this block
    if (detectedFilePath) {
      // Complete any existing action first
      if (this.currentAction) {
        this.completeCurrentAction();
      }

      // Strip the filepath comment from the content if present
      const cleanContent = content.replace(/^\/\/\s*filepath:\s*[^\n]+\n?/m, '').trim();

      const action = this.createAction('write_file', detectedFilePath);
      action.content = cleanContent;
      this.actions.push(action);
      this.callbacks.onActionStart(action);
      if (cleanContent) {
        this.callbacks.onActionUpdate(action.id, cleanContent);
      }
      action.status = 'complete';
      this.callbacks.onActionComplete(action);
      return;
    }

    // Code block with a language might be file content
    if (this.codeBlockLang && this.currentAction?.type === 'write_file') {
      this.currentAction.content += content;
      this.callbacks.onActionUpdate(this.currentAction.id, this.currentAction.content);
    }
  }

  private tryParseToolCallJSON(text: string): void {
    try {
      // Handle both single objects and arrays
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      for (const item of items) {
        if (item.tool === 'write_file' || item.type === 'write_file') {
          const path = item.path || item.filePath || item.args?.path;
          const content = item.content || item.args?.content || '';

          if (path) {
            const action = this.createAction('write_file', path);
            action.content = content;
            this.actions.push(action);
            this.callbacks.onActionStart(action);
            if (content) {
              this.callbacks.onActionUpdate(action.id, content);
            }
            action.status = 'complete';
            this.callbacks.onActionComplete(action);
          }
        } else if (item.tool === 'search_replace' || item.type === 'search_replace') {
          const path = item.path || item.filePath || item.args?.path;
          const block = item.block || item.args?.block || '';

          if (path || block) {
            const action = this.createAction('search_replace');
            action.filePath = path;
            action.content = block;
            this.actions.push(action);
            this.callbacks.onActionStart(action);
            action.status = 'complete';
            this.callbacks.onActionComplete(action);
          }
        } else if (item.tool === 'exec_command' || item.type === 'exec_command') {
          const cmd = item.cmd || item.command || item.args?.cmd;
          if (cmd) {
            const action = this.createAction('exec_command');
            action.command = cmd;
            action.content = cmd;
            this.actions.push(action);
            this.callbacks.onActionStart(action);
            action.status = 'complete';
            this.callbacks.onActionComplete(action);
          }
        }
      }
    } catch {
      // Not valid JSON yet, might be partial
    }
  }

  private startNewAction(type: ActionType, filePath?: string): void {
    // Complete any existing action
    if (this.currentAction) {
      this.completeCurrentAction();
    }

    const action = this.createAction(type, filePath);
    this.currentAction = action;
    this.actions.push(action);
    this.callbacks.onActionStart(action);
  }

  private completeCurrentAction(): void {
    if (!this.currentAction) return;

    this.currentAction.status = 'complete';
    this.callbacks.onActionComplete(this.currentAction);
    this.currentAction = null;
  }

  private createAction(type: ActionType, filePath?: string): StreamingAction {
    return {
      id: `action_${++this.actionCounter}_${Date.now()}`,
      type,
      status: 'pending',
      filePath,
      content: '',
      createdAt: Date.now()
    };
  }

  private tryParseRemainingBuffer(): void {
    const trimmed = this.buffer.trim();
    if (!trimmed) return;

    // Try to parse as JSON tool call
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      this.tryParseToolCallJSON(trimmed);
    }

    this.buffer = '';
  }
}

/**
 * Create a streaming parser with default callbacks that execute actions
 */
export function createActionExecutor(
  onExecuteAction: (action: StreamingAction) => Promise<string>,
  onProgress?: (action: StreamingAction) => void
): StreamingActionParser {
  const executionQueue: StreamingAction[] = [];
  let isExecuting = false;

  async function processQueue() {
    if (isExecuting) return;
    isExecuting = true;

    while (executionQueue.length > 0) {
      const action = executionQueue.shift()!;
      action.status = 'running';
      onProgress?.(action);

      try {
        const result = await onExecuteAction(action);
        action.status = 'complete';
        action.content = result || action.content;
      } catch (err) {
        action.status = 'failed';
        action.error = String(err);
      }

      onProgress?.(action);
    }

    isExecuting = false;
  }

  return new StreamingActionParser({
    onActionStart: (action) => {
      onProgress?.(action);
    },
    onActionUpdate: (_id, _content) => {
      // Content streaming update
    },
    onActionComplete: (action) => {
      executionQueue.push(action);
      processQueue();
    },
    onStreamEnd: () => {
      // Final flush
      processQueue();
    },
    onError: (err) => {
      vibeLogger.error('[StreamingActionParser] Error:', err);
    }
  });
}

// ============================================================================
// Unified Streaming Parser (auto-detects JSON vs XML format)
// ============================================================================

/**
 * UnifiedStreamingParser - Auto-detects and routes to the appropriate parser.
 *
 * Collects initial chunks to detect format, then delegates to either:
 * - StreamingActionParser (JSON tool calls)
 * - ArtifactXMLParser (bolt.diy XML artifacts)
 */
export class UnifiedStreamingParser {
  private detectionBuffer = '';
  private detectedFormat: 'xml-artifact' | 'json-tool' | null = null;
  private jsonParser: StreamingActionParser;
  private xmlParser: ArtifactXMLParser;
  private callbacks: StreamingParserCallbacks;
  private readonly DETECTION_THRESHOLD = 200; // chars before deciding format

  constructor(callbacks: StreamingParserCallbacks) {
    this.callbacks = callbacks;
    this.jsonParser = new StreamingActionParser(callbacks);
    this.xmlParser = createArtifactBridge(callbacks);

    // Wire up artifact callbacks if provided
    if (callbacks.onArtifactStart || callbacks.onArtifactEnd) {
      this.xmlParser = new ArtifactXMLParser({
        onArtifactStart: (artifact) => {
          callbacks.onArtifactStart?.(artifact);
        },
        onArtifactEnd: (artifact) => {
          callbacks.onArtifactEnd?.(artifact);
          // Also convert to streaming actions for the executor
          const bridge = createArtifactBridge(callbacks);
          bridge.end();
        },
        onActionStart: (_artifactId, action) => {
          const streamAction = artifactActionToStreamingAction(action);
          callbacks.onActionStart(streamAction);
        },
        onActionUpdate: (_artifactId, actionId, content) => {
          callbacks.onActionUpdate(actionId, content);
        },
        onActionComplete: (_artifactId, action) => {
          const streamAction = artifactActionToStreamingAction(action);
          streamAction.status = 'complete';
          callbacks.onActionComplete(streamAction);
        },
        onError: (error) => {
          callbacks.onError?.(error);
        },
      });
    }
  }

  /**
   * Feed a chunk of streamed text
   */
  feed(chunk: string): void {
    if (this.detectedFormat) {
      // Format already detected - delegate directly
      if (this.detectedFormat === 'xml-artifact') {
        // Error recovery: fix malformed <boltAction> tags missing type attribute
        const fixedChunk = chunk.replace(
          /<boltAction(?!\s+type=)(\s*>)/g,
          '<boltAction type="file"$1'
        );
        this.xmlParser.feed(fixedChunk);
      } else {
        this.jsonParser.feed(chunk);
      }
      return;
    }

    // Still detecting format
    this.detectionBuffer += chunk;

    // Error recovery: detect <boltAction> without type attribute and fix it
    // Some AI models emit malformed XML artifacts with missing attributes
    const malformedBoltAction = this.detectionBuffer.match(/<boltAction(?!\s+type=)(\s*>)/);
    if (malformedBoltAction) {
      this.detectionBuffer = this.detectionBuffer.replace(
        /<boltAction(\s*>)/g,
        '<boltAction type="file"$1'
      );
    }

    const format = detectOutputFormat(this.detectionBuffer);

    if (format !== 'unknown') {
      this.detectedFormat = format;
      // Flush the detection buffer to the chosen parser
      if (format === 'xml-artifact') {
        this.xmlParser.feed(this.detectionBuffer);
      } else {
        this.jsonParser.feed(this.detectionBuffer);
      }
      this.detectionBuffer = '';
    } else if (this.detectionBuffer.length >= this.DETECTION_THRESHOLD) {
      // Default to JSON parser after threshold
      this.detectedFormat = 'json-tool';
      this.jsonParser.feed(this.detectionBuffer);
      this.detectionBuffer = '';
    }
  }

  /**
   * Signal end of stream
   */
  end(): void {
    if (!this.detectedFormat && this.detectionBuffer) {
      // Flush remaining buffer to JSON parser (default)
      this.jsonParser.feed(this.detectionBuffer);
      this.detectionBuffer = '';
    }

    if (this.detectedFormat === 'xml-artifact') {
      this.xmlParser.end();
    } else {
      this.jsonParser.end();
    }
  }

  /**
   * Get detected format
   */
  getDetectedFormat(): string | null {
    return this.detectedFormat;
  }

  /**
   * Reset parser state
   */
  reset(): void {
    this.detectionBuffer = '';
    this.detectedFormat = null;
    this.jsonParser.reset();
    this.xmlParser.reset();
  }
}
