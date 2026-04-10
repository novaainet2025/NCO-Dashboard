/**
 * Repo Branch Selector Component
 * Git 저장소 및 브랜치 선택 UI
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GitBranch, FolderGit2, ChevronDown, Check, RefreshCw,
  Plus, Search, Star, Clock, AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GitRepo {
  path: string;
  name: string;
  remote?: string;
  isDefault?: boolean;
  lastAccessed?: number;
}

export interface GitBranchInfo {
  name: string;
  isCurrent: boolean;
  isRemote: boolean;
  lastCommit?: string;
  ahead?: number;
  behind?: number;
}

interface RepoBranchSelectorProps {
  repos: GitRepo[];
  branches: GitBranchInfo[];
  selectedRepo: GitRepo | null;
  selectedBranch: GitBranchInfo | null;
  onRepoChange: (repo: GitRepo) => void;
  onBranchChange: (branch: GitBranchInfo) => void;
  onRefresh?: () => void;
  onAddRepo?: () => void;
  isLoading?: boolean;
  className?: string;
}

export function RepoBranchSelector({
  repos,
  branches,
  selectedRepo,
  selectedBranch,
  onRepoChange,
  onBranchChange,
  onRefresh,
  onAddRepo,
  isLoading,
  className,
}: RepoBranchSelectorProps) {
  const [showRepoDropdown, setShowRepoDropdown] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [branchSearch, setBranchSearch] = useState('');
  const repoRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (repoRef.current && !repoRef.current.contains(event.target as Node)) {
        setShowRepoDropdown(false);
      }
      if (branchRef.current && !branchRef.current.contains(event.target as Node)) {
        setShowBranchDropdown(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredRepos = repos.filter(repo =>
    repo.name.toLowerCase().includes(repoSearch.toLowerCase()) ||
    repo.path.toLowerCase().includes(repoSearch.toLowerCase())
  );

  const filteredBranches = branches.filter(branch =>
    branch.name.toLowerCase().includes(branchSearch.toLowerCase())
  );

  const localBranches = filteredBranches.filter(b => !b.isRemote);
  const remoteBranches = filteredBranches.filter(b => b.isRemote);

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {/* Repo Selector */}
      <div ref={repoRef} className="relative">
        <button
          onClick={() => setShowRepoDropdown(!showRepoDropdown)}
          disabled={isLoading}
          className={cn(
            'flex items-center gap-2 px-3 py-2 bg-card border rounded-lg',
            'hover:bg-accent transition-colors min-w-[180px]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            showRepoDropdown && 'ring-2 ring-primary border-primary'
          )}
        >
          <FolderGit2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <span className="flex-1 text-left truncate text-sm">
            {selectedRepo?.name || 'Select repository'}
          </span>
          <ChevronDown className={cn(
            'h-4 w-4 text-muted-foreground transition-transform',
            showRepoDropdown && 'rotate-180'
          )} />
        </button>

        <AnimatePresence>
          {showRepoDropdown && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute z-50 w-72 mt-1 bg-card border rounded-lg shadow-lg overflow-hidden"
            >
              {/* Search */}
              <div className="p-2 border-b">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Search repositories..."
                    className="w-full pl-8 pr-3 py-1.5 text-sm bg-background border rounded focus:outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                  />
                </div>
              </div>

              {/* Repo List */}
              <div className="max-h-64 overflow-y-auto py-1">
                {filteredRepos.length > 0 ? (
                  filteredRepos.map((repo) => (
                    <button
                      key={repo.path}
                      onClick={() => {
                        onRepoChange(repo);
                        setShowRepoDropdown(false);
                        setRepoSearch('');
                      }}
                      className={cn(
                        'w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-accent',
                        selectedRepo?.path === repo.path && 'bg-primary/10'
                      )}
                    >
                      <FolderGit2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{repo.name}</span>
                          {repo.isDefault && (
                            <Star className="h-3 w-3 text-yellow-500 flex-shrink-0" />
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {repo.path}
                        </div>
                      </div>
                      {selectedRepo?.path === repo.path && (
                        <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      )}
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                    No repositories found
                  </div>
                )}
              </div>

              {/* Actions */}
              {onAddRepo && (
                <div className="p-2 border-t">
                  <button
                    onClick={() => {
                      onAddRepo();
                      setShowRepoDropdown(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-primary/10 rounded"
                  >
                    <Plus className="h-4 w-4" />
                    Add Repository
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Branch Selector */}
      <div ref={branchRef} className="relative">
        <button
          onClick={() => setShowBranchDropdown(!showBranchDropdown)}
          disabled={isLoading || !selectedRepo}
          className={cn(
            'flex items-center gap-2 px-3 py-2 bg-card border rounded-lg',
            'hover:bg-accent transition-colors min-w-[160px]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            showBranchDropdown && 'ring-2 ring-primary border-primary'
          )}
        >
          <GitBranch className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <span className="flex-1 text-left truncate text-sm">
            {selectedBranch?.name || 'Select branch'}
          </span>
          {selectedBranch && (selectedBranch.ahead || selectedBranch.behind) && (
            <span className="text-xs text-muted-foreground">
              {selectedBranch.ahead ? `↑${selectedBranch.ahead}` : ''}
              {selectedBranch.behind ? `↓${selectedBranch.behind}` : ''}
            </span>
          )}
          <ChevronDown className={cn(
            'h-4 w-4 text-muted-foreground transition-transform',
            showBranchDropdown && 'rotate-180'
          )} />
        </button>

        <AnimatePresence>
          {showBranchDropdown && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute z-50 w-64 mt-1 bg-card border rounded-lg shadow-lg overflow-hidden"
            >
              {/* Search */}
              <div className="p-2 border-b">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={branchSearch}
                    onChange={(e) => setBranchSearch(e.target.value)}
                    placeholder="Search branches..."
                    className="w-full pl-8 pr-3 py-1.5 text-sm bg-background border rounded focus:outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                  />
                </div>
              </div>

              {/* Branch List */}
              <div className="max-h-64 overflow-y-auto">
                {/* Local Branches */}
                {localBranches.length > 0 && (
                  <div>
                    <div className="px-3 py-1 text-xs font-medium text-muted-foreground bg-accent/50">
                      Local Branches
                    </div>
                    {localBranches.map((branch) => (
                      <BranchItem
                        key={branch.name}
                        branch={branch}
                        isSelected={selectedBranch?.name === branch.name}
                        onSelect={() => {
                          onBranchChange(branch);
                          setShowBranchDropdown(false);
                          setBranchSearch('');
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Remote Branches */}
                {remoteBranches.length > 0 && (
                  <div>
                    <div className="px-3 py-1 text-xs font-medium text-muted-foreground bg-accent/50">
                      Remote Branches
                    </div>
                    {remoteBranches.map((branch) => (
                      <BranchItem
                        key={branch.name}
                        branch={branch}
                        isSelected={selectedBranch?.name === branch.name}
                        onSelect={() => {
                          onBranchChange(branch);
                          setShowBranchDropdown(false);
                          setBranchSearch('');
                        }}
                      />
                    ))}
                  </div>
                )}

                {filteredBranches.length === 0 && (
                  <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                    No branches found
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Refresh Button */}
      {onRefresh && (
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="p-2 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          title="Refresh"
        >
          <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
        </button>
      )}
    </div>
  );
}

function BranchItem({
  branch,
  isSelected,
  onSelect,
}: {
  branch: GitBranchInfo;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        'w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-accent',
        isSelected && 'bg-primary/10',
        branch.isCurrent && 'font-medium'
      )}
    >
      <GitBranch className={cn(
        'h-4 w-4 flex-shrink-0',
        branch.isCurrent ? 'text-green-500' : 'text-muted-foreground'
      )} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm truncate">{branch.name}</span>
          {branch.isCurrent && (
            <span className="px-1.5 py-0.5 bg-green-500/10 text-green-600 text-[10px] rounded">
              Current
            </span>
          )}
        </div>
        {branch.lastCommit && (
          <div className="text-xs text-muted-foreground truncate">
            {branch.lastCommit}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        {branch.ahead !== undefined && branch.ahead > 0 && (
          <span className="text-green-500">↑{branch.ahead}</span>
        )}
        {branch.behind !== undefined && branch.behind > 0 && (
          <span className="text-orange-500">↓{branch.behind}</span>
        )}
      </div>
      {isSelected && (
        <Check className="h-4 w-4 text-primary flex-shrink-0" />
      )}
    </button>
  );
}

// Compact version for toolbar
export function RepoBranchCompact({
  repo,
  branch,
  onClick,
}: {
  repo?: GitRepo | null;
  branch?: GitBranchInfo | null;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-1.5 bg-accent rounded-lg hover:bg-accent/80 text-sm"
    >
      <GitBranch className="h-4 w-4 text-muted-foreground" />
      <span className="font-medium">{repo?.name || 'No repo'}</span>
      <span className="text-muted-foreground">/</span>
      <span className={cn(branch?.isCurrent && 'text-green-500')}>
        {branch?.name || 'No branch'}
      </span>
    </button>
  );
}

export default RepoBranchSelector;
