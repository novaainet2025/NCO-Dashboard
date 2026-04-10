/**
 * VirtualizedFileTree Component
 * High-performance file tree with virtual scrolling for large directories (1000+ nodes)
 * Uses react-window for efficient rendering of visible items only
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { List, type ListImperativeAPI } from 'react-window';
import { Filter, List as ListIcon, RefreshCw, Search } from 'lucide-react';
import { TreeNode } from './TreeNode';
import { FileContextMenu } from './FileContextMenu';
import { getFileTree, type FileSystemEntry } from '@/lib/filesystem/file-api';
import { isHiddenFile } from '@/lib/file-icons';

export interface VirtualizedFileTreeProps {
  rootPath: string;
  workspaceName?: string;
  onFileSelect?: (file: FileSystemEntry) => void;
  onContextMenu?: (action: string, node: FileSystemEntry) => void;
  showHidden?: boolean;
  maxDepth?: number;
  onSendToChat?: (node: FileSystemEntry) => void;
  onSendToTerminal?: (node: FileSystemEntry) => void;
}

interface TreeState {
  [path: string]: {
    isExpanded: boolean;
  };
}

/**
 * Flatten tree structure for virtualization
 */
interface FlattenedNode {
  node: FileSystemEntry;
  depth: number;
}

export function VirtualizedFileTree({
  rootPath,
  workspaceName,
  onFileSelect,
  onContextMenu,
  showHidden = false,
  maxDepth = 10,
  onSendToChat,
  onSendToTerminal,
}: VirtualizedFileTreeProps) {
  const [treeData, setTreeData] = useState<FileSystemEntry | null>(null);
  const [treeState, setTreeState] = useState<TreeState>({});
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    position: { x: number; y: number };
    node: FileSystemEntry | null;
  } | null>(null);
  const [copiedItem, setCopiedItem] = useState<{
    node: FileSystemEntry;
    operation: 'cut' | 'copy';
  } | null>(null);
  const listRef = useRef<ListImperativeAPI>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Use provided workspaceName or extract from rootPath
  const workspace = useMemo(() => {
    if (workspaceName) return workspaceName;
    if (rootPath.includes('NCO-Dashboard')) return 'NCO-Dashboard';
    if (rootPath.includes('neural-cli-orchestrator')) return 'NCO';
    const pathParts = rootPath.split('/');
    const lastPart = pathParts[pathParts.length - 1];
    if (lastPart) return lastPart;
    return 'NCO-Dashboard';
  }, [workspaceName, rootPath]);

  /**
   * Process tree nodes - add full paths, filter hidden, sort
   */
  const processTree = useCallback(
    (node: FileSystemEntry, parentPath: string, includeHidden: boolean): FileSystemEntry => {
      const fullPath = parentPath ? `${parentPath}/${node.name}` : rootPath;
      let children = node.children || [];

      if (!includeHidden) {
        children = children.filter((child) => !isHiddenFile(child.name));
      }

      children = [...children].sort((a, b) => {
        if (a.type === b.type) {
          return a.name.localeCompare(b.name);
        }
        return a.type === 'directory' ? -1 : 1;
      });

      children = children.map((child) => processTree(child, fullPath, includeHidden));

      return {
        ...node,
        path: fullPath,
        children: children.length > 0 ? children : undefined,
      };
    },
    [rootPath]
  );

  /**
   * Load file tree from API
   */
  const loadFileTree = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const result = await getFileTree(workspace, { showHidden, showExcluded: showHidden });

    if (result.success) {
      const processedTree = processTree(result.data.tree, '', showHidden);
      setTreeData(processedTree);
      setTreeState((prev) => ({
        ...prev,
        [processedTree.path]: { isExpanded: true },
      }));
    } else {
      setError(result.error.message);
    }

    setIsLoading(false);
  }, [workspace, showHidden, processTree]);

  useEffect(() => {
    loadFileTree();
  }, [loadFileTree]);

  /**
   * Flatten tree structure for virtualization
   * Only includes visible (expanded) nodes
   */
  const flattenedNodes = useMemo(() => {
    if (!treeData) return [];

    const result: FlattenedNode[] = [];

    const flatten = (entries: FileSystemEntry[], depth: number) => {
      if (depth >= maxDepth) return;

      entries.forEach((entry) => {
        result.push({ node: entry, depth });

        if (
          entry.type === 'directory' &&
          entry.children &&
          treeState[entry.path]?.isExpanded
        ) {
          flatten(entry.children, depth + 1);
        }
      });
    };

    if (treeData.children) {
      flatten(treeData.children, 0);
    }

    return result;
  }, [treeData, treeState, maxDepth]);

  /**
   * Toggle directory expansion
   */
  const toggleDirectory = useCallback((path: string) => {
    setTreeState((prev) => ({
      ...prev,
      [path]: { isExpanded: !prev[path]?.isExpanded },
    }));
  }, []);

  /**
   * Handle file/folder selection
   */
  const handleSelect = useCallback(
    (node: FileSystemEntry) => {
      setSelectedPath(node.path);
      if (onFileSelect) {
        onFileSelect(node);
      }
    },
    [onFileSelect]
  );

  /**
   * Handle context menu
   */
  const handleContextMenu = useCallback(
    (event: React.MouseEvent, node: FileSystemEntry) => {
      event.preventDefault();
      setContextMenu({
        position: { x: event.clientX, y: event.clientY },
        node,
      });
    },
    []
  );

  /**
   * Filter tree nodes based on search query
   */
  const filteredEntries = useMemo(() => {
    if (!searchQuery.trim() || !treeData) return null;

    const query = searchQuery.toLowerCase();
    const matches: FlattenedNode[] = [];

    const searchInTree = (node: FileSystemEntry, depth: number) => {
      if (node.name.toLowerCase().includes(query)) {
        matches.push({ node, depth: 0 }); // Reset depth for flat search results
      }
      if (node.children) {
        node.children.forEach((child) => searchInTree(child, depth + 1));
      }
    };

    if (treeData.children) {
      treeData.children.forEach((child) => searchInTree(child, 0));
    }

    return matches;
  }, [searchQuery, treeData]);

  /**
   * Get data for virtualized list
   */
  const listData = useMemo(() => {
    return filteredEntries || flattenedNodes;
  }, [filteredEntries, flattenedNodes]);

  /**
   * Context menu actions
   */
  const contextMenuActions = {
    onNewFile: () => {
      if (contextMenu?.node) {
        onContextMenu?.('newFile', contextMenu.node);
      }
    },
    onNewFolder: () => {
      if (contextMenu?.node) {
        onContextMenu?.('newFolder', contextMenu.node);
      }
    },
    onRename: () => {
      if (contextMenu?.node) {
        onContextMenu?.('rename', contextMenu.node);
      }
    },
    onDelete: () => {
      if (contextMenu?.node) {
        onContextMenu?.('delete', contextMenu.node);
      }
    },
    onCopyPath: () => {
      if (contextMenu?.node) {
        navigator.clipboard.writeText(contextMenu.node.path);
      }
    },
    onRevealInExplorer: () => {
      if (contextMenu?.node) {
        onContextMenu?.('revealInExplorer', contextMenu.node);
      }
    },
    onCut: () => {
      if (contextMenu?.node) {
        setCopiedItem({ node: contextMenu.node, operation: 'cut' });
      }
    },
    onCopy: () => {
      if (contextMenu?.node) {
        setCopiedItem({ node: contextMenu.node, operation: 'copy' });
      }
    },
    onPaste: () => {
      if (contextMenu?.node && copiedItem) {
        onContextMenu?.(copiedItem.operation === 'cut' ? 'move' : 'copy', contextMenu.node);
        if (copiedItem.operation === 'cut') {
          setCopiedItem(null);
        }
      }
    },
    onSendToChat: onSendToChat
      ? () => {
          if (contextMenu?.node) {
            onSendToChat(contextMenu.node);
          }
        }
      : undefined,
    onSendToTerminal: onSendToTerminal
      ? () => {
          if (contextMenu?.node) {
            onSendToTerminal(contextMenu.node);
          }
        }
      : undefined,
  };

  /**
   * Refresh file tree
   */
  const refreshTree = useCallback(() => {
    loadFileTree();
  }, [loadFileTree]);

  /**
   * Render individual row in virtualized list
   */
  const RowComponent = useCallback(
    ({
      index,
      style,
      ariaAttributes,
    }: {
      index: number;
      style: React.CSSProperties;
      ariaAttributes: {
        'aria-posinset': number;
        'aria-setsize': number;
        role: 'listitem';
      };
    }) => {
      const item = listData[index];
      if (!item) {
        // Return empty element if item not found
        return <div style={style} {...ariaAttributes} />;
      }

      const { node, depth } = item;
      const isExpanded = treeState[node.path]?.isExpanded || false;

      return (
        <div style={style} {...ariaAttributes}>
          <TreeNode
            node={node}
            depth={depth}
            isExpanded={isExpanded}
            isSelected={selectedPath === node.path}
            onToggle={toggleDirectory}
            onSelect={handleSelect}
            onContextMenu={handleContextMenu}
          />
        </div>
      );
    },
    [listData, treeState, selectedPath, toggleDirectory, handleSelect, handleContextMenu]
  );

  /**
   * Calculate container height for virtualized list
   */
  const [containerHeight, setContainerHeight] = useState(500);

  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        const height = containerRef.current.clientHeight;
        setContainerHeight(height);
      }
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-full flex flex-col bg-white dark:bg-background"
    >
      {/* Header */}
      <div className="flex-shrink-0 p-2 border-b border-gray-200 dark:border-border">
        <div className="flex items-center gap-2 mb-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1 text-sm bg-gray-50 dark:bg-card border border-gray-200 dark:border-border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={refreshTree}
            className="p-1 hover:bg-gray-100 dark:hover:bg-card rounded transition-colors"
            title="Refresh"
          >
            <RefreshCw
              className={`w-4 h-4 text-gray-600 dark:text-gray-400 ${
                isLoading ? 'animate-spin' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Virtualized Tree Content */}
      <div className="flex-1 overflow-hidden" role="tree">
        {isLoading && !treeData ? (
          <div className="p-4 text-sm text-gray-500">Loading file tree...</div>
        ) : error ? (
          <div className="p-4 text-sm text-red-500">Error: {error}</div>
        ) : listData.length === 0 ? (
          <div className="p-4 text-sm text-gray-500">
            {searchQuery ? 'No files found' : 'No files in directory'}
          </div>
        ) : (
          <>
            {/* Search result count */}
            {filteredEntries && (
              <div className="px-2 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                {filteredEntries.length} result{filteredEntries.length !== 1 ? 's' : ''}
              </div>
            )}
            {/* Virtualized List */}
            <List
              listRef={listRef}
              defaultHeight={containerHeight - 60} // Subtract header height
              rowCount={listData.length}
              rowHeight={32} // Height of each tree node
              overscanCount={5} // Render 5 extra items above/below viewport
              rowComponent={RowComponent}
              rowProps={{}}
            />
          </>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <FileContextMenu
          position={contextMenu.position}
          node={contextMenu.node}
          onClose={() => setContextMenu(null)}
          hasCopiedItem={copiedItem !== null}
          {...contextMenuActions}
        />
      )}
    </div>
  );
}
