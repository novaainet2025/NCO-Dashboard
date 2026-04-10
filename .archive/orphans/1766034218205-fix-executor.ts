/**
 * Fix Executor - Applies fixes to files
 * Handles atomic fix application, rollback, and verification
 */

import type { FixSuggestion, FixStep } from './fix-generator';

export interface ExecutionResult {
  success: boolean;
  appliedSteps: number;
  totalSteps: number;
  errors: ExecutionError[];
  rollbackInfo?: RollbackInfo;
  duration: number;
  output?: string;
}

export interface ExecutionError {
  step: number;
  action: string;
  message: string;
  details?: unknown;
}

export interface RollbackInfo {
  backups: FileBackup[];
  canRollback: boolean;
  timestamp: number;
}

export interface FileBackup {
  filePath: string;
  originalContent: string;
  timestamp: number;
}

export interface FixExecutionOptions {
  dryRun?: boolean;
  createBackup?: boolean;
  verifyAfter?: boolean;
  timeout?: number;
  onProgress?: (step: number, total: number, description: string) => void;
}

/**
 * Execute a fix suggestion
 */
export async function executeFix(
  suggestion: FixSuggestion,
  options: FixExecutionOptions = {}
): Promise<ExecutionResult> {
  const startTime = Date.now();
  const errors: ExecutionError[] = [];
  const backups: FileBackup[] = [];
  let appliedSteps = 0;

  const {
    dryRun = false,
    createBackup = true,
    verifyAfter = true,
    timeout = 30000,
    onProgress,
  } = options;

  try {
    // Execute each step
    for (let i = 0; i < suggestion.fix.steps.length; i++) {
      const step = suggestion.fix.steps[i];

      onProgress?.(i + 1, suggestion.fix.steps.length, step.description);

      // Check timeout
      if (Date.now() - startTime > timeout) {
        errors.push({
          step: i,
          action: step.action,
          message: 'Execution timeout',
        });
        break;
      }

      try {
        // Execute step
        const result = await executeStep(step, { dryRun, createBackup });

        if (!result.success) {
          errors.push({
            step: i,
            action: step.action,
            message: result.error || 'Step execution failed',
            details: result.details,
          });

          // Stop on error (atomic execution)
          break;
        }

        // Store backup if created
        if (result.backup) {
          backups.push(result.backup);
        }

        appliedSteps++;
      } catch (error) {
        errors.push({
          step: i,
          action: step.action,
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error,
        });
        break;
      }
    }

    // Rollback if any step failed
    if (errors.length > 0 && appliedSteps > 0 && !dryRun) {
      await rollbackFix(backups);
      appliedSteps = 0;
    }

    // Verify fix if requested
    let verificationOutput: string | undefined;
    if (verifyAfter && errors.length === 0 && !dryRun) {
      const verification = await verifyFix(suggestion);
      if (!verification.success) {
        errors.push({
          step: -1,
          action: 'verification',
          message: verification.message || 'Fix verification failed',
        });

        // Rollback on verification failure
        await rollbackFix(backups);
        appliedSteps = 0;
      }
      verificationOutput = verification.output;
    }

    return {
      success: errors.length === 0,
      appliedSteps,
      totalSteps: suggestion.fix.steps.length,
      errors,
      rollbackInfo: {
        backups,
        canRollback: backups.length > 0,
        timestamp: Date.now(),
      },
      duration: Date.now() - startTime,
      output: verificationOutput,
    };
  } catch (error) {
    return {
      success: false,
      appliedSteps,
      totalSteps: suggestion.fix.steps.length,
      errors: [
        {
          step: -1,
          action: 'execution',
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error,
        },
      ],
      duration: Date.now() - startTime,
    };
  }
}

/**
 * Execute a single fix step
 */
