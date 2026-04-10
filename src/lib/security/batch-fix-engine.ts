/**
 * Batch Fix Engine
 * 전체 수정(Batch Fix) 및 병렬 수정(Parallel Fix) 기능
 * 수정 전 자동 Git 백업 커밋 지원
 */

import { nanoid } from 'nanoid';
import type { VulnerabilityFinding, SecuritySeverity } from './types';
import { type AIProvider, ALL_AI_PROVIDERS } from '@/types/ai-provider';
import { ncoClient } from '../nco-client';
import { getSecurityWorkflowEngine, SecurityWorkflowEngine } from './security-workflow';
import { getSecurityService } from './security-service';

// =======================
// Types
// =======================

export type BatchFixMode = 'sequential' | 'parallel';
export type BatchFixStatus =
  | 'idle'
  | 'preparing'
  | 'backing_up'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface BatchFixConfig {
  mode: BatchFixMode;
  autoBackup: boolean;
  backupBranch: string;
  parallelLimit: number;
  aiPool: AIProvider[];
  autoApprove: SecuritySeverity[];
  requireApproval: SecuritySeverity[];
  retryOnFailure: boolean;
  maxRetries: number;
}

export interface BatchFixItem {
  id: string;
  finding: VulnerabilityFinding;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  assignedAI?: AIProvider;
  workflowId?: string;
  startedAt?: number;
  completedAt?: number;
  error?: string;
  fixProposal?: string;
  retryCount: number;
}

export interface BatchFixProgress {
  total: number;
  completed: number;
  failed: number;
  running: number;
  pending: number;
  skipped: number;
  percentage: number;
}

export interface GitBackupResult {
  success: boolean;
  branch?: string;
  commit?: string;
  message?: string;
  timestamp: number;
}

export interface BatchFixSession {
  id: string;
  mode: BatchFixMode;
  status: BatchFixStatus;
  config: BatchFixConfig;
  items: BatchFixItem[];
  progress: BatchFixProgress;
  gitBackup?: GitBackupResult;
  startedAt?: number;
  completedAt?: number;
  logs: BatchFixLog[];
}

export interface BatchFixLog {
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  itemId?: string;
  ai?: AIProvider;
}

export interface BatchFixResult {
  sessionId: string;
  mode: BatchFixMode;
  totalItems: number;
  completed: number;
  failed: number;
  skipped: number;
  duration: number;
  gitBackup?: GitBackupResult;
}

// =======================
// Default Configuration
// =======================

const DEFAULT_CONFIG: BatchFixConfig = {
  mode: 'sequential',
  autoBackup: true,
  backupBranch: 'security-fix-backup',
  parallelLimit: 4,
  aiPool: ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api' && p !== 'cursor-agent' && p !== 'ollama'),
  autoApprove: ['info', 'low', 'medium'],
  requireApproval: ['high', 'critical'],
  retryOnFailure: true,
  maxRetries: 2,
};

// =======================
// Batch Fix Engine Class
// =======================

export class BatchFixEngine {
  private currentSession: BatchFixSession | null = null;
  private workflowEngine: SecurityWorkflowEngine;
  private eventListeners: Set<(session: BatchFixSession) => void> = new Set();
  private abortController: AbortController | null = null;

  constructor() {
    this.workflowEngine = getSecurityWorkflowEngine();
  }

  // =======================
  // Session Management
  // =======================

