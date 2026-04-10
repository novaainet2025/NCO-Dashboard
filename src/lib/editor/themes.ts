import { Check, Tags } from 'lucide-react';

import type * as monacoEditor from 'monaco-editor';

/**
 * NCO Dark Theme - Based on VS Code Dark+
 */
export const NCO_DARK_THEME: monacoEditor.editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    // Comments
    { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
    { token: 'comment.block', foreground: '6A9955', fontStyle: 'italic' },
    { token: 'comment.line', foreground: '6A9955', fontStyle: 'italic' },

    // Strings
    { token: 'string', foreground: 'CE9178' },
    { token: 'string.quoted', foreground: 'CE9178' },
    { token: 'string.template', foreground: 'CE9178' },

    // Numbers
    { token: 'number', foreground: 'B5CEA8' },
    { token: 'number.hex', foreground: 'B5CEA8' },
    { token: 'number.binary', foreground: 'B5CEA8' },
    { token: 'number.octal', foreground: 'B5CEA8' },

    // Keywords
    { token: 'keyword', foreground: 'C586C0', fontStyle: 'bold' },
    { token: 'keyword.control', foreground: 'C586C0', fontStyle: 'bold' },
    { token: 'keyword.operator', foreground: 'D4D4D4' },

    // Types
    { token: 'type', foreground: '4EC9B0' },
    { token: 'type.identifier', foreground: '4EC9B0' },
    { token: 'type.primitive', foreground: '4EC9B0' },

    // Variables
    { token: 'variable', foreground: '9CDCFE' },
    { token: 'variable.name', foreground: '9CDCFE' },
    { token: 'variable.parameter', foreground: '9CDCFE' },
    { token: 'variable.predefined', foreground: '4FC1FF' },

    // Functions
    { token: 'function', foreground: 'DCDCAA' },
    { token: 'function.name', foreground: 'DCDCAA' },

    // Classes
    { token: 'class', foreground: '4EC9B0' },
    { token: 'class.name', foreground: '4EC9B0' },

    // Operators
    { token: 'operator', foreground: 'D4D4D4' },
    { token: 'delimiter', foreground: 'D4D4D4' },
    { token: 'delimiter.bracket', foreground: 'FFD700' },
    { token: 'delimiter.parenthesis', foreground: 'FFD700' },
    { token: 'delimiter.square', foreground: 'FFD700' },

    // Constants
    { token: 'constant', foreground: '4FC1FF' },
    { token: 'constant.language', foreground: '569CD6' },
    { token: 'constant.numeric', foreground: 'B5CEA8' },

    // Regexp
    { token: 'regexp', foreground: 'D16969' },

    // Tags (HTML/JSX)
    { token: 'tag', foreground: '569CD6' },
    { token: 'tag.id', foreground: '9CDCFE' },
    { token: 'tag.class', foreground: '9CDCFE' },

    // Attributes
    { token: 'attribute.name', foreground: '9CDCFE' },
    { token: 'attribute.value', foreground: 'CE9178' },

    // Meta
    { token: 'meta.embedded', foreground: 'D4D4D4' },
    { token: 'meta.preprocessor', foreground: 'C586C0' },

    // Markdown
    { token: 'heading', foreground: '569CD6', fontStyle: 'bold' },
    { token: 'emphasis', fontStyle: 'italic' },
    { token: 'strong', fontStyle: 'bold' },
    { token: 'link', foreground: '4FC1FF', fontStyle: 'underline' },

    // JSON
    { token: 'key', foreground: '9CDCFE' },
    { token: 'property', foreground: '9CDCFE' },

    // TypeScript specific
    { token: 'namespace', foreground: '4EC9B0' },
    { token: 'interface', foreground: '4EC9B0' },
    { token: 'enum', foreground: '4EC9B0' },
    { token: 'decorator', foreground: 'C586C0' },
  ],
  colors: {
    'editor.background': '#1E1E1E',
    'editor.foreground': '#D4D4D4',
    'editor.lineHighlightBackground': '#2A2A2A',
    'editor.selectionBackground': '#264F78',
    'editor.inactiveSelectionBackground': '#3A3D41',
    'editorCursor.foreground': '#AEAFAD',
    'editorWhitespace.foreground': '#3B3A32',
    'editorIndentGuide.background': '#404040',
    'editorIndentGuide.activeBackground': '#707070',
    'editorLineNumber.foreground': '#858585',
    'editorLineNumber.activeForeground': '#C6C6C6',
    'editor.selectionHighlightBackground': '#ADD6FF26',
    'editor.wordHighlightBackground': '#575757B8',
    'editor.wordHighlightStrongBackground': '#004972B8',
    'editorBracketMatch.background': '#0064001A',
    'editorBracketMatch.border': '#888888',
    'editorGutter.background': '#1E1E1E',
    'editorGutter.modifiedBackground': '#1B81A8',
    'editorGutter.addedBackground': '#487E02',
    'editorGutter.deletedBackground': '#F14C4C',
    'editorOverviewRuler.border': '#7f7f7f4D',
    'editorOverviewRuler.modifiedForeground': '#1B81A8',
    'editorOverviewRuler.addedForeground': '#487E02',
    'editorOverviewRuler.deletedForeground': '#F14C4C',
    'editorError.foreground': '#F48771',
    'editorWarning.foreground': '#CCA700',
    'editorInfo.foreground': '#75BEFF',
    'editorHint.foreground': '#EEEEEE',
    'scrollbarSlider.background': '#79797966',
    'scrollbarSlider.hoverBackground': '#646464B3',
    'scrollbarSlider.activeBackground': '#BFBFBF66',
    'minimapGutter.modifiedBackground': '#1B81A8',
    'minimapGutter.addedBackground': '#487E02',
    'minimapGutter.deletedBackground': '#F14C4C',
  },
};

