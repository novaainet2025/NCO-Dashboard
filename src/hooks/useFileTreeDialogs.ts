/**
import { Component, Copy, Delete, File } from 'lucide-react';

 * useFileTreeDialogs - File tree dialog state and operations hook
 *
 * Extracted from FileTreePage God Component to manage:
 * - New file/folder dialogs
 * - Rename dialog
 * - Delete confirmation dialog
 * - Cut/copy/paste operations
 * - File CRUD operations
 */

import { useState, useCallback } from 'react';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';
import { createFile, createDirectory, renameFile, deleteFile } from '@/lib/filesystem/file-api';

export interface DialogState {
  showNewFileDialog: boolean;
  showNewFolderDialog: boolean;
  showRenameDialog: boolean;
  showDeleteConfirm: boolean;
  dialogInput: string;
  dialogTarget: FileSystemEntry | null;
  copiedItem: {
    node: FileSystemEntry;
    operation: 'cut' | 'copy';
  } | null;
}

export interface DialogActions {
  openNewFileDialog: (target: FileSystemEntry) => void;
  openNewFolderDialog: (target: FileSystemEntry) => void;
  openRenameDialog: (target: FileSystemEntry) => void;
  openDeleteDialog: (target: FileSystemEntry) => void;
  closeAllDialogs: () => void;
  setDialogInput: (input: string) => void;
  setCopiedItem: (item: { node: FileSystemEntry; operation: 'cut' | 'copy' } | null) => void;
  handleCreateFile: () => Promise<boolean>;
  handleCreateFolder: () => Promise<boolean>;
  handleRename: () => Promise<{ success: boolean; newPath?: string }>;
  handleDelete: () => Promise<boolean>;
  handlePaste: (targetNode: FileSystemEntry) => Promise<boolean>;
  handleCopy: (node: FileSystemEntry) => void;
  handleCut: (node: FileSystemEntry) => void;
}

export interface UseFileTreeDialogsOptions {
  onRefresh: () => void;
  onError: (message: string) => void;
}

