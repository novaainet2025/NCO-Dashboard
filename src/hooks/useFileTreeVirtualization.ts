/**
 * useFileTreeVirtualization Hook
 * Automatically determines whether to use virtualized or standard file tree rendering
 * based on the number of nodes in the tree
 */

import { useMemo } from 'react';
import type { FileSystemEntry } from '@/lib/filesystem/file-api';

interface VirtualizationDecision {
  shouldVirtualize: boolean;
  nodeCount: number;
  reason: string;
}

/**
 * Count total nodes in tree (including nested)
 */
function countNodes(node: FileSystemEntry): number {
  let count = 1; // Count current node

  if (node.children) {
    node.children.forEach(child => {
      count += countNodes(child);
    });
  }

  return count;
}

/**
 * Count visible nodes (only expanded directories)
 */
function countVisibleNodes(
  node: FileSystemEntry,
  treeState: Record<string, { isExpanded: boolean }>
): number {
  let count = 1;

  if (
    node.type === 'directory' &&
    node.children &&
    treeState[node.path]?.isExpanded
  ) {
    node.children.forEach(child => {
      count += countVisibleNodes(child, treeState);
    });
  }

  return count;
}

/**
 * Threshold for enabling virtualization
 */
const VIRTUALIZATION_THRESHOLD = 500; // Enable virtualization for 500+ nodes
const VISIBLE_NODE_THRESHOLD = 200; // Enable if 200+ nodes are visible

/**
 * Hook to determine if file tree should use virtualization
 */
export function useFileTreeVirtualization(
  treeData: FileSystemEntry | null,
  treeState: Record<string, { isExpanded: boolean }>
): VirtualizationDecision {
  return useMemo(() => {
    if (!treeData) {
      return {
        shouldVirtualize: false,
        nodeCount: 0,
        reason: 'No tree data',
      };
    }

    // Count total nodes
    const totalNodes = countNodes(treeData);

    // Count visible nodes (expanded)
    const visibleNodes = countVisibleNodes(treeData, treeState);

    // Decision logic
    if (totalNodes >= VIRTUALIZATION_THRESHOLD) {
      return {
        shouldVirtualize: true,
        nodeCount: totalNodes,
        reason: `Total nodes (${totalNodes}) exceeds threshold (${VIRTUALIZATION_THRESHOLD})`,
      };
    }

    if (visibleNodes >= VISIBLE_NODE_THRESHOLD) {
      return {
        shouldVirtualize: true,
        nodeCount: visibleNodes,
        reason: `Visible nodes (${visibleNodes}) exceeds threshold (${VISIBLE_NODE_THRESHOLD})`,
      };
    }

    return {
      shouldVirtualize: false,
      nodeCount: totalNodes,
      reason: `Node count (${totalNodes}) below threshold, standard rendering is efficient`,
    };
  }, [treeData, treeState]);
}

/**
 * Performance metrics for file tree
 */
export interface FileTreeMetrics {
  totalNodes: number;
  visibleNodes: number;
  maxDepth: number;
  averageBranchingFactor: number;
  shouldVirtualize: boolean;
}

/**
 * Hook to calculate file tree performance metrics
 */
export function useFileTreeMetrics(
  treeData: FileSystemEntry | null,
  treeState: Record<string, { isExpanded: boolean }>
): FileTreeMetrics {
  return useMemo(() => {
    if (!treeData) {
      return {
        totalNodes: 0,
        visibleNodes: 0,
        maxDepth: 0,
        averageBranchingFactor: 0,
        shouldVirtualize: false,
      };
    }

    let totalNodes = 0;
    let maxDepth = 0;
    let totalChildren = 0;
    let directoriesWithChildren = 0;

    const traverse = (node: FileSystemEntry, depth: number) => {
      totalNodes++;
      maxDepth = Math.max(maxDepth, depth);

      if (node.type === 'directory' && node.children && node.children.length > 0) {
        directoriesWithChildren++;
        totalChildren += node.children.length;

        node.children.forEach(child => traverse(child, depth + 1));
      }
    };

    traverse(treeData, 0);

    const visibleNodes = countVisibleNodes(treeData, treeState);
    const averageBranchingFactor = directoriesWithChildren > 0
      ? totalChildren / directoriesWithChildren
      : 0;

    return {
      totalNodes,
      visibleNodes,
      maxDepth,
      averageBranchingFactor,
      shouldVirtualize: totalNodes >= VIRTUALIZATION_THRESHOLD || visibleNodes >= VISIBLE_NODE_THRESHOLD,
    };
  }, [treeData, treeState]);
}
