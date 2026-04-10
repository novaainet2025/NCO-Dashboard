/**
import { Check, File, Import, Option } from 'lucide-react';

 * Fix Generator - Pattern-based automatic fix suggestions
 * Analyzes common error patterns and generates fix suggestions with confidence scores
 */

export type ErrorType =
  | 'missing-import'
  | 'type-error'
  | 'undefined-variable'
  | 'syntax-error'
  | 'missing-dependency'
  | 'file-not-found'
  | 'permission-error'
  | 'unknown';

export interface ErrorContext {
  message: string;
  stack?: string;
  filePath?: string;
  line?: number;
  column?: number;
  code?: string;
  stderr?: string;
  stdout?: string;
}

export interface FixSuggestion {
  id: string;
  type: ErrorType;
  title: string;
  description: string;
  confidence: number; // 0-100
  fix: Fix;
  metadata?: Record<string, unknown>;
}

export interface Fix {
  type: 'file-edit' | 'command' | 'multi-step';
  steps: FixStep[];
}

export interface FixStep {
  action: 'replace' | 'insert' | 'delete' | 'run-command' | 'create-file';
  filePath?: string;
  line?: number;
  column?: number;
  oldText?: string;
  newText?: string;
  command?: string;
  description: string;
}

/**
 * Error pattern matching rules
 */
interface ErrorPattern {
  regex: RegExp;
  type: ErrorType;
  extractor: (match: RegExpMatchArray, context: ErrorContext) => Partial<FixSuggestion> | null;
}

/**
 * Pattern library for common errors
 */
const ERROR_PATTERNS: ErrorPattern[] = [
  // Missing import/module
  {
    regex: /Cannot find module ['"]([^'"]+)['"]/,
    type: 'missing-import',
    extractor: (match, context) => {
      const moduleName = match[1];
      return {
        title: `Install missing module: ${moduleName}`,
        description: `The module '${moduleName}' is not installed. Install it using npm or yarn.`,
        confidence: 90,
        fix: {
          type: 'command',
          steps: [
            {
              action: 'run-command',
              command: `npm install ${moduleName}`,
              description: `Install ${moduleName} via npm`,
            },
          ],
        },
        metadata: { moduleName },
      };
    },
  },
  {
    regex: /Module not found: Error: Can't resolve ['"]([^'"]+)['"]/,
    type: 'missing-import',
    extractor: (match, context) => {
      const moduleName = match[1];
      const isRelative = moduleName.startsWith('./') || moduleName.startsWith('../');

      if (isRelative) {
        return {
          title: `Fix relative import path: ${moduleName}`,
          description: `The file '${moduleName}' cannot be found. Check if the path is correct.`,
          confidence: 70,
          fix: {
            type: 'file-edit',
            steps: [
              {
                action: 'replace',
                description: `Verify and correct the import path`,
              },
            ],
          },
          metadata: { moduleName, isRelative },
        };
      } else {
        return {
          title: `Install missing package: ${moduleName}`,
          description: `The package '${moduleName}' is not installed.`,
          confidence: 85,
          fix: {
            type: 'command',
            steps: [
              {
                action: 'run-command',
                command: `npm install ${moduleName}`,
                description: `Install ${moduleName}`,
              },
            ],
          },
          metadata: { moduleName },
        };
      }
    },
  },

  // TypeScript type errors
  {
    regex: /Property ['"]([^'"]+)['"] does not exist on type ['"]([^'"]+)['"]/,
    type: 'type-error',
    extractor: (match, context) => {
      const property = match[1];
      const type = match[2];
      return {
        title: `Add missing property '${property}' to type '${type}'`,
        description: `The property '${property}' is not defined in type '${type}'. Add it to the type definition or check for typos.`,
        confidence: 60,
        fix: {
          type: 'file-edit',
          steps: [
            {
              action: 'insert',
              description: `Add '${property}' to type definition`,
            },
          ],
        },
        metadata: { property, type },
      };
    },
  },
  {
    regex: /Type ['"]([^'"]+)['"] is not assignable to type ['"]([^'"]+)['"]/,
    type: 'type-error',
    extractor: (match, context) => {
      const sourceType = match[1];
      const targetType = match[2];
      return {
        title: `Fix type mismatch: ${sourceType} → ${targetType}`,
        description: `Type '${sourceType}' cannot be assigned to type '${targetType}'. Add type conversion or fix the type definition.`,
        confidence: 50,
        fix: {
          type: 'file-edit',
          steps: [
            {
              action: 'replace',
              description: `Add type assertion or conversion`,
            },
          ],
        },
        metadata: { sourceType, targetType },
      };
    },
  },

  // Undefined variable/reference
  {
    regex: /['"]?([a-zA-Z_$][a-zA-Z0-9_$]*)['"]? is not defined/,
    type: 'undefined-variable',
    extractor: (match, context) => {
      const variable = match[1];
      return {
        title: `Define missing variable: ${variable}`,
        description: `The variable '${variable}' is used but not defined. Import it or declare it.`,
        confidence: 70,
        fix: {
          type: 'file-edit',
          steps: [
            {
              action: 'insert',
              description: `Add import or declaration for '${variable}'`,
            },
          ],
        },
        metadata: { variable },
      };
    },
  },

  // Syntax errors
  {
    regex: /Unexpected token ['"]?([^'"]+)['"]?/,
    type: 'syntax-error',
    extractor: (match, context) => {
      const token = match[1];
      return {
        title: `Fix syntax error: unexpected '${token}'`,
        description: `Unexpected token '${token}' found. Check for missing brackets, quotes, or semicolons.`,
        confidence: 40,
        fix: {
          type: 'file-edit',
          steps: [
            {
              action: 'replace',
              description: `Fix syntax around '${token}'`,
            },
          ],
        },
        metadata: { token },
      };
    },
  },

  // File not found
  {
    regex: /ENOENT: no such file or directory.*['"]([^'"]+)['"]/,
    type: 'file-not-found',
    extractor: (match, context) => {
      const filePath = match[1];
      return {
        title: `Create missing file: ${filePath}`,
        description: `The file '${filePath}' does not exist. Create it or fix the path.`,
        confidence: 80,
        fix: {
          type: 'command' as const,
          steps: [
            {
              action: 'create-file',
              filePath,
              description: `Create empty file at ${filePath}`,
            },
          ],
        },
        metadata: { filePath },
      };
    },
  },

  // Permission errors
  {
    regex: /EACCES: permission denied/,
    type: 'permission-error',
    extractor: (match, context) => {
      return {
        title: `Fix permission denied error`,
        description: `Permission denied. Try running with elevated privileges or check file permissions.`,
        confidence: 85,
        fix: {
          type: 'command',
          steps: [
            {
              action: 'run-command',
              command: 'sudo',
              description: `Run command with sudo (if applicable)`,
            },
          ],
        },
        metadata: {},
      };
    },
  },
];

