import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Editor, { type OnMount, type OnChange, type Monaco } from '@monaco-editor/react';
import type * as monacoEditor from 'monaco-editor';
import { getEditorOptions } from '@/lib/editor/monaco-config';
import { applyTheme } from '@/lib/editor/themes';

export interface MonacoEditorProps {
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
  onCursorChange?: (position: { lineNumber: number; column: number }) => void;
  // Extended editor options
  lineNumbers?: 'on' | 'off' | 'relative' | 'interval';
  folding?: boolean;
  showFoldingControls?: 'always' | 'never' | 'mouseover';
  stickyScroll?: boolean;
  glyphMargin?: boolean;
  fontSize?: number;
  renderLineHighlight?: 'none' | 'gutter' | 'line' | 'all';
  formatOnSave?: boolean;
  formatOnDisplay?: boolean;
}

export interface MonacoEditorHandle {
  editor: monacoEditor.editor.IStandaloneCodeEditor | null;
  monaco: Monaco | null;
  getValue: () => string | undefined;
  setValue: (value: string) => void;
  focus: () => void;
  getPosition: () => monacoEditor.IPosition | null;
  setPosition: (position: monacoEditor.IPosition) => void;
  revealLineInCenter: (lineNumber: number) => void;
  setHighlightRange: (startLine: number, endLine: number) => void;
  clearHighlights: () => void;
  formatCode: () => Promise<void>;
}

const MonacoEditor = forwardRef<MonacoEditorHandle, MonacoEditorProps>(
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
      onCursorChange,
      // Extended options
      lineNumbers,
      folding,
      showFoldingControls,
      stickyScroll,
      glyphMargin,
      fontSize,
      renderLineHighlight,
      formatOnSave: _formatOnSave, // Used via Ctrl+S handler
      formatOnDisplay: _formatOnDisplay, // Not used by monaco directly
    },
    ref
  ) => {
    const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<Monaco | null>(null);
    const decorationsRef = useRef<string[]>([]);
    const [isEditorReady, setIsEditorReady] = useState(false);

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
      revealLineInCenter: (lineNumber: number) => {
        editorRef.current?.revealLineInCenter(lineNumber);
      },
      setHighlightRange: (startLine: number, endLine: number) => {
        if (editorRef.current && monacoRef.current) {
          // Clear previous decorations
          decorationsRef.current = editorRef.current.deltaDecorations(
            decorationsRef.current,
            [{
              range: new monacoRef.current.Range(startLine, 1, endLine, 1),
              options: {
                isWholeLine: true,
                className: 'nco-highlight-line',
                glyphMarginClassName: 'nco-highlight-glyph',
              },
            }]
          );
        }
      },
      clearHighlights: () => {
        if (editorRef.current) {
          decorationsRef.current = editorRef.current.deltaDecorations(
            decorationsRef.current,
            []
          );
        }
      },
      formatCode: async () => {
        if (editorRef.current) {
          const action = editorRef.current.getAction('editor.action.formatDocument');
          if (action) {
            await action.run();
          }
        }
      },
    }));

    const handleEditorDidMount: OnMount = (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;
      setIsEditorReady(true);

      // Apply custom theme
      applyTheme(monaco, theme);

      // Register highlight decoration style
      const styleElement = document.getElementById('nco-monaco-highlight-styles');
      if (!styleElement) {
        const style = document.createElement('style');
        style.id = 'nco-monaco-highlight-styles';
        style.textContent = `
          .nco-highlight-line {
            background: linear-gradient(90deg, rgba(16, 185, 129, 0.25) 0%, rgba(16, 185, 129, 0.15) 50%, rgba(16, 185, 129, 0.05) 100%) !important;
            border-left: 4px solid #10b981 !important;
            animation: nco-monaco-pulse 1.5s ease-in-out infinite;
          }
          .nco-highlight-glyph {
            background-color: #10b981;
            width: 5px !important;
            margin-left: 3px;
            border-radius: 2px;
          }
          @keyframes nco-monaco-pulse {
            0%, 100% { background: linear-gradient(90deg, rgba(16, 185, 129, 0.25) 0%, rgba(16, 185, 129, 0.15) 50%, rgba(16, 185, 129, 0.05) 100%); }
            50% { background: linear-gradient(90deg, rgba(16, 185, 129, 0.35) 0%, rgba(16, 185, 129, 0.2) 50%, rgba(16, 185, 129, 0.08) 100%); }
          }
        `;
        document.head.appendChild(style);
      }

      // Register keyboard shortcuts
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        if (onSave && editorRef.current) {
          const currentValue = editorRef.current.getValue();
          onSave(currentValue);
        }
      });

      // Format document shortcut (Alt+Shift+F)
      editor.addCommand(monaco.KeyMod.Alt | monaco.KeyMod.Shift | monaco.KeyCode.KeyF, async () => {
        const action = editor.getAction('editor.action.formatDocument');
        if (action) {
          await action.run();
        }
      });

      // Configure HTML formatting options
      monaco.languages.html.htmlDefaults.setOptions({
        format: {
          tabSize: 2,
          insertSpaces: true,
          wrapLineLength: 120,
          wrapAttributes: 'auto',
          indentInnerHtml: true,
          preserveNewLines: true,
          maxPreserveNewLines: 2,
          endWithNewline: true,
        },
      });

      // Register cursor position change listener
      editor.onDidChangeCursorPosition((e) => {
        if (onCursorChange) {
          onCursorChange({
            lineNumber: e.position.lineNumber,
            column: e.position.column,
          });
        }
      });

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

    // Get editor options with overrides
    const editorOptions = getEditorOptions({
      readOnly,
      minimap: minimap !== undefined ? { enabled: minimap } : undefined,
      wordWrap: wordWrap,
      // Extended options
      ...(lineNumbers !== undefined && { lineNumbers }),
      ...(folding !== undefined && { folding }),
      ...(showFoldingControls !== undefined && { showFoldingControls }),
      ...(stickyScroll !== undefined && { stickyScroll: { enabled: stickyScroll } }),
      ...(glyphMargin !== undefined && { glyphMargin }),
      ...(fontSize !== undefined && { fontSize }),
      ...(renderLineHighlight !== undefined && { renderLineHighlight }),
    });

    return (
      <div className={`monaco-editor-container w-full h-full ${className}`} style={{ height, width: '100%' }}>
        <Editor
          height="100%"
          width="100%"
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
      </div>
    );
  }
);

MonacoEditor.displayName = 'MonacoEditor';

export default MonacoEditor;
