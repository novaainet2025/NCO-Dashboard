/**
import { Check } from 'lucide-react';

 * NCO CLI Engine
 *
 * CLI 기반으로 NCO 명령을 실행하고 결과를 수집합니다.
 * 채팅 UI는 결과만 표시하고, 실제 통신은 NCO API를 통해 처리합니다.
 */

import { ncoClient } from './nco-client';
import { type DetectedMode, detectMode, getNaturalModeDetector } from './natural-mode-detector';
import { AI_PROVIDERS } from './nco-core';
import type { AIProvider } from '../types/ai-provider';

// 실행 결과 타입
export interface AIResponse {
  ai: AIProvider;
  response: string;
  startTime: number;
  endTime: number;
  duration: number;
  status: 'success' | 'error' | 'timeout' | 'rate_limited';
  error?: string;
  taskId?: string;
}

// 종합 결과 타입
export interface SynthesisResult {
  summary: string;
  keyPoints: string[];
  consensus?: string;
  disagreements?: string[];
  recommendation?: string;
}

// 실행 결과 타입
export interface ExecutionResult {
  mode: DetectedMode;
  prompt: string;
  responses: AIResponse[];
  synthesis?: SynthesisResult;
  totalDuration: number;
  timestamp: number;
  participatingAIs: AIProvider[];
}

// 실행 옵션
export interface ExecutionOptions {
  timeout?: number; // 기본 60초
  enableSynthesis?: boolean; // 종합 결과 생성 여부 (기본 true)
  synthesisAI?: AIProvider; // 종합 결과 생성 AI (기본 gemini)
  onProgress?: (progress: ExecutionProgress) => void;
  onAIResponse?: (response: AIResponse) => void;
  signal?: AbortSignal;
}

// 진행 상태
export interface ExecutionProgress {
  phase: 'detecting' | 'executing' | 'synthesizing' | 'completed' | 'error';
  message: string;
  completedAIs: AIProvider[];
  pendingAIs: AIProvider[];
  progress: number; // 0-100
}

/**
 * NCO CLI Engine 클래스
 */
export class NCOCliEngine {
  private enabledAIs: AIProvider[] = [];
  private abortController: AbortController | null = null;

  constructor() {
    this.loadEnabledAIs();
  }

  /**
   * 활성화된 AI 로드
   */
  private async loadEnabledAIs(): Promise<void> {
    try {
      const response = await fetch('/api/ai-providers/enabled');
      if (response.ok) {
        const data = await response.json();
        this.enabledAIs =
          data.providers
            ?.filter((p: { enabled: boolean }) => p.enabled)
            ?.map((p: { id: AIProvider }) => p.id) || [];
      }
    } catch {
      // 기본값 사용
      this.enabledAIs = [...AI_PROVIDERS];
    }
  }

  /**
   * 활성화된 AI 설정
   */
  setEnabledAIs(ais: AIProvider[]): void {
    this.enabledAIs = ais;
    getNaturalModeDetector().setEnabledAIs(ais);
  }

