import type { AIName } from './app';



export type TaskType =
  | 'code_generation'
  | 'bug_analysis'
  | 'refactoring'
  | 'code_review'
  | 'documentation'
  | 'architecture_design'
  | 'performance_optimization'
  | 'quick_scan';

export type AIScore = { [key in AIName]: number; };

export type AIWorkload = { [key in AIName]: number; };

export type AIPerformance = { [key in AIName]: number; };

export interface RoutingRecommendation {
  task_type: TaskType;
  recommended_ai: AIName;
  scores: AIScore;
  workloads: AIWorkload;
  reasoning: string;
}

export interface RoutingStats {
  ai_workloads: AIWorkload;
  ai_performance: AIPerformance;
  total_queued_tasks: number;
  workspace_id: string;
}

export interface TaskRouterRequest {
  task_description: string;
  workspace_id?: string;
}
