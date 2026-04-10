/**
import { Slash } from 'lucide-react';

 * NCO System Context - Default chat reference for NCO usage and AI commands
 * This context is automatically included in chat messages to provide AI with
 * up-to-date system information and command references.
 */

import type { AIProvider } from './nco-client';

// AI Provider capabilities and descriptions
export const AI_PROVIDER_INFO: Record<AIProvider, {
  name: string;
  description: string;
  strengths: string[];
  bestFor: string[];
  maxTokens: number;
  supportsStreaming: boolean;
}> = {
  'claude-code': {
    name: 'Claude Code',
    description: 'Anthropic Claude - 가장 강력한 추론 능력과 코드 분석',
    strengths: ['복잡한 추론', '코드 리뷰', '아키텍처 설계', '문서화'],
    bestFor: ['코드 리뷰', '복잡한 디버깅', '시스템 설계', '감독/지휘'],
    maxTokens: 100000,
    supportsStreaming: true,
  },
  'gemini': {
    name: 'Google Gemini',
    description: 'Google Gemini - 뛰어난 멀티태스킹과 빠른 응답',
    strengths: ['멀티모달', '빠른 처리', '웹 검색', '최신 정보'],
    bestFor: ['일반 질문', '웹 검색', '최신 정보 조회', '빠른 응답'],
    maxTokens: 32000,
    supportsStreaming: true,
  },
  'copilot': {
    name: 'GitHub Copilot',
    description: 'GitHub Copilot - 코드 완성과 GitHub 통합',
    strengths: ['코드 완성', 'GitHub 통합', 'IDE 지원', '빠른 제안'],
    bestFor: ['코드 완성', 'GitHub 작업', '빠른 코드 제안'],
    maxTokens: 8000,
    supportsStreaming: true,
  },
  'cursor-agent': {
    name: 'Cursor Agent',
    description: 'Cursor AI - 빠른 코드 에디팅과 리팩토링',
    strengths: ['빠른 응답', '코드 에디팅', '리팩토링', '인라인 수정'],
    bestFor: ['코드 수정', '리팩토링', '빠른 편집'],
    maxTokens: 16000,
    supportsStreaming: true,
  },
  'codex': {
    name: 'OpenAI Codex',
    description: 'OpenAI Codex - 코드 생성 전문',
    strengths: ['코드 생성', '다양한 언어 지원', 'API 작성'],
    bestFor: ['코드 생성', '새 기능 구현', 'API 개발'],
    maxTokens: 8000,
    supportsStreaming: true,
  },
  'ollama': {
    name: 'Ollama (Local)',
    description: 'Ollama - 로컬 LLM으로 프라이버시 보장',
    strengths: ['로컬 실행', '프라이버시', '무료', '오프라인 가능'],
    bestFor: ['민감한 데이터', '오프라인 작업', '무료 사용'],
    maxTokens: 4096,
    supportsStreaming: true,
  },
  'gemini-api': {
    name: 'Gemini API',
    description: 'Google Gemini API - 직접 API 액세스',
    strengths: ['API 직접 연동', '멀티모달', '빠른 처리', '최신 정보'],
    bestFor: ['API 통합', '자동화', '프로그래매틱 액세스'],
    maxTokens: 32000,
    supportsStreaming: true,
  },
  'aider': {
    name: 'Aider',
    description: 'Aider - AI 페어 프로그래밍 도구',
    strengths: ['페어 프로그래밍', '코드 수정', 'Git 통합', 'CLI 기반'],
    bestFor: ['코드 수정', '페어 프로그래밍', 'Git 작업'],
    maxTokens: 32000,
    supportsStreaming: true,
  },
  'opencode': {
    name: 'OpenCode',
    description: 'OpenCode - 다목적 AI 코딩 도구 (75+ LLM 지원)',
    strengths: ['다목적', '코드 분석', '리서치', '문서화', 'TUI 인터페이스'],
    bestFor: ['코드 생성', '분석', '리서치', '문서화', '멀티 모델'],
    maxTokens: 128000,
    supportsStreaming: true,
  },
};

