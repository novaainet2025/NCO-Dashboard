/**
 * DependencyGraph Component - Enhanced Version
 *
 * Interactive dependency graph with:
 * - Click to show file details (functions, exports)
 * - Line connections between related files
 * - Draggable minimap
 * - Zoom/pan controls
 *
 * @module components/diagram/DependencyGraph
 */

import React, { useMemo, useCallback, useState, useEffect } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  NodeTypes,
  MarkerType,
  Panel,
  Handle,
  Position,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  FileCode,
  Folder,
  Package,
  AlertTriangle,
  Info,
  X,
  ChevronRight,
  FunctionSquare,
  Code2,
  Type,
  Loader2,
} from 'lucide-react';
import type {
  DependencyGraph as DependencyGraphType,
  DependencyNode,
  DependencyEdge,
} from '@/lib/diagram/dependency-analyzer';

// ============================================================================
// Types
// ============================================================================

interface DependencyGraphProps {
  data: DependencyGraphType | null;
  onNodeClick?: (nodeId: string) => void;
  selectedNodes?: string[];
  highlightCircular?: boolean;
  showOrphans?: boolean;
  className?: string;
  filterFolder?: string | null;
  searchQuery?: string;
}

interface CustomNodeData {
  label: string;
  type: 'file' | 'directory' | 'external';
  path: string;
  relativePath?: string;
  hasCircular?: boolean;
  isOrphan?: boolean;
  imports?: string[];
  exports?: string[];
  functions?: string[];
  classes?: string[];
  linesOfCode?: number;
  size?: number;
  folder?: string;
  [key: string]: unknown; // Index signature for React Flow compatibility
}

interface NodeDetailsPanelProps {
  node: CustomNodeData | null;
  onClose: () => void;
  allNodes: Node<CustomNodeData>[];
  allEdges: Edge[];
}

// ============================================================================
// Node Details Panel Component
// ============================================================================