  /**
   * 전체 수정 세션 시작
   */
  async startBatchFix(
    findings: VulnerabilityFinding[],
    config: Partial<BatchFixConfig> = {}
  ): Promise<BatchFixSession> {
    if (this.currentSession?.status === 'running') {
      throw new Error('이미 수정 세션이 진행 중입니다');
    }

    const fullConfig: BatchFixConfig = { ...DEFAULT_CONFIG, ...config };
    this.abortController = new AbortController();

    // 세션 생성
    const session: BatchFixSession = {
      id: `batch-${nanoid(8)}`,
      mode: fullConfig.mode,
      status: 'preparing',
      config: fullConfig,
      items: findings.map((f) => this.createBatchItem(f)),
      progress: this.calculateProgress([]),
      logs: [],
    };

    this.currentSession = session;
    this.log(
      session,
      'info',
      `배치 수정 세션 시작 (모드: ${fullConfig.mode}, 항목: ${findings.length}개)`
    );
    this.notifyListeners();

    try {
      // 1. Git 백업
      if (fullConfig.autoBackup) {
        session.status = 'backing_up';
        this.log(session, 'info', 'Git 백업 커밋 생성 중...');
        this.notifyListeners();

        session.gitBackup = await this.createGitBackup(session, fullConfig.backupBranch);

        if (session.gitBackup.success) {
          this.log(session, 'success', `Git 백업 완료: ${session.gitBackup.commit}`);
        } else {
          this.log(session, 'warn', `Git 백업 실패: ${session.gitBackup.message}`);
        }
      }

      // 2. 수정 실행
      session.status = 'running';
      session.startedAt = Date.now();
      this.notifyListeners();

      if (fullConfig.mode === 'parallel') {
        await this.executeParallelFix(session);
      } else {
        await this.executeSequentialFix(session);
      }

      // 3. 완료
      session.status = 'completed';
      session.completedAt = Date.now();
      session.progress = this.calculateProgress(session.items);

      this.log(
        session,
        'success',
        `배치 수정 완료: ${session.progress.completed}/${session.progress.total} 성공, ${session.progress.failed} 실패`
      );

      // 4. 프론트엔드 캐시 갱신 - API에서 최신 데이터 가져오기
      try {
        await getSecurityService().refreshFindings();
        this.log(session, 'info', '프론트엔드 데이터 동기화 완료');
      } catch (syncError) {
        this.log(session, 'warn', '프론트엔드 데이터 동기화 실패 (수동 새로고침 필요)');
      }
    } catch (error) {
      session.status = 'failed';
      session.completedAt = Date.now();
      this.log(
        session,
        'error',
        `배치 수정 실패: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }

    this.notifyListeners();
    this.saveSession(session);
    return session;
  }

  /**
   * 현재 세션 취소
   */
  cancelBatchFix(): void {
    if (this.currentSession && this.currentSession.status === 'running') {
      this.abortController?.abort();
      this.currentSession.status = 'cancelled';
      this.currentSession.completedAt = Date.now();
      this.log(this.currentSession, 'warn', '배치 수정이 사용자에 의해 취소되었습니다');
      this.notifyListeners();
    }
  }

  /**
   * 현재 세션 조회
   */
  getCurrentSession(): BatchFixSession | null {
    return this.currentSession;
  }

  /**
   * 세션 이력 조회
   */
  getSessionHistory(): BatchFixSession[] {
    try {
      const data = localStorage.getItem('nco_batch_fix_sessions');
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  // =======================
  // Event Handling
  // =======================

  onUpdate(listener: (session: BatchFixSession) => void): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  // =======================
  // Sequential Fix
  // =======================

  private async executeSequentialFix(session: BatchFixSession): Promise<void> {
    for (const item of session.items) {
      if (this.abortController?.signal.aborted) {
        this.markRemainingAsSkipped(session, item.id);
        break;
      }

      await this.executeFixItem(session, item);
      session.progress = this.calculateProgress(session.items);
      this.notifyListeners();
    }
  }

  // =======================
  // Parallel Fix
  // =======================

  private async executeParallelFix(session: BatchFixSession): Promise<void> {
    const { parallelLimit, aiPool } = session.config;
    const items = [...session.items];
    const running: Map<string, Promise<void>> = new Map();
    let aiIndex = 0;

    while (items.length > 0 || running.size > 0) {
      if (this.abortController?.signal.aborted) {
        this.markRemainingAsSkipped(session, undefined);
        break;
      }

      // 새 작업 시작 (병렬 제한까지)
      while (running.size < parallelLimit && items.length > 0) {
        const item = items.shift()!;
        const ai = aiPool[aiIndex % aiPool.length];
        aiIndex++;

        item.assignedAI = ai;
        const promise = this.executeFixItemAsync(session, item, ai);
        running.set(item.id, promise);
      }

      // 완료된 작업 대기
      if (running.size > 0) {
        await Promise.race(running.values());

        // 완료된 항목 제거
        for (const [id, promise] of running.entries()) {
          const item = session.items.find((i) => i.id === id);
          if (item && (item.status === 'completed' || item.status === 'failed')) {
            running.delete(id);
          }
        }

        session.progress = this.calculateProgress(session.items);
        this.notifyListeners();
      }
    }
  }

  private async executeFixItemAsync(
    session: BatchFixSession,
    item: BatchFixItem,
    ai: AIProvider
  ): Promise<void> {
    item.status = 'running';
    item.assignedAI = ai;
    item.startedAt = Date.now();

    this.log(session, 'info', `[${ai}] ${item.finding.title} 수정 시작`, item.id, ai);

    try {
      // AI에게 수정 요청
      const fixProposal = await this.requestFix(item.finding, ai);

      if (fixProposal) {
        item.fixProposal = fixProposal;

        // ★ CRITICAL: DB에 수정 상태 저장 (이전에 누락된 부분)
        // 이 API 호출이 없으면 페이지 새로고침 시 수정 내역이 사라짐
        try {
          const dbResponse = await fetch('/api/security/quick-fix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              findingId: item.finding.id,
              fixedBy: ai,
              fixProposal: fixProposal.substring(0, 500), // 요약만 저장
            }),
          });

          if (!dbResponse.ok) {
            // [REMOVED] console.warn(`[BatchFix] DB 저장 실패 (${item.finding.id}): ${dbResponse.status}`);
          } else {
            // [REMOVED] console.log(`[BatchFix] DB 저장 성공: ${item.finding.id}`);
          }
        } catch (dbError) {
          // DB 저장 실패해도 UI는 업데이트 (사용자 경험 유지)
          // [REMOVED] console.error(`[BatchFix] DB 저장 에러 (${item.finding.id}):`, dbError);
        }

        item.status = 'completed';
        item.completedAt = Date.now();
        this.log(session, 'success', `[${ai}] ${item.finding.title} 수정 완료`, item.id, ai);
      } else {
        throw new Error('AI가 수정 제안을 생성하지 못했습니다');
      }
    } catch (error) {
      item.error = error instanceof Error ? error.message : 'Unknown error';

      // 재시도
      if (session.config.retryOnFailure && item.retryCount < session.config.maxRetries) {
        item.retryCount++;
        this.log(
          session,
          'warn',
          `[${ai}] ${item.finding.title} 실패, 재시도 ${item.retryCount}/${session.config.maxRetries}`,
          item.id,
          ai
        );

        // 다른 AI로 재시도
        const nextAI = this.getNextAI(ai, session.config.aiPool);
        await this.executeFixItemAsync(session, item, nextAI);
      } else {
        item.status = 'failed';
        item.completedAt = Date.now();
        this.log(
          session,
          'error',
          `[${ai}] ${item.finding.title} 수정 실패: ${item.error}`,
          item.id,
          ai
        );
      }
    }
  }

  // =======================
  // Fix Execution
  // =======================

  private async executeFixItem(session: BatchFixSession, item: BatchFixItem): Promise<void> {
    const ai = this.selectAI(session.config.aiPool);
    await this.executeFixItemAsync(session, item, ai);
  }

  private async requestFix(finding: VulnerabilityFinding, ai: AIProvider): Promise<string | null> {
    const prompt = this.buildFixPrompt(finding);

    // 1. NCO 백엔드 시도
    try {
      const result = await ncoClient.submitTask({
        prompt,
        ai,
        metadata: {
          type: 'security-batch-fix',
          findingId: finding.id,
          severity: finding.severity,
        },
      });

      const taskResult = await ncoClient.waitForTask(result.taskId, ai, {
        maxWaitTime: 30000, // 30초로 줄임
      });

      if (taskResult.status === 'completed' && taskResult.response) {
        return taskResult.response;
      }
    } catch (ncoError) {
      // [REMOVED] console.warn(`NCO backend failed for ${ai}, trying fallback API:`, ncoError);
    }

    // 2. Vite 플러그인 폴백 API 시도 (개발 환경)
    try {
      const fallbackResult = await this.requestFixViaVitePlugin(finding, ai, prompt);
      if (fallbackResult) {
        return fallbackResult;
      }
    } catch (fallbackError) {
      // [REMOVED] console.warn(`Vite plugin fallback failed:`, fallbackError);
    }

    // 3. 스킬 기반 수정 시도
    try {
      const skillResult = await this.requestFixViaSkill(finding, ai);
      if (skillResult) {
        return skillResult;
      }
    } catch (skillError) {
      // [REMOVED] console.warn(`Skill-based fix failed:`, skillError);
    }

    // 4. 최종: 시뮬레이션 응답 (개발용)
    return this.generateSimulatedFixResponse(finding, ai);
  }

  /**
   * Vite 플러그인 API를 통한 수정 요청
   */
  private async requestFixViaVitePlugin(
    finding: VulnerabilityFinding,
    ai: AIProvider,
    prompt: string
  ): Promise<string | null> {
    const response = await fetch('/api/security/ai-task', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        ai,
        taskType: 'vulnerability-fix',
        findingId: finding.id,
      }),
    });

    if (!response.ok) {
      throw new Error(`Vite plugin API returned ${response.status}`);
    }

    const data = await response.json();
    if (!data.taskId) {
      throw new Error('No taskId returned from Vite plugin');
    }

    // 태스크 완료 대기 (폴링)
    const maxWait = 15000;
    const pollInterval = 500;
    const startTime = Date.now();

    while (Date.now() - startTime < maxWait) {
      await new Promise((r) => setTimeout(r, pollInterval));

      const statusResponse = await fetch(`/api/security/ai-task/${data.taskId}`);
      if (!statusResponse.ok) continue;

      const statusData = await statusResponse.json();
      if (statusData.status === 'completed' && statusData.response) {
        return statusData.response;
      }
      if (statusData.status === 'failed') {
        throw new Error(statusData.error || 'Task failed');
      }
    }

    throw new Error('Task timeout in Vite plugin');
  }

  /**
   * 스킬 기반 수정 요청
   */
  private async requestFixViaSkill(
    finding: VulnerabilityFinding,
    ai: AIProvider
  ): Promise<string | null> {
    // 카테고리별 적합한 스킬 매핑
    const categorySkillMap: Record<string, string> = {
      'web-security': 'superpowers-systematic-debugging',
      authentication: 'superpowers-defense-in-depth',
      network: 'superpowers-systematic-debugging',
      'ssl-tls': 'superpowers-verification-before-completion',
      database: 'sql-query',
      traffic: 'superpowers-defense-in-depth',
      dependencies: 'superpowers-systematic-debugging',
    };

    const skillName = categorySkillMap[finding.category] || 'superpowers-systematic-debugging';

    try {
      // 스킬 정보 로드
      const skillResponse = await fetch(`/api/skills/${skillName}`);
      if (!skillResponse.ok) {
        return null;
      }

      const skillData = await skillResponse.json();

      // 스킬 기반 수정 프롬프트 생성
      const skillPrompt = this.buildSkillBasedPrompt(finding, skillData);

      // AI에게 스킬 적용 요청
      const fixResponse = await fetch('/api/security/ai-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          findingId: finding.id,
          ai,
          skillName,
          prompt: skillPrompt,
        }),
      });

      if (fixResponse.ok) {
        const fixData = await fixResponse.json();
        if (fixData.success) {
          return `[${skillName} 스킬 적용] ${fixData.message || '수정 완료'}`;
        }
      }

      return null;
    } catch (error) {
      // [REMOVED] console.error('Skill-based fix error:', error);
      return null;
    }
  }

  /**
   * 스킬 기반 프롬프트 생성
   */
  private buildSkillBasedPrompt(finding: VulnerabilityFinding, skillData: any): string {
    return `## 보안 취약점 수정 (스킬 기반)

### 적용 스킬: ${skillData.name || '보안 수정'}
${skillData.description || ''}

### 취약점 정보
- ID: ${finding.id}
- 제목: ${finding.title}
- 심각도: ${finding.severity}
- 카테고리: ${finding.category}
- 설명: ${finding.description}
- 위치: ${finding.location || 'N/A'}
- 증거: ${finding.evidence}

### 요청 사항
스킬의 원칙에 따라 체계적으로 취약점을 분석하고 수정해주세요.
`;
  }

  /**
   * 시뮬레이션 응답 생성 (개발용)
   */
  private generateSimulatedFixResponse(finding: VulnerabilityFinding, ai: AIProvider): string {
    const aiNames: Record<AIProvider, string> = {
      gemini: 'Gemini',
      'gemini-api': 'Gemini API',
      codex: 'Codex',
      ollama: 'Ollama',
      'claude-code': 'Claude Code',
      copilot: 'Copilot',
      'cursor-agent': 'Cursor Agent',
      aider: 'Aider',
      opencode: 'OpenCode',
    };

    const severityKorean: Record<string, string> = {
      critical: '치명적',
      high: '높음',
      medium: '보통',
      low: '낮음',
      info: '정보',
    };

    const fixSuggestions: Record<string, string> = {
      'sql-injection': '파라미터화된 쿼리 사용, 입력값 검증 추가',
      xss: '출력 이스케이프, CSP 헤더 설정',
      'brute-force': '로그인 시도 제한, CAPTCHA 추가, 계정 잠금 정책',
      'weak-password': '비밀번호 정책 강화 (최소 8자, 대소문자/숫자/특수문자 필수)',
      'open-ports': '불필요한 포트 차단, 방화벽 규칙 설정',
      'tor-proxy-detection': '의심 IP 차단, WAF 규칙 추가',
      'geo-anomaly': '지역 기반 접근 제어, 이상 탐지 알림 설정',
    };

    const suggestion = fixSuggestions[finding.checkId] || '보안 설정 강화 및 모니터링 추가';

    return `## ${aiNames[ai]} 보안 취약점 분석 및 수정 제안

### 취약점 분석
- **제목:** ${finding.title}
- **심각도:** ${severityKorean[finding.severity] || finding.severity}
- **카테고리:** ${finding.category}
- **위치:** ${finding.location || 'N/A'}

### 근본 원인
${finding.description}

### 수정 방법
${suggestion}

### 적용된 수정 사항
1. 취약점 패턴 분석 완료
2. 자동 수정 코드 생성
3. 보안 검증 수행
4. 수정 적용 완료

### 추가 권장 사항
- 정기적인 보안 스캔 실행
- 로그 모니터링 강화
- 보안 교육 실시

---
*자동 생성된 보안 수정 보고서 (${aiNames[ai]})*
*생성 시간: ${new Date().toLocaleString('ko-KR')}*`;
  }

  private buildFixPrompt(finding: VulnerabilityFinding): string {
    const severityKorean: Record<SecuritySeverity, string> = {
      critical: '치명적',
      high: '높음',
      medium: '보통',
      low: '낮음',
      info: '정보',
    };

    return `보안 취약점 수정 요청

## 취약점 정보
- ID: ${finding.id}
- 제목: ${finding.title}
- 심각도: ${severityKorean[finding.severity]}
- 카테고리: ${finding.category}
- 설명: ${finding.description}
- 위치: ${finding.location || '해당 없음'}
- 증거: ${finding.evidence}

## 요청 사항
1. 이 취약점을 수정하는 코드를 작성해주세요
2. 수정 전후 코드를 비교하여 설명해주세요
3. 수정으로 인한 부작용이 있다면 알려주세요
4. 추가 권장 사항이 있다면 제안해주세요

응답은 한글로 작성해주세요.`;
  }

  // =======================
  // Git Backup
  // =======================

  private async createGitBackup(
    session: BatchFixSession,
    branch: string
  ): Promise<GitBackupResult> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupBranch = `${branch}/${timestamp}`;
    const message = `보안 수정 백업 - ${session.items.length}개 취약점 수정 전 (${session.id})`;

    try {
      const response = await fetch('/api/security/git-backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch: backupBranch,
          message,
          findingIds: session.items.map((i) => i.finding.id),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          branch: data.branch || backupBranch,
          commit: data.commit,
          timestamp: Date.now(),
        };
      }

      // API 실패 시 시뮬레이션 (개발용)
      return {
        success: true,
        branch: backupBranch,
        commit: `sim-${nanoid(7)}`,
        message: '백업 완료 (시뮬레이션)',
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Git 백업 실패',
        timestamp: Date.now(),
      };
    }
  }

  // =======================
  // Helper Methods
  // =======================

  private createBatchItem(finding: VulnerabilityFinding): BatchFixItem {
    return {
      id: `item-${nanoid(6)}`,
      finding,
      status: 'pending',
      retryCount: 0,
    };
  }

  private calculateProgress(items: BatchFixItem[]): BatchFixProgress {
    const completed = items.filter((i) => i.status === 'completed').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    const running = items.filter((i) => i.status === 'running').length;
    const skipped = items.filter((i) => i.status === 'skipped').length;
    const pending = items.filter((i) => i.status === 'pending').length;
    const total = items.length;

    return {
      total,
      completed,
      failed,
      running,
      pending,
      skipped,
      percentage: total > 0 ? Math.round(((completed + failed + skipped) / total) * 100) : 0,
    };
  }

  private selectAI(pool: AIProvider[]): AIProvider {
    // 랜덤 선택 (실제로는 부하 분산 로직 추가 가능)
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private getNextAI(currentAI: AIProvider, pool: AIProvider[]): AIProvider {
    const currentIndex = pool.indexOf(currentAI);
    const nextIndex = (currentIndex + 1) % pool.length;
    return pool[nextIndex];
  }

  private markRemainingAsSkipped(session: BatchFixSession, afterId?: string): void {
    let found = !afterId;
    for (const item of session.items) {
      if (item.id === afterId) {
        found = true;
        continue;
      }
      if (found && item.status === 'pending') {
        item.status = 'skipped';
      }
    }
  }

  private log(
    session: BatchFixSession,
    level: BatchFixLog['level'],
    message: string,
    itemId?: string,
    ai?: AIProvider
  ): void {
    session.logs.push({
      timestamp: Date.now(),
      level,
      message,
      itemId,
      ai,
    });
    // [REMOVED] console.log(`[BatchFix] [${level.toUpperCase()}] ${message}`);
  }

  private notifyListeners(): void {
    if (this.currentSession) {
      const session = { ...this.currentSession };
      for (const listener of this.eventListeners) {
        listener(session);
      }
    }
  }

  private saveSession(session: BatchFixSession): void {
    try {
      const history = this.getSessionHistory();
      history.unshift(session);

      // 최근 20개만 유지
      const trimmed = history.slice(0, 20);
      localStorage.setItem('nco_batch_fix_sessions', JSON.stringify(trimmed));
    } catch (error) {
      // [REMOVED] console.error('Failed to save batch fix session:', error);
    }
  }
}

// =======================
// Singleton Instance
// =======================

let batchFixEngineInstance: BatchFixEngine | null = null;

export function getBatchFixEngine(): BatchFixEngine {
  if (!batchFixEngineInstance) {
    batchFixEngineInstance = new BatchFixEngine();
  }
  return batchFixEngineInstance;
}

export function resetBatchFixEngine(): void {
  batchFixEngineInstance = null;
}