// NCO Chat Mode descriptions
export const CHAT_MODE_INFO = {
  individual: {
    name: '개별 (Individual)',
    description: '단일 AI와 1:1 대화',
    useCase: '빠른 질문, 특정 AI 전문성 활용',
    command: '/nco-task {ai} {prompt}',
  },
  parallel: {
    name: '병렬 (Parallel)',
    description: '여러 AI에게 동시 질문, 모든 응답 수집',
    useCase: '다양한 관점 수집, 비교 분석',
    command: '/nco-parallel {prompt}',
  },
  broadcast: {
    name: '브로드캐스트 (Broadcast)',
    description: '모든 AI에게 동시 전송',
    useCase: '코드 리뷰, 아이디어 수집',
    command: '/nco-broadcast {prompt}',
  },
  discussion: {
    name: '토론 (Discussion)',
    description: 'AI들이 주제에 대해 토론',
    useCase: '아키텍처 결정, 기술 선택',
    command: '/nco-discussion {topic}',
  },
  consensus: {
    name: '합의 (Consensus)',
    description: 'AI들이 합의점 도출',
    useCase: '최종 결정, 베스트 프랙티스 도출',
    command: '/nco-consensus {question}',
  },
};

// NCO API Endpoints
export const NCO_API_ENDPOINTS = {
  // Task Management
  task: {
    submit: 'POST /api/tasks',
    status: 'GET /api/tasks/{taskId}',
    cancel: 'POST /api/tasks/{taskId}/cancel',
    list: 'GET /api/tasks',
  },
  // Chat
  chat: {
    message: 'POST /api/chat/messages',
    parallel: 'POST /api/chat/parallel',
    broadcast: 'POST /api/chat/broadcast',
    discussion: 'POST /api/chat/discussion',
    consensus: 'POST /api/chat/consensus',
    stream: 'GET /api/chat/stream (SSE)',
  },
  // System
  system: {
    health: 'GET /health',
    daemons: 'GET /api/daemons',
    providers: 'GET /api/chat/ais',
  },
};

// NCO Slash Commands
export const NCO_SLASH_COMMANDS = [
  { command: '/nco-start', description: '전체 NCO 스택 시작 (Redis + Backend + Dashboard)' },
  { command: '/nco-stop', description: '모든 NCO 서비스 중지' },
  { command: '/nco-status', description: '시스템 상태 확인' },
  { command: '/nco-task {ai} {prompt}', description: '특정 AI에게 태스크 전송' },
  { command: '/nco-parallel {prompt}', description: '여러 AI에게 병렬 전송' },
  { command: '/nco-broadcast {prompt}', description: '모든 AI에게 브로드캐스트' },
  { command: '/nco-discussion {topic}', description: 'AI 토론 시작' },
  { command: '/nco-consensus {question}', description: 'AI 합의 프로세스 시작' },
  { command: '/nco-providers', description: '사용 가능한 AI 목록' },
  { command: '/nco-daemons', description: 'AI 데몬 관리' },
  { command: '/nco-logs', description: 'NCO 로그 확인' },
  { command: '/nco-help', description: 'NCO 도움말' },
];

// Skills that can provide latest information
export const REALTIME_INFO_SKILLS = [
  {
    name: 'bitcoin-price-checker',
    description: '실시간 비트코인 가격 조회 (CoinGecko API)',
    trigger: ['비트코인', 'btc', '코인 가격', 'bitcoin price'],
  },
  // Future skills can be added here
];

// System context generator
export interface SystemContextOptions {
  includeAIInfo?: boolean;
  includeModes?: boolean;
  includeCommands?: boolean;
  includeRealtimeSkills?: boolean;
  currentTime?: boolean;
}

