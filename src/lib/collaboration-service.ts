import { logger } from './logger';
/**
 * CollaborationService - AI 협업 세션 자동 관리
 *
 * Chat 모드 (Parallel, Discussion, Consensus) 및 CLI에서
 * AI 협업 시 자동으로 세션을 생성하고 기록합니다.
 */

export type CollaborationMode = 'parallel' | 'discussion' | 'consensus' | 'delegation';

/**
 * Human-in-the-Loop 검증 체크포인트
 */
export interface VerificationCheckpoint {
  id: string;
  type: 'round_complete' | 'consensus_check' | 'quality_review' | 'final_approval';
  label: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected' | 'skipped';
  data?: Record<string, unknown>;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: 'user' | 'auto';
}

/**
 * 검증 요청 콜백 타입
 */
export type VerificationCallback = (checkpoint: VerificationCheckpoint) => Promise<'approved' | 'rejected' | 'skipped'>;

export interface CollaborationSession {
  sessionId: string;
  mode: CollaborationMode;
  title: string;
  participants: string[];
  startedAt: string;
  status: 'active' | 'completed' | 'failed' | 'awaiting_verification';
  checkpoints: VerificationCheckpoint[];
}

export interface CollaborationMessage {
  from: string;
  to: string;
  content: string;
  type: 'request' | 'response' | 'broadcast';
  timestamp: string;
}

class CollaborationService {
  private currentSession: CollaborationSession | null = null;
  private messageQueue: CollaborationMessage[] = [];
  private apiBase = '/api/collaboration';
  private verificationCallback: VerificationCallback | null = null;
  private pendingCheckpoints: VerificationCheckpoint[] = [];

  /**
   * Human-in-the-Loop 검증 콜백 등록
   * UI 컴포넌트에서 이 콜백을 등록하여 검증 요청을 처리합니다.
   */
  setVerificationCallback(callback: VerificationCallback | null): void {
    this.verificationCallback = callback;
  }

