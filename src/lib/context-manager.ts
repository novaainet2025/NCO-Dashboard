/**
import { Check, Combine, Replace, Split } from 'lucide-react';

 * Context Manager for AI Chat Sessions
 *
 * Implements sliding window + compression strategy for efficient context management
 * Recommended by AI consensus (Gemini, Codex, Ollama, Cursor-Agent, Copilot)
 */

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  ai?: string;
}

export interface ContextWindow {
  systemPrompt: string;
  recentMessages: ChatMessage[];
  summary?: string;
  estimatedTokens: number;
}

export interface ContextConfig {
  maxRecentMessages: number;  // Messages to keep in full
  maxTokens: number;          // Token limit for context
  summaryThreshold: number;   // Messages before summarization kicks in
}

// Default config per AI provider (based on their token limits)
export const AI_CONTEXT_CONFIGS: Record<string, ContextConfig> = {
  'gemini': { maxRecentMessages: 20, maxTokens: 30000, summaryThreshold: 30 },
  'claude-code': { maxRecentMessages: 15, maxTokens: 20000, summaryThreshold: 25 },
  'codex': { maxRecentMessages: 8, maxTokens: 6000, summaryThreshold: 15 },
  'ollama': { maxRecentMessages: 10, maxTokens: 8000, summaryThreshold: 20 },
  'copilot': { maxRecentMessages: 10, maxTokens: 8000, summaryThreshold: 20 },
  'cursor-agent': { maxRecentMessages: 12, maxTokens: 10000, summaryThreshold: 20 },
  'default': { maxRecentMessages: 10, maxTokens: 8000, summaryThreshold: 20 }
};

/**
 * Provider-specific system prompts
 * Ollama와 같은 로컬 모델은 명확한 지시가 필요
 */
export const AI_SYSTEM_PROMPTS: Record<string, string> = {
  'ollama': `You are a helpful AI assistant. When given a task or question:
1. Understand the request clearly
2. Provide a direct, helpful response
3. Use code blocks for code, bullet points for lists
4. Be concise and stay focused on the task
5. Respond in the same language as the user`,
  'codex': `You are a code assistant. Provide clear, working code solutions with brief explanations.`,
  'default': ''
};

/**
 * NCO forbidden characters that trigger validation errors
 * These are shell metacharacters blocked by NCO's security policy
 */
const NCO_FORBIDDEN_CHARS = /[|;<>&$`()\\]/g;
const NCO_FORBIDDEN_SEQUENCES = /--/g;

/**
 * Sanitize text for NCO API submission
 * Replaces forbidden shell metacharacters with safe alternatives
 * MUST be applied to ALL content sent to NCO including conversation context
 */
export function sanitizeForNCO(text: string): string {
  if (!text) return text;

  return text
    // Replace dangerous shell metacharacters
    .replace(/\|/g, '·')      // pipe -> middle dot
    .replace(/</g, '‹')       // less than -> single left angle
    .replace(/>/g, '›')       // greater than -> single right angle
    .replace(/\\/g, '/')      // backslash -> forward slash
    .replace(/;/g, ',')       // semicolon -> comma
    .replace(/&/g, ' and ')   // ampersand -> word "and"
    .replace(/\$/g, '')       // dollar sign -> remove
    .replace(/`/g, "'")       // backtick -> single quote
    .replace(/[()]/g, '')     // parentheses -> remove
    .replace(/--/g, '-')      // double dash -> single dash
    .replace(/\n/g, ' . ')    // newline -> period separator
    .replace(/\r/g, ' ')      // carriage return -> space
    .replace(/\s+/g, ' ')     // multiple spaces -> single space
    .trim();
}

/**
 * Check if text contains NCO forbidden characters
 */
export function hasNCOForbiddenChars(text: string): boolean {
  if (!text) return false;
  return NCO_FORBIDDEN_CHARS.test(text) ||
         NCO_FORBIDDEN_SEQUENCES.test(text) ||
         text.includes('\n') ||
         text.includes('\r');
}

/**
 * Estimate token count (approximate: 1 token ≈ 4 chars for English, 2 chars for Korean)
 */
