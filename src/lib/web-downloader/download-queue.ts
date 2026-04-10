/**
 * Download Queue - 최적화된 병렬 다운로드 큐
 * vite-web-downloader-plugin.ts에서 추출
 * [P6-A] NCO AI 협업 모듈화
 *
 * 성능 최적화:
 * - O(n²) → O(n): shift() 제거, 인덱스 기반 dequeue
 * - 재귀 호출 → while 루프: 스택 오버플로우 방지
 * - 메모리 관리: 자동 큐 정리
 */

// ============================================
// 큐 아이템 타입
// ============================================

interface QueueItem<T = unknown> {
  task: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

// ============================================
// DownloadQueue 클래스
// ============================================

/**
 * 병렬 다운로드 큐
 * - 동시성 제한 기반 작업 처리
 * - Promise 기반 비동기 실행
 * - 자동 메모리 정리
 */
export class DownloadQueue {
  private activeCount = 0;
  private readonly maxConcurrency: number;

  // [PERF] 인덱스 기반 dequeue (shift() O(n) → O(1))
  private readonly queue: QueueItem[] = [];
  private headIndex = 0; // 큐의 head 위치 추적
  private isProcessing = false; // 중복 processQueue 호출 방지

  /**
   * DownloadQueue 생성자
   * @param maxConcurrency 최대 동시 실행 수 (기본값: 10)
   */
  constructor(maxConcurrency = 10) {
    this.maxConcurrency = Math.max(1, Math.min(maxConcurrency, 50));
  }

  /**
   * 작업을 큐에 추가하고 완료를 기다림
   * @param task 실행할 비동기 작업
   * @returns 작업 결과 Promise
   */
  async add<T>(task: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        task: task as () => Promise<unknown>,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.processQueue();
    }) as Promise<T>;
  }

  /**
   * [PERF] 최적화된 큐 처리
   * - 재귀 호출 제거, 배치 worker 시작
   * - 중복 호출 방지
   */
  private processQueue(): void {
    // 이미 처리 중이면 스킵 (중복 호출 방지)
    if (this.isProcessing) return;
    this.isProcessing = true;

    // [PERF] while 루프로 가능한 모든 worker 시작 (재귀 호출 대신)
    while (
      this.activeCount < this.maxConcurrency &&
      this.headIndex < this.queue.length
    ) {
      const item = this.queue[this.headIndex];
      this.headIndex++;
      this.activeCount++;

      // 비동기 실행 (블로킹 없이)
      this.executeTask(item);
    }

    // [PERF] 큐가 비어있으면 메모리 정리 (head가 절반 이상 이동했을 때)
    if (this.headIndex > 100 && this.headIndex > this.queue.length / 2) {
      this.queue.splice(0, this.headIndex);
      this.headIndex = 0;
    }

    this.isProcessing = false;
  }

  /**
   * [PERF] 분리된 태스크 실행 함수 (스택 깊이 감소)
   */
  private async executeTask(item: QueueItem): Promise<void> {
    try {
      const result = await item.task();
      item.resolve(result);
    } catch (error) {
      item.reject(error);
    } finally {
      this.activeCount--;
      // 작업 완료 후 다음 배치 처리
      this.processQueue();
    }
  }

  /**
   * 여러 작업을 동시에 추가하고 모두 완료될 때까지 대기
   * @param tasks 실행할 작업 배열
   * @returns 모든 작업 결과 배열
   */
  async addAll<T>(tasks: Array<() => Promise<T>>): Promise<T[]> {
    return Promise.all(tasks.map((task) => this.add(task)));
  }

  /**
   * 결과 무시하고 모든 작업 실행 (실패해도 계속)
   * @param tasks 실행할 작업 배열
   * @returns 모든 작업의 settled 결과
   */
  async addAllSettled<T>(
    tasks: Array<() => Promise<T>>
  ): Promise<PromiseSettledResult<T>[]> {
    return Promise.allSettled(tasks.map((task) => this.add(task)));
  }

  // ============================================
  // 상태 조회 메서드
  // ============================================

  /** 현재 활성 작업 수 */
  get activeTaskCount(): number {
    return this.activeCount;
  }

  /** 대기 중인 작업 수 */
  get pendingTaskCount(): number {
    return this.queue.length - this.headIndex;
  }

  /** 큐가 비어있는지 확인 */
  get isEmpty(): boolean {
    return this.activeCount === 0 && this.headIndex >= this.queue.length;
  }

  /** 최대 동시성 수 */
  get concurrencyLimit(): number {
    return this.maxConcurrency;
  }

  /** 큐 상태 요약 */
  getStats(): {
    active: number;
    pending: number;
    maxConcurrency: number;
    totalProcessed: number;
  } {
    return {
      active: this.activeCount,
      pending: this.pendingTaskCount,
      maxConcurrency: this.maxConcurrency,
      totalProcessed: this.headIndex,
    };
  }

  /**
   * 큐 초기화 (대기 중인 작업 제거)
   * @param rejectPending 대기 중인 작업을 reject할지 여부
   */
  clear(rejectPending = false): void {
    if (rejectPending) {
      const error = new Error('Queue cleared');
      for (let i = this.headIndex; i < this.queue.length; i++) {
        this.queue[i].reject(error);
      }
    }
    this.queue.length = 0;
    this.headIndex = 0;
  }
}

// ============================================
// 팩토리 함수
// ============================================

/**
 * DownloadQueue 생성 팩토리 함수
 * @param maxConcurrency 최대 동시 실행 수
 */
export function createDownloadQueue(maxConcurrency = 10): DownloadQueue {
  return new DownloadQueue(maxConcurrency);
}

// ============================================
// 기본 export
// ============================================

export default DownloadQueue;
