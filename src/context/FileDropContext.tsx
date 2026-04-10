/**
import { Terminal } from 'lucide-react';

 * FileDropContext - Global context for file drag-and-drop operations
 * Enables dragging files from FileTree to Chat and Terminal
 */

import React, { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';

export type DropTarget = 'chat' | 'terminal' | null;

export interface DraggedFile {
  entry: FileSystemEntry;
  displayName: string;
}

interface FileDropContextType {
  // Dragging state
  isDragging: boolean;
  draggedFile: DraggedFile | null;
  activeDropTarget: DropTarget;

  // Actions
  startDrag: (entry: FileSystemEntry) => void;
  endDrag: () => void;
  setActiveDropTarget: (target: DropTarget) => void;

  // Drop handlers (set by target components)
  onDropToChat: ((file: DraggedFile) => void) | null;
  onDropToTerminal: ((file: DraggedFile) => void) | null;
  setDropHandler: (target: DropTarget, handler: ((file: DraggedFile) => void) | null) => void;
}

const FileDropContext = createContext<FileDropContextType | undefined>(undefined);

export function FileDropProvider({ children }: { children: ReactNode }) {
  const [isDragging, setIsDragging] = useState(false);
  const [draggedFile, setDraggedFile] = useState<DraggedFile | null>(null);
  const [activeDropTarget, setActiveDropTarget] = useState<DropTarget>(null);
  const [onDropToChat, setOnDropToChat] = useState<((file: DraggedFile) => void) | null>(null);
  const [onDropToTerminal, setOnDropToTerminal] = useState<((file: DraggedFile) => void) | null>(null);

  const startDrag = useCallback((entry: FileSystemEntry) => {
    setIsDragging(true);
    setDraggedFile({
      entry,
      displayName: entry.name,
    });
  }, []);

  const endDrag = useCallback(() => {
    // Handle drop if there's an active target
    if (activeDropTarget && draggedFile) {
      if (activeDropTarget === 'chat' && onDropToChat) {
        onDropToChat(draggedFile);
      } else if (activeDropTarget === 'terminal' && onDropToTerminal) {
        onDropToTerminal(draggedFile);
      }
    }

    setIsDragging(false);
    setDraggedFile(null);
    setActiveDropTarget(null);
  }, [activeDropTarget, draggedFile, onDropToChat, onDropToTerminal]);

  const setDropHandler = useCallback((target: DropTarget, handler: ((file: DraggedFile) => void) | null) => {
    if (target === 'chat') {
      setOnDropToChat(() => handler);
    } else if (target === 'terminal') {
      setOnDropToTerminal(() => handler);
    }
  }, []);

  const value: FileDropContextType = {
    isDragging,
    draggedFile,
    activeDropTarget,
    startDrag,
    endDrag,
    setActiveDropTarget,
    onDropToChat,
    onDropToTerminal,
    setDropHandler,
  };

  return (
    <FileDropContext.Provider value={value}>
      {children}
    </FileDropContext.Provider>
  );
}

export function useFileDrop(): FileDropContextType {
  const context = useContext(FileDropContext);
  if (!context) {
    throw new Error('useFileDrop must be used within FileDropProvider');
  }
  return context;
}

/**
 * Hook for components that can receive dropped files
 */
export function useFileDropTarget(
  target: Exclude<DropTarget, null>,
  onDrop: (file: DraggedFile) => void
) {
  const { isDragging, activeDropTarget, setActiveDropTarget, setDropHandler } = useFileDrop();

  // Register drop handler
  React.useEffect(() => {
    setDropHandler(target, onDrop);
    return () => setDropHandler(target, null);
  }, [target, onDrop, setDropHandler]);

  const isOver = activeDropTarget === target;

  const dropTargetProps = {
    onDragEnter: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveDropTarget(target);
    },
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
    },
    onDragLeave: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Only clear if leaving to outside the target
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX;
      const y = e.clientY;
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
        setActiveDropTarget(null);
      }
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Drop handling is done in endDrag
    },
  };

  return {
    isDragging,
    isOver,
    dropTargetProps,
  };
}

/**
 * Hook for components that can be dragged
 */
export function useFileDragSource(entry: FileSystemEntry) {
  const { startDrag, endDrag } = useFileDrop();

  const dragSourceProps = {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      // Set data for native drag and drop
      e.dataTransfer.setData('application/json', JSON.stringify({
        type: 'file-tree-item',
        path: entry.path,
        name: entry.name,
        fileType: entry.type,
      }));
      e.dataTransfer.effectAllowed = 'copy';

      // Create custom drag image
      const dragImage = document.createElement('div');
      dragImage.className = 'fixed px-3 py-2 bg-card text-white rounded-lg shadow-lg text-sm font-medium pointer-events-none z-[9999]';
      dragImage.innerHTML = `${entry.type === 'directory' ? '📁' : '📄'} ${entry.name}`;
      dragImage.style.position = 'absolute';
      dragImage.style.top = '-1000px';
      document.body.appendChild(dragImage);
      e.dataTransfer.setDragImage(dragImage, 0, 0);

      // Clean up drag image after drag starts
      setTimeout(() => {
        document.body.removeChild(dragImage);
      }, 0);

      startDrag(entry);
    },
    onDragEnd: () => {
      endDrag();
    },
  };

  return { dragSourceProps };
}
