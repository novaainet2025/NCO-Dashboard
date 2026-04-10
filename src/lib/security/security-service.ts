/**
import { Save } from 'lucide-react';

 * Security Service - Main Orchestrator
 * Singleton service managing all security operations
 */

import { nanoid } from 'nanoid';
import type {
  SecurityState,
  SecurityConfig,
  SecurityScan,
  ScanType,
  ScanSummary,
  VulnerabilityFinding,
  SecurityAlert,
  SecurityWorkflow,
  SecurityEvent,
  SecurityEventHandler,
  VulnerabilityCategory,
  ScanTarget,
  AITeamMemberStatus,
} from './types';
import { ThreatDetector, getThreatDetector, calculateSecurityScore } from './threat-detector';
import { SECURITY_CHECKLIST } from './vulnerability-patterns';
import { type AIProvider, ALL_AI_PROVIDERS } from '@/types/ai-provider';

// =======================
// Default Configuration
// =======================

const DEFAULT_CONFIG: SecurityConfig = {
  enabled: true,
  scanInterval: 0, // Manual only
  defaultScanType: 'full',
  enabledCategories: [
    'web-security',
    'authentication',
    'network',
    'ssl-tls',
    'database',
    'traffic',
    'configuration',
    'dependencies',
  ],
  targets: [],
  autoFix: {
    enabled: true,
    autoApprove: ['info', 'low', 'medium'],
    requireApproval: ['high', 'critical'],
    requireConsensus: ['critical'],
    gitBackupEnabled: true,
    gitBackupBranch: 'security-backup',
    maxAutoFixesPerHour: 10,
  },
  aiTeam: {
    roles: [],
    consensusThreshold: 0.6,
    delegationConfig: {
      maxDelegations: 2,
      delegationTimeout: 120000,
      fallbackChain: ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api' && p !== 'ollama' && p !== 'cursor-agent') as AIProvider[],
    },
  },
  notifications: {
    enabled: true,
    channels: ['toast', 'console'],
    minSeverity: 'medium',
    notifyOnScanComplete: true,
    notifyOnFixComplete: true,
  },
  retentionDays: 90,
  maxConcurrentScans: 1,
  scanTimeout: 300000,
};

const DEFAULT_STATE: SecurityState = {
  isInitialized: false,
  isRunning: false,
  currentScan: null,
  lastScan: null,
  activeAlerts: [],
  activeWorkflows: [],
  securityScore: 100,
  scoreHistory: [],
  aiTeamStatus: {} as Record<AIProvider, AITeamMemberStatus>,
  recentFindings: [],
  stats: {
    totalScans: 0,
    totalFindings: 0,
    totalFixed: 0,
    lastScanTime: null,
  },
};

// =======================
// Security Service Class
// =======================

export class SecurityService {
  private static instance: SecurityService | null = null;

  private state: SecurityState = { ...DEFAULT_STATE };
  private config: SecurityConfig = { ...DEFAULT_CONFIG };
  private detector: ThreatDetector;
  private eventHandlers: Set<SecurityEventHandler> = new Set();
  private scanHistory: SecurityScan[] = [];
  private findingsHistory: VulnerabilityFinding[] = [];

  private constructor() {
    this.detector = getThreatDetector();
    this.initialize();
  }

  static getInstance(): SecurityService {
    if (!SecurityService.instance) {
      SecurityService.instance = new SecurityService();
    }
    return SecurityService.instance;
  }

  // =======================
  // Initialization
  // =======================

  private async initialize(): Promise<void> {
    try {
      // Load configuration from storage
      await this.loadConfig();

      // Initialize AI team status
      this.initializeAITeamStatus();

      // Load scan history
      await this.loadHistory();

      this.state.isInitialized = true;
      this.emit({
        type: 'config-updated',
        timestamp: Date.now(),
        data: this.config,
      });

      // [REMOVED] console.log('[SecurityService] Initialized successfully');
    } catch (error) {
      // [REMOVED] console.error('[SecurityService] Initialization error:', error);
    }
  }

