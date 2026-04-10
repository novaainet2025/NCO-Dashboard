/**
import { Check, File, Text } from 'lucide-react';

 * useFileDragDrop Hook
 *
 * Provides drag & drop functionality for file tree operations
 * - useDragFile: Makes file nodes draggable
 * - useDropZone: Creates drop zones for AI assistant integration
 * - Formats file paths as @file:path/to/file for AI consumption
 */

import { useCallback, useRef, type DragEvent } from 'react';

// File node data structure
export interface FileNode {
  path: string;
  name: string;
  type: 'file' | 'directory';
  absolutePath?: string;
}

// Drag data transfer format
export interface FileDragData {
  type: 'nco-file';
  file: FileNode;
  formattedPath: string; // @file:path/to/file
}

// Drop event callback type
export type FileDropCallback = (file: FileNode, formattedPath: string) => void;

/**
 * Format file path for AI assistant
 * @param path - Absolute or relative file path
 * @returns Formatted path with @file: prefix
 */
export function formatFilePath(path: string): string {
  // Remove leading slash for cleaner paths
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `@file:${cleanPath}`;
}

/**
 * Hook to make file nodes draggable
 * @param file - File node data
 * @returns Drag event handlers
 */
export function useDragFile(file: FileNode) {
  const handleDragStart = useCallback(
    (event: DragEvent<HTMLElement>) => {
      const formattedPath = formatFilePath(file.absolutePath || file.path);

      const dragData: FileDragData = {
        type: 'nco-file',
        file,
        formattedPath,
      };

      // Set drag data
      event.dataTransfer.setData('application/json', JSON.stringify(dragData));
      event.dataTransfer.effectAllowed = 'copy';

      // Add visual feedback class
      event.currentTarget.classList.add('opacity-50');
    },
    [file]
  );

  const handleDragEnd = useCallback((event: DragEvent<HTMLElement>) => {
    // Remove visual feedback
    event.currentTarget.classList.remove('opacity-50');
  }, []);

  return {
    draggable: true,
    onDragStart: handleDragStart,
    onDragEnd: handleDragEnd,
  };
}

/**
 * Hook to create drop zones for file drops
 * @param onDrop - Callback when file is dropped
 * @param enabled - Whether drop zone is active (default: true)
 * @returns Drop event handlers and state
 */
export function useDropZone(
  onDrop: FileDropCallback,
  enabled: boolean = true
) {
  const isDraggingOverRef = useRef(false);

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled) return;

      event.preventDefault();
      event.stopPropagation();

      // Check if dragging file data
      const types = Array.from(event.dataTransfer.types);
      if (types.includes('application/json')) {
        event.dataTransfer.dropEffect = 'copy';

        if (!isDraggingOverRef.current) {
          isDraggingOverRef.current = true;
          event.currentTarget.classList.add('drag-over');
        }
      }
    },
    [enabled]
  );

  const handleDragEnter = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled) return;

      event.preventDefault();
      event.stopPropagation();
    },
    [enabled]
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled) return;

      event.preventDefault();
      event.stopPropagation();

      // Only remove if leaving the drop zone entirely
      const relatedTarget = event.relatedTarget as HTMLElement;
      if (!event.currentTarget.contains(relatedTarget)) {
        isDraggingOverRef.current = false;
        event.currentTarget.classList.remove('drag-over');
      }
    },
    [enabled]
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled) return;

      event.preventDefault();
      event.stopPropagation();

      // Remove visual feedback
      isDraggingOverRef.current = false;
      event.currentTarget.classList.remove('drag-over');

      try {
        // Parse drag data
        const jsonData = event.dataTransfer.getData('application/json');
        if (!jsonData) return;

        const dragData: FileDragData = JSON.parse(jsonData);

        // Validate drag data
        if (dragData.type !== 'nco-file' || !dragData.file) {
          // [REMOVED] console.warn('[useDropZone] Invalid drag data:', dragData);
          return;
        }

        // Call drop callback
        onDrop(dragData.file, dragData.formattedPath);
      } catch (error) {
        // [REMOVED] console.error('[useDropZone] Failed to parse drop data:', error);
      }
    },
    [enabled, onDrop]
  );

  return {
    isDraggingOver: isDraggingOverRef.current,
    onDragOver: handleDragOver,
    onDragEnter: handleDragEnter,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
  };
}

/**
 * Extract file paths from text containing @file: references
 * @param text - Text to scan for file references
 * @returns Array of file paths found
 */
export function extractFileReferences(text: string): string[] {
  const filePattern = /@file:([^\s]+)/g;
  const matches = text.matchAll(filePattern);
  return Array.from(matches, match => match[1]);
}

/**
 * Check if element or its parents are draggable
 * @param element - Element to check
 * @returns True if element is within a draggable context
 */
export function isDraggableElement(element: HTMLElement): boolean {
  let current: HTMLElement | null = element;
  while (current) {
    if (current.draggable === true) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}
