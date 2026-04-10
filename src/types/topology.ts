/**
import { Layout } from 'lucide-react';

 * NCO System Topology Types
 * Types for system topology visualization (UML diagram)
 */

export type NodeStatus = 'active' | 'idle' | 'working' | 'offline' | 'error';
export type NodeType = 'service' | 'database' | 'worker' | 'frontend' | 'external' | 'entry' | 'page' | 'component' | 'hook' | 'store' | 'lib' | 'type' | 'api';
export type EdgeType = 'http' | 'websocket' | 'pub-sub' | 'queue' | 'database' | 'sync';

export interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
}

export interface TopologyNode {
  id: string;
  type: NodeType;
  label: string;
  status: NodeStatus;
  description?: string;
  descriptionKo?: string;
  port?: number;
  path?: string;
  queueName?: string;
  queueStats?: QueueStats;
  pid?: number | null;
  cpu?: number;
  memory?: number;
  uptime?: number | null;
  // Workspace support
  assignedWorkspaces?: string[];
  highlighted?: boolean;
  // Workspace structure
  fileCount?: number;
  linesOfCode?: number;
  imports?: string[];
  exports?: string[];
  // Position hint from server (for layout)
  position?: { x: number; y: number };
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  type: EdgeType;
  label: string;
  protocol?: string;
  bidirectional?: boolean;
}

export interface WorkspaceTaskStats {
  queued: number;
  active: number;
  completed: number;
  failed: number;
}

export interface TopologyStats {
  totalNodes: number;
  totalEdges: number;
  activeServices: number;
  workingWorkers: number;
  idleWorkers: number;
  offlineWorkers: number;
  totalQueuedJobs: number;
  totalActiveJobs: number;
  workspaceStats?: WorkspaceTaskStats | null;
  allWorkspaces?: string[];
}

export type TopologyMode = 'global' | 'workspace' | 'highlight';

export interface TopologyResponse {
  success: boolean;
  timestamp: number;
  mode?: TopologyMode;
  workspace?: string | null;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  stats: TopologyStats;
  workspaceTasks?: Record<string, WorkspaceTaskStats>;
  error?: string;
}

// ReactFlow node types for rendering
export interface TopologyNodeData {
  label: string;
  type: NodeType;
  status: NodeStatus;
  description?: string;
  descriptionKo?: string;
  port?: number;
  queueStats?: QueueStats;
  cpu?: number;
  memory?: number;
  // Workspace structure
  fileCount?: number;
  linesOfCode?: number;
}

// Position preset for initial layout
export interface NodePosition {
  x: number;
  y: number;
}

// Layout constants (matching vite-topology-plugin.ts)
const LAYOUT = {
  CENTER_X: 450,
  DASHBOARD_Y: 50,
  MIDDLEWARE_Y: 200,
  DATA_LAYER_Y: 350,
  WORKERS_Y: 520,
  NODE_SPACING: 220,
  WORKER_SPACING: 160,
};

export const DEFAULT_POSITIONS: Record<string, NodePosition> = {
  // Layer 1: Frontend (Top Center)
  'dashboard': { x: LAYOUT.CENTER_X, y: LAYOUT.DASHBOARD_Y },

  // Layer 2: Services (side by side)
  'api-gateway': { x: LAYOUT.CENTER_X - LAYOUT.NODE_SPACING / 2, y: LAYOUT.MIDDLEWARE_Y },
  'websocket-server': { x: LAYOUT.CENTER_X + LAYOUT.NODE_SPACING / 2, y: LAYOUT.MIDDLEWARE_Y },

  // Layer 3: Data Layer
  'sqlite': { x: LAYOUT.CENTER_X - LAYOUT.NODE_SPACING, y: LAYOUT.DATA_LAYER_Y },
  'redis': { x: LAYOUT.CENTER_X, y: LAYOUT.DATA_LAYER_Y },

  // Layer 4: Workers (6 workers centered)
  'worker-gemini': { x: LAYOUT.CENTER_X - LAYOUT.WORKER_SPACING * 2.5, y: LAYOUT.WORKERS_Y },
  'worker-codex': { x: LAYOUT.CENTER_X - LAYOUT.WORKER_SPACING * 1.5, y: LAYOUT.WORKERS_Y },
  'worker-ollama': { x: LAYOUT.CENTER_X - LAYOUT.WORKER_SPACING * 0.5, y: LAYOUT.WORKERS_Y },
  'worker-claude-code': { x: LAYOUT.CENTER_X + LAYOUT.WORKER_SPACING * 0.5, y: LAYOUT.WORKERS_Y },
  'worker-copilot': { x: LAYOUT.CENTER_X + LAYOUT.WORKER_SPACING * 1.5, y: LAYOUT.WORKERS_Y },
  'worker-cursor-agent': { x: LAYOUT.CENTER_X + LAYOUT.WORKER_SPACING * 2.5, y: LAYOUT.WORKERS_Y },
};

// Node colors by type
export const NODE_COLORS: Record<NodeType, { bg: string; border: string; text: string }> = {
  // NCO Infrastructure
  service: { bg: '#3b82f6', border: '#2563eb', text: '#ffffff' },
  database: { bg: '#10b981', border: '#059669', text: '#ffffff' },
  worker: { bg: '#8b5cf6', border: '#7c3aed', text: '#ffffff' },
  frontend: { bg: '#f59e0b', border: '#d97706', text: '#ffffff' },
  external: { bg: '#6b7280', border: '#4b5563', text: '#ffffff' },
  // Workspace Structure
  entry: { bg: '#ef4444', border: '#dc2626', text: '#ffffff' },      // Red - Entry point
  page: { bg: '#f97316', border: '#ea580c', text: '#ffffff' },       // Orange - Pages
  component: { bg: '#3b82f6', border: '#2563eb', text: '#ffffff' },  // Blue - Components
  hook: { bg: '#8b5cf6', border: '#7c3aed', text: '#ffffff' },       // Purple - Hooks
  store: { bg: '#ec4899', border: '#db2777', text: '#ffffff' },      // Pink - Store/Context
  lib: { bg: '#14b8a6', border: '#0d9488', text: '#ffffff' },        // Teal - Libraries
  type: { bg: '#6366f1', border: '#4f46e5', text: '#ffffff' },       // Indigo - Types
  api: { bg: '#22c55e', border: '#16a34a', text: '#ffffff' },        // Green - API
};

// Status colors
export const STATUS_COLORS: Record<NodeStatus, string> = {
  active: '#22c55e',
  idle: '#3b82f6',
  working: '#f59e0b',
  offline: '#6b7280',
  error: '#ef4444',
};

// Edge styles by type
export const EDGE_STYLES: Record<EdgeType, { stroke: string; strokeDasharray?: string; animated?: boolean }> = {
  http: { stroke: '#3b82f6', animated: false },
  websocket: { stroke: '#8b5cf6', animated: true },
  'pub-sub': { stroke: '#10b981', strokeDasharray: '5,5', animated: true },
  queue: { stroke: '#f59e0b', animated: true },
  database: { stroke: '#6b7280', animated: false },
  sync: { stroke: '#ef4444', animated: false },
};
