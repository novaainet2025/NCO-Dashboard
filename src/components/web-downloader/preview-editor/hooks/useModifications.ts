/**
 * useModifications Hook
 * Manages modification history, undo/redo operations for PreviewEditor
 * Extracted from PreviewEditor.tsx for better testability and reusability
 */

import { useState, useCallback, useRef, RefObject } from 'react';
import type { ElementModification, HistoryEntry, SelectedElement } from '../types';

export interface UseModificationsProps {
  selectedElement: SelectedElement | null;
  editScope: 'current' | 'all';
  htmlFiles: Array<{ name: string }>;
  selectedFile: string;
  iframeRef: RefObject<HTMLIFrameElement>;
  sendCommand: (command: { type: string; [key: string]: unknown }) => void;
  showNotification: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
}

export interface UseModificationsReturn {
  modifications: ElementModification[];
  undoHistory: HistoryEntry[];
  redoHistory: HistoryEntry[];
  hasUnsavedChanges: boolean;
  addModification: (
    type: ElementModification['type'],
    oldValue: string,
    newValue: string,
    property?: string
  ) => void;
  undoLastChange: () => void;
  redoLastChange: () => void;
  clearModifications: () => void;
  setModifications: React.Dispatch<React.SetStateAction<ElementModification[]>>;
}

const MAX_HISTORY = 50;

export function useModifications({
  selectedElement,
  editScope,
  htmlFiles,
  selectedFile,
  iframeRef,
  sendCommand,
  showNotification,
}: UseModificationsProps): UseModificationsReturn {
  const [modifications, setModifications] = useState<ElementModification[]>([]);
  const [undoHistory, setUndoHistory] = useState<HistoryEntry[]>([]);
  const [redoHistory, setRedoHistory] = useState<HistoryEntry[]>([]);

  // Track current HTML snapshot for undo
  const currentHtmlSnapshotRef = useRef<string>('');

  const hasUnsavedChanges = modifications.length > 0;

  // Add a modification record
  const addModification = useCallback(
    (type: ElementModification['type'], oldValue: string, newValue: string, property?: string) => {
      if (!selectedElement) return;

      const mod: ElementModification = {
        id: `mod-${Date.now()}`,
        selector: selectedElement.selector,
        type,
        property,
        oldValue,
        newValue,
        scope: editScope,
        affectedFiles: editScope === 'all' ? htmlFiles.map((f) => f.name) : [selectedFile],
        timestamp: Date.now(),
      };

      // Capture current HTML snapshot for undo
      const iframe = iframeRef.current;
      let previousHtml = currentHtmlSnapshotRef.current;
      if (iframe?.contentDocument) {
        previousHtml = iframe.contentDocument.documentElement.outerHTML;
        currentHtmlSnapshotRef.current = previousHtml;
      }

      const historyEntry: HistoryEntry = {
        id: `history-${Date.now()}`,
        modification: mod,
        previousHtml,
        canUndo: true,
      };

      setUndoHistory((prev) => {
        const newHistory = [...prev, historyEntry];
        return newHistory.length > MAX_HISTORY ? newHistory.slice(-MAX_HISTORY) : newHistory;
      });

      setModifications((prev) => {
        const newMods = [...prev, mod];
        return newMods.length > MAX_HISTORY ? newMods.slice(-MAX_HISTORY) : newMods;
      });

      // Clear redo history on new change
      setRedoHistory([]);
    },
    [selectedElement, editScope, htmlFiles, selectedFile, iframeRef]
  );

  // Undo last change
  const undoLastChange = useCallback(() => {
    if (undoHistory.length === 0) {
      showNotification('info', '되돌릴 변경사항이 없습니다');
      return;
    }

    const lastEntry = undoHistory[undoHistory.length - 1];

    // Save current state to redo history
    const iframe = iframeRef.current;
    if (iframe?.contentDocument) {
      const currentHtml = iframe.contentDocument.documentElement.outerHTML;
      setRedoHistory((prev) => [
        ...prev,
        {
          ...lastEntry,
          previousHtml: currentHtml,
        },
      ]);
    }

    // Restore previous state
    if (lastEntry.previousHtml && editScope === 'current') {
      sendCommand({
        type: 'update-html-content',
        html: lastEntry.previousHtml,
      });
    } else if (lastEntry.modification.scope === 'all') {
      showNotification('info', '모든 페이지 변경 복원 중...');
      sendCommand({ type: 'refresh' });
    }

    // Remove from undo history
    setUndoHistory((prev) => prev.slice(0, -1));
    setModifications((prev) => prev.slice(0, -1));

    showNotification('success', '변경이 취소되었습니다');
  }, [undoHistory, editScope, sendCommand, showNotification, iframeRef]);

  // Redo last undone change
  const redoLastChange = useCallback(() => {
    if (redoHistory.length === 0) {
      showNotification('info', '다시 적용할 변경사항이 없습니다');
      return;
    }

    const lastRedo = redoHistory[redoHistory.length - 1];
    const mod = lastRedo.modification;

    // Move from redo to undo history
    setRedoHistory((prev) => prev.slice(0, -1));
    setUndoHistory((prev) => [...prev, lastRedo]);
    setModifications((prev) => [...prev, mod]);

    // Re-apply the modification
    if (mod.selector) {
      switch (mod.type) {
        case 'text':
          sendCommand({
            type: 'update-text',
            selector: mod.selector,
            value: mod.newValue,
          });
          break;
        case 'style':
          sendCommand({
            type: 'update-style',
            selector: mod.selector,
            property: mod.property,
            value: mod.newValue,
          });
          break;
        case 'attribute':
          sendCommand({
            type: 'update-attribute',
            selector: mod.selector,
            attribute: mod.property,
            value: mod.newValue,
          });
          break;
        case 'html':
          sendCommand({
            type: 'update-html',
            selector: mod.selector,
            value: mod.newValue,
          });
          break;
        case 'delete':
          sendCommand({
            type: 'delete-element',
            selector: mod.selector,
          });
          break;
      }
    }

    showNotification('success', '변경이 다시 적용되었습니다');
  }, [redoHistory, sendCommand, showNotification]);

  // Clear all modifications
  const clearModifications = useCallback(() => {
    setModifications([]);
    setUndoHistory([]);
    setRedoHistory([]);
  }, []);

  return {
    modifications,
    undoHistory,
    redoHistory,
    hasUnsavedChanges,
    addModification,
    undoLastChange,
    redoLastChange,
    clearModifications,
    setModifications,
  };
}

export default useModifications;
