/**
 * NCO Gateway LLM Adapter
 *
 * Routes agent loop requests through NCO Gateway (localhost:6200)
 * which manages all 9 AI providers authenticated via CLI login.
 *
 * Flow:
 * 1. Convert LLMMessage[] + systemPrompt + tools → prompt string
 * 2. POST /api/tasks to NCO Gateway
 * 3. Poll GET /api/tasks/:id for completion
 * 4. Parse response → yield LLMStreamChunk events
 */

import type { LLMAdapter } from '../AgentLoopController';
import type {
  LLMMessage,
  LLMStreamChunk,
  ToolDefinition,
} from '../types';
import type { AIProvider } from '../../../types/ai-provider';

// ─── Configuration ───

// Fallback order when primary provider is offline
const FALLBACK_ORDER: AIProvider[] = [
  'claude-code', 'opencode', 'gemini', 'codex', 'aider',
  'gemini-api', 'cursor-agent', 'copilot', 'ollama',
];

interface NCOGatewayConfig {
  baseUrl: string;
  provider: AIProvider;
  pollIntervalMs: number;
  maxWaitMs: number;
  retryAttempts: number;
  enableFallback: boolean;
}

const DEFAULT_CONFIG: NCOGatewayConfig = {
  baseUrl: 'http://127.0.0.1:6200',
  provider: 'claude-code',
  pollIntervalMs: 500,
  maxWaitMs: 120_000,
  retryAttempts: 3,
  enableFallback: true,
};

// ─── Prompt Building ───

function messagesToPrompt(messages: LLMMessage[], systemPrompt: string): string {
  const parts: string[] = [];

  if (systemPrompt) {
    parts.push(`<system>\n${systemPrompt}\n</system>\n`);
  }

  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'Assistant' : 'Human';
    const textParts: string[] = [];

    for (const content of msg.content) {
      if (content.type === 'text') {
        textParts.push(content.text);
      } else if (content.type === 'tool_use') {
        textParts.push(
          `[Tool Call: ${content.name}]\n${JSON.stringify(content.input, null, 2)}`
        );
      } else if (content.type === 'tool_result') {
        textParts.push(
          `[Tool Result${content.is_error ? ' (ERROR)' : ''}]\n${content.content}`
        );
      }
    }

    parts.push(`${role}: ${textParts.join('\n')}`);
  }

  return parts.join('\n\n');
}

function toolsToPromptSection(tools: ToolDefinition[]): string {
  if (tools.length === 0) return '';

  const toolDescriptions = tools.map((t) => {
    const params = Object.entries(t.inputSchema.properties)
      .map(([name, prop]) => {
        const required = t.inputSchema.required.includes(name) ? ' (required)' : '';
        return `  - ${name}: ${prop.description}${required}`;
      })
      .join('\n');
    return `### ${t.name}\n${t.description}\nParameters:\n${params}`;
  });

  return [
    '\n<available_tools>',
    'You can use the following tools. To use a tool, respond with a JSON code block:',
    '```json',
    '{ "tool": "tool_name", "input": { "param": "value" } }',
    '```',
    '',
    toolDescriptions.join('\n\n'),
    '</available_tools>',
  ].join('\n');
}

// ─── Response Parsing ───

interface ParsedToolUse {
  name: string;
  input: Record<string, unknown>;
}

function extractToolUses(text: string): { textParts: string[]; toolUses: ParsedToolUse[] } {
  const toolUses: ParsedToolUse[] = [];
  const textParts: string[] = [];

  // Pattern 1: JSON code blocks with tool/name + input
  const jsonBlockRegex = /```(?:json)?\s*\n?\s*(\{[\s\S]*?\})\s*\n?```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = jsonBlockRegex.exec(text)) !== null) {
    // Add text before this match
    const beforeText = text.slice(lastIndex, match.index).trim();
    if (beforeText) textParts.push(beforeText);

    try {
      const parsed = JSON.parse(match[1]);
      if (parsed.tool && parsed.input) {
        toolUses.push({ name: parsed.tool, input: parsed.input });
      } else if (parsed.name && parsed.input) {
        toolUses.push({ name: parsed.name, input: parsed.input });
      } else {
        // Not a tool use, treat as text
        textParts.push(match[0]);
      }
    } catch {
      textParts.push(match[0]);
    }

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  const remaining = text.slice(lastIndex).trim();
  if (remaining) textParts.push(remaining);

  // Pattern 2: XML-style <tool_use> blocks (fallback)
  if (toolUses.length === 0) {
    const xmlRegex = /<tool_use>\s*<name>(.*?)<\/name>\s*<input>([\s\S]*?)<\/input>\s*<\/tool_use>/g;
    let xmlMatch: RegExpExecArray | null;
    while ((xmlMatch = xmlRegex.exec(text)) !== null) {
      try {
        const input = JSON.parse(xmlMatch[2].trim());
        toolUses.push({ name: xmlMatch[1].trim(), input });
      } catch {
        // Skip malformed
      }
    }
  }

  // Pattern 3: Structured text "Tool: <name>\nInput: <json>"
  if (toolUses.length === 0) {
    const structuredRegex = /Tool:\s*(\S+)\s*\nInput:\s*(\{[\s\S]*?\})/g;
    let structMatch: RegExpExecArray | null;
    while ((structMatch = structuredRegex.exec(text)) !== null) {
      try {
        const input = JSON.parse(structMatch[2].trim());
        toolUses.push({ name: structMatch[1].trim(), input });
      } catch {
        // Skip malformed
      }
    }
  }

  if (textParts.length === 0 && toolUses.length === 0) {
    textParts.push(text);
  }

  return { textParts, toolUses };
}

