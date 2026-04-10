/**
 * Comprehensive Error Recovery System for Vibe Coding
 *
 * MISSION: NEVER fail - always return working code
 *
 * Features:
 * - Intelligent error detection and classification
 * - Multiple recovery strategies per error type
 * - Auto-continuation for truncated responses
 * - Self-healing generation loop
 * - Bulletproof fallback templates
 * - Provider switching on rate limits
 *
 * @version 2.0.0
 */

import { validateCompleteness, type CompletenessResult } from './auto-continuation';
import { autoFixCode, validateCode } from './code-quality-fixer';
import {
  ANIMATION_PRESETS,
  TAILWIND_PATTERNS,
  COMPONENT_BLUEPRINTS,
} from './webflow-design-system';
import { vibeLogger } from '@/lib/logger';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * All possible error types in Vibe Coding
 */
export type ErrorType =
  | 'json_parse_error'
  | 'truncated_response'
  | 'empty_response'
  | 'invalid_code'
  | 'missing_sections'
  | 'syntax_error'
  | 'runtime_error'
  | 'network_error'
  | 'rate_limit'
  | 'timeout'
  | 'provider_error'
  | 'validation_failed'
  | 'incomplete_component'
  | 'missing_imports'
  | 'unknown';

/**
 * Error severity levels
 */
export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Recovery result from a strategy
 */
export interface RecoveryResult {
  success: boolean;
  result?: GeneratedCode;
  newStrategy?: string;
  message?: string;
  retryWithProvider?: string;
  shouldContinue?: boolean;
}

/**
 * Fallback result when all recovery fails
 */
export interface FallbackResult {
  success: true; // Fallback ALWAYS succeeds
  result: GeneratedCode;
  message: string;
  wasGenerated: boolean;
}

/**
 * Error recovery strategy interface
 */
export interface ErrorRecoveryStrategy {
  name: string;
  priority: number;
  detect(error: Error | string, context: RecoveryContext): ErrorType | null;
  canRecover(errorType: ErrorType): boolean;
  recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult>;
  fallback(context: RecoveryContext): Promise<FallbackResult>;
}

/**
 * Generated code structure
 */
export interface GeneratedCode {
  files: GeneratedFile[];
  mainFile: string;
  isComplete: boolean;
  qualityScore: number;
  warnings: string[];
}

export interface GeneratedFile {
  path: string;
  content: string;
  type: 'jsx' | 'tsx' | 'css' | 'json' | 'html' | 'other';
}

/**
 * Context for recovery operations
 */
export interface RecoveryContext {
  originalRequest: string;
  rawResponse?: string;
  parsedResponse?: any;
  error?: Error | string;
  attempt: number;
  maxAttempts: number;
  provider?: string;
  previousResults?: GeneratedCode[];
  intent?: ParsedIntent;
}

/**
 * Parsed user intent
 */
export interface ParsedIntent {
  type: 'landing_page' | 'component' | 'full_site' | 'modification' | 'unknown';
  industry?: string;
  brandName?: string;
  features?: string[];
  style?: string;
  colorScheme?: string;
  sections?: string[];
}

/**
 * Validation result
 */
export interface ValidationResult {
  isValid: boolean;
  score: number;
  errors: string[];
  warnings: string[];
  suggestions: string[];
}

// ============================================================================
// ERROR DETECTION
// ============================================================================

/**
 * Detect error type from error message and context
 */
export function detectErrorType(error: Error | string, context: RecoveryContext): ErrorType {
  const errorStr = typeof error === 'string' ? error : error.message;
  const lowerError = errorStr.toLowerCase();

  // JSON parse errors
  if (
    lowerError.includes('json') ||
    lowerError.includes('unexpected token') ||
    lowerError.includes('parse error') ||
    lowerError.includes('syntaxerror')
  ) {
    return 'json_parse_error';
  }

  // Truncated response detection
  if (context.rawResponse) {
    const completeness = validateCompleteness(context.rawResponse);
    if (!completeness.isComplete) {
      return 'truncated_response';
    }
  }

  // Empty response
  if (
    lowerError.includes('empty response') ||
    lowerError.includes('no response') ||
    !context.rawResponse ||
    context.rawResponse.trim().length === 0
  ) {
    return 'empty_response';
  }

  // Rate limiting
  if (
    lowerError.includes('rate limit') ||
    lowerError.includes('quota') ||
    lowerError.includes('429') ||
    lowerError.includes('too many requests')
  ) {
    return 'rate_limit';
  }

  // Timeout errors (check before network to catch "timed out" pattern)
  if (
    lowerError.includes('timeout') ||
    lowerError.includes('timed out') ||
    lowerError.includes('deadline exceeded')
  ) {
    return 'timeout';
  }

  // Network errors
  if (
    lowerError.includes('network') ||
    lowerError.includes('fetch') ||
    lowerError.includes('connection') ||
    lowerError.includes('econnrefused')
  ) {
    return 'network_error';
  }

  // Syntax errors
  if (
    lowerError.includes('syntax') ||
    lowerError.includes('unexpected') ||
    lowerError.includes('invalid character')
  ) {
    return 'syntax_error';
  }

  // Missing sections
  if (
    lowerError.includes('missing') ||
    lowerError.includes('incomplete') ||
    lowerError.includes('not found')
  ) {
    return 'missing_sections';
  }

  // Runtime errors
  if (
    lowerError.includes('runtime') ||
    lowerError.includes('undefined') ||
    lowerError.includes('null')
  ) {
    return 'runtime_error';
  }

  // Provider errors
  if (
    lowerError.includes('provider') ||
    lowerError.includes('api key') ||
    lowerError.includes('authentication')
  ) {
    return 'provider_error';
  }

  return 'unknown';
}

/**
 * Get error severity
 */
