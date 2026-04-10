/**
 * NCO CLI Adapter Registry
 *
 * 9개 AI CLI 어댑터 레지스트리 구현
 *
 * @module plugin-system/plugins/cli-adapter/registry
 * @version 1.0.0
 */

import type {
  AIProvider,
  ICLIAdapter,
  ICLIAdapterRegistry,
  CLIAdapterStatus,
  SelectBestOptions,
  TaskType,
  CLIAdapterEvent,
} from './types';
import {
  ALL_AI_PROVIDERS,
  BEST_PROVIDERS_BY_TASK,
  PROVIDER_INTELLIGENCE_RANKING,
} from './types';

import { pluginLogger } from '../../logger';
// ============================================================================
// Event Emitter (Simple)
// ============================================================================

type EventHandler = (event: CLIAdapterEvent) => void;

class SimpleEventEmitter {
  private handlers = new Set<EventHandler>();

  on(handler: EventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  emit(event: CLIAdapterEvent): void {
    for (const handler of this.handlers) {
      try {
        handler(event);
      } catch (error) {
        pluginLogger.error('Event handler error:', error);
      }
    }
  }
}

// ============================================================================
// CLI Adapter Registry Implementation
// ============================================================================

/**
 * CLI 어댑터 레지스트리
 *
 * 모든 AI CLI 어댑터 관리 및 선택
 */
export class CLIAdapterRegistry implements ICLIAdapterRegistry {
  private adapters = new Map<AIProvider, ICLIAdapter>();
  private statusCache = new Map<AIProvider, { status: CLIAdapterStatus; cachedAt: number }>();
  private events = new SimpleEventEmitter();
  private readonly STATUS_CACHE_TTL = 30000; // 30초

  /**
   * 어댑터 등록
   */
  register(adapter: ICLIAdapter): void {
    const existing = this.adapters.get(adapter.provider);
    if (existing) {
      pluginLogger.warn(`Overwriting existing adapter for: ${adapter.provider}`);
    }

    this.adapters.set(adapter.provider, adapter);
    this.events.emit({ type: 'adapter:registered', provider: adapter.provider });
  }

  /**
   * 어댑터 해제
   */
  unregister(provider: AIProvider): void {
    const adapter = this.adapters.get(provider);
    if (adapter) {
      this.adapters.delete(provider);
      this.statusCache.delete(provider);
      this.events.emit({ type: 'adapter:unregistered', provider });
    }
  }

  /**
   * 어댑터 가져오기
   */
  get(provider: AIProvider): ICLIAdapter | undefined {
    return this.adapters.get(provider);
  }

