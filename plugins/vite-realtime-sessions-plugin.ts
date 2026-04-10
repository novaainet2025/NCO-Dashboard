/**
 * vite-realtime-sessions-plugin.ts - NCO Realtime Sessions Plugin
 *
 * Provides REST API endpoints and SSE streaming for realtime discussion sessions.
 * Uses Server-Sent Events (SSE) instead of WebSocket to avoid Vite HMR conflicts.
 *
 * AI Commander Hierarchy:
 * - Primary Commander: Claude-Code (Intelligence: 95)
 * - Deputy Commander: OpenCode (Intelligence: 90)
 *
 * Commander responsibilities:
 * - Maintain context across discussions
 * - Control discussion flow and direction
 * - Ensure AIs stay on topic
 * - Aggregate and summarize conclusions
 *
 * Endpoints:
 * - GET /api/realtime/sessions - List all sessions
 * - GET /api/realtime/sessions/:id - Get session details
 * - GET /api/realtime/sessions/:id/messages - Get session messages
 * - GET /api/realtime/sessions/:id/quality - Get discussion quality metrics
 * - GET /api/realtime/stream - SSE stream for real-time updates
 * - POST /api/realtime/start-demo - Start demo AI discussion
 * - GET /api/ai-providers/usage-stats - Get AI provider usage statistics
 * - GET /api/realtime/commander - Get commander status
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { ServerResponse, IncomingMessage } from 'http';
import * as http from 'http';
import * as path from 'path';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';

// ============================================================================
// AI Commander System
// ============================================================================

interface CommanderState {
  primaryCommander: string;
  deputyCommander: string;
  primaryStatus: 'active' | 'standby' | 'unavailable' | 'rate_limited';
  deputyStatus: 'active' | 'standby' | 'unavailable' | 'rate_limited';
  activeCommander: string;
  context: {
    sessionId: string;
    topic: string;
    keyPoints: string[];
    agreements: string[];
    disagreements: string[];
    currentFocus: string;
    messageCount: number;
  } | null;
}

// AI Intelligence Ranking (from constants.ts)
const AI_INTELLIGENCE_RANKING: Record<string, number> = {
  'claude-code': 95,  // Primary Commander
  'opencode': 90,     // Deputy Commander
  'gemini': 85,
  'gemini-api': 85,
  'codex': 75,
  'aider': 82,
  'cursor-agent': 78,
  'copilot': 75,
  'ollama': 70,
};

// Allowed AI provider names for validation
const ALLOWED_AI_PROVIDERS = new Set(Object.keys(AI_INTELLIGENCE_RANKING));

/**
 * Validate that participant names are valid AI providers
 * @param participants Array of participant names
 * @returns Object with valid flag and filtered valid participants
 */
function validateParticipants(participants: unknown): { valid: boolean; participants: string[]; invalid: string[] } {
  if (!Array.isArray(participants)) {
    return { valid: false, participants: [], invalid: [] };
  }

  const validParticipants: string[] = [];
  const invalidParticipants: string[] = [];

  for (const p of participants) {
    if (typeof p === 'string' && ALLOWED_AI_PROVIDERS.has(p)) {
      validParticipants.push(p);
    } else if (typeof p === 'string') {
      invalidParticipants.push(p);
    }
  }

  return {
    valid: validParticipants.length > 0,
    participants: validParticipants,
    invalid: invalidParticipants,
  };
}

const AI_DISPLAY_NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  'opencode': 'OpenCode (75+ LLMs)',
  'gemini': 'Gemini',
  'gemini-api': 'Gemini API',
  'codex': 'OpenAI Codex',
  'aider': 'Aider',
  'cursor-agent': 'Cursor Agent',
  'copilot': 'GitHub Copilot',
  'ollama': 'Ollama',
};

// Mode inference from topic (v2.1: Match collaboration modes)
type CollaborationMode = 'discussion' | 'parallel' | 'consensus' | 'delegation' | 'collaboration';

function inferModeFromTopic(topic: string, storedMode?: string): CollaborationMode {
  // If stored mode is valid and not default 'discussion', use it
  if (storedMode && storedMode !== 'discussion' && ['parallel', 'consensus', 'delegation', 'collaboration'].includes(storedMode)) {
    return storedMode as CollaborationMode;
  }

  // Infer from topic keywords
  const lowerTopic = topic.toLowerCase();
  if (lowerTopic.includes('합의') || lowerTopic.includes('consensus')) return 'consensus';
  if (lowerTopic.includes('병렬') || lowerTopic.includes('parallel')) return 'parallel';
  if (lowerTopic.includes('위임') || lowerTopic.includes('delegation') || lowerTopic.includes('지휘관 위임')) return 'delegation';
  if (lowerTopic.includes('협업') || lowerTopic.includes('collaboration')) return 'collaboration';

  // Default to discussion
  return 'discussion';
}

// Commander State (singleton)
const commanderState: CommanderState = {
  primaryCommander: 'claude-code',
  deputyCommander: 'opencode',
  primaryStatus: 'standby',
  deputyStatus: 'standby',
  activeCommander: 'claude-code',
  context: null,
};

function getActiveCommander(): string {
  if (commanderState.primaryStatus === 'active' || commanderState.primaryStatus === 'standby') {
    return commanderState.primaryCommander;
  }
  if (commanderState.deputyStatus === 'active' || commanderState.deputyStatus === 'standby') {
    return commanderState.deputyCommander;
  }
  return commanderState.primaryCommander;
}

function clearCommanderContext() {
  commanderState.context = null;
  commanderState.primaryStatus = 'standby';
  commanderState.deputyStatus = 'standby';
  commanderState.activeCommander = commanderState.primaryCommander;
}

function initializeCommanderContext(sessionId: string, topic: string) {
  // Clear previous context before initializing new one
  clearCommanderContext();

  commanderState.context = {
    sessionId,
    topic,
    keyPoints: [],
    agreements: [],
    disagreements: [],
    currentFocus: topic,
    messageCount: 0,
  };
  commanderState.primaryStatus = 'active';
  commanderState.activeCommander = getActiveCommander();
}

function updateCommanderContext(ai: string, content: string) {
  if (!commanderState.context) return;

  commanderState.context.messageCount++;

  const displayName = AI_DISPLAY_NAMES[ai] || ai;

  // Extract key points - improved: look for structured markers first
  const keyPointPatterns = [
    /\*\*(.+?)\*\*/g,                    // Bold text (markdown)
    /(?:^|\n)\d+\.\s+(.+?)(?:\n|$)/g,    // Numbered lists
    /(?:^|\n)-\s+(.+?)(?:\n|$)/g,        // Bullet points
    /(?:원인|가설|결론|해결|수정|문제)[:：]\s*(.+?)(?:\n|$)/g, // Key labels
  ];

  let extractedPoints: string[] = [];
  for (const pattern of keyPointPatterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const point = match[1].trim();
      if (point.length > 15 && point.length < 200) {
        extractedPoints.push(point);
      }
    }
  }

  // Fallback: first meaningful sentence
  if (extractedPoints.length === 0) {
    const sentences = content.split(/[.!?\n]+/).filter(s => s.trim().length > 20);
    if (sentences.length > 0) {
      extractedPoints.push(sentences[0].trim().slice(0, 150));
    }
  }

  // Add top 3 key points per message
  for (const point of extractedPoints.slice(0, 3)) {
    const keyPoint = `[${displayName}] ${point}`;
    if (!commanderState.context.keyPoints.some(kp => kp.includes(point.slice(0, 30)))) {
      commanderState.context.keyPoints.push(keyPoint);
      if (commanderState.context.keyPoints.length > 20) {
        commanderState.context.keyPoints.shift();
      }
    }
  }

  // Update current focus based on recent content
  const focusTerms = content.match(/(?:문제|원인|해결|수정|파일|함수|설정|환경|메모리|성능|버그|오류)[\w가-힣]*/g);
  if (focusTerms && focusTerms.length > 0) {
    commanderState.context.currentFocus = focusTerms.slice(0, 3).join(', ');
  }

  // Detect agreements/disagreements - improved with nuance
  const lower = content.toLowerCase();
  if (content.includes('동의') || lower.includes('agree') || content.includes('맞습니다') || content.includes('동감')) {
    if (!commanderState.context.agreements.includes(displayName)) {
      commanderState.context.agreements.push(displayName);
    }
  }
  if (content.includes('반대') || content.includes('다른 의견') || lower.includes('disagree') ||
      content.includes('그렇지 않') || content.includes('아닙니다') || content.includes('반론')) {
    if (!commanderState.context.disagreements.includes(displayName)) {
      commanderState.context.disagreements.push(displayName);
    }
  }
}

async function getCommanderDirective(type: 'guide' | 'redirect' | 'summarize' | 'conclude', round: number): Promise<string> {
  const commander = getActiveCommander();
  const ctx = commanderState.context;

  if (!ctx) return '';

  let prompt = '';

  switch (type) {
    case 'guide':
      prompt = `[지휘관 ${AI_DISPLAY_NAMES[commander]}] 토론을 진행합니다.

주제: ${ctx.topic}
현재 라운드: ${round}
주요 포인트: ${ctx.keyPoints.slice(-3).join('; ')}

다음 발언자에게 가이드라인을 제공하세요.`;
      break;

    case 'redirect':
      prompt = `[지휘관 ${AI_DISPLAY_NAMES[commander]}] 토론 방향 조정이 필요합니다.

원래 주제: ${ctx.topic}
현재 초점: ${ctx.currentFocus}

논의를 원래 주제로 되돌려주세요.`;
      break;

    case 'summarize':
      prompt = `[지휘관 ${AI_DISPLAY_NAMES[commander]}] 라운드 ${round} 요약을 작성하세요.

주제: ${ctx.topic}
주요 포인트: ${ctx.keyPoints.join('\n')}
합의 AI: ${ctx.agreements.join(', ') || '없음'}
이견 AI: ${ctx.disagreements.join(', ') || '없음'}

간결하게 요약하세요.`;
      break;

    case 'conclude': {
      const codeKeywords = /\b(bug|fix|error|crash|refactor|implement|deploy|migration|파일|함수|코드|수정|디버그|오류)\b/i;
      const isCodeTopic = codeKeywords.test(ctx.topic);
      const keyPointsText = ctx.keyPoints.length > 0
        ? ctx.keyPoints.map(p => `- ${p}`).join('\n')
        : '- (논의 포인트 자동 추출 실패 - 아래 토론 내용을 기반으로 직접 요약하세요)';

      if (isCodeTopic) {
        prompt = `[지휘관 ${AI_DISPLAY_NAMES[commander]}] 이 토론의 최종 결론을 작성하세요.

**핵심 원칙:** 토론 주제의 범위 안에서만 결론을 도출하세요.

**토론 정보:**
- 주제: ${ctx.topic}
- 총 메시지 수: ${ctx.messageCount}
- 주요 논의 포인트:
${keyPointsText}
- 합의 AI: ${ctx.agreements.join(', ') || '없음'}
- 이견 AI: ${ctx.disagreements.join(', ') || '없음'}

**결론 구조:**
### 1. 근본 원인
### 2. 해결 방안 비교표
### 3. 최선의 선택 (추천 방안 + 수정 대상 파일)
### 4. 실행 계획 (P0/P1/P2)
### 5. 미합의 사항
### 6. 검증 방법

**금지:** 토론 범위를 벗어난 제안 금지. 실제 토론 내용에 없는 내용 금지.`;
      } else {
        prompt = `[지휘관 ${AI_DISPLAY_NAMES[commander]}] 이 토론의 최종 결론을 작성하세요.

**핵심 원칙:** 주제에 대해 직접 답변하는 결론을 작성하세요. 메타 분석(AI 한계 등)은 금지합니다.

**토론 정보:**
- 주제: ${ctx.topic}
- 총 메시지 수: ${ctx.messageCount}
- 주요 논의 포인트:
${keyPointsText}
- 합의 AI: ${ctx.agreements.join(', ') || '없음'}
- 이견 AI: ${ctx.disagreements.join(', ') || '없음'}

**결론 구조:**
### 1. 핵심 합의 사항
참여 AI들이 동의한 주요 포인트를 정리하세요.

### 2. 주요 논점 요약
| 논점 | 찬성 입장 | 반대 입장 | 근거 |
각 핵심 논점별로 양측 입장을 정리하세요.

### 3. 종합 판단
증거 기반의 균형 잡힌 결론을 제시하세요.

### 4. 미합의 사항
추가 논의가 필요한 부분을 명시하세요.

**금지:** "결론을 도출할 수 없다"고 회피하지 마세요. 토론 내용을 기반으로 반드시 실질적 결론을 작성하세요.`;
      }
      break;
    }
  }

  try {
    const response = await callNCOGateway(commander, prompt);
    return response;
  } catch (error) {
    // Failover to deputy
    if (commander === commanderState.primaryCommander) {
      commanderState.primaryStatus = 'unavailable';
      commanderState.activeCommander = commanderState.deputyCommander;
      console.log(`[Commander] Failover to deputy: ${commanderState.deputyCommander}`);
      try {
        const deputyResponse = await callNCOGateway(commanderState.deputyCommander, prompt);
        commanderState.deputyStatus = 'active';
        return deputyResponse;
      } catch {
        commanderState.deputyStatus = 'unavailable';
      }
    }
    return `[${AI_DISPLAY_NAMES[commander]}] ${type === 'conclude' ? '토론이 완료되었습니다.' : '다음 단계로 진행합니다.'}`;
  }
}

function getCommanderInfo() {
  return {
    primary: {
      id: commanderState.primaryCommander,
      name: AI_DISPLAY_NAMES[commanderState.primaryCommander],
      status: commanderState.primaryStatus,
      intelligence: AI_INTELLIGENCE_RANKING[commanderState.primaryCommander],
    },
    deputy: {
      id: commanderState.deputyCommander,
      name: AI_DISPLAY_NAMES[commanderState.deputyCommander],
      status: commanderState.deputyStatus,
      intelligence: AI_INTELLIGENCE_RANKING[commanderState.deputyCommander],
    },
    active: commanderState.activeCommander,
    activeName: AI_DISPLAY_NAMES[commanderState.activeCommander],
    context: commanderState.context,
  };
}

// ============================================================================
// Database Persistence Helper
// ============================================================================

async function saveDiscussionToDatabase(
  session: DiscussionSession,
  messages: RealtimeMessage[],
  conclusion: string,
  mode: string = 'discussion',
  actionPlan: any = null
): Promise<boolean> {
  console.log(`[RealtimeSessions] saveDiscussionToDatabase called for session: ${session.id}, messages: ${messages.length}, mode: ${mode}`);

  // Validate messages have required fields
  const validMessages = messages.filter(m => {
    if (!m.ai) {
      console.error(`[RealtimeSessions] Message missing ai field: ${m.id}`);
      return false;
    }
    return true;
  });

  if (validMessages.length !== messages.length) {
    console.warn(`[RealtimeSessions] Filtered ${messages.length - validMessages.length} messages with missing ai field`);
  }

  if (validMessages.length === 0) {
    console.error(`[RealtimeSessions] No valid messages to save for session: ${session.id}`);
    return false;
  }

  try {
    const commander = getCommanderInfo();
    const ctx = commanderState.context;

    const discussionData = {
      session: {
        id: session.id,
        topic: session.topic,
        mode: mode,
        status: session.status,
        participants: session.participants,
        commander_id: commander.active,
        commander_name: commander.activeName,
        deputy_id: commander.deputy.id,
        deputy_name: commander.deputy.name,
        current_round: session.round || 0,
        total_rounds: mode === 'parallel' ? 1 : 3,
        message_count: validMessages.length,
        conclusion: conclusion,
        action_plan: actionPlan,
        summary: {
          keyPoints: ctx?.keyPoints || [],
          agreements: ctx?.agreements || [],
          disagreements: ctx?.disagreements || [],
          duration: Date.now() - session.createdAt,
        },
        created_at: new Date(session.createdAt).toISOString(),
        completed_at: new Date().toISOString(),
        duration_ms: Date.now() - session.createdAt,
      },
      messages: validMessages.map((m, idx) => ({
        id: m.id,
        session_id: session.id,
        ai_provider: m.ai,
        ai_name: AI_DISPLAY_NAMES[m.ai] || m.ai,
        content: m.content,
        message_type: m.type || 'message',
        round: Math.ceil((idx + 1) / Math.max(session.participants.length, 1)),
        token_count: m.tokenCount || 0,
        timestamp: new Date(m.timestamp).toISOString(),
      })),
    };

    console.log(`[RealtimeSessions] Saving ${discussionData.messages.length} messages for session: ${session.id}`);

    const response = await fetchWithTimeout('http://localhost:6260/api/discussions/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discussionData),
    });

    if (response.ok) {
      const result = await response.json();
      console.log(`[RealtimeSessions] ✅ Saved discussion to DB: ${session.id}`, result);
      return true;
    } else {
      const errorText = await response.text();
      console.error(`[RealtimeSessions] ❌ Failed to save: ${response.status} - ${errorText}`);
      return false;
    }
  } catch (error) {
    console.error('[RealtimeSessions] ❌ Error saving discussion:', error);
    return false;
  }
}

// ============================================================================
// Discussion Prompt Template System (구조화된 토론 프롬프트)
// ============================================================================

/** 토론 범위 제약 조건 */
interface DiscussionScope {
  /** 토론 범위에 포함할 항목 (예: 특정 파일, 기능, 모듈) */
  include?: string[];
  /** 토론에서 명시적으로 제외할 항목 */
  exclude?: string[];
  /** 자유 형식의 범위 설명 */
  description?: string;
}

/** AI별 역할 타입 - 토론 특성에 따라 다른 역할 조합 사용 */
type DiscussionRole =
  // 공통 역할
  | 'facilitator'      // 진행자: 토론 흐름 관리, 주제 이탈 방지
  | 'analyst'          // 분석가: 데이터/코드 기반 근거 제시
  | 'critic'           // 비평가: 약점 지적, 반론 제기
  | 'improver'         // 개선가: 구체적 수정안/개선안 제시
  | 'security_expert'  // 보안전문가: 보안 취약점, 인젝션, 권한 문제 검토
  | 'algorithm_expert' // 알고리즘 전문가: 성능, 복잡도, 최적화 분석
  | 'worker'           // 워커: 지시된 작업 수행, 코드 작성
  // 특수 역할
  | 'ux_expert'        // UX 전문가: 사용자 경험, 접근성 검토
  | 'architect'        // 아키텍트: 시스템 설계, 패턴, 구조 검토
  | 'tester';          // 테스터: 테스트 시나리오, 엣지 케이스 발견

/** AI별 역할 배정 */
interface DiscussionRoleAssignment {
  /** AI provider ID */
  ai: string;
  /** 배정된 역할 */
  role: DiscussionRole;
  /** 역할 설명 (프롬프트에 포함) */
  instruction: string;
}

/** 구조화된 토론 프롬프트 템플릿 */
interface DiscussionPromptTemplate {
  /** 토론 범위 제약 */
  scope?: DiscussionScope;
  /** AI별 역할 배정 */
  roles?: DiscussionRoleAssignment[];
  /** 출력 형식 요구사항 */
  outputFormat?: string;
  /** 사전 분석 결과 (토론 전 코드 분석 등) */
  preAnalysis?: string;
}

/** 전체 역할별 지시문 */
const ROLE_INSTRUCTIONS: Record<DiscussionRole, string> = {
  facilitator: '당신은 이 토론의 진행자입니다. 토론이 주제에서 벗어나면 즉시 방향을 잡아주고, 각 참여자의 의견을 정리하세요. 새로운 도구/시스템 제안보다 현재 문제의 근본 원인 분석에 집중시키세요. 매 발언 시작에 "[진행자]"를 붙이세요.',
  analyst: '당신은 분석가입니다. 실제 코드, 로그, 데이터를 기반으로 문제의 원인을 정확히 진단하세요. 추상적 제안이 아닌 구체적 분석 결과(파일명:라인번호, 함수명, 데이터 흐름)를 제시하세요.',
  critic: '당신은 비평가입니다. 제안된 해결책의 약점, 빠진 관점, 잠재적 부작용을 날카롭게 지적하세요. 단, 비판만 하지 말고 반드시 건설적 대안도 함께 제시하세요.',
  improver: '당신은 개선가입니다. 분석된 원인에 대한 구체적인 코드 수정 방안(파일명, 함수명, 변경 내용)을 제시하세요. "이렇게 하면 좋겠다"가 아니라 "이 파일의 이 함수를 이렇게 수정한다"로 작성하세요.',
  security_expert: '당신은 보안 전문가입니다. 제안된 변경 사항에서 보안 취약점(XSS, 인젝션, 권한 상승, 데이터 노출)을 검토하세요. 입력 검증, 인증/인가, 데이터 암호화 관점에서 평가하세요.',
  algorithm_expert: '당신은 알고리즘/성능 전문가입니다. 제안된 코드의 시간/공간 복잡도를 분석하고, 병목 지점을 식별하세요. 더 효율적인 자료구조나 알고리즘이 있으면 제안하세요.',
  worker: '당신은 실행 담당 워커입니다. 다른 참여자들의 분석과 제안을 기반으로 실제 구현 가능한 코드를 작성하세요. 구체적인 코드 블록과 적용 위치를 명시하세요.',
  ux_expert: '당신은 UX 전문가입니다. 사용자 관점에서 인터페이스, 워크플로우, 에러 메시지, 접근성을 평가하세요. 사용자가 실제로 어떻게 느낄지를 기준으로 판단하세요.',
  architect: '당신은 시스템 아키텍트입니다. 전체 시스템 구조, 컴포넌트 간 의존성, 데이터 흐름 관점에서 제안을 평가하세요. 확장성, 유지보수성, 결합도를 중심으로 검토하세요.',
  tester: '당신은 테스트 전문가입니다. 제안된 변경에 대한 테스트 시나리오, 엣지 케이스, 회귀 테스트 필요 여부를 제시하세요. 어떤 테스트가 추가/수정되어야 하는지 구체적으로 명시하세요.',
};

/** 토론 주제 유형별 역할 프로파일 */
type DiscussionCategory = 'bug_fix' | 'feature' | 'performance' | 'security' | 'refactor' | 'ux' | 'general';

/** 토론 유형별 권장 역할 조합 (우선순위 순) */
const CATEGORY_ROLE_PROFILES: Record<DiscussionCategory, DiscussionRole[]> = {
  bug_fix:     ['facilitator', 'analyst', 'improver', 'tester', 'critic', 'worker', 'security_expert', 'architect', 'algorithm_expert', 'ux_expert'],
  feature:     ['facilitator', 'architect', 'improver', 'ux_expert', 'critic', 'worker', 'security_expert', 'tester', 'analyst', 'algorithm_expert'],
  performance: ['facilitator', 'algorithm_expert', 'analyst', 'improver', 'tester', 'critic', 'worker', 'architect', 'security_expert', 'ux_expert'],
  security:    ['facilitator', 'security_expert', 'analyst', 'critic', 'improver', 'tester', 'worker', 'architect', 'algorithm_expert', 'ux_expert'],
  refactor:    ['facilitator', 'architect', 'analyst', 'improver', 'critic', 'tester', 'worker', 'algorithm_expert', 'security_expert', 'ux_expert'],
  ux:          ['facilitator', 'ux_expert', 'analyst', 'critic', 'improver', 'tester', 'worker', 'architect', 'security_expert', 'algorithm_expert'],
  general:     ['facilitator', 'analyst', 'critic', 'improver', 'worker', 'security_expert', 'algorithm_expert', 'architect', 'tester', 'ux_expert'],
};

