/**
import { Check, Database, File, Network, Regex } from 'lucide-react';

 * Destructive Command Patterns
 *
 * Comprehensive list of dangerous command patterns that require special handling.
 * These patterns are used by the command interceptor to prevent accidental data loss.
 *
 * @module destructive-patterns
 */

/**
 * Risk levels for commands
 */
export const RiskLevel = {
  /** Commands that should show a warning but are generally safe */
  WARNING: 'warning',
  /** Commands that can cause significant damage if misused */
  DANGEROUS: 'dangerous',
  /** Commands that can cause catastrophic data loss */
  CRITICAL: 'critical'
} as const;

export type RiskLevel = typeof RiskLevel[keyof typeof RiskLevel];

/**
 * Categories of destructive operations
 */
export const DestructiveCategory = {
  FILE_DELETION: 'file_deletion',
  DATABASE: 'database',
  GIT_FORCE: 'git_force',
  SYSTEM: 'system',
  NETWORK: 'network',
  PROCESS: 'process',
  PERMISSIONS: 'permissions',
  DISK: 'disk'
} as const;

export type DestructiveCategory = typeof DestructiveCategory[keyof typeof DestructiveCategory];

/**
 * A destructive command pattern
 */
export interface DestructivePattern {
  /** Pattern ID for reference */
  id: string;
  /** Human-readable name */
  name: string;
  /** Regex pattern to match the command */
  pattern: RegExp;
  /** Risk level */
  riskLevel: RiskLevel;
  /** Category */
  category: DestructiveCategory;
  /** Description of the danger */
  description: string;
  /** Suggested safe alternative (if any) */
  safeAlternative?: string;
  /** Additional context patterns that increase risk */
  contextPatterns?: RegExp[];
  /** Whether this command requires explicit confirmation */
  requiresConfirmation: boolean;
}

/**
 * Whitelist entry for safe command variants
 */
export interface WhitelistEntry {
  /** Pattern that is safe to execute */
  pattern: RegExp;
  /** Description of why it's safe */
  reason: string;
  /** Category it belongs to */
  category: DestructiveCategory;
}

/**
 * File deletion patterns
 */
const FILE_DELETION_PATTERNS: DestructivePattern[] = [
  {
    id: 'rm-rf-root',
    name: 'Delete root directory',
    pattern: /^\s*rm\s+(-[rf]+\s+|--recursive\s+|--force\s+)*\s*(\/|~\/?)(\s|$)/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Attempts to delete root or home directory',
    requiresConfirmation: true
  },
  {
    id: 'rm-rf-all',
    name: 'Recursive force delete',
    pattern: /^\s*rm\s+(-[rf]+|-r\s+-f|-f\s+-r|--recursive\s+--force|--force\s+--recursive)\s+/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Recursively deletes files without confirmation',
    safeAlternative: 'Use rm -i for interactive deletion or trash command',
    requiresConfirmation: true
  },
  {
    id: 'rm-important-dirs',
    name: 'Delete important directories',
    pattern: /^\s*rm\s+.*\s*(\/etc|\/var|\/usr|\/bin|\/sbin|\/boot|\/lib|\/opt|node_modules|\.git)\/?(\s|$)/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Deletes critical system or project directories',
    requiresConfirmation: true
  },
  {
    id: 'rm-wildcard',
    name: 'Delete with wildcards',
    pattern: /^\s*rm\s+(-[rf]+\s+)*[^-\s]*\*[^-\s]*(\s|$)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Deletes multiple files using wildcards',
    safeAlternative: 'List files first with ls to verify selection',
    requiresConfirmation: true
  },
  {
    id: 'find-delete',
    name: 'Find and delete',
    pattern: /^\s*find\s+.*-delete/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Uses find command to delete files',
    safeAlternative: 'Run find without -delete first to verify selection',
    requiresConfirmation: true
  },
  {
    id: 'find-exec-rm',
    name: 'Find with exec rm',
    pattern: /^\s*find\s+.*-exec\s+rm\s+/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Uses find with exec to delete files',
    safeAlternative: 'Run find without -exec first to verify selection',
    requiresConfirmation: true
  },
  {
    id: 'shred',
    name: 'Secure file deletion',
    pattern: /^\s*shred\s+/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Securely deletes files making recovery impossible',
    requiresConfirmation: true
  },
  {
    id: 'unlink',
    name: 'Unlink files or directories',
    pattern: /^\s*unlink\s+/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.FILE_DELETION,
    description: 'Removes files or directory entries',
    requiresConfirmation: true
  }
];