export function useFileTreeDialogs(options: UseFileTreeDialogsOptions): DialogState & DialogActions {
  const { onRefresh, onError } = options;

  // Dialog state
  const [showNewFileDialog, setShowNewFileDialog] = useState(false);
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false);
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [dialogInput, setDialogInput] = useState('');
  const [dialogTarget, setDialogTarget] = useState<FileSystemEntry | null>(null);
  const [copiedItem, setCopiedItem] = useState<{
    node: FileSystemEntry;
    operation: 'cut' | 'copy';
  } | null>(null);

  /**
   * Open new file dialog
   */
  const openNewFileDialog = useCallback((target: FileSystemEntry) => {
    setDialogTarget(target);
    setDialogInput('');
    setShowNewFileDialog(true);
  }, []);

  /**
   * Open new folder dialog
   */
  const openNewFolderDialog = useCallback((target: FileSystemEntry) => {
    setDialogTarget(target);
    setDialogInput('');
    setShowNewFolderDialog(true);
  }, []);

  /**
   * Open rename dialog
   */
  const openRenameDialog = useCallback((target: FileSystemEntry) => {
    setDialogTarget(target);
    setDialogInput(target.name);
    setShowRenameDialog(true);
  }, []);

  /**
   * Open delete confirmation dialog
   */
  const openDeleteDialog = useCallback((target: FileSystemEntry) => {
    setDialogTarget(target);
    setShowDeleteConfirm(true);
  }, []);

  /**
   * Close all dialogs
   */
  const closeAllDialogs = useCallback(() => {
    setShowNewFileDialog(false);
    setShowNewFolderDialog(false);
    setShowRenameDialog(false);
    setShowDeleteConfirm(false);
    setDialogInput('');
    setDialogTarget(null);
  }, []);

  /**
   * Copy file/folder
   */
  const handleCopy = useCallback((node: FileSystemEntry) => {
    setCopiedItem({ node, operation: 'copy' });
  }, []);

  /**
   * Cut file/folder
   */
  const handleCut = useCallback((node: FileSystemEntry) => {
    setCopiedItem({ node, operation: 'cut' });
  }, []);

  /**
   * Create new file
   */
  const handleCreateFile = useCallback(async (): Promise<boolean> => {
    if (!dialogTarget || !dialogInput.trim()) return false;

    const parentPath = dialogTarget.type === 'directory'
      ? dialogTarget.path
      : dialogTarget.path.replace(/\/[^/]+$/, '');
    const newPath = `${parentPath}/${dialogInput.trim()}`;

    const result = await createFile(newPath);

    if (result.success) {
      setShowNewFileDialog(false);
      setDialogInput('');
      onRefresh();
      return true;
    } else {
      onError(`Failed to create file: ${result.error.message}`);
      return false;
    }
  }, [dialogTarget, dialogInput, onRefresh, onError]);

  /**
   * Create new folder
   */
  const handleCreateFolder = useCallback(async (): Promise<boolean> => {
    if (!dialogTarget || !dialogInput.trim()) return false;

    const parentPath = dialogTarget.type === 'directory'
      ? dialogTarget.path
      : dialogTarget.path.replace(/\/[^/]+$/, '');
    const newPath = `${parentPath}/${dialogInput.trim()}`;

    const result = await createDirectory(newPath);

    if (result.success) {
      setShowNewFolderDialog(false);
      setDialogInput('');
      onRefresh();
      return true;
    } else {
      onError(`Failed to create folder: ${result.error.message}`);
      return false;
    }
  }, [dialogTarget, dialogInput, onRefresh, onError]);

  /**
   * Rename file/folder
   */
  const handleRename = useCallback(async (): Promise<{ success: boolean; newPath?: string }> => {
    if (!dialogTarget || !dialogInput.trim()) return { success: false };

    const parentPath = dialogTarget.path.replace(/\/[^/]+$/, '');
    const newPath = `${parentPath}/${dialogInput.trim()}`;

    const result = await renameFile(dialogTarget.path, newPath);

    if (result.success) {
      setShowRenameDialog(false);
      setDialogInput('');
      onRefresh();
      return { success: true, newPath };
    } else {
      onError(`Failed to rename: ${result.error.message}`);
      return { success: false };
    }
  }, [dialogTarget, dialogInput, onRefresh, onError]);

  /**
   * Delete file/folder
   */
  const handleDelete = useCallback(async (): Promise<boolean> => {
    if (!dialogTarget) return false;

    const result = await deleteFile(dialogTarget.path, dialogTarget.type === 'directory');

    if (result.success) {
      setShowDeleteConfirm(false);
      onRefresh();
      return true;
    } else {
      onError(`Failed to delete: ${result.error.message}`);
      return false;
    }
  }, [dialogTarget, onRefresh, onError]);

  /**
   * Paste file/folder
   */
  const handlePaste = useCallback(async (targetNode: FileSystemEntry): Promise<boolean> => {
    if (!copiedItem) return false;

    const targetPath = targetNode.type === 'directory'
      ? targetNode.path
      : targetNode.path.replace(/\/[^/]+$/, '');
    const newPath = `${targetPath}/${copiedItem.node.name}`;

    if (copiedItem.operation === 'cut') {
      const result = await renameFile(copiedItem.node.path, newPath);
      if (result.success) {
        setCopiedItem(null);
        onRefresh();
        return true;
      } else {
        onError(`Failed to move: ${result.error.message}`);
        return false;
      }
    } else {
      // Copy operation - not implemented in file-api yet
      onError('Copy operation not yet implemented');
      return false;
    }
  }, [copiedItem, onRefresh, onError]);

  return {
    // State
    showNewFileDialog,
    showNewFolderDialog,
    showRenameDialog,
    showDeleteConfirm,
    dialogInput,
    dialogTarget,
    copiedItem,
    // Actions
    openNewFileDialog,
    openNewFolderDialog,
    openRenameDialog,
    openDeleteDialog,
    closeAllDialogs,
    setDialogInput,
    setCopiedItem,
    handleCreateFile,
    handleCreateFolder,
    handleRename,
    handleDelete,
    handlePaste,
    handleCopy,
    handleCut,
  };
}
