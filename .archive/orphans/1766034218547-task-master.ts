/**
 * Task Master Project Types
 * 프로젝트 기반 작업 관리를 위한 타입 정의
 */

export interface TaskMasterProject {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  status: 'active' | 'completed' | 'archived';

  // 주 담당 AI
  primaryAI?: string;

  // 프로젝트 색상 (UI 구분용)
  color?: string;

  // 작업 필터링 조건
  taskFilter?: {
    keywords?: string[];
    aiList?: string[];
    dateRange?: {
      start?: number;
      end?: number;
    };
  };

  // 통계 (캐시됨)
  stats: {
    total: number;
    completed: number;
    failed: number;
    running: number;
  };

  // 프로젝트 문서
  documents: TaskMasterDocument[];
}

export interface TaskMasterDocument {
  id: string;
  title: string;
  content?: string;
  type: 'plan' | 'report' | 'notes' | 'spec';
  createdAt: number;
  updatedAt?: number;
}

export interface TaskMasterProjectsData {
  projects: TaskMasterProject[];
  meta: {
    version: string;
    lastUpdated: number;
  };
}

// Task Master에서 사용하는 작업 타입
export interface TaskMasterTask {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'analyzing' | 'decomposing' | 'running' | 'success' | 'partial' | 'failed' | 'retry';
  priority: 'high' | 'medium' | 'low';
  complexity: number;
  assignedAI: string;
  subtasks: SubTask[];
  currentPhase: number;
  totalPhases: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  executionTime?: number;
  originalPrompt: string;
  result?: string;
  error?: string;

  // 프로젝트 연결
  projectId?: string;
}

export interface SubTask {
  id: string;
  parentTaskId: string;
  agentId: string;
  agentName: string;
  action: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  input?: string;
  output?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
  dependsOn: string[];
  optional: boolean;
}

export interface AIMetrics {
  aiId: string;
  aiName: string;
  taskCount: number;
  completedCount: number;
  failedCount: number;
  activeCount: number;
  avgResponseTime: number;
  errorRate: number;
  status: 'idle' | 'busy' | 'offline' | 'error';
}

export interface TimelineEvent {
  id: string;
  timestamp: number;
  actor: string;
  action: string;
  status: 'pending' | 'success' | 'failed' | 'retrying' | 'running';
  message?: string;
  taskId?: string;
  projectId?: string;
}

export interface IssueLog {
  id: string;
  level: 'info' | 'warn' | 'error' | 'fatal';
  timestamp: number;
  source: string;
  message: string;
  taskId?: string;
  aiId?: string;
  projectId?: string;
  stackTrace?: string;
}

export interface DelegationRule {
  id: string;
  sourceAI: string;
  targetAI: string;
  triggerCondition: 'timeout' | 'api_error' | 'rate_limit' | 'quality_fail';
  maxRetries: number;
  enabled: boolean;
  projectId?: string; // 특정 프로젝트에만 적용
}

// API Response Types
export interface TaskMasterProjectsResponse {
  projects: TaskMasterProject[];
  total: number;
}

export interface TaskMasterProjectResponse {
  project: TaskMasterProject;
  tasks: TaskMasterTask[];
  timeline: TimelineEvent[];
  issues: IssueLog[];
}
