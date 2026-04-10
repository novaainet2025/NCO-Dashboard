/**
 * Session Context Builder
 *
 * 다중 세션의 내용을 통합하여 새 토론의 컨텍스트로 사용할 수 있게 빌드
 */

import { chatSessionManager, type ChatSession, type SessionListItem } from './chat-session-manager';
import type { ChatMessage } from '../types/chat';

// ============================================================================
// Types
// ============================================================================

export type ContextMode = 'full' | 'summary' | 'lastN';

export interface MergeSessionsOptions {
  sessionIds: string[];
  contextMode: ContextMode;
  lastNCount?: number;  // lastN 모드에서 사용할 메시지 수 (기본: 10)
  maxTokens?: number;   // 최대 토큰 제한 (기본: 50000)
}

export interface MergedContext {
  text: string;
  sessions: SessionSummary[];
  totalMessages: number;
  estimatedTokens: number;
}

export interface SessionSummary {
  id: string;
  title: string;
  mode: string;
  messageCount: number;
  includedMessages: number;
  excerpt: string;
}

// ============================================================================
// Context Builder Functions
// ============================================================================

/**
 * 다중 세션에서 통합 컨텍스트 빌드
 */
export async function buildMergedContext(options: MergeSessionsOptions): Promise<MergedContext> {
  const { sessionIds, contextMode, lastNCount = 10, maxTokens = 50000 } = options;

  const sessions: SessionSummary[] = [];
  const contextParts: string[] = [];
  let totalMessages = 0;
  let estimatedTokens = 0;

  // 각 세션 처리
  for (const sessionId of sessionIds) {
    const session = chatSessionManager.getSession(sessionId);
    if (!session) continue;

    const { text, includedMessages } = processSession(session, contextMode, lastNCount);
    const tokens = estimateTokens(text);

    // 토큰 제한 확인
    if (estimatedTokens + tokens > maxTokens) {
      // 요약으로 전환하여 추가
      const summaryText = generateSessionSummary(session);
      const summaryTokens = estimateTokens(summaryText);

      if (estimatedTokens + summaryTokens <= maxTokens) {
        contextParts.push(formatSessionContext(session, summaryText, 'summary'));
        sessions.push({
          id: session.id,
          title: session.title,
          mode: session.mode,
          messageCount: session.messages.length,
          includedMessages: 0,
          excerpt: summaryText.slice(0, 100) + '...',
        });
        estimatedTokens += summaryTokens;
      }
    } else {
      contextParts.push(formatSessionContext(session, text, contextMode));
      sessions.push({
        id: session.id,
        title: session.title,
        mode: session.mode,
        messageCount: session.messages.length,
        includedMessages,
        excerpt: text.slice(0, 100) + '...',
      });
      totalMessages += includedMessages;
      estimatedTokens += tokens;
    }
  }

  const mergedText = buildFinalContext(contextParts, sessions.length);

  return {
    text: mergedText,
    sessions,
    totalMessages,
    estimatedTokens,
  };
}

/**
 * 세션 목록 정보 가져오기 (미리보기용)
 */
export function getSessionsForMerge(sessionIds: string[]): SessionListItem[] {
  return sessionIds
    .map(id => {
      const session = chatSessionManager.getSession(id);
      if (!session) return null;
      return {
        id: session.id,
        title: session.title,
        mode: session.mode,
        lastMessage: session.messages[session.messages.length - 1]?.content.slice(0, 100),
        lastActivity: session.stats.lastActivity,
        messageCount: session.stats.messageCount,
        isPinned: session.isPinned,
        isArchived: session.isArchived,
        primaryAI: session.primaryAI,
      } as SessionListItem;
    })
    .filter((s): s is SessionListItem => s !== null);
}

/**
 * 다중 세션의 메시지들 로드
 */
export function loadSessionMessages(sessionIds: string[]): Map<string, ChatMessage[]> {
  const messagesMap = new Map<string, ChatMessage[]>();

  for (const sessionId of sessionIds) {
    const session = chatSessionManager.getSession(sessionId);
    if (session) {
      messagesMap.set(sessionId, session.messages);
    }
  }

  return messagesMap;
}

// ============================================================================
// Private Helpers
// ============================================================================

function processSession(
  session: ChatSession,
  mode: ContextMode,
  lastNCount: number
): { text: string; includedMessages: number } {
  const messages = session.messages;

  switch (mode) {
    case 'full':
      return {
        text: formatMessages(messages),
        includedMessages: messages.length,
      };

    case 'summary':
      return {
        text: generateSessionSummary(session),
        includedMessages: 0,
      };

    case 'lastN':
      const lastMessages = messages.slice(-lastNCount);
      return {
        text: formatMessages(lastMessages),
        includedMessages: lastMessages.length,
      };

    default:
      return { text: '', includedMessages: 0 };
  }
}

function formatMessages(messages: ChatMessage[]): string {
  return messages
    .map((m) => {
      const role = m.role === 'user' ? 'User' : 'AI';
      const aiName = m.ai ? ` (${m.ai})` : '';
      return `[${role}${aiName}]: ${m.content}`;
    })
    .join('\n\n');
}

function generateSessionSummary(session: ChatSession): string {
  const { messages, mode, title } = session;

  if (messages.length === 0) {
    return `빈 세션: ${title}`;
  }

  // 주요 주제 추출
  const userMessages = messages.filter((m) => m.role === 'user');
  const topics = userMessages.slice(0, 5).map((m) => {
    const content = m.content.slice(0, 80);
    return content.length < m.content.length ? content + '...' : content;
  });

  // AI 참여자
  const aiProviders = [...new Set(messages.filter((m) => m.ai).map((m) => m.ai))];

  const modeLabel = {
    individual: '개별 대화',
    parallel: '병렬 토론',
    discussion: '토론',
    agent: '에이전트',
  }[mode] || mode;

  const summary = [
    `세션: ${title}`,
    `모드: ${modeLabel}`,
    `메시지 수: ${messages.length}`,
    aiProviders.length > 0 ? `참여 AI: ${aiProviders.join(', ')}` : null,
    `주요 주제:`,
    ...topics.map((t, i) => `  ${i + 1}. ${t}`),
  ]
    .filter(Boolean)
    .join('\n');

  return summary;
}

function formatSessionContext(session: ChatSession, text: string, mode: ContextMode): string {
  const modeLabel = {
    full: '전체 대화',
    summary: '요약',
    lastN: '최근 대화',
  }[mode];

  return `
=== 세션: ${session.title} (${modeLabel}) ===
모드: ${session.mode} | 메시지: ${session.messages.length}개

${text}
`.trim();
}

function buildFinalContext(parts: string[], sessionCount: number): string {
  const header = `
# 통합 컨텍스트
총 ${sessionCount}개 세션의 내용을 포함합니다.
이 내용을 참고하여 새로운 토론을 진행해주세요.

---
`.trim();

  return [header, ...parts].join('\n\n---\n\n');
}

function estimateTokens(text: string): number {
  // 대략적인 토큰 추정 (한국어 2자, 영어 4자당 1토큰)
  const koreanChars = (text.match(/[가-힣]/g) || []).length;
  const otherChars = text.length - koreanChars;
  return Math.ceil(koreanChars / 2 + otherChars / 4);
}

// ============================================================================
// Export Types
// ============================================================================

export type { ChatSession, SessionListItem };
