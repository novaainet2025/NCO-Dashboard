/**
 * Artifact System (bolt.diy pattern)
 *
 * Parses XML-based <boltArtifact> and <boltAction> tags from AI output,
 * converting them into StreamingAction objects for execution.
 *
 * Coexists with the existing JSON-based StreamingActionParser.
 * The format is auto-detected: XML artifacts or JSON tool calls.
 *
 * @see https://github.com/stackblitz-labs/bolt.diy
 */

import type { StreamingAction, ActionType, StreamingParserCallbacks } from './streaming-action-parser';

// ============================================================================
// Types
// ============================================================================

export interface Artifact {
  id: string;
  title: string;
  actions: ArtifactAction[];
  status: 'streaming' | 'complete' | 'failed';
  createdAt: number;
  completedAt?: number;
}

export interface ArtifactAction {
  /** Unique action ID */
  id: string;
  /** Action type: file, shell, start */
  type: 'file' | 'shell' | 'start';
  /** For file actions: the file path */
  filePath?: string;
  /** Accumulated content */
  content: string;
  /** Execution status */
  status: 'pending' | 'streaming' | 'complete' | 'failed';
  /** Error if failed */
  error?: string;
}

export interface ArtifactParserCallbacks {
  onArtifactStart: (artifact: Artifact) => void;
  onArtifactEnd: (artifact: Artifact) => void;
  onActionStart: (artifactId: string, action: ArtifactAction) => void;
  onActionUpdate: (artifactId: string, actionId: string, content: string) => void;
  onActionComplete: (artifactId: string, action: ArtifactAction) => void;
  onError?: (error: string) => void;
}

// ============================================================================
// Format Detection
// ============================================================================

/**
 * Detect whether AI output contains bolt-style XML artifacts or JSON tool calls.
 */
export function detectOutputFormat(text: string): 'xml-artifact' | 'json-tool' | 'unknown' {
  // Check for bolt-style XML tags
  if (text.includes('<boltArtifact') || text.includes('<boltAction')) {
    return 'xml-artifact';
  }

  // Check for JSON tool calls
  if (text.includes('"tool"') && (text.includes('"write_file"') || text.includes('"search_replace"') || text.includes('"exec_command"'))) {
    return 'json-tool';
  }

  return 'unknown';
}

// ============================================================================
// XML Artifact Parser
// ============================================================================

/**
 * Streaming parser for bolt.diy-style XML artifacts.
 *
 * Handles:
 *   <boltArtifact id="..." title="...">
 *     <boltAction type="file" filePath="src/App.tsx">
 *       file content here
 *     </boltAction>
 *     <boltAction type="shell">
 *       npm install react-router-dom
 *     </boltAction>
 *     <boltAction type="start">
 *       npm run dev
 *     </boltAction>
 *   </boltArtifact>
 */
export class ArtifactXMLParser {
  private buffer = '';
  private currentArtifact: Artifact | null = null;
  private currentAction: ArtifactAction | null = null;
  private callbacks: ArtifactParserCallbacks;
  private actionCounter = 0;
  private textBeforeArtifact = '';

