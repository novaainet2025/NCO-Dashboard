/**
import { Bot, Command, Database, File, Network, Scan, Target, Type } from 'lucide-react';

 * AI-Based Autonomous Security Operations Center (ASOC) Type Definitions
 * NCO Dashboard Security Module
 */

import type { AIProvider } from '../nco-client';

// =======================
// Severity and Status Types
// =======================

export type SecuritySeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type ScanStatus = 'idle' | 'scanning' | 'completed' | 'failed' | 'paused';

export type AlertStatus = 'new' | 'acknowledged' | 'investigating' | 'resolved' | 'false_positive';

export type WorkflowStatus = 'pending' | 'running' | 'awaiting_approval' | 'completed' | 'failed' | 'rolled_back' | 'recovering';

export type FindingStatus = 'open' | 'fixing' | 'fixed' | 'accepted' | 'false_positive';

// =======================
// Vulnerability Categories
// =======================

export type VulnerabilityCategory =
  | 'web-security'      // SQL Injection, XSS, Command Injection
  | 'authentication'    // Brute Force, Session Management
  | 'network'           // Open Ports, Service Versions, SSH
  | 'ssl-tls'           // Certificate, Ciphers, HSTS
  | 'database'          // Access Control, Encryption, Backup
  | 'traffic'           // DDoS, Geo-anomaly, Bot Detection
  | 'configuration'     // Misconfigurations
  | 'dependencies';     // Vulnerable packages

// =======================
// Scan Target Types
// =======================

export type ScanTargetType =
  | 'dashboard'         // NCO Dashboard frontend
  | 'backend'           // NCO Backend (/opt/neural-cli-orchestrator)
  | 'external-server'   // External web servers
  | 'database'          // Database servers
  | 'network';          // Network infrastructure

export interface ScanTarget {
  id: string;
  type: ScanTargetType;
  name: string;
  path?: string;        // File path for local targets
  url?: string;         // URL for remote targets
  host?: string;        // Host for network targets
  port?: number;        // Port for network targets
  enabled: boolean;
  lastScanned?: number;
}

// =======================
// Security Detector Types
// =======================

export type SecurityDetectorType =
  | 'pattern-match'     // Regex-based detection
  | 'api-call'          // External API check
  | 'file-scan'         // File system scan
  | 'network-probe'     // Network connectivity test
  | 'log-analysis'      // Log pattern analysis
  | 'ai-analysis';      // AI-based analysis

// =======================
// Auto-Fix Types
// =======================

export type AutoFixType =
  | 'config-update'      // Update configuration
  | 'code-patch'         // Apply code patch
  | 'permission-change'  // Change permissions
  | 'firewall-rule'      // Add/modify firewall rule
  | 'ssl-renew'          // Renew SSL certificate
  | 'dependency-update'  // Update vulnerable package
  | 'block-ip'           // Block malicious IP
  | 'custom-script';     // Run custom script

export interface AutoFixAction {
  id: string;
  type: AutoFixType;
  description: string;
  requiresApproval: boolean;
  requiresBackup: boolean;
  rollbackAvailable: boolean;
  estimatedDuration: number;  // milliseconds
  parameters?: Record<string, unknown>;
}

// =======================
// Security Check Item
// =======================

export interface SecurityCheckItem {
  id: string;
  name: string;
  category: VulnerabilityCategory;
  description: string;
  severity: SecuritySeverity;
  pattern?: RegExp | string;
  detector: SecurityDetectorType;
  autoFixAvailable: boolean;
  autoFixAction?: AutoFixAction;
  references?: string[];
  targetTypes?: ScanTargetType[];  // Which targets this check applies to
}

// =======================
// Vulnerability Finding
// =======================

export interface VulnerabilityFinding {
  id: string;
  checkId: string;
  category: VulnerabilityCategory;
  severity: SecuritySeverity;
  title: string;
  description: string;
  evidence: string;
  location?: string;
  targetId?: string;
  detectedAt: number;
  detectedBy: string;  // 'scanner' | AI name
  status: FindingStatus;
  fixAttempts: number;
  lastFixAttempt?: number;
  fixedBy?: string;    // AI that fixed the issue
  fixedAt?: number;    // Timestamp when fixed
  recommendation?: string;
  references?: string[];
  metadata?: Record<string, unknown>;
}

// =======================
// Security Scan
// =======================

export type ScanType = 'full' | 'quick' | 'targeted';

export interface SecurityScan {
  id: string;
  type: ScanType;
  categories: VulnerabilityCategory[];
  targets: string[];  // Target IDs
  status: ScanStatus;
  startedAt: number;
  completedAt?: number;
  initiatedBy: string;  // 'user' | AI name
  progress: number;     // 0-100
  currentCheck?: string;
  findings: VulnerabilityFinding[];
  summary: ScanSummary;
  error?: string;
}

export interface ScanSummary {
  totalChecks: number;
  completedChecks: number;
  findings: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  duration: number;
  securityScore: number;  // 0-100
}

// =======================
// AI Security Team Types
// =======================