  /**
   * 사용 가능한 어댑터 목록
   */
  async getAvailable(): Promise<ICLIAdapter[]> {
    const available: ICLIAdapter[] = [];

    for (const adapter of this.adapters.values()) {
      try {
        const isAvailable = await adapter.isAvailable();
        if (isAvailable) {
          available.push(adapter);
          this.events.emit({ type: 'adapter:available', provider: adapter.provider });
        }
      } catch (error) {
        this.events.emit({
          type: 'adapter:unavailable',
          provider: adapter.provider,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return available;
  }

  /**
   * 모든 어댑터 상태
   */
  async getAllStatus(): Promise<CLIAdapterStatus[]> {
    const statuses: CLIAdapterStatus[] = [];

    for (const [provider, adapter] of this.adapters.entries()) {
      try {
        const status = await this.getStatusWithCache(provider, adapter);
        statuses.push(status);
      } catch (error) {
        statuses.push(this.createErrorStatus(provider, error));
      }
    }

    // 등록되지 않은 provider도 상태 반환
    for (const provider of ALL_AI_PROVIDERS) {
      if (!this.adapters.has(provider)) {
        statuses.push({
          provider,
          available: false,
          healthy: false,
          lastChecked: new Date().toISOString(),
          errorCount: 0,
          successRate: 0,
          info: { registered: false },
        });
      }
    }

    return statuses;
  }

  /**
   * 최적 어댑터 선택
   */
  async selectBest(options: SelectBestOptions = {}): Promise<ICLIAdapter | null> {
    const availableAdapters = await this.getAvailable();

    if (availableAdapters.length === 0) {
      return null;
    }

    // 필터링
    let candidates = this.filterCandidates(availableAdapters, options);

    if (candidates.length === 0) {
      // 필터링 후 없으면 전체에서 선택
      candidates = availableAdapters;
    }

    // 정렬 및 선택
    const sorted = await this.sortByScore(candidates, options);
    return sorted[0] || null;
  }

  /**
   * 이벤트 구독
   */
  onEvent(handler: (event: CLIAdapterEvent) => void): () => void {
    return this.events.on(handler);
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private async getStatusWithCache(
    provider: AIProvider,
    adapter: ICLIAdapter
  ): Promise<CLIAdapterStatus> {
    const cached = this.statusCache.get(provider);
    const now = Date.now();

    if (cached && now - cached.cachedAt < this.STATUS_CACHE_TTL) {
      return cached.status;
    }

    const status = await adapter.getStatus();
    this.statusCache.set(provider, { status, cachedAt: now });

    return status;
  }

  private createErrorStatus(provider: AIProvider, error: unknown): CLIAdapterStatus {
    return {
      provider,
      available: false,
      healthy: false,
      lastChecked: new Date().toISOString(),
      errorCount: 1,
      successRate: 0,
      info: {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
    };
  }

  private filterCandidates(
    adapters: ICLIAdapter[],
    options: SelectBestOptions
  ): ICLIAdapter[] {
    let candidates = [...adapters];

    // 선호 provider 필터
    if (options.preferred && options.preferred.length > 0) {
      const preferred = candidates.filter((a) => options.preferred!.includes(a.provider));
      if (preferred.length > 0) {
        candidates = preferred;
      }
    }

    // 제외 provider 필터
    if (options.excluded && options.excluded.length > 0) {
      candidates = candidates.filter((a) => !options.excluded!.includes(a.provider));
    }

    // 스트리밍 필요 시 필터 (추후 어댑터에서 supportsStreaming 확인)
    // if (options.requireStreaming) {
    //   candidates = candidates.filter(a => a.supportsStreaming);
    // }

    return candidates;
  }

  private async sortByScore(
    adapters: ICLIAdapter[],
    options: SelectBestOptions
  ): Promise<ICLIAdapter[]> {
    const scored: Array<{ adapter: ICLIAdapter; score: number }> = [];

    for (const adapter of adapters) {
      const score = await this.calculateScore(adapter, options);
      scored.push({ adapter, score });
    }

    // 점수 내림차순 정렬
    scored.sort((a, b) => b.score - a.score);

    return scored.map((s) => s.adapter);
  }

  private async calculateScore(adapter: ICLIAdapter, options: SelectBestOptions): Promise<number> {
    let score = 0;

    // 1. 기본 지능 점수 (0-100)
    const intelligenceScore = PROVIDER_INTELLIGENCE_RANKING[adapter.provider] || 50;
    score += intelligenceScore * 0.4; // 40% 가중치

    // 2. 작업 유형 적합성 (0-30)
    if (options.taskType) {
      const taskScore = this.getTaskTypeScore(adapter.provider, options.taskType);
      score += taskScore * 0.3; // 30% 가중치
    } else {
      score += 15; // 기본 점수
    }

    // 3. 상태 점수 (0-30)
    try {
      const status = await adapter.getStatus();
      const statusScore = this.calculateStatusScore(status);
      score += statusScore * 0.3; // 30% 가중치
    } catch {
      // 상태 확인 실패 시 낮은 점수
      score += 5;
    }

    return score;
  }

  private getTaskTypeScore(provider: AIProvider, taskType: TaskType): number {
    const bestProviders = BEST_PROVIDERS_BY_TASK[taskType] || [];
    const index = bestProviders.indexOf(provider);

    if (index === -1) return 10; // 목록에 없음
    if (index === 0) return 30; // 최적
    if (index === 1) return 25; // 2순위
    if (index === 2) return 20; // 3순위
    return 15; // 그 외
  }

  private calculateStatusScore(status: CLIAdapterStatus): number {
    let score = 0;

    // 사용 가능 여부
    if (status.available) score += 10;
    if (status.healthy) score += 10;

    // 성공률 (0-10)
    score += (status.successRate / 100) * 10;

    // Rate limit 상태
    if (!status.rateLimit?.isLimited) {
      score += 5;
    }

    // 에러 카운트 감점
    score -= Math.min(status.errorCount, 5);

    return Math.max(0, Math.min(30, score));
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let registryInstance: CLIAdapterRegistry | null = null;

/**
 * 레지스트리 인스턴스 가져오기
 */
export function getCLIAdapterRegistry(): CLIAdapterRegistry {
  if (!registryInstance) {
    registryInstance = new CLIAdapterRegistry();
  }
  return registryInstance;
}

/**
 * 레지스트리 리셋
 */
export function resetCLIAdapterRegistry(): void {
  registryInstance = null;
}