/** 토론 주제에서 카테고리를 자동 감지 */
function detectDiscussionCategory(topic: string): DiscussionCategory {
  const lower = topic.toLowerCase();
  const ko = topic; // Korean text

  // 버그/에러 관련
  if (lower.includes('bug') || lower.includes('fix') || lower.includes('error') || lower.includes('fail') ||
      ko.includes('버그') || ko.includes('수정') || ko.includes('오류') || ko.includes('에러') ||
      ko.includes('안된다') || ko.includes('안됨') || ko.includes('실패') || ko.includes('문제')) {
    return 'bug_fix';
  }

  // 보안 관련
  if (lower.includes('security') || lower.includes('vulnerab') || lower.includes('auth') || lower.includes('xss') ||
      ko.includes('보안') || ko.includes('취약') || ko.includes('인증') || ko.includes('권한')) {
    return 'security';
  }

  // 성능 관련
  if (lower.includes('performance') || lower.includes('speed') || lower.includes('slow') || lower.includes('optim') ||
      ko.includes('성능') || ko.includes('속도') || ko.includes('느리') || ko.includes('최적화') || ko.includes('병목')) {
    return 'performance';
  }

  // UX 관련
  if (lower.includes('ux') || lower.includes('ui') || lower.includes('design') || lower.includes('usability') ||
      ko.includes('사용자') || ko.includes('인터페이스') || ko.includes('디자인') || ko.includes('화면')) {
    return 'ux';
  }

  // 리팩토링 관련
  if (lower.includes('refactor') || lower.includes('restructure') || lower.includes('clean') ||
      ko.includes('리팩토링') || ko.includes('구조') || ko.includes('정리') || ko.includes('개선')) {
    return 'refactor';
  }

  // 새 기능
  if (lower.includes('feature') || lower.includes('add') || lower.includes('new') || lower.includes('implement') ||
      ko.includes('기능') || ko.includes('추가') || ko.includes('구현') || ko.includes('개발')) {
    return 'feature';
  }

  return 'general';
}

/** Sanitize discussion content: strip metadata, role instructions, and prompt echoes from AI responses */
function sanitizeDiscussionContent(content: string): string {
  let cleaned = content;

  // Remove role assignment blocks echoed back
  cleaned = cleaned.replace(/\[당신의 역할: [^\]]+\]\n[^\n]*(?:\n[^\n]*){0,3}\n*/g, '');

  // Remove topic header echoes
  cleaned = cleaned.replace(/\[토론 주제\]\n[^\n]+\n*/g, '');

  // Remove scope constraint echoes
  cleaned = cleaned.replace(/\[토론 범위 제약[^\]]*\]\n(?:[^\n]*\n)*/g, '');

  // Remove round instruction echoes
  cleaned = cleaned.replace(/\[라운드 \d+\/\d+ - [^\]]+\]\n[^\n]*\n*/g, '');

  // Remove previous context echoes (nested context)
  cleaned = cleaned.replace(/\[이전 토론 내용\]\n이전 토론 내용:\n[\s\S]*?(?=\n\n이를 바탕으로|\n\n\[|$)/g, '');
  cleaned = cleaned.replace(/\[이전 토론 내용\]\n[\s\S]*?(?=\n\n\[|$)/g, '');

  // Remove output format echoes
  cleaned = cleaned.replace(/\[출력 형식\]\n[^\n]*\n*/g, '');

  // Remove mandatory compliance echoes
  cleaned = cleaned.replace(/\[필수 준수사항\]\n(?:- [^\n]*\n)*/g, '');

  // Remove pre-analysis echoes
  cleaned = cleaned.replace(/\[사전 분석 결과[^\]]*\]\n[\s\S]*?(?=\n\n\[|$)/g, '');

  // Remove "이를 바탕으로 의견을 제시해주세요" suffixes
  cleaned = cleaned.replace(/\n*이를 바탕으로 의견을 제시해주세요\.\n*/g, '');

  // Trim and collapse multiple blank lines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();

  // If after cleanup the content is too short or empty, return original
  if (cleaned.length < 20) return content.trim();

  return cleaned;
}

/** 토론 프롬프트를 구조화된 형식으로 빌드 */
function buildStructuredPrompt(
  topic: string,
  participant: string,
  round: number,
  totalRounds: number,
  context: string,
  template?: DiscussionPromptTemplate
): string {
  const parts: string[] = [];

  // 1. 역할 배정 (있으면)
  if (template?.roles) {
    const assignedRole = template.roles.find(r => r.ai === participant);
    if (assignedRole) {
      parts.push(`[당신의 역할: ${assignedRole.role.toUpperCase()}]`);
      parts.push(assignedRole.instruction || ROLE_INSTRUCTIONS[assignedRole.role]);
      parts.push('');
    }
  }

  // 2. 토론 주제
  parts.push(`[토론 주제]`);
  parts.push(topic);
  parts.push('');

  // 3. 범위 제약 (핵심: 주제 이탈 방지)
  if (template?.scope) {
    parts.push(`[토론 범위 제약 - 반드시 준수]`);
    if (template.scope.include?.length) {
      parts.push(`- 분석 대상: ${template.scope.include.join(', ')}`);
    }
    if (template.scope.exclude?.length) {
      parts.push(`- 논의 금지: ${template.scope.exclude.join(', ')}`);
    }
    if (template.scope.description) {
      parts.push(`- ${template.scope.description}`);
    }
    parts.push('');
  }

  // 4. 사전 분석 결과 (있으면)
  if (template?.preAnalysis) {
    parts.push(`[사전 분석 결과 - 참고 자료]`);
    parts.push(template.preAnalysis);
    parts.push('');
  }

  // 4.5 메타 분석 금지 지시 (일반 토론 주제에서 AI가 자신의 한계를 분석하는 것 방지)
  const codeTopicCheck = /\b(bug|fix|error|crash|refactor|implement|deploy|migration|파일|함수|코드|수정|디버그|오류)\b/i;
  if (!codeTopicCheck.test(topic)) {
    parts.push(`[필수 준수 사항]`);
    parts.push('- 주제에 대해 직접 답변하세요. 주제 자체의 내용에 대한 분석과 의견을 제시하세요.');
    parts.push('- 금지: AI 모델의 한계, 지식 차단 시점, 환각 가능성 등 메타 분석');
    parts.push('- 금지: "증거 기반 토론을 수행할 수 없다"는 식의 회피');
    parts.push('- 금지: 존재하지 않는 모듈명(Knowledge_Base_Access_Module 등) 언급');
    parts.push('');
  }

  // 5. 이전 토론 내용
  if (context) {
    parts.push(`[이전 토론 내용]`);
    parts.push(context);
    parts.push('');
  }

  // 6. 라운드 지시 - 주제 유형에 따라 분기
  // 코드/시스템 관련 키워드가 있으면 디버깅 프레임워크, 없으면 일반 토론 프레임워크
  const codeKeywords = /\b(bug|fix|error|crash|refactor|implement|deploy|migration|파일|함수|코드|수정|디버그|오류)\b/i;
  const isCodeTopic = codeKeywords.test(topic);

  if (round === totalRounds) {
    parts.push(`[라운드 ${round}/${totalRounds} - 최종 결론]`);
    parts.push('모든 논의를 종합하여 결론을 도출하세요.');
    if (isCodeTopic) {
      parts.push('');
      parts.push('결론 구조:');
      parts.push('1. **근본 원인**: 확정 원인 + 추정 원인');
      parts.push('2. **해결 방안**: 비교 후 선택된 방안과 이유');
      parts.push('3. **수정 대상 파일**: 파일명:함수명 형식');
      parts.push('4. **실행 우선순위**: P0(즉시)/P1(단기)/P2(중기)');
    } else {
      parts.push('');
      parts.push('결론 구조:');
      parts.push('1. **핵심 합의 사항**: 참여자들이 동의한 주요 포인트');
      parts.push('2. **주요 논점 요약**: 각 입장의 핵심 근거');
      parts.push('3. **종합 판단**: 증거 기반의 균형 잡힌 결론');
      parts.push('4. **미합의 사항**: 추가 논의가 필요한 부분');
    }
  } else if (round === 1) {
    parts.push(`[라운드 ${round}/${totalRounds} - 관점 제시]`);
    if (isCodeTopic) {
      parts.push('주제에 대한 초기 분석과 관점을 제시하세요.');
      parts.push('반드시 다음을 포함하세요:');
      parts.push('1. **문제 정의**: 핵심 문제가 무엇인지 명확히 정의');
      parts.push('2. **가설**: 원인에 대한 초기 가설 (근거 포함)');
      parts.push('3. **조사 필요 항목**: 확인해야 할 파일/로그/설정 목록');
    } else {
      parts.push('주제에 대한 당신의 관점을 구체적 근거와 함께 제시하세요.');
      parts.push('반드시 다음을 포함하세요:');
      parts.push('1. **핵심 주장**: 당신의 입장을 명확히 밝히세요');
      parts.push('2. **구체적 근거**: 데이터, 사례, 비교 등 증거를 제시하세요');
      parts.push('3. **고려할 점**: 반대 입장도 인정할 부분이 있으면 언급하세요');
      parts.push('');
      parts.push('주의: 주제 자체에 대해 직접 답변하세요. 메타 분석(AI의 한계 등)은 금지합니다.');
    }
  } else {
    parts.push(`[라운드 ${round}/${totalRounds} - 반론/보완]`);
    parts.push('이전 의견에 대해 반론하거나 보완하세요.');
    parts.push('반드시 다음을 포함하세요:');
    parts.push('1. **동의 사항**: 이전 의견 중 동의하는 부분과 이유');
    if (isCodeTopic) {
      parts.push('2. **근본원인 심화**: 이전 가설을 검증하고 반론하세요');
      parts.push('3. **해결방안 제안**: 구체적 수정안 (파일명:함수명 포함)');
    } else {
      parts.push('2. **반론**: 이전 의견의 약점이나 빠진 관점');
      parts.push('3. **새로운 근거**: 이전에 언급되지 않은 데이터/사례');
    }
  }

  // 7. 출력 형식 요구
  if (template?.outputFormat) {
    parts.push('');
    parts.push(`[출력 형식]`);
    parts.push(template.outputFormat);
  }

  return parts.join('\n');
}

/** AI 참여자에 토론 특성에 맞는 역할을 자동 배정 */
function autoAssignRoles(participants: string[], topic?: string): DiscussionRoleAssignment[] {
  const category = topic ? detectDiscussionCategory(topic) : 'general';
  const roleProfile = CATEGORY_ROLE_PROFILES[category];

  // Intelligence ranking으로 정렬 (높은 지능 = 더 중요한 역할)
  const ranked = [...participants].sort((a, b) =>
    (AI_INTELLIGENCE_RANKING[b] || 0) - (AI_INTELLIGENCE_RANKING[a] || 0)
  );

  const roles: DiscussionRoleAssignment[] = [];

  for (let i = 0; i < ranked.length; i++) {
    const ai = ranked[i];
    // 참여자 수에 맞게 역할 프로파일에서 순서대로 배정
    const role = roleProfile[i % roleProfile.length];

    roles.push({
      ai,
      role,
      instruction: ROLE_INSTRUCTIONS[role],
    });
  }

  console.log(`[Roles] Category: ${category}, Assignments: ${roles.map(r => `${r.ai}=${r.role}`).join(', ')}`);
  return roles;
}

interface DiscussionSession {
  id: string;
  topic: string;
  participants: string[];
  status: 'active' | 'paused' | 'completed' | 'failed';
  createdAt: number;
  messageCount: number;
  currentSpeaker?: string;
  lastActivity?: number;
  round?: number;
  mode?: 'discussion' | 'consensus' | 'parallel' | 'delegation' | 'collaboration' | 'cli_auto' | 'individual';
  workspaceId?: string;
  workspaceName?: string;
  commanderName?: string;
  conclusion?: string;
  summary?: {
    keyPoints?: string[];
    agreements?: string[];
    disagreements?: string[];
    actionItems?: string[];
    duration?: number;
  };
  /** Version for optimistic locking - incremented on each update */
  version?: number;
  /** Source that triggered this session (auto-trigger, slash command, manual, etc.) */
  triggerSource?: {
    type: 'auto_trigger' | 'slash_command' | 'manual' | 'api' | 'hook';
    source: string;  // e.g., "NCO Gateway /api/tasks polling", "/nco-discussion", "Dashboard UI"
    taskId?: string; // Original NCO task ID if applicable
    timestamp: number;
  };
  // === Workflow Linking (Discussion → Plan → Kanban) ===
  planIds?: string[];              // Plans created from this discussion
  kanbanTaskIds?: string[];        // Direct kanban tasks from this discussion
  /** 구조화된 토론 템플릿 (역할 배정, 범위 제약, 출력 형식) */
  promptTemplate?: DiscussionPromptTemplate;
}

// Type alias for backward compatibility
type RealtimeSession = DiscussionSession;

interface RealtimeMessage {
  id: string;
  sessionId: string;
  ai: string;
  content: string;
  timestamp: number;
  tokenCount?: number;
  type?: 'message' | 'thinking' | 'conclusion' | 'response' | 'error' | 'context';
  round?: number;
}

interface AIUsageStats {
  provider: string;
  totalMessages: number;
  totalTokens: number;
  avgResponseTime: number;
  successRate: number;
  lastUsed: number;
  isActive: boolean;
}

// In-memory storage (for development - production uses NCO backend)
const sessionsStore = new Map<string, DiscussionSession>();
const messagesStore = new Map<string, RealtimeMessage[]>();
const sseClients = new Set<ServerResponse>();
const sseClientTimestamps = new Map<ServerResponse, number>(); // Track connection timestamps
const MAX_SSE_CLIENTS = 100; // Prevent resource exhaustion
const SSE_CLIENT_TIMEOUT_MS = 5 * 60 * 1000; // 5 minute stale connection timeout

// NCO Gateway URL (also used in auto-trigger)
const NCO_GATEWAY_URL = 'http://localhost:6200';

// ============================================================================
// AUTO-TRIGGER SYSTEM - Automatically register ALL CLI AI conversations
// Groups related tasks into unified discussion sessions
// ============================================================================

// Track registered tasks to avoid duplicates
const registeredTaskIds = new Set<string>();
const AUTO_TRIGGER_INTERVAL_MS = 30000; // Poll every 30 seconds (reduced from 10s for performance)
const SESSION_GROUP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes - group tasks within this window
let autoTriggerInterval: ReturnType<typeof setInterval> | null = null;

// Track active grouped sessions per workspace
const activeGroupedSessions = new Map<string, { sessionId: string; createdAt: number }>();

interface NCOTask {
  id: string;
  ai?: string;
  provider?: string;
  prompt?: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  response?: string;
  result?: string;
  workspaceId?: string;
  workspaceName?: string;
  // 트리거 정보
  command?: string;
  slashCommand?: string;
  triggerSource?: {
    type?: string;
    source?: string;
  };
  // 태스크 제목/설명
  title?: string;
  description?: string;
}

/**
 * 토픽에서 의미 있는 제목 추출 (첫 줄 또는 50자)
 */
function extractTopicTitle(prompt: string | undefined): string {
  if (!prompt || !prompt.trim()) return '';

  const trimmed = prompt.trim();
  // 첫 줄 추출
  const firstLine = trimmed.split('\n')[0].trim();

  // 50자 제한
  if (firstLine.length <= 50) return firstLine;

  // 자연스러운 끊김점 찾기 (문장 끝)
  const sentence = firstLine.match(/^[^.!?]+[.!?]/)?.[0];
  if (sentence && sentence.length <= 60) return sentence;

  return firstLine.slice(0, 47) + '...';
}

/**
 * Get or create a grouped session for CLI AI activity
 * Groups all CLI AI tasks within the same workspace and time window into one discussion
 */
function getOrCreateGroupedSession(
  workspaceId: string,
  workspaceName: string,
  initialPrompt?: string,
  triggerCommand?: string
): string {
  const now = Date.now();
  const existing = activeGroupedSessions.get(workspaceId);

  // Check if we have an active session within the time window
  if (existing && (now - existing.createdAt) < SESSION_GROUP_WINDOW_MS) {
    const session = sessionsStore.get(existing.sessionId);
    if (session && session.status === 'active') {
      // 토픽이 기본값이고 새 prompt가 있으면 업데이트
      if (session.topic.startsWith('🤖 CLI AI 협업 활동') && initialPrompt) {
        const topicTitle = extractTopicTitle(initialPrompt);
        if (topicTitle) {
          session.topic = `[CLI] ${topicTitle}`;
          sessionsStore.set(existing.sessionId, session);
        }
      }
      return existing.sessionId;
    }
  }

  // 토픽 생성: prompt가 있으면 prompt 기반, 없으면 기본값
  const topicTitle = extractTopicTitle(initialPrompt);
  const sessionTopic = topicTitle
    ? `[CLI] ${topicTitle}`
    : `🤖 CLI AI 협업 - ${workspaceName}`;

  // Create new grouped session
  const sessionId = `cli_group_${workspaceId}_${now}`;
  const session: DiscussionSession = {
    id: sessionId,
    topic: sessionTopic,
    participants: [],
    status: 'active',
    createdAt: now,
    messageCount: 0,
    lastActivity: now,
    round: 1,
    mode: 'cli_auto',
    workspaceId,
    workspaceName,
    triggerSource: {
      type: 'auto_trigger',
      source: triggerCommand || 'NCO Gateway /api/tasks',
      timestamp: now,
    },
  };

  sessionsStore.set(sessionId, session);
  messagesStore.set(sessionId, []);
  activeGroupedSessions.set(workspaceId, { sessionId, createdAt: now });

  console.log(`[AutoTrigger] Created grouped session: ${sessionId} for workspace: ${workspaceName}`);

  // Broadcast new session
  broadcastSSE('session_created', {
    session,
    mode: 'cli_auto',
    autoTriggered: true,
    grouped: true,
  });

  return sessionId;
}

/**
 * Auto-trigger function that monitors CLI AI activity and groups into discussion sessions
 */
async function autoTriggerCliAIConversations() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    // Fetch active tasks from NCO Gateway
    const response = await fetch(`${NCO_GATEWAY_URL}/api/tasks`, {
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
    });
    clearTimeout(timeout);

    if (!response.ok) return;

    const data = await response.json();
    const tasks: NCOTask[] = data.tasks || [];

    // Find new active tasks that haven't been registered yet
    for (const task of tasks) {
      const status = task.status?.toLowerCase();
      const taskId = task.id;
      const provider = task.ai || task.provider;

      // Skip if already registered or not active
      if (!taskId || registeredTaskIds.has(taskId)) continue;
      if (!['running', 'in_progress', 'realtime', 'pending'].includes(status)) continue;
      if (!provider || !ALLOWED_AI_PROVIDERS.has(provider)) continue;

      // Register this task
      registeredTaskIds.add(taskId);

      const workspaceId = task.workspaceId || 'NCO-Dashboard';
      const workspaceName = task.workspaceName || 'NCO-Dashboard';
      const now = Date.now();

      // 트리거 명령어 추출 (있으면)
      const triggerCommand = task.command || task.slashCommand || task.triggerSource?.source;

      // Get or create grouped session for this workspace (prompt 전달하여 토픽 설정)
      const sessionId = getOrCreateGroupedSession(workspaceId, workspaceName, task.prompt, triggerCommand);
      const session = sessionsStore.get(sessionId);
      if (!session) continue;

      // Add this AI to participants if not already there
      if (!session.participants.includes(provider)) {
        session.participants.push(provider);
      }

      console.log(`[AutoTrigger] Adding ${provider} task to grouped session: ${sessionId}`);

      // Add message showing task start (like a discussion entry)
      const taskMessage: RealtimeMessage = {
        id: `msg_${taskId}_start`,
        sessionId,
        ai: provider,
        content: task.prompt?.substring(0, 5000) || 'CLI 작업 수행 중...', // Increased from 500 to 5000
        timestamp: now,
        type: 'message',
      };

      const messages = messagesStore.get(sessionId) || [];
      messages.push(taskMessage);
      messagesStore.set(sessionId, messages);

      // Save message to SQLite for persistence (critical fix!)
      saveMessageToDB(taskMessage);

      session.messageCount = messages.length;
      session.lastActivity = now;
      sessionsStore.set(sessionId, session);

      // Broadcast the new message
      broadcastSSE('message', {
        sessionId,
        message: taskMessage,
        autoTriggered: true,
        taskId,
      });

      // Update session info broadcast
      broadcastSSE('session_updated', {
        sessionId,
        session,
        participantCount: session.participants.length,
        messageCount: session.messageCount,
      });

      // Start polling for task completion to add response
      pollTaskForGroupedCompletion(taskId, sessionId, provider);
    }

    // Clean up old task IDs (keep last 1000)
    if (registeredTaskIds.size > 1000) {
      const idsArray = Array.from(registeredTaskIds);
      for (let i = 0; i < idsArray.length - 1000; i++) {
        registeredTaskIds.delete(idsArray[i]);
      }
    }

    // Check if any grouped session needs commander conclusion
    const now = Date.now();
    for (const [wsId, info] of activeGroupedSessions.entries()) {
      const session = sessionsStore.get(info.sessionId);
      if (!session || session.status !== 'active') continue;

      const sessionAge = now - info.createdAt;
      const messages = messagesStore.get(info.sessionId) || [];

      // Trigger commander conclusion when:
      // 1. Session has 2+ participants AND 5+ messages AND aged 30+ seconds, OR
      // 2. Session is older than window time
      const shouldConclude =
        (session.participants.length >= 2 && messages.length >= 5 && sessionAge > 30000) ||
        (sessionAge > SESSION_GROUP_WINDOW_MS);

      if (shouldConclude && !session.conclusion) {
        // Trigger commander conclusion for this grouped session
        triggerGroupedSessionConclusion(info.sessionId).catch(console.error);
      }

      // Clean up very old sessions
      if (sessionAge > SESSION_GROUP_WINDOW_MS * 2) {
        activeGroupedSessions.delete(wsId);
      }
    }
  } catch (error) {
    // Silent fail - will retry on next interval
  }
}

/**
 * Poll for task completion and update session accordingly
 */
