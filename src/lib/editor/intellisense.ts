import { Check } from 'lucide-react';

import type * as monacoEditor from 'monaco-editor';
import { configureTypeScriptDefaults } from './monaco-config';

/**
 * IntelliSense configuration and utilities
 */

/**
 * Custom completion item
 */
export interface CustomCompletionItem {
  label: string;
  kind: monacoEditor.languages.CompletionItemKind;
  detail?: string;
  documentation?: string;
  insertText: string;
  range?: monacoEditor.IRange;
}

/**
 * Completion provider configuration
 */
export interface CompletionProviderConfig {
  triggerCharacters?: string[];
  provideCompletionItems: (
    model: monacoEditor.editor.ITextModel,
    position: monacoEditor.Position,
    context: monacoEditor.languages.CompletionContext,
    token: monacoEditor.CancellationToken
  ) => monacoEditor.languages.ProviderResult<monacoEditor.languages.CompletionList>;
}

/**
 * Initialize IntelliSense for TypeScript/JavaScript
 */
export function initializeIntelliSense(monaco: any): void {
  // Configure TypeScript defaults
  configureTypeScriptDefaults(monaco);

  // Add extra libraries
  addCommonTypeDefinitions(monaco);

  // Register custom completion providers
  registerPathCompletionProvider(monaco);
  registerReactSnippets(monaco);
  registerNodeModulesCompletion(monaco);
}

/**
 * Add common type definitions
 */
function addCommonTypeDefinitions(monaco: any): void {
  // Add React types
  const reactTypes = `
    declare module 'react' {
      export interface FC<P = {}> {
        (props: P, context?: any): React.ReactElement<any, any> | null;
        propTypes?: any;
        contextTypes?: any;
        defaultProps?: Partial<P>;
        displayName?: string;
      }

      export interface ReactElement<P = any> {
        type: any;
        props: P;
        key: string | number | null;
      }

      export function useState<S>(initialState: S | (() => S)): [S, (state: S) => void];
      export function useEffect(effect: () => void | (() => void), deps?: any[]): void;
      export function useRef<T>(initialValue: T): { current: T };
      export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: any[]): T;
      export function useMemo<T>(factory: () => T, deps: any[]): T;
      export function useContext<T>(context: React.Context<T>): T;
      export function useReducer<S, A>(reducer: (state: S, action: A) => S, initialState: S): [S, (action: A) => void];
    }
  `;

  if (monaco.languages?.typescript?.typescriptDefaults?.addExtraLib) {
    monaco.languages.typescript.typescriptDefaults.addExtraLib(
      reactTypes,
      'file:///node_modules/@types/react/index.d.ts'
    );

    monaco.languages.typescript.javascriptDefaults.addExtraLib(
      reactTypes,
      'file:///node_modules/@types/react/index.d.ts'
    );
  }
}

/**
 * Register path completion provider for imports
 */