/**
 * Database operation patterns
 */
const DATABASE_PATTERNS: DestructivePattern[] = [
  {
    id: 'drop-database',
    name: 'Drop database',
    pattern: /^\s*(mysql|psql|sqlite3?|mongo).*DROP\s+DATABASE/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.DATABASE,
    description: 'Permanently deletes an entire database',
    requiresConfirmation: true
  },
  {
    id: 'drop-table',
    name: 'Drop table',
    pattern: /^\s*(mysql|psql|sqlite3?).*DROP\s+TABLE/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.DATABASE,
    description: 'Permanently deletes a database table',
    requiresConfirmation: true
  },
  {
    id: 'truncate-table',
    name: 'Truncate table',
    pattern: /^\s*(mysql|psql|sqlite3?).*TRUNCATE(\s+TABLE)?/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.DATABASE,
    description: 'Removes all rows from a table',
    safeAlternative: 'Use DELETE with WHERE clause for selective deletion',
    requiresConfirmation: true
  },
  {
    id: 'delete-all',
    name: 'Delete all records',
    pattern: /^\s*(mysql|psql|sqlite3?).*DELETE\s+FROM\s+(?!.*WHERE)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.DATABASE,
    description: 'Deletes all records from a table without WHERE clause',
    safeAlternative: 'Add WHERE clause to limit deletion scope',
    requiresConfirmation: true
  },
  {
    id: 'update-all',
    name: 'Update all records',
    pattern: /^\s*(mysql|psql|sqlite3?).*UPDATE\s+.*SET\s+(?!.*WHERE)/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.DATABASE,
    description: 'Updates all records in a table without WHERE clause',
    safeAlternative: 'Add WHERE clause to limit update scope',
    requiresConfirmation: true
  },
  {
    id: 'db-restore',
    name: 'Database restore',
    pattern: /^\s*(mysql|psql|sqlite3?|mongorestore)\s+.*<\s*.*\.(sql|dump)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.DATABASE,
    description: 'Restores database which may overwrite existing data',
    requiresConfirmation: true
  }
];

/**
 * Git force operation patterns
 */
const GIT_FORCE_PATTERNS: DestructivePattern[] = [
  {
    id: 'git-push-force',
    name: 'Force push',
    pattern: /^\s*git\s+push\s+(--force|-f|--force-with-lease)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Force pushes changes, potentially overwriting remote history',
    safeAlternative: 'Use --force-with-lease for safer force push',
    contextPatterns: [/(main|master|production|prod|release)/i],
    requiresConfirmation: true
  },
  {
    id: 'git-reset-hard',
    name: 'Hard reset',
    pattern: /^\s*git\s+reset\s+--hard/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Discards all uncommitted changes permanently',
    safeAlternative: 'Use git stash to preserve changes',
    requiresConfirmation: true
  },
  {
    id: 'git-clean',
    name: 'Clean untracked files',
    pattern: /^\s*git\s+clean\s+(-[fdx]+|--force)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Removes untracked files permanently',
    safeAlternative: 'Run git clean -n first to preview files',
    requiresConfirmation: true
  },
  {
    id: 'git-branch-delete-force',
    name: 'Force delete branch',
    pattern: /^\s*git\s+branch\s+(-D|--delete\s+--force)/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Force deletes a branch even if not merged',
    requiresConfirmation: true
  },
  {
    id: 'git-reflog-expire',
    name: 'Expire reflog',
    pattern: /^\s*git\s+reflog\s+expire/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Removes reflog entries making recovery difficult',
    requiresConfirmation: true
  },
  {
    id: 'git-filter-branch',
    name: 'Filter branch history',
    pattern: /^\s*git\s+filter-branch/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Rewrites git history, potentially causing data loss',
    safeAlternative: 'Use git filter-repo (newer, safer alternative)',
    requiresConfirmation: true
  },
  {
    id: 'git-rebase-interactive',
    name: 'Interactive rebase',
    pattern: /^\s*git\s+rebase\s+-i/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.GIT_FORCE,
    description: 'Rewrites commit history interactively',
    requiresConfirmation: true
  }
];