export function estimateTokens(text: string): number {
  // Check for Korean/CJK characters
  const cjkPattern = /[\u3000-\u9fff\uac00-\ud7af]/g;
  const cjkMatches = text.match(cjkPattern);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkCount = text.length - cjkCount;

  // CJK: ~2 chars per token, Non-CJK: ~4 chars per token
  return Math.ceil(cjkCount / 2) + Math.ceil(nonCjkCount / 4);
}

/**
 * Format messages for context inclusion
 */
export function formatMessagesForContext(messages: ChatMessage[]): string {
  return messages.map(msg => {
    const role = msg.role === 'user' ? 'User' : (msg.ai || 'Assistant');
    return `[${role}]: ${msg.content}`;
  }).join('\n\n');
}

/**
 * Create a summary of older messages (simple extractive approach)
 * For production, consider using AI to generate summaries
 */
export function summarizeMessages(messages: ChatMessage[]): string {
  if (messages.length === 0) return '';

  // Extract key points: first message, any questions, any code blocks
  const keyPoints: string[] = [];

  // Always include first message as topic context
  if (messages.length > 0) {
    const first = messages[0];
    const preview = first.content.slice(0, 200) + (first.content.length > 200 ? '...' : '');
    keyPoints.push(`Topic: ${preview}`);
  }

  // Count turns and extract key info
  const userCount = messages.filter(m => m.role === 'user').length;
  const assistantCount = messages.filter(m => m.role === 'assistant').length;
  keyPoints.push(`Previous conversation: ${userCount} user messages, ${assistantCount} AI responses`);

  // Extract any mentioned file paths or code references
  const filePatterns = messages.map(m => m.content.match(/(?:\/[\w\-./]+\.\w+|`[^`]+`)/g)).flat().filter(Boolean);
  if (filePatterns.length > 0) {
    const uniqueFiles = [...new Set(filePatterns)].slice(0, 5);
    keyPoints.push(`Referenced: ${uniqueFiles.join(', ')}`);
  }

  return `[Previous Context Summary]\n${keyPoints.join('\n')}`;
}

/**
 * Build context window with sliding window strategy
 */
export function buildContextWindow(
  messages: ChatMessage[],
  workspacePath?: string,
  selectedFile?: string,
  aiProvider: string = 'default'
): ContextWindow {
  const config = AI_CONTEXT_CONFIGS[aiProvider] || AI_CONTEXT_CONFIGS.default;

  // Build system prompt with provider-specific instructions
  const systemParts: string[] = [];

  // Add provider-specific system prompt (Fix: Ollama 등 로컬 모델 지원)
  const providerPrompt = AI_SYSTEM_PROMPTS[aiProvider] || AI_SYSTEM_PROMPTS.default;
  if (providerPrompt) {
    systemParts.push(providerPrompt);
  }

  if (workspacePath) {
    systemParts.push(`Current workspace: ${workspacePath}`);
  }
  if (selectedFile) {
    systemParts.push(`Selected file: ${selectedFile}`);
  }
  const systemPrompt = systemParts.length > 0
    ? systemParts.join('\n\n')
    : '';

  // Split messages into recent and older
  const recentMessages = messages.slice(-config.maxRecentMessages);
  const olderMessages = messages.slice(0, -config.maxRecentMessages);

  // Generate summary if needed
  let summary: string | undefined;
  if (olderMessages.length >= config.summaryThreshold) {
    summary = summarizeMessages(olderMessages);
  } else if (olderMessages.length > 0) {
    // Include older messages in summary format
    summary = formatMessagesForContext(olderMessages.slice(-5)); // Last 5 of older
  }

  // Estimate tokens
  const systemTokens = estimateTokens(systemPrompt);
  const summaryTokens = summary ? estimateTokens(summary) : 0;
  const recentTokens = recentMessages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  const estimatedTokens = systemTokens + summaryTokens + recentTokens;

  return {
    systemPrompt,
    recentMessages,
    summary,
    estimatedTokens
  };
}

/**
 * Build the full prompt with context for AI request
 */
export function buildPromptWithContext(
  userMessage: string,
  messages: ChatMessage[],
  workspacePath?: string,
  selectedFile?: string,
  aiProvider: string = 'default'
): string {
  const context = buildContextWindow(messages, workspacePath, selectedFile, aiProvider);

  const parts: string[] = [];

  // System context (workspace, file)
  if (context.systemPrompt) {
    parts.push(context.systemPrompt);
  }

  // Previous conversation summary
  if (context.summary) {
    parts.push(context.summary);
  }

  // Recent conversation history
  if (context.recentMessages.length > 0) {
    parts.push('[Recent Conversation]');
    parts.push(formatMessagesForContext(context.recentMessages));
  }

  // Current user message
  parts.push(`[Current Request]\n${userMessage}`);

  return parts.join('\n\n');
}

/**
 * Check if context needs compression
 */
export function needsCompression(
  messages: ChatMessage[],
  aiProvider: string = 'default'
): boolean {
  const config = AI_CONTEXT_CONFIGS[aiProvider] || AI_CONTEXT_CONFIGS.default;
  const totalTokens = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  return totalTokens > config.maxTokens * 0.8; // 80% threshold
}

/**
 * Get context stats for UI display
 */
export function getContextStats(
  messages: ChatMessage[],
  aiProvider: string = 'default'
): { tokenCount: number; maxTokens: number; percentage: number; needsCompression: boolean } {
  const config = AI_CONTEXT_CONFIGS[aiProvider] || AI_CONTEXT_CONFIGS.default;
  const tokenCount = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  const percentage = Math.round((tokenCount / config.maxTokens) * 100);

  return {
    tokenCount,
    maxTokens: config.maxTokens,
    percentage: Math.min(percentage, 100),
    needsCompression: needsCompression(messages, aiProvider)
  };
}

/**
 * Compression result type
 */
export interface CompressionResult {
  compressedMessages: ChatMessage[];
  summary: ChatMessage;
  originalCount: number;
  compressedCount: number;
  tokensSaved: number;
  compressionRatio: number;
}

/**
 * Compress messages - keeps recent messages and summarizes older ones
 * Returns compressed message array with a summary message replacing older messages
 */
export function compressMessages(
  messages: ChatMessage[],
  aiProvider: string = 'default',
  keepRecentCount?: number
): CompressionResult {
  const config = AI_CONTEXT_CONFIGS[aiProvider] || AI_CONTEXT_CONFIGS.default;
  const recentCount = keepRecentCount ?? Math.min(config.maxRecentMessages, 5);

  if (messages.length <= recentCount) {
    // Nothing to compress
    return {
      compressedMessages: messages,
      summary: { id: '', role: 'system', content: '', timestamp: 0 },
      originalCount: messages.length,
      compressedCount: messages.length,
      tokensSaved: 0,
      compressionRatio: 1
    };
  }

  const originalTokens = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  // Split into older (to compress) and recent (to keep)
  const olderMessages = messages.slice(0, -recentCount);
  const recentMessages = messages.slice(-recentCount);

  // Create detailed summary of older messages
  const summaryContent = createDetailedSummary(olderMessages);

  // Create summary message
  const summaryMessage: ChatMessage = {
    id: `summary_${Date.now()}`,
    role: 'system',
    content: summaryContent,
    timestamp: olderMessages[0]?.timestamp || Date.now()
  };

  // Combine summary + recent
  const compressedMessages = [summaryMessage, ...recentMessages];
  const compressedTokens = compressedMessages.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  return {
    compressedMessages,
    summary: summaryMessage,
    originalCount: messages.length,
    compressedCount: compressedMessages.length,
    tokensSaved: originalTokens - compressedTokens,
    compressionRatio: compressedTokens / originalTokens
  };
}

/**
 * Create detailed summary from messages (extractive summarization)
 */
function createDetailedSummary(messages: ChatMessage[]): string {
  if (messages.length === 0) return '';

  const parts: string[] = ['[Compressed Context - Previous Conversation]'];

  // Topic/First exchange
  const firstUser = messages.find(m => m.role === 'user');
  if (firstUser) {
    const preview = firstUser.content.slice(0, 300);
    parts.push(`Initial topic: ${preview}${firstUser.content.length > 300 ? '...' : ''}`);
  }

  // Count statistics
  const userMsgs = messages.filter(m => m.role === 'user');
  const aiMsgs = messages.filter(m => m.role === 'assistant');
  parts.push(`Conversation: ${userMsgs.length} questions, ${aiMsgs.length} responses`);

  // Extract key topics/keywords from user messages
  const keywords = extractKeywords(userMsgs.map(m => m.content).join(' '));
  if (keywords.length > 0) {
    parts.push(`Topics discussed: ${keywords.slice(0, 10).join(', ')}`);
  }

  // Extract file references
  const fileRefs = extractFileReferences(messages);
  if (fileRefs.length > 0) {
    parts.push(`Files mentioned: ${fileRefs.slice(0, 8).join(', ')}`);
  }

  // Extract code-related keywords
  const codeKeywords = extractCodeKeywords(messages);
  if (codeKeywords.length > 0) {
    parts.push(`Code context: ${codeKeywords.slice(0, 8).join(', ')}`);
  }

  // Last few exchanges summary (keep more context)
  const lastExchanges = messages.slice(-4);
  if (lastExchanges.length > 0) {
    parts.push('Last exchanges before compression:');
    lastExchanges.forEach(m => {
      const role = m.role === 'user' ? 'User' : 'AI';
      const preview = m.content.slice(0, 150);
      parts.push(`- ${role}: ${preview}${m.content.length > 150 ? '...' : ''}`);
    });
  }

  return parts.join('\n');
}

/**
 * Extract keywords from text
 */
function extractKeywords(text: string): string[] {
  // Remove code blocks
  const cleanText = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]+`/g, '');

  // Extract meaningful words (3+ chars, not common words)
  const commonWords = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had',
    'her', 'was', 'one', 'our', 'out', 'has', 'have', 'been', 'would', 'could',
    'this', 'that', 'with', 'from', 'they', 'what', 'which', 'their', 'will',
    'about', 'there', 'these', 'those', 'then', 'than', 'them', 'into', 'some'
  ]);

  const words = cleanText.toLowerCase()
    .replace(/[^a-zA-Z가-힣\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !commonWords.has(w));

  // Count frequency
  const freq: Record<string, number> = {};
  words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

  // Sort by frequency and return top keywords
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, 15);
}