function registerPathCompletionProvider(monaco: any): void {
  const pathCompletionProvider: CompletionProviderConfig = {
    triggerCharacters: ['/', '.', '@'],
    provideCompletionItems: (model, position, _context, _token) => {
      const textUntilPosition = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      // Check if we're in an import statement
      const importMatch = textUntilPosition.match(
        /import\s+.*?\s+from\s+['"]([^'"]*)|require\s*\(\s*['"]([^'"]*)/
      );

      if (!importMatch) {
        return { suggestions: [] };
      }

      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const suggestions: monacoEditor.languages.CompletionItem[] = [];

      // Suggest common paths
      const commonPaths = [
        { label: '@/components/', detail: 'Components directory' },
        { label: '@/lib/', detail: 'Library directory' },
        { label: '@/hooks/', detail: 'Hooks directory' },
        { label: '@/types/', detail: 'Types directory' },
        { label: '@/utils/', detail: 'Utils directory' },
        { label: '@/styles/', detail: 'Styles directory' },
        { label: '@/pages/', detail: 'Pages directory' },
        { label: './components/', detail: 'Relative components' },
        { label: '../', detail: 'Parent directory' },
      ];

      commonPaths.forEach((path) => {
        suggestions.push({
          label: path.label,
          kind: monaco.languages.CompletionItemKind.Folder,
          detail: path.detail,
          insertText: path.label,
          range,
        });
      });

      // Suggest common npm packages
      const commonPackages = [
        'react',
        'react-dom',
        'axios',
        'lodash',
        'date-fns',
        '@tanstack/react-query',
        'zod',
      ];

      commonPackages.forEach((pkg) => {
        suggestions.push({
          label: pkg,
          kind: monaco.languages.CompletionItemKind.Module,
          detail: 'npm package',
          insertText: pkg,
          range,
        });
      });

      return { suggestions };
    },
  };

  monaco.languages.registerCompletionItemProvider('typescript', pathCompletionProvider);
  monaco.languages.registerCompletionItemProvider('javascript', pathCompletionProvider);
}

/**
 * Register React snippets
 */
function registerReactSnippets(monaco: any): void {
  const reactSnippets: CompletionProviderConfig = {
    provideCompletionItems: (model, position, _context, _token) => {
      const textUntilPosition = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      // Don't show snippets inside strings or comments
      if (textUntilPosition.match(/['"`].*$/) || textUntilPosition.match(/\/\/.*$/)) {
        return { suggestions: [] };
      }

      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const suggestions: monacoEditor.languages.CompletionItem[] = [
        {
          label: 'rfc',
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'React Function Component',
          documentation: 'Create a React function component',
          insertText: [
            'interface ${1:ComponentName}Props {',
            '  $2',
            '}',
            '',
            'const ${1:ComponentName} = ({ $3 }: ${1:ComponentName}Props) => {',
            '  return (',
            '    <div>',
            '      $0',
            '    </div>',
            '  );',
            '};',
            '',
            'export default ${1:ComponentName};',
          ].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'usestate',
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'useState Hook',
          documentation: 'React useState hook',
          insertText: 'const [${1:state}, set${1/(.*)/${1:/capitalize}/}] = useState$2($3);$0',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'useeffect',
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'useEffect Hook',
          documentation: 'React useEffect hook',
          insertText: ['useEffect(() => {', '  $1', '}, [$2]);$0'].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'useref',
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'useRef Hook',
          documentation: 'React useRef hook',
          insertText: 'const ${1:ref} = useRef$2($3);$0',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'usecallback',
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'useCallback Hook',
          documentation: 'React useCallback hook',
          insertText: [
            'const ${1:memoizedCallback} = useCallback(',
            '  () => {',
            '    $2',
            '  },',
            '  [$3]',
            ');$0',
          ].join('\n'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
        {
          label: 'usememo',
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'useMemo Hook',
          documentation: 'React useMemo hook',
          insertText: 'const ${1:memoizedValue} = useMemo(() => $2, [$3]);$0',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        },
      ];

      return { suggestions };
    },
  };

  monaco.languages.registerCompletionItemProvider('typescript', reactSnippets);
  monaco.languages.registerCompletionItemProvider('typescriptreact', reactSnippets);
}

/**
 * Register node_modules completion
 */
function registerNodeModulesCompletion(_monaco: any): void {
  // This is a placeholder for future implementation
  // In a real application, this would read from package.json and provide
  // completions for installed packages
}

/**
 * Register custom completion provider
 */
export function registerCustomCompletionProvider(
  monaco: any,
  language: string,
  config: CompletionProviderConfig
): monacoEditor.IDisposable {
  return monaco.languages.registerCompletionItemProvider(language, config);
}

/**
 * AI suggestion integration point
 * This function prepares hooks for AI-powered code suggestions
 */
export interface AISuggestion {
  text: string;
  range: monacoEditor.IRange;
  kind: 'completion' | 'refactor' | 'fix';
  confidence: number;
}

export class AICompletionProvider {
  private monaco: any;
  private disposables: monacoEditor.IDisposable[] = [];
  private suggestionCallback?: (
    code: string,
    position: monacoEditor.Position,
    context: monacoEditor.languages.CompletionContext
  ) => Promise<AISuggestion[]>;

  constructor(monaco: any) {
    this.monaco = monaco;
  }

  /**
   * Set AI suggestion callback
   */
  setSuggestionCallback(
    callback: (
      code: string,
      position: monacoEditor.Position,
      context: monacoEditor.languages.CompletionContext
    ) => Promise<AISuggestion[]>
  ): void {
    this.suggestionCallback = callback;
  }

  /**
   * Register AI completion provider
   */
  register(language: string): void {
    const provider: CompletionProviderConfig = {
      triggerCharacters: ['.', ' '],
      provideCompletionItems: async (model, position, context, _token) => {
        if (!this.suggestionCallback) {
          return { suggestions: [] };
        }

        const code = model.getValue();
        const suggestions = await this.suggestionCallback(code, position, context);

        return {
          suggestions: suggestions.map((suggestion) => ({
            label: '✨ AI: ' + suggestion.text.substring(0, 50) + '...',
            kind: this.monaco.languages.CompletionItemKind.Snippet,
            detail: `AI Suggestion (${Math.round(suggestion.confidence * 100)}% confidence)`,
            documentation: suggestion.text,
            insertText: suggestion.text,
            range: suggestion.range,
            sortText: '0', // Sort AI suggestions to the top
          })),
        };
      },
    };

    const disposable = this.monaco.languages.registerCompletionItemProvider(language, provider);
    this.disposables.push(disposable);
  }

  /**
   * Dispose all registered providers
   */
  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}

/**
 * Create AI completion provider
 */
export function createAICompletionProvider(monaco: any): AICompletionProvider {
  return new AICompletionProvider(monaco);
}
