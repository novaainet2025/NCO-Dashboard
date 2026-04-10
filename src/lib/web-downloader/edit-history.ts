import { systemLogger } from '../logger';
/**
 * Edit History - 편집 이력 관리 및 되돌리기 지원
 *
 * 미리보기 편집기의 변경 이력을 추적하고 undo/redo 기능 제공
 */

// ============================================
// Types
// ============================================

export interface EditAction {
  id: string;
  type: EditActionType;
  timestamp: number;
  selector: string;
  description: string;
  before: EditState;
  after: EditState;
  metadata?: Record<string, unknown>;
}

export type EditActionType =
  | 'style-change'
  | 'content-change'
  | 'attribute-change'
  | 'element-add'
  | 'element-delete'
  | 'element-move'
  | 'element-reorder'
  | 'batch-change';

export interface EditState {
  html?: string;
  css?: string;
  attributes?: Record<string, string>;
  styles?: Record<string, string>;
  textContent?: string;
}

export interface EditSession {
  id: string;
  taskId: string;
  file: string;
  startedAt: string;
  lastEditAt: string;
  actions: EditAction[];
  currentIndex: number;
  checkpoints: EditCheckpoint[];
}

export interface EditCheckpoint {
  id: string;
  name: string;
  timestamp: string;
  actionIndex: number;
  description?: string;
  thumbnail?: string;
}

export interface EditHistoryOptions {
  maxActions?: number;
  autoCheckpointInterval?: number; // minutes
  persistToServer?: boolean;
  warningThreshold?: number; // 경고 표시 임계값 (%)
  onNearLimit?: (remaining: number) => void; // 임계값 도달 시 콜백
}

// ============================================
// Edit History Manager Class
// ============================================

export class EditHistoryManager {
  private sessions: Map<string, EditSession> = new Map();
  private options: Required<Omit<EditHistoryOptions, 'onNearLimit'>> & Pick<EditHistoryOptions, 'onNearLimit'>;
  private currentSessionId: string | null = null;

  constructor(options: EditHistoryOptions = {}) {
    this.options = {
      maxActions: options.maxActions ?? 100,
      autoCheckpointInterval: options.autoCheckpointInterval ?? 5,
      persistToServer: options.persistToServer ?? true,
      warningThreshold: options.warningThreshold ?? 80, // 80%에서 경고
      onNearLimit: options.onNearLimit,
    };
  }

  /**
   * 현재 사용량 확인
   */
  getUsage(): { current: number; max: number; percentage: number; nearLimit: boolean } {
    const session = this.getCurrentSession();
    if (!session) {
      return { current: 0, max: this.options.maxActions, percentage: 0, nearLimit: false };
    }

    const current = session.actions.length;
    const max = this.options.maxActions;
    const percentage = Math.round((current / max) * 100);
    const nearLimit = percentage >= this.options.warningThreshold;

    return { current, max, percentage, nearLimit };
  }

  /**
   * 새 세션 시작
   */
  startSession(taskId: string, file: string): EditSession {
    const id = this.generateId();
    const now = new Date().toISOString();

    const session: EditSession = {
      id,
      taskId,
      file,
      startedAt: now,
      lastEditAt: now,
      actions: [],
      currentIndex: -1,
      checkpoints: [],
    };

    this.sessions.set(id, session);
    this.currentSessionId = id;

    // 자동 체크포인트 설정
    if (this.options.autoCheckpointInterval > 0) {
      this.setupAutoCheckpoint(id);
    }

    return session;
  }

  /**
   * 현재 세션 가져오기
   */
  getCurrentSession(): EditSession | null {
    if (!this.currentSessionId) return null;
    return this.sessions.get(this.currentSessionId) || null;
  }

  /**
   * 편집 액션 기록
   */
  recordAction(action: Omit<EditAction, 'id' | 'timestamp'>): EditAction {
    const session = this.getCurrentSession();
    if (!session) {
      throw new Error('No active edit session');
    }

    const fullAction: EditAction = {
      ...action,
      id: this.generateId(),
      timestamp: Date.now(),
    };

    // 현재 위치 이후의 액션 제거 (redo 스택 클리어)
    if (session.currentIndex < session.actions.length - 1) {
      session.actions = session.actions.slice(0, session.currentIndex + 1);
    }

    // 액션 추가
    session.actions.push(fullAction);
    session.currentIndex = session.actions.length - 1;
    session.lastEditAt = new Date().toISOString();

    // 최대 액션 수 제한
    if (session.actions.length > this.options.maxActions) {
      const removeCount = session.actions.length - this.options.maxActions;
      session.actions = session.actions.slice(removeCount);
      session.currentIndex -= removeCount;

      // 체크포인트 인덱스 조정
      session.checkpoints = session.checkpoints
        .filter((cp) => cp.actionIndex >= removeCount)
        .map((cp) => ({
          ...cp,
          actionIndex: cp.actionIndex - removeCount,
        }));
    }

    // 경고 임계값 확인 및 콜백 호출
    const usage = this.getUsage();
    if (usage.nearLimit && this.options.onNearLimit) {
      const remaining = this.options.maxActions - session.actions.length;
      this.options.onNearLimit(remaining);
    }

    // 서버에 저장
    if (this.options.persistToServer) {
      this.persistSession(session);
    }

    return fullAction;
  }