  /**
   * 메시지 실행 (자동 모드 감지)
   */
  async execute(input: string, options: ExecutionOptions = {}): Promise<ExecutionResult> {
    const startTime = Date.now();
    this.abortController = new AbortController();

    const {
      timeout = 60000,
      enableSynthesis = true,
      synthesisAI = 'gemini',
      onProgress,
      onAIResponse,
      signal,
    } = options;

    // 외부 AbortSignal과 연결
    if (signal) {
      signal.addEventListener('abort', () => this.abortController?.abort());
    }

    try {
      // 🔥 언어 지시 추가 - 입력 언어로 응답
      const languageInstruction = `[중요: 언어 규칙]
사용자의 입력 언어와 동일한 언어로 응답하세요.
- 한국어 입력 → 한국어로 응답
- English input → Respond in English

`;
      const enhancedInput = languageInstruction + input;

      // 1. 모드 감지
      onProgress?.({
        phase: 'detecting',
        message: '입력 분석 중...',
        completedAIs: [],
        pendingAIs: this.enabledAIs,
        progress: 5,
      });

      const detection = detectMode(input, this.enabledAIs); // 원본 input으로 감지
      const { mode, suggestedAIs } = detection;

      // [REMOVED] console.log(`[NCO CLI] 감지된 모드: ${mode}, AI: ${suggestedAIs.join(', ')}`);

      // 2. 모드별 실행
      let responses: AIResponse[];

      onProgress?.({
        phase: 'executing',
        message: `${mode} 모드로 실행 중...`,
        completedAIs: [],
        pendingAIs: suggestedAIs,
        progress: 10,
      });

      switch (mode) {
        case 'parallel':
          responses = await this.executeParallel(enhancedInput, suggestedAIs, {
            timeout,
            onProgress,
            onAIResponse,
          });
          break;

        case 'discussion':
          responses = await this.executeDiscussion(enhancedInput, suggestedAIs, {
            timeout,
            onProgress,
            onAIResponse,
          });
          break;

        case 'consensus':
          responses = await this.executeConsensus(enhancedInput, suggestedAIs, {
            timeout,
            onProgress,
            onAIResponse,
          });
          break;

        case 'delegation':
        case 'individual':
        default:
          responses = await this.executeIndividual(enhancedInput, suggestedAIs[0] || 'gemini', {
            timeout,
            onProgress,
            onAIResponse,
          });
          break;
      }

      // 3. 종합 결과 생성
      let synthesis: SynthesisResult | undefined;

      if (enableSynthesis && responses.length > 1) {
        onProgress?.({
          phase: 'synthesizing',
          message: '결과 종합 중...',
          completedAIs: responses.map((r) => r.ai),
          pendingAIs: [],
          progress: 85,
        });

        synthesis = await this.generateSynthesis(input, responses, synthesisAI);
      }

      const totalDuration = Date.now() - startTime;

      onProgress?.({
        phase: 'completed',
        message: '완료',
        completedAIs: responses.map((r) => r.ai),
        pendingAIs: [],
        progress: 100,
      });

      return {
        mode,
        prompt: input,
        responses,
        synthesis,
        totalDuration,
        timestamp: startTime,
        participatingAIs: responses.map((r) => r.ai),
      };
    } catch (error) {
      onProgress?.({
        phase: 'error',
        message: error instanceof Error ? error.message : '실행 오류',
        completedAIs: [],
        pendingAIs: [],
        progress: 0,
      });

      throw error;
    }
  }

  /**
   * 병렬 실행 (모든 AI 동시에)
   */
  private async executeParallel(
    input: string,
    ais: AIProvider[],
    options: {
      timeout: number;
      onProgress?: (progress: ExecutionProgress) => void;
      onAIResponse?: (response: AIResponse) => void;
    }
  ): Promise<AIResponse[]> {
    const { timeout, onProgress, onAIResponse } = options;
    const completedAIs: AIProvider[] = [];

    // 모든 AI에 동시에 요청
    const promises = ais.map(async (ai): Promise<AIResponse> => {
      const startTime = Date.now();

      try {
        const result = await ncoClient.submitTask({
          ai,
          prompt: input,
          timeout,
          task_name: `Parallel: ${input.slice(0, 30)}...`,
          metadata: {
            source: 'NCO CLI Engine',
            mode: 'parallel',
          },
        });

        // 결과 대기
        const taskResult = await ncoClient.waitForTask(result.taskId, ai, {
          maxWaitTime: timeout,
          pollInterval: 500,
        });

        const endTime = Date.now();
        // 🔥 Fix: Check both flat response and nested result.response
        const aiResponseText = taskResult.response || taskResult.result?.response || '';
        const aiError = taskResult.error || taskResult.result?.error;

        const response: AIResponse = {
          ai,
          response: aiResponseText,
          startTime,
          endTime,
          duration: endTime - startTime,
          status:
            taskResult.status === 'completed' && aiResponseText
              ? 'success'
              : taskResult.status === 'completed'
                ? 'error'
                : 'error',
          error:
            aiError ||
            (taskResult.status === 'completed' && !aiResponseText
              ? '응답이 비어있습니다'
              : undefined),
          taskId: result.taskId,
        };

        completedAIs.push(ai);
        onAIResponse?.(response);

        onProgress?.({
          phase: 'executing',
          message: `${ai} 완료`,
          completedAIs: [...completedAIs],
          pendingAIs: ais.filter((a) => !completedAIs.includes(a)),
          progress: 10 + (completedAIs.length / ais.length) * 70,
        });

        return response;
      } catch (error) {
        const endTime = Date.now();
        const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류';

        const response: AIResponse = {
          ai,
          response: '',
          startTime,
          endTime,
          duration: endTime - startTime,
          status: errorMessage.includes('rate') ? 'rate_limited' : 'error',
          error: errorMessage,
        };

        completedAIs.push(ai);
        onAIResponse?.(response);

        return response;
      }
    });

    return Promise.all(promises);
  }