/**
 * Extract file references from messages
 */
function extractFileReferences(messages: ChatMessage[]): string[] {
  const filePattern = /(?:\/[\w\-./]+\.\w+)|(?:[a-zA-Z]:\\[\w\-\\./]+\.\w+)|(?:\w+\.\w{2,4})/g;
  const refs: string[] = [];

  messages.forEach(m => {
    const matches = m.content.match(filePattern);
    if (matches) refs.push(...matches);
  });

  return [...new Set(refs)];
}

/**
 * Extract code-related keywords
 */
function extractCodeKeywords(messages: ChatMessage[]): string[] {
  const codePatterns = [
    /function\s+(\w+)/g,
    /class\s+(\w+)/g,
    /const\s+(\w+)/g,
    /interface\s+(\w+)/g,
    /type\s+(\w+)/g,
    /export\s+(?:default\s+)?(\w+)/g,
    /import\s+.*from\s+['"]([^'"]+)['"]/g,
    /\b(useState|useEffect|useCallback|useMemo|useRef)\b/g
  ];

  const keywords: string[] = [];
  const text = messages.map(m => m.content).join('\n');

  codePatterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[1]) keywords.push(match[1]);
    }
  });

  return [...new Set(keywords)];
}

/**
 * Auto-compress if needed (returns original if compression not needed)
 */
export function autoCompress(
  messages: ChatMessage[],
  aiProvider: string = 'default'
): { messages: ChatMessage[]; wasCompressed: boolean; result?: CompressionResult } {
  if (!needsCompression(messages, aiProvider)) {
    return { messages, wasCompressed: false };
  }

  const result = compressMessages(messages, aiProvider);
  return {
    messages: result.compressedMessages,
    wasCompressed: true,
    result
  };
}
