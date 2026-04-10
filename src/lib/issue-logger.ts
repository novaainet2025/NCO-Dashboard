/// <reference lib="dom" />
/**
import { Check, Scan, Server } from 'lucide-react';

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

// API 엔드포인트 - 브라우저에서는 상대 URL 사용 (Vite 플러그인 경유)
// Node.js 환경에서만 절대 URL 사용
const isBrowser = typeof window !== 'undefined';
const ISSUE_API_BASE = isBrowser
  ? '' // 브라우저: 상대 URL 사용 → Vite 플러그인이 처리
  : (typeof process !== 'undefined' && (process.env.VITE_NCO_API_URL || process.env.NCO_API_URL)) ||
    'http://localhost:6260'; // Node.js: Vite 개발 서버로 연결
const ISSUE_API = (path = '') => `${ISSUE_API_BASE}/api/issue-log${path}`;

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
        // [REMOVED] console.error('[IssueLogger] Failed to create issue:', await response.text());
        return false;
      }

      // 리스너들에게 알림
      this.listeners.forEach((callback) => callback(issue));

      if (this.config.consoleLog) {
        // [REMOVED] console.log(`[IssueLogger] Issue created: ${issue.title}`);
      }

      // 자동 수정 활성화 시 AI 협업으로 자동 수정 트리거
      if (this.config.autoFix) {
        this.triggerAutoFix(issue);
      }

      return true;
    } catch (error) {
      // [REMOVED] console.error('[IssueLogger] Error creating issue:', error);
      return false;
    }
  }

  /**
   * AI 협업을 통한 자동 수정 트리거
   */
  private triggerAutoFix(issue: CreateIssueRequest): void {
    if (this.config.consoleLog) {
      // [REMOVED] console.log(`[IssueLogger] Scheduling auto-fix for: ${issue.title} (delay: ${this.config.autoFixDelay}ms)`);
    }

    // 지연 후 자동 수정 API 호출
    setTimeout(async () => {
      try {
        if (this.config.consoleLog) {
          // [REMOVED] console.log(`[IssueLogger] Triggering auto-fix for: ${issue.title}`);
        }

        const response = await fetch(ISSUE_API('/auto-fix-all'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!response.ok) {
          // [REMOVED] console.error('[IssueLogger] Auto-fix API failed:', await response.text());
          return;
        }

        const result = await response.json();

        if (this.config.consoleLog) {
          if (result.success && result.fixed > 0) {
            // [REMOVED] console.log(`[IssueLogger] Auto-fix completed: ${result.fixed} issue(s) resolved via AI collaboration`);
            result.results?.forEach(
              (r: { issueId: string; success: boolean; resolution?: string }) => {
                if (r.success) {
                  // [REMOVED] console.log(`  ✓ ${r.issueId}: ${r.resolution?.substring(0, 50)}...`);
                }
              }
            );
          } else if (result.fixed === 0) {
            // [REMOVED] console.log('[IssueLogger] No open issues to fix');
          }
        }
      } catch (error) {
        // [REMOVED] console.error('[IssueLogger] Auto-fix trigger failed:', error);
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
      // Enhanced fields (v2)
      rootCause?: string;
      suggestedResolution?: string;
      resolutionSteps?: string[];
      needsAction?: boolean;
      investigationNotes?: string;
      impactAnalysis?: string;
      priority?: 'P1' | 'P2' | 'P3' | 'P4';
      reproductionSteps?: string;
      resolutionType?:
        | 'auto_fix'
        | 'manual_fix'
        | 'config_change'
        | 'code_change'
        | 'workaround'
        | 'wontfix';
      assignedAi?: string;
    } = {}
  ): Promise<boolean> {
    if (!this.config.autoLog) return false;

    // 중복 체크
    if (this.isDuplicate(title)) {
      if (this.config.consoleLog) {
        // [REMOVED] console.log(`[IssueLogger] Duplicate skipped: ${title}`);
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
      // Enhanced fields
      root_cause: options.rootCause,
      suggested_resolution: options.suggestedResolution,
      resolution_steps: options.resolutionSteps,
      needs_action: options.needsAction ?? true, // 기본값: 조치 필요
      investigation_notes: options.investigationNotes,
      impact_analysis: options.impactAnalysis,
      priority: options.priority,
      reproduction_steps: options.reproductionSteps,
      resolution_type: options.resolutionType,
      assigned_ai: options.assignedAi,
    };

    return this.createIssue(issue);
  }

  /**
   * 태스크 실패 로그 (상세 분석 포함)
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
    // 에러 유형별 원인 분석 및 해결 방법 자동 생성
    const analysis = this.analyzeTaskError(error, options.ai);

    return this.log(`Task Failed: ${taskName.substring(0, 50)}`, {
      description: `Task "${taskName}" failed with error.\n\nSource: ${options.source || 'Unknown'}\nAI: ${options.ai || 'Unknown'}\nTask ID: ${options.taskId || 'N/A'}`,
      severity: 'high',
      category: 'general',
      reporter: options.ai || 'System',
      tags: ['task-failure', options.ai || 'unknown-ai', options.source || 'unknown-source'],
      errorMessage: error,
      affectedComponents: ['Task System', options.ai || 'AI'].filter(Boolean),
      // Enhanced fields
      rootCause: analysis.rootCause,
      suggestedResolution: analysis.suggestedResolution,
      resolutionSteps: analysis.resolutionSteps,
      needsAction: true,
      priority: analysis.priority,
      impactAnalysis: `Task execution interrupted. May affect dependent workflows using ${options.ai || 'AI'}.`,
      assignedAi: options.ai,
    });
  }

  /**
   * 태스크 에러 분석 헬퍼
   */
  private analyzeTaskError(
    error: string,
    ai?: string
  ): {
    rootCause: string;
    suggestedResolution: string;
    resolutionSteps: string[];
    priority: 'P1' | 'P2' | 'P3' | 'P4';
  } {
    const errorLower = error.toLowerCase();

    // Rate limit 관련
    if (
      errorLower.includes('rate limit') ||
      errorLower.includes('quota') ||
      errorLower.includes('429')
    ) {
      return {
        rootCause: `${ai || 'AI'} API rate limit exceeded. Too many requests sent in a short period.`,
        suggestedResolution:
          'Wait for rate limit cooldown period and retry. Consider using failover to alternative AI.',
        resolutionSteps: [
          `Wait for ${ai || 'AI'} rate limit cooldown (typically 1-10 minutes)`,
          'Check current rate limit status in NCO dashboard',
          'If urgent, failover to alternative AI provider',
          'Consider implementing request throttling',
        ],
        priority: 'P2',
      };
    }

    // 네트워크 관련
    if (
      errorLower.includes('network') ||
      errorLower.includes('timeout') ||
      errorLower.includes('connection')
    ) {
      return {
        rootCause: 'Network connectivity issue. Connection to AI service failed or timed out.',
        suggestedResolution:
          'Check network connection and AI service availability. Retry the request.',
        resolutionSteps: [
          'Verify network connectivity to AI service endpoint',
          'Check if AI service is experiencing outages',
          'Increase request timeout if needed',
          'Retry the task automatically',
        ],
        priority: 'P2',
      };
    }

    // 인증 관련
    if (
      errorLower.includes('auth') ||
      errorLower.includes('token') ||
      errorLower.includes('api key') ||
      errorLower.includes('unauthorized')
    ) {
      return {
        rootCause: 'Authentication failure. API key or token is invalid or expired.',
        suggestedResolution: 'Verify API credentials and update if necessary.',
        resolutionSteps: [
          'Check API key/token validity',
          'Regenerate API credentials if expired',
          'Update credentials in NCO configuration',
          'Restart AI daemon after credential update',
        ],
        priority: 'P1',
      };
    }

    // 모델/서비스 관련
    if (
      errorLower.includes('model') ||
      errorLower.includes('service unavailable') ||
      errorLower.includes('503')
    ) {
      return {
        rootCause: 'AI model or service temporarily unavailable.',
        suggestedResolution: 'Wait for service recovery or use alternative model/provider.',
        resolutionSteps: [
          'Check AI provider status page for outages',
          'Switch to backup model if available',
          'Queue task for automatic retry',
          'Notify team if prolonged outage',
        ],
        priority: 'P2',
      };
    }

    // 기본 분석
    return {
      rootCause: `Task execution failed due to: ${error.substring(0, 200)}`,
      suggestedResolution: 'Investigate error details and retry or escalate to development team.',
      resolutionSteps: [
        'Review full error stack trace in logs',
        'Check task input parameters for validity',
        'Verify AI service health status',
        'Retry task or create manual follow-up',
      ],
      priority: 'P3',
    };
  }

  /**
   * Rate Limit 로그 (상세 분석 포함)
   */
  async logRateLimit(
    ai: string,
    options: {
      retryAfter?: number;
      reason?: string;
    } = {}
  ): Promise<boolean> {
    const retryMinutes = options.retryAfter ? Math.ceil(options.retryAfter / 60) : 5;

    return this.log(`Rate Limit: ${ai}`, {
      description: `AI "${ai}" hit rate limit.\n\nRetry After: ${options.retryAfter ? `${options.retryAfter}s` : 'Unknown'}\nReason: ${options.reason || 'API quota exceeded'}`,
      severity: 'medium',
      category: 'rate_limit',
      reporter: 'Rate Limit Manager',
      tags: ['rate-limit', ai],
      errorMessage: options.reason,
      affectedComponents: [ai, 'Rate Limit System'],
      // Enhanced fields
      rootCause: `${ai} API rate limit exceeded. The daily/hourly/minute quota has been reached.`,
      suggestedResolution: `Wait ${retryMinutes} minutes before retrying. Use smart failover to route requests to alternative AI providers.`,
      resolutionSteps: [
        `Wait for cooldown period (${retryMinutes} minutes)`,
        'Smart failover will automatically route new requests to available AIs',
        'Check rate limit dashboard for current quota status',
        'Consider upgrading API tier if rate limits are frequently hit',
      ],
      needsAction: false, // Rate limits auto-resolve after cooldown
      priority: 'P3',
      impactAnalysis: `Requests to ${ai} will be temporarily blocked. Other AI providers can handle overflow via smart failover.`,
      resolutionType: 'workaround',
      assignedAi: ai,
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
   * Critical 이슈 로그 (상세 분석 포함)
   */
  async logCritical(
    title: string,
    error: string,
    options: {
      affectedComponents?: string[];
      reporter?: string;
      rootCause?: string;
      suggestedResolution?: string;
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
      // Enhanced fields
      rootCause: options.rootCause || `Critical system failure: ${error.substring(0, 200)}`,
      suggestedResolution:
        options.suggestedResolution ||
        'Immediate investigation required. Check system logs and restart affected services if necessary.',
      resolutionSteps: [
        'Check system health dashboard immediately',
        'Review error logs for affected components',
        'Identify root cause from stack traces',
        'Apply hotfix or rollback if critical',
        'Notify on-call team for immediate action',
      ],
      needsAction: true,
      priority: 'P1',
      impactAnalysis: `Critical failure affecting: ${options.affectedComponents?.join(', ') || 'System core'}. Immediate resolution required.`,
    });
  }

  /**
   * Daemon 관련 이슈 로그 (상세 분석 포함)
   */
  async logDaemonIssue(
    ai: string,
    issue: string,
    options: {
      severity?: IssueSeverity;
      crashed?: boolean;
    } = {}
  ): Promise<boolean> {
    const isCrash = options.crashed === true;

    return this.log(`Daemon ${isCrash ? 'Crashed' : 'Issue'}: ${ai}`, {
      description: `Daemon "${ai}" ${isCrash ? 'has crashed' : 'encountered an issue'}.\n\n${issue}`,
      severity: options.severity || (isCrash ? 'critical' : 'high'),
      category: 'daemon_crash',
      reporter: 'Daemon Monitor',
      tags: ['daemon', ai, isCrash ? 'crash' : 'issue'],
      errorMessage: issue,
      affectedComponents: [ai, 'Daemon System'],
      // Enhanced fields
      rootCause: isCrash
        ? `${ai} daemon process terminated unexpectedly. Possible causes: memory overflow, unhandled exception, or external termination.`
        : `${ai} daemon encountered operational issue: ${issue.substring(0, 150)}`,
      suggestedResolution: isCrash
        ? `Restart ${ai} daemon immediately. Check memory usage and error logs.`
        : `Investigate issue and restart daemon if necessary.`,
      resolutionSteps: isCrash
        ? [
            `Run: pm2 restart nco-${ai.toLowerCase()}`,
            `Check daemon logs: pm2 logs nco-${ai.toLowerCase()}`,
            'Verify system resources (memory, CPU)',
            'Review NCO health dashboard',
            'If recurring, investigate code or configuration issues',
          ]
        : [
            `Check ${ai} daemon status in NCO dashboard`,
            `Review recent activity logs for ${ai}`,
            'Verify API connectivity and credentials',
            'Restart daemon if issue persists',
          ],
      needsAction: isCrash,
      priority: isCrash ? 'P1' : 'P2',
      impactAnalysis: isCrash
        ? `${ai} is completely offline. All requests to ${ai} will fail until restart.`
        : `${ai} experiencing issues. Some requests may fail or be delayed.`,
      assignedAi: ai,
    });
  }

  /**
   * 네트워크 이슈 로그 (상세 분석 포함)
   */
  async logNetworkIssue(
    endpoint: string,
    error: string,
    options: {
      statusCode?: number;
      reporter?: string;
    } = {}
  ): Promise<boolean> {
    const statusCode = options.statusCode;
    const analysis = this.analyzeNetworkError(statusCode, endpoint, error);

    return this.log(`Network Error: ${endpoint.substring(0, 40)}`, {
      description: `Network request failed.\n\nEndpoint: ${endpoint}\nStatus: ${statusCode || 'N/A'}\nError: ${error}`,
      severity: statusCode === 429 ? 'medium' : 'high',
      category: 'network',
      reporter: options.reporter || 'Network Monitor',
      tags: ['network', `status-${statusCode || 'unknown'}`],
      errorMessage: error,
      affectedComponents: ['Network', 'API'],
      // Enhanced fields
      rootCause: analysis.rootCause,
      suggestedResolution: analysis.suggestedResolution,
      resolutionSteps: analysis.resolutionSteps,
      needsAction: analysis.needsAction,
      priority: analysis.priority,
      impactAnalysis: `API requests to ${endpoint} are failing. Dependent features may be unavailable.`,
    });
  }

  /**
   * 네트워크 에러 분석 헬퍼
   */
  private analyzeNetworkError(
    statusCode: number | undefined,
    endpoint: string,
    error: string
  ): {
    rootCause: string;
    suggestedResolution: string;
    resolutionSteps: string[];
    needsAction: boolean;
    priority: 'P1' | 'P2' | 'P3' | 'P4';
  } {
    // Status code based analysis
    if (statusCode === 429) {
      return {
        rootCause: 'API rate limit exceeded (HTTP 429)',
        suggestedResolution: 'Wait for rate limit reset and implement request throttling.',
        resolutionSteps: [
          'Wait for rate limit cooldown (check Retry-After header)',
          'Implement exponential backoff for retries',
          'Consider request caching',
          'Review API usage patterns',
        ],
        needsAction: false,
        priority: 'P3',
      };
    }

    if (statusCode === 401 || statusCode === 403) {
      return {
        rootCause: `Authentication/Authorization failed (HTTP ${statusCode})`,
        suggestedResolution: 'Verify API credentials and permissions.',
        resolutionSteps: [
          'Check API key/token validity',
          'Verify required permissions are granted',
          'Regenerate credentials if expired',
          'Update NCO configuration with new credentials',
        ],
        needsAction: true,
        priority: 'P1',
      };
    }

    if (statusCode === 500 || statusCode === 502 || statusCode === 503) {
      return {
        rootCause: `Server-side error (HTTP ${statusCode})`,
        suggestedResolution:
          'Server is experiencing issues. Wait for recovery or use alternative endpoint.',
        resolutionSteps: [
          'Check service status page',
          'Wait for service recovery',
          'Use failover endpoint if available',
          'Contact support if outage persists',
        ],
        needsAction: false,
        priority: 'P2',
      };
    }

    if (statusCode === 404) {
      return {
        rootCause: 'Endpoint not found (HTTP 404)',
        suggestedResolution: 'Verify endpoint URL and API version.',
        resolutionSteps: [
          'Check endpoint URL for typos',
          'Verify API version is correct',
          'Check API documentation for changes',
          'Update endpoint configuration if needed',
        ],
        needsAction: true,
        priority: 'P2',
      };
    }

    // Connection errors
    if (error.toLowerCase().includes('timeout')) {
      return {
        rootCause: 'Request timed out. Server may be slow or unreachable.',
        suggestedResolution: 'Increase timeout or check network connectivity.',
        resolutionSteps: [
          'Verify network connectivity',
          'Increase request timeout setting',
          'Check server load and response times',
          'Retry with exponential backoff',
        ],
        needsAction: false,
        priority: 'P2',
      };
    }

    // Default
    return {
      rootCause: `Network request failed: ${error.substring(0, 150)}`,
      suggestedResolution: 'Check network connectivity and endpoint availability.',
      resolutionSteps: [
        'Verify internet connectivity',
        'Check if endpoint is reachable',
        'Review request parameters',
        'Retry the request',
      ],
      needsAction: true,
      priority: 'P2',
    };
  }

  /**
   * Security 취약점 수정 실패 로그 (상세 분석 포함)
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
      tags: [
        'security',
        'fix-failure',
        options.severity || 'unknown',
        options.category || 'unknown',
      ],
      errorMessage: error,
      affectedComponents: ['Security System', 'Vulnerability Fix', options.ai || 'AI'].filter(
        Boolean
      ),
      // Enhanced fields
      rootCause: `Security vulnerability fix failed at stage: ${options.stage || 'unknown'}. ${error.substring(0, 150)}`,
      suggestedResolution:
        options.severity === 'critical'
          ? 'Critical security issue. Manual fix required immediately. Review code and apply security patch.'
          : 'Review security finding and apply manual fix or retry with different AI.',
      resolutionSteps: [
        `Review security finding at ${options.location || 'unknown location'}`,
        'Analyze the fix error and root cause',
        'Apply manual security patch if auto-fix failed',
        'Run security scan after fix to verify',
        'Update security policy if needed',
      ],
      needsAction: true,
      priority: options.severity === 'critical' ? 'P1' : options.severity === 'high' ? 'P1' : 'P2',
      impactAnalysis: `Security vulnerability "${findingTitle}" remains unfixed at ${options.location}. Risk level: ${options.severity?.toUpperCase()}.`,
      assignedAi: options.ai,
    });
  }

  /**
   * Security 스캔 실패 로그 (상세 분석 포함)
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
      // Enhanced fields
      rootCause: `Security scan of type "${scanType}" failed for target: ${options.target || 'unknown'}. ${error.substring(0, 150)}`,
      suggestedResolution:
        'Retry security scan. Check scanner configuration and target accessibility.',
      resolutionSteps: [
        'Verify target path/URL is accessible',
        'Check security scanner configuration',
        'Review scanner logs for detailed errors',
        'Retry scan with verbose logging',
        'If persistent, check for scanner updates',
      ],
      needsAction: true,
      priority: 'P2',
      impactAnalysis: `Security scan incomplete. Potential vulnerabilities in ${options.target || 'target'} may be undetected.`,
      assignedAi: options.ai,
    });
  }

  /**
   * AI 협업 실패 로그 (상세 분석 포함)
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
    const participants = options.participants || [];

    return this.log(`AI Collaboration Failed: ${mode}`, {
      description: `AI 협업 모드 실패\n\nMode: ${mode}\nParticipants: ${participants.join(', ') || 'N/A'}\nTask ID: ${options.taskId || 'N/A'}\nStage: ${options.stage || 'N/A'}\n\nError: ${error}`,
      severity: 'high',
      category: 'general',
      reporter: 'AI Collaboration Engine',
      tags: ['ai-collaboration', mode, 'failure'],
      errorMessage: error,
      affectedComponents: ['AI Collaboration', ...participants],
      // Enhanced fields
      rootCause: `AI collaboration in "${mode}" mode failed at stage: ${options.stage || 'initialization'}. Possible causes: AI unavailability, communication timeout, or consensus failure.`,
      suggestedResolution:
        'Check participating AI status and retry collaboration. Consider reducing participants or using alternative mode.',
      resolutionSteps: [
        `Check health status of participating AIs: ${participants.join(', ')}`,
        'Verify all AIs have available capacity',
        'Review collaboration timeout settings',
        `Retry ${mode} mode with fewer participants if needed`,
        'Consider fallback to individual AI mode',
      ],
      needsAction: true,
      priority: 'P2',
      impactAnalysis: `Multi-AI collaboration task incomplete. ${participants.length} AIs affected. May need to retry or use alternative approach.`,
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
      // [REMOVED] console.error('[IssueLogger] Error fetching issues:', error);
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
        // [REMOVED] console.error('[IssueLogger] Failed to clear issues');
        return false;
      }
      // [REMOVED] console.log('[IssueLogger] All issues cleared');
      return true;
    } catch (error) {
      // [REMOVED] console.error('[IssueLogger] Error clearing issues:', error);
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

  updateConfig: (config: Partial<IssueLoggerConfig>) => getIssueLogger().updateConfig(config),
};

export { IssueLogger };

// Compatibility alias
export type IssueEntry = Issue;
export default issueLogger;
