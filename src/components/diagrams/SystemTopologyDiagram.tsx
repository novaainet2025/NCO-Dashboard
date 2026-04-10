/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck - 임시: 복잡한 타입 문제 해결 필요
/**
 * NCO System Topology Diagram
 * Interactive visualization of NCO system architecture using ReactFlow
 */

import { useCallback, useEffect, useState, useMemo } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  NodeProps,
  Handle,
  Position,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  TopologyResponse,
  TopologyNode,
  TopologyEdge,
  TopologyNodeData,
  DEFAULT_POSITIONS,
  NODE_COLORS,
  STATUS_COLORS,
  EDGE_STYLES,
  NodeType,
  NodeStatus,
  TopologyMode,
} from '@/types/topology';
import {
  Server,
  Database,
  Cpu,
  Monitor,
  Cloud,
  Activity,
  Wifi,
  WifiOff,
  Loader2,
  RefreshCw,
  AlertCircle,
  // Workspace structure icons
  Play,
  FileCode,
  Component,
  GitBranch,
  Store,
  Library,
  Type,
  Globe,
} from 'lucide-react';

import { componentLogger } from '@/lib/logger';
// Extended node data with highlight support
interface ExtendedTopologyNodeData extends TopologyNodeData {
  highlighted?: boolean;
  assignedWorkspaces?: string[];
  [key: string]: unknown;
}

// Custom node component
function TopologyNodeComponent({ data }: NodeProps<Node<ExtendedTopologyNodeData>>) {
  const colors = NODE_COLORS[data.type as NodeType] || NODE_COLORS.external;
  const statusColor = STATUS_COLORS[data.status as NodeStatus] || STATUS_COLORS.offline;
  const isHighlighted = data.highlighted;

  const Icon = useMemo(() => {
    switch (data.type) {
      // NCO Infrastructure
      case 'service':
        return Server;
      case 'database':
        return Database;
      case 'worker':
        return Cpu;
      case 'frontend':
        return Monitor;
      // Workspace Structure
      case 'entry':
        return Play;
      case 'page':
        return FileCode;
      case 'component':
        return Component;
      case 'hook':
        return GitBranch;
      case 'store':
        return Store;
      case 'lib':
        return Library;
      case 'type':
        return Type;
      case 'api':
        return Globe;
      default:
        return Cloud;
    }
  }, [data.type]);

  const StatusIcon = useMemo(() => {
    switch (data.status) {
      case 'active':
      case 'idle':
        return Wifi;
      case 'working':
        return Activity;
      case 'offline':
        return WifiOff;
      default:
        return AlertCircle;
    }
  }, [data.status]);

  return (
    <div
      className={`relative px-4 py-3 rounded-lg shadow-lg border-2 min-w-[140px] ${
        isHighlighted ? 'ring-4 ring-yellow-400 ring-opacity-75' : ''
      }`}
      style={{
        backgroundColor: colors.bg,
        borderColor: isHighlighted ? '#facc15' : colors.border,
        color: colors.text,
      }}
    >
      {/* Status indicator */}
      <div
        className="absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 border-white"
        style={{ backgroundColor: statusColor }}
        title={data.status}
      />

      {/* Handles for edges */}
      <Handle type="target" position={Position.Top} className="w-3 h-3 !bg-white/80" />
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 !bg-white/80" />
      <Handle type="target" position={Position.Left} className="w-3 h-3 !bg-white/80" id="left" />
      <Handle type="source" position={Position.Right} className="w-3 h-3 !bg-white/80" id="right" />

      {/* Node content */}
      <div className="flex items-center gap-2">
        <Icon className="w-5 h-5" />
        <div className="flex flex-col">
          <span className="font-semibold text-sm">{data.label}</span>
          {data.port && <span className="text-xs opacity-80">:{data.port}</span>}
        </div>
        <StatusIcon
          className={`w-4 h-4 ml-auto ${data.status === 'working' ? 'animate-pulse' : ''}`}
        />
      </div>

      {/* Queue stats for workers */}
      {data.queueStats && (
        <div className="mt-2 pt-2 border-t border-white/30 text-xs grid grid-cols-2 gap-1">
          <span>Queue: {data.queueStats.waiting}</span>
          <span>Active: {data.queueStats.active}</span>
        </div>
      )}

      {/* Resource usage */}
      {(data.cpu !== undefined || data.memory !== undefined) && (
        <div className="mt-1 text-xs opacity-80">
          {data.cpu !== undefined && <span>CPU: {data.cpu}% </span>}
          {data.memory !== undefined && (
            <span>Mem: {Math.round((data.memory || 0) / 1024 / 1024)}MB</span>
          )}
        </div>
      )}

      {/* Workspace structure stats */}
      {(data.fileCount !== undefined || data.linesOfCode !== undefined) && (
        <div className="mt-2 pt-2 border-t border-white/30 text-xs">
          {data.fileCount !== undefined && <span>{data.fileCount}개 파일</span>}
          {data.linesOfCode !== undefined && (
            <span className="ml-2">{data.linesOfCode.toLocaleString()} 라인</span>
          )}
        </div>
      )}

      {/* Korean description */}
      {data.descriptionKo && (
        <div className="mt-1 text-xs opacity-80 truncate max-w-[150px]" title={data.descriptionKo}>
          {data.descriptionKo}
        </div>
      )}
    </div>
  );
}

