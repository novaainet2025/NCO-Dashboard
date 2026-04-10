/**
 * InteractiveDiagramViewer - 세계 최고의 다이어그램 뷰어
 *
 * 기능:
 * - 확대/축소/패닝 (마우스 휠, 버튼, 터치 제스처)
 * - 미니맵 네비게이션
 * - 노드 클릭 시 상세 정보 패널
 * - 검색/필터링
 * - 다크/라이트 테마 자동 지원
 */

import React, { useCallback, useMemo, useState, useEffect } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Node,
  Edge,
  BackgroundVariant,
  Panel,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Filter,
  X,
  FileCode,
  Folder,
  GitBranch,
  Box,
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

interface DiagramNode {
  id: string;
  label: string;
  type: 'class' | 'interface' | 'type' | 'enum' | 'file' | 'directory';
  properties?: Array<{ name: string; type: string; visibility: string }>;
  methods?: Array<{ name: string; returnType: string; params: string[] }>;
  path?: string;
  linesOfCode?: number;
  imports?: string[];
  exports?: string[];
  [key: string]: unknown; // Index signature for React Flow compatibility
}

interface DiagramEdge {
  source: string;
  target: string;
  type: 'inheritance' | 'composition' | 'aggregation' | 'dependency' | 'import';
  label?: string;
}

interface InteractiveDiagramViewerProps {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  diagramType: 'class' | 'file-structure' | 'dependency';
  onNodeClick?: (node: DiagramNode) => void;
}

// ============================================================================
// Custom Node Components
// ============================================================================