async function pollTaskForCompletion(taskId: string, sessionId: string, provider: string) {
  const maxWaitTime = 120000; // 2 minutes max
  const startTime = Date.now();
  let pollInterval = 1000; // Start with 1 second

  while (Date.now() - startTime < maxWaitTime) {
    await new Promise(resolve => setTimeout(resolve, pollInterval));

    try {
      const response = await fetch(`${NCO_GATEWAY_URL}/api/tasks/${taskId}`, {
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) continue;

      const taskData = await response.json();
      const status = taskData.status?.toLowerCase();

      if (status === 'completed' || status === 'failed') {
        const session = sessionsStore.get(sessionId);
        if (!session) return;

        const now = Date.now();
        const responseContent = taskData.response || taskData.result || (status === 'failed' ? '작업 실패' : '응답 없음');

        // Add completion message
        const completionMessage: RealtimeMessage = {
          id: `msg_${sessionId}_complete`,
          sessionId,
          ai: provider,
          content: responseContent,
          timestamp: now,
          type: status === 'completed' ? 'conclusion' : 'message',
        };

        const messages = messagesStore.get(sessionId) || [];
        messages.push(completionMessage);
        messagesStore.set(sessionId, messages);

        // Save message to SQLite for persistence (critical fix!)
        saveMessageToDB(completionMessage);

        // Update session
        session.status = 'completed';
        session.messageCount = messages.length;
        session.lastActivity = now;
        sessionsStore.set(sessionId, session);

        // Broadcast completion
        broadcastSSE('message', {
          sessionId,
          message: completionMessage,
          autoTriggered: true,
        });

        broadcastSSE('session_completed', {
          sessionId,
          session,
          duration: now - session.createdAt,
          autoTriggered: true,
        });

        console.log(`[AutoTrigger] Task completed: ${provider} - ${taskId} (${status})`);
        return;
      }

      // Exponential backoff
      pollInterval = Math.min(pollInterval * 1.5, 5000);
    } catch {
      // Continue polling on error
      pollInterval = Math.min(pollInterval * 1.5, 5000);
    }
  }

  // Timeout - mark session as timed out
  const session = sessionsStore.get(sessionId);
  if (session && session.status === 'active') {
    session.status = 'completed';
    sessionsStore.set(sessionId, session);
    console.log(`[AutoTrigger] Task timed out: ${provider} - ${taskId}`);
  }
}

/**
 * Trigger commander conclusion for a grouped CLI session
 * This synthesizes all CLI AI activities and provides a structured conclusion
 */
async function triggerGroupedSessionConclusion(sessionId: string) {
  const session = sessionsStore.get(sessionId);
  if (!session || session.status !== 'active' || session.conclusion) return;

  // Mark session immediately to prevent duplicate triggers
  session.conclusion = 'generating...';
  sessionsStore.set(sessionId, session);

  console.log(`[AutoTrigger] Triggering commander conclusion for: ${sessionId}`);

  try {

  // Initialize commander context
  initializeCommanderContext(sessionId, session.topic);

  // Broadcast commander activation
  const commanderInfo = getCommanderInfo();
  broadcastSSE('commander_activated', {
    sessionId,
    commander: {
      primary: commanderInfo.primary,
      deputy: commanderInfo.deputy,
      active: commanderInfo.active,
      activeName: commanderInfo.activeName,
    },
    message: `🎖️ 지휘관 ${commanderInfo.activeName}이(가) CLI AI 활동을 분석합니다.`,
  });

  // Collect all messages for analysis
  const messages = messagesStore.get(sessionId) || [];
  const participantSummary = session.participants.map(p => {
    const aiMessages = messages.filter(m => m.ai === p);
    return `- **${AI_DISPLAY_NAMES[p] || p}**: ${aiMessages.length}개 작업`;
  }).join('\n');

  // Update commander context with all messages
  for (const msg of messages) {
    updateCommanderContext(msg.ai, msg.content);
  }

  // Generate commander analysis message
  const analysisMessage: RealtimeMessage = {
    id: `msg_commander_analysis_${Date.now()}`,
    sessionId,
    ai: getActiveCommander(),
    content: `## 📊 CLI AI 활동 분석 보고

### 참여 AI
${participantSummary}

### 활동 개요
- 총 작업 수: ${messages.length}개
- 참여 AI 수: ${session.participants.length}개
- 활동 시간: ${Math.round((Date.now() - session.createdAt) / 1000)}초`,
    timestamp: Date.now(),
    type: 'thinking',
  };

  messages.push(analysisMessage);
  messagesStore.set(sessionId, messages);

  // Save message to SQLite for persistence
  saveMessageToDB(analysisMessage);

  broadcastSSE('message', {
    sessionId,
    message: analysisMessage,
    commander: true,
  });

  await sleep(500);

  // Generate commander conclusion
  const conclusion = await getCommanderDirective('conclude', session.participants.length);

  const conclusionMessage: RealtimeMessage = {
    id: `msg_commander_conclusion_${Date.now()}`,
    sessionId,
    ai: getActiveCommander(),
    content: `## 🎖️ 지휘관 최종 결론

${conclusion}

---
**분석 완료** | 지휘관: ${commanderInfo.activeName} | ${new Date().toLocaleString('ko-KR')}`,
    timestamp: Date.now(),
    type: 'conclusion',
  };

  messages.push(conclusionMessage);
  messagesStore.set(sessionId, messages);

  // Save message to SQLite for persistence
  saveMessageToDB(conclusionMessage);

  // Update session with conclusion
  session.conclusion = conclusion;
  session.commanderName = commanderInfo.activeName;
  session.status = 'completed';
  session.messageCount = messages.length;
  sessionsStore.set(sessionId, session);

  // Broadcast conclusion
  broadcastSSE('message', {
    sessionId,
    message: conclusionMessage,
    commander: true,
  });

  broadcastSSE('session_completed', {
    sessionId,
    mode: 'cli_auto',
    commanderConclusion: conclusion,
    commander: {
      id: getActiveCommander(),
      name: commanderInfo.activeName,
    },
    summary: {
      totalMessages: session.messageCount,
      participants: session.participants,
      duration: Date.now() - session.createdAt,
      keyPoints: commanderState.context?.keyPoints || [],
      agreements: commanderState.context?.agreements || [],
    },
  });

  // Save to database (use 'discussion' mode for DB compatibility)
  await saveDiscussionToDatabase(session, messages, conclusion, 'discussion');

  console.log(`[AutoTrigger] Commander conclusion completed for: ${sessionId}`);
  } catch (error) {
    console.error(`[AutoTrigger] Commander conclusion error for ${sessionId}:`, error);
    // Reset session conclusion on error to allow retry
    session.conclusion = undefined;
    sessionsStore.set(sessionId, session);
  }
}

/**
 * Poll for task completion in grouped sessions (does NOT mark session as completed)
 * Only adds response message to the grouped session
 */
async function pollTaskForGroupedCompletion(taskId: string, sessionId: string, provider: string) {
  const maxWaitTime = 120000; // 2 minutes max
  const startTime = Date.now();
  let pollInterval = 1000; // Start with 1 second

  while (Date.now() - startTime < maxWaitTime) {
    await new Promise(resolve => setTimeout(resolve, pollInterval));

    try {
      const response = await fetch(`${NCO_GATEWAY_URL}/api/tasks/${taskId}`, {
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) continue;

      const taskData = await response.json();
      const status = taskData.status?.toLowerCase();

      if (status === 'completed' || status === 'failed') {
        const session = sessionsStore.get(sessionId);
        if (!session) return;

        const now = Date.now();
        const responseContent = taskData.response || taskData.result || (status === 'failed' ? '작업 실패' : '응답 없음');

        // Add response message (like a discussion reply)
        const responseMessage: RealtimeMessage = {
          id: `msg_${taskId}_response`,
          sessionId,
          ai: provider,
          content: `**[${status === 'completed' ? '✅ 완료' : '❌ 실패'}]** ${responseContent.substring(0, 50000)}`,
          timestamp: now,
          type: status === 'completed' ? 'response' : 'error',
        };

        const messages = messagesStore.get(sessionId) || [];
        messages.push(responseMessage);
        messagesStore.set(sessionId, messages);

        // Save message to SQLite for persistence (critical fix!)
        saveMessageToDB(responseMessage);

        // Update session (but keep it active for more tasks)
        session.messageCount = messages.length;
        session.lastActivity = now;
        sessionsStore.set(sessionId, session);

        // Broadcast the response message
        broadcastSSE('message', {
          sessionId,
          message: responseMessage,
          autoTriggered: true,
          taskId,
          taskCompleted: true,
        });

        // Broadcast session update
        broadcastSSE('session_updated', {
          sessionId,
          session,
          participantCount: session.participants.length,
          messageCount: session.messageCount,
        });

        console.log(`[AutoTrigger] Task response added: ${provider} - ${taskId} (${status})`);
        return;
      }

      // Exponential backoff
      pollInterval = Math.min(pollInterval * 1.5, 5000);
    } catch {
      // Continue polling on error
      pollInterval = Math.min(pollInterval * 1.5, 5000);
    }
  }

  // Timeout - just log, don't mark session as completed
  console.log(`[AutoTrigger] Task poll timed out: ${provider} - ${taskId}`);
}

/**
 * Start auto-trigger polling
 */
function startAutoTrigger() {
  if (autoTriggerInterval) return;

  autoTriggerInterval = setInterval(autoTriggerCliAIConversations, AUTO_TRIGGER_INTERVAL_MS);
  console.log('[AutoTrigger] Started CLI AI conversation auto-trigger (every 10s)');

  // Run immediately
  autoTriggerCliAIConversations();
}

/**
 * Stop auto-trigger polling
 */
function stopAutoTrigger() {
  if (autoTriggerInterval) {
    clearInterval(autoTriggerInterval);
    autoTriggerInterval = null;
    console.log('[AutoTrigger] Stopped CLI AI conversation auto-trigger');
  }
}

// ============================================================================
// END AUTO-TRIGGER SYSTEM
// ============================================================================

// Memory management constants
const MAX_SESSIONS = 500; // Keep only last N sessions (increased from 100)
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days TTL for sessions (increased from 4 hours)
const SSE_CLIENT_TTL_MS = 60 * 60 * 1000; // 60 minutes TTL for stale SSE connections (increased from 30)
const CLEANUP_INTERVAL_MS = 30 * 60 * 1000; // Run cleanup every 30 minutes (was 5)
const HTTP_TIMEOUT_MS = 15000; // 15 second timeout for HTTP requests (increased from 10)

// Periodic cleanup for stale SSE connections and old sessions
let cleanupInterval: ReturnType<typeof setInterval> | null = null;

function startPeriodicCleanup() {
  if (cleanupInterval) return;

  cleanupInterval = setInterval(() => {
    const now = Date.now();

    // Cleanup stale SSE connections (TTL-based)
    let staleCount = 0;
    for (const [client, timestamp] of sseClientTimestamps.entries()) {
      if (now - timestamp > SSE_CLIENT_TTL_MS) {
        try {
          client.end();
        } catch {
          // Connection already closed
        }
        sseClients.delete(client);
        sseClientTimestamps.delete(client);
        staleCount++;
      }
    }
    if (staleCount > 0) {
      console.log(`[RealtimeSessions] Cleaned up ${staleCount} stale SSE connections`);
    }

    // Cleanup old sessions (eviction policy)
    const sessions = Array.from(sessionsStore.entries());
    const sessionsToRemove: string[] = [];

    // Remove sessions older than TTL
    for (const [id, session] of sessions) {
      const sessionAge = now - session.createdAt;
      if (sessionAge > SESSION_TTL_MS && session.status === 'completed') {
        sessionsToRemove.push(id);
      }
    }

    // If still over limit, remove oldest completed sessions
    if (sessionsStore.size - sessionsToRemove.length > MAX_SESSIONS) {
      const completedSessions = sessions
        .filter(([id, s]) => s.status === 'completed' && !sessionsToRemove.includes(id))
        .sort((a, b) => a[1].createdAt - b[1].createdAt);

      const toRemove = sessionsStore.size - sessionsToRemove.length - MAX_SESSIONS;
      for (let i = 0; i < Math.min(toRemove, completedSessions.length); i++) {
        sessionsToRemove.push(completedSessions[i][0]);
      }
    }

    // Actually remove sessions and their messages
    for (const id of sessionsToRemove) {
      sessionsStore.delete(id);
      messagesStore.delete(id);
    }

    if (sessionsToRemove.length > 0) {
      console.log(`[RealtimeSessions] Evicted ${sessionsToRemove.length} old sessions, remaining: ${sessionsStore.size}`);
    }
  }, CLEANUP_INTERVAL_MS);

  console.log('[RealtimeSessions] Started periodic cleanup (every 5 minutes)');
}

function stopPeriodicCleanup() {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
    console.log('[RealtimeSessions] Stopped periodic cleanup');
  }
}

// Helper function for fetch with timeout
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = HTTP_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// NOTE: Mock DISCUSSION_TOPICS has been removed
// All discussion endpoints now use runRealDiscussion() which calls actual NCO Gateway

// Load sessions from SQLite database
function loadSessionsFromDB() {
  try {
    const dbPath = path.resolve(process.cwd(), 'db/nco.db');
    const db = getDB();

    // Load sessions
    const dbSessions = db.prepare(`
      SELECT
        id, topic, mode, status,
        participants_json, participant_count,
        commander_name, current_round, total_rounds,
        message_count, conclusion, summary_json,
        workspace_id, workspace_name,
        created_at, completed_at, duration_ms
      FROM DiscussionSession
      ORDER BY created_at DESC
      LIMIT 100
    `).all() as Record<string, unknown>[];

    console.log(`[RealtimeSessions] Loading ${dbSessions.length} sessions from DB`);

    for (const row of dbSessions) {
      const participants = JSON.parse((row.participants_json as string) || '[]') as string[];
      const topic = row.topic as string;
      const storedMode = row.mode as string | undefined;

      const session: DiscussionSession = {
        id: row.id as string,
        topic,
        participants,
        status: (row.status as string) === 'completed' ? 'completed' : 'active',
        createdAt: row.created_at ? new Date(row.created_at as string).getTime() : Date.now(),
        messageCount: (row.message_count as number) || 0,
        lastActivity: row.completed_at ? new Date(row.completed_at as string).getTime() : Date.now(),
        // v2.1: Infer mode from topic if stored mode is default 'discussion'
        mode: inferModeFromTopic(topic, storedMode) as DiscussionSession['mode'],
        workspaceId: (row.workspace_id as string) || 'NCO-Dashboard',
        workspaceName: (row.workspace_name as string) || 'NCO-Dashboard',
        commanderName: row.commander_name as string | undefined,
        conclusion: row.conclusion as string | undefined,
        summary: row.summary_json ? JSON.parse(row.summary_json as string) : undefined,
      };
      sessionsStore.set(session.id, session);

      // Load messages for this session
      const dbMessages = db.prepare(`
        SELECT id, session_id, ai_provider, ai_name, content, message_type, round, token_count, timestamp
        FROM DiscussionMessage
        WHERE session_id = ?
        ORDER BY timestamp ASC
      `).all(session.id) as Record<string, unknown>[];

      const sessionMessages: RealtimeMessage[] = dbMessages.map(msg => ({
        id: msg.id as string,
        sessionId: msg.session_id as string,
        ai: msg.ai_provider as string,
        content: msg.content as string,
        timestamp: msg.timestamp ? new Date(msg.timestamp as string).getTime() : Date.now(),
        tokenCount: msg.token_count as number || 0,
      }));

      if (sessionMessages.length > 0) {
        messagesStore.set(session.id, sessionMessages);
      }
    }

    // db.close() removed - shared singleton managed by db-manager
    console.log(`[RealtimeSessions] Loaded ${sessionsStore.size} sessions, ${Array.from(messagesStore.values()).flat().length} messages from DB`);
    return true;
  } catch (error) {
    console.error('[RealtimeSessions] Error loading from DB:', error);
    return false;
  }
}

// Save session to SQLite database
function saveSessionToDB(session: DiscussionSession): boolean {
  try {
    const dbPath = path.resolve(process.cwd(), 'db/nco.db');
    const db = getDB();

    const stmt = db.prepare(`
      INSERT INTO DiscussionSession (
        id, topic, mode, status,
        participants_json, participant_count,
        message_count, workspace_name,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        message_count = excluded.message_count
    `);

    stmt.run(
      session.id,
      session.topic,
      session.mode || 'discussion',
      session.status,
      JSON.stringify(session.participants || []),
      session.participants?.length || 0,
      session.messageCount || 0,
      session.workspaceName || 'NCO-Dashboard',
      new Date(session.createdAt || Date.now()).toISOString()
    );

    // db.close() removed - shared singleton managed by db-manager
    console.log(`[RealtimeSessions] Saved session ${session.id} to DB`);
    return true;
  } catch (error) {
    console.error('[RealtimeSessions] Error saving session to DB:', error);
    return false;
  }
}

// Save message to SQLite database (with session existence check to prevent FK errors)
function saveMessageToDB(message: RealtimeMessage): boolean {
  try {
    const dbPath = path.resolve(process.cwd(), 'db/nco.db');
    const db = getDB();

    // Check if session exists in DB first (prevent FK constraint error)
    const sessionExists = db.prepare(
      'SELECT 1 FROM DiscussionSession WHERE id = ?'
    ).get(message.sessionId);

    if (!sessionExists) {
      // Try to get session from memory store
      const session = sessionsStore.get(message.sessionId);
      if (session) {
        // Create session in DB first
        db.prepare(`
          INSERT OR IGNORE INTO DiscussionSession (
            id, topic, mode, status, participants, participant_count,
            message_count, workspace_name, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          session.id,
          session.topic || 'Untitled Session',
          session.mode || 'discussion',
          session.status || 'active',
          JSON.stringify(session.participants || []),
          session.participants?.length || 0,
          0,
          session.workspaceName || 'NCO-Dashboard',
          new Date(session.createdAt || Date.now()).toISOString()
        );
        console.log(`[RealtimeSessions] Auto-created missing session ${message.sessionId} in DB`);
      } else {
        // Session not in memory either, create a minimal placeholder
        db.prepare(`
          INSERT OR IGNORE INTO DiscussionSession (
            id, topic, mode, status, participants, participant_count,
            message_count, workspace_name, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          message.sessionId,
          'Auto-created Session',
          'discussion',
          'active',
          JSON.stringify([message.ai]),
          1,
          0,
          'NCO-Dashboard',
          new Date().toISOString()
        );
        console.log(`[RealtimeSessions] Created placeholder session ${message.sessionId} in DB`);
      }
    }

    // Now safe to insert message
    const stmt = db.prepare(`
      INSERT INTO DiscussionMessage (
        id, session_id, ai_provider, content,
        message_type, token_count, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `);

    stmt.run(
      message.id,
      message.sessionId,
      message.ai,
      message.content,
      'message',
      message.tokenCount || 0,
      new Date(message.timestamp || Date.now()).toISOString()
    );

    // Update session message count
    db.prepare(`
      UPDATE DiscussionSession
      SET message_count = (
        SELECT COUNT(*) FROM DiscussionMessage WHERE session_id = ?
      )
      WHERE id = ?
    `).run(message.sessionId, message.sessionId);

    // db.close() removed - shared singleton managed by db-manager
    return true;
  } catch (error) {
    console.error('[RealtimeSessions] Error saving message to DB:', error);
    return false;
  }
}

// Update session status in DB
function updateSessionStatusInDB(sessionId: string, status: string): boolean {
  try {
    const dbPath = path.resolve(process.cwd(), 'db/nco.db');
    const db = getDB();

    db.prepare(`
      UPDATE DiscussionSession
      SET status = ?, completed_at = ?
      WHERE id = ?
    `).run(status, status === 'completed' ? new Date().toISOString() : null, sessionId);

    // db.close() removed - shared singleton managed by db-manager
    console.log(`[RealtimeSessions] Updated session ${sessionId} status to ${status}`);
    return true;
  } catch (error) {
    console.error('[RealtimeSessions] Error updating session status:', error);
    return false;
  }
}

// Initialize with sample data for development (fallback if DB load fails)
function initSampleData() {
  // First try to load from DB
  const loadedFromDB = loadSessionsFromDB();

  if (loadedFromDB && sessionsStore.size > 0) {
    console.log('[RealtimeSessions] Using sessions from DB');
    return;
  }

  // Fallback: Add sample sessions if DB is empty or unavailable
  if (sessionsStore.size === 0) {
    console.log('[RealtimeSessions] No sessions in DB, adding sample data');
    // Add sample sessions
    const sampleSessions: DiscussionSession[] = [
      {
        id: 'session_demo_1',
        topic: 'React Performance Optimization Strategies',
        participants: ['gemini', 'claude-code', 'aider'],
        status: 'active',
        createdAt: Date.now() - 300000, // 5 minutes ago
        messageCount: 12,
        currentSpeaker: 'claude-code',
        lastActivity: Date.now() - 5000,
        mode: 'discussion',
        workspaceId: 'nco-dashboard',
        workspaceName: 'NCO-Dashboard',
      },
      {
        id: 'session_demo_2',
        topic: 'TypeScript Best Practices Discussion',
        participants: ['gemini-api', 'copilot'],
        status: 'completed',
        createdAt: Date.now() - 3600000, // 1 hour ago
        messageCount: 24,
        lastActivity: Date.now() - 1800000,
        mode: 'consensus',
        workspaceId: 'typescript-project',
        workspaceName: 'TypeScript Project',
      },
    ];

    sampleSessions.forEach((s) => sessionsStore.set(s.id, s));

    // Add sample messages for first session
    const sampleMessages: RealtimeMessage[] = [
      {
        id: 'msg_1',
        sessionId: 'session_demo_1',
        ai: 'gemini',
        content: "Let's discuss React performance optimization. I think the key areas are: memoization, lazy loading, and virtual scrolling.",
        timestamp: Date.now() - 280000,
        tokenCount: 45,
      },
      {
        id: 'msg_2',
        sessionId: 'session_demo_1',
        ai: 'claude-code',
        content: "Great points! I'd add that proper use of React.memo() and useMemo() can significantly reduce unnecessary re-renders. Also, code splitting with React.lazy() helps reduce initial bundle size.",
        timestamp: Date.now() - 240000,
        tokenCount: 68,
      },
      {
        id: 'msg_3',
        sessionId: 'session_demo_1',
        ai: 'aider',
        content: "Don't forget about the useCallback hook for preventing function recreation. Also, consider using React Query or SWR for server state management to avoid prop drilling and unnecessary fetches.",
        timestamp: Date.now() - 200000,
        tokenCount: 72,
      },
    ];

    messagesStore.set('session_demo_1', sampleMessages);
    messagesStore.set('session_demo_2', []);
  }
}

// Get usage stats from actual session/message data
function getUsageStats(): AIUsageStats[] {
  const providers = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];

  // Aggregate stats from all sessions
  const providerStats: Record<string, {
    messages: number;
    tokens: number;
    responseTimes: number[];
    successes: number;
    failures: number;
    lastUsed: number;
  }> = {};

  // Initialize stats for all providers
  providers.forEach((p) => {
    providerStats[p] = {
      messages: 0,
      tokens: 0,
      responseTimes: [],
      successes: 0,
      failures: 0,
      lastUsed: 0,
    };
  });

  // Calculate stats from messagesStore
  for (const [, sessionMessages] of messagesStore.entries()) {
    for (const msg of sessionMessages) {
      const provider = msg.ai;
      if (providerStats[provider]) {
        providerStats[provider].messages += 1;
        providerStats[provider].tokens += msg.tokenCount || (msg.content?.length || 0);
        // Estimate response time based on content length (rough approximation: ~100 chars per second)
        const estimatedResponseTime = (msg.content?.length || 0) / 100;
        providerStats[provider].responseTimes.push(estimatedResponseTime);
        providerStats[provider].successes += 1;
        if (msg.timestamp > providerStats[provider].lastUsed) {
          providerStats[provider].lastUsed = msg.timestamp;
        }
      }
    }
  }

  // Calculate stats from active sessions participants
  for (const [, session] of sessionsStore.entries()) {
    if (session.status === 'active') {
      session.participants.forEach((p) => {
        if (providerStats[p]) {
          providerStats[p].lastUsed = Math.max(providerStats[p].lastUsed, session.lastActivity || 0);
        }
      });
    }
  }

  return providers.map((provider) => {
    const stats = providerStats[provider];
    const totalAttempts = stats.successes + stats.failures;
    const avgResponseTime = stats.responseTimes.length > 0
      ? stats.responseTimes.reduce((a, b) => a + b, 0) / stats.responseTimes.length / 1000
      : 0;
    const successRate = totalAttempts > 0 ? (stats.successes / totalAttempts) * 100 : 100;

    // Check if provider is active (participated in recent sessions or has recent messages)
    const isActive = stats.lastUsed > Date.now() - 3600000; // Active if used in last hour

    return {
      provider,
      totalMessages: stats.messages,
      totalTokens: stats.tokens,
      avgResponseTime: Math.round(avgResponseTime * 100) / 100,
      successRate: Math.round(successRate * 10) / 10,
      lastUsed: stats.lastUsed || 0,
      isActive,
    };
  });
}

// Broadcast event to all SSE clients
function broadcastSSE(event: string, data: unknown) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((client) => {
    try {
      client.write(message);
    } catch (writeError) {
      // Log the error for debugging before removing the client
      console.warn(`[RealtimeSessions] SSE client write failed, removing client:`, writeError instanceof Error ? writeError.message : writeError);
      sseClients.delete(client);
      sseClientTimestamps.delete(client);
    }
  });
}