export function getErrorSeverity(errorType: ErrorType): ErrorSeverity {
  const severityMap: Record<ErrorType, ErrorSeverity> = {
    'json_parse_error': 'medium',
    'truncated_response': 'medium',
    'empty_response': 'high',
    'invalid_code': 'medium',
    'missing_sections': 'low',
    'syntax_error': 'medium',
    'runtime_error': 'medium',
    'network_error': 'high',
    'rate_limit': 'high',
    'timeout': 'high',
    'provider_error': 'critical',
    'validation_failed': 'low',
    'incomplete_component': 'low',
    'missing_imports': 'low',
    'unknown': 'medium',
  };

  return severityMap[errorType];
}

// ============================================================================
// RECOVERY STRATEGIES
// ============================================================================

/**
 * JSON Parse Error Recovery Strategy
 */
class JSONParseErrorStrategy implements ErrorRecoveryStrategy {
  name = 'json_parse_recovery';
  priority = 1;

  detect(error: Error | string, context: RecoveryContext): ErrorType | null {
    const errorStr = typeof error === 'string' ? error : error.message;
    if (errorStr.toLowerCase().includes('json') || errorStr.includes('parse')) {
      return 'json_parse_error';
    }
    return null;
  }

  canRecover(errorType: ErrorType): boolean {
    return errorType === 'json_parse_error';
  }

  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    if (!context.rawResponse) {
      return { success: false, message: 'No raw response to recover' };
    }