/**
 * Generate fix suggestions for an error
 */
export function generateFixSuggestions(context: ErrorContext): FixSuggestion[] {
  const suggestions: FixSuggestion[] = [];
  const errorText = context.message + '\n' + (context.stderr || '') + '\n' + (context.stdout || '');

  // Match against all patterns
  for (const pattern of ERROR_PATTERNS) {
    const match = errorText.match(pattern.regex);
    if (match) {
      const suggestion = pattern.extractor(match, context);
      if (suggestion) {
        const fullSuggestion: FixSuggestion = {
          id: generateFixId(),
          type: pattern.type,
          title: suggestion.title || 'Fix error',
          description: suggestion.description || '',
          confidence: suggestion.confidence || 50,
          fix: suggestion.fix || { type: 'file-edit', steps: [] },
          metadata: suggestion.metadata,
        };
        suggestions.push(fullSuggestion);
      }
    }
  }

  // Sort by confidence
  suggestions.sort((a, b) => b.confidence - a.confidence);

  return suggestions;
}

/**
 * Analyze error and return the most likely type
 */
export function detectErrorType(context: ErrorContext): ErrorType {
  const errorText = context.message + '\n' + (context.stderr || '');

  for (const pattern of ERROR_PATTERNS) {
    if (pattern.regex.test(errorText)) {
      return pattern.type;
    }
  }

  return 'unknown';
}

/**
 * Generate multiple fix options for a specific error type
 */
export function generateFixOptions(
  type: ErrorType,
  context: ErrorContext
): FixSuggestion[] {
  const suggestions: FixSuggestion[] = [];

  // Generate type-specific fixes
  switch (type) {
    case 'missing-import':
      suggestions.push(...generateMissingImportFixes(context));
      break;
    case 'type-error':
      suggestions.push(...generateTypeErrorFixes(context));
      break;
    case 'undefined-variable':
      suggestions.push(...generateUndefinedVariableFixes(context));
      break;
    case 'missing-dependency':
      suggestions.push(...generateMissingDependencyFixes(context));
      break;
    default:
      // Return generic fixes
      suggestions.push(...generateFixSuggestions(context));
  }

  return suggestions;
}

/**
 * Generate fixes for missing imports
 */
