/**
 * DiagramPanel Component - Enhanced Version
 *
 * Main panel for workspace diagram visualization with:
 * - Dependency graph with click-to-detail
 * - UML with file/folder selector
 * - Expandable project structure
 * - Multi-AI analysis with Promise.allSettled
 *
 * @module components/diagram/DiagramPanel
 */

import React, { useState, useCallback, useEffect, useMemo, lazy, Suspense } from 'react';
import {
  GitBranch,
  FileCode,
  FolderTree,
  Sparkles,
  RefreshCw,
  Settings,
  X,
  AlertTriangle,
  CheckCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Folder,
  File,
  Check,
  Square,
  CheckSquare,
} from 'lucide-react';
import { useDiagram, type DiagramTab, type UMLType } from '@/hooks/useDiagram';
// Lazy: @xyflow (200KB+) and mermaid (500KB+) loaded only when diagram tab is active
const DependencyGraph = lazy(() => import('./DependencyGraph'));
const MermaidDiagram = lazy(() => import('./MermaidDiagram'));
import { useTranslation } from '@/lib/i18n';
import { ncoClient, type AIProvider, AI_PROVIDERS } from '@/lib/nco-core';

// ============================================================================
// Types
// ============================================================================

interface DiagramPanelProps {
  rootPath: string;
  isOpen: boolean;
  onClose: () => void;
  width?: number;
}

interface TabConfig {
  id: DiagramTab;
  icon: React.ReactNode;
  label: string;
  labelKr: string;
}

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileNode[];
  isExpanded?: boolean;
  isSelected?: boolean;
}

interface AIAnalysisResult {
  ai: string;
  status: 'success' | 'error' | 'pending';
  suggestion?: string;
  error?: string;
  latencyMs?: number;
}

// ============================================================================
// Constants
// ============================================================================

const TABS: TabConfig[] = [
  {
    id: 'dependency',
    icon: <GitBranch className="h-4 w-4" />,
    label: 'Dependencies',
    labelKr: '의존성',
  },
  {
    id: 'uml',
    icon: <FileCode className="h-4 w-4" />,
    label: 'UML',
    labelKr: 'UML',
  },
  {
    id: 'structure',
    icon: <FolderTree className="h-4 w-4" />,
    label: 'Structure',
    labelKr: '구조',
  },
  {
    id: 'ai-analysis',
    icon: <Sparkles className="h-4 w-4" />,
    label: 'AI Analysis',
    labelKr: 'AI 분석',
  },
];

const UML_TYPES: Array<{ id: UMLType; label: string; labelKr: string }> = [
  { id: 'class', label: 'Class Diagram', labelKr: '클래스 다이어그램' },
  { id: 'sequence', label: 'Sequence Diagram', labelKr: '시퀀스 다이어그램' },
  { id: 'flowchart', label: 'Flowchart', labelKr: '플로우차트' },
  { id: 'er', label: 'ER Diagram', labelKr: 'ER 다이어그램' },
];

// AI_PROVIDERS is now imported from @/lib/nco-core

// ============================================================================
// File Tree Component for UML Selection
// ============================================================================

interface FileTreeSelectorProps {
  rootPath: string;
  selectedFiles: string[];
  onSelectionChange: (files: string[]) => void;
}

