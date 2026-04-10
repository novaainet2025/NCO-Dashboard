import { Check, Keyboard } from 'lucide-react';

import type * as monacoEditor from 'monaco-editor';

/**
 * Default Monaco Editor options
 */
export const DEFAULT_EDITOR_OPTIONS: monacoEditor.editor.IStandaloneEditorConstructionOptions = {
  fontSize: 14,
  fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', 'Monaco', monospace",
  fontLigatures: true,
  tabSize: 2,
  insertSpaces: true,
  detectIndentation: true,
  minimap: {
    enabled: true,
    maxColumn: 80,
    renderCharacters: false,
  },
  wordWrap: 'on',
  lineNumbers: 'on',
  renderLineHighlight: 'all',
  scrollBeyondLastLine: false,
  automaticLayout: true,
  suggestOnTriggerCharacters: true,
  quickSuggestions: {
    other: true,
    comments: false,
    strings: true,
  },
  parameterHints: {
    enabled: true,
  },
  folding: true,
  foldingStrategy: 'indentation',
  showFoldingControls: 'mouseover',
  matchBrackets: 'always',
  bracketPairColorization: {
    enabled: true,
  },
  autoClosingBrackets: 'always',
  autoClosingQuotes: 'always',
  autoSurround: 'languageDefined',
  formatOnPaste: true,
  formatOnType: true,
  smoothScrolling: true,
  cursorBlinking: 'smooth',
  cursorSmoothCaretAnimation: 'on',
  renderWhitespace: 'selection',
  renderControlCharacters: false,
  guides: {
    indentation: true,
    highlightActiveIndentation: true,
  },
  rulers: [],
  codeLens: true,
  contextmenu: true,
  mouseWheelZoom: true,
  links: true,
  colorDecorators: true,
  // lightbulb: {
  //   enabled: 'on',
  // },
  acceptSuggestionOnCommitCharacter: true,
  acceptSuggestionOnEnter: 'on',
  snippetSuggestions: 'top',
  suggest: {
    filterGraceful: true,
    snippetsPreventQuickSuggestions: false,
    localityBonus: true,
    shareSuggestSelections: true,
    showIcons: true,
    showStatusBar: true,
  },
  padding: {
    top: 16,
    bottom: 16,
  },
  scrollbar: {
    vertical: 'visible',
    horizontal: 'visible',
    useShadows: true,
    verticalHasArrows: false,
    horizontalHasArrows: false,
    verticalScrollbarSize: 10,
    horizontalScrollbarSize: 10,
  },
  overviewRulerBorder: false,
  overviewRulerLanes: 3,
  fixedOverflowWidgets: true,
  glyphMargin: true,
};

/**
 * Language-specific configurations
 */
export const LANGUAGE_CONFIGS: Record<
  string,
  Partial<monacoEditor.editor.IStandaloneEditorConstructionOptions>
