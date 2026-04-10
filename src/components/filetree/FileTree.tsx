/**
 * FileTree Component
 * Recursive tree structure for file system navigation
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import { TreeNode } from './TreeNode';
import { FileContextMenu } from './FileContextMenu';
import { getFileTree, type FileSystemEntry, type FileTreeOptions } from '@/lib/filesystem/file-api';
import { isHiddenFile } from '@/lib/file-icons';

export interface FileTreeProps {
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

export function FileTree({
  rootPath,
  workspaceName,
  onFileSelect,
  onContextMenu,
  showHidden = false,
  maxDepth = 10,
  onSendToChat,
  onSendToTerminal,
}: FileTreeProps) {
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
  const treeContainerRef = useRef<HTMLDivElement>(null);

  // Use provided workspaceName or extract from rootPath
  const workspace = useMemo(() => {
    // Prefer explicitly provided workspace name
    if (workspaceName) return workspaceName;

    // Fallback: extract from rootPath for backwards compatibility
    if (rootPath.includes('NCO-Dashboard')) return 'NCO-Dashboard';
    if (rootPath.includes('neural-cli-orchestrator')) return 'NCO';

    // Try to extract workspace name from path (e.g., /mnt/d/workspace-name)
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
      // Use rootPath for the base path instead of hardcoded workspace path
      const fullPath = parentPath ? `${parentPath}/${node.name}` : rootPath;

      let children = node.children || [];

      // Filter hidden files if needed
      if (!includeHidden) {
        children = children.filter((child) => !isHiddenFile(child.name));
      }

      // Sort: directories first, then alphabetically
      children = [...children].sort((a, b) => {
        if (a.type === b.type) {
          return a.name.localeCompare(b.name);
        }
        return a.type === 'directory' ? -1 : 1;
      });

      // Recursively process children
      children = children.map((child) =>
        processTree(child, fullPath, includeHidden)
      );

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

    // Pass showHidden to API to get all files from server
    const result = await getFileTree(workspace, { showHidden, showExcluded: showHidden });

    if (result.success) {
      // Process tree to add full paths (no additional filtering needed as server handles it)
      const processedTree = processTree(result.data.tree, '', showHidden);
      setTreeData(processedTree);
      // Auto-expand root
      setTreeState((prev) => ({
        ...prev,
        [processedTree.path]: { isExpanded: true },
      }));
    } else {
      setError(result.error.message);
    }

    setIsLoading(false);
  }, [workspace, showHidden, processTree]);

  // Load file tree on mount or when workspace/showHidden/rootPath changes
  useEffect(() => {
    loadFileTree();
  }, [loadFileTree]);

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
   * Handle keyboard navigation
   */
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (!selectedPath) return;

      if (event.key === 'F2' && contextMenu) {
        onContextMenu?.('rename', contextMenu.node!);
        setContextMenu(null);
      }
    },
    [selectedPath, contextMenu, onContextMenu]
  );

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
        onContextMenu?.(
          copiedItem.operation === 'cut' ? 'move' : 'copy',
          contextMenu.node
        );
        if (copiedItem.operation === 'cut') {
          setCopiedItem(null);
        }
      }
    },
    onSendToChat: onSendToChat ? () => {
      if (contextMenu?.node) {
        onSendToChat(contextMenu.node);
      }
    } : undefined,
    onSendToTerminal: onSendToTerminal ? () => {
      if (contextMenu?.node) {
        onSendToTerminal(contextMenu.node);
      }
    } : undefined,
  };

  /**
   * Refresh file tree
   */
  const refreshTree = useCallback(() => {
    loadFileTree();
  }, [loadFileTree]);

  /**
   * Filter tree nodes based on search query
   */
  const filteredEntries = useMemo(() => {
    if (!searchQuery.trim() || !treeData) return null;

    const query = searchQuery.toLowerCase();
    const matches: FileSystemEntry[] = [];

    const searchInTree = (node: FileSystemEntry) => {
      if (node.name.toLowerCase().includes(query)) {
        matches.push(node);
      }
      if (node.children) {
        node.children.forEach(searchInTree);
      }
    };

    if (treeData.children) {
      treeData.children.forEach(searchInTree);
    }

    return matches;
  }, [searchQuery, treeData]);

  /**
   * Render tree recursively
   */
  const renderTree = useCallback(
    (entries: FileSystemEntry[], depth: number) => {
      if (depth >= maxDepth) return null;

      return entries.map((entry) => {
        const isExpanded = treeState[entry.path]?.isExpanded || false;

        return (
          <div key={entry.path}>
            <TreeNode
              node={entry}
              depth={depth}
              isExpanded={isExpanded}
              isSelected={selectedPath === entry.path}
              onToggle={toggleDirectory}
              onSelect={handleSelect}
              onContextMenu={handleContextMenu}
            />
            {entry.type === 'directory' && isExpanded && entry.children && (
              <div>{renderTree(entry.children, depth + 1)}</div>
            )}
          </div>
        );
      });
    },
    [treeState, selectedPath, toggleDirectory, handleSelect, handleContextMenu, maxDepth]
  );

  return (
    <div className="h-full flex flex-col bg-white dark:bg-background" onKeyDown={handleKeyDown}>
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
            <RefreshCw className={`w-4 h-4 text-gray-600 dark:text-gray-400 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tree Content */}
      <div ref={treeContainerRef} className="flex-1 overflow-y-auto" role="tree">
        {isLoading && !treeData ? (
          <div className="p-4 text-sm text-gray-500">Loading file tree...</div>
        ) : error ? (
          <div className="p-4 text-sm text-red-500">Error: {error}</div>
        ) : filteredEntries ? (
          // Search results
          <div>
            <div className="px-2 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
              {filteredEntries.length} result{filteredEntries.length !== 1 ? 's' : ''}
            </div>
            {filteredEntries.map((entry) => (
              <TreeNode
                key={entry.path}
                node={entry}
                depth={0}
                isExpanded={false}
                isSelected={selectedPath === entry.path}
                onToggle={() => {}}
                onSelect={handleSelect}
                onContextMenu={handleContextMenu}
              />
            ))}
          </div>
        ) : treeData?.children ? (
          // Normal tree view
          renderTree(treeData.children, 0)
        ) : (
          <div className="p-4 text-sm text-gray-500">No files found</div>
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