// Helper function for sleep
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Split text into chunks for streaming effect
function splitIntoChunks(text: string, chunkSize: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push(text.slice(i, i + chunkSize));
  }
  return chunks;
}

// Parse structured JSON action plan from conclusion text (Data Blindness Stage 3)
function parseActionPlan(conclusion: string): any {
  try {
    const jsonMatch = conclusion.match(/```json\s*\n([\s\S]*?)\n\s*```/);
    if (jsonMatch) {
      const plan = JSON.parse(jsonMatch[1]);
      console.log(`[RealtimeSessions] Parsed actionable conclusion: root_cause="${plan.root_cause}", ${plan.action_plan?.length || 0} actions`);
      return plan;
    }
  } catch (e) {
    console.warn('[RealtimeSessions] Failed to parse JSON action plan from conclusion:', e);
  }
  return null;
}

// NOTE: simulateDiscussion() mock function has been removed
// All discussion endpoints now use runRealDiscussion() which calls actual NCO Gateway

// Helper to send JSON response
function sendJSON(res: ServerResponse, data: unknown, statusCode = 200) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

// Constants for request body size limit
const MAX_BODY_SIZE = 1024 * 1024; // 1MB limit for request body

// Helper to parse JSON body with size limit (DoS protection)
async function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;

    const timeout = setTimeout(() => {
      req.destroy();
      reject(new Error('Request timeout'));
    }, 30000); // 30 second timeout

    req.on('data', (chunk: Buffer | string) => {
      size += chunk.length;
      if (size > MAX_BODY_SIZE) {
        clearTimeout(timeout);
        req.destroy();
        reject(new Error(`Request body exceeds ${MAX_BODY_SIZE} bytes limit`));
        return;
      }
      body += chunk.toString();
    });

    req.on('end', () => {
      clearTimeout(timeout);
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });

    req.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

