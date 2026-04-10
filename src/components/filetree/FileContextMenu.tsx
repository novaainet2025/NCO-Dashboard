/**
 * FileContextMenu Component
 * Right-click context menu for file operations
 * Supports sending file references to Chat and Terminal
 */

import { useEffect, useRef } from 'react';
import {
  FilePlus,
  FolderPlus,
  Edit3,
  Trash2,
  Copy,
  ExternalLink,
  FolderOpen,
  Scissors,
  ClipboardPaste,
  MessageSquare,
  Terminal,
} from 'lucide-react';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';

export interface ContextMenuAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  separator?: boolean;
}

export interface FileContextMenuProps {
  position: { x: number; y: number };
  node: FileSystemEntry | null;
  onClose: () => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onRename: () => void;
  onDelete: () => void;
  onCopyPath: () => void;
  onRevealInExplorer: () => void;
  onCut?: () => void;
  onCopy?: () => void;
  onPaste?: () => void;
  hasCopiedItem?: boolean;
  onSendToChat?: () => void;
  onSendToTerminal?: () => void;
}

export function FileContextMenu({
  position,
  node,
  onClose,
  onNewFile,
  onNewFolder,
  onRename,
  onDelete,
  onCopyPath,
  onRevealInExplorer,
  onCut,
  onCopy,
  onPaste,
  hasCopiedItem = false,
  onSendToChat,
  onSendToTerminal,
}: FileContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const isDirectory = node?.type === 'directory';

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  // Adjust position to keep menu on screen
  useEffect(() => {
    if (menuRef.current) {
      const menu = menuRef.current;
      const rect = menu.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Adjust horizontal position
      if (rect.right > viewportWidth) {
        menu.style.left = `${viewportWidth - rect.width - 10}px`;
      }

      // Adjust vertical position
      if (rect.bottom > viewportHeight) {
        menu.style.top = `${viewportHeight - rect.height - 10}px`;
      }
    }
  }, [position]);

  const actions: (ContextMenuAction | { separator: boolean })[] = [
    {
      label: 'New File',
      icon: <FilePlus className="w-4 h-4" />,
      onClick: () => {
        onNewFile();
        onClose();
      },
    },
    {
      label: 'New Folder',
      icon: <FolderPlus className="w-4 h-4" />,
      onClick: () => {
        onNewFolder();
        onClose();
      },
    },
    { separator: true },
    ...(onCut
      ? [
        {
          label: 'Cut',
          icon: <Scissors className="w-4 h-4" />,
          onClick: () => {
            onCut();
            onClose();
          },
          disabled: !node,
        },
      ]
      : []),
    ...(onCopy
      ? [
        {
          label: 'Copy',
          icon: <Copy className="w-4 h-4" />,
          onClick: () => {
            onCopy();
            onClose();
          },
          disabled: !node,
        },
      ]
      : []),
    ...(onPaste
      ? [
        {
          label: 'Paste',
          icon: <ClipboardPaste className="w-4 h-4" />,
          onClick: () => {
            onPaste();
            onClose();
          },
          disabled: !hasCopiedItem || !isDirectory,
        },
      ]
      : []),
    ...(onCut || onCopy || onPaste ? [{ separator: true }] : []),
    {
      label: 'Rename',
      icon: <Edit3 className="w-4 h-4" />,
      onClick: () => {
        onRename();
        onClose();
      },
      disabled: !node,
    },
    {
      label: 'Delete',
      icon: <Trash2 className="w-4 h-4" />,
      onClick: () => {
        onDelete();
        onClose();
      },
      disabled: !node,
    },
    { separator: true },
    {
      label: 'Copy Path',
      icon: <Copy className="w-4 h-4" />,
      onClick: () => {
        onCopyPath();
        onClose();
      },
      disabled: !node,
    },
    {
      label: 'Reveal in Explorer',
      icon: <FolderOpen className="w-4 h-4" />,
      onClick: () => {
        onRevealInExplorer();
        onClose();
      },
      disabled: !node,
    },
    ...(onSendToChat || onSendToTerminal ? [{ separator: true }] : []),
    ...(onSendToChat
      ? [
        {
          label: 'Send to Chat',
          icon: <MessageSquare className="w-4 h-4" />,
          onClick: () => {
            onSendToChat();
            onClose();
          },
          disabled: !node,
        },
      ]
      : []),
    ...(onSendToTerminal
      ? [
        {
          label: 'Send to Terminal',
          icon: <Terminal className="w-4 h-4" />,
          onClick: () => {
            onSendToTerminal();
            onClose();
          },
          disabled: !node,
        },
      ]
      : []),
  ];

  return (
    <div
      ref={menuRef}
      className="fixed z-50 min-w-[200px] bg-white dark:bg-card border border-gray-200 dark:border-border rounded-lg shadow-lg py-1"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
    >
      {actions.map((action, index) => {
        if ('separator' in action) {
          return (
            <div
              key={`separator-${index}`}
              className="h-px bg-gray-200 dark:bg-gray-700 my-1"
            />
          );
        }

        const item = action as ContextMenuAction;
        return (
          <button
            key={item.label}
            onClick={item.onClick}
            disabled={item.disabled}
            className={`
              w-full flex items-center gap-3 px-4 py-2 text-sm
              transition-colors duration-150
              ${item.disabled
                ? 'text-gray-400 dark:text-gray-600 cursor-not-allowed'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }
              ${item.label === 'Delete' && !item.disabled ? 'hover:text-red-600 dark:hover:text-red-400' : ''}
            `}
          >
            <span className={item.disabled ? 'opacity-50' : ''}>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
