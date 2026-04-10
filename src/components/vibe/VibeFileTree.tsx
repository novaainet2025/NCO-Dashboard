/**
 * VibeFileTree Component
 *
 * Virtual file system tree for OpenVibe Studio.
 * Displays project structure and handles file operations.
 */

import { memo, useState, useCallback } from 'react';
import {
  FolderTree,
  File,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Plus,
  Trash2,
  Edit2,
  FileCode,
  FileJson,
  FileText,
  Image as ImageIcon,
  FileType,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { FileTreeNode } from '@/lib/vibe/webcontainer-hooks';

import { vibeLogger } from '@/lib/logger';
interface VibeFileTreeProps {
  tree: FileTreeNode[];
  activeFilePath: string | null;
  projectId?: string | null;
  onFileSelect: (path: string) => void;
  onFileCreate?: (path: string) => void;
  onFileDelete?: (path: string) => void;
  onFileRename?: (oldPath: string, newPath: string) => void;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const VibeFileTree = memo(function VibeFileTree({
  tree,
  activeFilePath,
  projectId,
  onFileSelect,
  onFileCreate,
  onFileDelete,
  onFileRename,
  onRefresh,
  isLoading = false
}: VibeFileTreeProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['src']));
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; path: string; isFolder: boolean } | null>(null);
  const [isCreating, setIsCreating] = useState<string | null>(null);
  const [newFileName, setNewFileName] = useState('');
  const [isRenaming, setIsRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const toggleFolder = useCallback((path: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent, path: string, isFolder = false) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, path, isFolder });
  }, []);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const handleCreateFile = useCallback((parentPath: string) => {
    setIsCreating(parentPath);
    setNewFileName('');
    closeContextMenu();
  }, [closeContextMenu]);

  const confirmCreate = useCallback(() => {
    if (newFileName && isCreating !== null && onFileCreate) {
      const path = isCreating === '.' ? newFileName : `${isCreating}/${newFileName}`;
      onFileCreate(path);
    }
    setIsCreating(null);
    setNewFileName('');
  }, [newFileName, isCreating, onFileCreate]);

  const handleDelete = useCallback((path: string) => {
    if (onFileDelete && confirm(`${path}을(를) 삭제하시겠습니까?`)) {
      onFileDelete(path);
    }
    closeContextMenu();
  }, [onFileDelete, closeContextMenu]);

  const handleRevealInFolder = useCallback((path: string, isFolder: boolean) => {
    const parts = path.split('/');
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (isFolder) {
        // For folders: expand the folder itself and all parents
        for (let i = 1; i <= parts.length; i++) {
          next.add(parts.slice(0, i).join('/'));
        }
      } else {
        // For files: expand all parent folders (not the file itself)
        for (let i = 1; i < parts.length; i++) {
          next.add(parts.slice(0, i).join('/'));
        }
      }
      return next;
    });
    // For files, also select the file to highlight it
    if (!isFolder) {
      onFileSelect(path);
    }
    closeContextMenu();
  }, [closeContextMenu, onFileSelect]);

  const handleRevealInExplorer = useCallback(async (filePath: string) => {
    if (!projectId) return;
    try {
      await fetch(`/api/vibe-projects/${projectId}/reveal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }),
      });
    } catch (err) {
      vibeLogger.error('[VibeFileTree] Failed to open in explorer:', err);
    }
    closeContextMenu();
  }, [projectId, closeContextMenu]);

  const handleRename = useCallback((path: string) => {
    setIsRenaming(path);
    // Extract filename from path for initial value
    const fileName = path.split('/').pop() || path;
    setRenameValue(fileName);
    closeContextMenu();
  }, [closeContextMenu]);

  const confirmRename = useCallback(() => {
    if (isRenaming && renameValue.trim() && onFileRename) {
      const oldPath = isRenaming;
      const dirPath = oldPath.includes('/') ? oldPath.substring(0, oldPath.lastIndexOf('/')) : '';
      const newPath = dirPath ? `${dirPath}/${renameValue.trim()}` : renameValue.trim();

      // Only rename if path actually changed
      if (oldPath !== newPath) {
        onFileRename(oldPath, newPath);
      }
    }
    setIsRenaming(null);
    setRenameValue('');
  }, [isRenaming, renameValue, onFileRename]);

  const cancelRename = useCallback(() => {
    setIsRenaming(null);
    setRenameValue('');
  }, []);

  return (
    <div className="h-full flex flex-col bg-card/50" onClick={closeContextMenu}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FolderTree className="w-4 h-4 text-muted-foreground" />
          <span>파일</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => handleCreateFile('.')}
            className="p-1 hover:bg-muted rounded transition-colors"
            title="새 파일"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={onRefresh}
            className={`p-1 hover:bg-muted rounded transition-colors ${isLoading ? 'animate-spin' : ''}`}
            title="새로고침"
            disabled={isLoading}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto py-2">
        {tree.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Folder className="w-12 h-12 mb-2 opacity-50" />
            <p className="text-sm">아직 파일이 없습니다</p>
            <button
              onClick={() => handleCreateFile('.')}
              className="mt-2 text-xs text-primary hover:underline"
            >
              파일 만들기
            </button>
          </div>
        ) : (
          <TreeNodes
            nodes={tree}
            expandedFolders={expandedFolders}
            activeFilePath={activeFilePath}
            onToggle={toggleFolder}
            onSelect={onFileSelect}
            onContextMenu={handleContextMenu}
            depth={0}
            isRenaming={isRenaming}
            renameValue={renameValue}
            onRenameChange={setRenameValue}
            onRenameConfirm={confirmRename}
            onRenameCancel={cancelRename}
          />
        )}

        {/* New file input */}
        {isCreating !== null && (
          <div className="px-3 py-1">
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmCreate();
                if (e.key === 'Escape') setIsCreating(null);
              }}
              onBlur={confirmCreate}
              placeholder="filename.tsx"
              className="w-full px-2 py-1 text-sm bg-muted border border-border rounded focus:outline-none focus:ring-1 focus:ring-primary"
              autoFocus
            />
          </div>
        )}
      </div>

      {/* Context Menu */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed z-50 bg-popover border border-border rounded-lg shadow-lg py-1 min-w-[150px]"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => handleRevealInFolder(contextMenu.path, contextMenu.isFolder)}
              className="w-full px-3 py-1.5 text-sm text-left hover:bg-muted flex items-center gap-2"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              폴더에서 보기
            </button>
            {projectId && (
              <button
                onClick={() => handleRevealInExplorer(contextMenu.path)}
                className="w-full px-3 py-1.5 text-sm text-left hover:bg-muted flex items-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                탐색기에서 보기
              </button>
            )}
            <div className="h-px bg-border my-1" />
            <button
              onClick={() => handleCreateFile(contextMenu.path)}
              className="w-full px-3 py-1.5 text-sm text-left hover:bg-muted flex items-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" />
              새 파일
            </button>
            <button
              onClick={() => handleRename(contextMenu.path)}
              className="w-full px-3 py-1.5 text-sm text-left hover:bg-muted flex items-center gap-2"
            >
              <Edit2 className="w-3.5 h-3.5" />
              이름 바꾸기
            </button>
            <div className="h-px bg-border my-1" />
            <button
              onClick={() => handleDelete(contextMenu.path)}
              className="w-full px-3 py-1.5 text-sm text-left hover:bg-muted flex items-center gap-2 text-red-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
              삭제
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

// Tree Nodes Component
interface TreeNodesProps {
  nodes: FileTreeNode[];
  expandedFolders: Set<string>;
  activeFilePath: string | null;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string, isFolder?: boolean) => void;
  depth: number;
  isRenaming: string | null;
  renameValue: string;
  onRenameChange: (value: string) => void;
  onRenameConfirm: () => void;
  onRenameCancel: () => void;
}

const TreeNodes = memo(function TreeNodes({
  nodes,
  expandedFolders,
  activeFilePath,
  onToggle,
  onSelect,
  onContextMenu,
  depth,
  isRenaming,
  renameValue,
  onRenameChange,
  onRenameConfirm,
  onRenameCancel
}: TreeNodesProps) {
  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <TreeNode
          key={node.path}
          node={node}
          expandedFolders={expandedFolders}
          activeFilePath={activeFilePath}
          onToggle={onToggle}
          onSelect={onSelect}
          onContextMenu={onContextMenu}
          depth={depth}
          isRenaming={isRenaming}
          renameValue={renameValue}
          onRenameChange={onRenameChange}
          onRenameConfirm={onRenameConfirm}
          onRenameCancel={onRenameCancel}
        />
      ))}
    </div>
  );
});

// Single Tree Node Component
interface TreeNodeProps {
  node: FileTreeNode;
  expandedFolders: Set<string>;
  activeFilePath: string | null;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string, isFolder?: boolean) => void;
  depth: number;
  isRenaming: string | null;
  renameValue: string;
  onRenameChange: (value: string) => void;
  onRenameConfirm: () => void;
  onRenameCancel: () => void;
}

const TreeNode = memo(function TreeNode({
  node,
  expandedFolders,
  activeFilePath,
  onToggle,
  onSelect,
  onContextMenu,
  depth,
  isRenaming,
  renameValue,
  onRenameChange,
  onRenameConfirm,
  onRenameCancel
}: TreeNodeProps) {
  const isFolder = node.type === 'directory';
  const isExpanded = expandedFolders.has(node.path);
  const isActive = activeFilePath === node.path;
  const isBeingRenamed = isRenaming === node.path;
  const Icon = getFileIcon(node);

  return (
    <div>
      {isBeingRenamed ? (
        // Rename input field
        <div
          className="flex items-center gap-1.5 px-2 py-1"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {isFolder && <span className="w-4" />}
          {!isFolder && <span className="w-4" />}
          <Icon className={`w-4 h-4 flex-shrink-0 ${getIconColor(node)}`} />
          <input
            type="text"
            value={renameValue}
            onChange={(e) => onRenameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onRenameConfirm();
              if (e.key === 'Escape') onRenameCancel();
            }}
            onBlur={onRenameConfirm}
            className="flex-1 px-1 py-0.5 text-sm bg-muted border border-primary rounded focus:outline-none focus:ring-1 focus:ring-primary min-w-0"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : (
        <button
          onClick={() => isFolder ? onToggle(node.path) : onSelect(node.path)}
          onContextMenu={(e) => onContextMenu(e, node.path, node.type === 'directory')}
          className={`
            w-full flex items-center gap-1.5 px-2 py-1 text-sm rounded-md transition-colors
            ${isActive ? 'bg-primary/20 text-primary' : 'hover:bg-muted'}
          `}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {isFolder && (
            <span className="w-4 h-4 flex items-center justify-center">
              {isExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </span>
          )}
          {!isFolder && <span className="w-4" />}

          <Icon className={`w-4 h-4 flex-shrink-0 ${getIconColor(node)}`} />
          <span className="truncate">{node.name}</span>
        </button>
      )}

      {/* Children */}
      {isFolder && isExpanded && node.children && (
        <AnimatePresence>
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <TreeNodes
              nodes={node.children}
              expandedFolders={expandedFolders}
              activeFilePath={activeFilePath}
              onToggle={onToggle}
              onSelect={onSelect}
              onContextMenu={onContextMenu}
              depth={depth + 1}
              isRenaming={isRenaming}
              renameValue={renameValue}
              onRenameChange={onRenameChange}
              onRenameConfirm={onRenameConfirm}
              onRenameCancel={onRenameCancel}
            />
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
});

// Helper: Get file icon based on type/extension
function getFileIcon(node: FileTreeNode) {
  if (node.type === 'directory') {
    return Folder;
  }

  const ext = node.name.split('.').pop()?.toLowerCase() || '';

  switch (ext) {
    case 'tsx':
    case 'ts':
    case 'jsx':
    case 'js':
      return FileCode;
    case 'json':
      return FileJson;
    case 'md':
    case 'txt':
      return FileText;
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'svg':
      return ImageIcon;
    case 'css':
    case 'scss':
    case 'less':
      return FileType;
    default:
      return File;
  }
}

// Helper: Get icon color based on file type
function getIconColor(node: FileTreeNode): string {
  if (node.type === 'directory') {
    return 'text-yellow-500';
  }

  const ext = node.name.split('.').pop()?.toLowerCase() || '';

  switch (ext) {
    case 'tsx':
    case 'ts':
      return 'text-blue-500';
    case 'jsx':
    case 'js':
      return 'text-yellow-400';
    case 'json':
      return 'text-yellow-500';
    case 'css':
    case 'scss':
      return 'text-pink-500';
    case 'html':
      return 'text-orange-500';
    case 'md':
      return 'text-gray-400';
    default:
      return 'text-muted-foreground';
  }
}

export default VibeFileTree;

