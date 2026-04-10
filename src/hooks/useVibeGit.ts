/**
 * useVibeGit - Hook connecting GitHandler to VibeGitPanel
 *
 * Fetches git status, log, and branches from NCO backend,
 * parses them into VibeGitPanel-compatible props.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { GitHandler } from '@/lib/symbols/handlers/git-handler';
import type { GitFileChange, GitCommitInfo, GitBranchInfo } from '@/components/vibe/VibeGitPanel';

// Module-level flag shared across all hook instances - survives React remounts
let _gitApiAvailable: boolean | null = null;

interface UseVibeGitOptions {
  enabled?: boolean;
  autoRefreshMs?: number;
}

interface UseVibeGitReturn {
  branch: string;
  changes: GitFileChange[];
  commits: GitCommitInfo[];
  branches: GitBranchInfo[];
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
  toggleStage: (path: string, stage: boolean) => void;
  stageAll: () => void;
  discardAll: () => void;
  commit: (message: string) => void;
  push: () => void;
  switchBranch: (name: string) => void;
  createBranch: (name: string) => void;
  openFile: (path: string) => void;
}

export function useVibeGit(options: UseVibeGitOptions = {}): UseVibeGitReturn {
  const { enabled = true, autoRefreshMs = 0 } = options;

  const handlerRef = useRef(new GitHandler('/api'));
  const [branch, setBranch] = useState('main');
  const [changes, setChanges] = useState<GitFileChange[]>([]);
  const [commits, setCommits] = useState<GitCommitInfo[]>([]);
  const [branches, setBranches] = useState<GitBranchInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execGit = useCallback(async (command: string, args: string[] = []) => {
    // Module-level guard: skip if API was already found unavailable
    if (_gitApiAvailable === false) return null;
    try {
      const resp = await fetch('/api/git/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, args }),
      });
      if (resp.status === 404) {
        _gitApiAvailable = false;
        return null;
      }
      if (!resp.ok) return null;
      _gitApiAvailable = true;
      const data = await resp.json();
      return data.output as string;
    } catch {
      return null;
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled || _gitApiAvailable === false) return;
    setIsLoading(true);
    setError(null);

    try {
      // Probe with a single request first to avoid 3 parallel 404s
      const statusOut = await execGit('status');
      if (statusOut === null) {
        setIsLoading(false);
        return;
      }
      // Only fetch log + branches if status succeeded
      const [logOut, branchOut] = await Promise.all([
        execGit('log', ['--oneline', '-20']),
        execGit('branch'),
      ]);

      // Parse status
      if (statusOut) {
        const handler = handlerRef.current;
        const parsed = (handler as any).formatStatus(statusOut);
        const statusData = parsed.data as {
          branch: string;
          staged: string[];
          unstaged: string[];
          untracked: string[];
        };
        setBranch(statusData.branch || 'main');

        const fileChanges: GitFileChange[] = [
          ...statusData.staged.map((p: string) => ({
            path: p,
            status: 'modified' as const,
            staged: true,
          })),
          ...statusData.unstaged.map((p: string) => ({
            path: p,
            status: 'modified' as const,
            staged: false,
          })),
          ...statusData.untracked.map((p: string) => ({
            path: p,
            status: 'untracked' as const,
            staged: false,
          })),
        ];
        setChanges(fileChanges);
      }

      // Parse log
      if (logOut) {
        const logCommits: GitCommitInfo[] = logOut
          .split('\n')
          .filter((l: string) => l.trim())
          .map((line: string) => {
            const spaceIdx = line.indexOf(' ');
            return {
              hash: line.slice(0, spaceIdx),
              message: line.slice(spaceIdx + 1),
            };
          });
        setCommits(logCommits);
      }

      // Parse branches
      if (branchOut) {
        const branchList: GitBranchInfo[] = branchOut
          .split('\n')
          .filter((l: string) => l.trim())
          .map((line: string) => ({
            name: line.replace(/^\*?\s+/, '').trim(),
            isCurrent: line.startsWith('*'),
          }));
        setBranches(branchList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch git data');
    } finally {
      setIsLoading(false);
    }
  }, [enabled, execGit]);

  // Auto-refresh on mount and interval
  useEffect(() => {
    if (!enabled) return;
    refresh();
    if (autoRefreshMs > 0) {
      const timer = setInterval(refresh, autoRefreshMs);
      return () => clearInterval(timer);
    }
  }, [enabled, refresh, autoRefreshMs]);

  const toggleStage = useCallback(async (path: string, stage: boolean) => {
    await execGit(stage ? 'add' : 'reset', [path]);
    refresh();
  }, [execGit, refresh]);

  const stageAll = useCallback(async () => {
    await execGit('add', ['-A']);
    refresh();
  }, [execGit, refresh]);

  const discardAll = useCallback(async () => {
    await execGit('checkout', ['--', '.']);
    refresh();
  }, [execGit, refresh]);

  const commit = useCallback(async (message: string) => {
    if (!message.trim()) return;
    await execGit('commit', ['-m', message]);
    refresh();
  }, [execGit, refresh]);

  const push = useCallback(async () => {
    await execGit('push', ['origin', branch]);
    refresh();
  }, [execGit, refresh, branch]);

  const switchBranch = useCallback(async (name: string) => {
    await execGit('checkout', [name]);
    refresh();
  }, [execGit, refresh]);

  const createBranch = useCallback(async (name: string) => {
    if (!name.trim()) return;
    await execGit('checkout', ['-b', name]);
    refresh();
  }, [execGit, refresh]);

  const openFile = useCallback((_path: string) => {
    // Will be connected to editor file open in VibeCodingPage
  }, []);

  return {
    branch,
    changes,
    commits,
    branches,
    isLoading,
    error,
    refresh,
    toggleStage,
    stageAll,
    discardAll,
    commit,
    push,
    switchBranch,
    createBranch,
    openFile,
  };
}

export default useVibeGit;