const FileTreeSelector: React.FC<FileTreeSelectorProps> = ({
  rootPath,
  selectedFiles,
  onSelectionChange,
}) => {
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set([rootPath]));
  const [isLoading, setIsLoading] = useState(true);

  // Load file tree
  useEffect(() => {
    const loadFileTree = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/file-tree/list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: rootPath, depth: 4 }),
        });

        if (response.ok) {
          const data = await response.json();
          setFileTree(Array.isArray(data) ? data : data.children || []);
        } else {
          // Mock file tree
          setFileTree(generateMockFileTree(rootPath));
        }
      } catch {
        setFileTree(generateMockFileTree(rootPath));
      } finally {
        setIsLoading(false);
      }
    };

    loadFileTree();
  }, [rootPath]);

  const toggleExpand = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const toggleSelect = (path: string, isDir: boolean) => {
    if (isDir) {
      // Select/deselect all files in directory
      const allFilesInDir = getAllFilesInDirectory(fileTree, path);
      const allSelected = allFilesInDir.every((f) => selectedFiles.includes(f));

      if (allSelected) {
        onSelectionChange(selectedFiles.filter((f) => !allFilesInDir.includes(f)));
      } else {
        onSelectionChange([...new Set([...selectedFiles, ...allFilesInDir])]);
      }
    } else {
      if (selectedFiles.includes(path)) {
        onSelectionChange(selectedFiles.filter((f) => f !== path));
      } else {
        onSelectionChange([...selectedFiles, path]);
      }
    }
  };

  const selectAll = () => {
    const allFiles = getAllFilesInDirectory(fileTree, '');
    onSelectionChange(allFiles);
  };

  const clearAll = () => {
    onSelectionChange([]);
  };

  const renderNode = (node: FileNode, level: number = 0) => {
    const isExpanded = expandedPaths.has(node.path);
    const isSelected = selectedFiles.includes(node.path);
    const isDir = node.type === 'directory';
    const hasChildren = node.children && node.children.length > 0;

    // Check if all children are selected (for directory checkbox)
    const childFiles = isDir ? getAllFilesInDirectory([node], node.path) : [];
    const allChildrenSelected =
      childFiles.length > 0 && childFiles.every((f) => selectedFiles.includes(f));
    const someChildrenSelected = childFiles.some((f) => selectedFiles.includes(f));

    // Filter to only show .ts, .tsx, .js, .jsx files
    if (!isDir && !node.name.match(/\.(tsx?|jsx?)$/)) {
      return null;
    }

    return (
      <div key={node.path}>
        <div
          className={`
            flex items-center gap-1 py-0.5 px-1 rounded cursor-pointer
            hover:bg-gray-700/50 text-xs
            ${isSelected ? 'bg-indigo-900/30' : ''}
          `}
          style={{ paddingLeft: level * 12 + 4 }}
        >
          {/* Expand/Collapse */}
          {isDir && hasChildren ? (
            <button
              onClick={() => toggleExpand(node.path)}
              className="p-0.5 hover:bg-gray-600 rounded"
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3 text-gray-400" />
              ) : (
                <ChevronRight className="h-3 w-3 text-gray-400" />
              )}
            </button>
          ) : (
            <span className="w-4" />
          )}

          {/* Checkbox */}
          <button
            onClick={() => toggleSelect(node.path, isDir)}
            className="p-0.5 hover:bg-gray-600 rounded"
          >
            {isDir ? (
              allChildrenSelected ? (
                <CheckSquare className="h-3 w-3 text-indigo-400" />
              ) : someChildrenSelected ? (
                <Square className="h-3 w-3 text-indigo-400 opacity-50" />
              ) : (
                <Square className="h-3 w-3 text-gray-500" />
              )
            ) : isSelected ? (
              <CheckSquare className="h-3 w-3 text-indigo-400" />
            ) : (
              <Square className="h-3 w-3 text-gray-500" />
            )}
          </button>

          {/* Icon & Name */}
          {isDir ? (
            <Folder className="h-3 w-3 text-yellow-400 flex-shrink-0" />
          ) : (
            <File className="h-3 w-3 text-blue-400 flex-shrink-0" />
          )}
          <span className="text-gray-300 truncate">{node.name}</span>
        </div>

        {/* Children */}
        {isDir && isExpanded && hasChildren && (
          <div>{node.children!.map((child) => renderNode(child, level + 1))}</div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Selection Actions */}
      <div className="flex items-center gap-2 px-2 py-1.5 border-b border-border">
        <button onClick={selectAll} className="text-xs text-indigo-400 hover:text-indigo-300">
          Select All
        </button>
        <span className="text-gray-600">|</span>
        <button onClick={clearAll} className="text-xs text-gray-400 hover:text-gray-300">
          Clear
        </button>
        <span className="text-xs text-gray-500 ml-auto">{selectedFiles.length} selected</span>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto p-1">{fileTree.map((node) => renderNode(node))}</div>
    </div>
  );
};