/**
 * System operation patterns
 */
const SYSTEM_PATTERNS: DestructivePattern[] = [
  {
    id: 'mkfs',
    name: 'Format filesystem',
    pattern: /^\s*mkfs/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.SYSTEM,
    description: 'Formats a disk or partition, destroying all data',
    requiresConfirmation: true
  },
  {
    id: 'dd-disk',
    name: 'Direct disk write',
    pattern: /^\s*dd\s+.*of=\/(dev|disk)/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.SYSTEM,
    description: 'Directly writes to disk device, can destroy data',
    requiresConfirmation: true
  },
  {
    id: 'fdisk',
    name: 'Partition disk',
    pattern: /^\s*fdisk\s+/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.SYSTEM,
    description: 'Modifies disk partitions',
    requiresConfirmation: true
  },
  {
    id: 'parted',
    name: 'Partition editor',
    pattern: /^\s*parted\s+/i,
    riskLevel: RiskLevel.CRITICAL,
    category: DestructiveCategory.SYSTEM,
    description: 'Modifies disk partitions',
    requiresConfirmation: true
  },
  {
    id: 'shutdown',
    name: 'System shutdown',
    pattern: /^\s*(shutdown|poweroff|halt|reboot)\s+/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.SYSTEM,
    description: 'Shuts down or reboots the system',
    requiresConfirmation: true
  },
  {
    id: 'kill-all',
    name: 'Kill all processes',
    pattern: /^\s*killall\s+/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.PROCESS,
    description: 'Kills all processes matching a name',
    requiresConfirmation: true
  },
  {
    id: 'kill-force',
    name: 'Force kill process',
    pattern: /^\s*kill\s+(-9|--signal\s+KILL)/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.PROCESS,
    description: 'Forcefully terminates a process',
    requiresConfirmation: true
  },
  {
    id: 'chmod-recursive',
    name: 'Recursive permission change',
    pattern: /^\s*chmod\s+(-R|--recursive)\s+777/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.PERMISSIONS,
    description: 'Makes files world-writable recursively (security risk)',
    safeAlternative: 'Use specific permissions for files and directories',
    requiresConfirmation: true
  },
  {
    id: 'chown-recursive',
    name: 'Recursive ownership change',
    pattern: /^\s*chown\s+(-R|--recursive)/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.PERMISSIONS,
    description: 'Changes file ownership recursively',
    requiresConfirmation: true
  }
];

/**
 * Network and disk patterns
 */
const NETWORK_DISK_PATTERNS: DestructivePattern[] = [
  {
    id: 'iptables-flush',
    name: 'Flush firewall rules',
    pattern: /^\s*iptables\s+(-F|--flush)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.NETWORK,
    description: 'Removes all firewall rules (security risk)',
    requiresConfirmation: true
  },
  {
    id: 'ip-route-delete',
    name: 'Delete network routes',
    pattern: /^\s*ip\s+route\s+del(ete)?/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.NETWORK,
    description: 'Removes network routes',
    requiresConfirmation: true
  },
  {
    id: 'umount-force',
    name: 'Force unmount',
    pattern: /^\s*umount\s+(-f|--force)/i,
    riskLevel: RiskLevel.DANGEROUS,
    category: DestructiveCategory.DISK,
    description: 'Force unmounts filesystem (can cause data loss)',
    requiresConfirmation: true
  },
  {
    id: 'npm-uninstall-all',
    name: 'Uninstall all npm packages',
    pattern: /^\s*npm\s+uninstall\s+.*\*/i,
    riskLevel: RiskLevel.WARNING,
    category: DestructiveCategory.SYSTEM,
    description: 'Uninstalls multiple npm packages',
    requiresConfirmation: true
  }
];

/**
 * All destructive patterns combined
 */
export const DESTRUCTIVE_PATTERNS: DestructivePattern[] = [
  ...FILE_DELETION_PATTERNS,
  ...DATABASE_PATTERNS,
  ...GIT_FORCE_PATTERNS,
  ...SYSTEM_PATTERNS,
  ...NETWORK_DISK_PATTERNS
];

