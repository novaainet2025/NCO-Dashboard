/**
 * Vibe Transaction
 *
 * Batch transaction framework for atomic multi-element operations.
 * Enables batch undo/redo for multi-select style changes.
 *
 * Part of Phase 2: Advanced Visual Editing (Sub-Phase 2.2)
 */

import type { VibeElementInfo } from '@/stores/vibe-store';

// ─── Types ────────────────────────────────────────────────────

export interface BatchChange {
  element: VibeElementInfo;
  property: string;
  oldValue: string;
  newValue: string;
}

export interface BatchHistoryEntry {
  type: 'batch';
  changes: BatchChange[];
  timestamp: number;
}

export interface SingleHistoryEntry {
  type: 'single';
  action: string;
  element: VibeElementInfo;
  previousValue?: string;
  newValue?: string;
  timestamp: number;
}

export type HistoryEntry = SingleHistoryEntry | BatchHistoryEntry;

// ─── Transaction Class ────────────────────────────────────────

export class VibeTransaction {
  private changes: BatchChange[] = [];
  private committed = false;

  addChange(element: VibeElementInfo, property: string, oldValue: string, newValue: string): void {
    if (this.committed) {
      throw new Error('Cannot add changes to a committed transaction');
    }
    this.changes.push({ element, property, oldValue, newValue });
  }

  commit(pushHistory: (entry: BatchHistoryEntry) => void): void {
    if (this.committed) {
      throw new Error('Transaction already committed');
    }
    if (this.changes.length === 0) return;

    this.committed = true;
    pushHistory({
      type: 'batch',
      changes: [...this.changes],
      timestamp: Date.now(),
    });
  }

  rollback(applyStyle: (selector: string, property: string, value: string) => void): void {
    // Revert in reverse order
    for (let i = this.changes.length - 1; i >= 0; i--) {
      const change = this.changes[i];
      applyStyle(change.element.selector, change.property, change.oldValue);
    }
  }

  get changeCount(): number {
    return this.changes.length;
  }

  get isCommitted(): boolean {
    return this.committed;
  }
}