  constructor(callbacks: ArtifactParserCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * Feed a chunk of streamed text
   */
  feed(chunk: string): void {
    this.buffer += chunk;
    this.parseBuffer();
  }

  /**
   * Signal end of stream
   */
  end(): void {
    // Close any open action
    if (this.currentAction) {
      this.completeCurrentAction();
    }
    // Close any open artifact
    if (this.currentArtifact) {
      this.currentArtifact.status = 'complete';
      this.currentArtifact.completedAt = Date.now();
      this.callbacks.onArtifactEnd(this.currentArtifact);
      this.currentArtifact = null;
    }
  }

  /**
   * Get text that appeared before any artifact tags (explanation text)
   */
  getTextBeforeArtifact(): string {
    return this.textBeforeArtifact;
  }

  /**
   * Get current artifact being parsed
   */
  getCurrentArtifact(): Artifact | null {
    return this.currentArtifact;
  }

  /**
   * Reset parser state
   */
  reset(): void {
    this.buffer = '';
    this.currentArtifact = null;
    this.currentAction = null;
    this.actionCounter = 0;
    this.textBeforeArtifact = '';
  }

  private parseBuffer(): void {
    // Look for artifact/action open/close tags in the buffer
    while (this.buffer.length > 0) {
      if (this.currentAction) {
        // We're inside an action - look for closing tag
        const closeIdx = this.buffer.indexOf('</boltAction>');
        if (closeIdx !== -1) {
          // Append content up to the closing tag
          const content = this.buffer.slice(0, closeIdx);
          if (content) {
            this.currentAction.content += content;
            if (this.currentArtifact) {
              this.callbacks.onActionUpdate(this.currentArtifact.id, this.currentAction.id, this.currentAction.content);
            }
          }
          this.buffer = this.buffer.slice(closeIdx + '</boltAction>'.length);
          this.completeCurrentAction();
        } else {
          // No closing tag yet - check if we have a reasonable chunk to emit
          // Keep last 20 chars in buffer (might be partial </boltAction>)
          if (this.buffer.length > 20) {
            const safe = this.buffer.slice(0, -20);
            this.currentAction.content += safe;
            if (this.currentArtifact) {
              this.callbacks.onActionUpdate(this.currentArtifact.id, this.currentAction.id, this.currentAction.content);
            }
            this.buffer = this.buffer.slice(-20);
          }
          break; // Wait for more data
        }
      } else if (this.currentArtifact) {
        // Inside artifact but not in action - look for action open or artifact close
        const actionOpenIdx = this.buffer.indexOf('<boltAction');
        const artifactCloseIdx = this.buffer.indexOf('</boltArtifact>');

        if (artifactCloseIdx !== -1 && (actionOpenIdx === -1 || artifactCloseIdx < actionOpenIdx)) {
          // Artifact is closing
          this.buffer = this.buffer.slice(artifactCloseIdx + '</boltArtifact>'.length);
          this.currentArtifact.status = 'complete';
          this.currentArtifact.completedAt = Date.now();
          this.callbacks.onArtifactEnd(this.currentArtifact);
          this.currentArtifact = null;
        } else if (actionOpenIdx !== -1) {
          // New action starting
          const tagEnd = this.buffer.indexOf('>', actionOpenIdx);
          if (tagEnd !== -1) {
            const tagContent = this.buffer.slice(actionOpenIdx, tagEnd + 1);
            this.buffer = this.buffer.slice(tagEnd + 1);
            this.startAction(tagContent);
          } else {
            break; // Wait for complete tag
          }
        } else {
          break; // Wait for more data
        }
      } else {
        // Not inside any artifact - look for artifact open tag
        const artifactOpenIdx = this.buffer.indexOf('<boltArtifact');
        if (artifactOpenIdx !== -1) {
          // Save text before artifact
          if (artifactOpenIdx > 0) {
            this.textBeforeArtifact += this.buffer.slice(0, artifactOpenIdx);
          }
          const tagEnd = this.buffer.indexOf('>', artifactOpenIdx);
          if (tagEnd !== -1) {
            const tagContent = this.buffer.slice(artifactOpenIdx, tagEnd + 1);
            this.buffer = this.buffer.slice(tagEnd + 1);
            this.startArtifact(tagContent);
          } else {
            break; // Wait for complete tag
          }
        } else {
          // No artifact tag found - store as pre-artifact text
          // Keep last 20 chars (might be partial <boltArtifact)
          if (this.buffer.length > 20) {
            this.textBeforeArtifact += this.buffer.slice(0, -20);
            this.buffer = this.buffer.slice(-20);
          }
          break; // Wait for more data
        }
      }
    }
  }

  private startArtifact(tag: string): void {
    const id = this.extractAttribute(tag, 'id') || `artifact_${Date.now()}`;
    const title = this.extractAttribute(tag, 'title') || 'Untitled';

    this.currentArtifact = {
      id,
      title,
      actions: [],
      status: 'streaming',
      createdAt: Date.now(),
    };

    this.callbacks.onArtifactStart(this.currentArtifact);
  }

  private startAction(tag: string): void {
    const typeStr = this.extractAttribute(tag, 'type') || 'file';
    const filePath = this.extractAttribute(tag, 'filePath');
    const actionId = `action_${++this.actionCounter}_${Date.now()}`;

    const action: ArtifactAction = {
      id: actionId,
      type: typeStr as 'file' | 'shell' | 'start',
      filePath: filePath || undefined,
      content: '',
      status: 'streaming',
    };

    this.currentAction = action;

    if (this.currentArtifact) {
      this.currentArtifact.actions.push(action);
      this.callbacks.onActionStart(this.currentArtifact.id, action);
    }
  }

  private completeCurrentAction(): void {
    if (!this.currentAction || !this.currentArtifact) return;

    // Trim trailing whitespace from content
    this.currentAction.content = this.currentAction.content.trim();
    this.currentAction.status = 'complete';
    this.callbacks.onActionComplete(this.currentArtifact.id, this.currentAction);
    this.currentAction = null;
  }

  private extractAttribute(tag: string, name: string): string | null {
    // Match: name="value" or name='value'
    const regex = new RegExp(`${name}=["']([^"']*)["']`);
    const match = tag.match(regex);
    return match ? match[1] : null;
  }
}

// ============================================================================
// Artifact-to-StreamingAction Converter
// ============================================================================

/**
 * Convert an ArtifactAction to a StreamingAction for the existing execution pipeline.
 */
export function artifactActionToStreamingAction(action: ArtifactAction): StreamingAction {
  let type: ActionType;
  let command: string | undefined;

  switch (action.type) {
    case 'file':
      type = 'write_file';
      break;
    case 'shell':
      type = 'exec_command';
      command = action.content;
      break;
    case 'start':
      type = 'exec_command';
      command = action.content;
      break;
    default:
      type = 'write_file';
  }

  return {
    id: action.id,
    type,
    status: action.status === 'streaming' ? 'pending' : action.status as StreamingAction['status'],
    filePath: action.filePath,
    content: action.content,
    command,
    createdAt: Date.now(),
  };
}

/**
 * Create an ArtifactXMLParser that bridges to StreamingParserCallbacks.
 * This allows XML artifacts to be processed by the existing action executor.
 */
export function createArtifactBridge(
  streamCallbacks: StreamingParserCallbacks
): ArtifactXMLParser {
  return new ArtifactXMLParser({
    onArtifactStart: () => {
      // Artifact started - no direct equivalent in streaming callbacks
    },
    onArtifactEnd: (artifact) => {
      // Convert all completed artifact actions to streaming actions
      const streamingActions = artifact.actions.map(artifactActionToStreamingAction);
      streamCallbacks.onStreamEnd(streamingActions);
    },
    onActionStart: (_artifactId, action) => {
      const streamAction = artifactActionToStreamingAction(action);
      streamCallbacks.onActionStart(streamAction);
    },
    onActionUpdate: (_artifactId, actionId, content) => {
      streamCallbacks.onActionUpdate(actionId, content);
    },
    onActionComplete: (_artifactId, action) => {
      const streamAction = artifactActionToStreamingAction(action);
      streamAction.status = 'complete';
      streamCallbacks.onActionComplete(streamAction);
    },
    onError: (error) => {
      streamCallbacks.onError?.(error);
    },
  });
}