  private async loadConfig(): Promise<void> {
    try {
      const response = await fetch('/api/security/config');
      if (response.ok) {
        const data = await response.json();
        this.config = { ...DEFAULT_CONFIG, ...data };
      }
    } catch (error) {
      // [REMOVED] console.warn('[SecurityService] Could not load config, using defaults');
    }
  }

  private async loadHistory(): Promise<void> {
    try {
      // Load scan history from localStorage
      const scanHistoryStr = localStorage.getItem('nco_security_scan_history');
      if (scanHistoryStr) {
        this.scanHistory = JSON.parse(scanHistoryStr).slice(0, 50);
        if (this.scanHistory.length > 0) {
          this.state.lastScan = this.scanHistory[0];
        }
      }

      // PRIORITY: Load findings from API first (server is source of truth)
      try {
        const response = await fetch('/api/security/findings');
        if (response.ok) {
          const data = await response.json();
          if (data.findings && Array.isArray(data.findings)) {
            // ★ 모든 findings 로드 (제한 없음) - API 데이터가 source of truth
            this.findingsHistory = data.findings;
            this.state.recentFindings = this.findingsHistory.slice(0, 20);
            // [REMOVED] console.log('[SecurityService] Loaded findings from API:', data.findings.length);
          }
        }
      } catch (apiError) {
        // [REMOVED] console.warn('[SecurityService] Could not load findings from API, falling back to localStorage');
        // Fallback to localStorage if API fails
        const findingsStr = localStorage.getItem('nco_security_findings');
        if (findingsStr) {
          this.findingsHistory = JSON.parse(findingsStr);
          this.state.recentFindings = this.findingsHistory.slice(0, 20);
        }
      }

      // Load score history
      const scoreHistoryStr = localStorage.getItem('nco_security_score_history');
      if (scoreHistoryStr) {
        this.state.scoreHistory = JSON.parse(scoreHistoryStr).slice(0, 100);
      }

      // Calculate current score based on open findings
      const openFindings = this.findingsHistory.filter((f) => f.status === 'open');
      this.state.securityScore = calculateSecurityScore(openFindings);

      // Load stats
      const statsStr = localStorage.getItem('nco_security_stats');
      if (statsStr) {
        this.state.stats = JSON.parse(statsStr);
      }

      // Update stats with current findings
      this.state.stats.totalFindings = this.findingsHistory.length;
      this.state.stats.totalFixed = this.findingsHistory.filter((f) => f.status === 'fixed').length;
    } catch (error) {
      // [REMOVED] console.warn('[SecurityService] Could not load history:', error);
    }
  }

  private initializeAITeamStatus(): void {
    const providers: AIProvider[] = ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api');
    for (const provider of providers) {
      this.state.aiTeamStatus[provider] = 'standby';
    }
  }

  // =======================
  // Public API - State
  // =======================

  getState(): SecurityState {
    return { ...this.state };
  }

  getConfig(): SecurityConfig {
    return { ...this.config };
  }

  async updateConfig(updates: Partial<SecurityConfig>): Promise<void> {
    this.config = { ...this.config, ...updates };

    try {
      await fetch('/api/security/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.config),
      });
    } catch (error) {
      // [REMOVED] console.error('[SecurityService] Failed to save config:', error);
    }