  /**
   * 토론 실행 (순차적, 이전 응답 참조)
   */
  private async executeDiscussion(
    input: string,
    ais: AIProvider[],
    options: {
      timeout: number;
      onProgress?: (progress: ExecutionProgress) => void;
      onAIResponse?: (response: AIResponse) => void;
    }
  ): Promise<AIResponse[]> {
    const { timeout, onProgress, onAIResponse } = options;
    const responses: AIResponse[] = [];
    const maxRounds = 2; // 최대 2라운드

    for (let round = 0; round < maxRounds; round++) {
      for (const ai of ais) {
        if (this.abortController?.signal.aborted) break;

        const startTime = Date.now();

        // 이전 응답들을 컨텍스트로 구성
        const context =
          responses.length > 0
            ? `\n\n이전 토론 내용:\n${responses
                .map((r) => `[${r.ai}]: ${r.response.slice(0, 500)}...`)
                .join('\n\n')}`
            : '';

        const discussionPrompt =
          round === 0
            ? `다음 주제에 대해 당신의 의견을 제시해주세요:\n\n${input}`
            : `다음 주제에 대한 토론입니다. 이전 의견들을 참고하여 보완하거나 반박해주세요:

주제: ${input}
${context}

당신의 의견:`;

        try {
          const result = await ncoClient.submitTask({
            ai,
            prompt: discussionPrompt,
            timeout: timeout / (ais.length * maxRounds),
            task_name: `Discussion R${round + 1}: ${ai}`,
            metadata: {
              source: 'NCO CLI Engine',
              mode: 'discussion',
              round: round + 1,
            },
          });

          const taskResult = await ncoClient.waitForTask(result.taskId, ai, {
            maxWaitTime: timeout / (ais.length * maxRounds),
            pollInterval: 500,
          });

          const endTime = Date.now();
          const response: AIResponse = {
            ai,
            response: taskResult.result?.response || '',
            startTime,
            endTime,
            duration: endTime - startTime,
            status: taskResult.status === 'completed' ? 'success' : 'error',
            error: taskResult.result?.error,
            taskId: result.taskId,
          };

          responses.push(response);
          onAIResponse?.(response);

          onProgress?.({
            phase: 'executing',
            message: `${ai} 토론 참여 완료 (라운드 ${round + 1})`,
            completedAIs: responses.map((r) => r.ai),
            pendingAIs: ais.filter((a) => !responses.some((r) => r.ai === a)),
            progress: 10 + (responses.length / (ais.length * maxRounds)) * 70,
          });
        } catch (error) {
          const endTime = Date.now();
          responses.push({
            ai,
            response: '',
            startTime,
            endTime,
            duration: endTime - startTime,
            status: 'error',
            error: error instanceof Error ? error.message : '오류',
          });
        }
      }
    }

    return responses;
  }

  /**
   * 합의 실행 (병렬 + 투표)
   */
  private async executeConsensus(
    input: string,
    ais: AIProvider[],
    options: {
      timeout: number;
      onProgress?: (progress: ExecutionProgress) => void;
      onAIResponse?: (response: AIResponse) => void;
    }
  ): Promise<AIResponse[]> {
    const { timeout, onProgress, onAIResponse } = options;

    // 1단계: 병렬로 의견 수집
    const consensusPrompt = `다음 질문에 대해 최선의 답변을 제시하고, 마지막에 "최종 선택: [선택내용]" 형식으로 결론을 명시해주세요.

질문: ${input}

답변과 함께 반드시 "최종 선택: "으로 시작하는 결론을 포함해주세요.`;

    const responses = await this.executeParallel(consensusPrompt, ais, {
      timeout,
      onProgress,
      onAIResponse,
    });

    return responses;
  }