const nodeTypes = {
  topology: TopologyNodeComponent,
};

// Convert API data to ReactFlow format
function convertToReactFlowNodes(nodes: TopologyNode[]): Node<ExtendedTopologyNodeData>[] {
  return nodes.map((node) => {
    // Use position from API if available, otherwise use defaults or random
    let position = node.position || DEFAULT_POSITIONS[node.id];

    if (!position) {
      // Random fallback position
      position = { x: Math.random() * 600 + 100, y: Math.random() * 400 + 100 };
    }

    return {
      id: node.id,
      type: 'topology',
      position,
      data: {
        label: node.label,
        type: node.type,
        status: node.status,
        description: node.description,
        descriptionKo: node.descriptionKo,
        port: node.port,
        queueStats: node.queueStats,
        cpu: node.cpu,
        memory: node.memory,
        highlighted: node.highlighted,
        assignedWorkspaces: node.assignedWorkspaces,
        fileCount: node.fileCount,
        linesOfCode: node.linesOfCode,
      },
    };
  });
}

function convertToReactFlowEdges(edges: TopologyEdge[]): Edge[] {
  return edges.map((edge) => {
    const style = EDGE_STYLES[edge.type] || EDGE_STYLES.sync;

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.label,
      type: edge.bidirectional ? 'default' : 'default',
      animated: style.animated,
      style: {
        stroke: style.stroke,
        strokeWidth: 2,
        strokeDasharray: style.strokeDasharray,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: style.stroke,
      },
      markerStart: edge.bidirectional
        ? {
            type: MarkerType.ArrowClosed,
            color: style.stroke,
          }
        : undefined,
      labelStyle: {
        fontSize: 10,
        fill: '#64748b',
        fontWeight: 500,
      },
      labelBgStyle: {
        fill: '#f8fafc',
        fillOpacity: 0.9,
      },
    };
  });
}

interface SystemTopologyDiagramProps {
  className?: string;
  autoRefresh?: boolean;
  refreshInterval?: number;
  mode?: TopologyMode;
  workspace?: string | null;
  showHeader?: boolean; // Hide header when used inside EnhancedTopologyView
}

