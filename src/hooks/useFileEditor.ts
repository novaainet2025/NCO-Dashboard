/**
import { Component, File, Save } from 'lucide-react';

 * useFileEditor - File editor state management hook
 *
 * Extracted from FileTreePage God Component to manage:
 * - File content loading and caching
 * - Unsaved changes tracking
 * - Save operations with status feedback
 */

import { useState, useCallback } from 'react';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';
import { readFile, writeFile } from '@/lib/filesystem/file-api';

export interface FileEditorState {
  fileContent: string;
  originalContent: string;
  isLoading: boolean;
  error: string | null;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  saveMessage: string | null;
}

export interface FileEditorActions {
  loadFile: (file: FileSystemEntry) => Promise<boolean>;
  handleEditorChange: (value: string | undefined) => void;
  handleSave: (filePath: string) => Promise<boolean>;
  closeFile: () => void;
  setError: (error: string | null) => void;
  confirmUnsavedChanges: () => boolean;
}

export function useFileEditor(): FileEditorState & FileEditorActions {
  // Editor state
  const [fileContent, setFileContent] = useState<string>('');
  const [originalContent, setOriginalContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  /**
   * Confirm if user wants to discard unsaved changes
   */
  const confirmUnsavedChanges = useCallback((): boolean => {
    if (!hasUnsavedChanges) return true;
    return window.confirm('You have unsaved changes. Discard them?');
  }, [hasUnsavedChanges]);

  /**
   * Load file content
   */
  const loadFile = useCallback(async (file: FileSystemEntry): Promise<boolean> => {
    setError(null);
    setHasUnsavedChanges(false);

    if (file.type === 'file') {
      setIsLoading(true);
      const result = await readFile(file.path);
      setIsLoading(false);

      if (result.success) {
        setFileContent(result.data.content);
        setOriginalContent(result.data.content);
        return true;
      } else {
        setError(result.error.message);
        setFileContent('');
        setOriginalContent('');
        return false;
      }
    } else {
      setFileContent('');
      setOriginalContent('');
      return true;
    }
  }, []);

  /**
   * Handle editor content change
   */
  const handleEditorChange = useCallback((value: string | undefined) => {
    if (value !== undefined) {
      setFileContent(value);
      setHasUnsavedChanges(value !== originalContent);
    }
  }, [originalContent]);

  /**
   * Save file
   */
  const handleSave = useCallback(async (filePath: string): Promise<boolean> => {
    setIsSaving(true);
    setSaveMessage(null);

    const result = await writeFile(filePath, fileContent);

    setIsSaving(false);

    if (result.success) {
      setOriginalContent(fileContent);
      setHasUnsavedChanges(false);
      setSaveMessage('Saved!');
      setTimeout(() => setSaveMessage(null), 2000);
      return true;
    } else {
      setError(`Failed to save: ${result.error.message}`);
      return false;
    }
  }, [fileContent]);

  /**
   * Close file and reset state
   */
  const closeFile = useCallback(() => {
    setFileContent('');
    setOriginalContent('');
    setHasUnsavedChanges(false);
    setError(null);
    setSaveMessage(null);
  }, []);

  return {
    // State
    fileContent,
    originalContent,
    isLoading,
    error,
    hasUnsavedChanges,
    isSaving,
    saveMessage,
    // Actions
    loadFile,
    handleEditorChange,
    handleSave,
    closeFile,
    setError,
    confirmUnsavedChanges,
  };
}
