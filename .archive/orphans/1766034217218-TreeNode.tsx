/**
 * TreeNode Component
 * Individual tree node for file/folder display
 * Supports drag-and-drop to Chat and Terminal
 */

import { useState, useCallback } from 'react';
import { ChevronDown, GripVertical } from 'lucide-react';
import { getFileIcon } from '@/lib/file-icons';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';

export interface TreeNodeProps {
  node: FileSystemEntry;
  depth: number;
  isExpanded: boolean;
  isSelected: boolean;
  onToggle: (path: string) => void;
  onSelect: (node: FileSystemEntry) => void;
  onContextMenu: (event: React.MouseEvent, node: FileSystemEntry) => void;
}

export function TreeNode({
  node,
  depth,
  isExpanded,
  isSelected,
  onToggle,
  onSelect,
  onContextMenu,
}: TreeNodeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const isDirectory = node.type === 'directory';
  const { icon: Icon, color } = getFileIcon(node.name, isDirectory, isExpanded);

  const handleClick = () => {
    if (isDirectory) {
      onToggle(node.path);
    }
    onSelect(node);
  };

  // Drag handlers for file reference
  const handleDragStart = useCallback((e: React.DragEvent) => {
    // Set data for drag and drop
    e.dataTransfer.setData('application/json', JSON.stringify({
      type: 'file-tree-item',
      path: node.path,
      name: node.name,
      fileType: node.type,
    }));
    e.dataTransfer.setData('text/plain', node.path);
    e.dataTransfer.effectAllowed = 'copy';

    // Create custom drag image
    const dragImage = document.createElement('div');
    dragImage.className = 'fixed px-3 py-2 bg-gray-800 text-white rounded-lg shadow-lg text-sm font-medium pointer-events-none';
    dragImage.innerHTML = `${isDirectory ? '📁' : '📄'} ${node.name}`;
    dragImage.style.position = 'absolute';
    dragImage.style.top = '-1000px';
    dragImage.style.zIndex = '9999';
    document.body.appendChild(dragImage);
    e.dataTransfer.setDragImage(dragImage, 0, 0);

    // Clean up drag image after drag starts
    setTimeout(() => {
      if (document.body.contains(dragImage)) {
        document.body.removeChild(dragImage);
      }
    }, 0);

    setIsDragging(true);
  }, [node, isDirectory]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        handleClick();
        break;
      case 'ArrowRight':
        if (isDirectory && !isExpanded) {
          event.preventDefault();
          onToggle(node.path);
        }
        break;
      case 'ArrowLeft':
        if (isDirectory && isExpanded) {
          event.preventDefault();
          onToggle(node.path);
        }
        break;
    }
  };

  return (
    <div
      role="treeitem"
      aria-expanded={isDirectory ? isExpanded : undefined}
      aria-selected={isSelected}
      tabIndex={0}
      draggable
      className={`
        group flex items-center gap-1 py-1 px-2 cursor-pointer
        transition-colors duration-150
        ${isSelected ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400' : ''}
        ${isHovered && !isSelected ? 'bg-gray-100 dark:bg-gray-800' : ''}
        ${isDragging ? 'opacity-50 bg-blue-100 dark:bg-blue-900' : ''}
        hover:bg-gray-100 dark:hover:bg-gray-800
        focus:outline-none focus:ring-2 focus:ring-blue-500/50
      `}
      style={{ paddingLeft: `${depth * 16 + 8}px` }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => onContextMenu(e, node)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {/* Expand/Collapse Icon */}
      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
        {isDirectory ? (
          <div
            className={`
              transition-transform duration-200
              ${isExpanded ? 'rotate-0' : '-rotate-90'}
            `}
          >
            <ChevronDown className="w-4 h-4 text-gray-500" />
          </div>
        ) : null}
      </div>

      {/* File/Folder Icon */}
      <Icon className={`w-4 h-4 flex-shrink-0 ${color}`} />

      {/* File/Folder Name */}
      <span
        className={`
          text-sm truncate flex-1
          ${isSelected ? 'font-medium' : ''}
        `}
        title={node.name}
      >
        {node.name}
      </span>

      {/* File Size (for files only) */}
      {!isDirectory && node.size !== undefined && (
        <span className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0 ml-2">
          {formatFileSize(node.size)}
        </span>
      )}

      {/* Drag Handle Indicator (shows on hover) */}
      <div
        className={`
          flex-shrink-0 opacity-0 group-hover:opacity-50 transition-opacity
          cursor-grab active:cursor-grabbing
        `}
        title="Drag to Chat or Terminal"
      >
        <GripVertical className="w-3 h-3 text-gray-400" />
      </div>
    </div>
  );
}

/**
 * Format file size in human-readable format
 */
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${units[i]}`;
}