function generateMissingImportFixes(context: ErrorContext): FixSuggestion[] {
  const fixes: FixSuggestion[] = [];
  const match = context.message.match(/Cannot find module ['"]([^'"]+)['"]/);

  if (match) {
    const moduleName = match[1];

    // Option 1: Install with npm
    fixes.push({
      id: generateFixId(),
      type: 'missing-import',
      title: `Install with npm`,
      description: `Run: npm install ${moduleName}`,
      confidence: 90,
      fix: {
        type: 'command',
        steps: [
          {
            action: 'run-command',
            command: `npm install ${moduleName}`,
            description: `Install ${moduleName}`,
          },
        ],
      },
      metadata: { moduleName, method: 'npm' },
    });

    // Option 2: Install with yarn
    fixes.push({
      id: generateFixId(),
      type: 'missing-import',
      title: `Install with yarn`,
      description: `Run: yarn add ${moduleName}`,
      confidence: 85,
      fix: {
        type: 'command',
        steps: [
          {
            action: 'run-command',
            command: `yarn add ${moduleName}`,
            description: `Install ${moduleName}`,
          },
        ],
      },
      metadata: { moduleName, method: 'yarn' },
    });

    // Option 3: Install as dev dependency
    fixes.push({
      id: generateFixId(),
      type: 'missing-import',
      title: `Install as dev dependency`,
      description: `Run: npm install --save-dev ${moduleName}`,
      confidence: 70,
      fix: {
        type: 'command',
        steps: [
          {
            action: 'run-command',
            command: `npm install --save-dev ${moduleName}`,
            description: `Install ${moduleName} as dev dependency`,
          },
        ],
      },
      metadata: { moduleName, method: 'npm-dev' },
    });
  }

  return fixes;
}

/**
 * Generate fixes for type errors
 */
function generateTypeErrorFixes(context: ErrorContext): FixSuggestion[] {
  const fixes: FixSuggestion[] = [];

  // Option 1: Add type assertion
  fixes.push({
    id: generateFixId(),
    type: 'type-error',
    title: `Add type assertion`,
    description: `Use 'as' keyword to assert the correct type`,
    confidence: 60,
    fix: {
      type: 'file-edit',
      steps: [
        {
          action: 'replace',
          description: `Add type assertion`,
        },
      ],
    },
    metadata: { method: 'type-assertion' },
  });

  // Option 2: Fix type definition
  fixes.push({
    id: generateFixId(),
    type: 'type-error',
    title: `Update type definition`,
    description: `Modify the type definition to match the actual type`,
    confidence: 70,
    fix: {
      type: 'file-edit',
      steps: [
        {
          action: 'replace',
          description: `Update type definition`,
        },
      ],
    },
    metadata: { method: 'type-definition' },
  });

  return fixes;
}

/**
 * Generate fixes for undefined variables
 */
function generateUndefinedVariableFixes(context: ErrorContext): FixSuggestion[] {
  const fixes: FixSuggestion[] = [];
  const match = context.message.match(/['"]?([a-zA-Z_$][a-zA-Z0-9_$]*)['"]? is not defined/);

  if (match) {
    const variable = match[1];

    // Option 1: Add import
    fixes.push({
      id: generateFixId(),
      type: 'undefined-variable',
      title: `Import ${variable}`,
      description: `Add import statement for '${variable}'`,
      confidence: 80,
      fix: {
        type: 'file-edit',
        steps: [
          {
            action: 'insert',
            line: 1,
            newText: `import { ${variable} } from 'module-name';`,
            description: `Add import for ${variable}`,
          },
        ],
      },
      metadata: { variable, method: 'import' },
    });

    // Option 2: Declare variable
    fixes.push({
      id: generateFixId(),
      type: 'undefined-variable',
      title: `Declare ${variable}`,
      description: `Declare the variable '${variable}'`,
      confidence: 60,
      fix: {
        type: 'file-edit',
        steps: [
          {
            action: 'insert',
            newText: `const ${variable} = undefined;`,
            description: `Declare variable ${variable}`,
          },
        ],
      },
      metadata: { variable, method: 'declare' },
    });
  }

  return fixes;
}

/**
 * Generate fixes for missing dependencies
 */
function generateMissingDependencyFixes(context: ErrorContext): FixSuggestion[] {
  return generateMissingImportFixes(context);
}

/**
 * Generate unique fix ID
 */
function generateFixId(): string {
  return `fix-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Calculate confidence score based on multiple factors
 */
export function calculateConfidence(
  patternMatch: boolean,
  contextQuality: number,
  historicalSuccess: number = 0
): number {
  let confidence = 0;

  if (patternMatch) confidence += 50;
  confidence += contextQuality * 30;
  confidence += historicalSuccess * 20;

  return Math.min(100, Math.max(0, Math.round(confidence)));
}

/**
 * Validate fix suggestion before applying
 */
export function validateFixSuggestion(suggestion: FixSuggestion): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!suggestion.id) {
    errors.push('Missing fix ID');
  }

  if (!suggestion.title) {
    errors.push('Missing fix title');
  }

  if (suggestion.confidence < 0 || suggestion.confidence > 100) {
    errors.push('Invalid confidence score (must be 0-100)');
  }

  if (!suggestion.fix || !suggestion.fix.steps || suggestion.fix.steps.length === 0) {
    errors.push('Fix must have at least one step');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