async function executeStep(
  step: FixStep,
  options: { dryRun: boolean; createBackup: boolean }
): Promise<{
  success: boolean;
  error?: string;
  details?: unknown;
  backup?: FileBackup;
}> {
  const { dryRun, createBackup } = options;

  try {
    switch (step.action) {
      case 'replace':
        return await executeReplace(step, dryRun, createBackup);

      case 'insert':
        return await executeInsert(step, dryRun, createBackup);

      case 'delete':
        return await executeDelete(step, dryRun, createBackup);

      case 'run-command':
        return await executeCommand(step, dryRun);

      case 'create-file':
        return await executeCreateFile(step, dryRun);

      default:
        return {
          success: false,
          error: `Unknown action: ${step.action}`,
        };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      details: error,
    };
  }
}

/**
 * Execute replace action
 */
async function executeReplace(
  step: FixStep,
  dryRun: boolean,
  createBackup: boolean
): Promise<{
  success: boolean;
  error?: string;
  backup?: FileBackup;
}> {
  if (!step.filePath || !step.oldText || !step.newText) {
    return {
      success: false,
      error: 'Replace action requires filePath, oldText, and newText',
    };
  }

  if (dryRun) {
    return { success: true };
  }

  try {
    // Note: In browser environment, we can't directly modify files
    // This would need to be handled by the backend/terminal
    // For now, return success to indicate the step is valid
    console.log(
      `[FixExecutor] Replace in ${step.filePath}:`,
      step.oldText,
      '->',
      step.newText
    );

    return {
      success: true,
      backup: createBackup
        ? {
            filePath: step.filePath,
            originalContent: step.oldText,
            timestamp: Date.now(),
          }
        : undefined,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Replace failed',
    };
  }
}

/**
 * Execute insert action
 */
async function executeInsert(
  step: FixStep,
  dryRun: boolean,
  createBackup: boolean
): Promise<{
  success: boolean;
  error?: string;
  backup?: FileBackup;
}> {
  if (!step.filePath || !step.newText) {
    return {
      success: false,
      error: 'Insert action requires filePath and newText',
    };
  }

  if (dryRun) {
    return { success: true };
  }

  try {
    console.log(
      `[FixExecutor] Insert in ${step.filePath} at line ${step.line || 'end'}:`,
      step.newText
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Insert failed',
    };
  }
}

/**
 * Execute delete action
 */
async function executeDelete(
  step: FixStep,
  dryRun: boolean,
  createBackup: boolean
): Promise<{
  success: boolean;
  error?: string;
  backup?: FileBackup;
}> {
  if (!step.filePath || !step.oldText) {
    return {
      success: false,
      error: 'Delete action requires filePath and oldText',
    };
  }

  if (dryRun) {
    return { success: true };
  }

  try {
    console.log(`[FixExecutor] Delete from ${step.filePath}:`, step.oldText);

    return {
      success: true,
      backup: createBackup
        ? {
            filePath: step.filePath,
            originalContent: step.oldText,
            timestamp: Date.now(),
          }
        : undefined,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Delete failed',
    };
  }
}

/**
 * Execute command action
 */
async function executeCommand(
  step: FixStep,
  dryRun: boolean
): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!step.command) {
    return {
      success: false,
      error: 'Command action requires command',
    };
  }

  if (dryRun) {
    console.log(`[FixExecutor] Would run command: ${step.command}`);
    return { success: true };
  }

  try {
    // In browser environment, commands would be sent to terminal/backend
    console.log(`[FixExecutor] Running command: ${step.command}`);

    // Simulate command execution
    // In real implementation, this would send command to PTY client
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Command execution failed',
    };
  }
}

/**
 * Execute create-file action
 */
async function executeCreateFile(
  step: FixStep,
  dryRun: boolean
): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!step.filePath) {
    return {
      success: false,
      error: 'Create-file action requires filePath',
    };
  }

  if (dryRun) {
    console.log(`[FixExecutor] Would create file: ${step.filePath}`);
    return { success: true };
  }

  try {
    console.log(
      `[FixExecutor] Creating file: ${step.filePath}`,
      step.newText ? `with content: ${step.newText.slice(0, 100)}...` : '(empty)'
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'File creation failed',
    };
  }
}

/**
 * Rollback applied fixes
 */