export function realtimeSessionsPlugin(): Plugin {
  return {
    name: 'vite-realtime-sessions-plugin',

    // Cleanup on bundle close
    closeBundle() {
      stopPeriodicCleanup();

      // Close all SSE connections
      sseClients.forEach((client) => {
        try {
          client.end();
        } catch {
          // Connection already closed
        }
      });
      sseClients.clear();
      sseClientTimestamps.clear();

      console.log('[RealtimeSessions] All resources cleaned up');
    },

    configureServer(server: ViteDevServer) {
      console.log('[RealtimeSessions] Plugin configureServer called');

      // Initialize sample data
      initSampleData();

      // Start periodic cleanup
      startPeriodicCleanup();

      // Start auto-trigger for CLI AI conversations
      // This monitors NCO Gateway /api/tasks and displays CLI work in the dashboard
      startAutoTrigger();

      // Cleanup on server close
      server.httpServer?.on('close', () => {
        stopPeriodicCleanup();
        stopAutoTrigger();

        // Close all SSE connections
        sseClients.forEach((client) => {
          try {
            client.end();
          } catch {
            // Connection already closed
          }
        });
        sseClients.clear();
        sseClientTimestamps.clear();

        console.log('[RealtimeSessions] Server closed, all resources cleaned up');
      });

      console.log('[RealtimeSessions] Plugin loaded with SSE streaming support');

      // ========================================
      // WebSocket Connection to NCO Backend (Pipeline Events)
      // 백엔드 WebSocket에서 파이프라인 이벤트를 수신하여 SSE로 전달
      // ========================================
      let pipelineWs: import('ws').WebSocket | null = null;
      let pipelineReconnectTimer: NodeJS.Timeout | null = null;

      const connectPipelineWebSocket = async () => {
        try {
          const WebSocket = (await import('ws')).default;
          pipelineWs = new WebSocket('ws://localhost:6201');

          pipelineWs.on('open', () => {
            console.log('[RealtimeSessions] Connected to NCO WebSocket for pipeline events');
          });

          pipelineWs.on('message', (data: Buffer) => {
            try {
              const event = JSON.parse(data.toString());

              // Debug: Log ALL incoming events
              if (event.type && event.type !== 'heartbeat') {
                console.log('[RealtimeSessions] WS event received:', event.type);
              }

              // Forward pipeline events to SSE clients
              if (event.type?.startsWith('pipeline:')) {
                console.log('[RealtimeSessions] Pipeline event:', event.type);
                broadcastSSE('pipeline_update', {
                  stage: event.stage || event.log?.stage,
                  progress: event.progress,
                  sessionId: event.sessionId,
                  log: event.log?.message || event.message,
                  logType: event.log?.type || 'info',
                  ai: event.log?.ai || event.ai || 'supervisor',
                  retryCount: event.retryCount,
                  planId: event.planId,
                  taskIds: event.taskIds,
                  errors: event.errors,
                });
              }

              // Forward discussion events with AI response previews
              if (event.type?.startsWith('discussion:')) {
                // Handle discussion:started - create session in dashboard
                if (event.type === 'discussion:started') {
                  console.log('[RealtimeSessions] New discussion from NCO API:', event.discussionId);

                  // Create session in sessionsStore
                  const newSession: RealtimeSession = {
                    id: event.sessionId || event.discussionId,
                    topic: event.topic || 'NCO Discussion',
                    participants: event.providers || [],
                    status: 'active',
                    createdAt: event.timestamp || Date.now(),
                    mode: 'discussion',
                    workspaceName: event.workspace || 'NCO-Dashboard',
                    messageCount: 0,
                  };

                  sessionsStore.set(newSession.id, newSession);
                  messagesStore.set(newSession.id, []);

                  // Save to SQLite for persistence
                  saveSessionToDB(newSession as DiscussionSession);

                  // Broadcast to SSE clients
                  broadcastSSE('session_created', {
                    session: newSession,
                    mode: 'discussion',
                    source: 'nco-api',
                  });
                }

                // Handle discussion:provider_completed - add message
                if (event.type === 'discussion:provider_completed') {
                  console.log('[RealtimeSessions] provider_completed event:', {
                    ai: event.ai,
                    hasFullResponse: !!event.fullResponse,
                    hasResponsePreview: !!event.responsePreview,
                    sessionId: event.sessionId || event.discussionId,
                  });
                }
                if (event.type === 'discussion:provider_completed' && (event.fullResponse || event.responsePreview)) {
                  const sessionId = event.sessionId || event.discussionId;
                  const content = event.fullResponse || event.responsePreview; // Prefer full response

                  // Create message object
                  const message: RealtimeMessage = {
                    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    sessionId,
                    ai: event.ai,
                    content,
                    timestamp: event.timestamp || Date.now(),
                    tokenCount: event.tokenCount || 0,
                  };

                  // Store message in memory
                  const sessionMessages = messagesStore.get(sessionId) || [];
                  sessionMessages.push(message);
                  messagesStore.set(sessionId, sessionMessages);

                  // Save message to SQLite for persistence
                  saveMessageToDB(message);

                  // Update session message count
                  const session = sessionsStore.get(sessionId);
                  if (session) {
                    session.messageCount = sessionMessages.length;
                    session.lastActivity = Date.now();
                    sessionsStore.set(sessionId, session);
                  }

                  broadcastSSE('new_message', {
                    sessionId,
                    id: message.id,
                    ai: event.ai,
                    content, // Full content
                    timestamp: event.timestamp,
                    round: event.currentRound,
                    tokenCount: event.tokenCount || 0,
                  });
                }

                // Handle discussion:completed
                if (event.type === 'discussion:completed') {
                  const sessionId = event.sessionId || event.discussionId;
                  const session = sessionsStore.get(sessionId);
                  if (session) {
                    session.status = 'completed';
                    sessionsStore.set(sessionId, session);
                  }

                  // Update session status in SQLite
                  updateSessionStatusInDB(sessionId, 'completed');

                  // Generate AI Commander conclusion
                  const messages = messagesStore.get(sessionId) || [];
                  const commanderInfo = getCommanderInfo();

                  // Create conclusion from collected key points
                  let conclusionContent = '';
                  if (commanderState.context) {
                    const ctx = commanderState.context;
                    conclusionContent = `## 토론 결론\n\n`;
                    conclusionContent += `**주제:** ${ctx.topic}\n\n`;

                    if (ctx.keyPoints.length > 0) {
                      conclusionContent += `### 주요 포인트\n`;
                      ctx.keyPoints.forEach((point, i) => {
                        conclusionContent += `${i + 1}. ${point}\n`;
                      });
                      conclusionContent += `\n`;
                    }

                    if (ctx.agreements.length > 0) {
                      conclusionContent += `### 합의된 의견\n`;
                      conclusionContent += `참여 AI: ${ctx.agreements.join(', ')}\n\n`;
                    }

                    if (ctx.disagreements.length > 0) {
                      conclusionContent += `### 이견 사항\n`;
                      conclusionContent += `참여 AI: ${ctx.disagreements.join(', ')}\n\n`;
                    }

                    conclusionContent += `### 요약\n`;
                    conclusionContent += `총 ${ctx.messageCount}개의 메시지가 교환되었으며, `;
                    conclusionContent += `${session?.participants?.length || 0}개의 AI가 참여했습니다.\n`;
                    conclusionContent += `\n_지휘관: ${commanderInfo.activeName}_`;
                  } else {
                    conclusionContent = `토론이 완료되었습니다. 총 ${messages.length}개의 응답이 수집되었습니다.\n\n_지휘관: ${commanderInfo.activeName}_`;
                  }

                  // Broadcast conclusion message
                  const conclusionMessage = {
                    id: `conclusion_${sessionId}_${Date.now()}`,
                    sessionId,
                    ai: commanderInfo.active,
                    content: conclusionContent,
                    timestamp: Date.now(),
                    type: 'conclusion' as const,
                    isConclusion: true,
                    commanderName: commanderInfo.activeName,
                  };

                  // Add conclusion to messages store
                  if (!messagesStore.has(sessionId)) {
                    messagesStore.set(sessionId, []);
                  }
                  messagesStore.get(sessionId)!.push(conclusionMessage);

                  // Broadcast conclusion via SSE
                  broadcastSSE('message_complete', {
                    sessionId,
                    message: conclusionMessage,
                  });

                  broadcastSSE('session_completed', {
                    sessionId,
                    status: 'completed',
                    totalResponses: event.totalResponses,
                    conclusion: conclusionContent,
                    commanderName: commanderInfo.activeName,
                  });
                }
              }
            } catch (parseError) {
              console.warn('[RealtimeSessions] Failed to parse WebSocket message:', parseError);
            }
          });

          pipelineWs.on('close', () => {
            console.log('[RealtimeSessions] NCO WebSocket disconnected, reconnecting in 5s...');
            pipelineReconnectTimer = setTimeout(connectPipelineWebSocket, 5000);
          });

          pipelineWs.on('error', (err: Error) => {
            console.warn('[RealtimeSessions] NCO WebSocket error:', err.message);
          });
        } catch (err) {
          console.warn('[RealtimeSessions] Failed to connect to NCO WebSocket:', err);
          pipelineReconnectTimer = setTimeout(connectPipelineWebSocket, 5000);
        }
      };

      // Start WebSocket connection
      connectPipelineWebSocket();

      // Cleanup WebSocket on server close
      server.httpServer?.on('close', () => {
        if (pipelineReconnectTimer) {
          clearTimeout(pipelineReconnectTimer);
        }
        if (pipelineWs) {
          pipelineWs.close();
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const fullUrl = req.url || '';
        const [url, queryString] = fullUrl.split('?');
        const searchParams = new URLSearchParams(queryString || '');

        // Handle CORS preflight
        if (req.method === 'OPTIONS' && (url.startsWith('/api/realtime/') || url === '/api/ai-providers/usage-stats')) {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          });
          res.end();
          return;
        }

        // GET /api/realtime/commander - Get commander status
        if (req.method === 'GET' && url === '/api/realtime/commander') {
          const info = getCommanderInfo();
          return sendJSON(res, {
            commander: info,
            hierarchy: {
              description: 'AI Commander Hierarchy for NCO Collaboration',
              primary: {
                role: 'Primary Commander',
                ai: info.primary.id,
                name: info.primary.name,
                intelligence: info.primary.intelligence,
                status: info.primary.status,
                responsibilities: [
                  'Maintain context across discussions',
                  'Control discussion flow and direction',
                  'Ensure AIs stay on topic',
                  'Aggregate and summarize conclusions',
                ],
              },
              deputy: {
                role: 'Deputy Commander',
                ai: info.deputy.id,
                name: info.deputy.name,
                intelligence: info.deputy.intelligence,
                status: info.deputy.status,
                responsibilities: [
                  'Backup when primary is unavailable',
                  'Assist with context management',
                  'Provide fallback coordination',
                ],
              },
            },
            activeCommander: {
              id: info.active,
              name: info.activeName,
            },
            context: info.context,
          });
        }

        // GET /api/realtime/stream - SSE stream for real-time updates
        if (req.method === 'GET' && url === '/api/realtime/stream') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          });

          // Send initial connection event
          res.write(`event: connected\ndata: ${JSON.stringify({ timestamp: Date.now() })}\n\n`);

          // Get in-memory sessions
          const realtimeSessions = Array.from(sessionsStore.values());
          const realtimeIds = new Set(realtimeSessions.map(s => s.id));

          // Fetch DB sessions and merge with in-memory sessions
          const fetchDbSessions = () => new Promise<DiscussionSession[]>((resolve) => {
            const options = {
              hostname: 'localhost',
              port: 6260,
              path: '/api/discussions/recent',
              method: 'GET',
            };

            const dbReq = http.request(options, (dbRes) => {
              let data = '';
              dbRes.on('data', (chunk) => { data += chunk; });
              dbRes.on('end', () => {
                try {
                  const parsed = JSON.parse(data);
                  const dbSessions = (parsed.discussions || []).map((d: Record<string, unknown>) => ({
                    id: d.id as string,
                    topic: d.topic as string,
                    participants: Array.isArray(d.participants) ? d.participants : JSON.parse((d.participants_json as string) || '[]'),
                    status: (d.status as DiscussionSession['status']) || 'completed',
                    createdAt: new Date(d.created_at as string).getTime(),
                    messageCount: (d.message_count as number) || 0,
                    mode: d.mode as string,
                    conclusion: d.conclusion as string,
                    commanderName: d.commander_name as string,
                  }));
                  // Filter out sessions already in realtime store
                  const uniqueDbSessions = dbSessions.filter((s: DiscussionSession) => !realtimeIds.has(s.id));
                  resolve(uniqueDbSessions);
                } catch {
                  resolve([]);
                }
              });
            });

            dbReq.on('error', () => resolve([]));
            dbReq.setTimeout(3000, () => {
              dbReq.destroy();
              resolve([]);
            });
            dbReq.end();
          });

          // Clean stale SSE clients and check limit BEFORE writing any data
          if (sseClients.size >= MAX_SSE_CLIENTS) {
            const now = Date.now();
            for (const [client, ts] of sseClientTimestamps) {
              if (now - ts > SSE_CLIENT_TIMEOUT_MS) {
                sseClients.delete(client);
                sseClientTimestamps.delete(client);
                try { client.end(); } catch { /* ignore */ }
              }
            }
            // If still at limit, reject new connection (before any headers/data sent)
            if (sseClients.size >= MAX_SSE_CLIENTS) {
              res.writeHead(503, { 'Content-Type': 'text/plain' });
              res.end('Too many SSE connections');
              return;
            }
          }

          // Add to clients with timestamp for TTL tracking
          sseClients.add(res);
          sseClientTimestamps.set(res, Date.now());
          console.log(`[RealtimeSessions] SSE client connected (total: ${sseClients.size})`);

          // Send combined sessions (realtime first, then DB)
          fetchDbSessions().then((dbSessions) => {
            const allSessions = [...realtimeSessions, ...dbSessions];
            console.log(`[RealtimeSessions] SSE init: ${realtimeSessions.length} realtime + ${dbSessions.length} DB = ${allSessions.length} total`);
            res.write(`event: init\ndata: ${JSON.stringify({ sessions: allSessions })}\n\n`);
          }).catch(() => {
            // Fallback to just realtime sessions
            res.write(`event: init\ndata: ${JSON.stringify({ sessions: realtimeSessions })}\n\n`);
          });

          // Handle disconnect
          req.on('close', () => {
            sseClients.delete(res);
            sseClientTimestamps.delete(res);
            console.log(`[RealtimeSessions] SSE client disconnected (total: ${sseClients.size})`);
          });

          // Keep connection alive with heartbeat (also updates timestamp to prevent TTL eviction)
          const heartbeat = setInterval(() => {
            try {
              res.write(`event: heartbeat\ndata: ${JSON.stringify({ timestamp: Date.now() })}\n\n`);
              // Update timestamp on successful heartbeat to keep connection alive
              sseClientTimestamps.set(res, Date.now());
            } catch {
              clearInterval(heartbeat);
              sseClients.delete(res);
              sseClientTimestamps.delete(res);
            }
          }, 30000);

          return; // Keep connection open
        }

        // POST /api/realtime/broadcast - Allow external agents to broadcast events
        if (req.method === 'POST' && url === '/api/realtime/broadcast') {
          try {
            const body = await parseBody(req);
            const { event, data } = body;
            
            if (!event || !data) {
              return sendJSON(res, { error: 'Missing event or data' }, 400);
            }

            broadcastSSE(event as string, data);
            return sendJSON(res, { success: true, count: sseClients.size });
          } catch (e) {
            return sendJSON(res, { error: String(e) }, 500);
          }
        }

        // GET /api/web-downloader/latest - Get latest snapshot JSON
        if (req.method === 'GET' && url === '/api/web-downloader/latest') {
          try {
            const snapshotPath = path.resolve(process.cwd(), 'output/snapshot.json');
            const fs = await import('fs');
            if (fs.existsSync(snapshotPath)) {
              const content = fs.readFileSync(snapshotPath, 'utf8');
              res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
              res.end(content);
            } else {
              sendJSON(res, { error: 'No snapshot found' }, 404);
            }
          } catch (e) {
            sendJSON(res, { error: String(e) }, 500);
          }
          return;
        }

        // GET /api/web-downloader/latest/image - Get latest snapshot screenshot
        if (req.method === 'GET' && url === '/api/web-downloader/latest/image') {
          try {
            const imagePath = path.resolve(process.cwd(), 'output/fullpage.jpg');
            const fs = await import('fs');
            if (fs.existsSync(imagePath)) {
              const content = fs.readFileSync(imagePath);
              res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Access-Control-Allow-Origin': '*' });
              res.end(content);
            } else {
              sendJSON(res, { error: 'No screenshot found' }, 404);
            }
          } catch (e) {
            sendJSON(res, { error: String(e) }, 500);
          }
          return;
        }

        if (req.method === 'GET' && url === '/api/web-downloader/latest') {
          try {
            const snapshotPath = path.resolve(process.cwd(), 'output/snapshot.json');
            const fs = await import('fs');
            if (fs.existsSync(snapshotPath)) {
              const content = fs.readFileSync(snapshotPath, 'utf8');
              res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
              res.end(content);
            } else {
              sendJSON(res, { error: 'No snapshot found' }, 404);
            }
          } catch (e) {
            sendJSON(res, { error: String(e) }, 500);
          }
          return;
        }

        if (req.method === 'GET' && url === '/api/web-downloader/latest/image') {
          try {
            const imagePath = path.resolve(process.cwd(), 'output/fullpage.jpg');
            const fs = await import('fs');
            if (fs.existsSync(imagePath)) {
              const content = fs.readFileSync(imagePath);
              res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Access-Control-Allow-Origin': '*' });
              res.end(content);
            } else {
              sendJSON(res, { error: 'No screenshot found' }, 404);
            }
          } catch (e) {
            sendJSON(res, { error: String(e) }, 500);
          }
          return;
        }

        // POST /api/realtime/start-demo - Start real AI discussion (quick start)
        if (req.method === 'POST' && url === '/api/realtime/start-demo') {
          try {
            const body = await parseBody(req);

            // Allow custom topic or use default
            const topic = (body.topic as string) || 'NCO Dashboard 실시간 협업 시스템 최적화';

            // Validate participants against allowed AI providers
            const defaultParticipants = ['claude-code', 'gemini', 'aider', 'codex', 'opencode'];
            const participantValidation = body.participants
              ? validateParticipants(body.participants)
              : { valid: true, participants: defaultParticipants, invalid: [] };

            if (!participantValidation.valid) {
              return sendJSON(res, {
                error: 'No valid AI providers in participants list',
                invalidParticipants: participantValidation.invalid,
                allowedProviders: Array.from(ALLOWED_AI_PROVIDERS),
              }, 400);
            }

            const participants = participantValidation.participants;
            if (participantValidation.invalid.length > 0) {
              console.warn(`[RealtimeSessions] Filtered invalid participants: ${participantValidation.invalid.join(', ')}`);
            }

            const rounds = (body.rounds as number) || 2;  // Default 2 rounds for quick demo

            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `discussion_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

            const session: DiscussionSession = {
              id: sessionId,
              topic,
              participants,
              status: 'active',
              createdAt: Date.now(),
              messageCount: 0,
              lastActivity: Date.now(),
              round: 0,
              mode: 'discussion',
              workspaceId,
              workspaceName,
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            // Save session to DB immediately for persistence
            saveSessionToDB(session as DiscussionSession);

            // Broadcast session created
            broadcastSSE('session_created', {
              session: {
                id: session.id,
                topic: session.topic,
                participants: session.participants,
                status: session.status,
                createdAt: session.createdAt,
                mode: session.mode,
                workspaceName: session.workspaceName,
              },
            });

            // Start REAL discussion in background (not mock simulation)
            console.log(`[RealtimeSessions] Starting real discussion: ${sessionId}, topic: ${topic}, rounds: ${rounds}`);
            runRealDiscussion(session, rounds).catch((err) => {
              console.error(`[RealtimeSessions] Discussion failed:`, err);
              session.status = 'failed';
              sessionsStore.set(sessionId, session);
              broadcastSSE('session_failed', { sessionId, error: String(err) });
            });

            return sendJSON(res, {
              session,
              message: '실시간 AI 토론이 시작되었습니다 (실제 API 호출)',
              mode: 'discussion',
              rounds,
            }, 201);
          } catch (error) {
            console.error('[RealtimeSessions] Failed to start demo:', error);
            return sendJSON(res, { error: 'Failed to start discussion' }, 500);
          }
        }

        // GET /api/realtime/sessions - List all sessions (with workspace filter for isolation)
        if (req.method === 'GET' && (url === '/api/realtime/sessions' || url.startsWith('/api/realtime/sessions?'))) {
          // Parse query parameters for workspace isolation
          const urlObj = new URL(url, `http://${req.headers.host || 'localhost'}`);
          const workspaceFilter = urlObj.searchParams.get('workspace');

          let sessions = Array.from(sessionsStore.values())
            .map(session => ({
              ...session,
              // v2.2: Apply mode inference for sessions without explicit mode
              mode: session.mode && session.mode !== 'discussion'
                ? session.mode
                : inferModeFromTopic(session.topic, session.mode),
            }));

          // Apply workspace filter for strict isolation (if provided and not 'all')
          if (workspaceFilter && workspaceFilter !== 'all') {
            const wsLower = workspaceFilter.toLowerCase();
            sessions = sessions.filter(session =>
              session.workspaceName?.toLowerCase() === wsLower ||
              session.workspaceId?.toLowerCase() === wsLower
            );
          }

          // Sort by creation time (newest first)
          sessions.sort((a, b) => b.createdAt - a.createdAt);
          return sendJSON(res, { sessions, total: sessions.length, workspace: workspaceFilter || 'all' });
        }

        // GET /api/realtime/sessions/:id - Get session details
        const sessionMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)$/);
        if (req.method === 'GET' && sessionMatch) {
          const sessionId = sessionMatch[1];
          const session = sessionsStore.get(sessionId);

          if (!session) {
            return sendJSON(res, { error: 'Session not found' }, 404);
          }

          return sendJSON(res, { session });
        }

        // PUT /api/realtime/sessions/:id - Update session
        const updateSessionMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)$/);
        if (req.method === 'PUT' && updateSessionMatch) {
          try {
            const sessionId = updateSessionMatch[1];
            const session = sessionsStore.get(sessionId);

            if (!session) {
              return sendJSON(res, { error: 'Session not found' }, 404);
            }

            const body = await parseBody(req);

            // Optimistic locking: check version if provided
            if (body.version !== undefined) {
              const currentVersion = session.version ?? 0;
              const providedVersion = typeof body.version === 'number' ? body.version : parseInt(body.version as string, 10);
              if (!Number.isNaN(providedVersion) && providedVersion !== currentVersion) {
                return sendJSON(res, {
                  error: 'Conflict: Session was modified by another request',
                  currentVersion,
                  providedVersion,
                }, 409);
              }
            }

            // Update session fields with validation
            if (body.topic !== undefined) {
              if (typeof body.topic !== 'string') {
                return sendJSON(res, { error: 'Topic must be a string' }, 400);
              }
              session.topic = body.topic;
            }
            if (body.participants !== undefined) {
              const validation = validateParticipants(body.participants);
              if (!validation.valid) {
                return sendJSON(res, {
                  error: 'Participants must contain at least one valid AI provider',
                  invalidParticipants: validation.invalid,
                  allowedProviders: Array.from(ALLOWED_AI_PROVIDERS),
                }, 400);
              }
              if (validation.invalid.length > 0) {
                console.warn(`[RealtimeSessions] Filtered out invalid participants: ${validation.invalid.join(', ')}`);
              }
              session.participants = validation.participants;
            }
            if (body.workspaceName !== undefined) {
              if (typeof body.workspaceName !== 'string') {
                return sendJSON(res, { error: 'workspaceName must be a string' }, 400);
              }
              session.workspaceName = body.workspaceName;
            }
            if (body.workspaceId !== undefined) {
              if (typeof body.workspaceId !== 'string') {
                return sendJSON(res, { error: 'workspaceId must be a string' }, 400);
              }
              session.workspaceId = body.workspaceId;
            }
            if (body.status !== undefined) {
              const validStatuses = ['active', 'paused', 'completed', 'failed'];
              if (!validStatuses.includes(body.status as string)) {
                return sendJSON(res, { error: `Status must be one of: ${validStatuses.join(', ')}` }, 400);
              }
              session.status = body.status as DiscussionSession['status'];
            }

            // Increment version for optimistic locking
            session.version = (session.version ?? 0) + 1;
            session.lastActivity = Date.now();
            sessionsStore.set(sessionId, session);

            // Broadcast update to all SSE clients
            broadcastSSE('session_updated', {
              sessionId,
              session,
            });

            console.log(`[RealtimeSessions] Updated session: ${sessionId}`, {
              topic: session.topic,
              participants: session.participants.length,
              workspaceName: session.workspaceName,
              version: session.version,
            });

            return sendJSON(res, { success: true, session });
          } catch (error) {
            console.error('[RealtimeSessions] Failed to update session:', error);
            return sendJSON(res, { error: 'Failed to update session' }, 500);
          }
        }

        // DELETE /api/realtime/sessions/:id - Delete session (memory + DB)
        const deleteSessionMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)$/);
        if (req.method === 'DELETE' && deleteSessionMatch) {
          const sessionId = deleteSessionMatch[1];

          // Delete from memory
          const hadSession = sessionsStore.has(sessionId);
          sessionsStore.delete(sessionId);
          messagesStore.delete(sessionId);

          // Also try to delete from DB
          try {
            await fetchWithTimeout(`http://localhost:6260/api/discussions/${sessionId}`, {
              method: 'DELETE',
            });
          } catch {
            // Ignore DB delete errors - session might only exist in memory
          }

          // Broadcast deletion to SSE clients
          broadcastSSE('session_deleted', { sessionId });

          console.log(`[RealtimeSessions] Deleted session: ${sessionId} (was in memory: ${hadSession})`);
          return sendJSON(res, { success: true, deleted: sessionId });
        }

        // GET /api/realtime/sessions/:id/messages - Get session messages
        const messagesMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)\/messages$/);
        if (req.method === 'GET' && messagesMatch) {
          const sessionId = messagesMatch[1];
          let messages = messagesStore.get(sessionId) || [];

          // If no messages in memory, try to fetch from DB
          if (messages.length === 0) {
            try {
              const dbMessages = await new Promise<RealtimeMessage[]>((resolve) => {
                const options = {
                  hostname: 'localhost',
                  port: 6260,
                  path: `/api/discussions/${sessionId}`,
                  method: 'GET',
                };

                const dbReq = http.request(options, (dbRes) => {
                  let data = '';
                  dbRes.on('data', (chunk) => { data += chunk; });
                  dbRes.on('end', () => {
                    try {
                      const parsed = JSON.parse(data);
                      if (parsed.messages && Array.isArray(parsed.messages)) {
                        const converted = parsed.messages.map((m: Record<string, unknown>) => ({
                          id: m.id as string,
                          sessionId: m.session_id as string || sessionId,
                          ai: m.ai_provider as string,
                          content: m.content as string,
                          timestamp: new Date(m.timestamp as string).getTime(),
                          tokenCount: m.token_count as number || 0,
                          type: m.message_type as 'message' | 'thinking' | 'conclusion' || 'message',
                        }));
                        resolve(converted);
                      } else {
                        resolve([]);
                      }
                    } catch {
                      resolve([]);
                    }
                  });
                });

                dbReq.on('error', () => resolve([]));
                dbReq.setTimeout(3000, () => {
                  dbReq.destroy();
                  resolve([]);
                });
                dbReq.end();
              });

              if (dbMessages.length > 0) {
                messages = dbMessages;
                // Cache in memory for subsequent requests
                messagesStore.set(sessionId, messages);
                console.log(`[RealtimeSessions] Loaded ${messages.length} messages from DB for session: ${sessionId}`);
              }
            } catch (error) {
              console.error('[RealtimeSessions] Failed to load messages from DB:', error);
            }
          }

          return sendJSON(res, {
            messages: messages.sort((a, b) => a.timestamp - b.timestamp),
            total: messages.length,
          });
        }

        // GET /api/realtime/sessions/:id/quality - Get discussion quality metrics
        const qualityMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)\/quality$/);
        if (req.method === 'GET' && qualityMatch) {
          const sessionId = qualityMatch[1];
          const session = sessionsStore.get(sessionId);
          if (!session) {
            return sendJSON(res, { error: 'Session not found' }, 404);
          }
          const messages = messagesStore.get(sessionId) || [];
          const qualityMetrics = evaluateDiscussionQuality(session, messages);
          return sendJSON(res, {
            sessionId,
            topic: session.topic,
            status: session.status,
            messageCount: messages.length,
            qualityMetrics,
          });
        }

        // POST /api/realtime/sessions - Create new session
        if (req.method === 'POST' && url === '/api/realtime/sessions') {
          try {
            const body = await parseBody(req);
            const sessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const topic = (body.topic as string) || 'Untitled Discussion';
            const now = Date.now();

            // Determine trigger source from request body or default to manual
            const triggerType = (body.triggerType as string) || 'manual';
            const triggerSourceName = (body.triggerSource as string) || 'Dashboard UI (수동 생성)';

            const session: DiscussionSession = {
              id: sessionId,
              topic,
              participants: (body.participants as string[]) || [],
              status: 'active',
              createdAt: now,
              messageCount: 0,
              lastActivity: now,
              // v2.2: Infer mode from topic or use provided mode
              mode: (body.mode as CollaborationMode) || inferModeFromTopic(topic),
              triggerSource: {
                type: triggerType as 'auto_trigger' | 'slash_command' | 'manual' | 'api' | 'hook',
                source: triggerSourceName,
                timestamp: now,
              },
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            // Save session to SQLite for persistence
            saveSessionToDB(session);

            // Broadcast to SSE clients
            broadcastSSE('session_created', { session });

            return sendJSON(res, { session }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to create session' }, 500);
          }
        }

        // POST /api/realtime/sessions/:id/messages - Add message to session
        const addMessageMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)\/messages$/);
        if (req.method === 'POST' && addMessageMatch) {
          try {
            const sessionId = addMessageMatch[1];
            const session = sessionsStore.get(sessionId);

            if (!session) {
              return sendJSON(res, { error: 'Session not found' }, 404);
            }

            const body = await parseBody(req);
            const message: RealtimeMessage = {
              id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
              sessionId,
              ai: body.ai as string,
              content: body.content as string,
              timestamp: Date.now(),
              tokenCount: body.tokenCount as number | undefined,
            };

            const messages = messagesStore.get(sessionId) || [];
            messages.push(message);
            messagesStore.set(sessionId, messages);

            // Save message to SQLite for persistence
            saveMessageToDB(message);

            // Update session
            session.messageCount = messages.length;
            session.lastActivity = Date.now();
            session.currentSpeaker = body.ai as string;
            sessionsStore.set(sessionId, session);

            // Broadcast to SSE clients
            broadcastSSE('message_complete', { sessionId, message });

            return sendJSON(res, { message }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to add message' }, 500);
          }
        }

        // POST /api/realtime/sessions/:id/generate-conclusion - Generate conclusion for a completed session
        const genConclusionMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)\/generate-conclusion$/);
        if (req.method === 'POST' && genConclusionMatch) {
          try {
            const sessionId = genConclusionMatch[1];
            const session = sessionsStore.get(sessionId);

            if (!session) {
              return sendJSON(res, { error: 'Session not found' }, 404);
            }

            // Get messages for context
            const messages = messagesStore.get(sessionId) || [];

            // Build context for conclusion
            const keyPoints: string[] = [];
            messages.forEach(m => {
              const content = m.content.substring(0, 2000); // Increased from 200 to 2000 for better context
              if (!keyPoints.includes(content)) {
                keyPoints.push(content);
              }
            });

            // Update commander context
            commanderState.context = {
              sessionId,
              topic: session.topic,
              currentFocus: session.topic,
              keyPoints: keyPoints.slice(-10),
              agreements: [],
              disagreements: [],
              messageCount: messages.length,
            };

            // Generate conclusion using commander directive
            const conclusion = await getCommanderDirective('conclude', session.round || 1);

            // Update session with conclusion
            session.conclusion = conclusion;
            session.commanderName = AI_DISPLAY_NAMES[getActiveCommander()];
            sessionsStore.set(sessionId, session);

            // Update in database
            try {
              const dbPath = path.resolve(process.cwd(), 'db/nco.db');
              const db = getDB();
              const stmt = db.prepare(`
                UPDATE DiscussionSession
                SET conclusion = ?, commander_name = ?
                WHERE id = ?
              `);
              stmt.run(conclusion, session.commanderName, sessionId);
              // db.close() removed - shared singleton managed by db-manager
              console.log(`[RealtimeSessions] Updated conclusion for session: ${sessionId}`);
            } catch (dbError) {
              console.error('[RealtimeSessions] Failed to update conclusion in DB:', dbError);
            }

            // Broadcast update
            broadcastSSE('conclusion_generated', {
              sessionId,
              conclusion,
              commanderName: session.commanderName,
            });

            return sendJSON(res, {
              success: true,
              conclusion,
              commanderName: session.commanderName,
              sessionId,
            });
          } catch (error) {
            console.error('[RealtimeSessions] Failed to generate conclusion:', error);
            return sendJSON(res, { error: 'Failed to generate conclusion' }, 500);
          }
        }

        // GET /api/realtime/sessions/:id/tasks - Get tasks linked to a discussion session
        const sessionTasksMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)\/tasks$/);
        if (req.method === 'GET' && sessionTasksMatch) {
          try {
            const sessionId = sessionTasksMatch[1];

            // Query tasks linked to this discussion (via sourceDiscussionId or planId with sourceDiscussionId)
            const dbPath = path.resolve(process.cwd(), 'db/nco.db');
            const db = getDB();

            // Check if Task table has sourceDiscussionId column
            const taskColumns = db.pragma('table_info(Task)') as Array<{ name: string }>;
            const hasSourceDiscussionId = taskColumns.some(c => c.name === 'sourceDiscussionId');

            let tasks: any[] = [];

            if (hasSourceDiscussionId) {
              // Direct query for tasks with sourceDiscussionId
              const stmt = db.prepare(`
                SELECT * FROM Task
                WHERE sourceDiscussionId = ? OR planId IN (
                  SELECT id FROM Plan WHERE sourceDiscussionId = ?
                )
                ORDER BY createdAt DESC
                LIMIT 100
              `);
              tasks = stmt.all(sessionId, sessionId);
            } else {
              // Fallback: query via metadata JSON or Plan linkage only
              const stmt = db.prepare(`
                SELECT t.* FROM Task t
                INNER JOIN Plan p ON t.planId = p.id
                WHERE p.sourceDiscussionId = ?
                ORDER BY t.createdAt DESC
                LIMIT 100
              `);
              try {
                tasks = stmt.all(sessionId);
              } catch {
                // Plan table might not have sourceDiscussionId either
                tasks = [];
              }
            }

            // Also check localStorage-style in-memory data
            const session = sessionsStore.get(sessionId);
            const linkedTaskIds = session?.kanbanTaskIds || [];

            if (linkedTaskIds.length > 0 && tasks.length === 0) {
              // Fetch tasks by IDs
              const placeholders = linkedTaskIds.map(() => '?').join(',');
              const stmtByIds = db.prepare(`
                SELECT * FROM Task WHERE id IN (${placeholders})
              `);
              tasks = stmtByIds.all(...linkedTaskIds);
            }

            // db.close() removed - shared singleton managed by db-manager

            // Enrich with status summary
            const statusSummary = {
              total: tasks.length,
              pending: tasks.filter((t: any) => t.status === 'pending').length,
              in_progress: tasks.filter((t: any) => t.status === 'in_progress').length,
              completed: tasks.filter((t: any) => t.status === 'completed').length,
              blocked: tasks.filter((t: any) => t.status === 'blocked').length,
            };

            return sendJSON(res, {
              sessionId,
              tasks,
              summary: statusSummary,
              linkedPlans: session?.planIds || [],
              timestamp: Date.now(),
            });
          } catch (error) {
            console.error('[RealtimeSessions] Failed to get session tasks:', error);
            return sendJSON(res, { error: 'Failed to get session tasks', tasks: [] }, 500);
          }
        }

        // POST /api/realtime/sessions/:id/link-plan - Link a plan to a discussion
        const linkPlanMatch = url.match(/^\/api\/realtime\/sessions\/([^/]+)\/link-plan$/);
        if (req.method === 'POST' && linkPlanMatch) {
          try {
            const sessionId = linkPlanMatch[1];
            const body = await parseBody(req);
            const planId = body.planId as string;

            if (!planId) {
              return sendJSON(res, { error: 'planId is required' }, 400);
            }

            const session = sessionsStore.get(sessionId);
            if (!session) {
              return sendJSON(res, { error: 'Session not found' }, 404);
            }

            // Add planId to session's planIds
            if (!session.planIds) {
              session.planIds = [];
            }
            if (!session.planIds.includes(planId)) {
              session.planIds.push(planId);
            }
            sessionsStore.set(sessionId, session);

            // Update in database if column exists
            try {
              const dbPath = path.resolve(process.cwd(), 'db/nco.db');
              const db = getDB();
              const stmt = db.prepare(`
                UPDATE DiscussionSession
                SET planIds = ?
                WHERE id = ?
              `);
              stmt.run(JSON.stringify(session.planIds), sessionId);
              // db.close() removed - shared singleton managed by db-manager
            } catch (dbError) {
              console.warn('[RealtimeSessions] Failed to update planIds in DB:', dbError);
            }

            return sendJSON(res, {
              success: true,
              sessionId,
              planIds: session.planIds,
            });
          } catch (error) {
            console.error('[RealtimeSessions] Failed to link plan:', error);
            return sendJSON(res, { error: 'Failed to link plan' }, 500);
          }
        }

        // GET /api/ai-providers/usage-stats - Get AI provider usage statistics
        if (req.method === 'GET' && url === '/api/ai-providers/usage-stats') {
          const stats = getUsageStats();
          return sendJSON(res, { stats, timestamp: Date.now() });
        }

        // ============================================================================
        // Real-time NCO Collaboration Modes (with actual AI responses)
        // ============================================================================

        // POST /api/realtime/discussion - Start real-time multi-AI discussion
        if (req.method === 'POST' && url === '/api/realtime/discussion') {
          try {
            const body = await parseBody(req);
            const topic = (body.topic as string) || 'NCO 협업 시스템 최적화';

            // Validate participants
            const defaultParticipants = ['claude-code', 'gemini', 'aider'];
            const participantValidation = body.participants
              ? validateParticipants(body.participants)
              : { valid: true, participants: defaultParticipants, invalid: [] };

            if (!participantValidation.valid) {
              return sendJSON(res, {
                error: 'No valid AI providers in participants list',
                invalidParticipants: participantValidation.invalid,
                allowedProviders: Array.from(ALLOWED_AI_PROVIDERS),
              }, 400);
            }
            const participants = participantValidation.participants;

            const rounds = (body.rounds as number) || 3;
            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `discussion_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const now = Date.now();

            // Determine trigger source
            const triggerType = (body.triggerType as string) || 'api';
            const triggerSourceName = (body.triggerSource as string) || '/nco-discussion 또는 Dashboard API';

            // 구조화된 토론 템플릿 구성
            const rawTemplate = body.promptTemplate as DiscussionPromptTemplate | undefined;
            const promptTemplate: DiscussionPromptTemplate = {
              scope: rawTemplate?.scope || (body.scope as DiscussionScope) || undefined,
              roles: rawTemplate?.roles || autoAssignRoles(participants, topic),
              outputFormat: rawTemplate?.outputFormat || (body.outputFormat as string) || undefined,
              preAnalysis: rawTemplate?.preAnalysis || (body.preAnalysis as string) || undefined,
            };

            const session: DiscussionSession = {
              id: sessionId,
              topic,
              participants,
              status: 'active',
              createdAt: now,
              messageCount: 0,
              lastActivity: now,
              round: 0,
              mode: 'discussion',
              workspaceId,
              workspaceName,
              promptTemplate,
              triggerSource: {
                type: triggerType as 'auto_trigger' | 'slash_command' | 'manual' | 'api' | 'hook',
                source: triggerSourceName,
                timestamp: now,
              },
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            broadcastSSE('session_created', {
              session,
              mode: 'discussion',
            });

            // Start real discussion in background
            runRealDiscussion(session, rounds).catch(console.error);

            return sendJSON(res, { session, mode: 'discussion', message: '실시간 토론이 시작되었습니다' }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to start discussion' }, 500);
          }
        }

        // POST /api/realtime/discussion/with-analysis - 사전 분석 후 토론 시작
        // 먼저 특정 AI에게 코드 분석을 시키고, 그 결과를 토론 프롬프트에 자동 포함
        if (req.method === 'POST' && url === '/api/realtime/discussion/with-analysis') {
          try {
            const body = await parseBody(req);
            const topic = (body.topic as string);
            const analysisTarget = (body.analysisTarget as string); // 분석할 대상 설명
            const analyzerAI = (body.analyzerAI as string) || 'gemini'; // 분석 담당 AI
            const scope = body.scope as DiscussionScope | undefined;

            if (!topic) {
              return sendJSON(res, { error: 'topic은 필수입니다.' }, 400);
            }

            // 1단계: 사전 분석 실행
            const analysisPrompt = [
              `[사전 분석 요청]`,
              `토론 주제: ${topic}`,
              '',
              analysisTarget
                ? `분석 대상: ${analysisTarget}`
                : `토론 주제와 관련된 현재 시스템의 구조와 문제점을 분석하세요.`,
              '',
              scope?.include?.length
                ? `분석 범위: ${scope.include.join(', ')}`
                : '',
              '',
              `[출력 형식]`,
              `1. 현재 상태 요약 (관련 파일, 함수, 데이터 흐름)`,
              `2. 발견된 문제점 (구체적 코드 위치 포함)`,
              `3. 가능한 원인 분석`,
              `4. 토론에서 다뤄야 할 핵심 질문 목록`,
              '',
              `간결하고 사실 기반으로 작성하세요. 해결책 제안은 하지 마세요 (토론에서 다룹니다).`,
            ].filter(Boolean).join('\n');

            console.log(`[RealtimeSessions] Pre-analysis started by ${analyzerAI} for topic: ${topic}`);
            let preAnalysis: string;
            try {
              preAnalysis = await callNCOGateway(analyzerAI, analysisPrompt);
              console.log(`[RealtimeSessions] Pre-analysis completed: ${preAnalysis.length} chars`);
            } catch (analysisError) {
              console.error(`[RealtimeSessions] Pre-analysis failed:`, analysisError);
              preAnalysis = `(사전 분석 실패: ${analyzerAI} 응답 없음. 토론은 사전 분석 없이 진행합니다.)`;
            }

            // 2단계: 분석 결과를 포함하여 토론 시작
            const defaultParticipants = ['claude-code', 'gemini', 'aider'];
            const participantValidation = body.participants
              ? validateParticipants(body.participants)
              : { valid: true, participants: defaultParticipants, invalid: [] };

            if (!participantValidation.valid) {
              return sendJSON(res, {
                error: 'No valid AI providers in participants list',
                invalidParticipants: participantValidation.invalid,
              }, 400);
            }
            const participants = participantValidation.participants;
            const rounds = (body.rounds as number) || 3;

            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `discussion_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const now = Date.now();

            const promptTemplate: DiscussionPromptTemplate = {
              scope: scope || undefined,
              roles: autoAssignRoles(participants, topic),
              preAnalysis,
              outputFormat: (body.outputFormat as string) || undefined,
            };

            const session: DiscussionSession = {
              id: sessionId,
              topic,
              participants,
              status: 'active',
              createdAt: now,
              messageCount: 0,
              lastActivity: now,
              round: 0,
              mode: 'discussion',
              workspaceId,
              workspaceName,
              promptTemplate,
              triggerSource: {
                type: 'api',
                source: '/api/realtime/discussion/with-analysis',
                timestamp: now,
              },
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            broadcastSSE('session_created', {
              session,
              mode: 'discussion',
              preAnalysis: preAnalysis.substring(0, 500) + '...',
              analyzerAI,
            });

            // Start real discussion in background (with pre-analysis embedded)
            runRealDiscussion(session, rounds).catch(console.error);

            return sendJSON(res, {
              session,
              mode: 'discussion',
              preAnalysis: {
                analyzerAI,
                length: preAnalysis.length,
                preview: preAnalysis.substring(0, 300),
              },
              message: `사전 분석(${analyzerAI}) 완료 후 실시간 토론이 시작되었습니다`,
            }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to start discussion with analysis' }, 500);
          }
        }

        // POST /api/realtime/discussion/merge - Start merged discussion from multiple sessions
        if (req.method === 'POST' && url === '/api/realtime/discussion/merge') {
          try {
            const body = await parseBody(req);
            const {
              topic,
              sessionIds,
              contextMode,
              mergedContext,
            } = body as {
              topic: string;
              sessionIds: string[];
              contextMode: 'full' | 'summary' | 'lastN';
              mergedContext: { text: string; sessions: unknown[]; totalMessages: number; estimatedTokens: number };
            };

            if (!topic || !sessionIds?.length || !mergedContext?.text) {
              return sendJSON(res, { error: 'Missing required fields: topic, sessionIds, mergedContext' }, 400);
            }

            // Validate participants
            const defaultParticipants = ['claude-code', 'gemini', 'aider'];
            const participantValidation = body.participants
              ? validateParticipants(body.participants)
              : { valid: true, participants: defaultParticipants, invalid: [] };

            if (!participantValidation.valid) {
              return sendJSON(res, {
                error: 'No valid AI providers in participants list',
                invalidParticipants: participantValidation.invalid,
                allowedProviders: Array.from(ALLOWED_AI_PROVIDERS),
              }, 400);
            }
            const participants = participantValidation.participants;

            const rounds = (body.rounds as number) || 3;
            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `merged_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const session: DiscussionSession = {
              id: sessionId,
              topic: `[통합 토론] ${topic}`,
              participants,
              status: 'active',
              createdAt: Date.now(),
              messageCount: 0,
              lastActivity: Date.now(),
              round: 0,
              mode: 'discussion',
              workspaceId,
              workspaceName,
            };

            sessionsStore.set(sessionId, session);

            // Add context as system message
            const contextMessage: RealtimeMessage = {
              id: `msg_${Date.now()}_context`,
              sessionId,
              ai: 'system',
              content: mergedContext.text,
              timestamp: Date.now(),
              type: 'context',
              round: 0,
            };
            messagesStore.set(sessionId, [contextMessage]);

            broadcastSSE('session_created', {
              session,
              mode: 'discussion',
              isMerged: true,
              sourceSessionIds: sessionIds,
              contextMode,
            });

            // Start real discussion in background with merged context
            runRealDiscussion(session, rounds, mergedContext.text).catch(console.error);

            return sendJSON(res, {
              session,
              mode: 'discussion',
              message: '통합 토론이 시작되었습니다',
              contextIncluded: true,
              sourceSessionCount: sessionIds.length,
              estimatedTokens: mergedContext.estimatedTokens,
            }, 201);
          } catch (error) {
            console.error('[Merge Discussion] Error:', error);
            return sendJSON(res, { error: 'Failed to start merged discussion' }, 500);
          }
        }

        // POST /api/realtime/consensus - Start real-time consensus mode
        if (req.method === 'POST' && url === '/api/realtime/consensus') {
          try {
            const body = await parseBody(req);
            const topic = (body.topic as string) || 'NCO 협업 시스템 최적화';

            // Validate participants
            const defaultParticipants = ['claude-code', 'gemini', 'codex'];
            const participantValidation = body.participants
              ? validateParticipants(body.participants)
              : { valid: true, participants: defaultParticipants, invalid: [] };

            if (!participantValidation.valid) {
              return sendJSON(res, {
                error: 'No valid AI providers in participants list',
                invalidParticipants: participantValidation.invalid,
                allowedProviders: Array.from(ALLOWED_AI_PROVIDERS),
              }, 400);
            }
            const participants = participantValidation.participants;

            const maxRounds = (body.maxRounds as number) || 5;
            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `consensus_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

            // 구조화된 토론 템플릿 구성 (consensus에도 적용)
            const rawTemplate = body.promptTemplate as DiscussionPromptTemplate | undefined;
            const promptTemplate: DiscussionPromptTemplate = {
              scope: rawTemplate?.scope || (body.scope as DiscussionScope) || undefined,
              roles: rawTemplate?.roles || autoAssignRoles(participants, topic),
              outputFormat: rawTemplate?.outputFormat || (body.outputFormat as string) || undefined,
              preAnalysis: rawTemplate?.preAnalysis || (body.preAnalysis as string) || undefined,
            };

            const session: DiscussionSession = {
              id: sessionId,
              topic,
              participants,
              status: 'active',
              createdAt: Date.now(),
              messageCount: 0,
              lastActivity: Date.now(),
              round: 0,
              mode: 'consensus',
              workspaceId,
              workspaceName,
              promptTemplate,
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            broadcastSSE('session_created', {
              session,
              mode: 'consensus',
            });

            // Start real consensus in background
            runRealConsensus(session, maxRounds).catch(console.error);

            return sendJSON(res, { session, mode: 'consensus', message: '실시간 합의 모드가 시작되었습니다' }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to start consensus' }, 500);
          }
        }

        // POST /api/realtime/parallel - Start real-time parallel mode
        if (req.method === 'POST' && url === '/api/realtime/parallel') {
          try {
            const body = await parseBody(req);
            const prompt = (body.prompt as string) || 'NCO 시스템 개선 방안을 제안해주세요';

            // Validate participants
            const defaultParticipants = ['claude-code', 'gemini', 'codex', 'aider'];
            const participantValidation = body.participants
              ? validateParticipants(body.participants)
              : { valid: true, participants: defaultParticipants, invalid: [] };

            if (!participantValidation.valid) {
              return sendJSON(res, {
                error: 'No valid AI providers in participants list',
                invalidParticipants: participantValidation.invalid,
                allowedProviders: Array.from(ALLOWED_AI_PROVIDERS),
              }, 400);
            }
            const participants = participantValidation.participants;
            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `parallel_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const session: DiscussionSession = {
              id: sessionId,
              topic: prompt,
              participants,
              status: 'active',
              createdAt: Date.now(),
              messageCount: 0,
              lastActivity: Date.now(),
              round: 1,
              mode: 'parallel',
              workspaceId,
              workspaceName,
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            broadcastSSE('session_created', {
              session,
              mode: 'parallel',
            });

            // Start real parallel execution in background
            runRealParallel(session, prompt).catch(console.error);

            return sendJSON(res, { session, mode: 'parallel', message: '실시간 병렬 실행이 시작되었습니다' }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to start parallel' }, 500);
          }
        }

        // POST /api/realtime/delegation - Start real-time delegation mode
        if (req.method === 'POST' && url === '/api/realtime/delegation') {
          try {
            const body = await parseBody(req);
            const task = (body.task as string) || '이 작업을 분석하고 해결책을 제시해주세요';
            const delegator = (body.delegator as string) || 'claude-code';
            const delegates = (body.delegates as string[]) || ['gemini', 'codex', 'aider'];
            const criteria = (body.criteria as string) || 'best_quality'; // best_quality, fastest, consensus
            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `delegation_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const session: DiscussionSession = {
              id: sessionId,
              topic: task,
              participants: [delegator, ...delegates],
              status: 'active',
              createdAt: Date.now(),
              messageCount: 0,
              lastActivity: Date.now(),
              round: 1,
              mode: 'delegation',
              workspaceId,
              workspaceName,
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            broadcastSSE('session_created', {
              session,
              mode: 'delegation',
              delegator,
              delegates,
            });

            // Start real delegation execution in background
            runRealDelegation(session, task, delegator, delegates, criteria).catch(console.error);

            return sendJSON(res, { session, mode: 'delegation', message: '실시간 위임 모드가 시작되었습니다' }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to start delegation' }, 500);
          }
        }

        // POST /api/realtime/collaboration - Start collaborative work session
        if (req.method === 'POST' && url === '/api/realtime/collaboration') {
          try {
            const body = await parseBody(req);
            const goal = (body.goal as string) || '이 목표를 달성하기 위해 협력합니다';
            const participants = (body.participants as string[]) || ['claude-code', 'gemini', 'codex'];
            const coordinator = (body.coordinator as string) || 'claude-code';
            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = (body.workspaceId as string) || defaultWorkspace;
            const workspaceName = (body.workspaceName as string) || defaultWorkspace;

            const sessionId = `collab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const session: DiscussionSession = {
              id: sessionId,
              topic: goal,
              participants,
              status: 'active',
              createdAt: Date.now(),
              messageCount: 0,
              lastActivity: Date.now(),
              round: 1,
              mode: 'collaboration',
              workspaceId,
              workspaceName,
            };

            sessionsStore.set(sessionId, session);
            messagesStore.set(sessionId, []);

            broadcastSSE('session_created', {
              session,
              mode: 'collaboration',
              coordinator,
            });

            // Start real collaboration in background
            runRealCollaboration(session, goal, coordinator).catch(console.error);

            return sendJSON(res, { session, mode: 'collaboration', message: '실시간 협업 모드가 시작되었습니다' }, 201);
          } catch (error) {
            return sendJSON(res, { error: 'Failed to start collaboration' }, 500);
          }
        }

          // ================================================================
          // POST /api/realtime/conductor - Auto-dispatch to optimal mode
          // ================================================================
          if (req.method === 'POST' && url === '/api/realtime/conductor') {
            try {
              const body = await parseBody(req);
              const input = String(body.input || '').trim();

              if (!input) {
                return sendJSON(res, { error: 'input is required' }, 400);
              }

              // Server-side intent classification
              let mode: 'discussion' | 'consensus' | 'parallel' | 'individual' = 'discussion';
              let reasoning = '';
              let aiCount = 3;

              // Detect broadcast/parallel intent
              if (/모든\s*ai|all\s*ai|병렬|parallel|동시에|브로드캐스트|broadcast/i.test(input)) {
                mode = 'parallel';
                aiCount = Math.min(Object.keys(AI_INTELLIGENCE_RANKING).length, 9);
                reasoning = `브로드캐스트/병렬 감지 → ${aiCount}개 AI 동시 실행`;
              }
              // Detect consensus intent
              else if (/합의|consensus|동의|agree|결정|decide|투표|vote|최선/i.test(input)) {
                mode = 'consensus';
                aiCount = 4;
                reasoning = '합의 요청 감지 → consensus 모드';
              }
              // Detect discussion intent
              else if (/토론|discuss|debate|협업|collaborate|리뷰|review|분석|analyze|검토/i.test(input)) {
                mode = 'discussion';
                aiCount = 3;
                reasoning = '토론/협업 감지 → discussion 모드';
              }
              // Simple or general
              else if (input.length < 50) {
                mode = 'individual';
                aiCount = 1;
                reasoning = '간단한 질문 → 단일 AI';
              }
              // Default moderate complexity
              else {
                mode = 'discussion';
                aiCount = 2;
                reasoning = '일반 작업 → 2 AI 토론';
              }

              // Auto-select participants by intelligence ranking
              const allProviders = Object.entries(AI_INTELLIGENCE_RANKING)
                .sort(([,a], [,b]) => b - a)
                .map(([id]) => id);
              const selectedParticipants = (body.participants as string[])?.length
                ? (body.participants as string[])
                : allProviders.slice(0, aiCount);

              // Create the session
              const projectDir = process.cwd();
              const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
              const sessionId = `${mode}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
              const session: DiscussionSession = {
                id: sessionId,
                topic: input,
                participants: selectedParticipants,
                status: 'active',
                createdAt: Date.now(),
                messageCount: 0,
                lastActivity: Date.now(),
                round: 1,
                mode,
                workspaceId: String(body.workspaceId || defaultWorkspace),
                workspaceName: String(body.workspaceName || defaultWorkspace),
                triggerSource: {
                  type: 'api' as const,
                  source: '/api/realtime/conductor (auto-dispatch)',
                  timestamp: Date.now(),
                },
              };

              // Assign roles if not individual
              if (mode !== 'individual' && selectedParticipants.length > 1) {
                session.promptTemplate = {
                  roles: autoAssignRoles(selectedParticipants, input),
                };
              }

              sessionsStore.set(sessionId, session);
              messagesStore.set(sessionId, []);

              broadcastSSE('session_created', {
                session,
                mode,
                conductor: true,
              });

              // Auto-start the appropriate background process
              if (mode === 'discussion') {
                const maxRounds = Number(body.maxRounds) || 3;
                runRealDiscussion(session, maxRounds).catch(console.error);
              } else if (mode === 'consensus') {
                const maxRounds = Number(body.maxRounds) || 5;
                runRealConsensus(session, maxRounds).catch(console.error);
              } else if (mode === 'parallel') {
                runRealParallel(session, input).catch(console.error);
              }
              // individual mode: don't start background process, let client handle

              return sendJSON(res, {
                session,
                mode,
                reasoning,
                classification: {
                  detectedMode: mode,
                  aiCount,
                  selectedParticipants,
                  inputLength: input.length,
                },
                message: `Conductor 자동 디스패치: ${mode} 모드로 ${selectedParticipants.length}개 AI 시작`,
              }, 201);
            } catch (error) {
              return sendJSON(res, { error: 'Failed to auto-dispatch conductor' }, 500);
            }
          }

        next();
      });
    },
  };
}

// ============================================================================
// Real NCO Collaboration Functions (call actual NCO Gateway)
// ============================================================================

// NOTE: NCO_GATEWAY_URL is defined at the top of the file

async function callNCOGateway(provider: string, prompt: string, context?: string): Promise<string> {
  // Notify ai-live-status that this provider is working
  const taskId_notify = `nco-${provider}-${Date.now()}`;
  const promptSnippet = (context ? `${context}\n\n${prompt}` : prompt).substring(0, 100);
  try {
    await fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, taskId: taskId_notify, prompt: promptSnippet }),
    }, 2000).catch(() => {});
  } catch { /* silent */ }

  try {
    // Use the NCO Gateway endpoint: /api/chat/message
    const response = await fetchWithTimeout(`${NCO_GATEWAY_URL}/api/chat/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        message: context ? `${context}\n\n${prompt}` : prompt,
        stream: false,
      }),
    }, 30000); // 30 second timeout for initial request

    if (!response.ok) {
      // Notify task-end on error
      fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      }, 2000).catch(() => {});
      throw new Error(`NCO Gateway error: ${response.status}`);
    }

    const data = await response.json();

    // NCO Gateway returns a taskId, need to poll for result with exponential backoff
    if (data.taskId) {
      const taskId = data.taskId;
      const maxWaitTime = 60000; // 60 seconds max
      const startTime = Date.now();

      // Exponential backoff configuration
      const initialInterval = 500; // Start with 500ms
      const maxInterval = 5000; // Cap at 5 seconds
      const backoffMultiplier = 1.5;
      let currentInterval = initialInterval;
      let pollCount = 0;

      while (Date.now() - startTime < maxWaitTime) {
        await new Promise(resolve => setTimeout(resolve, currentInterval));
        pollCount++;

        const resultResponse = await fetchWithTimeout(`${NCO_GATEWAY_URL}/api/tasks/${taskId}`, {}, 10000);
        if (resultResponse.ok) {
          const resultData = await resultResponse.json();

          if (resultData.status === 'completed') {
            console.log(`[RealtimeSessions] NCO Gateway response for ${provider} (${Date.now() - startTime}ms, ${pollCount} polls)`);
            // Notify ai-live-status task completed
            fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-end', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ provider }),
            }, 2000).catch(() => {});
            return resultData.response || resultData.result || '응답을 받지 못했습니다.';
          } else if (resultData.status === 'failed') {
            fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-end', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ provider }),
            }, 2000).catch(() => {});
            throw new Error(`Task failed: ${resultData.error || 'Unknown error'}`);
          }
          // Still processing, apply exponential backoff for next poll
          currentInterval = Math.min(currentInterval * backoffMultiplier, maxInterval);
        } else {
          // On error, also apply backoff
          currentInterval = Math.min(currentInterval * backoffMultiplier, maxInterval);
        }
      }

      // Notify ai-live-status on timeout
      fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      }, 2000).catch(() => {});
      throw new Error('Task timeout - exceeded 60 seconds');
    }

    // Direct response (shouldn't happen with current API, but handle it)
    // Notify ai-live-status task completed
    fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    }, 2000).catch(() => {});
    return data.response || data.content || data.message || '응답을 받지 못했습니다.';
  } catch (error) {
    // Ensure ai-live-status is notified on any error
    fetchWithTimeout('http://localhost:6260/api/ai-live-status/task-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    }, 2000).catch(() => {});
    console.error(`[RealtimeSessions] NCO Gateway call failed for ${provider}:`, error);
    // Fallback to simulated response
    return getSimulatedResponse(provider, prompt);
  }
}

/** Extract topic from structured prompt (strip metadata, get core topic) */
function extractTopicFromPrompt(prompt: string): string {
  // Try to extract [토론 주제] section
  const topicMatch = prompt.match(/\[토론 주제\]\n(.+?)(?:\n\n|\n\[)/s);
  if (topicMatch) return topicMatch[1].trim();
  // Fallback: first 200 chars stripped of metadata
  return prompt.replace(/\[.*?\]\n/g, '').trim().slice(0, 200);
}

/** Extract round info from prompt */
function extractRoundFromPrompt(prompt: string): { round: number; type: string } {
  const roundMatch = prompt.match(/\[라운드 (\d+)\/\d+ - (.+?)\]/);
  if (roundMatch) return { round: parseInt(roundMatch[1]), type: roundMatch[2] };
  return { round: 1, type: '관점 제시' };
}

/** Extract role from prompt */
function extractRoleFromPrompt(prompt: string): string | null {
  const roleMatch = prompt.match(/\[당신의 역할: (.+?)\]/);
  return roleMatch ? roleMatch[1] : null;
}

function getSimulatedResponse(provider: string, prompt: string): string {
  const topic = extractTopicFromPrompt(prompt);
  const { round, type } = extractRoundFromPrompt(prompt);
  const role = extractRoleFromPrompt(prompt);

  // Role-aware, topic-specific simulated responses
  const rolePrefix = role ? `[${role}] ` : '';
  const displayName = AI_DISPLAY_NAMES[provider] || provider;

  // Round-specific response structure
  if (round === 1 || type.includes('관점')) {
    const perspectives: Record<string, (t: string) => string> = {
      'claude-code': (t) => `${rolePrefix}이 문제를 분석하기 위해 관련 코드와 로그를 확인해야 합니다.\n\n**초기 가설:**\n1. "${t}" - 이 주제의 핵심은 시스템 환경과 리소스 제약에 있을 가능성이 높습니다.\n2. 메모리 사용량, 프로세스 상태, I/O 병목을 우선 점검해야 합니다.\n3. 관련 설정 파일과 런타임 환경을 확인할 필요가 있습니다.\n\n**조사 필요 항목:** 시스템 로그, 프로세스 모니터링 결과, 환경 설정값`,
      'gemini': (t) => `${rolePrefix}"${t}" 문제에 대해 다각적 관점을 제시합니다.\n\n**분석 관점:**\n1. **환경 요인:** 운영체제, 파일시스템, 네트워크 등 인프라 수준 원인\n2. **애플리케이션 요인:** 메모리 누수, 무한 루프, 데드락 등 코드 수준 원인\n3. **외부 요인:** API 레이트 리밋, 네트워크 타임아웃 등\n\n각 요인별 가능성을 검토해야 합니다.`,
      'codex': (t) => `${rolePrefix}"${t}" - 성능 및 안정성 관점에서 분석합니다.\n\n**점검 포인트:**\n1. CPU/메모리 사용 패턴 분석\n2. I/O 대기 시간 및 디스크 접근 패턴\n3. 프로세스 간 경쟁 상태(race condition) 가능성\n4. 이벤트 루프 블로킹 여부\n\n구체적인 프로파일링 데이터가 필요합니다.`,
      'aider': (t) => `${rolePrefix}"${t}" - 점진적 진단 접근법을 제안합니다.\n\n**단계별 접근:**\n1단계: 증상 정확히 기록 (언제, 어떤 조건에서 발생하는지)\n2단계: 재현 가능한 최소 조건 찾기\n3단계: 이분법으로 원인 범위 좁히기\n4단계: 수정 후 회귀 테스트\n\n먼저 증상의 패턴을 파악하는 것이 중요합니다.`,
      'opencode': (t) => `${rolePrefix}"${t}" - 여러 관점을 종합하여 접근합니다.\n\n**종합 분석 프레임워크:**\n1. 하드웨어/OS 레벨: WSL 커널 설정, 메모리 할당\n2. 런타임 레벨: Node.js 버전, 힙 크기 설정\n3. 앱 레벨: 의존성 충돌, 설정 오류\n4. 네트워크 레벨: DNS, 프록시, 방화벽\n\n각 레벨을 체계적으로 점검해야 합니다.`,
    };
    const fn = perspectives[provider];
    return fn ? fn(topic) : `${rolePrefix}"${topic}"에 대한 초기 분석: 이 문제의 근본 원인을 파악하기 위해 관련 환경, 코드, 로그를 체계적으로 조사해야 합니다.`;
  }

  if (round === 2 || type.includes('반론') || type.includes('보완')) {
    const rebuttals: Record<string, (t: string) => string> = {
      'claude-code': (t) => `${rolePrefix}이전 의견들을 검토한 결과, 몇 가지 보완이 필요합니다.\n\n**동의 사항:** 환경 요인과 리소스 제약이 주요 원인일 가능성에 동의합니다.\n**보완 의견:**\n1. 단순 리소스 부족보다 특정 조건에서의 교착상태(deadlock) 가능성도 고려해야 합니다.\n2. 문제가 특정 작업 시에만 발생하는지, 유휴 상태에서도 발생하는지 구분이 필요합니다.\n3. 로그 분석만으로는 부족하며, strace나 프로세스 모니터링이 필요할 수 있습니다.`,
      'gemini': (t) => `${rolePrefix}다른 참여자들의 분석에 대해 보완합니다.\n\n**추가 관점:**\n1. 앞서 제기된 메모리 이슈 외에, 파일 워처(file watcher) 제한도 WSL 환경에서 흔한 문제입니다.\n2. inotify 제한이 대규모 프로젝트에서 병목이 될 수 있습니다.\n3. Windows-WSL 간 파일시스템 브릿지의 성능 오버헤드도 고려해야 합니다.\n\n**빠진 관점:** 네트워크 프록시나 VPN 간섭 가능성`,
      'codex': (t) => `${rolePrefix}기존 분석을 성능 데이터 관점에서 보완합니다.\n\n**구체적 지표:**\n1. Node.js 힙 메모리 상한: 기본값이 WSL에서 충분한지 확인 필요\n2. /proc/meminfo에서 실제 가용 메모리 확인\n3. fs.inotify.max_user_watches 값 확인 (기본 8192는 대규모 프로젝트에 부족)\n\n**반론:** 단순 환경 설정만으로 해결되지 않을 수 있으며, 앱 자체의 메모리 누수 가능성도 배제할 수 없습니다.`,
    };
    const fn = rebuttals[provider];
    return fn ? fn(topic) : `${rolePrefix}이전 의견들을 검토하고 보완합니다. "${topic}" 문제에 대해 추가적인 관점과 누락된 분석 포인트를 제시합니다.`;
  }

  // Round 3+ (conclusion)
  const conclusions: Record<string, (t: string) => string> = {
    'claude-code': (t) => `${rolePrefix}토론을 종합하여 결론을 도출합니다.\n\n**합의된 원인:**\n1. WSL 환경의 리소스 제약 (메모리, inotify)\n2. 파일시스템 브릿지 성능 오버헤드\n3. 잠재적 메모리 누수 또는 교착상태\n\n**권장 조치:**\n1. WSL 메모리 설정 확인 및 조정 (.wslconfig)\n2. inotify watches 제한 증가\n3. Node.js --max-old-space-size 설정\n4. 문제 발생 시 프로세스 상태 캡처\n\n**검증 방법:** 설정 변경 후 동일 작업 반복하여 재현 여부 확인`,
    'gemini': (t) => `${rolePrefix}모든 의견을 종합합니다.\n\n**핵심 결론:** "${t}" 문제는 복합적 원인에 의한 것으로, 환경 설정 최적화와 앱 레벨 모니터링을 병행해야 합니다.\n\n**실행 우선순위:**\n1. (즉시) 환경 설정 점검 및 최적화\n2. (단기) 모니터링 도구 추가\n3. (중기) 근본 원인 코드 수정`,
  };
  const fn = conclusions[provider];
  return fn ? fn(topic) : `${rolePrefix}"${topic}"에 대한 최종 의견: 토론에서 제시된 분석과 해결방안을 종합하여, 우선순위별 실행 계획을 수립해야 합니다.`;
}

/** Evaluate discussion quality metrics */
function evaluateDiscussionQuality(session: DiscussionSession, messages: RealtimeMessage[]): {
  topicRelevance: number;      // 0-100: How well responses stayed on topic
  contextRetention: number;    // 0-100: How well context was maintained across rounds
  conclusionSpecificity: number; // 0-100: How specific/actionable the conclusion is
  participationBalance: number; // 0-100: How evenly participants contributed
  overallQuality: number;      // 0-100: Weighted average
} {
  if (!messages.length) {
    return { topicRelevance: 0, contextRetention: 0, conclusionSpecificity: 0, participationBalance: 0, overallQuality: 0 };
  }

  const topicWords = (session.topic || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);

  // Topic relevance: Check how many messages reference topic keywords
  let relevantMessages = 0;
  for (const msg of messages) {
    const content = msg.content.toLowerCase();
    const matchCount = topicWords.filter(w => content.includes(w)).length;
    if (matchCount >= Math.ceil(topicWords.length * 0.3)) relevantMessages++;
  }
  const topicRelevance = Math.round((relevantMessages / messages.length) * 100);

  // Context retention: Check if later messages reference earlier points
  let contextRefs = 0;
  for (let i = 1; i < messages.length; i++) {
    const current = messages[i].content.toLowerCase();
    for (let j = 0; j < i; j++) {
      const prevWords = messages[j].content.toLowerCase().split(/\s+/).filter(w => w.length > 4);
      const sharedWords = prevWords.filter(w => current.includes(w));
      if (sharedWords.length >= 3) { contextRefs++; break; }
    }
  }
  const contextRetention = messages.length > 1 ? Math.round((contextRefs / (messages.length - 1)) * 100) : 50;

  // Conclusion specificity: Check if conclusion has actionable content
  const conclusion = session.conclusion || messages[messages.length - 1]?.content || '';
  const actionIndicators = [/구현/, /수정/, /추가/, /삭제/, /변경/, /파일/, /함수/, /implement/, /fix/, /add/, /remove/, /change/, /file/, /function/];
  const actionMatches = actionIndicators.filter(p => p.test(conclusion)).length;
  const conclusionSpecificity = Math.min(Math.round((actionMatches / 4) * 100), 100);

  // Participation balance: Check message count distribution
  const msgCounts = new Map<string, number>();
  for (const msg of messages) {
    msgCounts.set(msg.ai, (msgCounts.get(msg.ai) || 0) + 1);
  }
  const counts = Array.from(msgCounts.values());
  const avgCount = counts.reduce((a, b) => a + b, 0) / counts.length;
  const variance = counts.reduce((sum, c) => sum + Math.pow(c - avgCount, 2), 0) / counts.length;
  const cv = avgCount > 0 ? Math.sqrt(variance) / avgCount : 1;
  const participationBalance = Math.round(Math.max(0, (1 - cv) * 100));

  // Overall quality (weighted)
  const overallQuality = Math.round(
    topicRelevance * 0.3 +
    contextRetention * 0.25 +
    conclusionSpecificity * 0.25 +
    participationBalance * 0.2
  );

  return { topicRelevance, contextRetention, conclusionSpecificity, participationBalance, overallQuality };
}

/** Safe shell exec helper - runs command and returns output or empty string */
async function safeExec(cmd: string, timeoutMs = 3000): Promise<string> {
  try {
    const { execSync } = await import('child_process');
    return execSync(cmd, { timeout: timeoutMs, encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch {
    return '';
  }
}

/** Auto-build preAnalysis: gather REAL diagnostic data before discussion starts.
 *  This is the "doctor's X-ray" - without this, AIs are diagnosing blindly. */
async function buildPreAnalysis(topic: string): Promise<string | undefined> {
  const parts: string[] = [];
  const lower = topic.toLowerCase();
  const fs = await import('fs');
  const path = await import('path');

  console.log(`[PreAnalysis] Building diagnostics for topic: "${topic.slice(0, 80)}..."`);

  // ============================================================
  // SECTION 1: 실제 에러 로그 수집 (Real Error Logs)
  // ============================================================
  const isClaudeRelated = lower.includes('claude') || lower.includes('cli') || lower.includes('멈') || lower.includes('freeze') || lower.includes('hang') || lower.includes('stuck');
  const isNCORelated = lower.includes('nco') || lower.includes('dashboard') || lower.includes('대시보드');
  const isBuildRelated = lower.includes('build') || lower.includes('빌드') || lower.includes('compile') || lower.includes('error') || lower.includes('에러');

  if (isClaudeRelated) {
    parts.push('## 🔍 Claude Code 진단 데이터');

    // Claude debug logs
    const debugDir = path.join(process.env.HOME || '~', '.claude');
    const debugLogPaths = [
      path.join(debugDir, 'debug', '*.txt'),
      path.join(debugDir, 'projects', '**', '*.jsonl'),
    ];

    // Recent claude error logs
    const recentLogs = await safeExec(`find ${debugDir} -name "*.txt" -o -name "*.log" 2>/dev/null | head -5`);
    if (recentLogs) {
      for (const logFile of recentLogs.split('\n').filter(Boolean).slice(0, 3)) {
        const tail = await safeExec(`tail -n 30 "${logFile}" 2>/dev/null`);
        if (tail) {
          const fname = path.basename(logFile);
          parts.push(`### 로그: ${fname}\n\`\`\`\n${tail.slice(0, 1000)}\n\`\`\``);
        }
      }
    }

    // Session file integrity check
    const sessionFiles = await safeExec(`find ${debugDir}/projects -name "session.jsonl" -type f 2>/dev/null | head -5`);
    if (sessionFiles) {
      parts.push('### 세션 파일 상태');
      for (const sf of sessionFiles.split('\n').filter(Boolean).slice(0, 3)) {
        const stat = await safeExec(`wc -l "${sf}" 2>/dev/null && wc -c "${sf}" 2>/dev/null`);
        const lastLine = await safeExec(`tail -n 1 "${sf}" 2>/dev/null`);
        // Check if JSON is valid
        let isValid = 'unknown';
        try {
          if (lastLine) JSON.parse(lastLine);
          isValid = 'valid JSON';
        } catch {
          isValid = '⚠️ CORRUPTED (invalid JSON)';
        }
        parts.push(`- \`${path.basename(path.dirname(sf))}/session.jsonl\`: ${stat.split('\n')[0]?.trim() || '?'} lines, 마지막 줄: ${isValid}`);
      }
    }

    // Claude process status
    const claudeProcs = await safeExec('ps aux 2>/dev/null | grep -i "claude\\|anthropic" | grep -v grep | head -5');
    if (claudeProcs) {
      parts.push(`### 프로세스 상태\n\`\`\`\n${claudeProcs}\n\`\`\``);
    } else {
      parts.push('### 프로세스 상태\n⚠️ Claude 관련 프로세스가 현재 실행 중이지 않음');
    }
    parts.push('');
  }

  if (isNCORelated) {
    parts.push('## 🔍 NCO 시스템 진단 데이터');

    // NCO service status
    const pm2Status = await safeExec('pm2 jlist 2>/dev/null');
    if (pm2Status) {
      try {
        const procs = JSON.parse(pm2Status);
        const ncoProcs = procs.filter((p: any) => p.name?.includes('nco'));
        if (ncoProcs.length > 0) {
          parts.push('### PM2 서비스 상태');
          for (const p of ncoProcs) {
            parts.push(`- ${p.name}: ${p.pm2_env?.status || 'unknown'}, uptime: ${p.pm2_env?.pm_uptime ? Math.round((Date.now() - p.pm2_env.pm_uptime) / 60000) + 'min' : '?'}, restarts: ${p.pm2_env?.restart_time || 0}`);
          }
        }
      } catch { /* skip */ }
    }

    // NCO health check
    const health = await safeExec('curl -s --connect-timeout 2 http://localhost:6200/health 2>/dev/null');
    if (health) {
      parts.push(`### NCO Gateway 헬스\n\`\`\`json\n${health.slice(0, 500)}\n\`\`\``);
    } else {
      parts.push('### NCO Gateway 헬스\n⚠️ Gateway 응답 없음 (http://localhost:6200/health)');
    }

    // Redis status
    const redisStatus = await safeExec('redis-cli ping 2>/dev/null');
    parts.push(`### Redis: ${redisStatus === 'PONG' ? '✅ 정상' : '⚠️ 비정상 또는 미실행'}`);
    parts.push('');
  }

  // ============================================================
  // SECTION 2: 시스템 환경 데이터 (System Environment)
  // ============================================================
  const needsSystemInfo = isClaudeRelated || lower.includes('wsl') || lower.includes('메모리') || lower.includes('memory') || lower.includes('성능') || lower.includes('slow');

  if (needsSystemInfo) {
    parts.push('## 📊 시스템 환경 실측 데이터');

    const memInfo = await safeExec('free -h 2>/dev/null | head -3');
    if (memInfo) parts.push(`### 메모리\n\`\`\`\n${memInfo}\n\`\`\``);

    const diskInfo = await safeExec('df -h / /mnt/c 2>/dev/null | head -5');
    if (diskInfo) parts.push(`### 디스크\n\`\`\`\n${diskInfo}\n\`\`\``);

    const loadAvg = await safeExec('uptime 2>/dev/null');
    if (loadAvg) parts.push(`### 시스템 부하: ${loadAvg}`);

    const nodeVer = await safeExec('node --version 2>/dev/null');
    const npmVer = await safeExec('npm --version 2>/dev/null');
    if (nodeVer) parts.push(`### Node.js: ${nodeVer}, npm: ${npmVer}`);

    const inotify = await safeExec('cat /proc/sys/fs/inotify/max_user_watches 2>/dev/null');
    if (inotify) parts.push(`### inotify max_user_watches: ${inotify} ${parseInt(inotify) < 65536 ? '⚠️ 낮음 (권장: 524288)' : '✅'}`);

    const wslVer = await safeExec('cat /proc/version 2>/dev/null');
    if (wslVer && wslVer.includes('microsoft')) {
      parts.push(`### WSL 버전: ${wslVer.match(/Microsoft.*$/i)?.[0] || wslVer.slice(0, 100)}`);
    }

    const wslConfig = await safeExec('cat /mnt/c/Users/*/.wslconfig 2>/dev/null');
    if (wslConfig && wslConfig.length > 5) {
      parts.push(`### .wslconfig\n\`\`\`\n${wslConfig.slice(0, 500)}\n\`\`\``);
    } else {
      parts.push('### .wslconfig: ⚠️ 파일 없음 (메모리 제한 미설정)');
    }

    // Top processes by memory
    const topMem = await safeExec('ps aux --sort=-%mem 2>/dev/null | head -8');
    if (topMem) parts.push(`### 메모리 사용 Top 프로세스\n\`\`\`\n${topMem}\n\`\`\``);

    parts.push('');
  }

  // ============================================================
  // SECTION 3: 코드/빌드 관련 진단 (Code Diagnostics)
  // ============================================================
  if (isBuildRelated || lower.includes('코드') || lower.includes('수정') || lower.includes('파일')) {
    parts.push('## 🔧 코드 진단 데이터');

    // Recent git changes
    const gitLog = await safeExec('git log --oneline -5 2>/dev/null');
    if (gitLog) parts.push(`### 최근 커밋\n\`\`\`\n${gitLog}\n\`\`\``);

    const gitDiff = await safeExec('git diff --stat 2>/dev/null | tail -5');
    if (gitDiff) parts.push(`### 미커밋 변경사항\n\`\`\`\n${gitDiff}\n\`\`\``);

    // TypeScript errors
    const tscErrors = await safeExec('npx tsc -b --pretty false 2>&1 | head -10', 15000);
    if (tscErrors && tscErrors.includes('error TS')) {
      parts.push(`### TypeScript 에러\n\`\`\`\n${tscErrors.slice(0, 800)}\n\`\`\``);
    }
    parts.push('');
  }

  // ============================================================
  // SECTION 4: 토론 주제에서 참조된 파일 읽기 (Referenced Files)
  // ============================================================
  const filePathRegex = /(?:\/[\w.-]+)+\.\w+|(?:src|plugins|lib|components|hooks|pages|stores)\/[\w/.-]+/g;
  const filePaths = topic.match(filePathRegex) || [];

  if (filePaths.length > 0) {
    parts.push('## 📁 토론에서 참조된 파일');
    for (const fp of filePaths.slice(0, 5)) {
      try {
        const fullPath = path.resolve(process.cwd(), fp);
        if (fs.existsSync(fullPath)) {
          const stat = fs.statSync(fullPath);
          const content = fs.readFileSync(fullPath, 'utf-8');
          const lines = content.split('\n');
          parts.push(`### \`${fp}\` (${lines.length}줄, ${stat.size} bytes)`);
          // Show first 30 and last 10 lines for context
          if (lines.length <= 50) {
            parts.push(`\`\`\`\n${content.slice(0, 2000)}\n\`\`\``);
          } else {
            parts.push(`\`\`\`\n${lines.slice(0, 30).join('\n')}\n... (${lines.length - 40}줄 생략)\n${lines.slice(-10).join('\n')}\n\`\`\``);
          }
        }
      } catch { /* skip */ }
    }
    parts.push('');
  }

  // ============================================================
  // SECTION 5: 프로젝트 기본 컨텍스트 (Always included)
  // ============================================================
  parts.push('## 📋 프로젝트 컨텍스트');
  parts.push('- Stack: React 19 + Vite 7 + TypeScript 5.9 + Tailwind CSS 3.4');
  parts.push('- NCO Engine: /opt/neural-cli-orchestrator');
  parts.push('- Ports: 6200 (API), 6201 (WS), 6260 (Dashboard), 6379 (Redis)');
  parts.push('- Platform: WSL2 on Windows');
  parts.push('- AI Providers: 9 (claude-code, opencode, gemini, gemini-api, codex, aider, cursor-agent, copilot, ollama)');

  const totalDiagnostics = parts.filter(p => p.startsWith('###')).length;
  console.log(`[PreAnalysis] Gathered ${totalDiagnostics} diagnostic data points`);

  return parts.length > 3 ? parts.join('\n') : undefined;
}