> = {
  typescript: {
    tabSize: 2,
    insertSpaces: true,
    autoIndent: 'full',
  },
  javascript: {
    tabSize: 2,
    insertSpaces: true,
    autoIndent: 'full',
  },
  json: {
    tabSize: 2,
    insertSpaces: true,
    autoIndent: 'full',
    formatOnType: true,
    formatOnPaste: true,
  },
  markdown: {
    wordWrap: 'on',
    minimap: { enabled: false },
    lineNumbers: 'off',
    renderWhitespace: 'none',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  css: {
    tabSize: 2,
    insertSpaces: true,
    autoIndent: 'full',
    colorDecorators: true,
  },
  html: {
    tabSize: 2,
    insertSpaces: true,
    autoIndent: 'full',
    formatOnType: true,
  },
};

/**
 * Get editor options with language-specific overrides
 */
export function getEditorOptions(
  options?: Partial<monacoEditor.editor.IStandaloneEditorConstructionOptions>,
  language?: string
): monacoEditor.editor.IStandaloneEditorConstructionOptions {
  const languageConfig = language ? LANGUAGE_CONFIGS[language] || {} : {};

  return {
    ...DEFAULT_EDITOR_OPTIONS,
    ...languageConfig,
    ...options,
  };
}

/**
 * Keyboard binding configurations
 */
export interface KeyBinding {
  key: number;
  command: string;
  when?: string;
}

/**
 * Default keyboard bindings
 */
export const DEFAULT_KEY_BINDINGS = [
  {
    name: 'Save',
    description: 'Save current file',
    key: 'Ctrl+S / Cmd+S',
    handler: 'editor.action.save',
  },
  {
    name: 'Format Document',
    description: 'Format the entire document',
    key: 'Shift+Alt+F',
    handler: 'editor.action.formatDocument',
  },
  {
    name: 'Quick Fix',
    description: 'Show quick fixes',
    key: 'Ctrl+. / Cmd+.',
    handler: 'editor.action.quickFix',
  },
  {
    name: 'Go to Definition',
    description: 'Jump to symbol definition',
    key: 'F12',
    handler: 'editor.action.revealDefinition',
  },
  {
    name: 'Find References',
    description: 'Find all references',
    key: 'Shift+F12',
    handler: 'editor.action.goToReferences',
  },
  {
    name: 'Rename Symbol',
    description: 'Rename symbol',
    key: 'F2',
    handler: 'editor.action.rename',
  },
  {
    name: 'Command Palette',
    description: 'Open command palette',
    key: 'F1 / Ctrl+Shift+P',
    handler: 'editor.action.quickCommand',
  },
  {
    name: 'Toggle Comment',
    description: 'Toggle line comment',
    key: 'Ctrl+/ / Cmd+/',
    handler: 'editor.action.commentLine',
  },
] as const;

/**
 * Setup custom keyboard bindings
 */
export function setupKeyboardBindings(
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  monaco: typeof monacoEditor,
  customBindings?: Record<string, () => void>
): void {
  if (customBindings) {
    Object.entries(customBindings).forEach(([key, handler]) => {
      const keyCode = parseKeyString(key, monaco);
      if (keyCode !== null) {
        editor.addCommand(keyCode, handler);
      }
    });
  }
}

/**
 * Parse key string to Monaco key code
 * Example: "Ctrl+Shift+P" -> KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.KeyP
 */
function parseKeyString(keyString: string, monaco: typeof monacoEditor): number | null {
  const parts = keyString.split('+').map((p) => p.trim().toLowerCase());
  let keyCode = 0;

  for (const part of parts) {
    switch (part) {
      case 'ctrl':
      case 'cmd':
        keyCode |= monaco.KeyMod.CtrlCmd;
        break;
      case 'shift':
        keyCode |= monaco.KeyMod.Shift;
        break;
      case 'alt':
        keyCode |= monaco.KeyMod.Alt;
        break;
      case 'win':
      case 'meta':
        keyCode |= monaco.KeyMod.WinCtrl;
        break;
      default: {
        // Try to match key code
        const key = part.toUpperCase();
        const keyCodeKey = `Key${key.charAt(0).toUpperCase()}${key.slice(1)}` as keyof typeof monaco.KeyCode;
        if (keyCodeKey in monaco.KeyCode) {
          keyCode |= monaco.KeyCode[keyCodeKey];
        } else {
          return null;
        }
      }
    }
  }

  return keyCode || null;
}

/**
 * TypeScript compiler options for Monaco
 * Note: TypeScript language service configuration is handled at runtime
 * when Monaco is available in the browser environment
 */
export const TYPESCRIPT_COMPILER_OPTIONS = {
  target: 99, // ES2022
  allowNonTsExtensions: true,
  moduleResolution: 2, // NodeJs
  module: 99, // ESNext
  noEmit: true,
  esModuleInterop: true,
  jsx: 2, // React
  reactNamespace: 'React',
  allowJs: true,
  typeRoots: ['node_modules/@types'],
  strict: true,
  skipLibCheck: true,
  resolveJsonModule: true,
  isolatedModules: true,
  noUnusedLocals: false,
  noUnusedParameters: false,
  allowSyntheticDefaultImports: true,
  forceConsistentCasingInFileNames: true,
};

/**
 * Configure TypeScript defaults for Monaco
 * This function is called at runtime when Monaco is loaded
 */
export function configureTypeScriptDefaults(monaco: any): void {
  // Check if TypeScript language support is available
  if (!monaco.languages.typescript) {
    // [REMOVED] console.warn('Monaco TypeScript language support not available');
    return;
  }

  try {
    // TypeScript
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions(TYPESCRIPT_COMPILER_OPTIONS);

    // JavaScript
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
      ...TYPESCRIPT_COMPILER_OPTIONS,
      allowJs: true,
      checkJs: false,
    });

    // Enable diagnostics
    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
      diagnosticCodesToIgnore: [1108], // Ignore "return statement not in function" for top-level await
    });

    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
    });

    // Set eager model sync
    if (monaco.languages.typescript.typescriptDefaults.setEagerModelSync) {
      monaco.languages.typescript.typescriptDefaults.setEagerModelSync(true);
      monaco.languages.typescript.javascriptDefaults.setEagerModelSync(true);
    }
  } catch (error) {
    // [REMOVED] console.error('Error configuring TypeScript defaults:', error);
  }
}
