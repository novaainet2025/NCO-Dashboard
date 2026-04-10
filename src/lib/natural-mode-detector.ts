/**
 * Natural Language Mode Detector
 *
 * 자연어 입력을 분석하여 최적의 NCO 모드를 자동으로 감지합니다.
 * - Individual: 단순 질문, 개인적 요청
 * - Parallel: 다양한 관점, 비교, 여러 AI 동시 필요
 * - Discussion: 토론, 논쟁, 다각적 분석 필요
 * - Consensus: 합의, 결정, 최종 선택 필요
 * - Delegation: 특정 전문 분야 작업
 */

import type { AIProvider } from './nco-client';
import { ALL_AI_PROVIDERS } from '../types/ai-provider';

// 감지된 모드 타입
export type DetectedMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation';

// 모드 감지 결과
export interface ModeDetectionResult {
  mode: DetectedMode;
  confidence: number;        // 0-1
  reasoning: string;         // 감지 이유
  keywords: string[];        // 감지된 키워드
  suggestedAIs: AIProvider[]; // 추천 AI들
  alternativeMode?: DetectedMode; // 대안 모드
}

// 모드별 키워드 패턴
const MODE_PATTERNS: Record<DetectedMode, {
  keywords: string[];
  phrases: RegExp[];
  weight: number;
}> = {
  parallel: {
    keywords: [
      // 한국어
      '비교', '각각', '모두', '동시에', '여러', '다양한', '전부', '함께',
      '병렬', '동시', '한꺼번에', '각자', '모든 AI', '전체',
      // 영어
      'compare', 'all', 'each', 'simultaneously', 'multiple', 'various',
      'parallel', 'together', 'every', 'all AIs', 'everyone'
    ],
    phrases: [
      /모든?\s*(AI|에이아이).*에게/i,
      /각각의?\s*(AI|의견|관점)/i,
      /다\s*같이/,
      /한꺼번에\s*(물어|질문|요청)/,
      /비교해\s*(줘|주세요|봐)/,
      /다양한\s*(의견|관점|답변)/,
      /모두에게\s*(물어|질문)/,
      /ask\s*(all|every)/i,
      /compare.*answers?/i,
      /get.*multiple.*opinions?/i
    ],
    weight: 1.2
  },
  discussion: {
    keywords: [
      // 한국어
      '토론', '논의', '논쟁', '토의', '분석', '검토', '의견교환',
      '장단점', '찬반', '심층', '깊이', '따져', '생각',
      // 영어
      'discuss', 'debate', 'argue', 'analyze', 'review', 'exchange',
      'pros and cons', 'deep', 'think', 'consider'
    ],
    phrases: [
      /토론해\s*(줘|주세요|봐)/,
      /(장단점|찬반).*분석/,
      /깊이\s*(있게|있는)/,
      /심층.*분석/,
      /의견.*나눠/,
      /어떻게\s*생각/,
      /논의해\s*(줘|주세요)/,
      /let'?s?\s*discuss/i,
      /debate\s*about/i,
      /pros?\s*and\s*cons?/i
    ],
    weight: 1.3
  },
  consensus: {
    keywords: [
      // 한국어
      '합의', '결정', '선택', '결론', '최종', '투표', '정하',
      '어떤 게', '무엇이', '뭐가', '베스트', '최선', '추천',
      // 영어
      'consensus', 'decide', 'choose', 'conclusion', 'final', 'vote',
      'which', 'best', 'recommend', 'select'
    ],
    phrases: [
      /합의.*도출/,
      /결정해\s*(줘|주세요)/,
      /최종.*결론/,
      /뭐가\s*(좋|나)/,
      /어떤\s*게\s*(좋|나|맞)/,
      /추천해\s*(줘|주세요)/,
      /투표.*해/,
      /reach.*consensus/i,
      /make.*decision/i,
      /which.*is\s*(best|better)/i
    ],
    weight: 1.4
  },
  delegation: {
    keywords: [
      // 한국어 - 전문 분야 지정
      '코드', '번역', '요약', '작성', '생성', '만들어',
      '파일', '분석해', '검색', '찾아', '수정', '고쳐',
      // 영어
      'code', 'translate', 'summarize', 'write', 'generate', 'create',
      'file', 'analyze', 'search', 'find', 'fix', 'modify'
    ],
    phrases: [
      /코드.*작성/,
      /번역해\s*(줘|주세요)/,
      /요약해\s*(줘|주세요)/,
      /파일.*생성/,
      /(수정|고쳐)\s*(줘|주세요)/,
      /write.*code/i,
      /translate.*to/i,
      /summarize.*this/i
    ],
    weight: 0.8  // 낮은 가중치 (기본 모드에 가까움)
  },
  individual: {
    keywords: [
      // 한국어 - 단순 질문
      '뭐야', '뭐지', '뭔지', '알려줘', '설명해', '이해',
      '간단히', '짧게', '빠르게', '질문',
      // 영어
      'what', 'how', 'why', 'explain', 'tell', 'understand',
      'simple', 'quick', 'brief', 'question'
    ],
    phrases: [
      /뭐야\??$/,
      /알려\s*(줘|주세요)/,
      /설명해\s*(줘|주세요)/,
      /^what\s+(is|are)/i,
      /^how\s+(do|does|can)/i,
      /^why\s+(is|are|do)/i
    ],
    weight: 0.6  // 가장 낮은 가중치 (기본값)
  }
};