    this.emit({
      type: 'config-updated',
      timestamp: Date.now(),
      data: this.config,
    });
  }

  // =======================
  // Public API - Scanning
  // =======================

  async startScan(
    type: ScanType = this.config.defaultScanType,
    options?: {
      categories?: VulnerabilityCategory[];
      targets?: string[];
      checkIds?: string[];
    }
  ): Promise<SecurityScan> {
    if (this.state.currentScan) {
      throw new Error('A scan is already in progress');
    }

    const scan: SecurityScan = {
      id: `scan-${nanoid(8)}`,
      type,
      categories: options?.categories || this.config.enabledCategories,
      targets: options?.targets || this.config.targets.map((t) => t.id),
      status: 'scanning',
      startedAt: Date.now(),
      initiatedBy: 'user',
      progress: 0,
      findings: [],
      summary: {
        totalChecks: 0,
        completedChecks: 0,
        findings: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
        duration: 0,
        securityScore: 100,
      },
    };

    this.state.currentScan = scan;
    this.state.isRunning = true;

    this.emit({ type: 'scan-started', timestamp: Date.now(), data: scan });

    try {
      // ★★★ 백엔드 API를 통해 스캔 실행 (findings.json과 동기화) ★★★
      const response = await fetch('/api/security/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          includeNVD: type === 'full', // Full scan includes NVD search
          categories: options?.categories,
        }),
      });

      if (!response.ok) {
        throw new Error(`Scan API failed: ${response.statusText}`);
      }

      const result = await response.json();
      const apiScan = result.scan;

      // API에서 반환된 스캔 결과로 업데이트
      scan.id = apiScan.id;
      scan.findings = apiScan.findings || [];
      scan.status = 'completed';
      scan.completedAt = apiScan.completedAt || Date.now();
      scan.progress = 100;

      // Calculate summary from API findings
      scan.summary = this.calculateScanSummary(scan);

      // Update state
      this.state.currentScan = null;
      this.state.lastScan = scan;
      this.state.isRunning = false;
      this.state.securityScore = scan.summary.securityScore;

      // ★★★ 서버에서 최신 findings 다시 로드 ★★★
      await this.refreshFindings();

      this.emit({ type: 'scan-completed', timestamp: Date.now(), data: scan });

      return scan;
    } catch (error) {
      scan.status = 'failed';
      scan.error = error instanceof Error ? error.message : 'Unknown error';
      scan.completedAt = Date.now();

      this.state.currentScan = null;
      this.state.isRunning = false;

      this.emit({ type: 'scan-failed', timestamp: Date.now(), data: scan });

      throw error;
    }
  }

  stopScan(): void {
    if (this.state.currentScan) {
      this.detector.stopScan();

      this.state.currentScan.status = 'paused';
      this.state.currentScan = null;
      this.state.isRunning = false;

      this.emit({
        type: 'scan-completed',
        timestamp: Date.now(),
        data: { stopped: true },
      });
    }
  }

  getScanHistory(): SecurityScan[] {
    return [...this.scanHistory];
  }

  getScanById(scanId: string): SecurityScan | undefined {
    if (this.state.currentScan?.id === scanId) {
      return this.state.currentScan;
    }
    return this.scanHistory.find((s) => s.id === scanId);
  }

  // =======================
  // Public API - Findings
  // =======================

  getFindings(filters?: {
    status?: string;
    severity?: string;
    category?: string;
  }): VulnerabilityFinding[] {
    let findings = [...this.findingsHistory];

    if (filters?.status) {
      findings = findings.filter((f) => f.status === filters.status);
    }
    if (filters?.severity) {
      findings = findings.filter((f) => f.severity === filters.severity);
    }
    if (filters?.category) {
      findings = findings.filter((f) => f.category === filters.category);
    }

    return findings;
  }

  getFindingById(findingId: string): VulnerabilityFinding | undefined {
    return this.findingsHistory.find((f) => f.id === findingId);
  }

  async updateFindingStatus(
    findingId: string,
    status: VulnerabilityFinding['status']
  ): Promise<void> {
    const finding = this.findingsHistory.find((f) => f.id === findingId);
    if (finding) {
      finding.status = status;

      // Sync with API
      try {
        await fetch(`/api/security/apply-fix`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ findingId, fix: status }),
        });
      } catch (error) {
        // [REMOVED] console.warn('[SecurityService] Could not sync finding status to API:', error);
      }

      this.saveFindings();
      this.recalculateScore();
      this.emit({
        type: 'finding-updated',
        timestamp: Date.now(),
        data: finding,
      });
    }
  }

  /**
   * Refresh findings from API (call this to sync with server state)
   */
  async refreshFindings(): Promise<void> {
    try {
      const response = await fetch('/api/security/findings');
      if (response.ok) {
        const data = await response.json();
        if (data.findings && Array.isArray(data.findings)) {
          // ★ 모든 findings 로드 (제한 없음) - API 데이터가 source of truth
          this.findingsHistory = data.findings;
          this.state.recentFindings = this.findingsHistory.slice(0, 20);

          // Update stats
          this.state.stats.totalFindings = this.findingsHistory.length;
          this.state.stats.totalFixed = this.findingsHistory.filter(
            (f) => f.status === 'fixed'
          ).length;

          // Recalculate score
          this.recalculateScore();

          // Emit event to update UI
          this.emit({
            type: 'findings-refreshed',
            timestamp: Date.now(),
            data: this.findingsHistory,
          });

          // [REMOVED] console.log('[SecurityService] Refreshed findings from API:', data.findings.length);
        }
      }
    } catch (error) {
      // [REMOVED] console.error('[SecurityService] Failed to refresh findings:', error);
    }
  }

  // =======================
  // Public API - Alerts
  // =======================

  getAlerts(): SecurityAlert[] {
    return [...this.state.activeAlerts];
  }

  getAlertById(alertId: string): SecurityAlert | undefined {
    return this.state.activeAlerts.find((a) => a.id === alertId);
  }

  async acknowledgeAlert(alertId: string, acknowledgedBy: string): Promise<void> {
    const alert = this.state.activeAlerts.find((a) => a.id === alertId);
    if (alert) {
      alert.status = 'acknowledged';
      alert.acknowledgedAt = Date.now();
      alert.acknowledgedBy = acknowledgedBy;

      this.emit({ type: 'alert-updated', timestamp: Date.now(), data: alert });
    }
  }

  async resolveAlert(alertId: string, resolvedBy: string): Promise<void> {
    const alert = this.state.activeAlerts.find((a) => a.id === alertId);
    if (alert) {
      alert.status = 'resolved';
      alert.resolvedAt = Date.now();
      alert.resolvedBy = resolvedBy;

      // Remove from active alerts
      this.state.activeAlerts = this.state.activeAlerts.filter((a) => a.id !== alertId);

      this.emit({ type: 'alert-updated', timestamp: Date.now(), data: alert });
    }
  }

  // =======================
  // Public API - Workflows
  // =======================

  getActiveWorkflows(): SecurityWorkflow[] {
    return [...this.state.activeWorkflows];
  }

  getWorkflowById(workflowId: string): SecurityWorkflow | undefined {
    return this.state.activeWorkflows.find((w) => w.id === workflowId);
  }

  // =======================
  // Public API - AI Team
  // =======================

  getAITeamStatus(): Record<AIProvider, AITeamMemberStatus> {
    return { ...this.state.aiTeamStatus };
  }

  updateAIStatus(provider: AIProvider, status: AITeamMemberStatus): void {
    this.state.aiTeamStatus[provider] = status;
    this.emit({
      type: 'ai-task-started',
      timestamp: Date.now(),
      data: { provider, status },
    });
  }

  // =======================
  // Public API - Events
  // =======================

  subscribe(handler: SecurityEventHandler): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  // =======================
  // Private Methods
  // =======================

  private emit(event: SecurityEvent): void {
    for (const handler of this.eventHandlers) {
      try {
        handler(event);
      } catch (error) {
        // [REMOVED] console.error('[SecurityService] Event handler error:', error);
      }
    }
  }

  private calculateScanSummary(scan: SecurityScan): ScanSummary {
    const findings = scan.findings;

    const summary: ScanSummary = {
      totalChecks: scan.summary.totalChecks || SECURITY_CHECKLIST.length,
      completedChecks: scan.summary.completedChecks || SECURITY_CHECKLIST.length,
      findings: {
        critical: findings.filter((f) => f.severity === 'critical').length,
        high: findings.filter((f) => f.severity === 'high').length,
        medium: findings.filter((f) => f.severity === 'medium').length,
        low: findings.filter((f) => f.severity === 'low').length,
        info: findings.filter((f) => f.severity === 'info').length,
      },
      duration: (scan.completedAt || Date.now()) - scan.startedAt,
      securityScore: calculateSecurityScore(findings),
    };

    return summary;
  }

  private updateHistory(scan: SecurityScan, findings: VulnerabilityFinding[]): void {
    // Add scan to history
    this.scanHistory.unshift(scan);
    if (this.scanHistory.length > 50) {
      this.scanHistory = this.scanHistory.slice(0, 50);
    }

    // Add findings to history (avoid duplicates by ID)
    // Since we now use deterministic IDs, same check+target = same ID
    for (const finding of findings) {
      const existingIndex = this.findingsHistory.findIndex((f) => f.id === finding.id);

      if (existingIndex >= 0) {
        // Preserve existing status (don't reset fixed findings to open)
        const existingFinding = this.findingsHistory[existingIndex];
        if (existingFinding.status !== 'fixed') {
          // Update finding but preserve status
          this.findingsHistory[existingIndex] = {
            ...finding,
            status: existingFinding.status,
            fixAttempts: existingFinding.fixAttempts,
            fixedBy: existingFinding.fixedBy,
            fixedAt: existingFinding.fixedAt,
          };
        }
        // If already fixed, don't overwrite
      } else {
        // Add new finding
        this.findingsHistory.unshift(finding);
      }
    }

    // ★ 제한 없음 - API 데이터가 source of truth
    // 필요 시 UI에서 페이지네이션으로 처리

    // Update recent findings
    this.state.recentFindings = this.findingsHistory.slice(0, 20);

    // Update score history
    this.state.scoreHistory.unshift({
      timestamp: Date.now(),
      score: scan.summary.securityScore,
    });
    if (this.state.scoreHistory.length > 100) {
      this.state.scoreHistory = this.state.scoreHistory.slice(0, 100);
    }

    // Update stats
    this.state.stats.totalScans++;
    this.state.stats.totalFindings += findings.length;
    this.state.stats.lastScanTime = scan.completedAt || Date.now();

    // Save to localStorage
    this.saveHistory();
  }

  private saveHistory(): void {
    try {
      localStorage.setItem('nco_security_scan_history', JSON.stringify(this.scanHistory));
      localStorage.setItem('nco_security_findings', JSON.stringify(this.findingsHistory));
      localStorage.setItem('nco_security_score_history', JSON.stringify(this.state.scoreHistory));
      localStorage.setItem('nco_security_stats', JSON.stringify(this.state.stats));
    } catch (error) {
      // [REMOVED] console.error('[SecurityService] Failed to save history:', error);
    }
  }

  private saveFindings(): void {
    try {
      localStorage.setItem('nco_security_findings', JSON.stringify(this.findingsHistory));
    } catch (error) {
      // [REMOVED] console.error('[SecurityService] Failed to save findings:', error);
    }
  }

  private recalculateScore(): void {
    const openFindings = this.findingsHistory.filter((f) => f.status === 'open');
    this.state.securityScore = calculateSecurityScore(openFindings);
  }

  private createAlertsForFindings(findings: VulnerabilityFinding[]): void {
    for (const finding of findings) {
      // Only create alerts for medium severity and above
      if (['medium', 'high', 'critical'].includes(finding.severity)) {
        const alert: SecurityAlert = {
          id: `alert-${nanoid(8)}`,
          type: 'vulnerability-detected',
          severity: finding.severity,
          title: `${finding.title} Detected`,
          description: finding.description,
          source: 'scanner',
          status: 'new',
          findingId: finding.id,
          createdAt: Date.now(),
          actions: [
            {
              id: 'ack',
              label: 'Acknowledge',
              type: 'acknowledge',
              handler: 'acknowledgeAlert',
            },
            {
              id: 'fix',
              label: 'Start Fix',
              type: 'start-workflow',
              handler: 'startWorkflow',
            },
            {
              id: 'dismiss',
              label: 'Dismiss',
              type: 'dismiss',
              handler: 'dismissAlert',
            },
          ],
        };

        this.state.activeAlerts.push(alert);
        this.emit({
          type: 'alert-created',
          timestamp: Date.now(),
          data: alert,
        });
      }
    }
  }
}

// =======================
// Singleton Export
// =======================

export function getSecurityService(): SecurityService {
  return SecurityService.getInstance();
}
