/**
 * Monaco Editor with Inline Edit (Cmd+K) Integration Example
 *
 * This component demonstrates how to integrate the inline edit feature
 * with an existing Monaco editor instance.
 */

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useCallback } from 'react';
import Editor, { type OnMount, type OnChange, type Monaco } from '@monaco-editor/react';
import type * as monacoEditor from 'monaco-editor';
import { getEditorOptions } from '@/lib/editor/monaco-config';
import { applyTheme } from '@/lib/editor/themes';
import InlineEditPopup from './InlineEditPopup';
import {
  extractSelectionContext,
  validateSelection,
  getSmartContext
} from '@/lib/editor/selection-context';
import {
  createDiffActionManager,
  applyTextReplacement,
  type DiffActionManager
} from '@/lib/editor/diff-actions';

export interface MonacoEditorWithInlineEditProps {
  value: string;
  language: 'typescript' | 'javascript' | 'json' | 'markdown' | 'css' | 'html';
  onChange?: (value: string | undefined) => void;
  readOnly?: boolean;
  theme?: 'dark' | 'light';
  height?: string;
  className?: string;
  onSave?: (value: string) => void;
  minimap?: boolean;
  wordWrap?: 'off' | 'on' | 'wordWrapColumn' | 'bounded';
}

export interface MonacoEditorHandle {
  editor: monacoEditor.editor.IStandaloneCodeEditor | null;
  monaco: Monaco | null;
  getValue: () => string | undefined;
  setValue: (value: string) => void;
  focus: () => void;
  getPosition: () => monacoEditor.IPosition | null;
  setPosition: (position: monacoEditor.IPosition) => void;
  triggerInlineEdit: () => void;
}

