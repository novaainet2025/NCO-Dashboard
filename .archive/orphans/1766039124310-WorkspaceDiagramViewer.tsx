/**
 * WorkspaceDiagramViewer - 워크스페이스 기반 다이어그램 뷰어
 *
 * InteractiveDiagramViewer를 감싸서 워크스페이스에서 데이터를 가져옵니다.
 */

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  Node,
  BackgroundVariant,
  Panel,
  useReactFlow,
  ReactFlowProvider,
  Handle,
  Position,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Search, ZoomIn, ZoomOut, Maximize2, Minimize2, Fullscreen, Filter, X, FileCode, Folder, GitBranch, Box, Loader2, Layers, Move } from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

interface DiagramNode {
  id: string;
  label: string;
  type: 'class' | 'interface' | 'type' | 'enum' | 'file' | 'directory' | 'component' | 'hook' | 'util';
  properties?: Array<{ name: string; type: string; visibility: string }>;
  methods?: Array<{ name: string; returnType: string; params: string[] }>;
  path?: string;
  linesOfCode?: number;
  imports?: string[];
  exports?: string[];
}

interface DiagramEdge {
  source: string;
  target: string;
  type: 'inheritance' | 'composition' | 'aggregation' | 'dependency' | 'import';
  label?: string;
}

interface WorkspaceDiagramViewerProps {
  workspace: string;
  diagramType: 'class' | 'file-structure' | 'dependency' | 'flow';
  searchQuery?: string;
  onNodeClick?: (node: DiagramNode) => void;
}

// ============================================================================
// Custom Node Components
// ============================================================================

interface ExtendedDiagramNode extends DiagramNode {
  isSelected?: boolean;
  isConnected?: boolean;
  isDimmed?: boolean;
}

const ClassNode: React.FC<{ data: ExtendedDiagramNode }> = ({ data }) => {
  const getIcon = () => {
    switch (data.type) {
      case 'interface': return <Box className="w-4 h-4 text-blue-400" />;
      case 'enum': return <GitBranch className="w-4 h-4 text-purple-400" />;
      case 'type': return <FileCode className="w-4 h-4 text-green-400" />;
      case 'component': return <Box className="w-4 h-4 text-cyan-400" />;
      case 'hook': return <GitBranch className="w-4 h-4 text-pink-400" />;
      case 'util': return <FileCode className="w-4 h-4 text-orange-400" />;
      default: return <Box className="w-4 h-4 text-yellow-400" />;
    }
  };

  const getTypeColor = () => {
    // Selected node gets yellow highlight
    if (data.isSelected) {
      return 'border-yellow-400 bg-yellow-900/40 ring-2 ring-yellow-400 ring-offset-2 ring-offset-gray-900';
    }
    // Connected nodes get a subtle highlight
    if (data.isConnected) {
      return 'border-yellow-500/50 bg-yellow-900/20';
    }
    switch (data.type) {
      case 'interface': return 'border-blue-500 bg-blue-900/30';
      case 'enum': return 'border-purple-500 bg-purple-900/30';
      case 'type': return 'border-green-500 bg-green-900/30';
      case 'component': return 'border-cyan-500 bg-cyan-900/30';
      case 'hook': return 'border-pink-500 bg-pink-900/30';
      case 'util': return 'border-orange-500 bg-orange-900/30';
      default: return 'border-yellow-500 bg-yellow-900/30';
    }
  };

  // Apply dimming directly in the component
  const containerStyle: React.CSSProperties = {
    opacity: data.isDimmed ? 0.2 : 1,
    transition: 'opacity 0.3s ease',
  };

  return (
    <div className={`min-w-[180px] rounded-lg border-2 ${getTypeColor()} shadow-lg relative`} style={containerStyle}>
      {/* Connection Handles - default handles for edges to connect */}
      <Handle type="target" position={Position.Top} className="!bg-blue-400 !w-2 !h-2 !border-none" />
      <Handle type="source" position={Position.Bottom} className="!bg-green-400 !w-2 !h-2 !border-none" />

      <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700 bg-gray-800/50 rounded-t-lg">
        {getIcon()}
        <span className="font-bold text-white text-sm truncate">{data.label}</span>
        {data.type !== 'class' && (
          <span className="text-xs text-gray-400 ml-auto">«{data.type}»</span>
        )}
      </div>

      {data.properties && data.properties.length > 0 && (
        <div className="px-3 py-1 border-b border-gray-700/50 text-xs">
          {data.properties.slice(0, 5).map((prop, i) => (
            <div key={i} className="text-gray-300 truncate">
              <span className="text-blue-400">{prop.visibility === 'private' ? '-' : '+'}</span>
              {prop.name}: <span className="text-green-400">{prop.type?.slice(0, 15)}</span>
            </div>
          ))}
          {data.properties.length > 5 && (
            <div className="text-gray-500">...+{data.properties.length - 5} more</div>
          )}
        </div>
      )}

      {data.methods && data.methods.length > 0 && (
        <div className="px-3 py-1 text-xs">
          {data.methods.slice(0, 4).map((method, i) => (
            <div key={i} className="text-gray-300 truncate">
              <span className="text-yellow-400">+</span>
              {method.name}(): <span className="text-purple-400">{method.returnType?.slice(0, 10)}</span>
            </div>
          ))}
          {data.methods.length > 4 && (
            <div className="text-gray-500">...+{data.methods.length - 4} more</div>
          )}
        </div>
      )}
    </div>
  );
};