    // Strategy 1: Try extracting JSON with regex
    const jsonMatch = context.rawResponse.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        return {
          success: true,
          result: this.convertToGeneratedCode(parsed, context),
          message: 'Extracted JSON from code block',
        };
      } catch {
        // Continue to next strategy
      }
    }

    // Strategy 2: Find JSON object pattern
    const objectMatch = context.rawResponse.match(/\{[\s\S]*"(?:files|content|code)"[\s\S]*\}/);
    if (objectMatch) {
      try {
        const fixedJson = this.fixCommonJsonIssues(objectMatch[0]);
        const parsed = JSON.parse(fixedJson);
        return {
          success: true,
          result: this.convertToGeneratedCode(parsed, context),
          message: 'Extracted and fixed JSON object',
        };
      } catch {
        // Continue to next strategy
      }
    }

    // Strategy 3: Extract code blocks as files
    const codeBlocks = this.extractCodeBlocks(context.rawResponse);
    if (codeBlocks.length > 0) {
      return {
        success: true,
        result: {
          files: codeBlocks,
          mainFile: codeBlocks[0].path,
          isComplete: true,
          qualityScore: 70,
          warnings: ['Recovered from code blocks, JSON parsing failed'],
        },
        message: 'Extracted code blocks as files',
      };
    }

    return { success: false, message: 'Could not recover JSON' };
  }

  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);
    const generated = generateBulletproofLandingPage(intent);
    return {
      success: true,
      result: generated,
      message: 'Generated fallback landing page',
      wasGenerated: true,
    };
  }

  private fixCommonJsonIssues(json: string): string {
    let fixed = json;

    // Remove trailing commas
    fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

    // Fix unquoted keys
    fixed = fixed.replace(/(\{|\,)\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

    // Fix single quotes to double quotes
    fixed = fixed.replace(/'/g, '"');

    // Remove control characters
    // eslint-disable-next-line no-control-regex
    fixed = fixed.replace(/[\x00-\x1F\x7F]/g, '');

    return fixed;
  }

  private extractCodeBlocks(content: string): GeneratedFile[] {
    const files: GeneratedFile[] = [];
    const regex = /```(\w+)?\s*(?:\/\/\s*(\S+\.(?:jsx?|tsx?|css|json|html)))?\s*([\s\S]*?)```/g;

    let match;
    let index = 0;
    while ((match = regex.exec(content)) !== null) {
      const [, lang, filename, code] = match;
      const type = this.getFileType(lang || 'jsx');
      const path = filename || `file${index}.${type}`;

      if (code.trim().length > 0) {
        files.push({
          path,
          content: code.trim(),
          type: type as GeneratedFile['type'],
        });
        index++;
      }
    }

    return files;
  }

  private getFileType(lang: string): string {
    const typeMap: Record<string, string> = {
      'jsx': 'jsx',
      'tsx': 'tsx',
      'javascript': 'jsx',
      'typescript': 'tsx',
      'css': 'css',
      'json': 'json',
      'html': 'html',
    };
    return typeMap[lang.toLowerCase()] || 'jsx';
  }

  private convertToGeneratedCode(parsed: any, context: RecoveryContext): GeneratedCode {
    if (parsed.files && Array.isArray(parsed.files)) {
      return {
        files: parsed.files.map((f: any) => ({
          path: f.path || f.filename || 'App.jsx',
          content: f.content || f.code || '',
          type: this.getFileType(f.type || 'jsx') as GeneratedFile['type'],
        })),
        mainFile: parsed.mainFile || parsed.files[0]?.path || 'App.jsx',
        isComplete: true,
        qualityScore: 75,
        warnings: [],
      };
    }

    // Single file response
    const content = parsed.content || parsed.code || JSON.stringify(parsed, null, 2);
    return {
      files: [{
        path: 'App.jsx',
        content,
        type: 'jsx',
      }],
      mainFile: 'App.jsx',
      isComplete: true,
      qualityScore: 70,
      warnings: ['Converted from single content response'],
    };
  }
}

/**
 * Truncated Response Recovery Strategy
 */
class TruncatedResponseStrategy implements ErrorRecoveryStrategy {
  name = 'truncated_response_recovery';
  priority = 2;

  detect(error: Error | string, context: RecoveryContext): ErrorType | null {
    if (context.rawResponse) {
      const completeness = validateCompleteness(context.rawResponse);
      if (!completeness.isComplete) {
        return 'truncated_response';
      }
    }
    return null;
  }

  canRecover(errorType: ErrorType): boolean {
    return errorType === 'truncated_response';
  }

  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    if (!context.rawResponse) {
      return { success: false, message: 'No response to recover' };
    }

    const completeness = validateCompleteness(context.rawResponse);

    // Strategy 1: Auto-complete based on truncation type
    let completed = context.rawResponse;

    switch (completeness.truncationType) {
      case 'mid_code':
      case 'mid_function':
        completed = this.completeCode(context.rawResponse);
        break;
      case 'mid_component':
        completed = this.completeComponent(context.rawResponse);
        break;
      case 'mid_json':
        completed = this.completeJson(context.rawResponse);
        break;
      case 'mid_string':
        completed = this.completeString(context.rawResponse);
        break;
      case 'abrupt_end':
        completed = this.completeAbruptEnd(context.rawResponse);
        break;
    }

    // Validate the completion
    const newCompleteness = validateCompleteness(completed);
    if (newCompleteness.isComplete || newCompleteness.confidence > completeness.confidence) {
      return {
        success: true,
        result: this.parseCompletedCode(completed),
        message: `Auto-completed ${completeness.truncationType} truncation`,
        shouldContinue: !newCompleteness.isComplete,
      };
    }

    return {
      success: false,
      message: 'Auto-completion did not improve completeness',
      shouldContinue: true,
    };
  }

  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);
    return {
      success: true,
      result: generateBulletproofLandingPage(intent),
      message: 'Generated complete fallback page',
      wasGenerated: true,
    };
  }

  private completeCode(code: string): string {
    // Count unclosed braces and add closing ones
    const openBraces = (code.match(/\{/g) || []).length;
    const closeBraces = (code.match(/\}/g) || []).length;
    const openParens = (code.match(/\(/g) || []).length;
    const closeParens = (code.match(/\)/g) || []).length;

    let completed = code;

    // Close unclosed braces
    for (let i = 0; i < openBraces - closeBraces; i++) {
      completed += '\n}';
    }

    // Close unclosed parens
    for (let i = 0; i < openParens - closeParens; i++) {
      completed += ')';
    }

    return completed;
  }

  private completeComponent(code: string): string {
    let completed = this.completeCode(code);

    // Check for export default
    if (!completed.includes('export default')) {
      const componentMatch = completed.match(/(?:function|const)\s+([A-Z][a-zA-Z]*)/);
      if (componentMatch) {
        completed += `\n\nexport default ${componentMatch[1]};\n`;
      }
    }

    return completed;
  }

  private completeJson(json: string): string {
    let completed = json;

    // Count unclosed brackets
    const openBrackets = (json.match(/\[/g) || []).length;
    const closeBrackets = (json.match(/\]/g) || []).length;
    const openBraces = (json.match(/\{/g) || []).length;
    const closeBraces = (json.match(/\}/g) || []).length;

    // Remove trailing comma if present
    completed = completed.replace(/,\s*$/, '');

    // Close arrays
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      completed += ']';
    }

    // Close objects
    for (let i = 0; i < openBraces - closeBraces; i++) {
      completed += '}';
    }

    // Close code fence if needed
    if (json.includes('```json') && !json.match(/```\s*$/)) {
      completed += '\n```';
    }

    return completed;
  }

  private completeString(code: string): string {
    // Check for unclosed strings
    let completed = code;

    // Count quotes
    const singleQuotes = (code.match(/'/g) || []).length;
    const doubleQuotes = (code.match(/"/g) || []).length;
    const backticks = (code.match(/`/g) || []).length;

    if (singleQuotes % 2 !== 0) {
      completed += "'";
    }
    if (doubleQuotes % 2 !== 0) {
      completed += '"';
    }
    if (backticks % 2 !== 0) {
      completed += '`';
    }

    return this.completeCode(completed);
  }

  private completeAbruptEnd(code: string): string {
    let completed = code;

    // Check what was being written
    const lastLine = code.split('\n').pop() || '';

    // Complete common patterns
    if (lastLine.match(/className\s*=\s*["'][^"']*$/)) {
      completed += '"';
    }
    if (lastLine.match(/=>\s*$/)) {
      completed += ' null';
    }
    if (lastLine.match(/:\s*$/)) {
      completed += ' null';
    }

    return this.completeComponent(completed);
  }

  private parseCompletedCode(code: string): GeneratedCode {
    // Try to extract files from code blocks
    const files: GeneratedFile[] = [];
    const codeBlockRegex = /```(\w+)?\s*([\s\S]*?)```/g;

    let match;
    let index = 0;
    while ((match = codeBlockRegex.exec(code)) !== null) {
      const [, lang, content] = match;
      if (content.trim()) {
        files.push({
          path: `file${index}.${lang || 'jsx'}`,
          content: content.trim(),
          type: (lang || 'jsx') as GeneratedFile['type'],
        });
        index++;
      }
    }

    // If no code blocks found, treat entire content as single file
    if (files.length === 0) {
      files.push({
        path: 'App.jsx',
        content: code,
        type: 'jsx',
      });
    }

    return {
      files,
      mainFile: files[0].path,
      isComplete: true,
      qualityScore: 65,
      warnings: ['Code was auto-completed from truncated response'],
    };
  }
}

/**
 * Empty Response Recovery Strategy
 */
class EmptyResponseStrategy implements ErrorRecoveryStrategy {
  name = 'empty_response_recovery';
  priority = 3;

  detect(error: Error | string, context: RecoveryContext): ErrorType | null {
    if (!context.rawResponse || context.rawResponse.trim().length === 0) {
      return 'empty_response';
    }
    return null;
  }

  canRecover(errorType: ErrorType): boolean {
    return errorType === 'empty_response';
  }

  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    // Empty responses typically mean we need to retry with a different provider
    return {
      success: false,
      message: 'Empty response received',
      retryWithProvider: this.suggestAlternativeProvider(context.provider),
    };
  }

  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);
    return {
      success: true,
      result: generateBulletproofLandingPage(intent),
      message: 'Generated fallback page due to empty response',
      wasGenerated: true,
    };
  }

  private suggestAlternativeProvider(currentProvider?: string): string {
    const providers = ['gemini', 'gemini-api', 'claude-code', 'opencode', 'ollama'];
    const current = currentProvider || 'gemini';
    const index = providers.indexOf(current);
    return providers[(index + 1) % providers.length];
  }
}

/**
 * Syntax Error Recovery Strategy
 */
class SyntaxErrorStrategy implements ErrorRecoveryStrategy {
  name = 'syntax_error_recovery';
  priority = 4;

  detect(error: Error | string, context: RecoveryContext): ErrorType | null {
    const errorStr = typeof error === 'string' ? error : error.message;
    if (
      errorStr.toLowerCase().includes('syntax') ||
      errorStr.includes('Unexpected token')
    ) {
      return 'syntax_error';
    }
    return null;
  }

  canRecover(errorType: ErrorType): boolean {
    return errorType === 'syntax_error' || errorType === 'invalid_code';
  }

  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    if (!context.rawResponse) {
      return { success: false, message: 'No code to fix' };
    }

    // Extract code and apply auto-fix
    const codeBlocks = this.extractCodeBlocks(context.rawResponse);
    const fixedFiles: GeneratedFile[] = [];

    for (const block of codeBlocks) {
      const fixed = autoFixCode(block.content, block.path);
      fixedFiles.push({
        ...block,
        content: fixed.content,
      });
    }

    if (fixedFiles.length > 0) {
      return {
        success: true,
        result: {
          files: fixedFiles,
          mainFile: fixedFiles[0].path,
          isComplete: true,
          qualityScore: 70,
          warnings: ['Code was auto-fixed for syntax errors'],
        },
        message: 'Applied auto-fix for syntax errors',
      };
    }

    return { success: false, message: 'Could not fix syntax errors' };
  }

  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);
    return {
      success: true,
      result: generateBulletproofLandingPage(intent),
      message: 'Generated fallback page due to unfixable syntax errors',
      wasGenerated: true,
    };
  }

  private extractCodeBlocks(content: string): GeneratedFile[] {
    const files: GeneratedFile[] = [];
    const regex = /```(\w+)?\s*([\s\S]*?)```/g;

    let match;
    let index = 0;
    while ((match = regex.exec(content)) !== null) {
      const [, lang, code] = match;
      if (code.trim()) {
        files.push({
          path: `file${index}.${lang || 'jsx'}`,
          content: code.trim(),
          type: (lang || 'jsx') as GeneratedFile['type'],
        });
        index++;
      }
    }

    return files;
  }
}