  /**
   * 새 협업 세션 시작
   */
  async startSession(
    mode: CollaborationMode,
    participants: string[],
    title?: string
  ): Promise<string> {
    const modeLabels: Record<CollaborationMode, string> = {
      parallel: '병렬 처리',
      discussion: 'AI 토론',
      consensus: '합의 도출',
      delegation: '작업 위임',
    };

    const sessionTitle = title || `${modeLabels[mode]} - ${new Date().toLocaleString('ko-KR')}`;

    try {
      const response = await fetch(`${this.apiBase}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: sessionTitle,
          description: `${modeLabels[mode]} 모드로 시작된 AI 협업 세션`,
          participants,
          workspace_id: 'NCO-Dashboard',
          metadata: {
            mode,
            source: 'chat-engine',
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create session: ${response.status}`);
      }

      const data = await response.json();
      const sessionId = data.session?.id || data.session?.session_id;

      this.currentSession = {
        sessionId,
        mode,
        title: sessionTitle,
        participants,
        startedAt: new Date().toISOString(),
        status: 'active',
        checkpoints: [],
      };

      logger.info(`[CollaborationService] Session started: ${sessionId}`);
      return sessionId;
    } catch (error) {
      logger.error('[CollaborationService] Failed to start session:', error);
      // 실패해도 로컬 세션은 유지
      const localSessionId = `local-${Date.now()}`;
      this.currentSession = {
        sessionId: localSessionId,
        mode,
        title: sessionTitle,
        participants,
        startedAt: new Date().toISOString(),
        status: 'active',
        checkpoints: [],
      };
      return localSessionId;
    }
  }

  /**
   * 협업 메시지 기록
   */
  async addMessage(
    from: string,
    to: string,
    content: string,
    type: 'request' | 'response' | 'broadcast' = 'response'
  ): Promise<void> {
    if (!this.currentSession) {
      logger.warn('[CollaborationService] No active session, message not recorded');
      return;
    }

    const message: CollaborationMessage = {
      from,
      to,
      content,
      type,
      timestamp: new Date().toISOString(),
    };

    this.messageQueue.push(message);

    try {
      await fetch(`${this.apiBase}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to,
          message: content.substring(0, 500), // 첫 500자만 저장
          type,
          session_id: this.currentSession.sessionId,
          workspace_id: 'NCO-Dashboard',
        }),
      });
    } catch (error) {
      logger.warn('[CollaborationService] Failed to record message:', error);
    }
  }

  /**
   * 협업 세션 완료
   */
  async completeSession(summary?: string): Promise<void> {
    if (!this.currentSession) {
      logger.warn('[CollaborationService] No active session to complete');
      return;
    }

    try {
      await fetch(`${this.apiBase}/sessions/${this.currentSession.sessionId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: summary || `${this.messageQueue.length}개의 메시지로 협업 완료`,
        }),
      });

      logger.info(`[CollaborationService] Session completed: ${this.currentSession.sessionId}`);
    } catch (error) {
      logger.warn('[CollaborationService] Failed to complete session:', error);
    }

    this.currentSession = null;
    this.messageQueue = [];
  }

  /**
   * 협업 세션 실패 처리
   */
  async failSession(reason: string): Promise<void> {
    if (!this.currentSession) return;

    try {
      await fetch(`${this.apiBase}/sessions/${this.currentSession.sessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'failed',
          metadata: { failureReason: reason },
        }),
      });
    } catch (error) {
      logger.warn('[CollaborationService] Failed to mark session as failed:', error);
    }

    this.currentSession = null;
    this.messageQueue = [];
  }

  /**
   * 현재 세션 정보 조회
   */
  getCurrentSession(): CollaborationSession | null {
    return this.currentSession;
  }

  /**
   * 세션 활성 여부 확인
   */
  hasActiveSession(): boolean {
    return this.currentSession !== null;
  }

  /**
   * 메시지 수 조회
   */
  getMessageCount(): number {
    return this.messageQueue.length;
  }

  /**
   * Human-in-the-Loop 검증 체크포인트 생성
   * 사용자 검증이 필요한 시점에 호출합니다.
   */
  async createCheckpoint(
    type: VerificationCheckpoint['type'],
    label: string,
    description: string,
    data?: Record<string, unknown>
  ): Promise<VerificationCheckpoint> {
    const checkpoint: VerificationCheckpoint = {
      id: `cp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      label,
      description,
      status: 'pending',
      data,
      createdAt: new Date().toISOString(),
    };

    if (this.currentSession) {
      this.currentSession.checkpoints.push(checkpoint);
      this.currentSession.status = 'awaiting_verification';
    }

    this.pendingCheckpoints.push(checkpoint);
    logger.info(`[CollaborationService] Checkpoint created: ${checkpoint.id} (${type})`);

    return checkpoint;
  }

  /**
   * 검증 체크포인트 요청 및 대기
   * 사용자의 응답을 기다리고 결과를 반환합니다.
   */
  async requestVerification(
    type: VerificationCheckpoint['type'],
    label: string,
    description: string,
    data?: Record<string, unknown>,
    autoApproveAfterMs?: number
  ): Promise<'approved' | 'rejected' | 'skipped'> {
    const checkpoint = await this.createCheckpoint(type, label, description, data);

    // 콜백이 등록되어 있으면 사용자에게 검증 요청
    if (this.verificationCallback) {
      try {
        // 자동 승인 타이머 설정 (옵션)
        let timeoutId: ReturnType<typeof setTimeout> | null = null;
        const verificationPromise = this.verificationCallback(checkpoint);

        if (autoApproveAfterMs) {
          const autoApprovePromise = new Promise<'approved'>((resolve) => {
            timeoutId = setTimeout(() => {
              logger.info(`[CollaborationService] Auto-approving checkpoint after ${autoApproveAfterMs}ms`);
              resolve('approved');
            }, autoApproveAfterMs);
          });

          const result = await Promise.race([verificationPromise, autoApprovePromise]);
          if (timeoutId) clearTimeout(timeoutId);

          this.resolveCheckpoint(checkpoint.id, result, result === 'approved' && autoApproveAfterMs ? 'auto' : 'user');
          return result;
        }

        const result = await verificationPromise;
        this.resolveCheckpoint(checkpoint.id, result, 'user');
        return result;
      } catch (error) {
        logger.error('[CollaborationService] Verification callback failed:', error);
        this.resolveCheckpoint(checkpoint.id, 'skipped', 'auto');
        return 'skipped';
      }
    }

    // 콜백이 없으면 자동 승인
    logger.info('[CollaborationService] No verification callback, auto-approving');
    this.resolveCheckpoint(checkpoint.id, 'approved', 'auto');
    return 'approved';
  }

  /**
   * 체크포인트 해결 (승인/거부/스킵)
   */
  resolveCheckpoint(
    checkpointId: string,
    status: 'approved' | 'rejected' | 'skipped',
    resolvedBy: 'user' | 'auto'
  ): void {
    // 현재 세션의 체크포인트 업데이트
    if (this.currentSession) {
      const checkpoint = this.currentSession.checkpoints.find(cp => cp.id === checkpointId);
      if (checkpoint) {
        checkpoint.status = status;
        checkpoint.resolvedAt = new Date().toISOString();
        checkpoint.resolvedBy = resolvedBy;
      }

      // 모든 체크포인트가 해결되었는지 확인
      const hasPending = this.currentSession.checkpoints.some(cp => cp.status === 'pending');
      if (!hasPending && this.currentSession.status === 'awaiting_verification') {
        this.currentSession.status = 'active';
      }
    }

    // 대기 목록에서 제거
    this.pendingCheckpoints = this.pendingCheckpoints.filter(cp => cp.id !== checkpointId);

    logger.info(`[CollaborationService] Checkpoint resolved: ${checkpointId} → ${status} (by ${resolvedBy})`);
  }

  /**
   * 대기 중인 검증 체크포인트 조회
   */
  getPendingCheckpoints(): VerificationCheckpoint[] {
    return [...this.pendingCheckpoints];
  }

  /**
   * 모든 체크포인트 조회
   */
  getAllCheckpoints(): VerificationCheckpoint[] {
    return this.currentSession?.checkpoints ?? [];
  }

  /**
   * 라운드 완료 검증 요청 (Discussion 모드용)
   */
  async verifyRoundComplete(roundNumber: number, roundType: string, summary: string): Promise<boolean> {
    const result = await this.requestVerification(
      'round_complete',
      `라운드 ${roundNumber + 1} 완료`,
      `${roundType} 단계가 완료되었습니다. 다음 라운드를 진행할까요?`,
      { roundNumber, roundType, summary },
      10000 // 10초 후 자동 승인
    );
    return result === 'approved';
  }

  /**
   * 합의 검증 요청 (Consensus 모드용)
   */
  async verifyConsensus(agreementRate: number, proposals: unknown[]): Promise<boolean> {
    const result = await this.requestVerification(
      'consensus_check',
      `합의율 ${Math.round(agreementRate * 100)}%`,
      agreementRate >= 1
        ? '100% 합의에 도달했습니다. 결과를 확정할까요?'
        : `합의율이 ${Math.round(agreementRate * 100)}%입니다. 재투표를 진행할까요?`,
      { agreementRate, proposalCount: Array.isArray(proposals) ? proposals.length : 0 }
    );
    return result === 'approved';
  }

  /**
   * 품질 검증 요청 (Parallel 모드용)
   */
  async verifyQuality(scores: Record<string, number>, bestAI: string): Promise<boolean> {
    const result = await this.requestVerification(
      'quality_review',
      '품질 검토',
      `최고 품질 응답: ${bestAI}. 결과를 확인하시겠습니까?`,
      { scores, bestAI },
      15000 // 15초 후 자동 승인
    );
    return result === 'approved';
  }

  /**
   * 최종 승인 요청
   */
  async requestFinalApproval(summary: string): Promise<boolean> {
    const result = await this.requestVerification(
      'final_approval',
      '최종 승인',
      summary,
      { messageCount: this.messageQueue.length }
    );
    return result === 'approved';
  }
}

// 싱글톤 인스턴스
export const collaborationService = new CollaborationService();

export default collaborationService;