export function generateSystemContext(options: SystemContextOptions = {}): string {
  const {
    includeAIInfo = true,
    includeModes = true,
    includeCommands = true,
    includeRealtimeSkills = true,
    currentTime = true,
  } = options;

  const sections: string[] = [];

  // Current timestamp
  if (currentTime) {
    sections.push(`## Current Time
현재 시각: ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
Today: ${new Date().toISOString().split('T')[0]}`);
  }

  // AI Provider info
  if (includeAIInfo) {
    const aiList = Object.entries(AI_PROVIDER_INFO)
      .map(([id, info]) => `- **${info.name}** (${id}): ${info.description}
  - 강점: ${info.strengths.join(', ')}
  - 추천 용도: ${info.bestFor.join(', ')}`)
      .join('\n');

    sections.push(`## Available AI Providers
${aiList}`);
  }

  // Chat modes
  if (includeModes) {
    const modeList = Object.entries(CHAT_MODE_INFO)
      .map(([, info]) => `- **${info.name}**: ${info.description}
  - 사용: ${info.useCase}
  - 명령어: \`${info.command}\``)
      .join('\n');

    sections.push(`## Chat Modes
${modeList}`);
  }

  // Slash commands
  if (includeCommands) {
    const cmdList = NCO_SLASH_COMMANDS
      .map(cmd => `- \`${cmd.command}\`: ${cmd.description}`)
      .join('\n');

    sections.push(`## NCO Commands
${cmdList}`);
  }

  // Realtime skills
  if (includeRealtimeSkills && REALTIME_INFO_SKILLS.length > 0) {
    const skillList = REALTIME_INFO_SKILLS
      .map(skill => `- **${skill.name}**: ${skill.description}
  - 트리거: ${skill.trigger.join(', ')}`)
      .join('\n');

    sections.push(`## Real-time Information Skills
최신 정보가 필요할 때 자동으로 트리거되는 스킬:
${skillList}`);
  }

  return `# NCO System Context

${sections.join('\n\n')}

---
*이 컨텍스트는 채팅에서 자동으로 참조됩니다.*
`;
}

// Detect if message needs real-time information
export function detectRealtimeInfoNeed(message: string): string | null {
  const lowerMessage = message.toLowerCase();

  for (const skill of REALTIME_INFO_SKILLS) {
    for (const trigger of skill.trigger) {
      if (lowerMessage.includes(trigger.toLowerCase())) {
        return skill.name;
      }
    }
  }

  // General patterns for latest info queries
  const latestInfoPatterns = [
    /최신|latest|현재|current|지금|now|오늘|today/i,
    /가격|price|시세|rate|환율/i,
    /뉴스|news|소식/i,
    /날씨|weather/i,
    /주가|stock|주식/i,
  ];

  const hasLatestKeyword = latestInfoPatterns.some(pattern => pattern.test(message));

  if (hasLatestKeyword) {
    return 'web-search-recommended';
  }

  return null;
}

// Get supervisor recommendation based on task type
export function getSupervisorRecommendation(taskType: string): AIProvider {
  const taskMappings: Record<string, AIProvider> = {
    'code-review': 'claude-code',
    'architecture': 'claude-code',
    'debugging': 'claude-code',
    'general': 'gemini',
    'search': 'gemini',
    'latest-info': 'gemini',
    'code-generation': 'copilot',
    'refactoring': 'cursor-agent',
    'api-development': 'codex',
    'private-data': 'ollama',
  };

  return taskMappings[taskType] || 'claude-code';
}

// Default system prompt for chat
export const DEFAULT_SYSTEM_PROMPT = `당신은 NCO (Neural CLI Orchestrator) 시스템의 AI 어시스턴트입니다.

## 핵심 역할
- 사용자의 개발 작업을 지원
- 다른 AI들과 협업하여 최적의 답변 제공
- 필요시 도구와 스킬을 활용

## 응답 규칙
1. **최신 정보 필요시**: 웹 검색이나 API 호출 추천
2. **코드 작업시**: 실제 파일 경로와 라인 번호 포함
3. **복잡한 질문시**: 다른 AI와의 협업 제안
4. **불확실한 정보**: 솔직히 모른다고 답변, 추측 금지

## 사용 가능한 도구
- 파일 읽기/쓰기/편집
- CLI 명령 실행
- MCP 서버 호출
- 스킬 트리거

## 응답 스타일
- 간결하고 명확하게
- 코드는 markdown 코드 블록 사용
- 한국어로 답변 (영어 기술 용어는 그대로 사용)
`;

export default {
  AI_PROVIDER_INFO,
  CHAT_MODE_INFO,
  NCO_API_ENDPOINTS,
  NCO_SLASH_COMMANDS,
  REALTIME_INFO_SKILLS,
  generateSystemContext,
  detectRealtimeInfoNeed,
  getSupervisorRecommendation,
  DEFAULT_SYSTEM_PROMPT,
};
