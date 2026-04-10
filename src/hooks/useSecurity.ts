/**
import { Scan, Workflow } from 'lucide-react';

 * Security Hooks
 * React hooks for the ASOC (AI-Based Security Operations Center)
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getSecurityService,
  getAlertEngine,
  getSecurityWorkflowEngine,
  getSecurityReporter,
  getAISecurityTeam,
  type SecurityState,
  type SecurityConfig,
  type SecurityScan,
  type ScanType,
  type VulnerabilityFinding,
  type SecurityAlert,
  type SecurityWorkflow,
  type SecurityReport,
  type SecurityEvent,
  type VulnerabilityCategory,
  type AITeamMemberStatus,
} from '@/lib/security';
import type { AIProvider } from '@/lib/nco-client';

// =======================
// Main Security Hook
// =======================

export interface UseSecurityReturn {
  // State
  state: SecurityState;
  config: SecurityConfig;
  isLoading: boolean;
  error: string | null;

  // Scan operations
  startScan: (type?: ScanType, options?: { categories?: VulnerabilityCategory[] }) => Promise<SecurityScan>;
  stopScan: () => void;

  // Config operations
  updateConfig: (updates: Partial<SecurityConfig>) => Promise<void>;

  // Refresh
  refresh: () => void;
}

export function useSecurity(): UseSecurityReturn {
  const [state, setState] = useState<SecurityState>({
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
  });
  const [config, setConfig] = useState<SecurityConfig>({} as SecurityConfig);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const serviceRef = useRef(getSecurityService());

  useEffect(() => {
    const service = serviceRef.current;

    // Initial load
    setState(service.getState());
    setConfig(service.getConfig());
    setIsLoading(false);

    // Subscribe to events
    const unsubscribe = service.subscribe((event: SecurityEvent) => {
      setState(service.getState());

      if (event.type === 'config-updated') {
        setConfig(service.getConfig());
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const startScan = useCallback(async (
    type: ScanType = 'full',
    options?: { categories?: VulnerabilityCategory[] }
  ) => {
    setError(null);
    try {
      const scan = await serviceRef.current.startScan(type, options);
      return scan;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Scan failed';
      setError(message);
      throw err;
    }
  }, []);

  const stopScan = useCallback(() => {
    serviceRef.current.stopScan();
  }, []);

  const updateConfig = useCallback(async (updates: Partial<SecurityConfig>) => {
    try {
      await serviceRef.current.updateConfig(updates);
      setConfig(serviceRef.current.getConfig());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Config update failed';
      setError(message);
      throw err;
    }
  }, []);

  const refresh = useCallback(() => {
    setState(serviceRef.current.getState());
    setConfig(serviceRef.current.getConfig());
  }, []);

  return {
    state,
    config,
    isLoading,
    error,
    startScan,
    stopScan,
    updateConfig,
    refresh,
  };
}

// =======================
// Alerts Hook
// =======================

export interface UseSecurityAlertsReturn {
  alerts: SecurityAlert[];
  activeCount: number;
  criticalCount: number;
  highCount: number;
  acknowledgeAlert: (alertId: string) => void;
  resolveAlert: (alertId: string) => void;
  dismissAlert: (alertId: string) => void;
}

export function useSecurityAlerts(): UseSecurityAlertsReturn {
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);

  useEffect(() => {
    const alertEngine = getAlertEngine();

    setAlerts(alertEngine.getActiveAlerts());

    const unsubscribe = alertEngine.subscribe((alert) => {
      setAlerts(alertEngine.getActiveAlerts());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const acknowledgeAlert = useCallback((alertId: string) => {
    getAlertEngine().acknowledgeAlert(alertId, 'user');
  }, []);

  const resolveAlert = useCallback((alertId: string) => {
    getAlertEngine().resolveAlert(alertId, 'user');
  }, []);

  const dismissAlert = useCallback((alertId: string) => {
    getAlertEngine().dismissAlert(alertId);
  }, []);

  return {
    alerts,
    activeCount: alerts.length,
    criticalCount: alerts.filter((a) => a.severity === 'critical').length,
    highCount: alerts.filter((a) => a.severity === 'high').length,
    acknowledgeAlert,
    resolveAlert,
    dismissAlert,
  };
}

// =======================
// Scan Hook
// =======================

export interface UseSecurityScanReturn {
  currentScan: SecurityScan | null;
  lastScan: SecurityScan | null;
  scanHistory: SecurityScan[];
  isScanning: boolean;
  progress: number;
  startScan: (type?: ScanType) => Promise<void>;
  stopScan: () => void;
}

export function useSecurityScan(): UseSecurityScanReturn {
  const [currentScan, setCurrentScan] = useState<SecurityScan | null>(null);
  const [lastScan, setLastScan] = useState<SecurityScan | null>(null);
  const [scanHistory, setScanHistory] = useState<SecurityScan[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const service = getSecurityService();

    const updateState = () => {
      const state = service.getState();
      setCurrentScan(state.currentScan);
      setLastScan(state.lastScan);
      setIsScanning(state.isRunning);
      setProgress(state.currentScan?.progress || 0);
      setScanHistory(service.getScanHistory());
    };

    updateState();

    const unsubscribe = service.subscribe((event) => {
      updateState();
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const startScan = useCallback(async (type: ScanType = 'full') => {
    await getSecurityService().startScan(type);
  }, []);

  const stopScan = useCallback(() => {
    getSecurityService().stopScan();
  }, []);

  return {
    currentScan,
    lastScan,
    scanHistory,
    isScanning,
    progress,
    startScan,
    stopScan,
  };
}

// =======================
// AI Team Hook
// =======================

export interface UseSecurityTeamReturn {
  teamStatus: Record<AIProvider, AITeamMemberStatus>;
  roles: {
    provider: AIProvider;
    role: string;
    name: string;
    status: AITeamMemberStatus;
  }[];
  isAnyBusy: boolean;
  getProviderStatus: (provider: AIProvider) => AITeamMemberStatus;
}

export function useSecurityTeam(): UseSecurityTeamReturn {
  const [teamStatus, setTeamStatus] = useState<Record<AIProvider, AITeamMemberStatus>>(
    {} as Record<AIProvider, AITeamMemberStatus>
  );
  const [roles, setRoles] = useState<UseSecurityTeamReturn['roles']>([]);

  useEffect(() => {
    const team = getAISecurityTeam();

    const updateStatus = () => {
      setTeamStatus(team.getTeamStatus());
      setRoles(
        team.getRoles().map((r) => ({
          provider: r.provider,
          role: r.role,
          name: r.name,
          status: r.status,
        }))
      );
    };

    updateStatus();

    const unsubscribe = team.onStatusChange((status) => {
      setTeamStatus(status);
      updateStatus();
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const getProviderStatus = useCallback(
    (provider: AIProvider) => teamStatus[provider] || 'offline',
    [teamStatus]
  );

  return {
    teamStatus,
    roles,
    isAnyBusy: Object.values(teamStatus).some((s) => s === 'busy'),
    getProviderStatus,
  };
}

// =======================
// Reports Hook
// =======================

export interface UseSecurityReportsReturn {
  reports: SecurityReport[];
  isGenerating: boolean;
  generateDailyReport: () => Promise<SecurityReport>;
  generateWeeklyReport: () => Promise<SecurityReport>;
  generateIncidentReport: (findingId: string) => Promise<SecurityReport>;
  exportToMarkdown: (report: SecurityReport) => string;
  exportToJSON: (report: SecurityReport) => string;
}

export function useSecurityReports(): UseSecurityReportsReturn {
  const [reports, setReports] = useState<SecurityReport[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const reporter = getSecurityReporter();
    setReports(reporter.getReportHistory());
  }, []);

  const generateDailyReport = useCallback(async () => {
    setIsGenerating(true);
    try {
      const reporter = getSecurityReporter();
      const report = await reporter.generateDailyReport();
      setReports(reporter.getReportHistory());
      return report;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const generateWeeklyReport = useCallback(async () => {
    setIsGenerating(true);
    try {
      const reporter = getSecurityReporter();
      const report = await reporter.generateWeeklyReport();
      setReports(reporter.getReportHistory());
      return report;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const generateIncidentReport = useCallback(async (findingId: string) => {
    setIsGenerating(true);
    try {
      const reporter = getSecurityReporter();
      const report = await reporter.generateIncidentReport(findingId);
      setReports(reporter.getReportHistory());
      return report;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const exportToMarkdown = useCallback((report: SecurityReport) => {
    return getSecurityReporter().exportToMarkdown(report);
  }, []);

  const exportToJSON = useCallback((report: SecurityReport) => {
    return getSecurityReporter().exportToJSON(report);
  }, []);

  return {
    reports,
    isGenerating,
    generateDailyReport,
    generateWeeklyReport,
    generateIncidentReport,
    exportToMarkdown,
    exportToJSON,
  };
}

// =======================
// Workflow Hook
// =======================

export interface UseSecurityWorkflowReturn {
  activeWorkflows: SecurityWorkflow[];
  completedWorkflows: SecurityWorkflow[];
  startWorkflow: (finding: VulnerabilityFinding) => Promise<SecurityWorkflow>;
  approveWorkflow: (workflowId: string, findingId?: string) => Promise<void>;
  rejectWorkflow: (workflowId: string, reason?: string) => Promise<void>;
  cancelWorkflow: (workflowId: string) => Promise<void>;
}

export function useSecurityWorkflow(): UseSecurityWorkflowReturn {
  const [activeWorkflows, setActiveWorkflows] = useState<SecurityWorkflow[]>([]);
  const [completedWorkflows, setCompletedWorkflows] = useState<SecurityWorkflow[]>([]);

  useEffect(() => {
    const engine = getSecurityWorkflowEngine();

    const updateWorkflows = () => {
      setActiveWorkflows(engine.getActiveWorkflows());
      setCompletedWorkflows(engine.getCompletedWorkflows());
    };

    updateWorkflows();

    const unsubscribe = engine.onWorkflowUpdate(() => {
      updateWorkflows();
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const startWorkflow = useCallback(async (finding: VulnerabilityFinding) => {
    const engine = getSecurityWorkflowEngine();
    return engine.startWorkflow(finding);
  }, []);

  const approveWorkflow = useCallback(async (workflowId: string, findingId?: string) => {
    // API 호출로 백엔드(Vite Plugin)의 findings DB 업데이트
    try {
      const response = await fetch('/api/security/workflow-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowId, findingId, approvedBy: 'user' }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        // [REMOVED] console.error('[useSecurity] Workflow approve failed:', response.status, errorText);
        throw new Error(`Approve failed: ${response.statusText}`);
      }

      const result = await response.json();
      // [REMOVED] console.log('[useSecurity] Workflow approved via API:', result);

      // 프론트엔드 상태도 동기화
      const engine = getSecurityWorkflowEngine();
      await engine.approveWorkflow(workflowId, 'user');
    } catch (error) {
      // [REMOVED] console.error('[useSecurity] Failed to approve workflow:', error);
      throw error;
    }
  }, []);

  const rejectWorkflow = useCallback(async (workflowId: string, reason?: string) => {
    // API 호출로 백엔드(Vite Plugin)의 findings DB 업데이트
    try {
      const response = await fetch('/api/security/workflow-reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowId, reason, rejectedBy: 'user' }),
      });

      if (!response.ok) {
        throw new Error(`Reject failed: ${response.statusText}`);
      }

      const result = await response.json();
      // [REMOVED] console.log('[useSecurity] Workflow rejected via API:', result);

      // 프론트엔드 상태도 동기화
      const engine = getSecurityWorkflowEngine();
      await engine.rejectWorkflow(workflowId, 'user', reason);
    } catch (error) {
      // [REMOVED] console.error('[useSecurity] Failed to reject workflow:', error);
      throw error;
    }
  }, []);

  const cancelWorkflow = useCallback(async (workflowId: string) => {
    const engine = getSecurityWorkflowEngine();
    await engine.cancelWorkflow(workflowId);
  }, []);

  return {
    activeWorkflows,
    completedWorkflows,
    startWorkflow,
    approveWorkflow,
    rejectWorkflow,
    cancelWorkflow,
  };
}

// =======================
// Findings Hook
// =======================

export interface UseSecurityFindingsReturn {
  findings: VulnerabilityFinding[];
  openFindings: VulnerabilityFinding[];
  fixedFindings: VulnerabilityFinding[];
  criticalFindings: VulnerabilityFinding[];
  isLoading: boolean;
  updateFindingStatus: (findingId: string, status: VulnerabilityFinding['status']) => Promise<void>;
  refreshFindings: () => Promise<void>;
  getByCategory: (category: VulnerabilityCategory) => VulnerabilityFinding[];
  getBySeverity: (severity: string) => VulnerabilityFinding[];
}

export function useSecurityFindings(): UseSecurityFindingsReturn {
  const [findings, setFindings] = useState<VulnerabilityFinding[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const service = getSecurityService();

    // Always fetch fresh data from API on initial load
    const loadFromAPI = async () => {
      setIsLoading(true);
      try {
        await service.refreshFindings();
        setFindings(service.getFindings());
      } catch (error) {
        // [REMOVED] console.error('[useSecurityFindings] Failed to load from API:', error);
        // Fallback to cached data
        setFindings(service.getFindings());
      } finally {
        setIsLoading(false);
      }
    };

    loadFromAPI();

    // Subscribe to events for real-time updates
    const unsubscribe = service.subscribe((event) => {
      // Update on any finding-related events
      if (event.type === 'findings-refreshed' ||
          event.type === 'finding-updated' ||
          event.type === 'scan-completed') {
        setFindings(service.getFindings());
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const updateFindingStatus = useCallback(
    async (findingId: string, status: VulnerabilityFinding['status']) => {
      await getSecurityService().updateFindingStatus(findingId, status);
    },
    []
  );

  const refreshFindings = useCallback(async () => {
    const service = getSecurityService();
    await service.refreshFindings();
    setFindings(service.getFindings());
  }, []);

  const getByCategory = useCallback(
    (category: VulnerabilityCategory) => findings.filter((f) => f.category === category),
    [findings]
  );

  const getBySeverity = useCallback(
    (severity: string) => findings.filter((f) => f.severity === severity),
    [findings]
  );

  return {
    findings,
    openFindings: findings.filter((f) => f.status === 'open'),
    fixedFindings: findings.filter((f) => f.status === 'fixed'),
    criticalFindings: findings.filter((f) => f.severity === 'critical'),
    isLoading,
    updateFindingStatus,
    refreshFindings,
    getByCategory,
    getBySeverity,
  };
}