// ─── Adapter Implementation ───

export class NCOGatewayAdapter implements LLMAdapter {
  private config: NCOGatewayConfig;

  constructor(config: Partial<NCOGatewayConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async *createStream(
    messages: LLMMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
  ): AsyncIterable<LLMStreamChunk> {
    const prompt = this.buildFullPrompt(messages, systemPrompt, tools);

    let response: string;
    try {
      response = await this.submitAndWait(prompt);

      // Empty response retry (1 attempt)
      if (!response || response.trim().length === 0) {
        response = await this.submitAndWait(prompt);
      }
    } catch (err) {
      yield { type: 'text_delta', text: `[Error: ${(err as Error).message}]` };
      yield { type: 'message_stop' };
      return;
    }

    if (!response || response.trim().length === 0) {
      yield { type: 'text_delta', text: '[Empty response from AI provider after retry]' };
      yield { type: 'message_stop' };
      return;
    }

    // Parse response for tool uses
    const { textParts, toolUses } = extractToolUses(response);

    // Yield text chunks
    for (const text of textParts) {
      if (text) {
        // Simulate streaming by chunking text
        const chunkSize = 100;
        for (let i = 0; i < text.length; i += chunkSize) {
          yield { type: 'text_delta', text: text.slice(i, i + chunkSize) };
        }
      }
    }

    // Yield tool uses
    for (const toolUse of toolUses) {
      const id = `toolu_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      yield { type: 'tool_use_start', toolUseId: id, toolName: toolUse.name };
      yield { type: 'tool_use_delta', inputDelta: JSON.stringify(toolUse.input) };
      yield { type: 'tool_use_end' };
    }

    yield { type: 'message_stop' };
  }

  private buildFullPrompt(
    messages: LLMMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
  ): string {
    const toolsSection = toolsToPromptSection(tools);
    const fullSystemPrompt = systemPrompt + toolsSection;
    return messagesToPrompt(messages, fullSystemPrompt);
  }

  private async submitAndWait(prompt: string): Promise<string> {
    // Try primary provider with retries
    const primaryResult = await this.tryProviderWithRetries(prompt, this.config.provider);
    if (primaryResult !== null) return primaryResult;

    // Fallback: try alternative providers if enabled
    if (this.config.enableFallback) {
      const fallbacks = FALLBACK_ORDER.filter((p) => p !== this.config.provider);
      for (const fallbackProvider of fallbacks) {
        try {
          const taskId = await this.submitTask(prompt, fallbackProvider);
          return await this.pollForResult(taskId);
        } catch {
          // Try next fallback
          continue;
        }
      }
    }

    throw new Error(`All providers failed for agent task (primary: ${this.config.provider})`);
  }

  private async tryProviderWithRetries(prompt: string, provider: AIProvider): Promise<string | null> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.config.retryAttempts; attempt++) {
      try {
        const taskId = await this.submitTask(prompt, provider);
        return await this.pollForResult(taskId);
      } catch (err) {
        lastError = err as Error;
        const isRateLimit = lastError.message.includes('429') || lastError.message.includes('rate limit');
        if (isRateLimit && attempt < this.config.retryAttempts - 1) {
          await this.sleep(2000 * (attempt + 1));
          continue;
        }
        if (!isRateLimit) return null; // Non-retryable → try fallback
      }
    }

    return null; // All retries exhausted
  }

  private async submitTask(prompt: string, provider?: AIProvider): Promise<string> {
    // Sanitize: replace newlines with spaces for NCO Gateway validation
    const sanitizedPrompt = prompt.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();

    const res = await fetch(`${this.config.baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ai: provider || this.config.provider,
        prompt: sanitizedPrompt,
        workspace: 'agent-loop',
        metadata: {
          source: 'agent-loop',
          workspaceId: 'NCO-Dashboard',
        },
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        `NCO Gateway error ${res.status}: ${(errorData as Record<string, string>).error || res.statusText}`
      );
    }

    const data = await res.json() as { taskId: string };
    return data.taskId;
  }

  private async pollForResult(taskId: string): Promise<string> {
    const startTime = Date.now();

    while (Date.now() - startTime < this.config.maxWaitMs) {
      const res = await fetch(`${this.config.baseUrl}/api/tasks/${taskId}`);
      if (!res.ok) {
        await this.sleep(this.config.pollIntervalMs);
        continue;
      }

      const data = await res.json() as {
        status: string;
        response?: string;
        result?: { content?: string; response?: string };
        error?: string;
      };

      if (data.status === 'completed') {
        return data.response || data.result?.content || data.result?.response || '';
      }

      if (data.status === 'failed') {
        throw new Error(`Task failed: ${data.error || 'Unknown error'}`);
      }

      await this.sleep(this.config.pollIntervalMs);
    }

    throw new Error(`Task ${taskId} timed out after ${this.config.maxWaitMs}ms`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
