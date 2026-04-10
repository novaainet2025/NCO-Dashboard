// @ts-nocheck
/**
 * Auto Issue Logger Service
 *
 * 자동으로 이슈를 감지하고 기록하는 서비스
 *
 * 사용 시나리오:
 * - 태스크 실패 시 자동 기록
 * - Rate Limit 발생 시 자동 기록
 * - 중요 성공 이벤트 기록
 * - 개발 중 발견한 문제점/노하우 기록
 *
 * @module issue-logger
 * @version 1.0.0
 */

import type {
  Issue,
  IssueSeverity,
  IssueCategory,
  IssueStatus,
  CreateIssueRequest,
} from '../types/issue';

// API 엔드포인트 (Node fetch에서는 절대 URL 필요)
const ISSUE_API_BASE = (() => {
  // Check import.meta.env (browser/Vite runtime)
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_NCO_API_URL) {
    return import.meta.env.VITE_NCO_API_URL;
  }
  // Check process.env (Node.js/Vite config time)
  if (typeof process !== 'undefined' && process.env?.NCO_API_URL) {
    return process.env.NCO_API_URL;
  }
  return process.env.LOCALHOST || process.env.LOCALHOST || process.env.LOCALHOST || 'http://localhost:6200';
})();
const ISSUE_API = (path = '') => new URL(`/api/issue-log${path}`, ISSUE_API_BASE).toString();

/**
 * 이슈 로거 설정
 */
export interface IssueLoggerConfig {
  /** 자동 로깅 활성화 */
  autoLog: boolean;
  /** 콘솔에도 출력 */
  consoleLog: boolean;
  /** 중복 이슈 방지 (같은 제목 X분 이내) */
  dedupeMinutes: number;
  /** 기본 reporter */
  defaultReporter: string;
  /** 이슈 등록 후 자동 수정 활성화 */
  autoFix: boolean;
  /** 자동 수정 지연 시간 (ms) - 이슈 등록 후 대기 */
  autoFixDelay: number;
}

const DEFAULT_CONFIG: IssueLoggerConfig = {
  autoLog: true,
  consoleLog: true,
  dedupeMinutes: 5,
  defaultReporter: 'System',
  autoFix: true,
  autoFixDelay: 2000, // 2초 대기 후 자동 수정 시도
};

/**
 * 최근 로그 기록 (중복 방지용)
 */
const recentLogs: Map<string, number> = new Map();

/**
 * 이슈 로거 클래스
 */
class IssueLogger {
  private config: IssueLoggerConfig;
  private listeners: Set<(issue: CreateIssueRequest) => void> = new Set();