  /**
   * 실행 취소 (Undo)
   */
  undo(): EditAction | null {
    const session = this.getCurrentSession();
    if (!session || session.currentIndex < 0) {
      return null;
    }

    const action = session.actions[session.currentIndex];
    session.currentIndex--;

    if (this.options.persistToServer) {
      this.persistSession(session);
    }

    return action;
  }

  /**
   * 다시 실행 (Redo)
   */
  redo(): EditAction | null {
    const session = this.getCurrentSession();
    if (!session || session.currentIndex >= session.actions.length - 1) {
      return null;
    }

    session.currentIndex++;
    const action = session.actions[session.currentIndex];

    if (this.options.persistToServer) {
      this.persistSession(session);
    }

    return action;
  }

  /**
   * 실행 취소 가능 여부
   */
  canUndo(): boolean {
    const session = this.getCurrentSession();
    return session !== null && session.currentIndex >= 0;
  }

  /**
   * 다시 실행 가능 여부
   */
  canRedo(): boolean {
    const session = this.getCurrentSession();
    return session !== null && session.currentIndex < session.actions.length - 1;
  }

  /**
   * 체크포인트 생성
   */
  createCheckpoint(name: string, description?: string): EditCheckpoint | null {
    const session = this.getCurrentSession();
    if (!session) return null;

    const checkpoint: EditCheckpoint = {
      id: this.generateId(),
      name,
      timestamp: new Date().toISOString(),
      actionIndex: session.currentIndex,
      description,
    };

    session.checkpoints.push(checkpoint);

    if (this.options.persistToServer) {
      this.persistSession(session);
    }

    return checkpoint;
  }

  /**
   * 체크포인트로 되돌리기
   */
  restoreCheckpoint(checkpointId: string): EditAction[] | null {
    const session = this.getCurrentSession();
    if (!session) return null;

    const checkpoint = session.checkpoints.find((cp) => cp.id === checkpointId);
    if (!checkpoint) return null;

    // 되돌릴 액션들
    const actionsToRevert: EditAction[] = [];

    while (session.currentIndex > checkpoint.actionIndex) {
      const action = session.actions[session.currentIndex];
      actionsToRevert.push(action);
      session.currentIndex--;
    }

    if (this.options.persistToServer) {
      this.persistSession(session);
    }

    return actionsToRevert;
  }

  /**
   * 체크포인트 목록 조회
   */
  getCheckpoints(): EditCheckpoint[] {
    const session = this.getCurrentSession();
    return session?.checkpoints || [];
  }

  /**
   * 최근 액션 조회
   */
  getRecentActions(limit: number = 10): EditAction[] {
    const session = this.getCurrentSession();
    if (!session) return [];

    const startIndex = Math.max(0, session.currentIndex - limit + 1);
    return session.actions.slice(startIndex, session.currentIndex + 1);
  }

  /**
   * 특정 선택자의 변경 이력
   */
  getActionsBySelector(selector: string): EditAction[] {
    const session = this.getCurrentSession();
    if (!session) return [];

    return session.actions.filter((a) => a.selector === selector);
  }

  /**
   * 세션 통계
   */
  getSessionStats(): {
    totalActions: number;
    currentIndex: number;
    checkpoints: number;
    duration: number;
    actionTypes: Record<EditActionType, number>;
  } | null {
    const session = this.getCurrentSession();
    if (!session) return null;

    const actionTypes: Record<EditActionType, number> = {
      'style-change': 0,
      'content-change': 0,
      'attribute-change': 0,
      'element-add': 0,
      'element-delete': 0,
      'element-move': 0,
      'element-reorder': 0,
      'batch-change': 0,
    };

    for (const action of session.actions) {
      actionTypes[action.type]++;
    }

    const startTime = new Date(session.startedAt).getTime();
    const duration = Date.now() - startTime;

    return {
      totalActions: session.actions.length,
      currentIndex: session.currentIndex,
      checkpoints: session.checkpoints.length,
      duration,
      actionTypes,
    };
  }

