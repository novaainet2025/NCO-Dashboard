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
}

export interface MonacoEditorHandle {
  editor: monacoEditor.editor.IStandaloneCodeEditor | null;
  monaco: Monaco | null;
  getValue: () => string | undefined;
  setValue: (value: string) => void;
  focus: () => void;
  getPosition: () => monacoEditor.IPosition | null;
  setPosition: (position: monacoEditor.IPosition) => void;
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
    },
    ref
  ) => {
    const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<Monaco | null>(null);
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
    }));

    const handleEditorDidMount: OnMount = (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;
      setIsEditorReady(true);

      // Apply custom theme
      applyTheme(monaco, theme);

      // Register keyboard shortcuts
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        if (onSave && editorRef.current) {
          const currentValue = editorRef.current.getValue();
          onSave(currentValue);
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
            <div className="flex items-center justify-center h-full bg-gray-900">
              <div className="animate-pulse space-y-4 w-full max-w-4xl px-8">
                <div className="h-4 bg-gray-800 rounded w-3/4"></div>
                <div className="h-4 bg-gray-800 rounded w-full"></div>
                <div className="h-4 bg-gray-800 rounded w-5/6"></div>
                <div className="h-4 bg-gray-800 rounded w-full"></div>
                <div className="h-4 bg-gray-800 rounded w-2/3"></div>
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