async function runRealDiscussion(session: DiscussionSession, rounds: number, mergedContext?: string) {
  const context: string[] = [];
  // Accumulate round summaries for progressive context
  const roundSummaries: string[] = [];

  // If merged context is provided, add it to the context
  if (mergedContext) {
    context.push(`[통합 컨텍스트]\n${mergedContext}`);
  }

  // Auto-build preAnalysis if not already provided
  if (!session.promptTemplate?.preAnalysis) {
    try {
      const preAnalysis = await buildPreAnalysis(session.topic);
      if (preAnalysis) {
        if (!session.promptTemplate) {
          session.promptTemplate = {};
        }
        session.promptTemplate.preAnalysis = preAnalysis;
        console.log(`[RealtimeSessions] Auto-built preAnalysis for topic: ${session.topic.slice(0, 50)}...`);
      }
    } catch (e) {
      console.warn('[RealtimeSessions] Failed to build preAnalysis:', e);
    }
  }

  // Initialize commander context for this session
  initializeCommanderContext(session.id, session.topic);

  // Broadcast commander activation
  const commanderInfo = getCommanderInfo();
  broadcastSSE('commander_activated', {
    sessionId: session.id,
    commander: {
      primary: commanderInfo.primary,
      deputy: commanderInfo.deputy,
      active: commanderInfo.active,
      activeName: commanderInfo.activeName,
    },
    message: `지휘관 ${commanderInfo.activeName}이(가) 토론을 감독합니다.`,
  });

  for (let round = 1; round <= rounds; round++) {
    session.round = round;
    sessionsStore.set(session.id, session);

    // Get commander guidance at start of each round
    const guidance = await getCommanderDirective('guide', round);

    broadcastSSE('round_start', {
      sessionId: session.id,
      round,
      totalRounds: rounds,
      commanderGuidance: guidance,
      commander: getActiveCommander(),
    });

    for (const participant of session.participants) {
      if (session.status !== 'active') break;

      session.currentSpeaker = participant;
      sessionsStore.set(session.id, session);

      broadcastSSE('speaker_change', {
        sessionId: session.id,
        speaker: participant,
        round,
      });

      broadcastSSE('ai_thinking', {
        sessionId: session.id,
        ai: participant,
      });

      // ============================================================
      // Round 1: Each AI sees PREVIOUS speakers from same round (not blind)
      //   This prevents identical responses while enabling real dialogue
      // Round 2+: Cross-examination with all previous context
      // ============================================================
      let contextStr = '';
      if (round === 1) {
        // Show current round's previous speakers so AIs can reference each other
        // First speaker gets empty context (truly independent), others see prior responses
        if (context.length > 0) {
          contextStr = `[현재 라운드 이전 발언]\n${context.join('\n')}`;
        }
      } else if (roundSummaries.length > 0 || context.length > 0) {
        // Round 2+: Show compressed summaries + current round messages
        const parts: string[] = [];
        // Include compressed round summaries (all previous rounds)
        if (roundSummaries.length > 0) {
          parts.push(`[이전 라운드 요약]\n${roundSummaries.join('\n\n')}`);
        }
        // Include recent messages from CURRENT round only
        const currentRoundStart = context.length - (context.length % session.participants.length);
        const currentRoundMessages = context.slice(currentRoundStart);
        if (currentRoundMessages.length > 0) {
          parts.push(`[현재 라운드 발언]\n${currentRoundMessages.join('\n')}`);
        }
        contextStr = parts.join('\n\n');
      }

      // 구조화된 프롬프트 빌드 (템플릿 있으면 역할/범위/사전분석 포함)
      const promptWithRound = buildStructuredPrompt(
        session.topic,
        participant,
        round,
        rounds,
        contextStr,
        session.promptTemplate
      );

      // Call actual NCO Gateway (context already embedded in prompt, don't pass separately)
      const response = await callNCOGateway(participant, promptWithRound);

      // Stream response in chunks
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const chunks = splitIntoChunks(response, 20);
      let accumulated = '';

      for (const chunk of chunks) {
        accumulated += chunk;
        broadcastSSE('message_chunk', {
          sessionId: session.id,
          messageId,
          ai: participant,
          chunk,
          accumulated,
          isComplete: false,
        });
        await sleep(30 + Math.random() * 50);
      }

      // Complete message
      const message: RealtimeMessage = {
        id: messageId,
        sessionId: session.id,
        ai: participant,
        content: response,
        timestamp: Date.now(),
        tokenCount: Math.floor(response.length / 4),
        type: round === rounds ? 'conclusion' : 'message',
      };

      const messages = messagesStore.get(session.id) || [];
      messages.push(message);
      messagesStore.set(session.id, messages);

      // Save message to DB immediately for real-time persistence
      saveMessageToDB(message);

      session.messageCount = messages.length;
      session.lastActivity = Date.now();
      sessionsStore.set(session.id, session);

      // Sanitize response before adding to context: strip role metadata and prompt echoes
      const sanitizedResponse = sanitizeDiscussionContent(response);
      context.push(`${AI_DISPLAY_NAMES[participant] || participant}: ${sanitizedResponse}`);

      // Update commander context with this message
      updateCommanderContext(participant, response);

      // Auto-redirect check: detect topic drift after each message
      const topicWords = (session.topic || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);
      const responseLower = sanitizedResponse.toLowerCase();
      const matchCount = topicWords.filter(w => responseLower.includes(w)).length;
      const topicRelevanceScore = topicWords.length > 0 ? matchCount / topicWords.length : 1;

      if (topicRelevanceScore < 0.2 && context.length > 2) {
        // Topic drift detected - trigger commander redirect
        const redirectMsg = await getCommanderDirective('redirect', round);
        if (redirectMsg && redirectMsg.length > 20) {
          broadcastSSE('commander_redirect', {
            sessionId: session.id,
            round,
            message: redirectMsg,
            commander: getActiveCommander(),
            reason: `주제 관련도 ${Math.round(topicRelevanceScore * 100)}%로 낮음`,
          });
          // Inject redirect guidance into context for next speaker
          context.push(`[지휘관 방향 조정] ${sanitizeDiscussionContent(redirectMsg).slice(0, 200)}`);
        }
      }

      broadcastSSE('message_complete', {
        sessionId: session.id,
        message,
        commander: getActiveCommander(),
      });

      await sleep(300);
    }

    // Get commander summary at end of round
    const roundSummary = await getCommanderDirective('summarize', round);

    // Store sanitized round summary for progressive context
    const sanitizedSummary = sanitizeDiscussionContent(roundSummary);
    if (sanitizedSummary.length > 30) {
      roundSummaries.push(`[라운드 ${round} 요약] ${sanitizedSummary.slice(0, 500)}`);
    } else {
      // Fallback: build summary from this round's messages
      const roundMessages = context.slice(-(session.participants.length));
      roundSummaries.push(`[라운드 ${round} 요약] ${roundMessages.map(m => m.slice(0, 100)).join(' | ')}`);
    }

    broadcastSSE('round_complete', {
      sessionId: session.id,
      round,
      commanderSummary: roundSummary,
      commander: getActiveCommander(),
      context: commanderState.context,
    });

    if (round < rounds) {
      await sleep(500);
    }
  }

  // Get commander conclusion
  const conclusion = await getCommanderDirective('conclude', rounds);

  // Parse structured JSON from conclusion (if present)
  const actionPlan = parseActionPlan(conclusion);

  // Store conclusion and commander info in session
  session.conclusion = conclusion;
  session.commanderName = AI_DISPLAY_NAMES[getActiveCommander()];
  session.status = 'completed';
  session.currentSpeaker = undefined;
  sessionsStore.set(session.id, session);

  console.log(`[RealtimeSessions] Commander conclusion generated for: ${session.id}, commander: ${session.commanderName}`);

  const discussionMessages = messagesStore.get(session.id) || [];
  const qualityMetrics = evaluateDiscussionQuality(session, discussionMessages);

  broadcastSSE('session_completed', {
    sessionId: session.id,
    mode: 'discussion',
    commanderConclusion: conclusion,
    actionPlan, // Structured JSON action plan (if parsed successfully)
    commander: {
      id: getActiveCommander(),
      name: AI_DISPLAY_NAMES[getActiveCommander()],
    },
    qualityMetrics,
    summary: {
      totalMessages: session.messageCount,
      totalRounds: rounds,
      participants: session.participants,
      duration: Date.now() - session.createdAt,
      keyPoints: commanderState.context?.keyPoints || [],
      agreements: commanderState.context?.agreements || [],
      disagreements: commanderState.context?.disagreements || [],
    },
  });

  // Save to database for persistence
  console.log(`[RealtimeSessions] runRealDiscussion completed for session: ${session.id}, about to save to DB...`);
  const messages = messagesStore.get(session.id) || [];
  console.log(`[RealtimeSessions] Got ${messages.length} messages for session: ${session.id}`);
  await saveDiscussionToDatabase(session, messages, conclusion, 'discussion', actionPlan);
  console.log(`[RealtimeSessions] saveDiscussionToDatabase completed for session: ${session.id}`);
}

