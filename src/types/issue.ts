/**
 * Issue Log System Types
 */

export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IssueStatus = 'open' | 'investigating' | 'resolved' | 'wontfix';
export type IssueCategory =
  | 'daemon_crash'
  | 'rate_limit'
  | 'performance'
  | 'network'
  | 'configuration'
  | 'authentication'
  | 'database'
  | 'security'
  | 'general';

export interface Issue {
  issue_id: string;
  workspace_id: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  category: IssueCategory;
  status: IssueStatus;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
  reporter: string;
  resolver?: string;
  affected_components: string;
  tags: string;
  error_message?: string;
  resolution?: string;
  resolution_details?: string;
  related_files?: string;
  related_issues?: string;
  logs_snippet?: string;
  commit_hash?: string;

  // Enhanced detailed fields (v2)
  /** 근본 원인 분석 */
  root_cause?: string;
  /** 권장 해결 방법 */
  suggested_resolution?: string;
  /** 해결 단계 (JSON array) */
  resolution_steps?: string;
  /** 조치 필요 여부 */
  needs_action?: boolean;
  /** 조사 노트 */
  investigation_notes?: string;
  /** 영향 분석 */
  impact_analysis?: string;
  /** 우선순위 */
  priority?: 'P1' | 'P2' | 'P3' | 'P4';
  /** 재현 단계 */
  reproduction_steps?: string;
  /** 해결 방법 유형 */
  resolution_type?: 'auto_fix' | 'manual_fix' | 'config_change' | 'code_change' | 'workaround' | 'wontfix';
  /** 해결에 걸린 시간 (분) */
  resolution_time_minutes?: number;
  /** 담당 AI */
  assigned_ai?: string;
}

export interface IssueFilters {
  workspace_id?: string;
  status?: IssueStatus;
  category?: IssueCategory;
  tag?: string;
  severity?: IssueSeverity;
  limit?: number;
  offset?: number;
}

export interface IssueStats {
  total: number;
  by_status: {
    open: number;
    investigating: number;
    resolved: number;
    wontfix: number;
  };
  by_severity: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
}

export interface IssueSearchResult {
  results: Issue[];
  total: number;
  query: string;
}

export interface CreateIssueRequest {
  workspace_id?: string;
  title: string;
  description?: string;
  severity?: IssueSeverity;
  category?: IssueCategory;
  affected_components?: string;
  tags?: string;
  error_message?: string;
  reporter?: string;
  // Enhanced fields (v2)
  root_cause?: string;
  suggested_resolution?: string;
  resolution_steps?: string[];
  needs_action?: boolean;
  investigation_notes?: string;
  impact_analysis?: string;
  priority?: 'P1' | 'P2' | 'P3' | 'P4';
  reproduction_steps?: string;
  resolution_type?: 'auto_fix' | 'manual_fix' | 'config_change' | 'code_change' | 'workaround' | 'wontfix';
  assigned_ai?: string;
}

export interface UpdateIssueRequest {
  title?: string;
  description?: string;
  severity?: IssueSeverity;
  category?: IssueCategory;
  status?: IssueStatus;
  affected_components?: string;
  tags?: string;
  error_message?: string;
  resolution?: string;
  resolution_details?: string;
  related_files?: string;
  related_issues?: string;
  logs_snippet?: string;
  commit_hash?: string;
  resolver?: string;
}

export interface ResolveIssueRequest {
  resolution: string;
  resolution_details?: string;
  commit_hash?: string;
  resolver?: string;
}

// Compatibility alias for legacy imports
export type IssueEntry = Issue;
