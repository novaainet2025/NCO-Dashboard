/**
 * NCO XML Artifact Parser
 * 
 * Parses streaming XML responses from the AI agent in the format:
 * <ncoArtifact id="task-id" title="Task Title">
 *   <ncoAction type="file" filePath="src/App.tsx">
 *     content...
 *   </ncoAction>
 *   <ncoAction type="shell">
 *     npm install...
 *   </ncoAction>
 * </ncoArtifact>
 * 
 * Benchmarked from Bolt.diy's artifact system.
 */

export interface NcoAction {
  type: 'file' | 'shell' | 'start' | 'plan';
  filePath?: string;
  content: string;
}

export interface NcoArtifact {
  id: string;
  title: string;
  actions: NcoAction[];
}

export class XmlArtifactParser {
  private buffer = '';
  private currentArtifact: Partial<NcoArtifact> | null = null;
  private currentAction: Partial<NcoAction> | null = null;

  /**
   * Parse a complete or partial XML string into structural objects.
   * Note: This is a simplified regex-based parser. For robust streaming,
   * we might need a token-based state machine, but regex works for well-formed LLM output.
   */
  parse(text: string): NcoArtifact[] {
    const artifacts: NcoArtifact[] = [];
    
    // Extract Artifacts
    const artifactRegex = /<ncoArtifact\s+id="([^"]+)"\s+title="([^"]+)">([\s\S]*?)<\/ncoArtifact>/g;
    let artifactMatch;

    while ((artifactMatch = artifactRegex.exec(text)) !== null) {
      const [_, id, title, content] = artifactMatch;
      const actions: NcoAction[] = [];

      // Extract Actions within Artifact
      // Matches <ncoAction type="...">content</ncoAction>
      // Handling attributes like filePath optionally
      const actionRegex = /<ncoAction\s+type="([^"]+)"(?:\s+filePath="([^"]+)")?>([\s\S]*?)<\/ncoAction>/g;
      let actionMatch;

      while ((actionMatch = actionRegex.exec(content)) !== null) {
        const [__, type, filePath, actionContent] = actionMatch;
        actions.push({
          type: type as NcoAction['type'],
          filePath,
          content: actionContent.trim()
        });
      }

      artifacts.push({
        id,
        title,
        actions
      });
    }

    return artifacts;
  }

  /**
   * Streaming parse: returns the latest artifact found in the buffer
   * This allows the UI to update while the AI is still generating the file content.
   */
  parseStreaming(chunk: string): NcoArtifact | null {
    this.buffer += chunk;
    
    // TODO: Implement sophisticated streaming state machine
    // For now, we fallback to full parse of the buffer which is less efficient but safe
    const artifacts = this.parse(this.buffer);
    return artifacts.length > 0 ? artifacts[artifacts.length - 1] : null;
  }
}

export const xmlArtifactParser = new XmlArtifactParser();