/**
 * Whitelist for safe command variants
 */
export const WHITELIST: WhitelistEntry[] = [
  {
    pattern: /^\s*rm\s+(-i|--interactive)/i,
    reason: 'Interactive mode prompts before each deletion',
    category: DestructiveCategory.FILE_DELETION
  },
  {
    pattern: /^\s*git\s+clean\s+-n/i,
    reason: 'Dry-run mode only shows what would be deleted',
    category: DestructiveCategory.GIT_FORCE
  },
  {
    pattern: /^\s*find\s+.*-print/i,
    reason: 'Only prints files, does not modify',
    category: DestructiveCategory.FILE_DELETION
  },
  {
    pattern: /^\s*git\s+push\s+.*--dry-run/i,
    reason: 'Dry-run mode does not actually push',
    category: DestructiveCategory.GIT_FORCE
  },
  {
    pattern: /^\s*chmod\s+[0-7]{3}\s+[^\s]+$/i,
    reason: 'Non-recursive chmod on single file',
    category: DestructiveCategory.PERMISSIONS
  },
  {
    pattern: /^\s*kill\s+-15/i,
    reason: 'SIGTERM allows graceful shutdown',
    category: DestructiveCategory.PROCESS
  }
];

/**
 * Check if a command matches a whitelisted safe pattern
 */
export function isWhitelisted(command: string): WhitelistEntry | null {
  for (const entry of WHITELIST) {
    if (entry.pattern.test(command)) {
      return entry;
    }
  }
  return null;
}

/**
 * Find all destructive patterns matching a command
 */
export function findDestructivePatterns(command: string): DestructivePattern[] {
  // First check if it's whitelisted
  if (isWhitelisted(command)) {
    return [];
  }

  const matches: DestructivePattern[] = [];

  for (const pattern of DESTRUCTIVE_PATTERNS) {
    if (pattern.pattern.test(command)) {
      // Check if there are context patterns that increase risk
      let contextMatch = false;
      if (pattern.contextPatterns) {
        for (const contextPattern of pattern.contextPatterns) {
          if (contextPattern.test(command)) {
            contextMatch = true;
            break;
          }
        }
      }

      matches.push({
        ...pattern,
        // Upgrade risk level if context patterns match
        riskLevel: contextMatch && pattern.riskLevel === RiskLevel.DANGEROUS
          ? RiskLevel.CRITICAL
          : pattern.riskLevel
      });
    }
  }

  return matches;
}

/**
 * Get the highest risk level from a list of patterns
 */
export function getHighestRiskLevel(patterns: DestructivePattern[]): RiskLevel | null {
  if (patterns.length === 0) return null;

  const riskOrder = [RiskLevel.WARNING, RiskLevel.DANGEROUS, RiskLevel.CRITICAL];
  let highest: RiskLevel = RiskLevel.WARNING;

  for (const pattern of patterns) {
    if (riskOrder.indexOf(pattern.riskLevel) > riskOrder.indexOf(highest)) {
      highest = pattern.riskLevel;
    }
  }

  return highest;
}

/**
 * Get all patterns by category
 */
export function getPatternsByCategory(category: DestructiveCategory): DestructivePattern[] {
  return DESTRUCTIVE_PATTERNS.filter(p => p.category === category);
}

/**
 * Get all patterns by risk level
 */
export function getPatternsByRiskLevel(riskLevel: RiskLevel): DestructivePattern[] {
  return DESTRUCTIVE_PATTERNS.filter(p => p.riskLevel === riskLevel);
}

/**
 * Get pattern statistics
 */
export function getPatternStats() {
  const byCategory: Record<DestructiveCategory, number> = {} as any;
  const byRiskLevel: Record<RiskLevel, number> = {} as any;

  for (const pattern of DESTRUCTIVE_PATTERNS) {
    byCategory[pattern.category] = (byCategory[pattern.category] || 0) + 1;
    byRiskLevel[pattern.riskLevel] = (byRiskLevel[pattern.riskLevel] || 0) + 1;
  }

  return {
    total: DESTRUCTIVE_PATTERNS.length,
    byCategory,
    byRiskLevel,
    whitelistEntries: WHITELIST.length
  };
}