const FileNode: React.FC<{ data: ExtendedDiagramNode }> = ({ data }) => {
  const isDirectory = data.type === 'directory';

  const getNodeStyle = () => {
    // Selected node gets yellow highlight
    if (data.isSelected) {
      return 'border-yellow-400 bg-yellow-900/40 ring-2 ring-yellow-400 ring-offset-2 ring-offset-gray-900';
    }
    // Connected nodes get a subtle highlight
    if (data.isConnected) {
      return 'border-yellow-500/50 bg-yellow-900/20';
    }
    return isDirectory
      ? 'border-amber-500 bg-amber-900/30'
      : 'border-cyan-500 bg-cyan-900/30';
  };

  // Apply dimming directly in the component
  const containerStyle: React.CSSProperties = {
    opacity: data.isDimmed ? 0.2 : 1,
    transition: 'opacity 0.3s ease',
  };

  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 ${getNodeStyle()} shadow-lg min-w-[120px] relative transition-all duration-300`} style={containerStyle}>
      {/* Connection Handles - default handles for edges to connect */}
      <Handle type="target" position={Position.Top} className="!bg-blue-400 !w-2 !h-2 !border-none" />
      <Handle type="source" position={Position.Bottom} className="!bg-green-400 !w-2 !h-2 !border-none" />

      {isDirectory ? (
        <Folder className="w-4 h-4 text-amber-400" />
      ) : (
        <FileCode className="w-4 h-4 text-cyan-400" />
      )}
      <span className="text-white text-sm font-medium truncate max-w-[150px]">{data.label}</span>
      {data.isSelected && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full animate-pulse" />
      )}
    </div>
  );
};

// ============================================================================
// Package Group Node Component - 드래그 가능한 패키지 그룹
// ============================================================================

interface PackageGroupData {
  label: string;
  packagePath: string;
  nodeCount: number;
  color: string;
  isCollapsed?: boolean;
}

// Package color palette - 12 distinct colors for different packages
const PACKAGE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  'components': { bg: 'bg-blue-900/40', border: 'border-blue-500', text: 'text-blue-300' },
  'pages': { bg: 'bg-purple-900/40', border: 'border-purple-500', text: 'text-purple-300' },
  'hooks': { bg: 'bg-pink-900/40', border: 'border-pink-500', text: 'text-pink-300' },
  'lib': { bg: 'bg-green-900/40', border: 'border-green-500', text: 'text-green-300' },
  'stores': { bg: 'bg-orange-900/40', border: 'border-orange-500', text: 'text-orange-300' },
  'context': { bg: 'bg-cyan-900/40', border: 'border-cyan-500', text: 'text-cyan-300' },
  'types': { bg: 'bg-yellow-900/40', border: 'border-yellow-500', text: 'text-yellow-300' },
  'utils': { bg: 'bg-red-900/40', border: 'border-red-500', text: 'text-red-300' },
  'services': { bg: 'bg-indigo-900/40', border: 'border-indigo-500', text: 'text-indigo-300' },
  'api': { bg: 'bg-teal-900/40', border: 'border-teal-500', text: 'text-teal-300' },
  'config': { bg: 'bg-slate-900/40', border: 'border-slate-500', text: 'text-slate-300' },
  'default': { bg: 'bg-gray-900/40', border: 'border-gray-500', text: 'text-gray-300' },
};

const getPackageColor = (packagePath: string) => {
  const folder = packagePath.split('/')[0]?.toLowerCase() || 'default';
  return PACKAGE_COLORS[folder] || PACKAGE_COLORS['default'];
};

const PackageGroupNode: React.FC<{ data: PackageGroupData }> = ({ data }) => {
  const colors = getPackageColor(data.packagePath);

  return (
    <div
      className={`rounded-2xl border-4 border-dashed ${colors.border} shadow-2xl relative cursor-move`}
      style={{
        minWidth: 'auto',
        minHeight: 'auto',
        padding: '50px 24px 24px 24px',
        background: `linear-gradient(135deg, rgba(30, 41, 59, 0.95) 0%, rgba(15, 23, 42, 0.9) 100%)`,
        boxShadow: `0 0 30px ${colors.border.replace('border-', '').replace('-500', '')}40, inset 0 1px 1px rgba(255,255,255,0.1)`,
      }}
    >
      {/* Group Header - Always visible, used as drag handle */}
      <div
        className={`absolute top-0 left-0 right-0 flex items-center gap-3 px-4 py-3 rounded-t-xl border-b-2 border-dashed ${colors.border}`}
        style={{
          background: `linear-gradient(90deg, rgba(30, 41, 59, 0.98) 0%, rgba(15, 23, 42, 0.95) 100%)`,
        }}
      >
        <Move className={`w-5 h-5 ${colors.text} cursor-grab active:cursor-grabbing`} />
        <Folder className={`w-5 h-5 ${colors.text}`} />
        <span className={`font-bold text-base ${colors.text} truncate flex-1 uppercase tracking-wide`}>
          {data.label}
        </span>
        <span className={`text-sm px-3 py-1 rounded-full font-bold ${colors.bg} ${colors.text} border ${colors.border}`}>
          {data.nodeCount}
        </span>
      </div>
    </div>
  );
};

const nodeTypes = {
  classNode: ClassNode,
  fileNode: FileNode,
  packageGroup: PackageGroupNode,
};

// ============================================================================
// Detail Panel - Shows node or edge details
// ============================================================================

const DetailPanel: React.FC<{
  node: DiagramNode | null;
  edge: DiagramEdge | null;
  nodes: DiagramNode[];
  onClose: () => void;
}> = ({ node, edge, nodes, onClose }) => {
  // Show nothing if neither node nor edge is selected
  if (!node && !edge) return null;

  // Edge detail panel
  if (edge) {
    const sourceNode = nodes.find(n => n.id === edge.source);
    const targetNode = nodes.find(n => n.id === edge.target);

    const getEdgeTypeColor = () => {
      switch (edge.type) {
        case 'inheritance': return 'bg-blue-600';
        case 'composition': return 'bg-amber-600';
        case 'aggregation': return 'bg-green-600';
        case 'dependency': return 'bg-gray-600';
        case 'import': return 'bg-purple-600';
        default: return 'bg-gray-600';
      }
    };

    const getEdgeTypeDescription = () => {
      switch (edge.type) {
        case 'inheritance': return '상속 관계 - 자식이 부모의 특성을 상속받습니다';
        case 'composition': return '구성 관계 - 부모가 자식을 포함하며 생명주기를 함께합니다';
        case 'aggregation': return '집합 관계 - 부모가 자식을 참조하지만 독립적으로 존재합니다';
        case 'dependency': return '의존 관계 - 한 쪽이 다른 쪽에 의존합니다';
        case 'import': return '임포트 관계 - 모듈/파일을 가져옵니다';
        default: return '연결 관계';
      }
    };

    return (
      <div className="absolute right-4 top-4 w-80 bg-gray-900 border border-green-700 rounded-lg shadow-2xl z-50 max-h-[80vh] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-green-700 bg-green-900/50">
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-green-400" />
            <span className="font-bold text-white">연결 정보</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto max-h-[60vh] space-y-4">
          {/* Edge Type */}
          <div className="flex items-center gap-2">
            <span className="text-gray-400 text-sm">연결 타입:</span>
            <span className={`px-2 py-0.5 rounded text-xs font-medium text-white ${getEdgeTypeColor()}`}>
              {edge.type}
            </span>
          </div>

          {/* Edge Description */}
          <div className="text-xs text-gray-400 bg-gray-800 px-3 py-2 rounded">
            {getEdgeTypeDescription()}
          </div>

          {/* Source Node */}
          <div className="bg-gray-800 rounded-lg p-3">
            <span className="text-gray-400 text-xs block mb-2">시작 노드 (Source)</span>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-400" />
              <span className="text-white font-medium">{sourceNode?.label || edge.source}</span>
            </div>
            {sourceNode?.type && (
              <span className="text-xs text-gray-500 mt-1 block">타입: {sourceNode.type}</span>
            )}
            {sourceNode?.path && (
              <code className="text-xs text-cyan-400 mt-1 block truncate">{sourceNode.path}</code>
            )}
          </div>

          {/* Arrow indicator */}
          <div className="flex justify-center">
            <div className="flex flex-col items-center text-gray-500">
              <div className="w-0.5 h-4 bg-green-500" />
              <div className="w-0 h-0 border-l-4 border-r-4 border-t-6 border-l-transparent border-r-transparent border-t-green-500" />
            </div>
          </div>

          {/* Target Node */}
          <div className="bg-gray-800 rounded-lg p-3">
            <span className="text-gray-400 text-xs block mb-2">대상 노드 (Target)</span>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-400" />
              <span className="text-white font-medium">{targetNode?.label || edge.target}</span>
            </div>
            {targetNode?.type && (
              <span className="text-xs text-gray-500 mt-1 block">타입: {targetNode.type}</span>
            )}
            {targetNode?.path && (
              <code className="text-xs text-cyan-400 mt-1 block truncate">{targetNode.path}</code>
            )}
          </div>

          {/* Label if exists */}
          {edge.label && (
            <div className="border-t border-gray-700 pt-3">
              <span className="text-gray-400 text-sm block mb-1">라벨:</span>
              <span className="text-white text-sm">{edge.label}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Node detail panel (existing)
  return (
    <div className="absolute right-4 top-4 w-80 bg-gray-900 border border-gray-700 rounded-lg shadow-2xl z-50 max-h-[80vh] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-800">
        <div className="flex items-center gap-2">
          <Box className="w-5 h-5 text-blue-400" />
          <span className="font-bold text-white">{node!.label}</span>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 overflow-y-auto max-h-[60vh] space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-sm">Type:</span>
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
            node!.type === 'interface' ? 'bg-blue-600' :
            node!.type === 'enum' ? 'bg-purple-600' :
            node!.type === 'type' ? 'bg-green-600' :
            node!.type === 'component' ? 'bg-cyan-600' :
            node!.type === 'hook' ? 'bg-pink-600' :
            'bg-yellow-600'
          }`}>{node!.type}</span>
        </div>

        {node!.path && (
          <div>
            <span className="text-gray-400 text-sm block mb-1">Path:</span>
            <code className="text-xs text-cyan-400 bg-gray-800 px-2 py-1 rounded block truncate">
              {node!.path}
            </code>
          </div>
        )}

        {node!.properties && node!.properties.length > 0 && (
          <div>
            <span className="text-gray-400 text-sm block mb-2">
              Properties ({node!.properties.length}):
            </span>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {node!.properties.map((prop, i) => (
                <div key={i} className="text-xs bg-gray-800 px-2 py-1 rounded flex justify-between">
                  <span className="text-white">{prop.name}</span>
                  <span className="text-green-400">{prop.type?.slice(0, 20)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {node!.methods && node!.methods.length > 0 && (
          <div>
            <span className="text-gray-400 text-sm block mb-2">
              Methods ({node!.methods.length}):
            </span>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {node!.methods.map((method, i) => (
                <div key={i} className="text-xs bg-gray-800 px-2 py-1 rounded">
                  <span className="text-yellow-400">{method.name}</span>
                  <span className="text-gray-500">({method.params?.join(', ')})</span>
                  <span className="text-purple-400 ml-1">→ {method.returnType}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {node!.linesOfCode && (
          <div className="flex items-center justify-between text-sm border-t border-gray-700 pt-3">
            <span className="text-gray-400">Lines of Code:</span>
            <span className="text-white font-mono">{node!.linesOfCode}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Main Component Inner
// ============================================================================

const WorkspaceDiagramViewerInner: React.FC<WorkspaceDiagramViewerProps & {
  diagramNodes: DiagramNode[];
  diagramEdges: DiagramEdge[];
}> = ({ diagramNodes, diagramEdges, searchQuery, onNodeClick }) => {
  const [selectedNode, setSelectedNode] = useState<DiagramNode | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<DiagramEdge | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState(searchQuery || '');
  const [filterType, setFilterType] = useState('all');
  const [groupingEnabled, setGroupingEnabled] = useState(true); // 패키지 그룹화 활성화
  const [isPanning, setIsPanning] = useState(false); // 스페이스바 패닝 모드
  const [isFullscreen, setIsFullscreen] = useState(false); // 전체화면 모드
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { fitView, zoomIn, zoomOut } = useReactFlow();

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  // Listen for fullscreen change (e.g., user presses Escape)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement !== null);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Spacebar pan mode - hold spacebar + drag to pan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsPanning(true);
        document.body.style.cursor = 'grab';
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsPanning(false);
        document.body.style.cursor = '';
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      document.body.style.cursor = '';
    };
  }, []);

  // Calculate connected node IDs when a node or edge is selected
  const connectedNodeIds = useMemo(() => {
    const connected = new Set<string>();

    // If an edge is selected, highlight its source and target nodes
    if (selectedEdge) {
      connected.add(selectedEdge.source);
      connected.add(selectedEdge.target);
      return connected;
    }

    if (!selectedNodeId) return connected;

    connected.add(selectedNodeId); // Include the selected node itself

    // Find all edges connected to the selected node
    for (const edge of diagramEdges) {
      if (edge.source === selectedNodeId) {
        connected.add(edge.target);
      }
      if (edge.target === selectedNodeId) {
        connected.add(edge.source);
      }
    }

    return connected;
  }, [selectedNodeId, selectedEdge, diagramEdges]);

  // Update search term when prop changes
  useEffect(() => {
    if (searchQuery !== undefined) {
      setSearchTerm(searchQuery);
    }
  }, [searchQuery]);

  // Check if any selection is active (node or edge)
  const hasSelection = selectedNodeId !== null || selectedEdge !== null;

  // Helper: Extract package/directory from path
  const getPackageFromPath = (filePath?: string): string => {
    if (!filePath) return 'other';

    // Handle both absolute and relative paths
    // Example: /mnt/d/NCO-Dashboard/src/components/chat/ChatBox.tsx -> components
    // Example: src/components/chat/ChatBox.tsx -> components

    // Find 'src/' in the path and extract what comes after
    const srcMatch = filePath.match(/\/src\/(.+)/);
    if (srcMatch) {
      const afterSrc = srcMatch[1];
      const parts = afterSrc.split('/');
      if (parts.length > 1) {
        return parts[0]; // e.g., 'components', 'pages', 'hooks'
      }
      return 'root'; // Files directly in src/
    }

    // Fallback: try relative path format
    const cleanPath = filePath.replace(/^src\//, '');
    const parts = cleanPath.split('/');
    if (parts.length > 1) {
      return parts[0];
    }
    return 'root';
  };

  // Convert to ReactFlow nodes with selection state and package grouping
  const convertedNodes = useMemo(() => {
    console.log('[Selection] Converting nodes, groupingEnabled:', groupingEnabled, 'selectedNodeId:', selectedNodeId);

    if (!groupingEnabled) {
      // Original flat layout without grouping
      return diagramNodes.map((node, index) => {
        const columns = Math.max(4, Math.ceil(Math.sqrt(diagramNodes.length)));
        const row = Math.floor(index / columns);
        const col = index % columns;

        const isClassType = ['class', 'interface', 'type', 'enum', 'component', 'hook', 'util'].includes(node.type);
        const isSelected = selectedNodeId === node.id;
        const isConnected = connectedNodeIds.has(node.id);
        const isDimmed = hasSelection && !isConnected;

        return {
          id: node.id,
          type: isClassType ? 'classNode' : 'fileNode',
          position: { x: col * 280, y: row * 200 },
          data: { ...node, label: node.label, isSelected, isConnected, isDimmed },
          style: isDimmed ? { opacity: 0.2, transition: 'opacity 0.3s ease' } : { opacity: 1, transition: 'opacity 0.3s ease' },
        };
      });
    }

    // Group nodes by package
    const packageGroups = new Map<string, DiagramNode[]>();
    diagramNodes.forEach(node => {
      const pkg = getPackageFromPath(node.path);
      if (!packageGroups.has(pkg)) {
        packageGroups.set(pkg, []);
      }
      packageGroups.get(pkg)!.push(node);
    });

    // Sort packages by node count (largest first)
    const sortedPackages = Array.from(packageGroups.entries())
      .sort((a, b) => b[1].length - a[1].length);

    const allNodes: Array<{
      id: string;
      type: string;
      position: { x: number; y: number };
      data: Record<string, unknown>;
      style?: React.CSSProperties;
      parentId?: string;
      extent?: 'parent';
      expandParent?: boolean;
      draggable?: boolean;
    }> = [];

    // Layout constants - optimized for better horizontal distribution
    const GROUP_PADDING = 70;
    const NODE_WIDTH = 180;
    const NODE_HEIGHT = 100;
    const NODES_PER_ROW = 4; // More nodes per row within each group
    const GROUP_GAP_X = 100; // Larger horizontal gap between groups
    const GROUP_GAP_Y = 120; // Larger vertical gap between groups
    const GROUPS_PER_ROW = 4; // More groups per row for better horizontal spread
    const MAX_NODES_PER_GROUP = 20; // Limit nodes shown per group for large packages

    // Calculate dynamic layout based on total groups
    const totalGroups = sortedPackages.length;
    const actualGroupsPerRow = Math.min(GROUPS_PER_ROW, Math.ceil(Math.sqrt(totalGroups * 1.5)));

    // Track cumulative positions for variable-sized groups
    let currentRow = 0;
    let currentCol = 0;
    let currentRowMaxHeight = 0;
    let currentX = 0;
    let currentY = 0;

    sortedPackages.forEach(([packageName, nodes], groupIndex) => {
      // Limit nodes for very large packages
      const displayNodes = nodes.slice(0, MAX_NODES_PER_GROUP);
      const hasMore = nodes.length > MAX_NODES_PER_GROUP;

      // Calculate group size based on number of nodes (limited)
      const nodesPerRow = Math.min(displayNodes.length, NODES_PER_ROW);
      const numRows = Math.ceil(displayNodes.length / NODES_PER_ROW);
      const groupWidth = Math.max(250, nodesPerRow * (NODE_WIDTH + 20) + GROUP_PADDING * 2);
      const groupHeight = Math.max(150, numRows * (NODE_HEIGHT + 20) + GROUP_PADDING + 60); // +60 for header

      // Check if we need to move to next row
      if (currentCol >= actualGroupsPerRow) {
        currentCol = 0;
        currentRow++;
        currentX = 0;
        currentY += currentRowMaxHeight + GROUP_GAP_Y;
        currentRowMaxHeight = 0;
      }

      const groupX = currentX;
      const groupY = currentY;

      // Update tracking variables
      currentX += groupWidth + GROUP_GAP_X;
      currentCol++;
      currentRowMaxHeight = Math.max(currentRowMaxHeight, groupHeight);

      // Create group node
      const groupId = `group-${packageName}`;
      allNodes.push({
        id: groupId,
        type: 'packageGroup',
        position: { x: groupX, y: groupY },
        data: {
          label: packageName,
          packagePath: packageName,
          nodeCount: hasMore ? `${displayNodes.length}+` : nodes.length,
          totalCount: nodes.length,
          color: getPackageColor(packageName),
        },
        style: {
          width: groupWidth,
          height: groupHeight,
          zIndex: -1,
        },
        draggable: true,
      });

      // Create child nodes within the group (limited to MAX_NODES_PER_GROUP)
      displayNodes.forEach((node, nodeIndex) => {
        const nodeRow = Math.floor(nodeIndex / NODES_PER_ROW);
        const nodeCol = nodeIndex % NODES_PER_ROW;

        const isClassType = ['class', 'interface', 'type', 'enum', 'component', 'hook', 'util'].includes(node.type);
        const isSelected = selectedNodeId === node.id;
        const isConnected = connectedNodeIds.has(node.id);
        const isDimmed = hasSelection && !isConnected;

        allNodes.push({
          id: node.id,
          type: isClassType ? 'classNode' : 'fileNode',
          position: {
            x: GROUP_PADDING + nodeCol * (NODE_WIDTH + 20),
            y: GROUP_PADDING + 30 + nodeRow * (NODE_HEIGHT + 20), // +30 for larger header
          },
          data: { ...node, label: node.label, isSelected, isConnected, isDimmed },
          style: isDimmed ? { opacity: 0.2, transition: 'opacity 0.3s ease' } : { opacity: 1, transition: 'opacity 0.3s ease' },
          parentId: groupId,
          extent: 'parent',
          expandParent: true,
          draggable: true,
        });
      });
    });

    return allNodes;
  }, [diagramNodes, selectedNodeId, selectedEdge, connectedNodeIds, hasSelection, groupingEnabled]);

  // Convert to ReactFlow edges with selection highlighting
  const convertedEdges = useMemo(() => {
    return diagramEdges.map((edge, index) => {
      const edgeId = `e-${index}`;
      const baseEdgeStyle: Record<string, React.CSSProperties> = {
        inheritance: { stroke: '#3b82f6', strokeWidth: 2 },
        composition: { stroke: '#f59e0b', strokeWidth: 2 },
        aggregation: { stroke: '#10b981', strokeWidth: 2 },
        dependency: { stroke: '#94a3b8', strokeWidth: 2, strokeDasharray: '5,5' },
        import: { stroke: '#8b5cf6', strokeWidth: 2 },
      };

      // Check if this edge is selected
      const isSelectedEdge = selectedEdgeId === edgeId;

      // Check if this edge is connected to the selected node
      const isConnectedToSelectedNode = selectedNodeId !== null &&
        (edge.source === selectedNodeId || edge.target === selectedNodeId);

      // Edge is highlighted if selected OR connected to selected node
      const isHighlighted = isSelectedEdge || isConnectedToSelectedNode;

      // Edge is dimmed if there's a selection but this edge isn't part of it
      const isDimmedEdge = hasSelection && !isHighlighted;

      // Highlight style for selected/connected edges
      const highlightStyle: React.CSSProperties = isHighlighted ? {
        stroke: isSelectedEdge ? '#22c55e' : '#fbbf24', // Green for selected edge, Yellow for connected
        strokeWidth: isSelectedEdge ? 5 : 4,
        filter: isSelectedEdge
          ? 'drop-shadow(0 0 12px rgba(34, 197, 94, 0.9))'
          : 'drop-shadow(0 0 8px rgba(251, 191, 36, 0.8))',
      } : {};

      const baseStyle = baseEdgeStyle[edge.type] || { stroke: '#94a3b8', strokeWidth: 2 };
      const finalStyle: React.CSSProperties = {
        ...baseStyle,
        ...highlightStyle,
        opacity: isDimmedEdge ? 0.1 : 1,
        transition: 'opacity 0.3s ease, stroke-width 0.3s ease',
        cursor: 'pointer',
      };

      return {
        id: edgeId,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: isHighlighted || edge.type === 'dependency',
        style: finalStyle,
        label: isHighlighted ? edge.label : (isDimmedEdge ? '' : edge.label),
        labelStyle: {
          fill: isSelectedEdge ? '#22c55e' : (isConnectedToSelectedNode ? '#fbbf24' : '#9ca3af'),
          fontSize: isHighlighted ? 12 : 10,
          fontWeight: isHighlighted ? 'bold' : 'normal',
        },
        labelBgStyle: isSelectedEdge ? { fill: '#065f46', fillOpacity: 0.9 } : undefined,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isSelectedEdge ? '#22c55e' : (isConnectedToSelectedNode ? '#fbbf24' : (baseStyle.stroke as string || '#94a3b8')),
          width: isHighlighted ? 20 : 15,
          height: isHighlighted ? 20 : 15,
        },
        zIndex: isSelectedEdge ? 2000 : (isConnectedToSelectedNode ? 1000 : 0),
        data: edge, // Store original edge data for click handler
      };
    });
  }, [diagramEdges, selectedNodeId, selectedEdgeId, hasSelection]);

  // Filter nodes (always include group nodes if grouping is enabled)
  const filteredNodes = useMemo(() => {
    // First pass: filter regular nodes
    const regularNodes = convertedNodes.filter((node) => {
      // Always include group nodes - they'll be filtered later if empty
      if (node.type === 'packageGroup') return true;

      const nodeData = node.data as unknown as DiagramNode;
      const label = (nodeData.label || '').toLowerCase();
      const path = (nodeData.path || '').toLowerCase();
      const nodeType = nodeData.type || '';

      const matchesSearch = searchTerm === '' ||
        label.includes(searchTerm.toLowerCase()) ||
        path.includes(searchTerm.toLowerCase());
      const matchesFilter = filterType === 'all' || nodeType === filterType;
      return matchesSearch && matchesFilter;
    });

    // If grouping is enabled, only include group nodes that have visible children
    if (groupingEnabled) {
      const visibleChildIds = new Set(
        regularNodes.filter(n => n.type !== 'packageGroup').map(n => n.parentId)
      );
      return regularNodes.filter(node => {
        if (node.type === 'packageGroup') {
          return visibleChildIds.has(node.id);
        }
        return true;
      });
    }

    return regularNodes;
  }, [convertedNodes, searchTerm, filterType, groupingEnabled]);

  // Filter edges to only include visible nodes
  const filteredEdges = useMemo(() => {
    const visibleNodeIds = new Set(filteredNodes.map(n => n.id));
    return convertedEdges.filter(
      edge => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)
    );
  }, [convertedEdges, filteredNodes]);

  // Track user-dragged positions to preserve them
  const [userPositions, setUserPositions] = useState<Map<string, { x: number; y: number }>>(new Map());

  // Handle node drag end - save user position
  const handleNodeDragStop = useCallback((_event: React.MouseEvent, node: Node) => {
    setUserPositions(prev => {
      const next = new Map(prev);
      next.set(node.id, node.position);
      return next;
    });
  }, []);

  // Reset positions to original layout
  const handleResetPositions = useCallback(() => {
    setUserPositions(new Map());
  }, []);

  // Apply user positions to filtered nodes
  const positionedNodes = useMemo(() => {
    return filteredNodes.map(node => {
      const userPos = userPositions.get(node.id);
      if (userPos) {
        return { ...node, position: userPos };
      }
      return node;
    });
  }, [filteredNodes, userPositions]);

  // Use positioned data
  const [nodes, setNodes, onNodesChange] = useNodesState(positionedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(filteredEdges);

  // Update nodes and edges when positioned data changes or selection changes
  useEffect(() => {
    console.log('[Selection] Updating nodes/edges, selectedNodeId:', selectedNodeId, 'nodes:', positionedNodes.length);
    setNodes(positionedNodes);
    setEdges(filteredEdges);
  }, [positionedNodes, filteredEdges, setNodes, setEdges, selectedNodeId]);

  const handleNodeClick = (_: React.MouseEvent, node: Node) => {
    const nodeData = node.data as unknown as DiagramNode;
    console.warn('🔥 [Selection] Node CLICKED:', node.id, nodeData.label);

    // Clear edge selection when clicking a node
    setSelectedEdgeId(null);
    setSelectedEdge(null);

    // Toggle selection if clicking the same node, otherwise select new node
    if (selectedNodeId === node.id) {
      console.warn('🔥 [Selection] DESELECTING node');
      setSelectedNodeId(null);
      setSelectedNode(null);
    } else {
      console.warn('🔥 [Selection] SELECTING node:', node.id);
      setSelectedNodeId(node.id);
      setSelectedNode(nodeData);
    }
    onNodeClick?.(nodeData);
  };

  // Handle edge click - select the edge and highlight connected nodes
  const handleEdgeClick = (_: React.MouseEvent, edge: { id: string; data?: DiagramEdge }) => {
    console.warn('🔥 [Selection] Edge CLICKED:', edge.id);

    // Clear node selection when clicking an edge
    setSelectedNodeId(null);
    setSelectedNode(null);

    // Toggle edge selection
    if (selectedEdgeId === edge.id) {
      console.warn('🔥 [Selection] DESELECTING edge');
      setSelectedEdgeId(null);
      setSelectedEdge(null);
    } else {
      console.warn('🔥 [Selection] SELECTING edge:', edge.id);
      setSelectedEdgeId(edge.id);
      // Find the original edge data
      const edgeIndex = parseInt(edge.id.replace('e-', ''));
      const edgeData = diagramEdges[edgeIndex];
      setSelectedEdge(edgeData || null);
    }
  };

  // Clear all selection when clicking on background
  const handlePaneClick = () => {
    setSelectedNodeId(null);
    setSelectedNode(null);
    setSelectedEdgeId(null);
    setSelectedEdge(null);
  };

  useEffect(() => {
    setTimeout(() => fitView({ padding: 0.2 }), 100);
  }, [fitView]);

  // Generate a key based on nodes, edges count, and grouping state
  const flowKey = `${filteredNodes.length}-${filteredEdges.length}-${groupingEnabled ? 'grouped' : 'flat'}`;

  return (
    <div
      ref={containerRef}
      className={`w-full h-full relative bg-gray-900 rounded-lg overflow-hidden ${isPanning ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      {/* Spacebar panning indicator */}
      {isPanning && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-blue-600 text-white rounded-lg shadow-lg flex items-center gap-2 text-sm font-medium animate-pulse">
          <Move className="w-4 h-4" />
          <span>패닝 모드 - 드래그하여 화면 이동</span>
        </div>
      )}
      <ReactFlow
        key={flowKey}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={2}
        panOnDrag={isPanning ? [0, 1, 2] : false}
        panOnScroll={true}
        selectionOnDrag={!isPanning}
        nodesDraggable={!isPanning}
        edgesUpdatable={false}
        edgesFocusable={true}
        defaultEdgeOptions={{
          type: 'smoothstep',
          animated: false,
          style: { stroke: '#94a3b8', strokeWidth: 2, cursor: 'pointer' },
        }}
        className="bg-gray-900"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="#374151"
        />

        <Controls
          position="bottom-left"
          showInteractive={false}
        />

        <MiniMap
          nodeColor={(node) => {
            // Handle group nodes
            if (node.type === 'packageGroup') {
              const groupData = node.data as unknown as PackageGroupData;
              const packageName = groupData.packagePath?.toLowerCase() || 'default';
              const colorMap: Record<string, string> = {
                'components': '#3b82f6',
                'pages': '#a855f7',
                'hooks': '#ec4899',
                'lib': '#22c55e',
                'stores': '#f97316',
                'context': '#06b6d4',
                'types': '#eab308',
                'utils': '#ef4444',
                'services': '#6366f1',
                'api': '#14b8a6',
              };
              return colorMap[packageName] || '#6b7280';
            }
            // Handle regular nodes
            const data = node.data as unknown as DiagramNode;
            switch (data.type) {
              case 'interface': return '#3b82f6';
              case 'enum': return '#a855f7';
              case 'type': return '#22c55e';
              case 'directory': return '#f59e0b';
              case 'file': return '#06b6d4';
              case 'component': return '#06b6d4';
              case 'hook': return '#ec4899';
              case 'util': return '#f97316';
              default: return '#eab308';
            }
          }}
          nodeStrokeWidth={3}
          zoomable
          pannable
          maskColor="rgba(15, 23, 42, 0.8)"
          position="bottom-right"
        />

        {/* Search Panel */}
        <Panel position="top-left">
          <div className="flex items-center gap-3 bg-gray-800/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-lg">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="노드 검색..."
                className="w-48 pl-9 pr-3 py-1.5 bg-gray-700 border border-gray-600 rounded-md text-white text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="pl-9 pr-8 py-1.5 bg-gray-700 border border-gray-600 rounded-md text-white text-sm appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">모든 유형</option>
                <option value="class">클래스</option>
                <option value="interface">인터페이스</option>
                <option value="type">타입</option>
                <option value="component">컴포넌트</option>
                <option value="hook">훅</option>
                <option value="file">파일</option>
                <option value="directory">디렉토리</option>
              </select>
            </div>

            {/* Package Grouping Toggle */}
            <button
              onClick={() => setGroupingEnabled(!groupingEnabled)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                groupingEnabled
                  ? 'bg-blue-600 text-white border border-blue-500'
                  : 'bg-gray-700 text-gray-300 border border-gray-600 hover:bg-gray-600'
              }`}
              title={groupingEnabled ? '패키지 그룹화 끄기' : '패키지 그룹화 켜기'}
            >
              <Layers className="w-4 h-4" />
              <span>그룹</span>
            </button>

            {/* Reset Positions Button */}
            {userPositions.size > 0 && (
              <button
                onClick={handleResetPositions}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-orange-600 text-white border border-orange-500 hover:bg-orange-700 transition-all"
                title="위치 초기화 (드래그한 노드를 원래 위치로)"
              >
                <Move className="w-4 h-4" />
                <span>위치 초기화</span>
              </button>
            )}

            <div className="text-sm text-gray-400">
              <span className="text-white font-medium">{filteredNodes.length}</span>
              <span className="mx-1">/</span>
              <span>{convertedNodes.length}</span>
              <span className="ml-1">노드</span>
              <span className="mx-2">|</span>
              <span className="text-white font-medium" data-testid="edge-count">{filteredEdges.length}</span>
              <span className="ml-1">연결</span>
            </div>
          </div>
        </Panel>

        {/* Selection Info Panel - Node */}
        {selectedNodeId && (
          <Panel position="bottom-left">
            <div
              data-testid="selection-info-panel"
              className="bg-yellow-900/90 backdrop-blur-sm px-4 py-3 rounded-lg shadow-lg border border-yellow-500/50"
            >
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-yellow-400 rounded-full animate-pulse" />
                <div className="text-sm">
                  <div className="text-yellow-200 font-medium">
                    선택된 노드: <span className="text-white">{diagramNodes.find(n => n.id === selectedNodeId)?.label}</span>
                  </div>
                  <div className="text-yellow-300/80 text-xs mt-1">
                    연결된 노드: <span className="text-white font-medium">{connectedNodeIds.size - 1}</span>개
                    <span className="mx-2">|</span>
                    연결된 엣지: <span className="text-white font-medium">
                      {diagramEdges.filter(e => e.source === selectedNodeId || e.target === selectedNodeId).length}
                    </span>개
                  </div>
                </div>
                <button
                  onClick={handlePaneClick}
                  className="ml-3 p-1.5 hover:bg-yellow-800 rounded transition-colors"
                  title="선택 해제"
                >
                  <X className="w-4 h-4 text-yellow-200" />
                </button>
              </div>
            </div>
          </Panel>
        )}

        {/* Selection Info Panel - Edge */}
        {selectedEdge && (
          <Panel position="bottom-left">
            <div
              data-testid="edge-selection-info-panel"
              className="bg-green-900/90 backdrop-blur-sm px-4 py-3 rounded-lg shadow-lg border border-green-500/50"
            >
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse" />
                <div className="text-sm">
                  <div className="text-green-200 font-medium flex items-center gap-2">
                    <span>선택된 연결:</span>
                    <span className="text-white font-bold">{diagramNodes.find(n => n.id === selectedEdge.source)?.label}</span>
                    <GitBranch className="w-3 h-3 text-green-400" />
                    <span className="text-white font-bold">{diagramNodes.find(n => n.id === selectedEdge.target)?.label}</span>
                  </div>
                  <div className="text-green-300/80 text-xs mt-1">
                    타입: <span className="text-white font-medium">{selectedEdge.type}</span>
                    {selectedEdge.label && (
                      <>
                        <span className="mx-2">|</span>
                        라벨: <span className="text-white font-medium">{selectedEdge.label}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={handlePaneClick}
                  className="ml-3 p-1.5 hover:bg-green-800 rounded transition-colors"
                  title="선택 해제"
                >
                  <X className="w-4 h-4 text-green-200" />
                </button>
              </div>
            </div>
          </Panel>
        )}

        {/* Zoom Controls */}
        <Panel position="top-right" className="flex gap-2">
          <button
            onClick={() => zoomIn()}
            className="p-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-white transition-colors"
            title="확대"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
          <button
            onClick={() => zoomOut()}
            className="p-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-white transition-colors"
            title="축소"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          <button
            onClick={() => fitView({ padding: 0.2 })}
            className="p-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-white transition-colors"
            title="전체 보기"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-white transition-colors"
            title={isFullscreen ? '전체화면 종료' : '전체화면'}
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Fullscreen className="w-5 h-5" />}
          </button>
        </Panel>
      </ReactFlow>

      <DetailPanel
        node={selectedNode}
        edge={selectedEdge}
        nodes={diagramNodes}
        onClose={() => {
          setSelectedNode(null);
          setSelectedNodeId(null);
          setSelectedEdge(null);
          setSelectedEdgeId(null);
        }}
      />
    </div>
  );
};

// ============================================================================
// Main Component with Data Fetching
// ============================================================================

export default function WorkspaceDiagramViewer({ workspace, diagramType, searchQuery, onNodeClick }: WorkspaceDiagramViewerProps) {
  const [diagramNodes, setDiagramNodes] = useState<DiagramNode[]>([]);
  const [diagramEdges, setDiagramEdges] = useState<DiagramEdge[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDiagramData() {
      setIsLoading(true);
      setError(null);

      try {
        // Try to fetch from API
        const response = await fetch(`/api/diagrams/workspace?workspace=${encodeURIComponent(workspace)}&type=${diagramType}`);

        if (response.ok) {
          const data = await response.json();
          setDiagramNodes(data.nodes || []);
          setDiagramEdges(data.edges || []);
        } else {
          // Generate sample data if API fails
          generateSampleData();
        }
      } catch (err) {
        console.log('Using sample diagram data');
        generateSampleData();
      } finally {
        setIsLoading(false);
      }
    }

    function generateSampleData() {
      // Generate sample nodes based on diagram type
      const sampleNodes: DiagramNode[] = [];
      const sampleEdges: DiagramEdge[] = [];

      if (diagramType === 'class' || diagramType === 'dependency') {
        // Generate component/hook/type structure
        const items = [
          { id: 'app', label: 'App', type: 'component' as const, path: 'src/App.tsx' },
          { id: 'main-layout', label: 'MainLayout', type: 'component' as const, path: 'src/components/layout/MainLayout.tsx' },
          { id: 'sidebar', label: 'Sidebar', type: 'component' as const, path: 'src/components/layout/Sidebar.tsx' },
          { id: 'workspace-analyzer', label: 'WorkspaceAnalyzerPage', type: 'component' as const, path: 'src/pages/WorkspaceAnalyzerPage.tsx' },
          { id: 'use-workspace', label: 'useWorkspace', type: 'hook' as const, path: 'src/context/WorkspaceContext.tsx' },
          { id: 'use-nco-task', label: 'useNCOTask', type: 'hook' as const, path: 'src/hooks/useNCOTask.ts' },
          { id: 'nco-client', label: 'NCOClient', type: 'class' as const, path: 'src/lib/nco-client.ts' },
          { id: 'task-type', label: 'Task', type: 'type' as const, path: 'src/types/api.ts' },
          { id: 'ai-provider', label: 'AIProvider', type: 'type' as const, path: 'src/types/api.ts' },
          { id: 'page-type', label: 'PageType', type: 'type' as const, path: 'src/types/app.ts' },
          { id: 'chat-store', label: 'ChatStore', type: 'class' as const, path: 'src/stores/chat-store.ts' },
          { id: 'issue-detector', label: 'IssueDetector', type: 'util' as const, path: 'src/lib/analyzer/issue-detector.ts' },
        ];

        items.forEach(item => {
          sampleNodes.push({
            id: item.id,
            label: item.label,
            type: item.type,
            path: item.path,
            properties: item.type === 'type' ? [
              { name: 'id', type: 'string', visibility: 'public' },
              { name: 'name', type: 'string', visibility: 'public' },
            ] : undefined,
            methods: ['class', 'component', 'hook'].includes(item.type) ? [
              { name: 'render', returnType: 'JSX', params: [] },
              { name: 'handleEvent', returnType: 'void', params: ['event'] },
            ] : undefined,
          });
        });

        // Add edges
        sampleEdges.push(
          { source: 'app', target: 'main-layout', type: 'composition' },
          { source: 'main-layout', target: 'sidebar', type: 'composition' },
          { source: 'workspace-analyzer', target: 'use-workspace', type: 'dependency' },
          { source: 'workspace-analyzer', target: 'issue-detector', type: 'import' },
          { source: 'use-nco-task', target: 'nco-client', type: 'dependency' },
          { source: 'nco-client', target: 'task-type', type: 'dependency' },
          { source: 'nco-client', target: 'ai-provider', type: 'dependency' },
          { source: 'app', target: 'page-type', type: 'dependency' },
          { source: 'chat-store', target: 'task-type', type: 'dependency' },
        );
      } else if (diagramType === 'file-structure') {
        // Generate file/directory structure
        const dirs = ['src', 'components', 'pages', 'lib', 'hooks', 'types'];
        const files = ['App.tsx', 'main.tsx', 'vite.config.ts'];

        dirs.forEach((dir, i) => {
          sampleNodes.push({
            id: `dir-${i}`,
            label: dir,
            type: 'directory',
            path: dir,
          });
        });

        files.forEach((file, i) => {
          sampleNodes.push({
            id: `file-${i}`,
            label: file,
            type: 'file',
            path: `src/${file}`,
          });
        });

        // Connect directories
        sampleEdges.push(
          { source: 'dir-0', target: 'dir-1', type: 'composition' },
          { source: 'dir-0', target: 'dir-2', type: 'composition' },
          { source: 'dir-0', target: 'dir-3', type: 'composition' },
        );
      } else {
        // Flow diagram - show data flow
        const flowItems = [
          { id: 'user', label: 'User', type: 'component' as const },
          { id: 'dashboard', label: 'Dashboard', type: 'component' as const },
          { id: 'api-client', label: 'API Client', type: 'class' as const },
          { id: 'nco-gateway', label: 'NCO Gateway', type: 'class' as const },
          { id: 'ai-workers', label: 'AI Workers', type: 'class' as const },
          { id: 'database', label: 'Database', type: 'type' as const },
        ];

        flowItems.forEach(item => {
          sampleNodes.push({
            id: item.id,
            label: item.label,
            type: item.type,
          });
        });

        sampleEdges.push(
          { source: 'user', target: 'dashboard', type: 'dependency', label: 'interact' },
          { source: 'dashboard', target: 'api-client', type: 'dependency', label: 'request' },
          { source: 'api-client', target: 'nco-gateway', type: 'dependency', label: 'HTTP' },
          { source: 'nco-gateway', target: 'ai-workers', type: 'dependency', label: 'dispatch' },
          { source: 'ai-workers', target: 'database', type: 'dependency', label: 'store' },
        );
      }

      setDiagramNodes(sampleNodes);
      setDiagramEdges(sampleEdges);
    }

    fetchDiagramData();
  }, [workspace, diagramType]);

  if (isLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          <span className="text-gray-400 text-sm">다이어그램 로딩 중...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900">
        <div className="text-red-400 text-center">
          <p>다이어그램 로딩 실패</p>
          <p className="text-sm text-gray-500 mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (diagramNodes.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900">
        <div className="text-gray-400 text-center">
          <p>표시할 노드가 없습니다</p>
          <p className="text-sm text-gray-500 mt-1">워크스페이스: {workspace}</p>
        </div>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <WorkspaceDiagramViewerInner
        workspace={workspace}
        diagramType={diagramType}
        diagramNodes={diagramNodes}
        diagramEdges={diagramEdges}
        searchQuery={searchQuery}
        onNodeClick={onNodeClick}
      />
    </ReactFlowProvider>
  );
}