const MonacoEditorWithInlineEdit = forwardRef<MonacoEditorHandle, MonacoEditorWithInlineEditProps>(
  (
    {
      value,
      language,
      onChange,
      readOnly = false,
      theme = 'dark',
      height = '100%',
      className = '',
      onSave,
      minimap,
      wordWrap,
    },
    ref
  ) => {
    const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<Monaco | null>(null);
    const diffManagerRef = useRef<DiffActionManager | null>(null);
    const [isEditorReady, setIsEditorReady] = useState(false);

    // Inline edit popup state
    const [showInlineEdit, setShowInlineEdit] = useState(false);
    const [inlineEditPosition, setInlineEditPosition] = useState<monacoEditor.IPosition | null>(null);
    const [inlineEditSelection, setInlineEditSelection] = useState<string>('');
    const [inlineEditRange, setInlineEditRange] = useState<monacoEditor.IRange | null>(null);

    // Trigger inline edit popup
    const triggerInlineEdit = useCallback(() => {
      if (!editorRef.current || !monacoRef.current) {
        // [REMOVED] console.warn('Editor not ready');
        return;
      }

      // Validate selection
      const validationError = validateSelection(editorRef.current);
      if (validationError) {
        // [REMOVED] console.warn('Invalid selection:', validationError);
        // Try to get smart context if no selection
        const smartContext = getSmartContext(editorRef.current, monacoRef.current);
        if (!smartContext) {
          alert(validationError);
          return;
        }
      }

      // Extract context
      const context = extractSelectionContext(editorRef.current);
      if (!context) {
        alert('Please select some code to edit');
        return;
      }

      // Get current selection
      const selection = editorRef.current.getSelection();
      const position = editorRef.current.getPosition();

      if (!selection || !position) {
        alert('No selection available');
        return;
      }

      // Store selection info and show popup
      setInlineEditSelection(context.selectedText);
      setInlineEditPosition(position);
      setInlineEditRange(selection);
      setShowInlineEdit(true);
    }, []);

    // Handle accepting AI changes
    const handleAcceptChanges = useCallback((newText: string) => {
      if (!editorRef.current || !inlineEditRange) return;

      // Apply the text replacement
      const success = applyTextReplacement(
        editorRef.current,
        inlineEditRange,
        newText,
        'inline-edit-accept'
      );

      if (success) {
        // [REMOVED] console.log('Changes applied successfully');
        // Trigger onChange if provided
        if (onChange) {
          onChange(editorRef.current.getValue());
        }
      } else {
        // [REMOVED] console.error('Failed to apply changes');
      }

      // Close popup
      setShowInlineEdit(false);
    }, [inlineEditRange, onChange]);

    // Handle rejecting AI changes
    const handleRejectChanges = useCallback(() => {
      // [REMOVED] console.log('Changes rejected');
      setShowInlineEdit(false);
    }, []);

    // Handle closing popup
    const handleClosePopup = useCallback(() => {
      setShowInlineEdit(false);
    }, []);

    // Expose editor instance and methods via ref
    useImperativeHandle(ref, () => ({
      editor: editorRef.current,
      monaco: monacoRef.current,
      getValue: () => editorRef.current?.getValue(),
      setValue: (newValue: string) => {
        if (editorRef.current) {
          editorRef.current.setValue(newValue);
        }
      },
      focus: () => {
        editorRef.current?.focus();
      },
      getPosition: () => editorRef.current?.getPosition() || null,
      setPosition: (position: monacoEditor.IPosition) => {
        editorRef.current?.setPosition(position);
      },
      triggerInlineEdit,
    }));

    const handleEditorDidMount: OnMount = (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;
      setIsEditorReady(true);

      // Apply custom theme
      applyTheme(monaco, theme);

      // Initialize diff action manager
      diffManagerRef.current = createDiffActionManager(editor, monaco);

      // Register Cmd+K / Ctrl+K for inline edit
      editor.addCommand(
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyK,
        () => {
          triggerInlineEdit();
        }
      );

      // Register Cmd+S / Ctrl+S for save
      editor.addCommand(
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
        () => {
          if (onSave && editorRef.current) {
            const currentValue = editorRef.current.getValue();
            onSave(currentValue);
          }
        }
      );

      // Focus editor on mount
      editor.focus();
    };

    const handleEditorChange: OnChange = (value) => {
      if (onChange) {
        onChange(value);
      }
    };

    // Update theme when it changes
    useEffect(() => {
      if (isEditorReady && monacoRef.current) {
        applyTheme(monacoRef.current, theme);
      }
    }, [theme, isEditorReady]);

    // Cleanup on unmount
    useEffect(() => {
      return () => {
        if (diffManagerRef.current) {
          diffManagerRef.current.dispose();
        }
      };
    }, []);

    // Get editor options with overrides
    const editorOptions = getEditorOptions({
      readOnly,
      minimap: minimap !== undefined ? { enabled: minimap } : undefined,
      wordWrap: wordWrap,
    });

    return (
      <div className={`monaco-editor-container relative ${className}`} style={{ height }}>
        <Editor
          height={height}
          language={language}
          value={value}
          onChange={handleEditorChange}
          onMount={handleEditorDidMount}
          theme={theme === 'dark' ? 'nco-dark' : 'nco-light'}
          options={editorOptions}
          loading={
            <div className="flex items-center justify-center h-full bg-background">
              <div className="animate-pulse space-y-4 w-full max-w-4xl px-8">
                <div className="h-4 bg-card rounded w-3/4"></div>
                <div className="h-4 bg-card rounded w-full"></div>
                <div className="h-4 bg-card rounded w-5/6"></div>
                <div className="h-4 bg-card rounded w-full"></div>
                <div className="h-4 bg-card rounded w-2/3"></div>
                <div className="flex justify-center items-center mt-8">
                  <div className="text-gray-500 text-sm">Loading Editor...</div>
                </div>
              </div>
            </div>
          }
        />

        {/* Inline Edit Popup */}
        {showInlineEdit &&
          editorRef.current &&
          monacoRef.current &&
          inlineEditPosition && (
            <InlineEditPopup
              editor={editorRef.current}
              monaco={monacoRef.current}
              position={inlineEditPosition}
              selectedText={inlineEditSelection}
              onClose={handleClosePopup}
              onAccept={handleAcceptChanges}
              onReject={handleRejectChanges}
            />
          )}
      </div>
    );
  }
);

MonacoEditorWithInlineEdit.displayName = 'MonacoEditorWithInlineEdit';

export default MonacoEditorWithInlineEdit;
