import React, { useCallback, useEffect, useMemo, useState, lazy, Suspense } from 'react';
import {
  extractClassInfo,
  generateClassDiagramFromClasses,
} from '@/lib/diagram/dependency-analyzer';
import Mermaid from '@/components/common/Mermaid';
import { Eye, LayoutGrid, Loader2 } from 'lucide-react';

// Lazy load InteractiveDiagramViewer for better performance
const InteractiveDiagramViewer = lazy(() => import('./InteractiveDiagramViewer'));

interface WorkspaceOption {
  id?: string;
  name: string;
  path: string;
}

type DiagramType = 'class' | 'file-structure' | 'dependency';
type ViewMode = 'mermaid' | 'interactive';

interface ClassInfo {
  name: string;
  type: 'class' | 'interface' | 'type' | 'enum';
  properties?: Array<{ name: string; type: string; visibility: string }>;
  methods?: Array<{ name: string; returnType: string; params: string[] }>;
  filePath?: string;
  extends?: string;
  implements?: string[];
}

interface DependencyData {
  nodes: Array<{
    id: string;
    label: string;
    path: string;
    type: string;
    linesOfCode?: number;
    imports?: string[];
    exports?: string[];
  }>;
  edges: Array<{
    source: string;
    target: string;
    type: string;
  }>;
  stats?: {
    totalFiles: number;
    totalDependencies: number;
    circularCount: number;
  };
}

