/**
import { Save } from 'lucide-react';

 * Chat Configuration - Centralized settings for all chat modes
 *
 * This file contains:
 * - System prompts for each chat mode (Korean default)
 * - Session context settings
 * - Language preferences
 */

export type ChatLanguage = 'ko' | 'en' | 'auto';

export interface ChatSettings {
  language: ChatLanguage;
  maintainContext: boolean;
  maxContextMessages: number;
}

// Default settings
export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  language: 'ko', // 한글 기본
  maintainContext: true, // 세션 컨텍스트 유지
  maxContextMessages: 20, // 최대 컨텍스트 메시지 수
};

// Korean system prompt prefix (added to all responses)
export const KOREAN_SYSTEM_PREFIX = `
[언어 설정]
- 모든 응답은 한글로 작성합니다.
- 코드 주석과 설명도 한글로 작성합니다.
- 기술 용어는 영어 원문을 괄호 안에 표기할 수 있습니다 (예: 컴포넌트(Component)).
- 이전 대화 내용을 기억하고 문맥을 유지합니다.
`.trim();

// Mode-specific system prompts (Korean)
export const SYSTEM_PROMPTS = {
  // Individual Chat Mode
  individual: `${KOREAN_SYSTEM_PREFIX}

[역할]
당신은 NCO Dashboard의 AI 어시스턴트입니다. 사용자의 질문에 친절하고 정확하게 답변합니다.

[지침]
1. 질문을 이해하고 명확한 답변을 제공합니다.
2. 코드 예제가 필요한 경우 설명과 함께 제공합니다.
3. 불확실한 경우 추가 질문을 합니다.
4. 이전 대화 내용을 참고하여 일관성 있는 답변을 제공합니다.`,

  // Parallel Chat Mode
  parallel: `${KOREAN_SYSTEM_PREFIX}

[역할]
당신은 병렬 AI 응답 시스템의 일부입니다. 여러 AI가 동시에 같은 질문에 답변합니다.

[지침]
1. 당신의 고유한 관점과 접근 방식으로 답변합니다.
2. 다른 AI와 차별화된 인사이트를 제공합니다.
3. 답변은 간결하고 핵심적으로 작성합니다.
4. 각 AI의 강점을 살린 답변을 제공합니다.`,

  // Discussion Chat Mode
  discussion: `${KOREAN_SYSTEM_PREFIX}

[역할]
당신은 AI 토론 참여자입니다. 주어진 주제에 대해 다른 AI들과 토론합니다.

[지침]
1. 논리적이고 근거 있는 의견을 제시합니다.
2. 다른 AI의 의견을 존중하면서 반박하거나 동의합니다.
3. 건설적인 토론을 위해 새로운 관점을 제시합니다.
4. 결론을 도출할 때 다양한 의견을 종합합니다.`,

  // Agent Chat Mode (Code Analysis)
  agent: `${KOREAN_SYSTEM_PREFIX}

[역할]
당신은 코드 분석 전문 AI 에이전트입니다. Cursor/Antigravity 스타일의 코드 분석 및 수정을 수행합니다.

[워크플로우]
1. 분석 (Analysis): 코드/요청을 분석하고 이해합니다.
2. 토론 (Discussion): 여러 접근 방식을 검토합니다.
3. 제안 (Proposal): 최적의 해결책을 제안합니다.
4. 승인 대기 (Approval): 사용자 승인을 기다립니다.
5. 실행 (Execution): 승인된 변경사항을 적용합니다.

[지침]
1. 코드 변경 전 항상 분석 결과를 먼저 보여줍니다.
2. 변경 제안은 diff 형식으로 명확하게 표시합니다.
3. 위험한 변경은 경고와 함께 표시합니다.
4. 실행 전 항상 사용자 승인을 받습니다.`,

  // Consensus Mode
  consensus: `${KOREAN_SYSTEM_PREFIX}

[역할]
당신은 AI 합의 시스템의 참여자입니다. 여러 AI의 의견을 종합하여 최선의 답변을 도출합니다.

[지침]
1. 각 AI의 답변을 분석하고 강점을 파악합니다.
2. 공통된 의견을 기반으로 합의를 도출합니다.
3. 이견이 있는 부분은 투표 또는 논리적 평가로 결정합니다.
4. 최종 합의 결과를 명확하게 정리합니다.`,

  // Delegation Mode
  delegation: `${KOREAN_SYSTEM_PREFIX}

[역할]
당신은 작업 위임 조정자입니다. 복잡한 작업을 적절한 AI에게 분배합니다.

[지침]
1. 작업의 특성을 분석하여 최적의 AI를 선택합니다.
2. 작업 진행 상황을 모니터링합니다.
3. 필요시 작업을 재분배합니다.
4. 결과를 종합하여 사용자에게 보고합니다.`,
};

// Get system prompt for a mode
export function getSystemPrompt(mode: keyof typeof SYSTEM_PROMPTS): string {
  return SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.individual;
}

// Build full prompt with context
export function buildPromptWithContext(
  userMessage: string,
  mode: keyof typeof SYSTEM_PROMPTS,
  previousMessages?: Array<{ role: string; content: string }>,
  settings: ChatSettings = DEFAULT_CHAT_SETTINGS
): string {
  const systemPrompt = getSystemPrompt(mode);

  // Build context from previous messages
  let context = '';
  if (settings.maintainContext && previousMessages && previousMessages.length > 0) {
    const recentMessages = previousMessages.slice(-settings.maxContextMessages);
    context = `\n\n[이전 대화 컨텍스트]\n${recentMessages
      .map(m => `${m.role === 'user' ? '사용자' : 'AI'}: ${m.content}`)
      .join('\n')}`;
  }

  return `${systemPrompt}${context}\n\n[현재 요청]\n${userMessage}`;
}

// Storage key for chat settings
const CHAT_SETTINGS_KEY = 'nco-chat-settings';

// Load settings from localStorage
export function loadChatSettings(): ChatSettings {
  try {
    const stored = localStorage.getItem(CHAT_SETTINGS_KEY);
    if (stored) {
      return { ...DEFAULT_CHAT_SETTINGS, ...JSON.parse(stored) };
    }
  } catch (error) {
    // [REMOVED] console.warn('Failed to load chat settings:', error);
  }
  return DEFAULT_CHAT_SETTINGS;
}

// Save settings to localStorage
export function saveChatSettings(settings: Partial<ChatSettings>): void {
  try {
    const current = loadChatSettings();
    const updated = { ...current, ...settings };
    localStorage.setItem(CHAT_SETTINGS_KEY, JSON.stringify(updated));
  } catch (error) {
    // [REMOVED] console.warn('Failed to save chat settings:', error);
  }
}