  constructor(config: Partial<IssueLoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<IssueLoggerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 이슈 생성 이벤트 리스너 추가
   */
  addListener(callback: (issue: CreateIssueRequest) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * 중복 체크
   */
  private isDuplicate(title: string): boolean {
    const key = title.toLowerCase().trim();
    const lastLog = recentLogs.get(key);

    if (lastLog) {
      const elapsed = Date.now() - lastLog;
      if (elapsed < this.config.dedupeMinutes * 60 * 1000) {
        return true;
      }
    }

    recentLogs.set(key, Date.now());
    return false;
  }

  /**
   * 오래된 중복 기록 정리
   */
  private cleanupDuplicates(): void {
    const threshold = Date.now() - this.config.dedupeMinutes * 60 * 1000;
    for (const [key, time] of recentLogs) {
      if (time < threshold) {
        recentLogs.delete(key);
      }
    }
  }

  /**
   * 이슈 생성 API 호출
   */
  private async createIssue(issue: CreateIssueRequest): Promise<boolean> {
    try {
      const response = await fetch(ISSUE_API(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(issue),
      });

      if (!response.ok) {
        console.error('[IssueLogger] Failed to create issue:', await response.text());
        return false;
      }

      // 리스너들에게 알림
      this.listeners.forEach((callback) => callback(issue));

      if (this.config.consoleLog) {
        console.log(`[IssueLogger] Issue created: ${issue.title}`);
      }

      // 자동 수정 활성화 시 AI 협업으로 자동 수정 트리거
      if (this.config.autoFix) {
        this.triggerAutoFix(issue);
      }

      return true;
    } catch (error) {
      console.error('[IssueLogger] Error creating issue:', error);
      return false;
    }
  }

  /**
   * AI 협업을 통한 자동 수정 트리거
   */
  private triggerAutoFix(issue: CreateIssueRequest): void {
    if (this.config.consoleLog) {
      console.log(`[IssueLogger] Scheduling auto-fix for: ${issue.title} (delay: ${this.config.autoFixDelay}ms)`);
    }

    // 지연 후 자동 수정 API 호출
    setTimeout(async () => {
      try {
        if (this.config.consoleLog) {
          console.log(`[IssueLogger] Triggering auto-fix for: ${issue.title}`);
        }

        const response = await fetch(ISSUE_API('/auto-fix-all'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!response.ok) {
          console.error('[IssueLogger] Auto-fix API failed:', await response.text());
          return;
        }

        const result = await response.json();

        if (this.config.consoleLog) {
          if (result.success && result.fixed > 0) {
            console.log(`[IssueLogger] Auto-fix completed: ${result.fixed} issue(s) resolved via AI collaboration`);
            result.results?.forEach((r: { issueId: string; success: boolean; resolution?: string }) => {
              if (r.success) {
                console.log(`  ✓ ${r.issueId}: ${r.resolution?.substring(0, 50)}...`);
              }
            });
          } else if (result.fixed === 0) {
            console.log('[IssueLogger] No open issues to fix');
          }
        }
      } catch (error) {
        console.error('[IssueLogger] Auto-fix trigger failed:', error);
      }
    }, this.config.autoFixDelay);
  }

  /**
   * 이슈 로그 (일반)
   */
  async log(
    title: string,
    options: {
      description?: string;
      severity?: IssueSeverity;
      category?: IssueCategory;
      reporter?: string;
      tags?: string[];
      errorMessage?: string;
      affectedComponents?: string[];
    } = {}
  ): Promise<boolean> {
    if (!this.config.autoLog) return false;

    // 중복 체크
    if (this.isDuplicate(title)) {
      if (this.config.consoleLog) {
        console.log(`[IssueLogger] Duplicate skipped: ${title}`);
      }
      return false;
    }

    this.cleanupDuplicates();

    const issue: CreateIssueRequest = {
      title,
      description: options.description,
      severity: options.severity || 'medium',
      category: options.category || 'general',
      reporter: options.reporter || this.config.defaultReporter,
      tags: options.tags?.join(','),
      error_message: options.errorMessage,
      affected_components: options.affectedComponents?.join(','),
    };

    return this.createIssue(issue);
  }

  /**
   * 태스크 실패 로그
   */
  async logTaskFailure(
    taskName: string,
    error: string,
    options: {
      ai?: string;
      source?: string;
      taskId?: string;
    } = {}
  ): Promise<boolean> {
    return this.log(`Task Failed: ${taskName.substring(0, 50)}`, {
      description: `Task "${taskName}" failed with error.\n\nSource: ${options.source || 'Unknown'}\nAI: ${options.ai || 'Unknown'}\nTask ID: ${options.taskId || 'N/A'}`,
      severity: 'high',
      category: 'general',
      reporter: options.ai || 'System',
      tags: ['task-failure', options.ai || 'unknown-ai', options.source || 'unknown-source'],
      errorMessage: error,
      affectedComponents: ['Task System', options.ai || 'AI'].filter(Boolean),
    });
  }

  /**
   * Rate Limit 로그
   */
  async logRateLimit(
    ai: string,
    options: {
      retryAfter?: number;
      reason?: string;
    } = {}
  ): Promise<boolean> {
    return this.log(`Rate Limit: ${ai}`, {
      description: `AI "${ai}" hit rate limit.\n\nRetry After: ${options.retryAfter ? `${options.retryAfter}s` : 'Unknown'}\nReason: ${options.reason || 'API quota exceeded'}`,
      severity: 'medium',
      category: 'rate_limit',
      reporter: 'Rate Limit Manager',
      tags: ['rate-limit', ai],
      errorMessage: options.reason,
      affectedComponents: [ai, 'Rate Limit System'],
    });
  }

  /**
   * 성공 이벤트 로그
   */
  async logSuccess(
    title: string,
    options: {
      description?: string;
      reporter?: string;
      tags?: string[];
    } = {}
  ): Promise<boolean> {
    return this.log(`Success: ${title}`, {
      description: options.description || `Successfully completed: ${title}`,
      severity: 'low',
      category: 'general',
      reporter: options.reporter || 'System',
      tags: ['success', ...(options.tags || [])],
    });
  }

  /**
   * 중요 발견/노하우 로그
   */
  async logKnowledge(
    title: string,
    knowledge: string,
    options: {
      reporter?: string;
      tags?: string[];
      category?: IssueCategory;
    } = {}
  ): Promise<boolean> {
    return this.log(`Knowledge: ${title}`, {
      description: knowledge,
      severity: 'low',
      category: options.category || 'general',
      reporter: options.reporter || 'Developer',
      tags: ['knowledge', 'documentation', ...(options.tags || [])],
    });
  }

  /**
   * Critical 이슈 로그
   */
  async logCritical(
    title: string,
    error: string,
    options: {
      affectedComponents?: string[];
      reporter?: string;
    } = {}
  ): Promise<boolean> {
    return this.log(`CRITICAL: ${title}`, {
      description: `Critical issue detected!\n\n${error}`,
      severity: 'critical',
      category: 'general',
      reporter: options.reporter || 'System',
      tags: ['critical', 'urgent'],
      errorMessage: error,
      affectedComponents: options.affectedComponents,
    });
  }

  /**
   * Daemon 관련 이슈 로그
   */
  async logDaemonIssue(
    ai: string,
    issue: string,
    options: {
      severity?: IssueSeverity;
      crashed?: boolean;
    } = {}
  ): Promise<boolean> {
    return this.log(`Daemon ${options.crashed ? 'Crashed' : 'Issue'}: ${ai}`, {
      description: `Daemon "${ai}" ${options.crashed ? 'has crashed' : 'encountered an issue'}.\n\n${issue}`,
      severity: options.severity || (options.crashed ? 'critical' : 'high'),
      category: 'daemon_crash',
      reporter: 'Daemon Monitor',
      tags: ['daemon', ai, options.crashed ? 'crash' : 'issue'],
      errorMessage: issue,
      affectedComponents: [ai, 'Daemon System'],
    });
  }

  /**
   * 네트워크 이슈 로그
   */
  async logNetworkIssue(
    endpoint: string,
    error: string,
    options: {
      statusCode?: number;
      reporter?: string;
    } = {}
  ): Promise<boolean> {
    return this.log(`Network Error: ${endpoint.substring(0, 40)}`, {
      description: `Network request failed.\n\nEndpoint: ${endpoint}\nStatus: ${options.statusCode || 'N/A'}\nError: ${error}`,
      severity: options.statusCode === 429 ? 'medium' : 'high',
      category: 'network',
      reporter: options.reporter || 'Network Monitor',
      tags: ['network', `status-${options.statusCode || 'unknown'}`],
      errorMessage: error,
      affectedComponents: ['Network', 'API'],
    });
  }

  /**
   * Security 취약점 수정 실패 로그
   */
  async logSecurityFixFailure(
    findingId: string,
    findingTitle: string,
    error: string,
    options: {
      severity?: 'critical' | 'high' | 'medium' | 'low';
      category?: string;
      ai?: string;
      stage?: string;
      location?: string;
    } = {}
  ): Promise<boolean> {
    const severityMap: Record<string, IssueSeverity> = {
      critical: 'critical',
      high: 'high',
      medium: 'medium',
      low: 'low',
    };

    return this.log(`Security Fix Failed: ${findingTitle.substring(0, 40)}`, {
      description: `보안 취약점 수정 실패\n\nFinding ID: ${findingId}\nTitle: ${findingTitle}\nSeverity: ${options.severity || 'unknown'}\nCategory: ${options.category || 'unknown'}\nLocation: ${options.location || 'N/A'}\nStage: ${options.stage || 'unknown'}\nAI: ${options.ai || 'N/A'}\n\nError: ${error}`,
      severity: severityMap[options.severity || 'high'] || 'high',
      category: 'security',
      reporter: options.ai || 'Security Fix Engine',
      tags: ['security', 'fix-failure', options.severity || 'unknown', options.category || 'unknown'],
      errorMessage: error,
      affectedComponents: ['Security System', 'Vulnerability Fix', options.ai || 'AI'].filter(Boolean),
    });
  }

  /**
   * Security 스캔 실패 로그
   */
  async logSecurityScanFailure(
    scanType: string,
    error: string,
    options: {
      target?: string;
      ai?: string;
    } = {}
  ): Promise<boolean> {
    return this.log(`Security Scan Failed: ${scanType}`, {
      description: `보안 스캔 실패\n\nScan Type: ${scanType}\nTarget: ${options.target || 'N/A'}\nAI: ${options.ai || 'N/A'}\n\nError: ${error}`,
      severity: 'high',
      category: 'security',
      reporter: options.ai || 'Security Scanner',
      tags: ['security', 'scan-failure', scanType],
      errorMessage: error,
      affectedComponents: ['Security System', 'Scanner'],
    });
  }

  /**
   * AI 협업 실패 로그
   */
  async logAICollaborationFailure(
    mode: string,
    error: string,
    options: {
      participants?: string[];
      taskId?: string;
      stage?: string;
    } = {}
  ): Promise<boolean> {
    return this.log(`AI Collaboration Failed: ${mode}`, {
      description: `AI 협업 모드 실패\n\nMode: ${mode}\nParticipants: ${options.participants?.join(', ') || 'N/A'}\nTask ID: ${options.taskId || 'N/A'}\nStage: ${options.stage || 'N/A'}\n\nError: ${error}`,
      severity: 'high',
      category: 'general',
      reporter: 'AI Collaboration Engine',
      tags: ['ai-collaboration', mode, 'failure'],
      errorMessage: error,
      affectedComponents: ['AI Collaboration', ...(options.participants || [])],
    });
  }

  /**
   * 모든 이슈 조회
   */
  async getIssues(): Promise<Issue[]> {
    try {
      const response = await fetch(ISSUE_API());
      if (!response.ok) {
        throw new Error('Failed to fetch issues');
      }
      const data = await response.json();
      return data.issues || [];
    } catch (error) {
      console.error('[IssueLogger] Error fetching issues:', error);
      return [];
    }
  }

  /**
   * 모든 이슈 삭제
   */
  async clearAllIssues(): Promise<boolean> {
    try {
      const response = await fetch(ISSUE_API('/clear'), {
        method: 'DELETE',
      });
      if (!response.ok) {
        console.error('[IssueLogger] Failed to clear issues');
        return false;
      }
      console.log('[IssueLogger] All issues cleared');
      return true;
    } catch (error) {
      console.error('[IssueLogger] Error clearing issues:', error);
      return false;
    }
  }
}

// 싱글톤 인스턴스
let issueLoggerInstance: IssueLogger | null = null;

/**
 * IssueLogger 인스턴스 가져오기
 */
export function getIssueLogger(): IssueLogger {
  if (!issueLoggerInstance) {
    issueLoggerInstance = new IssueLogger();
  }
  return issueLoggerInstance;
}

/**
 * 편의 함수들
 */
export const issueLogger = {
  log: (title: string, options?: Parameters<IssueLogger['log']>[1]) =>
    getIssueLogger().log(title, options),

  logTaskFailure: (...args: Parameters<IssueLogger['logTaskFailure']>) =>
    getIssueLogger().logTaskFailure(...args),

  logRateLimit: (...args: Parameters<IssueLogger['logRateLimit']>) =>
    getIssueLogger().logRateLimit(...args),

  logSuccess: (...args: Parameters<IssueLogger['logSuccess']>) =>
    getIssueLogger().logSuccess(...args),

  logKnowledge: (...args: Parameters<IssueLogger['logKnowledge']>) =>
    getIssueLogger().logKnowledge(...args),

  logCritical: (...args: Parameters<IssueLogger['logCritical']>) =>
    getIssueLogger().logCritical(...args),

  logDaemonIssue: (...args: Parameters<IssueLogger['logDaemonIssue']>) =>
    getIssueLogger().logDaemonIssue(...args),

  logNetworkIssue: (...args: Parameters<IssueLogger['logNetworkIssue']>) =>
    getIssueLogger().logNetworkIssue(...args),

  logSecurityFixFailure: (...args: Parameters<IssueLogger['logSecurityFixFailure']>) =>
    getIssueLogger().logSecurityFixFailure(...args),

  logSecurityScanFailure: (...args: Parameters<IssueLogger['logSecurityScanFailure']>) =>
    getIssueLogger().logSecurityScanFailure(...args),

  logAICollaborationFailure: (...args: Parameters<IssueLogger['logAICollaborationFailure']>) =>
    getIssueLogger().logAICollaborationFailure(...args),

  getIssues: () => getIssueLogger().getIssues(),

  clearAllIssues: () => getIssueLogger().clearAllIssues(),

  addListener: (callback: (issue: CreateIssueRequest) => void) =>
    getIssueLogger().addListener(callback),

  updateConfig: (config: Partial<IssueLoggerConfig>) =>
    getIssueLogger().updateConfig(config),
};

export { IssueLogger };

// Compatibility alias
export type IssueEntry = Issue;
export default issueLogger;
