/**
import { Command, History, Terminal } from 'lucide-react';

 * Terminal Library - Central exports
 */

// PTY Client
export {
  PTYClient,
  createPTYClient,
  getDefaultPTYConfig,
  type PTYClientConfig,
  type PTYSession,
  type PTYMessage,
  type PTYClientEventType,
  type PTYClientEventHandler,
} from './pty-client';

// Terminal Theme
export {
  darkTheme,
  lightTheme,
  defaultDarkConfig,
  defaultLightConfig,
  getTerminalConfig,
  createCustomTheme,
  FONT_FAMILIES,
  FONT_SIZES,
  CURSOR_STYLES,
  type TerminalThemeConfig,
  type CursorStyle,
} from './terminal-theme';

// History Analyzer
export {
  HistoryAnalyzer,
  createHistoryAnalyzer,
  type CommandEntry,
  type CommandPattern,
  type CommandFrequency,
  type WorkflowPattern,
  type HistoryAnalysis,
  type HistoryAnalyzerConfig,
} from './history-analyzer';

// Command Suggester
export {
  CommandSuggester,
  createCommandSuggester,
  type CommandSuggestion,
  type SuggestionSource,
  type SuggestionCategory,
  type SuggestionContext,
  type ProjectType,
  type CommandSuggesterConfig,
} from './command-suggester';

// Script Integrator
export {
  ScriptIntegrator,
  createScriptIntegrator,
  parsePackageJson,
  extractScripts,
  type PackageJson,
  type PackageScript,
  type ScriptCategory,
  type ScriptIntegratorConfig,
} from './script-integrator';

// Error Detection System
export {
  // Error Patterns
  allPatterns,
  typescriptPatterns,
  eslintPatterns,
  npmPatterns,
  yarnPatterns,
  buildPatterns,
  runtimePatterns,
  gitPatterns,
  testPatterns,
  syntaxPatterns,
  importPatterns,
  getPatternsByCategory,
  getPatternsBySeverity,
  cleanAnsiCodes,
  extractFileLocation,
  extractStackTrace,
  type ErrorPattern,
  type ErrorCategory,
} from './error-patterns';

// Error Parser
export {
  ErrorParser,
  parseErrors,
  parseErrorLine,
  groupErrorsByCategory,
  groupErrorsByFile,
  filterErrorsBySeverity,
  getErrorSummary,
  type ParsedError,
  type ErrorParserConfig,
} from './error-parser';

// Error Context
export {
  ErrorContextManager,
  getErrorContext,
  extractCodeSnippet,
  type ErrorContext,
  type CodeSnippet,
  type DocumentationLink,
  type FixSuggestion,
  type ErrorHistoryEntry,
  type ErrorContextConfig,
} from './error-context';
