/**
 * Branch Manager for Vibe Coding
 * Based on bolt.diy + dyad branching patterns
 *
 * Manages design branches for the vibe-coding IDE.
 * Each branch is a pointer to a checkpoint chain.
 * Switching branches = save checkpoint + restore target.
 *
 * Stored in SQLite via the vibe API (not git).
 */

import { vibeLogger } from '../logger';

// ============================================================================
// Types
// ============================================================================

export interface VibeBranch {
  id: string;
  projectId: string;
  name: string;
  /** Checkpoint ID this branch points to */
  checkpointId: string | null;
  /** Parent branch ID (for tracking lineage) */
  parentBranchId: string | null;
  /** Branch description */
  description: string;
  createdAt: number;
  updatedAt: number;
}

export interface BranchCreateOptions {
  name: string;
  description?: string;
  /** Create from current state (auto-checkpoint) */
  fromCurrent?: boolean;
  /** Create from specific checkpoint */
  fromCheckpointId?: string;
}

export interface VersionHistoryEntry {
  id: string;
  type: 'checkpoint' | 'branch-create' | 'branch-switch' | 'branch-merge';
  branchId: string;
  branchName: string;
  checkpointId?: string;
  description: string;
  fileCount: number;
  timestamp: number;
}

export interface BranchDiff {
  added: string[];
  modified: string[];
  deleted: string[];
}

// ============================================================================
// Branch Manager
// ============================================================================

const API_BASE = '/api/vibe';

export class BranchManager {
  private branches: Map<string, VibeBranch> = new Map();
  private activeBranchId: string | null = null;
  private projectId: string | null = null;
  private history: VersionHistoryEntry[] = [];
  private listeners: Array<() => void> = [];

  /**
   * Initialize for a project
   */
  async init(projectId: string): Promise<void> {
    this.projectId = projectId;
    this.branches.clear();
    this.history = [];

    // Load branches from API
    try {
      const res = await fetch(`${API_BASE}/branches?projectId=${projectId}`);
      if (res.ok) {
        const data = await res.json();
        const branchList: VibeBranch[] = data.branches || [];
        for (const branch of branchList) {
          this.branches.set(branch.id, branch);
        }
        this.activeBranchId = data.activeBranchId || null;
      }
    } catch (err) {
      vibeLogger.warn('[BranchManager] Failed to load branches:', err);
    }

    // Ensure default 'main' branch exists
    if (this.branches.size === 0) {
      await this.createBranch({ name: 'main', description: 'Default branch' });
    }

    if (!this.activeBranchId) {
      const mainBranch = Array.from(this.branches.values()).find(b => b.name === 'main');
      if (mainBranch) {
        this.activeBranchId = mainBranch.id;
      }
    }

    this.notify();
  }

  /**
   * Create a new branch
   */
  async createBranch(options: BranchCreateOptions): Promise<VibeBranch> {
    if (!this.projectId) throw new Error('BranchManager not initialized');

    const branch: VibeBranch = {
      id: `branch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      projectId: this.projectId,
      name: options.name,
      checkpointId: options.fromCheckpointId || null,
      parentBranchId: this.activeBranchId,
      description: options.description || '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.branches.set(branch.id, branch);

    // Persist to API
    try {
      await fetch(`${API_BASE}/branches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branch),
      });
    } catch (err) {
      vibeLogger.warn('[BranchManager] Failed to persist branch:', err);
    }

    // Record history
    this.addHistory({
      type: 'branch-create',
      branchId: branch.id,
      branchName: branch.name,
      checkpointId: branch.checkpointId || undefined,
      description: `Created branch "${branch.name}"`,
      fileCount: 0,
    });

    this.notify();
    return branch;
  }

  /**
   * Switch to a different branch.
   * Caller is responsible for saving current state and restoring target.
   */
  async switchBranch(
    branchId: string,
    callbacks: {
      saveCurrentState: () => Promise<string>; // Returns checkpoint ID
      restoreState: (checkpointId: string) => Promise<boolean>;
    }
  ): Promise<boolean> {
    const targetBranch = this.branches.get(branchId);
    if (!targetBranch) return false;

    // Save current state as checkpoint on current branch
    if (this.activeBranchId) {
      const currentBranch = this.branches.get(this.activeBranchId);
      if (currentBranch) {
        const checkpointId = await callbacks.saveCurrentState();
        currentBranch.checkpointId = checkpointId;
        currentBranch.updatedAt = Date.now();
      }
    }

    // Restore target branch state
    if (targetBranch.checkpointId) {
      const success = await callbacks.restoreState(targetBranch.checkpointId);
      if (!success) {
        vibeLogger.warn('[BranchManager] Failed to restore branch state');
        return false;
      }
    }

    this.activeBranchId = branchId;

    // Record history
    this.addHistory({
      type: 'branch-switch',
      branchId: targetBranch.id,
      branchName: targetBranch.name,
      checkpointId: targetBranch.checkpointId || undefined,
      description: `Switched to "${targetBranch.name}"`,
      fileCount: 0,
    });

    // Persist active branch
    try {
      await fetch(`${API_BASE}/branches/active`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: this.projectId, branchId }),
      });
    } catch {
      // Non-critical
    }

    this.notify();
    return true;
  }

  /**
   * Delete a branch
   */
  async deleteBranch(branchId: string): Promise<boolean> {
    if (branchId === this.activeBranchId) return false; // Can't delete active
    const branch = this.branches.get(branchId);
    if (!branch) return false;
    if (branch.name === 'main') return false; // Can't delete main

    this.branches.delete(branchId);

    try {
      await fetch(`${API_BASE}/branches/${branchId}`, { method: 'DELETE' });
    } catch {
      // Non-critical
    }

    this.notify();
    return true;
  }

  /**
   * Rename a branch
   */
  async renameBranch(branchId: string, newName: string): Promise<boolean> {
    const branch = this.branches.get(branchId);
    if (!branch) return false;

    branch.name = newName;
    branch.updatedAt = Date.now();

    try {
      await fetch(`${API_BASE}/branches/${branchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      });
    } catch {
      // Non-critical
    }

    this.notify();
    return true;
  }

  /**
   * Get all branches
   */
  getBranches(): VibeBranch[] {
    return Array.from(this.branches.values())
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /**
   * Get active branch
   */
  getActiveBranch(): VibeBranch | null {
    if (!this.activeBranchId) return null;
    return this.branches.get(this.activeBranchId) || null;
  }

  /**
   * Get version history
   */
  getHistory(): VersionHistoryEntry[] {
    return [...this.history];
  }

  /**
   * Subscribe to changes
   */
  subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Reset state
   */
  reset(): void {
    this.branches.clear();
    this.activeBranchId = null;
    this.projectId = null;
    this.history = [];
    this.listeners = [];
  }

  private addHistory(entry: Omit<VersionHistoryEntry, 'id' | 'timestamp'>): void {
    this.history.unshift({
      ...entry,
      id: `vh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    });
    // Limit history
    if (this.history.length > 100) {
      this.history = this.history.slice(0, 100);
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try { listener(); } catch { /* ignore */ }
    }
  }
}

// ============================================================================
// Singleton
// ============================================================================

let instance: BranchManager | null = null;

export function getBranchManager(): BranchManager {
  if (!instance) {
    instance = new BranchManager();
  }
  return instance;
}

export function resetBranchManager(): void {
  instance?.reset();
  instance = null;
}