const UMLDiagramView: React.FC = () => {
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [selectedWorkspacePath, setSelectedWorkspacePath] = useState<string>('');
  const [relativePath, setRelativePath] = useState<string>('.');
  const [diagram, setDiagram] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [diagramType, setDiagramType] = useState<DiagramType>('class');
  const [viewMode, setViewMode] = useState<ViewMode>('interactive');

  // Store raw data for interactive view
  const [classData, setClassData] = useState<ClassInfo[]>([]);
  const [dependencyData, setDependencyData] = useState<DependencyData | null>(null);
  const [fileStructureData, setFileStructureData] = useState<any>(null);

  const normalizedPath = useMemo(() => {
    try {
      const workspacePath = selectedWorkspacePath;
      const workspacePrefix = (
        typeof workspacePath === 'string' ? workspacePath : String(workspacePath || '')
      )
        .trim()
        .replace(/\/$/, '');
      const trimmed = String(relativePath || '.')
        .trim()
        .replace(/^\//, '');

      if (trimmed === '.' || trimmed === '') {
        return workspacePrefix || '/mnt/d/NCO-Dashboard';
      }

      if (!workspacePrefix) return trimmed;
      return `${workspacePrefix}/${trimmed}`;
    } catch (error) {
      // [REMOVED] console.error('[UMLDiagramView] Error normalizing path:', error);
      return String(relativePath || '.').trim();
    }
  }, [relativePath, selectedWorkspacePath]);

  const fetchWorkspaces = useCallback(async () => {
    try {
      const res = await fetch('/api/file-tree/workspaces');
      if (!res.ok) return;
      const data = await res.json();
      const rawList: unknown[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.workspaces)
          ? data.workspaces
          : [];

      const options: WorkspaceOption[] = rawList
        .map((item: any) => {
          if (typeof item === 'string') {
            const name = item.split('/').filter(Boolean).pop() || item;
            return { name, path: String(item) };
          }
          if (item && typeof item === 'object') {
            const name = String(item.name || item.id || item.path || 'workspace');
            const path = String(item.path || item.name || '');
            return { id: item.id ? String(item.id) : undefined, name, path };
          }
          return { name: 'workspace', path: '' };
        })
        .filter((opt) => opt.path && typeof opt.path === 'string');

      if (options.length > 0) {
        setWorkspaces(options);
        const firstPath = String(options[0].path || '');
        setSelectedWorkspacePath((prev) => {
          const prevStr = typeof prev === 'string' ? prev : String(prev || '');
          return prevStr || firstPath;
        });
        if (!relativePath || relativePath === 'src') {
          setRelativePath('.');
        }
      }
    } catch (err) {
      // [REMOVED] console.error('Failed to load workspaces', err);
    }
  }, [relativePath]);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    setDiagram('');
    setClassData([]);
    setDependencyData(null);
    setFileStructureData(null);

    try {
      let targetPath = normalizedPath || '.';
      if (
        targetPath === '.' ||
        targetPath === '/mnt/d/NCO-Dashboard' ||
        targetPath.endsWith('/.')
      ) {
        targetPath = selectedWorkspacePath || '/mnt/d/NCO-Dashboard';
      }
      // [REMOVED] console.log(`[UMLDiagramView] Generating ${diagramType} diagram for path: ${targetPath}`);

      if (diagramType === 'class') {
        await generateClassDiagram(targetPath);
      } else if (diagramType === 'file-structure') {
        await generateFileStructureOnly(targetPath);
      } else if (diagramType === 'dependency') {
        await generateDependencyDiagram(targetPath);
      }
    } catch (err) {
      // [REMOVED] console.error("Failed to generate diagram:", err);
      setError(
        'An unexpected error occurred while generating the diagram. See console for details.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const generateClassDiagram = async (targetPath: string) => {
    // [REMOVED] console.log(`[UMLDiagramView] Generating class diagram for path: ${targetPath}`);
    const classInfo = await extractClassInfo(targetPath);
    // [REMOVED] console.log(`[UMLDiagramView] Extracted ${classInfo.length} classes/interfaces/types`);

    if (classInfo.length === 0) {
      setError(
        `"${targetPath}" 경로에서 클래스/인터페이스/타입을 찾지 못했습니다. 파일 구조 다이어그램으로 변경해보세요.`
      );
      return;
    }

    // Store raw data for interactive view
    setClassData(classInfo);

    const mermaidCode = generateClassDiagramFromClasses(classInfo);
    // [REMOVED] console.log('[UMLDiagramView] Mermaid code generated:', mermaidCode.substring(0, 200));
    setDiagram(mermaidCode);
  };

  const generateFileStructureOnly = async (targetPath: string) => {
    // [REMOVED] console.log(`[UMLDiagramView] Generating file structure diagram for path: ${targetPath}`);
    try {
      const structureResponse = await fetch('/api/file-tree/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: targetPath,
          showHidden: false,
          depth: 5,
        }),
      });

      if (structureResponse.ok) {
        const structure = await structureResponse.json();
        // [REMOVED] console.log('[UMLDiagramView] File structure received:', structure);

        // Store raw data for interactive view
        setFileStructureData(structure);

        const fileStructureDiagram = generateFileStructureDiagram(structure, targetPath);
        if (fileStructureDiagram) {
          // [REMOVED] console.log('[UMLDiagramView] Generated file structure diagram');
          setDiagram(fileStructureDiagram);
          return;
        }
      }
      setError(`"${targetPath}" 경로의 파일 구조를 읽을 수 없습니다. 경로를 확인하세요.`);
    } catch (structureErr) {
      // [REMOVED] console.warn('[UMLDiagramView] Failed to generate file structure diagram:', structureErr);
      setError('파일 구조 다이어그램 생성에 실패했습니다.');
    }
  };

  const generateDependencyDiagram = async (targetPath: string) => {
    // [REMOVED] console.log(`[UMLDiagramView] Generating dependency diagram for path: ${targetPath}`);
    try {
      const response = await fetch('/api/diagram/dependencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: targetPath }),
      });

      if (response.ok) {
        const data = await response.json();
        // Dependency data received

        // Store raw data for interactive view
        setDependencyData(data);

        const depDiagram = generateSimpleDependencyDiagram(data);
        setDiagram(depDiagram);
        return;
      }
      setError('의존성 분석에 실패했습니다. 경로를 확인하세요.');
    } catch (err) {
      // [REMOVED] console.warn('[UMLDiagramView] Failed to generate dependency diagram:', err);
      setError('의존성 다이어그램 생성에 실패했습니다.');
    }
  };

  const generateSimpleDependencyDiagram = (data: DependencyData): string => {
    const lines = ['graph TD'];

    if (data.nodes && Array.isArray(data.nodes) && data.nodes.length > 0) {
      // Show more nodes for dependency graph
      const nodesToShow = data.nodes.slice(0, 50);
      for (const node of nodesToShow) {
        const label = (node.label || node.id).replace(/["\[\]{}]/g, '').slice(0, 30);
        lines.push(`    ${node.id}["${label}"]`);
      }

      if (data.edges && Array.isArray(data.edges)) {
        const edgesToShow = data.edges.slice(0, 80);
        for (const edge of edgesToShow) {
          lines.push(`    ${edge.source} --> ${edge.target}`);
        }
      }
    }

    if (lines.length === 1) {
      lines.push('    A["No dependencies found"]');
    }

    return lines.join('\n');
  };

  const generateFileStructureDiagram = (structure: any, basePath: string): string | null => {
    if (!structure) {
      return null;
    }

    const lines: string[] = ['graph TD'];
    const nodeIds = new Map<string, string>();
    let nodeCounter = 0;
    const MAX_TOTAL_NODES = 100;

    function getNodeId(path: string): string {
      if (!nodeIds.has(path)) {
        nodeIds.set(path, `node_${nodeCounter}`);
        nodeCounter++;
      }
      return nodeIds.get(path)!;
    }

    function sanitizeLabel(label: string): string {
      return label
        .replace(/"/g, "'")
        .replace(/\n/g, ' ')
        .replace(/[\[\]{}]/g, '')
        .slice(0, 60);
    }

    function traverse(node: any, parentId: string | null = null, depth: number = 0) {
      if (nodeCounter >= MAX_TOTAL_NODES) return;
      if (!node) return;

      const nodePath = node.path || node.name || 'root';
      const nodeId = getNodeId(nodePath);
      const nodeName = node.name || 'root';
      const nodeType = node.type === 'directory' ? '📁' : '📄';
      const displayName = sanitizeLabel(`${nodeType} ${nodeName}`);

      lines.push(`    ${nodeId}["${displayName}"]`);

      if (parentId) {
        lines.push(`    ${parentId} --> ${nodeId}`);
      }

      if (
        node.type === 'directory' &&
        node.children &&
        Array.isArray(node.children) &&
        node.children.length > 0
      ) {
        const remainingBudget = MAX_TOTAL_NODES - nodeCounter;
        const maxChildrenForDepth = Math.max(5, 15 - depth * 3);
        const maxChildren = Math.min(maxChildrenForDepth, remainingBudget);

        const childrenToShow = node.children.slice(0, maxChildren);
        for (const child of childrenToShow) {
          if (nodeCounter >= MAX_TOTAL_NODES) break;
          traverse(child, nodeId, depth + 1);
        }
        if (node.children.length > maxChildren && nodeCounter < MAX_TOTAL_NODES) {
          const moreId = getNodeId(`${nodePath}/...more`);
          const remaining = node.children.length - maxChildren;
          lines.push(`    ${moreId}["... ${remaining} more"]`);
          lines.push(`    ${nodeId} --> ${moreId}`);
        }
      }
    }

    traverse(structure);

    if (nodeCounter >= MAX_TOTAL_NODES) {
      // [REMOVED] console.log(`[UMLDiagramView] File structure truncated at ${MAX_TOTAL_NODES} nodes for readability`);
    }

    return lines.length > 1 ? lines.join('\n') : null;
  };

  // Convert data to InteractiveDiagramViewer format
  const interactiveNodes = useMemo(() => {
    if (diagramType === 'class' && classData.length > 0) {
      return classData.slice(0, 100).map((cls) => ({
        id: cls.name,
        label: cls.name,
        type: cls.type,
        properties: cls.properties,
        methods: cls.methods,
        path: cls.filePath,
      }));
    }

    if (diagramType === 'dependency' && dependencyData) {
      return dependencyData.nodes.slice(0, 100).map((node) => ({
        id: node.id,
        label: node.label,
        type: 'file' as const,
        path: node.path,
        linesOfCode: node.linesOfCode,
        imports: node.imports,
        exports: node.exports,
      }));
    }

    if (diagramType === 'file-structure' && fileStructureData) {
      const nodes: any[] = [];
      const collectNodes = (node: any, depth = 0) => {
        if (nodes.length >= 100 || depth > 4) return;
        nodes.push({
          id: node.path || node.name,
          label: node.name,
          type: node.type === 'directory' ? 'directory' : 'file',
          path: node.path,
        });
        if (node.children && depth < 4) {
          node.children.slice(0, 10).forEach((child: any) => collectNodes(child, depth + 1));
        }
      };
      collectNodes(fileStructureData);
      return nodes;
    }

    return [];
  }, [diagramType, classData, dependencyData, fileStructureData]);

  const interactiveEdges = useMemo(() => {
    if (diagramType === 'class' && classData.length > 0) {
      const edges: any[] = [];
      const classNames = new Set(classData.map((c) => c.name));

      classData.forEach((cls) => {
        if (cls.extends && classNames.has(cls.extends)) {
          edges.push({
            source: cls.extends,
            target: cls.name,
            type: 'inheritance',
          });
        }
        cls.implements?.forEach((impl) => {
          if (classNames.has(impl)) {
            edges.push({
              source: impl,
              target: cls.name,
              type: 'dependency',
            });
          }
        });
      });
      return edges.slice(0, 200);
    }

    if (diagramType === 'dependency' && dependencyData) {
      return dependencyData.edges.slice(0, 200).map((edge) => ({
        source: edge.source,
        target: edge.target,
        type: 'import' as const,
      }));
    }

    if (diagramType === 'file-structure' && fileStructureData) {
      const edges: any[] = [];
      const collectEdges = (node: any, parentId: string | null, depth = 0) => {
        if (edges.length >= 150 || depth > 4) return;
        const nodeId = node.path || node.name;
        if (parentId) {
          edges.push({
            source: parentId,
            target: nodeId,
            type: 'composition',
          });
        }
        if (node.children && depth < 4) {
          node.children
            .slice(0, 10)
            .forEach((child: any) => collectEdges(child, nodeId, depth + 1));
        }
      };
      collectEdges(fileStructureData, null);
      return edges;
    }

    return [];
  }, [diagramType, classData, dependencyData, fileStructureData]);

  const hasData = diagram || interactiveNodes.length > 0;

  return (
    <div className="p-4 bg-card text-white h-full flex flex-col" data-testid="uml-diagram-page">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">📊 Diagram Generator - 구조 분석</h2>

        {/* View Mode Toggle */}
        {hasData && (
          <div className="flex items-center gap-2 bg-gray-700 rounded-lg p-1">
            <button
              onClick={() => setViewMode('interactive')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-all ${
                viewMode === 'interactive'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-300 hover:text-white hover:bg-gray-600'
              }`}
              title="Interactive view with zoom, pan, minimap"
            >
              <LayoutGrid className="w-4 h-4" />
              인터랙티브
            </button>
            <button
              onClick={() => setViewMode('mermaid')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-all ${
                viewMode === 'mermaid'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-300 hover:text-white hover:bg-gray-600'
              }`}
              title="Static Mermaid diagram"
            >
              <Eye className="w-4 h-4" />
              Mermaid
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex items-center gap-2">
          <label htmlFor="workspace-select" className="font-semibold whitespace-nowrap">
            워크스페이스:
          </label>
          <select
            id="workspace-select"
            value={
              typeof selectedWorkspacePath === 'string'
                ? selectedWorkspacePath
                : String(selectedWorkspacePath || '')
            }
            onChange={(e) => setSelectedWorkspacePath(String(e.target.value))}
            className="bg-gray-700 border border-border rounded px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isLoading || workspaces.length === 0}
          >
            {workspaces.length === 0 && <option value="">(불러오는 중...)</option>}
            {workspaces.map((ws) => {
              const key = ws.id || ws.path || ws.name;
              return (
                <option key={key} value={ws.path}>
                  {ws.name} ({ws.path})
                </option>
              );
            })}
          </select>
          <span className="text-sm text-gray-300">
            선택 워크스페이스 기준으로 경로를 해석합니다.
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="path-input" className="font-semibold whitespace-nowrap">
            경로:
          </label>
          {selectedWorkspacePath && (
            <span className="px-2 py-1 rounded bg-gray-700 border border-border text-sm text-foreground whitespace-nowrap">
              {typeof selectedWorkspacePath === 'string'
                ? selectedWorkspacePath
                : String(selectedWorkspacePath)}
              /
            </span>
          )}
          <input
            id="path-input"
            type="text"
            value={relativePath}
            onChange={(e) => setRelativePath(e.target.value)}
            className="flex-grow bg-gray-700 border border-border rounded px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="예: . (전체 프로젝트) 또는 src/components"
            disabled={isLoading}
          />
          <button
            onClick={handleGenerate}
            className="nco-button-primary"
            disabled={isLoading}
            title="전체 프로젝트 UML을 생성하려면 경로를 '.' 또는 비워두세요"
          >
            {isLoading ? 'Generating...' : 'Generate'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="font-semibold whitespace-nowrap">다이어그램 타입:</label>
          <div className="flex gap-2">
            {[
              {
                value: 'class' as const,
                label: '📊 클래스 다이어그램',
                desc: '클래스/인터페이스 분석',
              },
              {
                value: 'file-structure' as const,
                label: '📁 파일 구조',
                desc: '프로젝트 파일 트리',
              },
              {
                value: 'dependency' as const,
                label: '🔗 의존성 그래프',
                desc: '파일 간 의존성',
              },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setDiagramType(option.value)}
                className={`px-3 py-1 rounded text-sm transition-all ${
                  diagramType === option.value
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
                disabled={isLoading}
                title={option.desc}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-gray-400">
          실제 분석 경로: <code className="text-foreground">{normalizedPath || '(미지정)'}</code>
          {normalizedPath === '/mnt/d/NCO-Dashboard' || normalizedPath.endsWith('/.') ? (
            <span className="ml-2 text-blue-400">(전체 프로젝트 분석 중)</span>
          ) : null}
          {hasData && (
            <span className="ml-4 text-green-400">
              | 노드: {interactiveNodes.length} | 엣지: {interactiveEdges.length}
            </span>
          )}
        </div>
      </div>

      <div
        className="flex-grow mt-4 bg-background rounded overflow-hidden"
        style={{ minHeight: '500px' }}
      >
        {isLoading && (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            <span className="ml-3 text-gray-300">다이어그램 생성 중...</span>
          </div>
        )}

        {error && (
          <div className="p-4">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {!isLoading && !error && hasData && (
          <>
            {viewMode === 'interactive' && interactiveNodes.length > 0 ? (
              <Suspense
                fallback={
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                    <span className="ml-3 text-gray-300">인터랙티브 뷰어 로딩...</span>
                  </div>
                }
              >
                <InteractiveDiagramViewer
                  nodes={interactiveNodes}
                  edges={interactiveEdges}
                  diagramType={diagramType}
                />
              </Suspense>
            ) : (
              <div className="p-4 h-full overflow-auto">
                <Mermaid chart={diagram} />
              </div>
            )}
          </>
        )}

        {!isLoading && !error && !hasData && (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <LayoutGrid className="w-16 h-16 mb-4 opacity-30" />
            <p>Generate 버튼을 클릭하여 다이어그램을 생성하세요</p>
            <p className="text-sm mt-2">
              확대/축소, 미니맵, 노드 상세 정보 등의 기능을 사용할 수 있습니다
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default UMLDiagramView;