/** Enhanced consensus vote detection with confidence scoring */
function detectConsensusVote(response: string): { agrees: boolean; confidence: number; type: 'agree' | 'disagree' | 'partial' } {
  const lower = response.toLowerCase();

  // Strong agree signals
  const strongAgree = [
    /동의합니다/i, /전적으로 동의/i, /완전히 동의/i, /찬성/i,
    /\bfully agree\b/i, /\bstrongly agree\b/i, /\bi agree\b/i, /\bconcur\b/i,
    /맞습니다/i, /옳습니다/i, /그렇습니다/i,
  ];

  // Weak agree signals
  const weakAgree = [
    /대체로 동의/i, /부분적으로 동의/i, /대부분 동의/i,
    /\bmostly agree\b/i, /\bgenerally agree\b/i, /\btend to agree\b/i,
    /일리가 있/i, /좋은 방향/i, /타당한/i,
  ];

  // Strong disagree signals
  const strongDisagree = [
    /반대합니다/i, /동의하지 않/i, /동의할 수 없/i,
    /\bdisagree\b/i, /\bstrongly disagree\b/i, /\bcannot agree\b/i,
    /문제가 있/i, /잘못된/i,
  ];

  // Partial/conditional signals
  const partial = [
    /조건부/i, /다만/i, /그러나/i, /하지만/i, /단서/i,
    /\bhowever\b/i, /\bbut\b/i, /\bpartially\b/i, /\bconditional\b/i,
    /일부.*동의/i, /부분.*동의/i,
  ];

  let agreeScore = 0;
  let disagreeScore = 0;
  let partialScore = 0;

  for (const p of strongAgree) if (p.test(response)) agreeScore += 2;
  for (const p of weakAgree) if (p.test(response)) agreeScore += 1;
  for (const p of strongDisagree) if (p.test(response)) disagreeScore += 2;
  for (const p of partial) if (p.test(response)) partialScore += 1;

  const totalSignals = agreeScore + disagreeScore + partialScore;

  if (totalSignals === 0) {
    // No clear signals - default to weak agree (positive bias for convergence)
    return { agrees: true, confidence: 0.3, type: 'partial' };
  }

  if (agreeScore > disagreeScore && agreeScore > partialScore) {
    return { agrees: true, confidence: Math.min(agreeScore / (totalSignals + 1), 0.95), type: 'agree' };
  }

  if (disagreeScore > agreeScore) {
    return { agrees: false, confidence: Math.min(disagreeScore / (totalSignals + 1), 0.95), type: 'disagree' };
  }

  return { agrees: true, confidence: Math.min(partialScore / (totalSignals + 1), 0.7), type: 'partial' };
}

