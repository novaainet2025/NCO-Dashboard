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