  /**
   * 개별 실행 (단일 AI)
   */
  private async executeIndividual(
    input: string,
    ai: AIProvider,
    options: {
      timeout: number;
      onProgress?: (progress: ExecutionProgress) => void;
      onAIResponse?: (response: AIResponse) => void;
    }
  ): Promise<AIResponse[]> {
    const { timeout, onProgress, onAIResponse } = options;
    const startTime = Date.now();

    onProgress?.({
      phase: 'executing',
      message: `${ai}에게 요청 중...`,
      completedAIs: [],
      pendingAIs: [ai],
      progress: 20,
    });

    try {
      const result = await ncoClient.submitTask({
        ai,
        prompt: input,
        timeout,
        task_name: `Individual: ${input.slice(0, 30)}...`,
        metadata: {
          source: 'NCO CLI Engine',
          mode: 'individual',
        },
      });

      const taskResult = await ncoClient.waitForTask(result.taskId, ai, {
        maxWaitTime: timeout,
        pollInterval: 500,
      });

      const endTime = Date.now();
      // 🔥 Fix: Check both flat response and nested result.response
      const aiResponseText = taskResult.response || taskResult.result?.response || '';
      const aiError = taskResult.error || taskResult.result?.error;

      const response: AIResponse = {
        ai,
        response: aiResponseText,
        startTime,
        endTime,
        duration: endTime - startTime,
        status:
          taskResult.status === 'completed' && aiResponseText
            ? 'success'
            : taskResult.status === 'completed'
              ? 'error'
              : 'error',
        error:
          aiError ||
          (taskResult.status === 'completed' && !aiResponseText
            ? '응답이 비어있습니다'
            : undefined),
        taskId: result.taskId,
      };

      onAIResponse?.(response);

      return [response];
    } catch (error) {
      const endTime = Date.now();
      return [
        {
          ai,
          response: '',
          startTime,
          endTime,
          duration: endTime - startTime,
          status: 'error',
          error: error instanceof Error ? error.message : '오류',
        },
      ];
    }
  }

  /**
   * 종합 결과 생성
   */
  private async generateSynthesis(
    originalPrompt: string,
    responses: AIResponse[],
    synthesisAI: AIProvider
  ): Promise<SynthesisResult> {
    const successResponses = responses.filter((r) => r.status === 'success');

    if (successResponses.length === 0) {
      return {
        summary: '모든 AI 응답이 실패했습니다.',
        keyPoints: [],
      };
    }

    // 종합 프롬프트 생성
    const synthesisPrompt = `다음은 여러 AI의 응답입니다. 이를 종합하여 분석해주세요.

원래 질문: ${originalPrompt}

각 AI의 응답:
${successResponses
  .map(
    (r) => `
### ${r.ai.toUpperCase()}
${r.response}
`
  )
  .join('\n---\n')}

다음 형식으로 분석해주세요:

## 종합 요약
(모든 응답의 핵심 내용을 2-3문장으로 요약)

## 핵심 포인트
- (공통적으로 언급된 중요 포인트들)

## 합의점
(AI들이 동의하는 부분)

## 이견
(AI들의 의견이 다른 부분, 있다면)

## 추천
(최종 추천 또는 결론)`;

    try {
      const result = await ncoClient.submitTask({
        ai: synthesisAI,
        prompt: synthesisPrompt,
        timeout: 30000,
        task_name: 'Synthesis',
        metadata: {
          source: 'NCO CLI Engine',
          mode: 'synthesis',
        },
      });

      const taskResult = await ncoClient.waitForTask(result.taskId, synthesisAI, {
        maxWaitTime: 30000,
        pollInterval: 500,
      });

      const synthesisText = taskResult.result?.response || '';

      // 응답 파싱
      return this.parseSynthesisResponse(synthesisText);
    } catch (error) {
      // [REMOVED] console.warn('[NCO CLI Engine] Synthesis AI failed, using local synthesis:', error);
      // 실패 시 로컬에서 종합 생성
      return this.generateLocalSynthesis(originalPrompt, successResponses);
    }
  }