async function runRealConsensus(session: DiscussionSession, maxRounds: number) {
  let consensusReached = false;
  let currentProposal = session.topic;

  // Initialize commander context for consensus
  initializeCommanderContext(session.id, session.topic);

  // Broadcast commander activation
  const commanderInfo = getCommanderInfo();
  broadcastSSE('commander_activated', {
    sessionId: session.id,
    commander: {
      primary: commanderInfo.primary,
      deputy: commanderInfo.deputy,
      active: commanderInfo.active,
      activeName: commanderInfo.activeName,
    },
    mode: 'consensus',
    message: `지휘관 ${commanderInfo.activeName}이(가) 합의 도출을 감독합니다.`,
  });

  for (let round = 1; round <= maxRounds && !consensusReached; round++) {
    session.round = round;
    sessionsStore.set(session.id, session);

    broadcastSSE('round_start', {
      sessionId: session.id,
      round,
      mode: 'consensus',
      currentProposal,
      commander: getActiveCommander(),
    });

    const roundResponses: { ai: string; response: string; agrees: boolean; voteConfidence?: number; voteType?: 'agree' | 'disagree' | 'partial' }[] = [];

    for (const participant of session.participants) {
      if (session.status !== 'active') break;

      session.currentSpeaker = participant;
      sessionsStore.set(session.id, session);

      broadcastSSE('speaker_change', {
        sessionId: session.id,
        speaker: participant,
        round,
      });

      broadcastSSE('ai_thinking', {
        sessionId: session.id,
        ai: participant,
      });

      // 구조화된 합의 프롬프트 (역할/범위 포함)
      let consensusBase = round === 1
        ? `다음 주제에 대해 의견을 제시하고, 동의 여부를 명확히 해주세요: ${currentProposal}`
        : `현재 제안: ${currentProposal}\n\n이 제안에 동의하시나요? 동의하면 "동의합니다"로 시작하고, 반대면 수정안을 제시해주세요.`;

      // 템플릿이 있으면 역할/범위 정보 추가
      if (session.promptTemplate) {
        const roleParts: string[] = [];
        const assignedRole = session.promptTemplate.roles?.find(r => r.ai === participant);
        if (assignedRole) {
          roleParts.push(`[당신의 역할: ${assignedRole.role.toUpperCase()}] ${assignedRole.instruction}`);
        }
        if (session.promptTemplate.scope?.include?.length) {
          roleParts.push(`[분석 대상] ${session.promptTemplate.scope.include.join(', ')}`);
        }
        if (session.promptTemplate.scope?.exclude?.length) {
          roleParts.push(`[논의 금지] ${session.promptTemplate.scope.exclude.join(', ')}`);
        }
        if (session.promptTemplate.preAnalysis) {
          roleParts.push(`[사전 분석 결과]\n${session.promptTemplate.preAnalysis}`);
        }
        if (roleParts.length > 0) {
          consensusBase = roleParts.join('\n\n') + '\n\n' + consensusBase;
        }
      }

      const response = await callNCOGateway(participant, consensusBase);

      // Stream response
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const chunks = splitIntoChunks(response, 20);
      let accumulated = '';

      for (const chunk of chunks) {
        accumulated += chunk;
        broadcastSSE('message_chunk', {
          sessionId: session.id,
          messageId,
          ai: participant,
          chunk,
          accumulated,
          isComplete: false,
        });
        await sleep(30 + Math.random() * 50);
      }

      // Enhanced consensus voting: detect agree/disagree/partial with confidence
      const voteResult = detectConsensusVote(response);
      roundResponses.push({ ai: participant, response, agrees: voteResult.agrees, voteConfidence: voteResult.confidence, voteType: voteResult.type });

      const message: RealtimeMessage = {
        id: messageId,
        sessionId: session.id,
        ai: participant,
        content: response,
        timestamp: Date.now(),
        tokenCount: Math.floor(response.length / 4),
        type: voteResult.agrees ? 'message' : 'thinking',
      };

      const messages = messagesStore.get(session.id) || [];
      messages.push(message);
      messagesStore.set(session.id, messages);

      // Save message to DB immediately for real-time persistence
      saveMessageToDB(message);

      session.messageCount = messages.length;
      session.lastActivity = Date.now();
      sessionsStore.set(session.id, session);

      broadcastSSE('message_complete', {
        sessionId: session.id,
        message,
        consensusVote: voteResult.agrees,
      });

      await sleep(300);
    }

    // Check if consensus reached
    const agreeCount = roundResponses.filter(r => r.agrees).length;
    const partialCount = roundResponses.filter(r => r.voteType === 'partial').length;
    const weightedAgreement = (agreeCount + partialCount * 0.5) / session.participants.length;
    const avgConfidence = roundResponses.reduce((sum, r) => sum + (r.voteConfidence || 0.5), 0) / roundResponses.length;
    consensusReached = weightedAgreement >= 0.7 && avgConfidence >= 0.5;

    broadcastSSE('consensus_status', {
      sessionId: session.id,
      round,
      agreeCount,
      partialCount,
      totalParticipants: session.participants.length,
      weightedAgreement: Math.round(weightedAgreement * 100),
      avgConfidence: Math.round(avgConfidence * 100),
      consensusReached,
      threshold: '70%',
      votes: roundResponses.map(r => ({ ai: r.ai, type: r.voteType, confidence: r.voteConfidence })),
    });

    if (!consensusReached && round < maxRounds) {
      // Update proposal based on feedback
      const dissenter = roundResponses.find(r => !r.agrees);
      if (dissenter) {
        currentProposal = `${currentProposal} (수정: ${dissenter.ai}의 피드백 반영)`;
      }
      await sleep(500);
    }
  }

  // Get commander conclusion for consensus
  const conclusion = await getCommanderDirective('conclude', session.round || 1);
  const actionPlan = parseActionPlan(conclusion);

  session.status = consensusReached ? 'completed' : 'failed';
  session.currentSpeaker = undefined;
  sessionsStore.set(session.id, session);

  broadcastSSE('session_completed', {
    sessionId: session.id,
    mode: 'consensus',
    consensusReached,
    finalProposal: currentProposal,
    commanderConclusion: conclusion,
    actionPlan,
    commander: {
      id: getActiveCommander(),
      name: AI_DISPLAY_NAMES[getActiveCommander()],
    },
    summary: {
      totalMessages: session.messageCount,
      totalRounds: session.round,
      participants: session.participants,
      duration: Date.now() - session.createdAt,
      keyPoints: commanderState.context?.keyPoints || [],
      agreements: commanderState.context?.agreements || [],
      disagreements: commanderState.context?.disagreements || [],
    },
  });

  // Save to database for persistence
  const messages = messagesStore.get(session.id) || [];
  await saveDiscussionToDatabase(session, messages, conclusion, 'consensus', actionPlan);
}

async function runRealParallel(session: DiscussionSession, prompt: string) {
  // Initialize commander context for parallel
  initializeCommanderContext(session.id, prompt);

  // Broadcast commander activation
  const commanderInfo = getCommanderInfo();
  broadcastSSE('commander_activated', {
    sessionId: session.id,
    commander: {
      primary: commanderInfo.primary,
      deputy: commanderInfo.deputy,
      active: commanderInfo.active,
      activeName: commanderInfo.activeName,
    },
    mode: 'parallel',
    message: `지휘관 ${commanderInfo.activeName}이(가) 병렬 실행을 감독합니다.`,
  });

  broadcastSSE('parallel_start', {
    sessionId: session.id,
    participants: session.participants,
    prompt,
    commander: getActiveCommander(),
  });

  // Send to all participants in parallel
  const promises = session.participants.map(async (participant) => {
    session.currentSpeaker = participant;

    broadcastSSE('ai_thinking', {
      sessionId: session.id,
      ai: participant,
    });

    const response = await callNCOGateway(participant, prompt);

    // Stream response
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const chunks = splitIntoChunks(response, 25);
    let accumulated = '';

    for (const chunk of chunks) {
      accumulated += chunk;
      broadcastSSE('message_chunk', {
        sessionId: session.id,
        messageId,
        ai: participant,
        chunk,
        accumulated,
        isComplete: false,
      });
      await sleep(20 + Math.random() * 30);
    }

    const message: RealtimeMessage = {
      id: messageId,
      sessionId: session.id,
      ai: participant,
      content: response,
      timestamp: Date.now(),
      tokenCount: Math.floor(response.length / 4),
      type: 'message',
    };

    const messages = messagesStore.get(session.id) || [];
    messages.push(message);
    messagesStore.set(session.id, messages);

    // Save message to DB immediately for real-time persistence
    saveMessageToDB(message);

    session.messageCount = messages.length;
    session.lastActivity = Date.now();
    sessionsStore.set(session.id, session);

    broadcastSSE('message_complete', {
      sessionId: session.id,
      message,
      mode: 'parallel',
    });

    return { participant, response };
  });

  const results = await Promise.all(promises);

  // Update commander context with all responses
  results.forEach(r => updateCommanderContext(r.participant, r.response));

  // Get commander summary for parallel results
  const conclusion = await getCommanderDirective('conclude', 1);
  const actionPlan = parseActionPlan(conclusion);

  session.status = 'completed';
  session.currentSpeaker = undefined;
  sessionsStore.set(session.id, session);

  broadcastSSE('session_completed', {
    sessionId: session.id,
    mode: 'parallel',
    commanderConclusion: conclusion,
    actionPlan,
    commander: {
      id: getActiveCommander(),
      name: AI_DISPLAY_NAMES[getActiveCommander()],
    },
    results: results.map(r => ({ ai: r.participant, responseLength: r.response.length })),
    summary: {
      totalMessages: session.messageCount,
      participants: session.participants,
      duration: Date.now() - session.createdAt,
      keyPoints: commanderState.context?.keyPoints || [],
    },
  });

  // Save to database for persistence
  const messages = messagesStore.get(session.id) || [];
  await saveDiscussionToDatabase(session, messages, conclusion, 'parallel', actionPlan);
}

// ============================================================================
// Real Delegation Mode (AI to AI task delegation with selection)
// ============================================================================

async function runRealDelegation(
  session: DiscussionSession,
  task: string,
  delegator: string,
  delegates: string[],
  criteria: string
) {
  const messages: RealtimeMessage[] = [];

  // Initialize commander context for delegation
  initializeCommanderContext(session.id, task);

  broadcastSSE('delegation_start', {
    sessionId: session.id,
    task,
    delegator,
    delegates,
    criteria,
    mode: 'delegation',
  });

  // Step 1: Delegator analyzes the task
  broadcastSSE('speaker_change', { sessionId: session.id, speaker: delegator });
  const delegatorAnalysis = await callNCOGateway(
    delegator,
    `당신은 지휘관입니다. 다음 작업을 분석하고, 어떤 AI에게 위임하면 좋을지 기준을 제시하세요.

작업: ${task}
위임 가능한 AI: ${delegates.join(', ')}
선택 기준: ${criteria === 'best_quality' ? '최고 품질' : criteria === 'fastest' ? '가장 빠른' : '합의'}

작업의 핵심 요구사항과 각 AI의 강점을 고려하여 분석해주세요.`
  );

  const delegatorMsg: RealtimeMessage = {
    id: `msg_${Date.now()}_delegator`,
    sessionId: session.id,
    ai: delegator,
    content: delegatorAnalysis,
    timestamp: Date.now(),
  };
  messages.push(delegatorMsg);
  messagesStore.set(session.id, messages);
  saveMessageToDB(delegatorMsg);
  session.messageCount = messages.length;
  sessionsStore.set(session.id, session);

  broadcastSSE('message_complete', { sessionId: session.id, message: delegatorMsg });

  // Step 2: Each delegate responds with their solution
  const delegateResponses: { ai: string; response: string; score?: number }[] = [];

  for (const delegate of delegates) {
    broadcastSSE('speaker_change', { sessionId: session.id, speaker: delegate });
    broadcastSSE('ai_thinking', { sessionId: session.id, ai: delegate });

    const response = await callNCOGateway(
      delegate,
      `지휘관이 다음 작업을 위임했습니다.

작업: ${task}

지휘관 분석:
${delegatorAnalysis}

당신의 전문성을 살려 이 작업에 대한 최선의 해결책을 제시해주세요.`
    );

    const msg: RealtimeMessage = {
      id: `msg_${Date.now()}_${delegate}`,
      sessionId: session.id,
      ai: delegate,
      content: response,
      timestamp: Date.now(),
    };
    messages.push(msg);
    messagesStore.set(session.id, messages);
    saveMessageToDB(msg);
    session.messageCount = messages.length;
    sessionsStore.set(session.id, session);

    broadcastSSE('message_complete', { sessionId: session.id, message: msg });
    delegateResponses.push({ ai: delegate, response });
  }

  // Step 3: Delegator selects the best response
  broadcastSSE('speaker_change', { sessionId: session.id, speaker: delegator });
  const selectionPrompt = `각 AI의 응답을 검토하고, ${criteria === 'best_quality' ? '가장 높은 품질의' : criteria === 'fastest' ? '가장 효율적인' : '가장 합의에 적합한'} 응답을 선택하세요.

${delegateResponses.map((r, i) => `### ${AI_DISPLAY_NAMES[r.ai] || r.ai}의 응답 (${i + 1}번):
${r.response.substring(0, 500)}...`).join('\n\n')}

선택한 AI와 그 이유를 명확히 제시하세요. 최종 결론도 작성해주세요.`;

  const selection = await callNCOGateway(delegator, selectionPrompt);
  const finalMsg: RealtimeMessage = {
    id: `msg_${Date.now()}_final`,
    sessionId: session.id,
    ai: delegator,
    content: selection,
    timestamp: Date.now(),
  };
  messages.push(finalMsg);
  messagesStore.set(session.id, messages);
  saveMessageToDB(finalMsg);
  session.messageCount = messages.length;
  session.status = 'completed';
  session.currentSpeaker = undefined;
  sessionsStore.set(session.id, session);

  broadcastSSE('message_complete', { sessionId: session.id, message: finalMsg });

  // Get commander conclusion
  const conclusion = await getCommanderDirective('conclude', 1);
  const actionPlan = parseActionPlan(conclusion);

  broadcastSSE('session_completed', {
    sessionId: session.id,
    mode: 'delegation',
    commanderConclusion: conclusion,
    actionPlan,
    commander: { id: delegator, name: AI_DISPLAY_NAMES[delegator] },
    selectedResponse: delegateResponses[0]?.ai,
    summary: {
      task,
      delegator,
      delegates,
      criteria,
      totalMessages: messages.length,
      duration: Date.now() - session.createdAt,
    },
  });

  await saveDiscussionToDatabase(session, messages, conclusion, 'delegation', actionPlan);
}

// ============================================================================
// Real Collaboration Mode (Multiple AIs working together on a goal)
// ============================================================================

async function runRealCollaboration(
  session: DiscussionSession,
  goal: string,
  coordinator: string
) {
  const messages: RealtimeMessage[] = [];
  const phases = ['분석', '계획', '실행', '검증'];

  // Initialize commander context for collaboration
  initializeCommanderContext(session.id, goal);

  broadcastSSE('collaboration_start', {
    sessionId: session.id,
    goal,
    coordinator,
    participants: session.participants,
    phases,
    mode: 'collaboration',
  });

  // Coordinator opens the collaboration
  broadcastSSE('speaker_change', { sessionId: session.id, speaker: coordinator });
  const openingMsg = await callNCOGateway(
    coordinator,
    `당신은 협업 조율자입니다. 다음 목표를 달성하기 위한 협업을 시작합니다.

목표: ${goal}
참여자: ${session.participants.map(p => AI_DISPLAY_NAMES[p] || p).join(', ')}
협업 단계: ${phases.join(' → ')}

협업 목표와 각 참여자의 역할을 설명하고, 첫 번째 단계(${phases[0]})를 시작해주세요.`
  );

  const coordMsg: RealtimeMessage = {
    id: `msg_${Date.now()}_coord_open`,
    sessionId: session.id,
    ai: coordinator,
    content: openingMsg,
    timestamp: Date.now(),
  };
  messages.push(coordMsg);
  messagesStore.set(session.id, messages);
  saveMessageToDB(coordMsg);
  session.messageCount = messages.length;
  sessionsStore.set(session.id, session);

  broadcastSSE('message_complete', { sessionId: session.id, message: coordMsg });

  // Run through collaboration phases
  for (let phaseIdx = 0; phaseIdx < phases.length; phaseIdx++) {
    const phase = phases[phaseIdx];
    const phaseContext = messages.map(m => `[${AI_DISPLAY_NAMES[m.ai] || m.ai}]: ${m.content.substring(0, 2000)}`).join('\n'); // Increased from 200 to 2000

    broadcastSSE('collaboration_phase', {
      sessionId: session.id,
      phase,
      phaseNumber: phaseIdx + 1,
      totalPhases: phases.length,
    });

    // Each non-coordinator participant contributes
    const contributors = session.participants.filter(p => p !== coordinator);
    for (const participant of contributors) {
      broadcastSSE('speaker_change', { sessionId: session.id, speaker: participant });
      broadcastSSE('ai_thinking', { sessionId: session.id, ai: participant });

      const contribution = await callNCOGateway(
        participant,
        `협업 목표: ${goal}
현재 단계: ${phase} (${phaseIdx + 1}/${phases.length})

이전 대화:
${phaseContext}

당신의 전문성을 활용하여 "${phase}" 단계에 기여해주세요.`
      );

      const contribMsg: RealtimeMessage = {
        id: `msg_${Date.now()}_${participant}_${phaseIdx}`,
        sessionId: session.id,
        ai: participant,
        content: contribution,
        timestamp: Date.now(),
      };
      messages.push(contribMsg);
      messagesStore.set(session.id, messages);
      saveMessageToDB(contribMsg);
      session.messageCount = messages.length;
      sessionsStore.set(session.id, session);

      broadcastSSE('message_complete', { sessionId: session.id, message: contribMsg });
    }

    // Coordinator summarizes the phase
    if (phaseIdx < phases.length - 1) {
      broadcastSSE('speaker_change', { sessionId: session.id, speaker: coordinator });
      const phaseSummary = await callNCOGateway(
        coordinator,
        `"${phase}" 단계가 완료되었습니다. 참여자들의 기여를 요약하고 다음 단계(${phases[phaseIdx + 1]})로 진행해주세요.`
      );

      const summaryMsg: RealtimeMessage = {
        id: `msg_${Date.now()}_coord_${phaseIdx}`,
        sessionId: session.id,
        ai: coordinator,
        content: phaseSummary,
        timestamp: Date.now(),
      };
      messages.push(summaryMsg);
      messagesStore.set(session.id, messages);
      saveMessageToDB(summaryMsg);
      session.messageCount = messages.length;
      sessionsStore.set(session.id, session);

      broadcastSSE('message_complete', { sessionId: session.id, message: summaryMsg });
    }
  }

  // Final conclusion by coordinator
  broadcastSSE('speaker_change', { sessionId: session.id, speaker: coordinator });
  const conclusion = await callNCOGateway(
    coordinator,
    `협업이 완료되었습니다.

목표: ${goal}
완료된 단계: ${phases.join(' → ')}
총 메시지: ${messages.length}

모든 참여자의 기여를 종합하여 최종 결론과 달성 결과를 작성해주세요.`
  );

  const finalMsg: RealtimeMessage = {
    id: `msg_${Date.now()}_coord_final`,
    sessionId: session.id,
    ai: coordinator,
    content: conclusion,
    timestamp: Date.now(),
  };
  messages.push(finalMsg);
  messagesStore.set(session.id, messages);
  saveMessageToDB(finalMsg);
  session.messageCount = messages.length;
  session.status = 'completed';
  session.currentSpeaker = undefined;
  sessionsStore.set(session.id, session);

  broadcastSSE('message_complete', { sessionId: session.id, message: finalMsg });

  const actionPlan = parseActionPlan(conclusion);

  broadcastSSE('session_completed', {
    sessionId: session.id,
    mode: 'collaboration',
    commanderConclusion: conclusion,
    actionPlan,
    commander: { id: coordinator, name: AI_DISPLAY_NAMES[coordinator] },
    summary: {
      goal,
      coordinator,
      phases,
      participants: session.participants,
      totalMessages: messages.length,
      duration: Date.now() - session.createdAt,
    },
  });

  await saveDiscussionToDatabase(session, messages, conclusion, 'collaboration', actionPlan);
}

export default realtimeSessionsPlugin;