// AI 능력 매핑
const AI_CAPABILITIES: Record<AIProvider, {
  strengths: string[];
  specialties: string[];
}> = {
  'gemini': {
    strengths: ['research', 'translation', 'general', 'creative'],
    specialties: ['다국어', '번역', '검색', '리서치', 'multilingual']
  },
  'codex': {
    strengths: ['code', 'analysis', 'debugging'],
    specialties: ['코드', '프로그래밍', '디버깅', 'code', 'programming']
  },
  'claude-code': {
    strengths: ['code', 'analysis', 'creative', 'reasoning'],
    specialties: ['코드 분석', '복잡한 로직', '추론', 'complex analysis']
  },
  'copilot': {
    strengths: ['code', 'completion', 'snippets'],
    specialties: ['코드 완성', '스니펫', 'autocomplete', 'snippets']
  },
  'cursor-agent': {
    strengths: ['code', 'analysis', 'refactoring'],
    specialties: ['리팩토링', '코드 수정', 'refactoring', 'code edit']
  },
  'ollama': {
    strengths: ['general', 'creative', 'local'],
    specialties: ['일반', '창의적', 'general', 'creative', 'local']
  },
  'gemini-api': {
    strengths: ['research', 'translation', 'general', 'api'],
    specialties: ['API', '다국어', 'API access', 'direct integration']
  },
  'aider': {
    strengths: ['code', 'editing', 'pair-programming'],
    specialties: ['코드 수정', '페어 프로그래밍', 'code editing', 'pair programming']
  },
  'opencode': {
    strengths: ['general', 'code', 'analysis', 'research', 'documentation'],
    specialties: ['다목적', '코드', '분석', 'versatile', 'multi-purpose']
  }
};

/**
 * 자연어 입력에서 모드를 감지합니다.
 */
export function detectMode(input: string, enabledAIs: AIProvider[] = []): ModeDetectionResult {
  const normalizedInput = input.toLowerCase().trim();
  const scores: Record<DetectedMode, number> = {
    individual: 0,
    parallel: 0,
    discussion: 0,
    consensus: 0,
    delegation: 0
  };

  const detectedKeywords: string[] = [];

  // 각 모드별 점수 계산
  for (const [mode, patterns] of Object.entries(MODE_PATTERNS) as [DetectedMode, typeof MODE_PATTERNS[DetectedMode]][]) {
    // 키워드 매칭
    for (const keyword of patterns.keywords) {
      if (normalizedInput.includes(keyword.toLowerCase())) {
        scores[mode] += patterns.weight;
        detectedKeywords.push(keyword);
      }
    }

    // 정규식 패턴 매칭 (더 높은 점수)
    for (const phrase of patterns.phrases) {
      if (phrase.test(normalizedInput)) {
        scores[mode] += patterns.weight * 1.5;
      }
    }
  }

  // 특수 패턴 감지

  // "모든 AI에게" 같은 명시적 병렬 요청
  if (/모든?\s*(AI|에이아이)/i.test(normalizedInput) || /all\s*AIs?/i.test(normalizedInput)) {
    scores.parallel += 2.0;
  }

  // 물음표 여러 개 = 다양한 의견 원함
  if ((normalizedInput.match(/\?/g) || []).length >= 2) {
    scores.parallel += 0.5;
    scores.discussion += 0.5;
  }

  // "vs" 또는 "대" = 비교/토론
  if (/\svs\.?\s/i.test(normalizedInput) || /\s대\s/.test(normalizedInput)) {
    scores.discussion += 1.0;
    scores.parallel += 0.5;
  }

  // 복잡성 감지 (긴 입력 = 더 복잡한 모드)
  if (input.length > 200) {
    scores.discussion += 0.3;
    scores.parallel += 0.2;
  }

  // 최고 점수 모드 찾기
  const sortedModes = Object.entries(scores)
    .sort(([, a], [, b]) => b - a) as [DetectedMode, number][];

  const [topMode, topScore] = sortedModes[0];
  const [secondMode, secondScore] = sortedModes[1];

  // 신뢰도 계산
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const confidence = totalScore > 0
    ? Math.min(topScore / totalScore + 0.2, 1)
    : 0.5;

  // 모든 점수가 0이면 기본값은 individual
  const detectedMode: DetectedMode = topScore > 0 ? topMode : 'individual';

  // 추천 AI 결정
  const suggestedAIs = determineSuggestedAIs(normalizedInput, detectedMode, enabledAIs);

  // 감지 이유 생성
  const reasoning = generateReasoning(detectedMode, detectedKeywords, confidence);

  return {
    mode: detectedMode,
    confidence,
    reasoning,
    keywords: [...new Set(detectedKeywords)],
    suggestedAIs,
    alternativeMode: secondScore > 0 ? secondMode : undefined
  };
}

