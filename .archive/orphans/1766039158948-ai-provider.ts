/**
 * AI Provider Types
 *
 * Central definition for AI provider types to avoid circular dependencies.
 */

export type AIProvider = 'gemini' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent';

export const ALL_AI_PROVIDERS: AIProvider[] = [
  'gemini',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent'
];