/**
 * NCO Light Theme - Based on VS Code Light+
 */
export const NCO_LIGHT_THEME: monacoEditor.editor.IStandaloneThemeData = {
  base: 'vs',
  inherit: true,
  rules: [
    // Comments
    { token: 'comment', foreground: '008000', fontStyle: 'italic' },
    { token: 'comment.block', foreground: '008000', fontStyle: 'italic' },
    { token: 'comment.line', foreground: '008000', fontStyle: 'italic' },

    // Strings
    { token: 'string', foreground: 'A31515' },
    { token: 'string.quoted', foreground: 'A31515' },
    { token: 'string.template', foreground: 'A31515' },

    // Numbers
    { token: 'number', foreground: '098658' },

    // Keywords
    { token: 'keyword', foreground: '0000FF', fontStyle: 'bold' },
    { token: 'keyword.control', foreground: '0000FF', fontStyle: 'bold' },
    { token: 'keyword.operator', foreground: '000000' },

    // Types
    { token: 'type', foreground: '267F99' },
    { token: 'type.identifier', foreground: '267F99' },

    // Variables
    { token: 'variable', foreground: '001080' },
    { token: 'variable.predefined', foreground: '0070C1' },

    // Functions
    { token: 'function', foreground: '795E26' },

    // Classes
    { token: 'class', foreground: '267F99' },

    // Operators
    { token: 'operator', foreground: '000000' },
    { token: 'delimiter', foreground: '000000' },

    // Constants
    { token: 'constant', foreground: '0070C1' },
    { token: 'constant.language', foreground: '0000FF' },

    // Regexp
    { token: 'regexp', foreground: '811F3F' },

    // Tags
    { token: 'tag', foreground: '800000' },

    // Attributes
    { token: 'attribute.name', foreground: 'FF0000' },
    { token: 'attribute.value', foreground: '0451A5' },

    // Markdown
    { token: 'heading', foreground: '0000FF', fontStyle: 'bold' },
    { token: 'emphasis', fontStyle: 'italic' },
    { token: 'strong', fontStyle: 'bold' },
    { token: 'link', foreground: '0070C1', fontStyle: 'underline' },

    // JSON
    { token: 'key', foreground: '0451A5' },

    // TypeScript specific
    { token: 'namespace', foreground: '267F99' },
    { token: 'interface', foreground: '267F99' },
    { token: 'decorator', foreground: 'AF00DB' },
  ],
  colors: {
    'editor.background': '#FFFFFF',
    'editor.foreground': '#000000',
    'editor.lineHighlightBackground': '#F0F0F0',
    'editor.selectionBackground': '#ADD6FF',
    'editor.inactiveSelectionBackground': '#E5EBF1',
    'editorCursor.foreground': '#000000',
    'editorWhitespace.foreground': '#B3B3B3',
    'editorIndentGuide.background': '#D3D3D3',
    'editorIndentGuide.activeBackground': '#939393',
    'editorLineNumber.foreground': '#237893',
    'editorLineNumber.activeForeground': '#0B216F',
    'editor.selectionHighlightBackground': '#ADD6FF80',
    'editor.wordHighlightBackground': '#57575780',
    'editor.wordHighlightStrongBackground': '#0073E680',
    'editorBracketMatch.background': '#0064004D',
    'editorBracketMatch.border': '#B9B9B9',
    'editorGutter.background': '#FFFFFF',
    'editorGutter.modifiedBackground': '#1B81A8',
    'editorGutter.addedBackground': '#48985D',
    'editorGutter.deletedBackground': '#F14C4C',
    'editorError.foreground': '#E51400',
    'editorWarning.foreground': '#BF8803',
    'editorInfo.foreground': '#1A85FF',
    'scrollbarSlider.background': '#64646466',
    'scrollbarSlider.hoverBackground': '#646464B3',
    'scrollbarSlider.activeBackground': '#00000099',
  },
};