export type SecurityTeamRole =
  | 'scan-coordinator'       // Coordinates and initiates scans
  | 'vulnerability-analyst'  // Analyzes findings
  | 'fix-engineer'           // Generates fixes
  | 'code-reviewer'          // Reviews fixes
  | 'report-generator'       // Generates reports
  | 'alert-responder';       // Handles alerts

export type AITeamMemberStatus = 'active' | 'standby' | 'busy' | 'rate_limited' | 'offline';

export interface AISecurityRole {
  id: string;
  name: string;
  provider: AIProvider;
  role: SecurityTeamRole;
  responsibilities: string[];
  status: AITeamMemberStatus;
  lastActivity?: number;
  currentTask?: string;
  delegationChain: AIProvider[];
  taskCount: number;
  successRate: number;
}

export interface AISecurityTeam {
  roles: AISecurityRole[];
  consensusThreshold: number;  // 0-1, for critical decisions
  delegationConfig: {
    maxDelegations: number;
    delegationTimeout: number;
    fallbackChain: AIProvider[];
  };
}

// =======================
// Security Workflow Types
// =======================

export type WorkflowStageType = 'backup' | 'analysis' | 'fix' | 'verify' | 'report' | 'approval';

export type WorkflowStageStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface WorkflowStage {
  id: string;
  name: string;
  type: WorkflowStageType;
  status: WorkflowStageStatus;
  startedAt?: number;
  completedAt?: number;
  executedBy?: string;
  output?: unknown;
  error?: string;
}

export interface WorkflowApproval {
  stageId: string;
  approvedBy: string;  // AI name or 'user'
  approvedAt: number;
  reason?: string;
  vote?: 'approve' | 'reject';
}

export interface WorkflowLog {
  timestamp: number;
  level: 'info' | 'warn' | 'error';
  message: string;
  stage?: string;
  data?: unknown;
}

export interface GitBackupInfo {
  branch: string;
  commit: string;
  createdAt: number;
  filesBackedUp: string[];
}

export interface SecurityWorkflow {
  id: string;
  findingId: string;
  finding: VulnerabilityFinding;
  status: WorkflowStatus;
  stages: WorkflowStage[];
  currentStage: number;
  gitBackup?: GitBackupInfo;
  approvals: WorkflowApproval[];
  startedAt: number;
  completedAt?: number;
  executedBy: AIProvider[];
  logs: WorkflowLog[];
  fixProposal?: string;
  verificationResult?: {
    passed: boolean;
    message: string;
  };
}

// =======================
// Security Alert Types
// =======================

export type AlertType =
  | 'vulnerability-detected'
  | 'attack-detected'
  | 'anomaly-detected'
  | 'scan-completed'
  | 'fix-completed'
  | 'fix-failed'
  | 'workflow-completed'
  | 'ai-consensus-needed'
  | 'approval-required'
  | 'rate-limit-hit';

export interface AlertAction {
  id: string;
  label: string;
  type: 'acknowledge' | 'investigate' | 'resolve' | 'escalate' | 'dismiss' | 'start-workflow';
  handler: string;
}

export interface SecurityAlert {
  id: string;
  type: AlertType;
  severity: SecuritySeverity;
  title: string;
  description: string;
  source: string;
  status: AlertStatus;
  findingId?: string;
  workflowId?: string;
  scanId?: string;
  createdAt: number;
  acknowledgedAt?: number;
  acknowledgedBy?: string;
  resolvedAt?: number;
  resolvedBy?: string;
  relatedAlerts?: string[];
  actions: AlertAction[];
  metadata?: Record<string, unknown>;
}

// =======================
// Security Report Types
// =======================

export type ReportType = 'daily' | 'weekly' | 'monthly' | 'incident' | 'ad-hoc';

export interface ChartData {
  type: 'line' | 'bar' | 'pie' | 'radar' | 'area';
  title: string;
  data: unknown;
}