// ============================================================================
// Expandable Project Structure Component
// ============================================================================

interface ProjectStructureTreeProps {
  rootPath: string;
}

const ProjectStructureTree: React.FC<ProjectStructureTreeProps> = ({ rootPath }) => {
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({ files: 0, directories: 0 });

  useEffect(() => {
    const loadFileTree = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/file-tree/list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: rootPath, depth: 6 }),
        });

        if (response.ok) {
          const data = await response.json();
          const tree = Array.isArray(data) ? data : data.children || [];
          setFileTree(tree);

          // Calculate stats
          const countStats = (nodes: FileNode[]): { files: number; directories: number } => {
            let files = 0;
            let directories = 0;
            nodes.forEach((n) => {
              if (n.type === 'file') files++;
              else {
                directories++;
                if (n.children) {
                  const childStats = countStats(n.children);
                  files += childStats.files;
                  directories += childStats.directories;
                }
              }
            });
            return { files, directories };
          };
          setStats(countStats(tree));

          // Auto-expand first level
          setExpandedPaths(new Set(tree.filter((n) => n.type === 'directory').map((n) => n.path)));
        } else {
          const tree = generateMockFileTree(rootPath);
          setFileTree(tree);
        }
      } catch {
        setFileTree(generateMockFileTree(rootPath));
      } finally {
        setIsLoading(false);
      }
    };

    loadFileTree();
  }, [rootPath]);

  const toggleExpand = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const expandAll = () => {
    const allDirs = getAllDirectories(fileTree);
    setExpandedPaths(new Set(allDirs));
  };

  const collapseAll = () => {
    setExpandedPaths(new Set());
  };

  const renderNode = (node: FileNode, level: number = 0) => {
    const isExpanded = expandedPaths.has(node.path);
    const isDir = node.type === 'directory';
    const hasChildren = node.children && node.children.length > 0;

    return (
      <div key={node.path}>
        <div
          className={`
            flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer
            hover:bg-gray-700/50 text-sm
            ${isDir ? 'text-yellow-400' : 'text-gray-300'}
          `}
          style={{ paddingLeft: level * 16 + 8 }}
          onClick={() => isDir && toggleExpand(node.path)}
        >
          {isDir ? (
            hasChildren ? (
              isExpanded ? (
                <ChevronDown className="h-4 w-4 flex-shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 flex-shrink-0" />
              )
            ) : (
              <span className="w-4" />
            )
          ) : (
            <span className="w-4" />
          )}

          {isDir ? (
            <Folder className="h-4 w-4 flex-shrink-0" />
          ) : (
            <FileCode className="h-4 w-4 text-blue-400 flex-shrink-0" />
          )}

          <span className="truncate">{node.name}</span>

          {isDir && hasChildren && (
            <span className="text-xs text-gray-500 ml-auto">{node.children!.length}</span>
          )}
        </div>

        {isDir && isExpanded && hasChildren && (
          <div>{node.children!.map((child) => renderNode(child, level + 1))}</div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header with stats and actions */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/50">
        <div className="flex items-center gap-3 text-xs">
          <span className="text-gray-400">
            <span className="text-foreground font-medium">{stats.directories}</span> folders
          </span>
          <span className="text-gray-400">
            <span className="text-foreground font-medium">{stats.files}</span> files
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={expandAll} className="text-xs text-indigo-400 hover:text-indigo-300">
            Expand All
          </button>
          <span className="text-gray-600">|</span>
          <button onClick={collapseAll} className="text-xs text-gray-400 hover:text-gray-300">
            Collapse
          </button>
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-2">
        {fileTree.length > 0 ? (
          fileTree.map((node) => renderNode(node))
        ) : (
          <div className="text-center text-gray-500 py-8">
            <FolderTree className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No files found</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// AI Analysis Panel Component
// ============================================================================

interface AIAnalysisPanelProps {
  rootPath: string;
  dependencyStats: {
    totalFiles: number;
    totalDependencies: number;
    circularCount: number;
  } | null;
}

const AIAnalysisPanel: React.FC<AIAnalysisPanelProps> = ({ rootPath, dependencyStats }) => {
  const [results, setResults] = useState<AIAnalysisResult[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  // 8개 AI 중 기본 선택 (Commander + Supervisor + Worker)
  const [selectedAIs, setSelectedAIs] = useState<string[]>(['claude-code', 'gemini', 'gemini-api', 'codex']);
  const { language } = useTranslation();

  const runAnalysis = useCallback(async () => {
    setIsAnalyzing(true);

    // Initialize all as pending
    setResults(selectedAIs.map((ai) => ({ ai, status: 'pending' as const })));

    const prompt = `Analyze this codebase architecture and suggest improvements:

Project: ${rootPath.split('/').pop()}
Statistics:
- Total files: ${dependencyStats?.totalFiles || 'Unknown'}
- Total dependencies: ${dependencyStats?.totalDependencies || 'Unknown'}
- Circular dependencies: ${dependencyStats?.circularCount || 0}

Please provide:
1. Architecture quality assessment (1-10 score)
2. Top 3 issues or concerns
3. Specific recommendations for improvement
4. Best practices being followed

Keep the response concise and actionable.`;

    // Use Promise.allSettled for resilience
    const analysisPromises = selectedAIs.map(async (ai): Promise<AIAnalysisResult> => {
      const startTime = performance.now();
      try {
        await ncoClient.submitTask({
          task_name: `diagram-analysis-${ai}`,
          ai: ai as AIProvider,
          prompt,
        });
        // Task submitted - response will come via SSE/WebSocket
        return {
          ai,
          status: 'success',
          suggestion: 'Analysis task submitted. Check the task monitor for results.',
          latencyMs: Math.round(performance.now() - startTime),
        };
      } catch (error) {
        return {
          ai,
          status: 'error',
          error: error instanceof Error ? error.message : 'Analysis failed',
          latencyMs: Math.round(performance.now() - startTime),
        };
      }
    });

    // Process results as they complete
    const outcomes = await Promise.allSettled(analysisPromises);

    const finalResults = outcomes.map((outcome, i) => {
      if (outcome.status === 'fulfilled') {
        return outcome.value;
      }
      return {
        ai: selectedAIs[i],
        status: 'error' as const,
        error: 'Promise rejected',
      };
    });

    setResults(finalResults);
    setIsAnalyzing(false);
  }, [selectedAIs, rootPath, dependencyStats]);

  const toggleAI = (ai: string) => {
    setSelectedAIs((prev) => (prev.includes(ai) ? prev.filter((a) => a !== ai) : [...prev, ai]));
  };

  return (
    <div className="flex flex-col h-full">
      {/* AI Selection */}
      <div className="flex-shrink-0 px-3 py-2 border-b border-border bg-card/50">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-400">
            {language === 'ko' ? 'AI 선택' : 'Select AIs'}
          </span>
          <button
            onClick={runAnalysis}
            disabled={isAnalyzing || selectedAIs.length === 0}
            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded text-xs font-medium text-white transition-colors flex items-center gap-1.5"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                {language === 'ko' ? '분석 중...' : 'Analyzing...'}
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" />
                {language === 'ko' ? '분석 시작' : 'Run Analysis'}
              </>
            )}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {AI_PROVIDERS.map((ai) => (
            <button
              key={ai}
              onClick={() => toggleAI(ai)}
              disabled={isAnalyzing}
              className={`
                px-2 py-1 rounded text-xs font-medium transition-colors
                ${
                  selectedAIs.includes(ai)
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                }
                ${isAnalyzing ? 'opacity-50 cursor-not-allowed' : ''}
              `}
            >
              {ai}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {results.length > 0 ? (
          results.map((result) => (
            <div
              key={result.ai}
              className={`
                bg-card rounded-lg border p-3
                ${
                  result.status === 'error'
                    ? 'border-red-500/50'
                    : result.status === 'success'
                      ? 'border-green-500/50'
                      : 'border-border'
                }
              `}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {result.status === 'pending' && (
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  )}
                  {result.status === 'success' && (
                    <CheckCircle className="h-4 w-4 text-green-400" />
                  )}
                  {result.status === 'error' && <AlertTriangle className="h-4 w-4 text-red-400" />}
                  <span className="text-sm font-medium text-foreground">{result.ai}</span>
                </div>
                {result.latencyMs && (
                  <span className="text-xs text-gray-500">{result.latencyMs}ms</span>
                )}
              </div>

              {result.status === 'pending' && (
                <p className="text-sm text-gray-400">
                  {language === 'ko' ? '분석 중...' : 'Analyzing...'}
                </p>
              )}

              {result.status === 'success' && result.suggestion && (
                <div className="text-sm text-gray-300 whitespace-pre-wrap">{result.suggestion}</div>
              )}

              {result.status === 'error' && <p className="text-sm text-red-400">{result.error}</p>}
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <Sparkles className="h-12 w-12 mb-3 opacity-50" />
            <p className="text-sm text-center">
              {language === 'ko'
                ? 'AI를 선택하고 분석을 시작하세요'
                : 'Select AIs and run analysis'}
            </p>
            <p className="text-xs text-gray-600 mt-1">
              {language === 'ko'
                ? '여러 AI의 의견을 동시에 받아볼 수 있습니다'
                : 'Get insights from multiple AIs simultaneously'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function generateMockFileTree(rootPath: string): FileNode[] {
  const projectName = rootPath.split('/').pop() || 'project';
  return [
    {
      name: 'src',
      path: `${rootPath}/src`,
      type: 'directory',
      children: [
        {
          name: 'components',
          path: `${rootPath}/src/components`,
          type: 'directory',
          children: [
            {
              name: 'diagram',
              path: `${rootPath}/src/components/diagram`,
              type: 'directory',
              children: [
                {
                  name: 'DiagramPanel.tsx',
                  path: `${rootPath}/src/components/diagram/DiagramPanel.tsx`,
                  type: 'file',
                },
                {
                  name: 'DependencyGraph.tsx',
                  path: `${rootPath}/src/components/diagram/DependencyGraph.tsx`,
                  type: 'file',
                },
                {
                  name: 'MermaidDiagram.tsx',
                  path: `${rootPath}/src/components/diagram/MermaidDiagram.tsx`,
                  type: 'file',
                },
              ],
            },
            {
              name: 'chat',
              path: `${rootPath}/src/components/chat`,
              type: 'directory',
              children: [
                {
                  name: 'ChatInput.tsx',
                  path: `${rootPath}/src/components/chat/ChatInput.tsx`,
                  type: 'file',
                },
                {
                  name: 'MessageList.tsx',
                  path: `${rootPath}/src/components/chat/MessageList.tsx`,
                  type: 'file',
                },
              ],
            },
          ],
        },
        {
          name: 'hooks',
          path: `${rootPath}/src/hooks`,
          type: 'directory',
          children: [
            {
              name: 'useDiagram.ts',
              path: `${rootPath}/src/hooks/useDiagram.ts`,
              type: 'file',
            },
            {
              name: 'useNCOTask.ts',
              path: `${rootPath}/src/hooks/useNCOTask.ts`,
              type: 'file',
            },
          ],
        },
        {
          name: 'lib',
          path: `${rootPath}/src/lib`,
          type: 'directory',
          children: [
            {
              name: 'nco-client.ts',
              path: `${rootPath}/src/lib/nco-client.ts`,
              type: 'file',
            },
            {
              name: 'diagram',
              path: `${rootPath}/src/lib/diagram`,
              type: 'directory',
              children: [
                {
                  name: 'dependency-analyzer.ts',
                  path: `${rootPath}/src/lib/diagram/dependency-analyzer.ts`,
                  type: 'file',
                },
              ],
            },
          ],
        },
        { name: 'App.tsx', path: `${rootPath}/src/App.tsx`, type: 'file' },
      ],
    },
  ];
}

function getAllFilesInDirectory(nodes: FileNode[], dirPath: string): string[] {
  const files: string[] = [];

  const traverse = (nodeList: FileNode[], inTargetDir: boolean) => {
    nodeList.forEach((node) => {
      const isInTarget =
        inTargetDir || node.path === dirPath || (dirPath === '' && Boolean(node.path));

      if (node.type === 'file' && isInTarget && node.name.match(/\.(tsx?|jsx?)$/)) {
        files.push(node.path);
      }

      if (node.children) {
        traverse(node.children, isInTarget || node.path.startsWith(dirPath));
      }
    });
  };

  traverse(nodes, dirPath === '');
  return files;
}

function getAllDirectories(nodes: FileNode[]): string[] {
  const dirs: string[] = [];

  const traverse = (nodeList: FileNode[]) => {
    nodeList.forEach((node) => {
      if (node.type === 'directory') {
        dirs.push(node.path);
        if (node.children) traverse(node.children);
      }
    });
  };

  traverse(nodes);
  return dirs;
}

// ============================================================================
// Main Component
// ============================================================================

const DiagramPanel: React.FC<DiagramPanelProps> = ({ rootPath, isOpen, onClose, width }) => {
  // When width is undefined, panel should expand to fill available space (100%)
  const isFullWidth = width === undefined;
  const { t, language } = useTranslation();
  const diagram = useDiagram(rootPath);
  const [selectedAI, setSelectedAI] = useState('claude-code');
  const [showSettings, setShowSettings] = useState(false);
  const [selectedFilesForUML, setSelectedFilesForUML] = useState<string[]>([]);
  const [umlScope, setUmlScope] = useState<'all' | 'selected'>('all');
  const [filterFolder, setFilterFolder] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Auto-analyze on open
  useEffect(() => {
    if (isOpen && !diagram.dependencyGraph) {
      diagram.analyzeDependencies(rootPath);
    }
  }, [isOpen, rootPath]);

  // Handle tab change
  const handleTabChange = useCallback(
    (tab: DiagramTab) => {
      diagram.setActiveTab(tab);

      if (tab === 'dependency' && !diagram.dependencyGraph) {
        diagram.analyzeDependencies(rootPath);
      } else if (tab === 'structure' && !diagram.projectStructure) {
        diagram.loadProjectStructure(rootPath);
      }
    },
    [diagram, rootPath]
  );

  // Handle UML generation
  const handleGenerateUML = useCallback(() => {
    const files =
      umlScope === 'all'
        ? diagram.dependencyGraph?.nodes.map((n) => n.path) || []
        : selectedFilesForUML;

    if (files.length === 0) {
      alert(language === 'ko' ? '파일을 선택해주세요' : 'Please select files');
      return;
    }

    diagram.generateUML(files.slice(0, 20), diagram.umlType, selectedAI);
  }, [diagram, selectedAI, umlScope, selectedFilesForUML, language]);

  // Handle refresh
  const handleRefresh = useCallback(() => {
    switch (diagram.activeTab) {
      case 'dependency':
        diagram.analyzeDependencies(rootPath);
        break;
      case 'structure':
        diagram.loadProjectStructure(rootPath);
        break;
      case 'uml':
        handleGenerateUML();
        break;
    }
  }, [diagram, rootPath, handleGenerateUML]);

  if (!isOpen) return null;

  // When isFullWidth is true, use flex-1 to fill available space
  // Otherwise use fixed width for proper resize support
  return (
    <div
      className={`h-full flex flex-col bg-background border-l border-border transition-all duration-200 ${
        isFullWidth ? 'flex-1 w-full' : 'flex-shrink-0'
      }`}
      style={isFullWidth ? undefined : { width }}
    >
      {/* Header */}
      <div className="flex-shrink-0 px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-indigo-400" />
            <h2 className="text-sm font-semibold text-foreground">
              {language === 'ko' ? '다이어그램 시각화' : 'Diagram Visualization'}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleRefresh}
              disabled={diagram.isLoading}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400 disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${diagram.isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-1.5 rounded transition-colors ${
                showSettings ? 'bg-indigo-600 text-white' : 'hover:bg-gray-700 text-gray-400'
              }`}
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-3">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`
                flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                transition-colors
                ${
                  diagram.activeTab === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }
              `}
            >
              {tab.icon}
              <span>{language === 'ko' ? tab.labelKr : tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="flex-shrink-0 px-4 py-3 bg-card/50 border-b border-border">
          <div className="grid grid-cols-2 gap-4">
            {diagram.activeTab === 'dependency' && (
              <>
                <label className="flex items-center gap-2 text-xs text-gray-300">
                  <input
                    type="checkbox"
                    checked={diagram.highlightCircular}
                    onChange={() => diagram.toggleCircularHighlight()}
                    className="rounded border-border bg-gray-700 text-indigo-500 focus:ring-indigo-500"
                  />
                  {language === 'ko' ? '순환 의존성 강조' : 'Highlight Circular'}
                </label>
                <label className="flex items-center gap-2 text-xs text-gray-300">
                  <input
                    type="checkbox"
                    checked={diagram.showOrphans}
                    onChange={() => diagram.toggleOrphans()}
                    className="rounded border-border bg-gray-700 text-indigo-500 focus:ring-indigo-500"
                  />
                  {language === 'ko' ? '고아 파일 표시' : 'Show Orphans'}
                </label>
              </>
            )}

            {diagram.activeTab === 'uml' && (
              <>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">
                    {language === 'ko' ? '다이어그램 유형' : 'Diagram Type'}
                  </label>
                  <select
                    value={diagram.umlType}
                    onChange={(e) => diagram.setUMLType(e.target.value as UMLType)}
                    className="w-full px-2 py-1 text-xs bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {UML_TYPES.map((type) => (
                      <option key={type.id} value={type.id}>
                        {language === 'ko' ? type.labelKr : type.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">
                    {language === 'ko' ? 'AI 제공자' : 'AI Provider'}
                  </label>
                  <select
                    value={selectedAI}
                    onChange={(e) => setSelectedAI(e.target.value)}
                    className="w-full px-2 py-1 text-xs bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {AI_PROVIDERS.map((ai) => (
                      <option key={ai} value={ai}>
                        {ai}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Error Display */}
      {diagram.error && (
        <div className="flex-shrink-0 px-4 py-2 bg-red-900/20 border-b border-red-500/50">
          <div className="flex items-center gap-2 text-sm text-red-400">
            <AlertTriangle className="h-4 w-4" />
            <span>{diagram.error}</span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {diagram.isLoading && diagram.activeTab !== 'ai-analysis' ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-500 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                {language === 'ko' ? '분석 중...' : 'Analyzing...'}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Dependency Tab */}
            {diagram.activeTab === 'dependency' && (
              <div className="h-full flex flex-col">
                {/* Filter Bar */}
                <div className="flex-shrink-0 px-3 py-2 border-b border-border bg-card/50 flex items-center gap-2">
                  {/* Search Input */}
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={language === 'ko' ? '파일 검색...' : 'Search files...'}
                    className="flex-1 px-2 py-1 text-xs bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />

                  {/* Folder Filter */}
                  <select
                    value={filterFolder || ''}
                    onChange={(e) => setFilterFolder(e.target.value || null)}
                    className="px-2 py-1 text-xs bg-gray-700 border border-border rounded text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="">{language === 'ko' ? '모든 폴더' : 'All folders'}</option>
                    {diagram.dependencyGraph?.stats?.folderStats &&
                      Object.entries(diagram.dependencyGraph.stats.folderStats)
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([folder, count]) => (
                          <option key={folder} value={folder}>
                            {folder} ({count})
                          </option>
                        ))}
                  </select>

                  {/* Clear Filters */}
                  {(searchQuery || filterFolder) && (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setFilterFolder(null);
                      }}
                      className="px-2 py-1 text-xs text-gray-400 hover:text-foreground"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Graph */}
                <div className="flex-1">
                  <Suspense fallback={<div className="flex items-center justify-center h-full"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>}>
                    <DependencyGraph
                      data={diagram.dependencyGraph}
                      onNodeClick={diagram.selectNode}
                      selectedNodes={diagram.selectedNodes}
                      highlightCircular={diagram.highlightCircular}
                      showOrphans={diagram.showOrphans}
                      filterFolder={filterFolder}
                      searchQuery={searchQuery}
                      className="h-full"
                    />
                  </Suspense>
                </div>
              </div>
            )}

            {/* UML Tab */}
            {diagram.activeTab === 'uml' && (
              <div className="h-full flex flex-col lg:flex-row">
                {/* File Selector - collapsible on mobile, fixed on desktop */}
                <div className="lg:w-56 lg:min-w-56 lg:max-w-56 border-b lg:border-b-0 lg:border-r border-border flex flex-col flex-shrink-0">
                  <div className="flex-shrink-0 px-3 py-2 border-b border-border bg-card/50">
                    <div className="flex items-center gap-2 mb-2">
                      <button
                        onClick={() => setUmlScope('all')}
                        className={`flex-1 px-2 py-1 text-xs rounded ${
                          umlScope === 'all'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-gray-700 text-gray-400'
                        }`}
                      >
                        {language === 'ko' ? '전체' : 'All'}
                      </button>
                      <button
                        onClick={() => setUmlScope('selected')}
                        className={`flex-1 px-2 py-1 text-xs rounded ${
                          umlScope === 'selected'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-gray-700 text-gray-400'
                        }`}
                      >
                        {language === 'ko' ? '선택' : 'Selected'}
                      </button>
                    </div>
                    <button
                      onClick={handleGenerateUML}
                      disabled={diagram.isLoading}
                      className="w-full px-2 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded text-xs font-medium text-white transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {language === 'ko' ? 'UML 생성' : 'Generate UML'}
                    </button>
                  </div>
                  {umlScope === 'selected' && (
                    <FileTreeSelector
                      rootPath={rootPath}
                      selectedFiles={selectedFilesForUML}
                      onSelectionChange={setSelectedFilesForUML}
                    />
                  )}
                  {umlScope === 'all' && (
                    <div className="flex-1 flex items-center justify-center text-gray-500 text-xs p-4 text-center">
                      {language === 'ko'
                        ? '전체 프로젝트의 UML을 생성합니다'
                        : 'Generate UML for entire project'}
                    </div>
                  )}
                </div>

                {/* UML Diagram - takes remaining space */}
                <div className="flex-1 min-h-0 overflow-auto p-3">
                  {diagram.umlDiagram ? (
                    <Suspense fallback={<div className="flex items-center justify-center h-full"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>}>
                      <MermaidDiagram
                        code={diagram.umlDiagram.mermaidCode}
                        title={diagram.umlDiagram.title}
                        height="100%"
                        className="h-full w-full"
                      />
                    </Suspense>
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      <div className="text-center">
                        <FileCode className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p>
                          {language === 'ko' ? 'UML 생성 버튼을 클릭하세요' : 'Click Generate UML'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Structure Tab */}
            {diagram.activeTab === 'structure' && <ProjectStructureTree rootPath={rootPath} />}

            {/* AI Analysis Tab */}
            {diagram.activeTab === 'ai-analysis' && (
              <AIAnalysisPanel
                rootPath={rootPath}
                dependencyStats={diagram.dependencyGraph?.stats || null}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DiagramPanel;