/**
 * Apply theme to Monaco editor
 */
export function applyTheme(monaco: any, theme: 'dark' | 'light'): void {
  if (theme === 'dark') {
    monaco.editor.defineTheme('nco-dark', NCO_DARK_THEME);
    monaco.editor.setTheme('nco-dark');
  } else {
    monaco.editor.defineTheme('nco-light', NCO_LIGHT_THEME);
    monaco.editor.setTheme('nco-light');
  }
}

/**
 * Get current theme name
 */
export function getCurrentTheme(): 'dark' | 'light' {
  // Check if system prefers dark mode
  if (typeof window !== 'undefined' && window.matchMedia) {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }
  return 'dark';
}

/**
 * Theme switcher utility
 */
export class ThemeSwitcher {
  private currentTheme: 'dark' | 'light';
  private monaco: any = null;
  private listeners: Array<(theme: 'dark' | 'light') => void> = [];

  constructor(initialTheme?: 'dark' | 'light') {
    this.currentTheme = initialTheme || getCurrentTheme();

    // Listen for system theme changes
    if (typeof window !== 'undefined' && window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        this.setTheme(e.matches ? 'dark' : 'light');
      });
    }
  }

  /**
   * Initialize with Monaco instance
   */
  init(monaco: any): void {
    this.monaco = monaco;
    applyTheme(monaco, this.currentTheme);
  }

  /**
   * Get current theme
   */
  getTheme(): 'dark' | 'light' {
    return this.currentTheme;
  }

  /**
   * Set theme
   */
  setTheme(theme: 'dark' | 'light'): void {
    this.currentTheme = theme;
    if (this.monaco) {
      applyTheme(this.monaco, theme);
    }
    this.notifyListeners(theme);
  }

  /**
   * Toggle theme
   */
  toggleTheme(): void {
    this.setTheme(this.currentTheme === 'dark' ? 'light' : 'dark');
  }

  /**
   * Add theme change listener
   */
  onThemeChange(callback: (theme: 'dark' | 'light') => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  /**
   * Notify all listeners
   */
  private notifyListeners(theme: 'dark' | 'light'): void {
    this.listeners.forEach((listener) => listener(theme));
  }
}

/**
 * Create a singleton theme switcher instance
 */
export const themeSwitcher = new ThemeSwitcher();