/**
 * 입력과 모드에 따라 추천 AI를 결정합니다.
 */
function determineSuggestedAIs(
  input: string,
  mode: DetectedMode,
  enabledAIs: AIProvider[]
): AIProvider[] {
  // Use centralized provider list from types/ai-provider.ts
  const allAIs: AIProvider[] = [...ALL_AI_PROVIDERS];
  const availableAIs = enabledAIs.length > 0 ? enabledAIs : allAIs;

  // Parallel, Discussion, Consensus는 모든 활성화된 AI 사용
  if (mode === 'parallel' || mode === 'discussion' || mode === 'consensus') {
    return availableAIs;
  }

  // Delegation은 특성에 맞는 AI 선택
  if (mode === 'delegation') {
    const matched: AIProvider[] = [];

    for (const ai of availableAIs) {
      const caps = AI_CAPABILITIES[ai];
      for (const specialty of caps.specialties) {
        if (input.includes(specialty.toLowerCase())) {
          matched.push(ai);
          break;
        }
      }
    }

    return matched.length > 0 ? matched : [availableAIs[0]];
  }

  // Individual은 첫 번째 가용 AI
  return [availableAIs[0]];
}

/**
 * 감지 이유를 생성합니다.
 */
function generateReasoning(mode: DetectedMode, keywords: string[], confidence: number): string {
  const confidenceText = confidence > 0.8 ? '높은' : confidence > 0.5 ? '중간' : '낮은';

  const modeDescriptions: Record<DetectedMode, string> = {
    parallel: '여러 AI의 동시 응답이 필요한 요청',
    discussion: 'AI들 간의 토론/논의가 필요한 요청',
    consensus: 'AI들의 합의/결정이 필요한 요청',
    delegation: '특정 전문 분야의 단일 작업',
    individual: '단순 질문 또는 개별 요청'
  };

  if (keywords.length > 0) {
    return `${confidenceText} 신뢰도로 '${modeDescriptions[mode]}'으로 감지됨. 키워드: ${keywords.slice(0, 3).join(', ')}`;
  }

  return `기본 모드로 '${modeDescriptions[mode]}'을 선택함`;
}

/**
 * 모드 감지기 클래스 (상태 유지)
 */
export class NaturalModeDetector {
  private history: ModeDetectionResult[] = [];
  private enabledAIs: AIProvider[] = [];

  constructor(enabledAIs?: AIProvider[]) {
    this.enabledAIs = enabledAIs || [];
  }

  /**
   * 활성화된 AI 목록 설정
   */
  setEnabledAIs(ais: AIProvider[]): void {
    this.enabledAIs = ais;
  }

  /**
   * 입력 분석 및 모드 감지
   */
  analyze(input: string): ModeDetectionResult {
    const result = detectMode(input, this.enabledAIs);
    this.history.push(result);

    // 히스토리 제한 (최근 10개만 유지)
    if (this.history.length > 10) {
      this.history.shift();
    }

    return result;
  }

  /**
   * 히스토리 기반 모드 추천 (패턴 학습)
   */
  getRecommendedMode(): DetectedMode | null {
    if (this.history.length < 3) return null;

    const recentModes = this.history.slice(-5).map(h => h.mode);
    const modeCounts = recentModes.reduce((acc, mode) => {
      acc[mode] = (acc[mode] || 0) + 1;
      return acc;
    }, {} as Record<DetectedMode, number>);

    const mostUsed = Object.entries(modeCounts)
      .sort(([, a], [, b]) => b - a)[0];

    return mostUsed ? mostUsed[0] as DetectedMode : null;
  }

  /**
   * 히스토리 초기화
   */
  clearHistory(): void {
    this.history = [];
  }
}

// 싱글톤 인스턴스
let detectorInstance: NaturalModeDetector | null = null;

export function getNaturalModeDetector(): NaturalModeDetector {
  if (!detectorInstance) {
    detectorInstance = new NaturalModeDetector();
  }
  return detectorInstance;
}

export default {
  detectMode,
  getNaturalModeDetector,
  NaturalModeDetector
};
