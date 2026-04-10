/**
 * Shared Constants for Vite Plugins
 *
 * This file provides centralized AI provider constants for all Vite plugins.
 * Since Vite plugins cannot import from src/, this file serves as the single
 * source of truth for plugin-level constants.
 *
 * IMPORTANT: When adding a new AI provider, update this file and it will
 * automatically propagate to all Vite plugins.
 *
 * @module vite-shared-constants
 */

/**
 * AI Provider type
 */
export type AIProvider =
  | 'gemini'
  | 'gemini-api'
  | 'codex'
  | 'ollama'
  | 'claude-code'
  | 'copilot'
  | 'cursor-agent'
  | 'aider'
  | 'opencode';

/**
 * All AI Provider IDs
 * Single source of truth for all Vite plugins
 */
export const AI_PROVIDERS: AIProvider[] = [
  'gemini',
  'gemini-api',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent',
  'aider',
  'opencode',
];

/**
 * AI Provider Display Names
 */
export const AI_PROVIDER_DISPLAY_NAMES: Record<AIProvider, string> = {
  gemini: 'Gemini CLI',
  'gemini-api': 'Gemini API',
  codex: 'Codex',
  ollama: 'Ollama',
  'claude-code': 'Claude Code',
  copilot: 'GitHub Copilot',
  'cursor-agent': 'Cursor Agent',
  aider: 'Aider',
  opencode: 'OpenCode (75+ LLMs)',
};

/**
 * AI Provider Korean Display Names
 */
export const AI_PROVIDER_DISPLAY_NAMES_KO: Record<AIProvider, string> = {
  gemini: '제미나이 CLI',
  'gemini-api': '제미나이 API',
  codex: '코덱스',
  ollama: '올라마',
  'claude-code': '클로드 코드',
  copilot: '깃허브 코파일럿',
  'cursor-agent': '커서 에이전트',
  aider: '에이더',
  opencode: '오픈코드 (75+ LLMs)',
};

/**
 * AI Provider Short Names (for compact display)
 */
export const AI_PROVIDER_SHORT_NAMES: Record<AIProvider, string> = {
  gemini: 'GEM',
  'gemini-api': 'GAP',
  codex: 'CDX',
  ollama: 'OLL',
  'claude-code': 'CLD',
  copilot: 'COP',
  'cursor-agent': 'CUR',
  aider: 'AID',
  opencode: 'OPN',
};

/**
 * AI Provider Colors (Tailwind classes)
 */
export const AI_PROVIDER_COLORS: Record<AIProvider, string> = {
  gemini: '#22c55e',
  'gemini-api': '#8b5cf6',
  codex: '#3b82f6',
  ollama: '#f59e0b',
  'claude-code': '#6366f1',
  copilot: '#ec4899',
  'cursor-agent': '#06b6d4',
  aider: '#14b8a6',
  opencode: '#0891b2',
};

/**
 * AI Provider Background Colors (Tailwind classes)
 */
export const AI_PROVIDER_BG_COLORS: Record<AIProvider, string> = {
  gemini: 'bg-green-500',
  'gemini-api': 'bg-violet-500',
  codex: 'bg-blue-500',
  ollama: 'bg-amber-500',
  'claude-code': 'bg-indigo-500',
  copilot: 'bg-pink-500',
  'cursor-agent': 'bg-cyan-500',
  aider: 'bg-teal-500',
  opencode: 'bg-cyan-600',
};

/**
 * AI Provider Roles
 */
export const AI_PROVIDER_ROLES: Record<AIProvider, string> = {
  gemini: 'Supervisor',
  'gemini-api': 'API Worker',
  codex: 'Worker',
  ollama: 'Worker',
  'claude-code': 'Supervisor',
  copilot: 'Worker',
  'cursor-agent': 'Analyst',
  aider: 'Coder',
  opencode: 'Super Provider',
};

/**
 * AI Provider Default Tools
 */
export const AI_PROVIDER_TOOLS: Record<AIProvider, string[]> = {
  gemini: [
    'readFile',
    'writeFile',
    'listDirectory',
    'searchFiles',
    'executeCommand',
    'listMCPs',
    'executeMCP',
    'listSkills',
    'executeSkill',
  ],
  'gemini-api': [
    'readFile',
    'writeFile',
    'listDirectory',
    'searchFiles',
    'listSkills',
    'executeSkill',
  ],
  codex: ['readFile', 'listDirectory', 'searchFiles', 'listSkills', 'executeSkill'],
  ollama: ['readFile', 'listDirectory', 'searchFiles', 'listSkills', 'executeSkill'],
  'claude-code': [
    'readFile',
    'writeFile',
    'listDirectory',
    'searchFiles',
    'executeCommand',
    'listMCPs',
    'executeMCP',
    'listSkills',
    'executeSkill',
  ],
  copilot: ['readFile', 'listDirectory', 'searchFiles', 'listMCPs', 'listSkills', 'executeSkill'],
  'cursor-agent': [
    'readFile',
    'writeFile',
    'listDirectory',
    'searchFiles',
    'executeCommand',
    'listMCPs',
    'executeMCP',
    'listSkills',
    'executeSkill',
  ],
  aider: [
    'readFile',
    'writeFile',
    'listDirectory',
    'searchFiles',
    'executeCommand',
    'listSkills',
    'executeSkill',
  ],
  opencode: [
    'readFile',
    'writeFile',
    'listDirectory',
    'searchFiles',
    'executeCommand',
    'listMCPs',
    'executeMCP',
    'listSkills',
    'executeSkill',
  ],
};

/**
 * AI Providers with write permission
 */
export const AI_PROVIDERS_WITH_WRITE: AIProvider[] = [
  'claude-code',
  'gemini',
  'cursor-agent',
  'aider',
  'opencode',
];

/**
 * AI Providers with terminal/command permission
 */
export const AI_PROVIDERS_WITH_TERMINAL: AIProvider[] = ['claude-code', 'cursor-agent', 'aider', 'opencode'];

/**
 * Default fallback chain for error recovery
 */
export const DEFAULT_FALLBACK_CHAIN: AIProvider[] = [
  'gemini',
  'claude-code',
  'codex',
  'aider',
  'ollama',
];

/**
 * Default AI pool for parallel operations
 */
export const DEFAULT_AI_POOL: AIProvider[] = [
  'gemini',
  'claude-code',
  'codex',
  'copilot',
  'aider',
];

/**
 * Mock AI data for fallback
 */
export const MOCK_AI_DATA = AI_PROVIDERS.map((id) => ({
  id,
  name: AI_PROVIDER_DISPLAY_NAMES[id],
  status: 'available' as const,
  color: AI_PROVIDER_COLORS[id],
  isRunning: true,
  isRateLimited: false,
  queueSize: 0,
}));

/**
 * Helper to check if a string is a valid AI provider
 */
export function isValidAIProvider(value: string): value is AIProvider {
  return AI_PROVIDERS.includes(value as AIProvider);
}

/**
 * Helper to get display name for an AI provider
 */
export function getAIDisplayName(provider: AIProvider | string): string {
  if (isValidAIProvider(provider)) {
    return AI_PROVIDER_DISPLAY_NAMES[provider];
  }
  return provider;
}
