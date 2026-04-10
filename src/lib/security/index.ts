/**
import { Command, File } from 'lucide-react';

 * Security Layer - File System Guardian
 *
 * 파일 시스템 보안 계층
 * - 보호된 파일 검증
 * - 경로 탐색 공격 방지
 * - 샌드박스 경계 강제
 */

// Protected Files
export {
  ProtectionCategory,
  type ProtectionLevel,
  type ProtectionResult,
  isProtectedFile,
  getProtectionLevel,
  filterByCategory,
  filterByLevel,
  filterAllowedFiles,
  filterReadableFiles,
  filterWritableFiles,
} from './protected-files';

// Path Validator
export {
  SecurityError,
  SecurityThreat,
  validatePath,
  validatePaths,
  filterValidPaths,
  getValidationErrors,
} from './path-validator';

// Sandbox
export {
  type SecurityViolation,
  type SandboxStatus,
  type SecurityStats,
  getSandboxRoot,
  setSandboxRoot,
  resetSandboxRoot,
  isWithinSandbox,
  enforceSandbox,
  areAllWithinSandbox,
  filterSandboxedPaths,
  logSecurityViolation,
  getSecurityViolations,
  clearSecurityViolations,
  getSecurityStats,
  getSandboxStatus,
} from './sandbox';

// Destructive Patterns (TASK-P5-004)
export {
  RiskLevel,
  DestructiveCategory,
  type DestructivePattern,
  type WhitelistEntry,
  DESTRUCTIVE_PATTERNS,
  WHITELIST,
  isWhitelisted,
  findDestructivePatterns,
  getHighestRiskLevel,
  getPatternsByCategory,
  getPatternsByRiskLevel,
  getPatternStats,
} from './destructive-patterns';

// Command Interceptor (TASK-P5-004)
export {
  InterceptionDecision,
  type InterceptionResult,
  type InterceptorConfig,
  CommandInterceptor,
  DEFAULT_CONFIG as DEFAULT_INTERCEPTOR_CONFIG,
  getCommandInterceptor,
  resetCommandInterceptor,
  isCommandSafe,
  isCommandBlocked,
  doesCommandRequireConfirmation,
} from './command-interceptor';

// Command Audit (TASK-P5-004)
export {
  AuditAction,
  type AuditEntry,
  type AuditQueryFilter,
  type AuditStats,
  CommandAuditLogger,
  getAuditLogger,
  resetAuditLogger,
  logCommandExecuted,
  logCommandBlocked,
  logCommandCancelled,
} from './command-audit';

// =======================
// AI-Based Autonomous Security Operations Center (ASOC)
// =======================

// Security Types (ASOC)
export type {
  SecuritySeverity,
  ScanStatus,
  AlertStatus,
  WorkflowStatus,
  FindingStatus,
  VulnerabilityCategory,
  ScanTargetType,
  ScanTarget,
  SecurityDetectorType,
  AutoFixType,
  AutoFixAction,
  SecurityCheckItem,
  VulnerabilityFinding,
  ScanType,
  SecurityScan,
  ScanSummary,
  SecurityTeamRole,
  AITeamMemberStatus,
  AISecurityRole,
  AISecurityTeam,
  WorkflowStageType,
  WorkflowStageStatus,
  WorkflowStage,
  WorkflowApproval,
  WorkflowLog,
  GitBackupInfo,
  SecurityWorkflow,
  AlertType,
  AlertAction,
  SecurityAlert,
  ReportType,
  ChartData,
  TableData,
  ReportSection,
  ReportSummary,
  SecurityReport,
  AutoFixConfig,
  NotificationConfig,
  SecurityConfig,
  SecurityState,
  SecurityEventType,
  SecurityEvent,
  SecurityEventHandler,
  SecurityStatusResponse,
  ScanResultResponse,
  WorkflowResultResponse,
} from './types';

// Vulnerability Patterns & Checklist
export {
  SECURITY_CHECKLIST,
  CATEGORY_INFO,
  SEVERITY_INFO,
  getChecksByCategory,
  getCheckById,
  getAutoFixableChecks,
  getChecksBySeverity,
  calculateSecurityScore,
  getTotalCheckCount,
} from './vulnerability-patterns';

// Threat Detector
export {
  ThreatDetector,
  getThreatDetector,
  type DetectionResult,
  type ScanProgress,
  type ScanProgressCallback,
} from './threat-detector';

// Security Service
export {
  SecurityService,
  getSecurityService,
} from './security-service';

// AI Security Team
export {
  AISecurityTeamCoordinator,
  getAISecurityTeam,
  DEFAULT_AI_SECURITY_TEAM,
  type AISecurityTask,
  type ConsensusVote,
  type ConsensusResult,
} from './ai-security-team';

// Security Workflow
export {
  SecurityWorkflowEngine,
  getSecurityWorkflowEngine,
} from './security-workflow';

// Alert Engine
export {
  AlertEngine,
  getAlertEngine,
  type AlertConfig,
} from './alert-engine';

// Security Reporter
export {
  SecurityReporter,
  getSecurityReporter,
} from './security-reporter';

// Vulnerability Database
export {
  VulnerabilityDatabase,
  getVulnerabilityDatabase,
  type VulnerabilityEntry,
  type VulnerabilitySource,
  type EnvironmentConfig,
  type VulnerabilitySearchQuery,
  type VulnerabilitySearchResult,
  type VulnerabilityDatabaseStats,
  type VulnDbEvent,
} from './vulnerability-database';

// Vulnerability Search Service
export {
  VulnerabilitySearchService,
  getVulnerabilitySearchService,
  type SearchConfig,
  type SearchStatus,
} from './vulnerability-search';

// Batch Fix Engine (전체/병렬 수정)
export {
  BatchFixEngine,
  getBatchFixEngine,
  resetBatchFixEngine,
  type BatchFixMode,
  type BatchFixStatus,
  type BatchFixConfig,
  type BatchFixItem,
  type BatchFixProgress,
  type GitBackupResult,
  type BatchFixSession,
  type BatchFixLog,
  type BatchFixResult,
} from './batch-fix-engine';

// Background Security Manager (백그라운드 보안 작업)
export {
  subscribeToBackgroundJob,
  getActiveJob,
  getJobHistory,
  startBackgroundSecurityJob,
  cancelBackgroundJob,
  pauseBackgroundJob,
  resumeBackgroundJob,
  pollJobStatus,
  type SubAgent,
  type BackgroundSecurityJob,
  type BackgroundJobLog,
  type ActionRequirement,
  type BackgroundJobReport,
} from './background-security-manager';