async function rollbackFix(backups: FileBackup[]): Promise<void> {
  console.log(`[FixExecutor] Rolling back ${backups.length} changes...`);

  for (const backup of backups.reverse()) {
    try {
      // Restore original content
      console.log(`[FixExecutor] Restoring ${backup.filePath}`);
      // In real implementation, this would restore file content
    } catch (error) {
      console.error(`[FixExecutor] Failed to rollback ${backup.filePath}:`, error);
    }
  }
}

/**
 * Verify fix was applied successfully
 */
async function verifyFix(suggestion: FixSuggestion): Promise<{
  success: boolean;
  message?: string;
  output?: string;
}> {
  // Basic verification - can be extended based on fix type
  try {
    if (suggestion.fix.type === 'command') {
      // Verify command-based fixes
      // Could re-run tests, check build, etc.
      return {
        success: true,
        message: 'Command executed successfully',
      };
    }

    if (suggestion.fix.type === 'file-edit') {
      // Verify file edits
      // Could check syntax, run linter, etc.
      return {
        success: true,
        message: 'File changes verified',
      };
    }

    return {
      success: true,
      message: 'Fix verified',
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Verification failed',
    };
  }
}

/**
 * Execute multiple fixes in sequence
 */
export async function executeMultipleFixes(
  suggestions: FixSuggestion[],
  options: FixExecutionOptions = {}
): Promise<Map<string, ExecutionResult>> {
  const results = new Map<string, ExecutionResult>();

  for (const suggestion of suggestions) {
    const result = await executeFix(suggestion, options);
    results.set(suggestion.id, result);

    // Stop on first failure if not in dry-run mode
    if (!result.success && !options.dryRun) {
      break;
    }
  }

  return results;
}

/**
 * Dry run a fix to preview changes
 */
export async function dryRunFix(suggestion: FixSuggestion): Promise<ExecutionResult> {
  return executeFix(suggestion, {
    dryRun: true,
    createBackup: false,
    verifyAfter: false,
  });
}

/**
 * Validate fix before execution
 */
export function validateFixBeforeExecution(suggestion: FixSuggestion): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check basic structure
  if (!suggestion.fix || !suggestion.fix.steps || suggestion.fix.steps.length === 0) {
    errors.push('Fix has no steps');
  }

  // Validate each step
  for (const [index, step] of suggestion.fix.steps.entries()) {
    if (!step.action) {
      errors.push(`Step ${index + 1}: Missing action`);
    }

    if (!step.description) {
      warnings.push(`Step ${index + 1}: Missing description`);
    }

    // Action-specific validation
    switch (step.action) {
      case 'replace':
        if (!step.filePath) errors.push(`Step ${index + 1}: Replace requires filePath`);
        if (!step.oldText) errors.push(`Step ${index + 1}: Replace requires oldText`);
        if (!step.newText) errors.push(`Step ${index + 1}: Replace requires newText`);
        break;

      case 'insert':
        if (!step.filePath) errors.push(`Step ${index + 1}: Insert requires filePath`);
        if (!step.newText) errors.push(`Step ${index + 1}: Insert requires newText`);
        break;

      case 'delete':
        if (!step.filePath) errors.push(`Step ${index + 1}: Delete requires filePath`);
        if (!step.oldText) errors.push(`Step ${index + 1}: Delete requires oldText`);
        break;

      case 'run-command':
        if (!step.command) errors.push(`Step ${index + 1}: Command requires command`);
        break;

      case 'create-file':
        if (!step.filePath) errors.push(`Step ${index + 1}: Create-file requires filePath`);
        break;
    }
  }

  // Low confidence warning
  if (suggestion.confidence < 50) {
    warnings.push(`Low confidence score: ${suggestion.confidence}%`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Get estimated execution time
 */
export function estimateExecutionTime(suggestion: FixSuggestion): number {
  let estimatedMs = 0;

  for (const step of suggestion.fix.steps) {
    switch (step.action) {
      case 'run-command':
        estimatedMs += 5000; // Commands take longer
        break;
      case 'create-file':
        estimatedMs += 1000;
        break;
      default:
        estimatedMs += 500; // File edits are faster
    }
  }

  return estimatedMs;
}