export interface TableData {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

export interface ReportSection {
  id: string;
  title: string;
  content: string;
  charts?: ChartData[];
  tables?: TableData[];
}

export interface ReportSummary {
  overallScore: number;
  previousScore?: number;
  scoreTrend: 'improving' | 'stable' | 'declining';
  totalScans: number;
  totalFindings: number;
  findingsBySeverity: Record<SecuritySeverity, number>;
  findingsByCategory: Record<VulnerabilityCategory, number>;
  fixedCount: number;
  pendingCount: number;
  newFindings: number;
  aiActivity: {
    tasksCompleted: number;
    delegations: number;
    consensusDecisions: number;
    averageResponseTime: number;
  };
}

export interface SecurityReport {
  id: string;
  type: ReportType;
  title: string;
  generatedAt: number;
  generatedBy: string;  // AI provider or 'system'
  period: {
    start: number;
    end: number;
  };
  summary: ReportSummary;
  sections: ReportSection[];
  recommendations: string[];
  metadata?: Record<string, unknown>;
}

// =======================
// Security Configuration
// =======================

export interface AutoFixConfig {
  enabled: boolean;
  autoApprove: SecuritySeverity[];     // Auto-approve these severities
  requireApproval: SecuritySeverity[]; // Require approval for these
  requireConsensus: SecuritySeverity[]; // Require AI consensus for these
  gitBackupEnabled: boolean;
  gitBackupBranch: string;
  maxAutoFixesPerHour: number;
}

export interface NotificationConfig {
  enabled: boolean;
  channels: ('toast' | 'console' | 'webhook' | 'sound')[];
  webhookUrl?: string;
  minSeverity: SecuritySeverity;
  notifyOnScanComplete: boolean;
  notifyOnFixComplete: boolean;
}

export interface SecurityConfig {
  enabled: boolean;
  scanInterval: number;           // ms (0 = manual only)
  defaultScanType: ScanType;
  enabledCategories: VulnerabilityCategory[];
  targets: ScanTarget[];
  autoFix: AutoFixConfig;
  aiTeam: AISecurityTeam;
  notifications: NotificationConfig;
  retentionDays: number;          // How long to keep data
  maxConcurrentScans: number;
  scanTimeout: number;            // ms
}

// =======================
// Security Service State
// =======================

export interface SecurityState {
  isInitialized: boolean;
  isRunning: boolean;
  currentScan: SecurityScan | null;
  lastScan: SecurityScan | null;
  activeAlerts: SecurityAlert[];
  activeWorkflows: SecurityWorkflow[];
  securityScore: number;
  scoreHistory: Array<{ timestamp: number; score: number }>;
  aiTeamStatus: Record<AIProvider, AITeamMemberStatus>;
  recentFindings: VulnerabilityFinding[];
  stats: {
    totalScans: number;
    totalFindings: number;
    totalFixed: number;
    lastScanTime: number | null;
  };
}

// =======================
// Event Types
// =======================

export type SecurityEventType =
  | 'scan-started'
  | 'scan-progress'
  | 'scan-completed'
  | 'scan-failed'
  | 'finding-detected'
  | 'finding-updated'
  | 'findings-refreshed'
  | 'workflow-started'
  | 'workflow-stage-completed'
  | 'workflow-completed'
  | 'workflow-failed'
  | 'alert-created'
  | 'alert-updated'
  | 'config-updated'
  | 'ai-task-started'
  | 'ai-task-completed'
  | 'ai-task-delegated';

export interface SecurityEvent {
  type: SecurityEventType;
  timestamp: number;
  data: unknown;
}

export type SecurityEventHandler = (event: SecurityEvent) => void;

// =======================
// API Response Types
// =======================

export interface SecurityStatusResponse {
  isRunning: boolean;
  currentScan: SecurityScan | null;
  securityScore: number;
  activeAlerts: number;
  activeWorkflows: number;
  lastScanTime: number | null;
}

export interface ScanResultResponse {
  scan: SecurityScan;
  newFindings: VulnerabilityFinding[];
  fixedFindings: VulnerabilityFinding[];
}

export interface WorkflowResultResponse {
  workflow: SecurityWorkflow;
  success: boolean;
  message: string;
}

// =======================
// Recovery Mode Types
// =======================

export type RecoveryMode = 'delegation' | 'parallel' | 'discussion' | 'consensus' | 'agent';

export interface RecoveryAttempt {
  id: string;
  mode: RecoveryMode;
  triggeredBy: 'stage_failure' | 'timeout' | 'rejection' | 'rate_limit';
  triggeredAt: number;
  completedAt?: number;
  status: 'running' | 'completed' | 'failed';
  participants: AIProvider[];
  result?: RecoveryResult;
  logs: RecoveryLog[];
}

export interface RecoveryResult {
  success: boolean;
  selectedAI?: AIProvider;
  fixProposal?: string;
  consensusVotes?: ConsensusVote[];
  discussionSummary?: string;
  parallelResults?: ParallelAIResult[];
  message: string;
}

export interface RecoveryLog {
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  ai?: AIProvider;
  data?: unknown;
}

export interface ConsensusVote {
  ai: AIProvider;
  vote: 'approve' | 'reject';
  reason: string;
  timestamp: number;
  confidence?: number;
}

export interface ParallelAIResult {
  ai: AIProvider;
  status: 'completed' | 'failed' | 'timeout';
  result?: string;
  error?: string;
  duration: number;
  quality?: number;  // AI-rated quality score 0-100
}

export interface DiscussionRound {
  round: number;
  speaker: AIProvider;
  message: string;
  timestamp: number;
  references?: string[];  // References to previous messages
}

export interface DiscussionResult {
  rounds: DiscussionRound[];
  conclusion: string;
  agreedFix?: string;
  participants: AIProvider[];
  duration: number;
}

// Extended Workflow with Recovery
export interface ExtendedSecurityWorkflow extends SecurityWorkflow {
  recoveryAttempts: RecoveryAttempt[];
  currentRecovery?: RecoveryAttempt;
  recoveryConfig: RecoveryConfig;
}

export interface RecoveryConfig {
  enabled: boolean;
  maxAttempts: number;
  preferredModes: RecoveryMode[];
  delegationTimeout: number;
  parallelTimeout: number;
  discussionMaxRounds: number;
  consensusThreshold: number;
  autoSelectBestResult: boolean;
}