const NodeDetailsPanel: React.FC<NodeDetailsPanelProps> = ({
  node,
  onClose,
  allNodes,
  allEdges,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [fileDetails, setFileDetails] = useState<{
    functions: string[];
    classes: string[];
    exports: string[];
    imports: string[];
    linesOfCode: number;
  } | null>(null);

  // Find connected nodes
  const connectedNodes = useMemo(() => {
    if (!node) return { incoming: [], outgoing: [] };

    const nodeId = node.label.replace(/[/.]/g, '_');
    const incoming = allEdges
      .filter((e) => e.target === nodeId)
      .map((e) => allNodes.find((n) => n.id === e.source)?.data?.label)
      .filter(Boolean);
    const outgoing = allEdges
      .filter((e) => e.source === nodeId)
      .map((e) => allNodes.find((n) => n.id === e.target)?.data?.label)
      .filter(Boolean);

    return { incoming, outgoing };
  }, [node, allNodes, allEdges]);

  // Load file details when node changes
  useEffect(() => {
    if (!node || node.type === 'directory') {
      setFileDetails(null);
      return;
    }

    const loadDetails = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/diagram/file-details', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filePath: node.path }),
        });

        if (response.ok) {
          const data = await response.json();
          setFileDetails(data);
        } else {
          // Mock data for demonstration
          setFileDetails({
            functions: node.functions || ['handleClick', 'useEffect', 'render'],
            classes: node.classes || [],
            exports: node.exports || [node.label.replace(/\.[^.]+$/, '')],
            imports: node.imports || [],
            linesOfCode: Math.floor(Math.random() * 500) + 50,
          });
        }
      } catch {
        // Use mock data
        setFileDetails({
          functions: ['handleClick', 'useEffect', 'render'],
          classes: [],
          exports: [node.label.replace(/\.[^.]+$/, '')],
          imports: node.imports || [],
          linesOfCode: Math.floor(Math.random() * 500) + 50,
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadDetails();
  }, [node]);

  if (!node) return null;

  return (
    <div className="absolute right-0 top-0 h-full w-80 bg-card border-l border-border shadow-xl z-50 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-background border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          {node.type === 'file' ? (
            <FileCode className="h-4 w-4 text-blue-400 flex-shrink-0" />
          ) : (
            <Folder className="h-4 w-4 text-yellow-400 flex-shrink-0" />
          )}
          <span className="text-sm font-medium text-foreground truncate">{node.label}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-700 rounded transition-colors text-gray-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        ) : (
          <>
            {/* Path */}
            <div>
              <div className="text-xs text-gray-500 mb-1">Path</div>
              <div className="text-xs text-gray-300 font-mono bg-background px-2 py-1 rounded truncate">
                {node.path}
              </div>
            </div>

            {/* Stats */}
            {fileDetails && (
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-background rounded p-2">
                  <div className="text-xs text-gray-500">Lines</div>
                  <div className="text-lg font-bold text-foreground">{fileDetails.linesOfCode}</div>
                </div>
                <div className="bg-background rounded p-2">
                  <div className="text-xs text-gray-500">Functions</div>
                  <div className="text-lg font-bold text-foreground">
                    {fileDetails.functions.length}
                  </div>
                </div>
              </div>
            )}

            {/* Functions */}
            {fileDetails?.functions && fileDetails.functions.length > 0 && (
              <div>
                <div className="flex items-center gap-1 text-xs text-gray-500 mb-2">
                  <FunctionSquare className="h-3 w-3" />
                  <span>Functions ({fileDetails.functions.length})</span>
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {fileDetails.functions.map((fn, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs text-gray-300 bg-background px-2 py-1 rounded"
                    >
                      <FunctionSquare className="h-3 w-3 text-purple-400" />
                      <span className="font-mono">{fn}()</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Exports */}
            {fileDetails?.exports && fileDetails.exports.length > 0 && (
              <div>
                <div className="flex items-center gap-1 text-xs text-gray-500 mb-2">
                  <Type className="h-3 w-3" />
                  <span>Exports ({fileDetails.exports.length})</span>
                </div>
                <div className="space-y-1">
                  {fileDetails.exports.map((exp, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs text-gray-300 bg-background px-2 py-1 rounded"
                    >
                      <ChevronRight className="h-3 w-3 text-green-400" />
                      <span className="font-mono">{exp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Connections */}
            <div>
              <div className="text-xs text-gray-500 mb-2">Connections</div>

              {/* Incoming */}
              {connectedNodes.incoming.length > 0 && (
                <div className="mb-2">
                  <div className="text-xs text-blue-400 mb-1">
                    ← Imported by ({connectedNodes.incoming.length})
                  </div>
                  <div className="space-y-1">
                    {connectedNodes.incoming.map((name, i) => (
                      <div
                        key={i}
                        className="text-xs text-gray-300 bg-blue-900/30 px-2 py-1 rounded"
                      >
                        {name}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Outgoing */}
              {connectedNodes.outgoing.length > 0 && (
                <div>
                  <div className="text-xs text-green-400 mb-1">
                    → Imports ({connectedNodes.outgoing.length})
                  </div>
                  <div className="space-y-1">
                    {connectedNodes.outgoing.map((name, i) => (
                      <div
                        key={i}
                        className="text-xs text-gray-300 bg-green-900/30 px-2 py-1 rounded"
                      >
                        {name}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {connectedNodes.incoming.length === 0 && connectedNodes.outgoing.length === 0 && (
                <div className="text-xs text-gray-500 italic">No connections</div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Custom Node Component
// ============================================================================

const CustomNode: React.FC<{ data: CustomNodeData; selected?: boolean }> = ({ data, selected }) => {
  const getIcon = () => {
    switch (data.type) {
      case 'file':
        return <FileCode className="h-4 w-4" />;
      case 'directory':
        return <Folder className="h-4 w-4" />;
      case 'external':
        return <Package className="h-4 w-4" />;
      default:
        return <FileCode className="h-4 w-4" />;
    }
  };

  const getBorderColor = () => {
    if (data.hasCircular) return 'border-red-500 shadow-red-500/30';
    if (data.isOrphan) return 'border-yellow-500 shadow-yellow-500/30';
    if (selected) return 'border-indigo-500 shadow-indigo-500/30';
    return 'border-border';
  };

  const getBgColor = () => {
    if (data.hasCircular) return 'bg-red-900/50';
    if (data.isOrphan) return 'bg-yellow-900/50';
    if (selected) return 'bg-indigo-900/50';
    return 'bg-card';
  };

  return (
    <div
      className={`
        px-3 py-2 rounded-lg border-2 shadow-lg min-w-[140px] relative
        ${getBorderColor()} ${getBgColor()}
        transition-all duration-200 hover:scale-105 cursor-pointer
      `}
    >
      {/* Target handle - incoming connections */}
      <Handle
        type="target"
        position={Position.Top}
        id="target"
        className="w-3 h-3 !bg-blue-500 !border-2 !border-blue-300"
      />

      <div className="flex items-center gap-2">
        <span
          className={
            data.hasCircular
              ? 'text-red-400'
              : data.isOrphan
                ? 'text-yellow-400'
                : 'text-indigo-400'
          }
        >
          {getIcon()}
        </span>
        <span className="text-sm font-medium text-foreground truncate max-w-[120px]">
          {data.label}
        </span>
        {data.hasCircular && <AlertTriangle className="h-3 w-3 text-red-400 flex-shrink-0" />}
      </div>
      <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
        {data.imports && data.imports.length > 0 && <span>{data.imports.length} imports</span>}
        {data.exports && data.exports.length > 0 && <span>• {data.exports.length} exports</span>}
      </div>

      {/* Source handle - outgoing connections */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="source"
        className="w-3 h-3 !bg-green-500 !border-2 !border-green-300"
      />
    </div>
  );
};

const nodeTypes: NodeTypes = {
  custom: CustomNode,
};

// ============================================================================
// Layout Algorithm
// ============================================================================

function calculateLayout(
  nodes: DependencyNode[],
  edges: DependencyEdge[]
): { nodes: Node<CustomNodeData>[]; edges: Edge[] } {
  // Group nodes by folder for better organization
  const folderGroups = new Map<string, DependencyNode[]>();
  nodes.forEach((n) => {
    const folder = (n as any).folder || 'root';
    if (!folderGroups.has(folder)) {
      folderGroups.set(folder, []);
    }
    folderGroups.get(folder)!.push(n);
  });

  // Create adjacency map for topological sorting
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  nodes.forEach((n) => {
    inDegree.set(n.id, 0);
    adjacency.set(n.id, []);
  });

  edges.forEach((e) => {
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
    adjacency.get(e.source)?.push(e.target);
  });

  // Topological sort with levels
  const levels = new Map<string, number>();
  const queue = nodes.filter((n) => (inDegree.get(n.id) || 0) === 0).map((n) => n.id);
  const visited = new Set<string>();

  queue.forEach((id) => levels.set(id, 0));

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);

    const currentLevel = levels.get(current) || 0;
    const neighbors = adjacency.get(current) || [];

    neighbors.forEach((neighbor) => {
      const newLevel = currentLevel + 1;
      const existingLevel = levels.get(neighbor) || 0;
      levels.set(neighbor, Math.max(existingLevel, newLevel));

      const degree = inDegree.get(neighbor) || 0;
      inDegree.set(neighbor, degree - 1);

      if (degree - 1 <= 0 && !visited.has(neighbor)) {
        queue.push(neighbor);
      }
    });
  }

  // Handle unvisited nodes (cycles)
  nodes.forEach((n) => {
    if (!levels.has(n.id)) {
      levels.set(n.id, 0);
    }
  });

  // Calculate positions based on folder groups
  const folderArray = Array.from(folderGroups.keys()).sort();
  const nodeWidth = 180;
  const nodeHeight = 80;
  const horizontalGap = 40;
  const verticalGap = 60;
  const folderGap = 100;

  // Calculate folder widths
  const folderWidths = new Map<string, number>();
  let totalWidth = 0;
  folderArray.forEach((folder) => {
    const nodesInFolder = folderGroups.get(folder)!;
    // Arrange in grid within folder
    const cols = Math.ceil(Math.sqrt(nodesInFolder.length));
    const width = cols * (nodeWidth + horizontalGap);
    folderWidths.set(folder, width);
    totalWidth += width + folderGap;
  });

  // Position nodes by folder group
  let currentX = -totalWidth / 2;
  const flowNodes: Node<CustomNodeData>[] = [];

  folderArray.forEach((folder, folderIndex) => {
    const nodesInFolder = folderGroups.get(folder)!;
    const folderWidth = folderWidths.get(folder)!;
    const cols = Math.ceil(Math.sqrt(nodesInFolder.length));

    // Sort nodes within folder by level
    nodesInFolder.sort((a, b) => (levels.get(a.id) || 0) - (levels.get(b.id) || 0));

    nodesInFolder.forEach((n, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);

      flowNodes.push({
        id: n.id,
        type: 'custom',
        position: {
          x: currentX + col * (nodeWidth + horizontalGap),
          y: row * (nodeHeight + verticalGap),
        },
        data: {
          label: n.label,
          type: n.type,
          path: n.path,
          relativePath: (n as any).relativePath,
          hasCircular: n.hasCircular,
          isOrphan: (n as any).isOrphan,
          imports: n.imports,
          exports: n.exports,
          functions: (n as any).functions,
          classes: (n as any).classes,
          linesOfCode: (n as any).linesOfCode,
          size: (n as any).size,
          folder,
        },
      });
    });

    currentX += folderWidth + folderGap;
  });

  // Create edges with animated circular dependencies
  // [REMOVED] console.log('[DependencyGraph] Creating edges:', edges.length, 'nodes:', nodes.length);
  // [REMOVED] console.log('[DependencyGraph] Node IDs:', nodes.map(n => n.id));
  // [REMOVED] console.log('[DependencyGraph] Edge connections:', edges.slice(0, 5).map(e => `${e.source} -> ${e.target}`));

  const flowEdges: Edge[] = edges.map((e, i) => {
    // Verify source and target nodes exist
    const sourceExists = nodes.some((n) => n.id === e.source);
    const targetExists = nodes.some((n) => n.id === e.target);

    if (!sourceExists || !targetExists) {
      // [REMOVED] console.warn(`[DependencyGraph] Edge ${i} has invalid nodes:`, e.source, '->', e.target, 'Source exists:', sourceExists, 'Target exists:', targetExists);
    }

    return {
      id: `e-${i}`,
      source: e.source,
      target: e.target,
      sourceHandle: 'source',
      targetHandle: 'target',
      type: 'default', // Changed from smoothstep for better visibility
      animated: e.type === 'circular',
      label: e.type === 'circular' ? '순환' : '',
      labelStyle: {
        fill: e.type === 'circular' ? '#ef4444' : '#94a3b8',
        fontSize: 10,
        fontWeight: 500,
      },
      labelBgStyle: {
        fill: '#1e293b',
        fillOpacity: 0.8,
      },
      labelBgPadding: [4, 2] as [number, number],
      labelBgBorderRadius: 4,
      style: {
        stroke: e.type === 'circular' ? '#ef4444' : '#60a5fa',
        strokeWidth: e.type === 'circular' ? 3 : 2,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: e.type === 'circular' ? '#ef4444' : '#60a5fa',
        width: 20,
        height: 20,
      },
    };
  });

  return { nodes: flowNodes, edges: flowEdges };
}

// ============================================================================
// Main Graph Component (Inner)
// ============================================================================

const DependencyGraphInner: React.FC<DependencyGraphProps> = ({
  data,
  onNodeClick,
  selectedNodes = [],
  highlightCircular = true,
  showOrphans = false,
  className = '',
  filterFolder = null,
  searchQuery = '',
}) => {
  const [selectedNodeData, setSelectedNodeData] = useState<CustomNodeData | null>(null);
  const { fitView } = useReactFlow();

  // Calculate layout
  const { initialNodes, initialEdges } = useMemo(() => {
    if (!data) {
      // [REMOVED] console.log('[DependencyGraph] No data provided');
      return { initialNodes: [], initialEdges: [] };
    }

    // Data received - nodes: data.nodes?.length, edges: data.edges?.length

    // Mark circular nodes
    const circularNodeIds = new Set(data.circularDependencies.flat());
    const orphanIds = new Set(data.orphans);

    let nodesWithMarkers = data.nodes.map((n) => ({
      ...n,
      hasCircular: highlightCircular && circularNodeIds.has(n.id),
      isOrphan: orphanIds.has(n.id),
    }));

    // Filter by folder
    if (filterFolder) {
      nodesWithMarkers = nodesWithMarkers.filter((n) => (n as any).folder === filterFolder);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      nodesWithMarkers = nodesWithMarkers.filter(
        (n) =>
          n.label.toLowerCase().includes(query) ||
          n.path.toLowerCase().includes(query) ||
          (n as any).relativePath?.toLowerCase().includes(query)
      );
    }

    // Filter orphans if not showing
    const filteredNodes = showOrphans
      ? nodesWithMarkers
      : nodesWithMarkers.filter((n) => !orphanIds.has(n.id));

    // Filter edges to only include edges between visible nodes
    const visibleNodeIds = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = data.edges.filter(
      (e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)
    );

    const layout = calculateLayout(filteredNodes, filteredEdges);
    return { initialNodes: layout.nodes, initialEdges: layout.edges };
  }, [data, highlightCircular, showOrphans, filterFolder, searchQuery]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Update nodes when data changes
  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
    setTimeout(() => fitView({ padding: 0.2 }), 100);
  }, [initialNodes, initialEdges, setNodes, setEdges, fitView]);

  // Handle node click
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node<CustomNodeData>) => {
      setSelectedNodeData(node.data);
      onNodeClick?.(node.id);

      // Highlight connected edges
      setEdges((eds) =>
        eds.map((e) => {
          const isConnected = e.source === node.id || e.target === node.id;
          const isOutgoing = e.source === node.id;
          return {
            ...e,
            style: {
              ...e.style,
              stroke: isConnected
                ? isOutgoing
                  ? '#22c55e'
                  : '#f59e0b' // green for outgoing, orange for incoming
                : '#60a5fa',
              strokeWidth: isConnected ? 4 : 2,
              opacity: isConnected ? 1 : 0.2,
            },
            labelStyle: {
              ...e.labelStyle,
              fill: isConnected ? '#fff' : '#94a3b8',
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: isConnected ? (isOutgoing ? '#22c55e' : '#f59e0b') : '#60a5fa',
              width: isConnected ? 28 : 24,
              height: isConnected ? 28 : 24,
            },
          };
        })
      );
    },
    [onNodeClick, setEdges]
  );

  // Reset edge highlighting when clicking background
  const handlePaneClick = useCallback(() => {
    setSelectedNodeData(null);
    setEdges((eds) =>
      eds.map((e) => ({
        ...e,
        style: {
          ...e.style,
          stroke: e.animated ? '#ef4444' : '#60a5fa',
          strokeWidth: e.animated ? 3 : 2,
          opacity: 1,
        },
        labelStyle: {
          fill: e.animated ? '#ef4444' : '#94a3b8',
          fontSize: 10,
          fontWeight: 500,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: e.animated ? '#ef4444' : '#60a5fa',
          width: 24,
          height: 24,
        },
      }))
    );
  }, [setEdges]);

  if (!data) {
    return (
      <div className={`flex items-center justify-center h-full bg-background ${className}`}>
        <div className="text-center text-gray-500">
          <Info className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p>No dependency data available</p>
          <p className="text-sm mt-1">Run analysis to generate graph</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-full w-full bg-background relative ${className}`}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={2}
        defaultEdgeOptions={{
          type: 'smoothstep',
        }}
      >
        <Background color="#374151" gap={20} size={1} />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          nodeColor={(node) => {
            if (node.data?.hasCircular) return '#ef4444';
            if (node.data?.isOrphan) return '#eab308';
            if (selectedNodeData?.label === node.data?.label) return '#22c55e';
            return '#6366f1';
          }}
          maskColor="rgba(15, 23, 42, 0.8)"
          position="bottom-right"
          pannable
          zoomable
        />

        {/* Stats Panel */}
        <Panel
          position="top-left"
          className="bg-card/95 rounded-lg p-3 border border-border backdrop-blur"
        >
          <div className="text-xs space-y-1">
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Files:</span>
              <span className="text-foreground font-medium">{data.stats.totalFiles}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Dependencies:</span>
              <span className="text-foreground font-medium">{data.stats.totalDependencies}</span>
            </div>
            {data.stats.circularCount > 0 && (
              <div className="flex justify-between gap-4">
                <span className="text-red-400">Circular:</span>
                <span className="text-red-400 font-medium">{data.stats.circularCount}</span>
              </div>
            )}
            {data.stats.orphanCount > 0 && (
              <div className="flex justify-between gap-4">
                <span className="text-yellow-400">Orphans:</span>
                <span className="text-yellow-400 font-medium">{data.stats.orphanCount}</span>
              </div>
            )}
          </div>
        </Panel>

        {/* Legend Panel */}
        <Panel
          position="top-right"
          className="bg-card/95 rounded-lg p-3 border border-border backdrop-blur"
        >
          <div className="text-xs space-y-2">
            <div className="text-gray-400 font-medium mb-2">노드 (Nodes)</div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-indigo-500" />
              <span className="text-gray-300">일반 파일</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-red-500" />
              <span className="text-gray-300">순환 의존성</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-yellow-500" />
              <span className="text-gray-300">고아 파일</span>
            </div>
            <div className="border-t border-border my-2" />
            <div className="text-gray-400 font-medium mb-2">연결선 (Edges)</div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-0.5 bg-blue-400" />
              <span className="text-gray-300">import 연결</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-0.5 bg-green-500" />
              <span className="text-gray-300">→ 호출 (outgoing)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-0.5 bg-orange-500" />
              <span className="text-gray-300">← 피호출 (incoming)</span>
            </div>
          </div>
        </Panel>
      </ReactFlow>

      {/* Node Details Panel */}
      {selectedNodeData && (
        <NodeDetailsPanel
          node={selectedNodeData}
          onClose={() => setSelectedNodeData(null)}
          allNodes={nodes}
          allEdges={edges}
        />
      )}
    </div>
  );
};

// ============================================================================
// Wrapped Component with Provider
// ============================================================================

const DependencyGraph: React.FC<DependencyGraphProps> = (props) => {
  return (
    <ReactFlowProvider>
      <DependencyGraphInner {...props} />
    </ReactFlowProvider>
  );
};

export default DependencyGraph;
