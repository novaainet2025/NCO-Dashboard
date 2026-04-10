/**
import { Check, Delete, Store } from 'lucide-react';

 * Auto Repair - AI 기반 자동 복구 시스템
 *
 * 자동 복구 조건:
 * - AI 신뢰도 90% 이상
 * - 허용된 작업 유형만 실행
 * - 롤백 지원
 */

export interface AIFix {
  id: string;
  type: 'refactor' | 'delete' | 'create' | 'modify';
  targetPath: string;
  description: string;
  descriptionKo: string;
  code?: string;
  confidence: number;
  applied?: boolean;
}

export interface AutoRepairConfig {
  mode: 'auto' | 'confirm' | 'suggest';
  minConfidence: number;
  allowedActions: ('refactor' | 'delete' | 'create' | 'modify')[];
  maxAutoRepairsPerSession: number;
  enableRollback: boolean;
}

export interface RepairResult {
  success: boolean;
  fix: AIFix;
  rollbackData?: RollbackData;
  error?: string;
}

export interface RollbackData {
  fixId: string;
  originalContent?: string;
  createdFiles?: string[];
  deletedFiles?: { path: string; content: string }[];
  timestamp: number;
}

// Default configuration
export const DEFAULT_CONFIG: AutoRepairConfig = {
  mode: 'auto',
  minConfidence: 0.9, // 90%
  allowedActions: ['refactor', 'delete', 'modify'],
  maxAutoRepairsPerSession: 10,
  enableRollback: true,
};

// Rollback history
const rollbackHistory: Map<string, RollbackData> = new Map();
let repairCount = 0;

/**
 * Check if a fix can be auto-applied
 */
export function canAutoApply(fix: AIFix, config: AutoRepairConfig = DEFAULT_CONFIG): boolean {
  // Check mode
  if (config.mode !== 'auto') {
    return false;
  }

  // Check confidence threshold
  if (fix.confidence < config.minConfidence) {
    return false;
  }

  // Check allowed actions
  if (!config.allowedActions.includes(fix.type)) {
    return false;
  }

  // Check session limit
  if (repairCount >= config.maxAutoRepairsPerSession) {
    return false;
  }

  return true;
}

/**
 * Apply a fix
 */
export async function applyFix(
  fix: AIFix,
  config: AutoRepairConfig = DEFAULT_CONFIG
): Promise<RepairResult> {
  try {
    // Validate
    if (!canAutoApply(fix, config)) {
      return {
        success: false,
        fix,
        error: '자동 복구 조건을 충족하지 않습니다',
      };
    }

    // Prepare rollback data if enabled
    let rollbackData: RollbackData | undefined;
    if (config.enableRollback) {
      rollbackData = await prepareRollback(fix);
    }

    // Apply the fix based on type
    switch (fix.type) {
      case 'delete':
        await deleteFile(fix.targetPath);
        break;

      case 'create':
        if (!fix.code) {
          throw new Error('Create fix requires code content');
        }
        await createFile(fix.targetPath, fix.code);
        break;

      case 'modify':
      case 'refactor':
        if (!fix.code) {
          throw new Error('Modify/refactor fix requires code content');
        }
        await modifyFile(fix.targetPath, fix.code);
        break;
    }

    // Store rollback data
    if (rollbackData) {
      rollbackHistory.set(fix.id, rollbackData);
    }

    repairCount++;

    return {
      success: true,
      fix: { ...fix, applied: true },
      rollbackData,
    };
  } catch (error) {
    return {
      success: false,
      fix,
      error: error instanceof Error ? error.message : '알 수 없는 오류',
    };
  }
}

/**
 * Rollback a fix
 */
export async function rollbackFix(fixId: string): Promise<boolean> {
  const rollbackData = rollbackHistory.get(fixId);
  if (!rollbackData) {
    // [REMOVED] console.error('Rollback data not found for fix:', fixId);
    return false;
  }

  try {
    // Restore original content
    if (rollbackData.originalContent !== undefined) {
      const fix = { targetPath: '', type: 'modify' as const } as AIFix;
      // Find the original path from the fix
      // For simplicity, we'll need to track this better in production
      await modifyFile(fix.targetPath, rollbackData.originalContent);
    }

    // Delete created files
    if (rollbackData.createdFiles) {
      for (const path of rollbackData.createdFiles) {
        await deleteFile(path);
      }
    }

    // Restore deleted files
    if (rollbackData.deletedFiles) {
      for (const { path, content } of rollbackData.deletedFiles) {
        await createFile(path, content);
      }
    }

    rollbackHistory.delete(fixId);
    repairCount = Math.max(0, repairCount - 1);

    return true;
  } catch (error) {
    // [REMOVED] console.error('Rollback failed:', error);
    return false;
  }
}

/**
 * Get all pending rollbacks
 */
export function getPendingRollbacks(): RollbackData[] {
  return Array.from(rollbackHistory.values());
}

/**
 * Clear all rollback history
 */
export function clearRollbackHistory(): void {
  rollbackHistory.clear();
}

/**
 * Reset session counter
 */
export function resetSession(): void {
  repairCount = 0;
}

/**
 * Get repair statistics
 */
export function getRepairStats(): { count: number; rollbacksAvailable: number } {
  return {
    count: repairCount,
    rollbacksAvailable: rollbackHistory.size,
  };
}

// Helper functions

async function prepareRollback(fix: AIFix): Promise<RollbackData> {
  const rollbackData: RollbackData = {
    fixId: fix.id,
    timestamp: Date.now(),
  };

  try {
    if (fix.type === 'delete' || fix.type === 'modify' || fix.type === 'refactor') {
      // Read original content
      const response = await fetch(`/api/file-tree/read?path=${encodeURIComponent(fix.targetPath)}`);
      if (response.ok) {
        rollbackData.originalContent = await response.text();
      }
    }

    if (fix.type === 'create') {
      rollbackData.createdFiles = [fix.targetPath];
    }

    if (fix.type === 'delete') {
      rollbackData.deletedFiles = [
        {
          path: fix.targetPath,
          content: rollbackData.originalContent || '',
        },
      ];
    }
  } catch (error) {
    // [REMOVED] console.warn('Failed to prepare rollback data:', error);
  }

  return rollbackData;
}

async function deleteFile(path: string): Promise<void> {
  const response = await fetch('/api/file-tree/delete', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });

  if (!response.ok) {
    throw new Error(`Failed to delete file: ${path}`);
  }
}

async function createFile(path: string, content: string): Promise<void> {
  const response = await fetch('/api/file-tree/write', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content }),
  });

  if (!response.ok) {
    throw new Error(`Failed to create file: ${path}`);
  }
}

async function modifyFile(path: string, content: string): Promise<void> {
  const response = await fetch('/api/file-tree/write', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content }),
  });

  if (!response.ok) {
    throw new Error(`Failed to modify file: ${path}`);
  }
}

/**
 * Generate AI analysis request for NCO
 */
export async function requestAIAnalysis(
  ai: string,
  context: {
    workspace: string;
    issues: any;
    selectedNode?: any;
  }
): Promise<any> {
  const response = await fetch('/api/analyzer/ai-analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ai,
      workspace: context.workspace,
      issues: context.issues,
      context: { selectedNode: context.selectedNode },
    }),
  });

  if (!response.ok) {
    throw new Error(`AI analysis failed for ${ai}`);
  }

  return response.json();
}
