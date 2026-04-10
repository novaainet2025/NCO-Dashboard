/**
 * Monaco Editor Integration Example
 * This file demonstrates how to use the Monaco Editor components
 */

import { useState, useRef, useEffect } from 'react';
import MonacoEditor, { type MonacoEditorHandle } from './MonacoEditor';
import EditorTabs, { type EditorTab } from './EditorTabs';
import { themeSwitcher } from '@/lib/editor/themes';

interface FileTab extends EditorTab {
  content: string;
  language: 'typescript' | 'javascript' | 'json' | 'markdown' | 'css' | 'html';
}

const EXAMPLE_FILES: FileTab[] = [
  {
    id: '1',
    name: 'App.tsx',
    path: '/src/App.tsx',
    modified: false,
    language: 'typescript',
    content: `import React from 'react';

interface AppProps {
  title: string;
}

const App: React.FC<AppProps> = ({ title }) => {
  const [count, setCount] = React.useState(0);

  return (
    <div className="app">
      <h1>{title}</h1>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>
        Increment
      </button>
    </div>
  );
};

export default App;`,
  },
  {
    id: '2',
    name: 'utils.ts',
    path: '/src/utils.ts',
    modified: false,
    language: 'typescript',
    content: `/**
 * Utility functions
 */

export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  delay: number
): ((...args: Parameters<T>) => void) => {
  let timeoutId: ReturnType<typeof setTimeout>;

  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
};

export const formatDate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};`,
  },
  {
    id: '3',
    name: 'styles.css',
    path: '/src/styles.css',
    modified: false,
    language: 'css',
    content: `.app {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  font-family: system-ui, -apple-system, sans-serif;
}

h1 {
  color: #333;
  font-size: 2rem;
  margin-bottom: 1rem;
}

button {
  background: #007bff;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;
}

button:hover {
  background: #0056b3;
}`,
  },
  {
    id: '4',
    name: 'config.json',
    path: '/config.json',
    modified: false,
    language: 'json',
    content: `{
  "name": "NCO Dashboard",
  "version": "2.0.0",
  "features": {
    "monaco": true,
    "terminal": true,
    "fileTree": true
  },
  "theme": "dark",
  "autoSave": true,
  "tabSize": 2
}`,
  },
];

export default function EditorExample() {
  const [tabs, setTabs] = useState<FileTab[]>(EXAMPLE_FILES);
  const [activeTabId, setActiveTabId] = useState('1');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const editorRef = useRef<MonacoEditorHandle>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  // Initialize theme switcher
  useEffect(() => {
    const cleanup = themeSwitcher.onThemeChange((newTheme) => {
      setTheme(newTheme);
    });
    return cleanup;
  }, []);

  const handleChange = (value: string | undefined) => {
    if (value !== undefined && activeTab) {
      setTabs(
        tabs.map((t) =>
          t.id === activeTabId ? { ...t, content: value, modified: true } : t
        )
      );
    }
  };

  const handleSave = (value: string) => {
    // [REMOVED] console.log('💾 Saving file:', activeTab?.path);
    // [REMOVED] console.log('Content:', value);

    if (activeTab) {
      setTabs(
        tabs.map((t) =>
          t.id === activeTabId ? { ...t, modified: false } : t
        )
      );

      // Show success message
      alert(`File saved: ${activeTab.name}`);
    }
  };

  const handleTabClose = (tabId: string) => {
    const tabToClose = tabs.find((t) => t.id === tabId);

    // Confirm if modified
    if (tabToClose?.modified) {
      const confirm = window.confirm(
        `"${tabToClose.name}" has unsaved changes. Close anyway?`
      );
      if (!confirm) return;
    }

    const newTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(newTabs);

    // Switch to another tab if closing active tab
    if (activeTabId === tabId && newTabs.length > 0) {
      setActiveTabId(newTabs[0].id);
    }
  };

  const handleTabReorder = (fromIndex: number, toIndex: number) => {
    const newTabs = [...tabs];
    const [movedTab] = newTabs.splice(fromIndex, 1);
    newTabs.splice(toIndex, 0, movedTab);
    setTabs(newTabs);
  };

  const toggleTheme = () => {
    themeSwitcher.toggleTheme();
  };

  const formatDocument = () => {
    if (editorRef.current?.editor) {
      editorRef.current.editor.getAction('editor.action.formatDocument')?.run();
    }
  };

  const showCommands = () => {
    if (editorRef.current?.editor) {
      editorRef.current.editor.trigger('keyboard', 'editor.action.quickCommand', null);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-background border-b border-gray-800">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">Monaco Editor Example</h2>
          <span className="text-xs text-gray-500">
            {tabs.length} {tabs.length === 1 ? 'file' : 'files'} open
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={formatDocument}
            className="px-3 py-1 text-xs text-gray-300 bg-card hover:bg-gray-700 rounded"
            title="Format Document (Shift+Alt+F)"
          >
            Format
          </button>
          <button
            onClick={showCommands}
            className="px-3 py-1 text-xs text-gray-300 bg-card hover:bg-gray-700 rounded"
            title="Command Palette (F1)"
          >
            Commands
          </button>
          <button
            onClick={toggleTheme}
            className="px-3 py-1 text-xs text-gray-300 bg-card hover:bg-gray-700 rounded"
          >
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
        </div>
      </div>

      {/* Editor Tabs */}
      <EditorTabs
        tabs={tabs}
        activeTabId={activeTabId}
        onTabClick={setActiveTabId}
        onTabClose={handleTabClose}
        onTabReorder={handleTabReorder}
      />

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        {activeTab ? (
          <MonacoEditor
            ref={editorRef}
            value={activeTab.content}
            language={activeTab.language}
            theme={theme}
            onChange={handleChange}
            onSave={handleSave}
            height="100%"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500">
            No file selected
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between px-4 py-1 bg-background border-t border-gray-800 text-xs">
        <div className="flex items-center gap-4 text-gray-400">
          <span>File: {activeTab?.path || 'None'}</span>
          <span>Language: {activeTab?.language || 'N/A'}</span>
          {activeTab?.modified && (
            <span className="text-yellow-500">● Modified</span>
          )}
        </div>
        <div className="text-gray-500">
          Press Ctrl+S (Cmd+S) to save
        </div>
      </div>
    </div>
  );
}