  /**
   * 세션 종료
   */
  endSession(): EditSession | null {
    const session = this.getCurrentSession();
    if (!session) return null;

    this.currentSessionId = null;
    return session;
  }

  /**
   * 리소스 정리 (메모리 누수 방지)
   */
  destroy(): void {
    // 모든 세션 클리어
    this.sessions.clear();
    this.currentSessionId = null;
    systemLogger.info('[EditHistoryManager] Destroyed');
  }

  /**
   * 세션 복구
   */
  async recoverSession(sessionId: string): Promise<EditSession | null> {
    try {
      const response = await fetch(`/api/downloader/edit-history/${sessionId}`);
      if (response.ok) {
        const session = await response.json();
        this.sessions.set(session.id, session);
        this.currentSessionId = session.id;
        return session;
      }
    } catch (error) {
      systemLogger.warn('[EditHistory] Failed to recover session:', error);
    }
    return null;
  }

  /**
   * 변경 사항 저장 (최종)
   */
  async saveChanges(): Promise<boolean> {
    const session = this.getCurrentSession();
    if (!session) return false;

    try {
      const response = await fetch('/api/downloader/edit-history/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          taskId: session.taskId,
          file: session.file,
          actions: session.actions.slice(0, session.currentIndex + 1),
        }),
      });

      return response.ok;
    } catch (error) {
      systemLogger.error('[EditHistory] Failed to save changes:', error);
      return false;
    }
  }

  // ============================================
  // Private Methods
  // ============================================

  private generateId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private setupAutoCheckpoint(sessionId: string): void {
    const intervalMs = this.options.autoCheckpointInterval * 60 * 1000;

    const checkpointTimer = setInterval(() => {
      const session = this.sessions.get(sessionId);
      if (!session || session.id !== this.currentSessionId) {
        clearInterval(checkpointTimer);
        return;
      }

      // 마지막 체크포인트 이후 변경이 있는 경우에만 생성
      const lastCheckpoint = session.checkpoints[session.checkpoints.length - 1];
      if (!lastCheckpoint || lastCheckpoint.actionIndex < session.currentIndex) {
        this.createCheckpoint(`Auto-save ${new Date().toLocaleTimeString()}`);
      }
    }, intervalMs);
  }

  private async persistSession(session: EditSession): Promise<void> {
    try {
      await fetch('/api/downloader/edit-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(session),
      });
    } catch (error) {
      systemLogger.warn('[EditHistory] Failed to persist session:', error);
    }
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 스타일 변경 액션 생성
 */
export function createStyleChangeAction(
  selector: string,
  property: string,
  oldValue: string,
  newValue: string
): Omit<EditAction, 'id' | 'timestamp'> {
  return {
    type: 'style-change',
    selector,
    description: `Change ${property}: ${oldValue} → ${newValue}`,
    before: { styles: { [property]: oldValue } },
    after: { styles: { [property]: newValue } },
  };
}

/**
 * 콘텐츠 변경 액션 생성
 */
export function createContentChangeAction(
  selector: string,
  oldContent: string,
  newContent: string
): Omit<EditAction, 'id' | 'timestamp'> {
  return {
    type: 'content-change',
    selector,
    description: 'Change text content',
    before: { textContent: oldContent },
    after: { textContent: newContent },
  };
}

/**
 * 요소 추가 액션 생성
 */
export function createElementAddAction(
  selector: string,
  html: string
): Omit<EditAction, 'id' | 'timestamp'> {
  return {
    type: 'element-add',
    selector,
    description: 'Add element',
    before: { html: '' },
    after: { html },
  };
}

/**
 * 요소 삭제 액션 생성
 */
export function createElementDeleteAction(
  selector: string,
  html: string
): Omit<EditAction, 'id' | 'timestamp'> {
  return {
    type: 'element-delete',
    selector,
    description: 'Delete element',
    before: { html },
    after: { html: '' },
  };
}

/**
 * 요소 이동 액션 생성
 */
export function createElementMoveAction(
  selector: string,
  fromPosition: number,
  toPosition: number
): Omit<EditAction, 'id' | 'timestamp'> {
  return {
    type: 'element-move',
    selector,
    description: `Move element from position ${fromPosition} to ${toPosition}`,
    before: { attributes: { position: String(fromPosition) } },
    after: { attributes: { position: String(toPosition) } },
    metadata: { fromPosition, toPosition },
  };
}

// ============================================
// Singleton Export
// ============================================

export const editHistoryManager = new EditHistoryManager();

export default EditHistoryManager;
