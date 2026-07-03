// NCO Dashboard 타입 정의

export type AgentStatus = 'online' | 'idle' | 'working' | 'offline' | 'error';

export interface ProviderNodeData extends Record<string, unknown> {
  label: string;
  role: string;
  status: AgentStatus;
  score: number;
  enabled: boolean;
  taskCount: number;
  successRate: number;
  avgDurationMs: number;
  currentTask?: string | null;
  failedLast24h?: number;
}

export interface SessionNodeData extends Record<string, unknown> {
  label: string;
  host: string | null;
  cwd: string;
  connectedSince: string;
  collaboratingWith: string[];
}

export interface TeamNodeData extends Record<string, unknown> {
  label: string;
  members: string[];
  activeTask?: string;
}

export interface CollabEdgeData extends Record<string, unknown> {
  collaborationCount: number;
  lastCollabAt?: string;
  type?: 'team' | 'session' | 'ax' | 'task' | 'file';
}

// API 응답 타입
export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  updatedAt: string;
}

export interface TaskNodeData extends Record<string, unknown> {
  label: string;
  provider: string;
  status: string;
}

export interface FileNodeData extends Record<string, unknown> {
  label: string;
  file: string;
  tool: string;
  session: string;
}

export interface GraphNode {
  id: string;
  type: 'provider' | 'session' | 'nco-session' | 'team' | 'nova-ax' | 'task' | 'file';
  position: { x: number; y: number };
  data: ProviderNodeData | SessionNodeData | TeamNodeData | TaskNodeData | FileNodeData;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  animated: boolean;
  data: CollabEdgeData;
  style?: { strokeWidth?: number; opacity?: number };
}

export interface SessionEntry {
  id: string;
  name: string;
  label: string;
  cwd: string;
  connectedSince: string;
  host: string;
  isNco?: boolean;
}

export interface AgentEntry {
  id: string;
  name: string;
  status: AgentStatus;
  running: boolean;
  role: string;
  score: number;
  enabled: boolean;
  currentTask: string | null;
  taskCount?: number;
  successRate?: number;
  avgDurationMs?: number;
  p95LatencyMs?: number;
  failedLast24h?: number;
  health?: {
    consecutiveFailures: number;
    circuitState: string;
    lastError: string | null;
  };
}

export interface TaskEntry {
  id: string;
  mode: string;
  prompt: string;
  provider: string;
  assigned_to: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'assigned' | 'queued' | 'streaming';
  response?: string;
  error?: string;
  created_at: string;
  completed_at?: string;
  updated_at?: string;
  duration_ms?: number;
  project?: string;
  spawned_by_cli?: string | null;
}

export const STATUS_COLOR: Record<string, string> = {
  working: '#22d3ee',
  idle: '#64748b',
  online: '#64748b',
  offline: '#37474F',
  error: '#ef4444',
};