/**
 * Missing Sections Recovery Strategy
 */
class MissingSectionsStrategy implements ErrorRecoveryStrategy {
  name = 'missing_sections_recovery';
  priority = 5;

  detect(error: Error | string, context: RecoveryContext): ErrorType | null {
    const errorStr = typeof error === 'string' ? error : error.message;
    if (errorStr.toLowerCase().includes('missing') || errorStr.includes('incomplete')) {
      return 'missing_sections';
    }
    return null;
  }

  canRecover(errorType: ErrorType): boolean {
    return errorType === 'missing_sections' || errorType === 'incomplete_component';
  }

  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    // Analyze what sections are present and what's missing
    const intent = parseIntent(context.originalRequest);
    const existingCode = context.rawResponse || '';

    const missingSections = this.detectMissingSections(existingCode, intent);

    if (missingSections.length === 0) {
      return { success: true, result: context.previousResults?.[0], message: 'No missing sections detected' };
    }

    // Generate missing sections and merge
    const generatedSections = this.generateMissingSections(missingSections, intent);
    const mergedCode = this.mergeCode(existingCode, generatedSections);

    return {
      success: true,
      result: {
        files: [{
          path: 'App.jsx',
          content: mergedCode,
          type: 'jsx',
        }],
        mainFile: 'App.jsx',
        isComplete: true,
        qualityScore: 75,
        warnings: [`Generated missing sections: ${missingSections.join(', ')}`],
      },
      message: `Added missing sections: ${missingSections.join(', ')}`,
    };
  }

  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);
    return {
      success: true,
      result: generateBulletproofLandingPage(intent),
      message: 'Generated complete fallback page',
      wasGenerated: true,
    };
  }

  private detectMissingSections(code: string, intent: ParsedIntent): string[] {
    const missing: string[] = [];
    const requiredSections = ['Navbar', 'Hero', 'Features', 'Footer'];

    // Additional sections based on intent
    if (intent.sections) {
      requiredSections.push(...intent.sections);
    }

    for (const section of requiredSections) {
      const sectionPattern = new RegExp(`(function|const)\\s+${section}|<${section}|{/\\*\\s*${section}`, 'i');
      if (!sectionPattern.test(code)) {
        missing.push(section);
      }
    }

    return Array.from(new Set(missing));
  }

  private generateMissingSections(sections: string[], intent: ParsedIntent): string {
    const generated: string[] = [];

    for (const section of sections) {
      generated.push(this.generateSection(section, intent));
    }

    return generated.join('\n\n');
  }

  private generateSection(section: string, intent: ParsedIntent): string {
    const brandName = intent.brandName || 'Brand';

    switch (section.toLowerCase()) {
      case 'navbar':
        return FALLBACK_SECTIONS.navbar(brandName);
      case 'hero':
        return FALLBACK_SECTIONS.hero(brandName, intent.industry);
      case 'features':
        return FALLBACK_SECTIONS.features();
      case 'footer':
        return FALLBACK_SECTIONS.footer(brandName);
      default:
        return `{/* ${section} section placeholder */}`;
    }
  }

  private mergeCode(existingCode: string, newSections: string): string {
    // Find the best place to insert new sections
    if (existingCode.includes('return (')) {
      // Insert before the closing of the main return
      return existingCode.replace(
        /(\s*<\/div>\s*\);\s*}\s*$)/,
        `\n${newSections}\n$1`
      );
    }

    return existingCode + '\n\n' + newSections;
  }
}

/**
 * Network/Rate Limit Recovery Strategy
 */
class NetworkRecoveryStrategy implements ErrorRecoveryStrategy {
  name = 'network_recovery';
  priority = 6;