  /**
   * 로컬 종합 결과 생성 (AI 실패 시 fallback)
   */
  private generateLocalSynthesis(originalPrompt: string, responses: AIResponse[]): SynthesisResult {
    const successResponses = responses.filter((r) => r.status === 'success' && r.response);
    const failedResponses = responses.filter((r) => r.status !== 'success');

    // 응답 요약 생성
    const summaryParts: string[] = [];
    if (successResponses.length > 0) {
      summaryParts.push(`${successResponses.length}개의 AI가 응답했습니다.`);
    }
    if (failedResponses.length > 0) {
      summaryParts.push(`${failedResponses.length}개의 AI가 응답에 실패했습니다.`);
    }

    // 핵심 포인트 추출 (각 AI 응답의 첫 부분)
    const keyPoints = successResponses.map((r) => {
      const content = r.response.trim();
      // 첫 줄 또는 첫 100자
      const firstLine = content.split('\n')[0];
      const excerpt = firstLine.length > 100 ? firstLine.slice(0, 100) + '...' : firstLine;
      return `${r.ai}: ${excerpt}`;
    });

    // 공통 키워드 찾기
    const allText = successResponses.map((r) => r.response.toLowerCase()).join(' ');
    const commonKeywords = ['yes', 'no', '좋', '나쁨', '추천', '권장', '안됨'].filter((kw) =>
      allText.includes(kw)
    );

    // 합의점/이견 간단히 분석
    let consensus: string | undefined;
    const disagreements: string[] = [];

    if (successResponses.length >= 2) {
      // 간단한 합의 분석 (모두 긍정적/부정적인지)
      const positiveIndicators = ['좋', '추천', '권장', '가능', 'yes', 'ok'];
      const negativeIndicators = ['안', '나쁨', '불가', '위험', 'no', 'not'];

      const positiveCount = successResponses.filter((r) =>
        positiveIndicators.some((ind) => r.response.toLowerCase().includes(ind))
      ).length;
      const negativeCount = successResponses.filter((r) =>
        negativeIndicators.some((ind) => r.response.toLowerCase().includes(ind))
      ).length;

      if (positiveCount === successResponses.length) {
        consensus = '모든 AI가 긍정적인 의견을 제시했습니다.';
      } else if (negativeCount === successResponses.length) {
        consensus = '모든 AI가 주의 또는 부정적인 의견을 제시했습니다.';
      } else if (positiveCount > 0 && negativeCount > 0) {
        disagreements.push('AI들의 의견이 긍정과 부정으로 나뉘어 있습니다.');
      }
    }

    return {
      summary: summaryParts.join(' '),
      keyPoints,
      consensus,
      disagreements: disagreements.length > 0 ? disagreements : undefined,
      recommendation:
        failedResponses.length > 0
          ? '일부 AI 응답이 실패하여 완전한 비교가 어렵습니다. 성공한 AI 응답들을 참고해주세요.'
          : '각 AI의 응답을 직접 비교하여 최적의 답변을 선택하세요.',
    };
  }

  /**
   * 종합 응답 파싱
   */
  private parseSynthesisResponse(text: string): SynthesisResult {
    const sections = {
      summary: '',
      keyPoints: [] as string[],
      consensus: '',
      disagreements: [] as string[],
      recommendation: '',
    };

    // 섹션별 파싱
    const summaryMatch = text.match(/##\s*종합\s*요약\s*\n([\s\S]*?)(?=##|$)/i);
    if (summaryMatch) sections.summary = summaryMatch[1].trim();

    const keyPointsMatch = text.match(/##\s*핵심\s*포인트\s*\n([\s\S]*?)(?=##|$)/i);
    if (keyPointsMatch) {
      sections.keyPoints = keyPointsMatch[1]
        .split('\n')
        .filter((line) => line.trim().startsWith('-'))
        .map((line) => line.replace(/^-\s*/, '').trim());
    }

    const consensusMatch = text.match(/##\s*합의점?\s*\n([\s\S]*?)(?=##|$)/i);
    if (consensusMatch) sections.consensus = consensusMatch[1].trim();

    const disagreementsMatch = text.match(/##\s*이견\s*\n([\s\S]*?)(?=##|$)/i);
    if (disagreementsMatch) {
      const content = disagreementsMatch[1].trim();
      if (content && !content.includes('없')) {
        sections.disagreements = content
          .split('\n')
          .filter((line) => line.trim())
          .map((line) => line.replace(/^-\s*/, '').trim());
      }
    }

    const recommendMatch = text.match(/##\s*추천\s*\n([\s\S]*?)(?=##|$)/i);
    if (recommendMatch) sections.recommendation = recommendMatch[1].trim();

    // 파싱 실패 시 전체 텍스트 사용
    if (!sections.summary && text) {
      sections.summary = text.slice(0, 500);
    }

    return sections;
  }

  /**
   * 실행 중단
   */
  abort(): void {
    this.abortController?.abort();
  }
}

// 싱글톤 인스턴스
let engineInstance: NCOCliEngine | null = null;

export function getNCOCliEngine(): NCOCliEngine {
  if (!engineInstance) {
    engineInstance = new NCOCliEngine();
  }
  return engineInstance;
}

export default NCOCliEngine;
