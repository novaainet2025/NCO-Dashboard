/**
 * FileDropZone Component
 *
 * Visual drop zone for file drag & drop operations
 * - Displays drag-over effects
 * - Handles file path insertion
 * - Integrates with AI assistant chat
 */

import { type ReactNode } from 'react';
import { useDropZone, type FileNode, type FileDropCallback } from '@/hooks/useFileDragDrop';

export interface FileDropZoneProps {
  /** Callback when file is dropped */
  onFileDrop: FileDropCallback;

  /** Whether drop zone is enabled */
  enabled?: boolean;

  /** Children to render inside drop zone */
  children: ReactNode;

  /** Custom className for styling */
  className?: string;

  /** Show visual indicator when drag is active */
  showIndicator?: boolean;

  /** Custom drop zone message */
  dropMessage?: string;
}

/**
 * FileDropZone - Visual drop zone component for file operations
 */
export function FileDropZone({
  onFileDrop,
  enabled = true,
  children,
  className = '',
  showIndicator = true,
  dropMessage = 'Drop file here to reference',
}: FileDropZoneProps) {
  const {
    isDraggingOver,
    onDragOver,
    onDragEnter,
    onDragLeave,
    onDrop,
  } = useDropZone(onFileDrop, enabled);

  return (
    <div
      className={`file-drop-zone relative ${className}`}
      onDragOver={onDragOver}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}

      {/* Drag-over indicator overlay */}
      {showIndicator && isDraggingOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-blue-500/10 border-2 border-blue-500 border-dashed rounded pointer-events-none">
          <div className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg">
            <div className="flex items-center gap-2">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              <span className="font-medium">{dropMessage}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Minimal drop zone variant (no visual overlay)
 */
export function MinimalFileDropZone({
  onFileDrop,
  enabled = true,
  children,
  className = '',
}: Omit<FileDropZoneProps, 'showIndicator' | 'dropMessage'>) {
  const {
    onDragOver,
    onDragEnter,
    onDragLeave,
    onDrop,
  } = useDropZone(onFileDrop, enabled);

  return (
    <div
      className={`file-drop-zone-minimal ${className}`}
      onDragOver={onDragOver}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}
    </div>
  );
}

/**
 * Inline drop target (smaller drop zone for inline elements)
 */
export interface InlineDropTargetProps {
  onFileDrop: FileDropCallback;
  enabled?: boolean;
  className?: string;
  placeholder?: string;
}

export function InlineDropTarget({
  onFileDrop,
  enabled = true,
  className = '',
  placeholder = 'Drop file here',
}: InlineDropTargetProps) {
  const {
    isDraggingOver,
    onDragOver,
    onDragEnter,
    onDragLeave,
    onDrop,
  } = useDropZone(onFileDrop, enabled);

  return (
    <div
      className={`inline-drop-target inline-flex items-center gap-2 px-3 py-1.5 rounded border-2 border-dashed transition-colors ${
        isDraggingOver
          ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
          : 'border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 text-gray-500'
      } ${className}`}
      onDragOver={onDragOver}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <svg
        className="w-4 h-4"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
        />
      </svg>
      <span className="text-sm font-medium">{placeholder}</span>
    </div>
  );
}

/**
 * File reference badge (shows dropped file)
 */
export interface FileReferenceBadgeProps {
  file: FileNode;
  onRemove?: () => void;
  className?: string;
}

export function FileReferenceBadge({
  file,
  onRemove,
  className = '',
}: FileReferenceBadgeProps) {
  return (
    <div
      className={`file-reference-badge inline-flex items-center gap-2 px-3 py-1.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 ${className}`}
    >
      {/* File icon */}
      <svg
        className="w-4 h-4 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
        />
      </svg>

      {/* File name */}
      <span className="text-sm font-medium truncate max-w-[200px]" title={file.path}>
        {file.name}
      </span>

      {/* Remove button */}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="flex-shrink-0 hover:bg-blue-500/20 rounded p-0.5 transition-colors"
          aria-label="Remove file reference"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
