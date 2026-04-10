import React, { useEffect, useRef } from 'react';
import {
  FilePlus,
  FolderPlus,
  Edit3,
  Trash2,
  Copy,
  ExternalLink,
  FolderOpen
} from 'lucide-react';

export interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  modifiedAt?: string;
  children?: FileNode[];
}

export interface ContextMenuPosition {
  x: number;
  y: number;
}

export interface FileTreeContextMenuProps {
  visible: boolean;
  position: ContextMenuPosition;
  node: FileNode | null;
  onClose: () => void;
  onNewFile: (node: FileNode | null) => void;
  onNewFolder: (node: FileNode | null) => void;
  onRename: (node: FileNode) => void;
  onDelete: (node: FileNode) => void;
  onCopyAbsolutePath: (node: FileNode) => void;
  onCopyRelativePath: (node: FileNode) => void;
  onOpenInNewTab?: (node: FileNode) => void;
  onOpenInExplorer?: (node: FileNode) => void;
}

/**
 * FileTreeContextMenu - Reusable context menu component for file tree operations
 *
 * Features:
 * - Right-click menu for file/folder operations
 * - Keyboard shortcuts (Ctrl+N, Ctrl+Shift+N, F2, Delete, Ctrl+Shift+C)
 * - Click-outside detection
 * - TypeScript strict mode compatible
 *
 * @example
 * ```tsx
 * const [contextMenu, setContextMenu] = useState({
 *   visible: false,
 *   position: { x: 0, y: 0 },
 *   node: null
 * });
 *
 * <FileTreeContextMenu
 *   visible={contextMenu.visible}
 *   position={contextMenu.position}
 *   node={contextMenu.node}
 *   onClose={() => setContextMenu({ ...contextMenu, visible: false })}
 *   onNewFile={handleNewFile}
 *   onNewFolder={handleNewFolder}
 *   onRename={handleRename}
 *   onDelete={handleDelete}
 *   onCopyAbsolutePath={handleCopyAbsolutePath}
 *   onCopyRelativePath={handleCopyRelativePath}
 * />
 * ```
 */
export const FileTreeContextMenu: React.FC<FileTreeContextMenuProps> = ({
  visible,
  position,
  node,
  onClose,
  onNewFile,
  onNewFolder,
  onRename,
  onDelete,
  onCopyAbsolutePath,
  onCopyRelativePath,
  onOpenInNewTab,
  onOpenInExplorer
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    if (visible) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [visible, onClose]);

  // Close menu on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (visible) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [visible, onClose]);

  if (!visible || !node) return null;

  const handleAction = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <div
      ref={menuRef}
      className="fixed bg-gray-800 border border-gray-700 rounded-lg shadow-2xl py-2 z-50"
      style={{ top: position.y, left: position.x, minWidth: '220px' }}
    >
      {/* Node name header */}
      <div className="px-3 py-1 text-xs text-gray-500 font-semibold truncate max-w-xs">
        {node.name}
      </div>
      <div className="border-t border-gray-700 my-1"></div>

      {/* New File */}
      <button
        onClick={() => handleAction(() => onNewFile(node))}
        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
        title="Create a new file (Ctrl+N)"
      >
        <FilePlus className="w-4 h-4 text-green-400" />
        <span>New File</span>
        <span className="ml-auto text-xs text-gray-500">Ctrl+N</span>
      </button>

      {/* New Folder */}
      <button
        onClick={() => handleAction(() => onNewFolder(node))}
        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
        title="Create a new folder (Ctrl+Shift+N)"
      >
        <FolderPlus className="w-4 h-4 text-yellow-400" />
        <span>New Folder</span>
        <span className="ml-auto text-xs text-gray-500">Ctrl+Shift+N</span>
      </button>

      <div className="border-t border-gray-700 my-1"></div>

      {/* Rename */}
      <button
        onClick={() => handleAction(() => onRename(node))}
        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
        title="Rename this item (F2)"
      >
        <Edit3 className="w-4 h-4 text-blue-400" />
        <span>Rename</span>
        <span className="ml-auto text-xs text-gray-500">F2</span>
      </button>

      {/* Delete */}
      <button
        onClick={() => handleAction(() => onDelete(node))}
        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
        title="Delete this item (Delete)"
      >
        <Trash2 className="w-4 h-4 text-red-400" />
        <span>Delete</span>
        <span className="ml-auto text-xs text-gray-500">Del</span>
      </button>

      <div className="border-t border-gray-700 my-1"></div>

      {/* Copy Absolute Path */}
      <button
        onClick={() => handleAction(() => onCopyAbsolutePath(node))}
        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
        title="Copy absolute path to clipboard (Ctrl+Shift+C)"
      >
        <Copy className="w-4 h-4 text-purple-400" />
        <span>Copy Absolute Path</span>
        <span className="ml-auto text-xs text-gray-500">Ctrl+Shift+C</span>
      </button>

      {/* Copy Relative Path */}
      <button
        onClick={() => handleAction(() => onCopyRelativePath(node))}
        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
        title="Copy relative path to clipboard"
      >
        <Copy className="w-4 h-4 text-purple-300" />
        <span>Copy Relative Path</span>
      </button>

      {/* File-specific actions */}
      {node.type === 'file' && onOpenInNewTab && (
        <>
          <div className="border-t border-gray-700 my-1"></div>
          <button
            onClick={() => handleAction(() => onOpenInNewTab(node))}
            className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
            title="Open file in a new tab"
          >
            <ExternalLink className="w-4 h-4 text-cyan-400" />
            <span>Open in New Tab</span>
          </button>
        </>
      )}

      {/* Open in Explorer */}
      {onOpenInExplorer && (
        <>
          <div className="border-t border-gray-700 my-1"></div>
          <button
            onClick={() => handleAction(() => onOpenInExplorer(node))}
            className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 text-left text-sm transition-colors"
            title="Open containing folder in file explorer"
          >
            <FolderOpen className="w-4 h-4 text-orange-400" />
            <span>Open in Explorer</span>
          </button>
        </>
      )}
    </div>
  );
};

export default FileTreeContextMenu;