  detect(error: Error | string, context: RecoveryContext): ErrorType | null {
    const errorStr = typeof error === 'string' ? error : error.message;
    const lowerError = errorStr.toLowerCase();

    if (lowerError.includes('rate limit') || lowerError.includes('429')) {
      return 'rate_limit';
    }
    if (lowerError.includes('timeout')) {
      return 'timeout';
    }
    if (lowerError.includes('network') || lowerError.includes('fetch')) {
      return 'network_error';
    }
    return null;
  }

  canRecover(errorType: ErrorType): boolean {
    return ['rate_limit', 'timeout', 'network_error'].includes(errorType);
  }

  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    // Suggest switching to a different provider
    const alternativeProvider = this.getAlternativeProvider(context.provider, errorType);

    return {
      success: false,
      message: `${errorType} error - switching provider`,
      retryWithProvider: alternativeProvider,
    };
  }

  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);
    return {
      success: true,
      result: generateBulletproofLandingPage(intent),
      message: 'Generated offline fallback page',
      wasGenerated: true,
    };
  }

  private getAlternativeProvider(current?: string, errorType?: ErrorType): string {
    const providers = ['gemini', 'gemini-api', 'opencode', 'ollama'];
    const currentIndex = providers.indexOf(current || 'gemini');

    // For rate limits, skip to a different provider type
    if (errorType === 'rate_limit' && current?.includes('gemini')) {
      return 'opencode';
    }

    // For network errors, try ollama (local)
    if (errorType === 'network_error') {
      return 'ollama';
    }

    return providers[(currentIndex + 1) % providers.length];
  }
}

// ============================================================================
// INTENT PARSING
// ============================================================================

/**
 * Parse user intent from request
 */
