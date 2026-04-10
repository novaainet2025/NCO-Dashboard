/**
 * NCO Anti-Hallucination Interceptor
 * NCO Client의 모든 요청/응답을 가로채서 검증
 */

import type { AIProvider } from '@/types/ai-provider';
import type { VerifiedResponse, ProvenanceSource } from './types';
import { getProvenanceTracker } from './provenance-tracker';
import { getResponseEnforcer } from './response-enforcer';

interface TaskInput {
  ai: AIProvider;
  prompt: string;
  metadata?: Record<string, unknown>;
}

interface TaskResult {
  taskId?: string;
  status?: string;
  response?: string;
  result?: {
    response?: string;
    executionTime?: number;
  };
}

/**
 * Anti-Hallucination Interceptor
 * NCO Client의 모든 요청/응답을 가로채서 검증
 */
export class AntiHallucinationInterceptor {
  private provenanceTracker = getProvenanceTracker();
  private responseEnforcer = getResponseEnforcer();
  private enabled: boolean = true;

  /**
   * Task 제출 전 인터셉트
   */
  beforeSubmit(input: TaskInput): { provenanceId: string; input: TaskInput } {
    if (!this.enabled) {
      return { provenanceId: '', input };
    }

    const provenanceId = this.provenanceTracker.startTracking(
      input.ai,
      `task_${Date.now()}`,
      input.prompt,
      'NCO_API'
    );

    const enhancedInput: TaskInput = {
      ...input,
      metadata: {
        ...input.metadata,
        provenanceId,
        antiHallucinationEnabled: true,
      },
    };

    return { provenanceId, input: enhancedInput };
  }

  /**
   * Task 제출 후 인터셉트
   */
  afterSubmit(
    provenanceId: string,
    response: { taskId: string; status: string },
    httpStatus: number,
    responseTime: number
  ): void {
    if (!this.enabled || !provenanceId) return;

    this.provenanceTracker.updateExecution(provenanceId, {
      taskIdFromBackend: response.taskId,
      httpStatus,
      responseTime,
    });
  }

  /**
   * Task 결과 수신 시 인터셉트
   */
  async onResult(
    provenanceId: string,
    provider: AIProvider,
    result: TaskResult
  ): Promise<VerifiedResponse> {
    const response = result.result?.response || result.response || '';

    if (!this.enabled) {
      return this.createBypassResponse(response, provider, provenanceId);
    }

    // 실행 정보 업데이트
    if (result.result?.executionTime) {
      this.provenanceTracker.updateExecution(provenanceId, {
        responseTime: result.result.executionTime,
      });
    }

    // 전체 검증 파이프라인 실행
    return this.responseEnforcer.enforceResponse(response, provider, provenanceId);
  }

  /**
   * Ollama 전용: VRAM 검증
   */
  async verifyOllamaVRAM(provenanceId: string): Promise<boolean> {
    if (!this.enabled) return true;

    try {
      const response = await fetch('/api/system/gpu-status');
      if (response.ok) {
        const data = await response.json();
        const vramUsed = data.memoryUsed;

        this.provenanceTracker.updateExecution(provenanceId, {
          vramUsage: vramUsed,
        });

        return vramUsed > 10000;
      }
    } catch {
      // VRAM 확인 실패
    }

    return false;
  }

  /**
   * 수동 출처 추적 시작
   */
  startTracking(
    provider: AIProvider,
    taskId: string,
    prompt: string,
    source: ProvenanceSource = 'NCO_API'
  ): string {
    return this.provenanceTracker.startTracking(provider, taskId, prompt, source);
  }

  /**
   * 수동 실행 증거 업데이트
   */
  updateExecution(
    provenanceId: string,
    evidence: {
      apiCallId?: string;
      httpStatus?: number;
      responseTime?: number;
      vramUsage?: number;
      apiTokensUsed?: number;
      taskIdFromBackend?: string;
    }
  ): void {
    this.provenanceTracker.updateExecution(provenanceId, evidence);
  }

  /**
   * 수동 응답 검증
   */
  async verifyResponse(
    response: string,
    provider: AIProvider,
    provenanceId?: string
  ): Promise<VerifiedResponse> {
    return this.responseEnforcer.enforceResponse(response, provider, provenanceId);
  }

  /**
   * 인터셉터 활성화/비활성화
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * 통계 조회
   */
  getStats() {
    return this.provenanceTracker.getStats();
  }

  /**
   * 의심스러운 응답 조회
   */
  getSuspiciousRecords() {
    return this.provenanceTracker.getSuspiciousRecords();
  }

  /**
   * 바이패스 응답 생성
   */
  private createBypassResponse(
    response: string,
    provider: AIProvider,
    provenanceId?: string
  ): VerifiedResponse {
    return {
      originalResponse: response,
      verification: {
        provider,
        provenanceId,
        trustScore: {
          overall: 100,
          breakdown: {
            provenance: 100,
            factAccuracy: 100,
            historical: 100,
            consistency: 100,
          },
          level: 'trusted',
          warnings: [],
          recommendations: [],
        },
        claims: [],
        verifiedAt: Date.now(),
      },
      result: { action: 'pass' },
      provenance: {
        provider,
        source: 'NCO_API (bypass)',
        verificationMethod: 'Disabled',
        confidence: 100,
      },
    };
  }
}

// 싱글톤 인스턴스
let interceptorInstance: AntiHallucinationInterceptor | null = null;

export function getAntiHallucinationInterceptor(): AntiHallucinationInterceptor {
  if (!interceptorInstance) {
    interceptorInstance = new AntiHallucinationInterceptor();
  }
  return interceptorInstance;
}

/**
 * NCO Client Wrapper with Anti-Hallucination
 * 기존 NCO Client를 래핑하여 자동 검증 적용
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
export function createVerifiedNCOClient<T extends { submitTask: Function; waitForTask: Function }>(
  originalClient: T
): T & {
  submitTaskVerified: (input: TaskInput) => Promise<{ taskId: string; _provenanceId: string }>;
  waitForTaskVerified: (
    taskId: string,
    ai: AIProvider,
    options?: unknown,
    provenanceId?: string
  ) => Promise<TaskResult & { _verified: VerifiedResponse }>;
} {
  const interceptor = getAntiHallucinationInterceptor();

  return {
    ...originalClient,

    async submitTaskVerified(input: TaskInput) {
      const { provenanceId, input: enhancedInput } = interceptor.beforeSubmit(input);

      const startTime = Date.now();
      const result = await originalClient.submitTask(enhancedInput);
      const responseTime = Date.now() - startTime;

      interceptor.afterSubmit(provenanceId, result, 200, responseTime);

      return { ...result, _provenanceId: provenanceId };
    },

    async waitForTaskVerified(
      taskId: string,
      ai: AIProvider,
      options?: unknown,
      provenanceId?: string
    ) {
      const result = await originalClient.waitForTask(taskId, ai, options);

      if (provenanceId) {
        // Ollama인 경우 VRAM 검증
        if (ai === 'ollama') {
          await interceptor.verifyOllamaVRAM(provenanceId);
        }

        // 전체 검증
        const verified = await interceptor.onResult(provenanceId, ai, result);

        // 거부된 경우 에러 발생
        if (verified.result.action === 'reject') {
          throw new Error(
            `[Anti-Hallucination] 응답 거부: ${verified.result.rejectionReason}`
          );
        }

        return {
          ...result,
          _verified: verified,
          response: verified.result.modifiedResponse || result.response,
        } as TaskResult & { _verified: VerifiedResponse };
      }

      return result as TaskResult & { _verified: VerifiedResponse };
    },
  };
}