const ClassNode: React.FC<{ data: DiagramNode }> = ({ data }) => {
  const getIcon = () => {
    switch (data.type) {
      case 'interface':
        return <Box className="w-4 h-4 text-blue-400" />;
      case 'enum':
        return <GitBranch className="w-4 h-4 text-purple-400" />;
      case 'type':
        return <FileCode className="w-4 h-4 text-green-400" />;
      default:
        return <Box className="w-4 h-4 text-yellow-400" />;
    }
  };

  const getTypeColor = () => {
    switch (data.type) {
      case 'interface':
        return 'border-blue-500 bg-blue-900/30';
      case 'enum':
        return 'border-purple-500 bg-purple-900/30';
      case 'type':
        return 'border-green-500 bg-green-900/30';
      default:
        return 'border-yellow-500 bg-yellow-900/30';
    }
  };

  return (
    <div className={`min-w-[180px] rounded-lg border-2 ${getTypeColor()} shadow-lg`}>
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-card/50 rounded-t-lg">
        {getIcon()}
        <span className="font-bold text-white text-sm truncate">{data.label}</span>
        {data.type !== 'class' && (
          <span className="text-xs text-gray-400 ml-auto">«{data.type}»</span>
        )}
      </div>

      {/* Properties */}
      {data.properties && data.properties.length > 0 && (
        <div className="px-3 py-1 border-b border-border/50 text-xs">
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

      {/* Methods */}
      {data.methods && data.methods.length > 0 && (
        <div className="px-3 py-1 text-xs">
          {data.methods.slice(0, 4).map((method, i) => (
            <div key={i} className="text-gray-300 truncate">
              <span className="text-yellow-400">+</span>
              {method.name}():{' '}
              <span className="text-purple-400">{method.returnType?.slice(0, 10)}</span>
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

const FileNode: React.FC<{ data: DiagramNode }> = ({ data }) => {
  const isDirectory = data.type === 'directory';

  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 ${
        isDirectory ? 'border-amber-500 bg-amber-900/30' : 'border-cyan-500 bg-cyan-900/30'
      } shadow-lg min-w-[120px]`}
    >
      {isDirectory ? (
        <Folder className="w-4 h-4 text-amber-400" />
      ) : (
        <FileCode className="w-4 h-4 text-cyan-400" />
      )}
      <span className="text-white text-sm font-medium truncate max-w-[150px]">{data.label}</span>
    </div>
  );
};

const nodeTypes = {
  classNode: ClassNode,
  fileNode: FileNode,
};

// ============================================================================
// Detail Panel Component
// ============================================================================

const DetailPanel: React.FC<{
  node: DiagramNode | null;
  onClose: () => void;
}> = ({ node, onClose }) => {
  if (!node) return null;

  return (
    <div className="absolute right-4 top-4 w-80 bg-background border border-border rounded-lg shadow-2xl z-50 max-h-[80vh] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <Box className="w-5 h-5 text-blue-400" />
          <span className="font-bold text-white">{node.label}</span>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Content */}
      <div className="p-4 overflow-y-auto max-h-[60vh] space-y-4">
        {/* Type Badge */}
        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-sm">Type:</span>
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${
              node.type === 'interface'
                ? 'bg-blue-600'
                : node.type === 'enum'
                  ? 'bg-purple-600'
                  : node.type === 'type'
                    ? 'bg-green-600'
                    : 'bg-yellow-600'
            }`}
          >
            {node.type}
          </span>
        </div>

        {/* Path */}
        {node.path && (
          <div>
            <span className="text-gray-400 text-sm block mb-1">Path:</span>
            <code className="text-xs text-cyan-400 bg-card px-2 py-1 rounded block truncate">
              {node.path}
            </code>
          </div>
        )}

        {/* Properties */}
        {node.properties && node.properties.length > 0 && (
          <div>
            <span className="text-gray-400 text-sm block mb-2">
              Properties ({node.properties.length}):
            </span>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {node.properties.map((prop, i) => (
                <div key={i} className="text-xs bg-card px-2 py-1 rounded flex justify-between">
                  <span className="text-white">{prop.name}</span>
                  <span className="text-green-400">{prop.type?.slice(0, 20)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Methods */}
        {node.methods && node.methods.length > 0 && (
          <div>
            <span className="text-gray-400 text-sm block mb-2">
              Methods ({node.methods.length}):
            </span>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {node.methods.map((method, i) => (
                <div key={i} className="text-xs bg-card px-2 py-1 rounded">
                  <span className="text-yellow-400">{method.name}</span>
                  <span className="text-gray-500">({method.params?.join(', ')})</span>
                  <span className="text-purple-400 ml-1">→ {method.returnType}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats */}
        {node.linesOfCode && (
          <div className="flex items-center justify-between text-sm border-t border-border pt-3">
            <span className="text-gray-400">Lines of Code:</span>
            <span className="text-white font-mono">{node.linesOfCode}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Search Panel Component
// ============================================================================

const SearchPanel: React.FC<{
  searchTerm: string;
  onSearchChange: (term: string) => void;
  filterType: string;
  onFilterChange: (type: string) => void;
  nodeCount: number;
  filteredCount: number;
}> = ({ searchTerm, onSearchChange, filterType, onFilterChange, nodeCount, filteredCount }) => {
  return (
    <div className="flex items-center gap-3 bg-card/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-lg">
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search nodes..."
          className="w-48 pl-9 pr-3 py-1.5 bg-gray-700 border border-border rounded-md text-white text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Filter Dropdown */}
      <div className="relative">
        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <select
          value={filterType}
          onChange={(e) => onFilterChange(e.target.value)}
          className="pl-9 pr-8 py-1.5 bg-gray-700 border border-border rounded-md text-white text-sm appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Types</option>
          <option value="class">Classes</option>
          <option value="interface">Interfaces</option>
          <option value="type">Types</option>
          <option value="enum">Enums</option>
          <option value="file">Files</option>
          <option value="directory">Directories</option>
        </select>
      </div>

      {/* Count Badge */}
      <div className="text-sm text-gray-400">
        <span className="text-white font-medium">{filteredCount}</span>
        <span className="mx-1">/</span>
        <span>{nodeCount}</span>
        <span className="ml-1">nodes</span>
      </div>
    </div>
  );
};

// ============================================================================
// Main Component
// ============================================================================

const InteractiveDiagramViewerInner: React.FC<InteractiveDiagramViewerProps> = ({
  nodes: inputNodes,
  edges: inputEdges,
  diagramType,
  onNodeClick,
}) => {
  const [selectedNode, setSelectedNode] = useState<DiagramNode | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const { fitView, zoomIn, zoomOut } = useReactFlow();

  // Convert input nodes to React Flow nodes
  const convertedNodes = useMemo(() => {
    return inputNodes.map((node, index) => {
      // Calculate position in a grid layout
      const columns = Math.ceil(Math.sqrt(inputNodes.length));
      const row = Math.floor(index / columns);
      const col = index % columns;

      const isClassType = ['class', 'interface', 'type', 'enum'].includes(node.type);

      return {
        id: node.id,
        type: isClassType ? 'classNode' : 'fileNode',
        position: { x: col * 250, y: row * 150 },
        data: node,
      };
    });
  }, [inputNodes]);

  // Convert input edges to React Flow edges
  const convertedEdges = useMemo(() => {
    return inputEdges.map((edge, index) => {
      const edgeStyle = {
        inheritance: { stroke: '#3b82f6', strokeWidth: 2 },
        composition: { stroke: '#f59e0b', strokeWidth: 2 },
        aggregation: { stroke: '#10b981', strokeWidth: 2 },
        dependency: { stroke: '#6b7280', strokeDasharray: '5,5' },
        import: { stroke: '#8b5cf6', strokeWidth: 1 },
      };

      return {
        id: `e-${index}`,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: edge.type === 'dependency',
        style: edgeStyle[edge.type] || { stroke: '#6b7280' },
        label: edge.label,
        labelStyle: { fill: '#9ca3af', fontSize: 10 },
      };
    });
  }, [inputEdges]);

  // Filter nodes based on search and filter
  const filteredNodes = useMemo(() => {
    return convertedNodes.filter((node) => {
      const matchesSearch =
        searchTerm === '' || node.data.label.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = filterType === 'all' || node.data.type === filterType;
      return matchesSearch && matchesFilter;
    });
  }, [convertedNodes, searchTerm, filterType]);

  // Filter edges to only include visible nodes
  const filteredEdges = useMemo(() => {
    const visibleNodeIds = new Set(filteredNodes.map((n) => n.id));
    return convertedEdges.filter(
      (edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)
    );
  }, [convertedEdges, filteredNodes]);

  const [nodes, setNodes, onNodesChange] = useNodesState(filteredNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(filteredEdges);

  // Update nodes when filter changes
  useEffect(() => {
    setNodes(filteredNodes);
    setEdges(filteredEdges);
  }, [filteredNodes, filteredEdges, setNodes, setEdges]);

  // Handle node click
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedNode(node.data as unknown as DiagramNode);
      onNodeClick?.(node.data as unknown as DiagramNode);
    },
    [onNodeClick]
  );

  // Fit view on initial load
  useEffect(() => {
    setTimeout(() => fitView({ padding: 0.2 }), 100);
  }, [fitView]);

  return (
    <div className="w-full h-full relative bg-background rounded-lg overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.1}
        maxZoom={2}
        defaultViewport={{ x: 0, y: 0, zoom: 0.5 }}
        className="bg-background"
      >
        {/* Background Grid */}
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#374151" />

        {/* Controls */}
        <Controls position="bottom-left" showInteractive={false} />

        {/* Minimap */}
        <MiniMap
          nodeColor={(node) => {
            const data = node.data as unknown as DiagramNode;
            switch (data.type) {
              case 'interface':
                return '#3b82f6';
              case 'enum':
                return '#a855f7';
              case 'type':
                return '#22c55e';
              case 'directory':
                return '#f59e0b';
              case 'file':
                return '#06b6d4';
              default:
                return '#eab308';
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
          <SearchPanel
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            filterType={filterType}
            onFilterChange={setFilterType}
            nodeCount={convertedNodes.length}
            filteredCount={filteredNodes.length}
          />
        </Panel>

        {/* Custom Zoom Controls */}
        <Panel position="top-right" className="flex gap-2">
          <button
            onClick={() => zoomIn()}
            className="p-2 bg-card hover:bg-gray-700 border border-border rounded-lg text-white transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
          <button
            onClick={() => zoomOut()}
            className="p-2 bg-card hover:bg-gray-700 border border-border rounded-lg text-white transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          <button
            onClick={() => fitView({ padding: 0.2 })}
            className="p-2 bg-card hover:bg-gray-700 border border-border rounded-lg text-white transition-colors"
            title="Fit View"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
        </Panel>
      </ReactFlow>

      {/* Detail Panel */}
      <DetailPanel node={selectedNode} onClose={() => setSelectedNode(null)} />
    </div>
  );
};

// Wrap with ReactFlowProvider
const InteractiveDiagramViewer: React.FC<InteractiveDiagramViewerProps> = (props) => {
  return (
    <ReactFlowProvider>
      <InteractiveDiagramViewerInner {...props} />
    </ReactFlowProvider>
  );
};

export default InteractiveDiagramViewer;