export function parseIntent(request: string): ParsedIntent {
  const lowerRequest = request.toLowerCase();

  // Determine type
  let type: ParsedIntent['type'] = 'unknown';
  if (lowerRequest.includes('landing') || lowerRequest.includes('home page') || lowerRequest.includes('homepage')) {
    type = 'landing_page';
  } else if (lowerRequest.includes('component') || lowerRequest.includes('button') || lowerRequest.includes('form')) {
    type = 'component';
  } else if (lowerRequest.includes('site') || lowerRequest.includes('website') || lowerRequest.includes('multiple pages')) {
    type = 'full_site';
  } else if (lowerRequest.includes('change') || lowerRequest.includes('modify') || lowerRequest.includes('update')) {
    type = 'modification';
  } else {
    type = 'landing_page'; // Default to landing page for any page generation request
  }

  // Extract industry
  const industries = [
    'medical', 'health', 'hospital', 'clinic',
    'restaurant', 'food', 'cafe', 'bakery',
    'tech', 'technology', 'software', 'saas',
    'education', 'school', 'university', 'learning',
    'finance', 'bank', 'investment',
    'real estate', 'property', 'housing',
    'fashion', 'clothing', 'apparel',
    'fitness', 'gym', 'sports',
    'travel', 'tourism', 'hotel',
    'ecommerce', 'shop', 'store', 'mall',
  ];

  let industry: string | undefined;
  for (const ind of industries) {
    if (lowerRequest.includes(ind)) {
      industry = ind;
      break;
    }
  }

  // Extract brand name (usually in quotes or after "for", "called")
  const brandMatch = request.match(/(?:for|called|named|"|')\s*([A-Z][a-zA-Z\s]+?)(?:"|'|\s+(?:landing|page|site|website))/i);
  const brandName = brandMatch ? brandMatch[1].trim() : undefined;

  // Extract features
  const features: string[] = [];
  if (lowerRequest.includes('animation')) features.push('animations');
  if (lowerRequest.includes('responsive')) features.push('responsive');
  if (lowerRequest.includes('dark')) features.push('dark-theme');
  if (lowerRequest.includes('contact')) features.push('contact-form');
  if (lowerRequest.includes('pricing')) features.push('pricing');
  if (lowerRequest.includes('testimonial')) features.push('testimonials');

  // Extract sections
  const sections: string[] = [];
  if (lowerRequest.includes('hero')) sections.push('Hero');
  if (lowerRequest.includes('features')) sections.push('Features');
  if (lowerRequest.includes('about')) sections.push('About');
  if (lowerRequest.includes('services')) sections.push('Services');
  if (lowerRequest.includes('team')) sections.push('Team');
  if (lowerRequest.includes('pricing')) sections.push('Pricing');
  if (lowerRequest.includes('faq')) sections.push('FAQ');
  if (lowerRequest.includes('contact')) sections.push('Contact');
  if (lowerRequest.includes('footer')) sections.push('Footer');

  return {
    type,
    industry,
    brandName,
    features,
    sections: sections.length > 0 ? sections : ['Hero', 'Features', 'CTA', 'Footer'],
  };
}

// ============================================================================
// FALLBACK SECTIONS
// ============================================================================

const FALLBACK_SECTIONS = {
  navbar: (brandName: string) => `
const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={\`fixed top-0 left-0 right-0 z-50 transition-all duration-300 \${
        scrolled ? 'bg-black/80 backdrop-blur-xl border-b border-white/10' : 'bg-transparent'
      }\`}
    >
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <motion.a href="/" className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
          ${brandName}
        </motion.a>
        <div className="hidden md:flex items-center gap-8">
          {['Features', 'About', 'Pricing', 'Contact'].map((item) => (
            <a key={item} href={\`#\${item.toLowerCase()}\`} className="text-white/70 hover:text-white transition-colors">
              {item}
            </a>
          ))}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-medium"
          >
            Get Started
          </motion.button>
        </div>
        <button className="md:hidden text-white" onClick={() => setIsOpen(!isOpen)}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
          </svg>
        </button>
      </div>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-black/90 backdrop-blur-xl border-t border-white/10"
          >
            <div className="px-6 py-4 flex flex-col gap-4">
              {['Features', 'About', 'Pricing', 'Contact'].map((item) => (
                <a key={item} href={\`#\${item.toLowerCase()}\`} className="text-white/70 hover:text-white py-2">
                  {item}
                </a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};`,

  hero: (brandName: string, industry?: string) => `
const Hero = () => {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-gray-950 via-slate-900 to-gray-950">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 8, repeat: Infinity }}
          className="absolute -top-1/4 -right-1/4 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 10, repeat: Infinity, delay: 2 }}
          className="absolute -bottom-1/4 -left-1/4 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl"
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-8"
        >
          <span className="text-purple-400 mr-2">✨</span>
          <span className="text-white/80 text-sm">${industry ? `Premium ${industry.charAt(0).toUpperCase() + industry.slice(1)} Solutions` : 'Welcome to the Future'}</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="text-5xl md:text-7xl font-bold text-white mb-6 tracking-tight"
        >
          ${brandName}
          <br />
          <span className="bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent">
            Reimagined
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-xl md:text-2xl text-white/60 max-w-3xl mx-auto mb-12 leading-relaxed"
        >
          Experience the next generation of ${industry || 'digital'} solutions. Built with precision, designed for excellence.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <motion.button
            whileHover={{ scale: 1.05, boxShadow: '0 20px 40px rgba(139, 92, 246, 0.3)' }}
            whileTap={{ scale: 0.98 }}
            className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full font-semibold text-white shadow-lg shadow-purple-500/30"
          >
            Get Started Free
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.98 }}
            className="px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full font-semibold text-white"
          >
            Watch Demo
          </motion.button>
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2"
      >
        <div className="w-6 h-10 rounded-full border-2 border-white/30 flex justify-center pt-2">
          <div className="w-1 h-3 bg-white/50 rounded-full" />
        </div>
      </motion.div>
    </section>
  );
};`,

  features: () => `
const Features = () => {
  const features = [
    {
      icon: '🚀',
      title: 'Lightning Fast',
      description: 'Optimized performance that delivers results in milliseconds.',
    },
    {
      icon: '🔒',
      title: 'Secure by Design',
      description: 'Enterprise-grade security protecting your data 24/7.',
    },
    {
      icon: '🎨',
      title: 'Beautiful UI',
      description: 'Stunning interfaces that users love to interact with.',
    },
    {
      icon: '📱',
      title: 'Mobile First',
      description: 'Perfect experience across all devices and screen sizes.',
    },
    {
      icon: '🤖',
      title: 'AI Powered',
      description: 'Smart automation that learns and adapts to your needs.',
    },
    {
      icon: '🌍',
      title: 'Global Scale',
      description: 'Infrastructure built to serve millions worldwide.',
    },
  ];

  return (
    <section id="features" className="py-24 bg-gradient-to-b from-slate-900 to-gray-950">
      <div className="max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Powerful{' '}
            <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
              Features
            </span>
          </h2>
          <p className="text-xl text-white/60 max-w-2xl mx-auto">
            Everything you need to succeed, all in one platform.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -8, scale: 1.02 }}
              className="relative overflow-hidden bg-gradient-to-br from-white/10 to-white/5 rounded-2xl p-8 border border-white/10 hover:border-purple-500/50 transition-all duration-500 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative z-10">
                <div className="text-4xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-white/60">{feature.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};`,

  footer: (brandName: string) => `
const Footer = () => {
  const links = {
    Product: ['Features', 'Pricing', 'Integrations', 'Changelog'],
    Company: ['About', 'Blog', 'Careers', 'Press'],
    Resources: ['Documentation', 'Help Center', 'Community', 'Templates'],
    Legal: ['Privacy', 'Terms', 'Security', 'Cookies'],
  };

  return (
    <footer className="bg-gray-950 border-t border-white/10 py-16">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-12 mb-12">
          <div className="lg:col-span-2">
            <a href="/" className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
              ${brandName}
            </a>
            <p className="mt-4 text-white/60 max-w-sm">
              Building the future of digital experiences, one pixel at a time.
            </p>
            <div className="flex gap-4 mt-6">
              {['twitter', 'github', 'linkedin', 'instagram'].map((social) => (
                <motion.a
                  key={social}
                  href="#"
                  whileHover={{ scale: 1.1, y: -2 }}
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors"
                >
                  <span className="sr-only">{social}</span>
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.477 2 2 6.477 2 12c0 5.523 4.477 10 10 10s10-4.477 10-10c0-5.523-4.477-10-10-10z" />
                  </svg>
                </motion.a>
              ))}
            </div>
          </div>

          {Object.entries(links).map(([category, items]) => (
            <div key={category}>
              <h4 className="text-white font-semibold mb-4">{category}</h4>
              <ul className="space-y-3">
                {items.map((item) => (
                  <li key={item}>
                    <a href="#" className="text-white/60 hover:text-white transition-colors">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-white/40 text-sm">
            &copy; {new Date().getFullYear()} ${brandName}. All rights reserved.
          </p>
          <div className="flex gap-6">
            <a href="#" className="text-white/40 hover:text-white text-sm transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="text-white/40 hover:text-white text-sm transition-colors">
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};`,
};

// ============================================================================
// BULLETPROOF FALLBACK GENERATOR
// ============================================================================

/**
 * Generate a complete, working landing page that NEVER fails
 */
export function generateBulletproofLandingPage(intent: ParsedIntent): GeneratedCode {
  const brandName = intent.brandName || 'Brand';
  const industry = intent.industry || 'technology';

  const appCode = `import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

import { vibeLogger } from '../logger';
${FALLBACK_SECTIONS.navbar(brandName)}

${FALLBACK_SECTIONS.hero(brandName, industry)}

${FALLBACK_SECTIONS.features()}

const CTA = () => {
  return (
    <section className="py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-purple-900/50 via-pink-900/50 to-purple-900/50" />
      <motion.div
        animate={{ scale: [1, 1.1, 1], rotate: [0, 5, 0] }}
        transition={{ duration: 20, repeat: Infinity }}
        className="absolute -top-1/2 -right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl"
      />

      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-4xl md:text-5xl font-bold text-white mb-6"
        >
          Ready to Get Started?
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="text-xl text-white/70 mb-8"
        >
          Join thousands of satisfied customers and transform your business today.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <motion.button
            whileHover={{ scale: 1.05, boxShadow: '0 0 30px rgba(139, 92, 246, 0.5)' }}
            whileTap={{ scale: 0.98 }}
            className="px-8 py-4 bg-white text-gray-900 rounded-full font-semibold shadow-xl"
          >
            Start Free Trial
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.98 }}
            className="px-8 py-4 border-2 border-white/30 rounded-full font-semibold text-white"
          >
            Contact Sales
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
};

${FALLBACK_SECTIONS.footer(brandName)}

export default function App() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
`;

  const cssCode = `@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    scroll-behavior: smooth;
  }

  body {
    @apply antialiased;
  }

  ::selection {
    @apply bg-purple-500/30 text-white;
  }
}

@layer utilities {
  .text-balance {
    text-wrap: balance;
  }
}
`;

  // CRITICAL: Generate BOTH App.css and index.css to prevent "Failed to resolve import" errors
  // Some templates import './App.css', others import './index.css'
  return {
    files: [
      {
        path: 'App.jsx',
        content: appCode,
        type: 'jsx',
      },
      {
        path: 'index.css',
        content: cssCode,
        type: 'css',
      },
      {
        // IMPORTANT: Also generate App.css for templates that import './App.css'
        path: 'App.css',
        content: cssCode,
        type: 'css',
      },
    ],
    mainFile: 'App.jsx',
    isComplete: true,
    qualityScore: 85,
    warnings: ['Generated from bulletproof fallback template'],
  };
}

// ============================================================================
// ERROR RECOVERY ENGINE
// ============================================================================

/**
 * Main Error Recovery Engine - orchestrates all recovery strategies
 */
export class ErrorRecoveryEngine {
  private strategies: ErrorRecoveryStrategy[] = [];
  private config: ErrorRecoveryConfig;

  constructor(config: Partial<ErrorRecoveryConfig> = {}) {
    this.config = {
      maxRecoveryAttempts: 5,
      enableAutoFix: true,
      enableProviderSwitch: true,
      enableFallback: true,
      debug: false,
      ...config,
    };

    // Register default strategies in priority order
    this.strategies = [
      new JSONParseErrorStrategy(),
      new TruncatedResponseStrategy(),
      new EmptyResponseStrategy(),
      new SyntaxErrorStrategy(),
      new MissingSectionsStrategy(),
      new NetworkRecoveryStrategy(),
    ];
  }

  /**
   * Detect error type from error and context
   */
  detect(error: Error | string, context: RecoveryContext): ErrorType {
    for (const strategy of this.strategies) {
      const detected = strategy.detect(error, context);
      if (detected) {
        if (this.config.debug) {
          vibeLogger.info(`[ErrorRecovery] Detected: ${detected} by ${strategy.name}`);
        }
        return detected;
      }
    }
    return detectErrorType(error, context);
  }

  /**
   * Attempt to recover from an error
   */
  async recover(errorType: ErrorType, context: RecoveryContext): Promise<RecoveryResult> {
    for (const strategy of this.strategies) {
      if (strategy.canRecover(errorType)) {
        if (this.config.debug) {
          vibeLogger.info(`[ErrorRecovery] Trying strategy: ${strategy.name}`);
        }

        const result = await strategy.recover(errorType, context);

        if (result.success) {
          if (this.config.debug) {
            vibeLogger.info(`[ErrorRecovery] Success with ${strategy.name}`);
          }
          return result;
        }

        if (result.retryWithProvider && this.config.enableProviderSwitch) {
          return result;
        }
      }
    }

    return {
      success: false,
      message: 'All recovery strategies exhausted',
    };
  }

  /**
   * Get fallback result when all recovery fails
   */
  async fallback(context: RecoveryContext): Promise<FallbackResult> {
    const intent = parseIntent(context.originalRequest);

    if (this.config.debug) {
      vibeLogger.info('[ErrorRecovery] Using bulletproof fallback');
    }

    return {
      success: true,
      result: generateBulletproofLandingPage(intent),
      message: 'Generated bulletproof fallback',
      wasGenerated: true,
    };
  }

  /**
   * Register a custom recovery strategy
   */
  registerStrategy(strategy: ErrorRecoveryStrategy): void {
    this.strategies.push(strategy);
    this.strategies.sort((a, b) => a.priority - b.priority);
  }
}

export interface ErrorRecoveryConfig {
  maxRecoveryAttempts: number;
  enableAutoFix: boolean;
  enableProviderSwitch: boolean;
  enableFallback: boolean;
  debug: boolean;
}

// ============================================================================
// SELF-HEALING GENERATION LOOP
// ============================================================================

/**
 * Self-healing generate function that NEVER returns an error
 */
export async function selfHealingGenerate(
  request: string,
  generateFn: (request: string, provider?: string) => Promise<string>,
  options: SelfHealingOptions = {}
): Promise<GeneratedCode> {
  const {
    maxAttempts = 5,
    providers = ['gemini', 'gemini-api', 'opencode', 'ollama'],
    minQualityScore = 70,
    debug = false,
  } = options;

  const engine = new ErrorRecoveryEngine({ debug });
  const intent = parseIntent(request);

  let lastError: Error | null = null;
  let currentProviderIndex = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const currentProvider = providers[currentProviderIndex];

    if (debug) {
      vibeLogger.info(`[SelfHealing] Attempt ${attempt + 1}/${maxAttempts} with ${currentProvider}`);
    }

    try {
      // Try to generate
      const rawResponse = await generateFn(request, currentProvider);

      // Create context for recovery
      const context: RecoveryContext = {
        originalRequest: request,
        rawResponse,
        attempt,
        maxAttempts,
        provider: currentProvider,
        intent,
      };

      // Validate the response
      const validation = validateGeneratedCode(rawResponse);

      if (validation.isValid && validation.score >= minQualityScore) {
        // Success!
        return parseGeneratedCode(rawResponse, validation.score);
      }

      // Try to recover
      const errorType = engine.detect(
        new Error(validation.errors.join(', ')),
        context
      );

      const recovery = await engine.recover(errorType, context);

      if (recovery.success && recovery.result) {
        if (recovery.result.qualityScore >= minQualityScore) {
          return recovery.result;
        }
      }

      // Should we switch providers?
      if (recovery.retryWithProvider) {
        const providerIndex = providers.indexOf(recovery.retryWithProvider);
        if (providerIndex >= 0) {
          currentProviderIndex = providerIndex;
        } else {
          currentProviderIndex = (currentProviderIndex + 1) % providers.length;
        }
      }

    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (debug) {
        vibeLogger.info(`[SelfHealing] Error: ${lastError.message}`);
      }

      // Detect error type and see if we should switch providers
      const context: RecoveryContext = {
        originalRequest: request,
        error: lastError,
        attempt,
        maxAttempts,
        provider: currentProvider,
        intent,
      };

      const errorType = engine.detect(lastError, context);

      if (['rate_limit', 'network_error', 'timeout'].includes(errorType)) {
        currentProviderIndex = (currentProviderIndex + 1) % providers.length;
      }
    }
  }

  // Final fallback - ALWAYS returns something
  if (debug) {
    vibeLogger.info('[SelfHealing] All attempts exhausted, using fallback');
  }

  const fallback = await engine.fallback({
    originalRequest: request,
    error: lastError || new Error('All attempts exhausted'),
    attempt: maxAttempts,
    maxAttempts,
    intent,
  });

  return fallback.result;
}

export interface SelfHealingOptions {
  maxAttempts?: number;
  providers?: string[];
  minQualityScore?: number;
  debug?: boolean;
}

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validate generated code
 */
export function validateGeneratedCode(content: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  // Check for empty content
  if (!content || content.trim().length === 0) {
    return {
      isValid: false,
      score: 0,
      errors: ['Content is empty'],
      warnings: [],
      suggestions: [],
    };
  }

  // Check completeness
  const completeness = validateCompleteness(content);
  if (!completeness.isComplete) {
    errors.push(`Incomplete: ${completeness.truncationType}`);
    score -= 30;
  }

  // Check for code blocks
  const hasCodeBlocks = content.includes('```');
  const hasJSXCode = content.includes('function') || content.includes('const') || content.includes('export');

  if (!hasCodeBlocks && !hasJSXCode) {
    errors.push('No code content detected');
    score -= 40;
  }

  // Check for React components
  const hasReactImport = content.includes('react') || content.includes('React');
  const hasJSXSyntax = content.includes('<') && content.includes('/>');

  if (hasJSXSyntax && !hasReactImport) {
    warnings.push('JSX detected but no React import');
    suggestions.push("Add: import React from 'react';");
    score -= 5;
  }

  // Check for common issues
  const codeContent = extractCodeContent(content);
  const validation = validateCode(codeContent, 'App.jsx');

  if (!validation.valid) {
    for (const err of validation.errors) {
      warnings.push(err);
      score -= 5;
    }
  }

  // Quality checks
  if (codeContent.length < 500) {
    warnings.push('Generated code is very short');
    score -= 10;
  }

  if (!codeContent.includes('motion') && !codeContent.includes('animate')) {
    suggestions.push('Consider adding animations with framer-motion');
    score -= 5;
  }

  if (!codeContent.includes('className')) {
    warnings.push('No className attributes found - styling may be missing');
    score -= 10;
  }

  return {
    isValid: errors.length === 0 && score >= 50,
    score: Math.max(0, score),
    errors,
    warnings,
    suggestions,
  };
}

/**
 * Extract code content from response
 */
function extractCodeContent(content: string): string {
  // Try to extract from code blocks
  const codeBlockMatch = content.match(/```(?:jsx?|tsx?)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    return codeBlockMatch[1];
  }

  // Return as-is if no code blocks
  return content;
}

/**
 * Parse generated code from response
 */
function parseGeneratedCode(content: string, score: number): GeneratedCode {
  const files: GeneratedFile[] = [];

  // Extract all code blocks
  const codeBlockRegex = /```(\w+)?\s*(?:\/\/\s*(\S+))?\s*([\s\S]*?)```/g;
  let match;
  let index = 0;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    const [, lang, filename, code] = match;
    if (code.trim()) {
      const type = lang?.toLowerCase() || 'jsx';
      files.push({
        path: filename || `file${index}.${type}`,
        content: code.trim(),
        type: type as GeneratedFile['type'],
      });
      index++;
    }
  }

  // If no code blocks, treat entire content as single file
  if (files.length === 0 && content.trim()) {
    files.push({
      path: 'App.jsx',
      content: content.trim(),
      type: 'jsx',
    });
  }

  return {
    files,
    mainFile: files[0]?.path || 'App.jsx',
    isComplete: true,
    qualityScore: score,
    warnings: [],
  };
}

// ============================================================================
// SINGLETON AND EXPORTS
// ============================================================================

let engineInstance: ErrorRecoveryEngine | null = null;

/**
 * Get the error recovery engine singleton
 */
export function getErrorRecoveryEngine(config?: Partial<ErrorRecoveryConfig>): ErrorRecoveryEngine {
  if (!engineInstance) {
    engineInstance = new ErrorRecoveryEngine(config);
  }
  return engineInstance;
}

/**
 * Reset the engine (for testing)
 */
export function resetErrorRecoveryEngine(): void {
  engineInstance = null;
}

export default {
  ErrorRecoveryEngine,
  selfHealingGenerate,
  generateBulletproofLandingPage,
  parseIntent,
  validateGeneratedCode,
  detectErrorType,
  getErrorSeverity,
  getErrorRecoveryEngine,
};