export function SystemTopologyDiagram({
  className = '',
  autoRefresh = true,
  showHeader = true,
  refreshInterval = 5000,
  mode = 'global',
  workspace = null,
}: SystemTopologyDiagramProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<ExtendedTopologyNodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<TopologyResponse['stats'] | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [workspaceStats, setWorkspaceStats] = useState<TopologyResponse['workspaceTasks'] | null>(
    null
  );

  // Track user-dragged positions to preserve them across refreshes
  const [userPositions, setUserPositions] = useState<Map<string, { x: number; y: number }>>(
    new Map()
  );
  const [isPanning, setIsPanning] = useState(false); // 스페이스바 패닝 모드

  // Handle node drag end - save user position
  const handleNodeDragStop = useCallback((_event: React.MouseEvent, node: Node) => {
    setUserPositions((prev) => {
      const next = new Map(prev);
      next.set(node.id, node.position);
      return next;
    });
  }, []);

  // Spacebar pan mode - hold spacebar + drag to pan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsPanning(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsPanning(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const fetchTopology = useCallback(async () => {
    try {
      // Build URL with query params
      const params = new URLSearchParams();
      if (mode) params.set('mode', mode);
      if (workspace) params.set('workspace', workspace);

      // Determine which endpoint to use based on MODE (not workspace):
      // - 'global' or 'highlight': Use main NCO topology endpoint (shows NCO architecture)
      // - 'workspace': Use workspace-specific endpoint (shows workspace file structure)
      const baseUrl =
        mode === 'workspace' && workspace && workspace !== 'default'
          ? '/api/system/topology/workspace'
          : '/api/system/topology';
      const url = `${baseUrl}${params.toString() ? `?${params}` : ''}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data: TopologyResponse = await res.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to fetch topology');
      }

      // Convert nodes but preserve user-dragged positions
      const newNodes = convertToReactFlowNodes(data.nodes).map((node) => {
        const userPos = userPositions.get(node.id);
        if (userPos) {
          return { ...node, position: userPos };
        }
        return node;
      });

      setNodes(newNodes);
      setEdges(convertToReactFlowEdges(data.edges));
      setStats(data.stats);
      setWorkspaceStats(data.workspaceTasks || null);
      setLastUpdated(new Date(data.timestamp));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      componentLogger.error('Topology fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [setNodes, setEdges, mode, workspace, userPositions]);

  useEffect(() => {
    fetchTopology();

    if (autoRefresh) {
      const interval = setInterval(fetchTopology, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [fetchTopology, autoRefresh, refreshInterval, mode, workspace]);

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center h-[600px] bg-card border rounded-lg ${className}`}
      >
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-muted-foreground">Loading system topology...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`flex items-center justify-center h-[600px] bg-destructive/10 border border-destructive/20 rounded-lg ${className}`}
      >
        <div className="flex flex-col items-center gap-4">
          <AlertCircle className="w-8 h-8 text-destructive" />
          <span className="text-destructive">Failed to load topology: {error}</span>
          <button
            onClick={fetchTopology}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${showHeader ? 'h-[700px]' : 'h-full'} ${className}`}>
      {/* Stats bar - hide when showHeader is false */}
      {showHeader && stats && (
        <div className="flex items-center justify-between px-4 py-2 bg-muted/50 border-b">
          <div className="flex items-center gap-6 text-sm">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              Services: {stats.activeServices}
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              Idle Workers: {stats.idleWorkers}
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Working: {stats.workingWorkers}
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gray-500" />
              Offline: {stats.offlineWorkers}
            </span>
            <span className="text-muted-foreground">
              Queue: {stats.totalQueuedJobs} | Active: {stats.totalActiveJobs}
            </span>
          </div>
          <div className="flex items-center gap-4">
            {lastUpdated && (
              <span className="text-xs text-muted-foreground">
                Updated: {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            {userPositions.size > 0 && (
              <button
                onClick={() => {
                  setUserPositions(new Map());
                  fetchTopology();
                }}
                className="px-2 py-1 text-xs bg-orange-500 hover:bg-orange-600 text-white rounded-md transition-colors flex items-center gap-1"
                title="위치 초기화"
              >
                위치 초기화
              </button>
            )}
            <button
              onClick={fetchTopology}
              className="p-1.5 hover:bg-muted rounded-md transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ReactFlow diagram */}
      <div
        className={`flex-1 bg-slate-50 dark:bg-background/50 relative ${isPanning ? 'cursor-grab' : ''}`}
      >
        {/* Spacebar panning indicator */}
        {isPanning && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-blue-600 text-white rounded-lg shadow-lg flex items-center gap-2 text-sm font-medium animate-pulse">
            <Activity className="w-4 h-4" />
            <span>패닝 모드 - 드래그하여 화면 이동</span>
          </div>
        )}
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={handleNodeDragStop}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.3}
          maxZoom={2}
          panOnDrag={isPanning ? [0, 1, 2] : false}
          panOnScroll={true}
          selectionOnDrag={!isPanning}
          nodesDraggable={!isPanning}
          defaultEdgeOptions={{
            type: 'smoothstep',
            labelStyle: { fontSize: 11, fontWeight: 600, fill: '#334155' },
            labelBgStyle: { fill: '#f8fafc', fillOpacity: 0.95 },
            labelBgPadding: [4, 6] as [number, number],
            labelBgBorderRadius: 4,
          }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="rgba(100, 116, 139, 0.3)"
          />
          <Controls position="bottom-left" showInteractive={false} />
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as TopologyNodeData;
              return NODE_COLORS[data?.type as NodeType]?.bg || '#6b7280';
            }}
            maskColor="rgba(15, 23, 42, 0.8)"
            position="bottom-right"
            pannable
            zoomable
          />
        </ReactFlow>
      </div>

      {/* Legend - hide when showHeader is false */}
      {showHeader && (
        <div className="px-4 py-3 bg-muted/30 border-t">
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <span className="font-medium text-muted-foreground">Node Types:</span>
            {Object.entries(NODE_COLORS).map(([type, colors]) => (
              <span key={type} className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded" style={{ backgroundColor: colors.bg }} />
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </span>
            ))}
            <span className="ml-4 font-medium text-muted-foreground">Edge Types:</span>
            {Object.entries(EDGE_STYLES)
              .slice(0, 4)
              .map(([type, style]) => (
                <span key={type} className="flex items-center gap-1.5">
                  <span
                    className="w-6 h-0.5"
                    style={{
                      backgroundColor: style.stroke,
                      borderStyle: style.strokeDasharray ? 'dashed' : 'solid',
                    }}
                  />
                  {type}
                </span>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default SystemTopologyDiagram;
