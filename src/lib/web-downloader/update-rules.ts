/**
 * Update Rules - Continuous update system for unified assets
 *
 * Defines rules for automatic asset extraction, NCO sync, and quality maintenance.
 */

import type {
  ExtractedAsset,
  UnifiedRegistryEntry,
  AssetCategory,
} from './types/unified-asset';
import { getUnifiedSystem } from './unified-system';
import { getNCOSkillBridge } from './nco-skill-bridge';

import { systemLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export interface UpdateRule {
  id: string;
  name: string;
  description: string;
  trigger: RuleTrigger;
  conditions: RuleCondition[];
  actions: RuleAction[];
  enabled: boolean;
  priority: number;
}

export type RuleTrigger =
  | 'download_complete'
  | 'asset_registered'
  | 'asset_updated'
  | 'quality_change'
  | 'scheduled'
  | 'manual';

export interface RuleCondition {
  type: 'quality_threshold' | 'confidence_threshold' | 'asset_count' |
        'time_since_sync' | 'duplicate_detected' | 'category_match';
  operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte' | 'in';
  value: number | string | string[];
}

export interface RuleAction {
  type: 'extract_assets' | 'register_skill' | 'sync_nco' | 'deduplicate' |
        'recalculate_quality' | 'archive' | 'notify';
  params?: Record<string, unknown>;
}

export interface UpdateRulesConfig {
  onDownloadComplete: boolean;
  onAssetChange: boolean;
  autoSync: boolean;
  syncInterval: number;           // ms, 0 = disabled
  deduplication: boolean;
  qualityThreshold: number;       // 0-100
  confidenceThreshold: number;    // 0-1
  maxAssetsPerSource: number;
  archiveOldAssets: boolean;
  archiveAfterDays: number;
}

export interface UpdateEvent {
  type: RuleTrigger;
  timestamp: number;
  data?: Record<string, unknown>;
  results?: UpdateResult[];
}

export interface UpdateResult {
  ruleId: string;
  success: boolean;
  actionsExecuted: string[];
  errors?: string[];
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: UpdateRulesConfig = {
  onDownloadComplete: true,
  onAssetChange: true,
  autoSync: true,
  syncInterval: 3600000,       // 1 hour
  deduplication: true,
  qualityThreshold: 60,
  confidenceThreshold: 0.6,
  maxAssetsPerSource: 100,
  archiveOldAssets: false,
  archiveAfterDays: 90,
};

// ============================================================================
// Default Rules
// ============================================================================

const DEFAULT_RULES: UpdateRule[] = [
  {
    id: 'auto-extract-on-download',
    name: 'Auto Extract on Download',
    description: 'Automatically extract assets when a download completes',
    trigger: 'download_complete',
    conditions: [],
    actions: [
      { type: 'extract_assets' },
      { type: 'deduplicate' },
    ],
    enabled: true,
    priority: 100,
  },
  {
    id: 'register-high-quality-skills',
    name: 'Register High Quality Skills',
    description: 'Register assets with quality >= 70 as NCO skills',
    trigger: 'asset_registered',
    conditions: [
      { type: 'quality_threshold', operator: 'gte', value: 70 },
      { type: 'confidence_threshold', operator: 'gte', value: 0.7 },
    ],
    actions: [
      { type: 'register_skill' },
    ],
    enabled: true,
    priority: 90,
  },
  {
    id: 'sync-nco-hourly',
    name: 'Sync NCO Hourly',
    description: 'Sync registered skills to NCO every hour',
    trigger: 'scheduled',
    conditions: [
      { type: 'time_since_sync', operator: 'gte', value: 3600000 },
    ],
    actions: [
      { type: 'sync_nco' },
    ],
    enabled: true,
    priority: 50,
  },
  {
    id: 'deduplicate-on-register',
    name: 'Deduplicate on Register',
    description: 'Remove duplicate assets when new ones are registered',
    trigger: 'asset_registered',
    conditions: [
      { type: 'duplicate_detected', operator: 'eq', value: 1 },
    ],
    actions: [
      { type: 'deduplicate' },
    ],
    enabled: true,
    priority: 80,
  },
  {
    id: 'recalculate-quality-on-update',
    name: 'Recalculate Quality on Update',
    description: 'Recalculate quality scores when assets are updated',
    trigger: 'asset_updated',
    conditions: [],
    actions: [
      { type: 'recalculate_quality' },
    ],
    enabled: true,
    priority: 70,
  },
];

// ============================================================================
// Update Rules Engine
// ============================================================================

export class UpdateRulesEngine {
  private config: UpdateRulesConfig;
  private rules: Map<string, UpdateRule> = new Map();
  private eventLog: UpdateEvent[] = [];
  private lastSyncTime: number = 0;
  private syncIntervalId: NodeJS.Timeout | null = null;

  constructor(config: Partial<UpdateRulesConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.loadDefaultRules();
    this.startScheduler();
  }

  /**
   * Handle a trigger event
   */
  async handleTrigger(
    trigger: RuleTrigger,
    data?: Record<string, unknown>
  ): Promise<UpdateResult[]> {
    const event: UpdateEvent = {
      type: trigger,
      timestamp: Date.now(),
      data,
      results: [],
    };

    // Get applicable rules sorted by priority
    const applicableRules = this.getApplicableRules(trigger);

    for (const rule of applicableRules) {
      if (!this.checkConditions(rule.conditions, data)) {
        continue;
      }

      const result = await this.executeActions(rule, data);
      event.results!.push(result);
    }

    this.eventLog.push(event);
    this.pruneEventLog();

    return event.results!;
  }

  /**
   * Add a custom rule
   */
  addRule(rule: UpdateRule): void {
    this.rules.set(rule.id, rule);
  }

  /**
   * Remove a rule
   */
  removeRule(ruleId: string): boolean {
    return this.rules.delete(ruleId);
  }

  /**
   * Enable/disable a rule
   */
  setRuleEnabled(ruleId: string, enabled: boolean): boolean {
    const rule = this.rules.get(ruleId);
    if (rule) {
      rule.enabled = enabled;
      return true;
    }
    return false;
  }

  /**
   * Get all rules
   */
  getRules(): UpdateRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Get event history
   */
  getEventLog(limit: number = 50): UpdateEvent[] {
    return this.eventLog.slice(-limit);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<UpdateRulesConfig>): void {
    this.config = { ...this.config, ...config };
    this.restartScheduler();
  }

  /**
   * Get current configuration
   */
  getConfig(): UpdateRulesConfig {
    return { ...this.config };
  }

  /**
   * Force sync now
   */
  async forceSync(): Promise<UpdateResult[]> {
    return this.handleTrigger('manual', { action: 'sync' });
  }

  /**
   * Stop the engine
   */
  stop(): void {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private loadDefaultRules(): void {
    for (const rule of DEFAULT_RULES) {
      this.rules.set(rule.id, rule);
    }
  }

  private startScheduler(): void {
    if (this.config.syncInterval > 0 && this.config.autoSync) {
      this.syncIntervalId = setInterval(() => {
        this.handleTrigger('scheduled');
      }, this.config.syncInterval);
    }
  }

  private restartScheduler(): void {
    this.stop();
    this.startScheduler();
  }

  private getApplicableRules(trigger: RuleTrigger): UpdateRule[] {
    return Array.from(this.rules.values())
      .filter(rule => rule.enabled && rule.trigger === trigger)
      .sort((a, b) => b.priority - a.priority);
  }

  private checkConditions(
    conditions: RuleCondition[],
    data?: Record<string, unknown>
  ): boolean {
    if (conditions.length === 0) return true;

    for (const condition of conditions) {
      if (!this.evaluateCondition(condition, data)) {
        return false;
      }
    }

    return true;
  }

  private evaluateCondition(
    condition: RuleCondition,
    data?: Record<string, unknown>
  ): boolean {
    const { type, operator, value } = condition;

    switch (type) {
      case 'quality_threshold': {
        const quality = (data?.quality as number) ?? 0;
        return this.compare(quality, operator, value as number);
      }
      case 'confidence_threshold': {
        const confidence = (data?.confidence as number) ?? 0;
        return this.compare(confidence, operator, value as number);
      }
      case 'asset_count': {
        const system = getUnifiedSystem();
        const count = system.getStatistics().totalAssets;
        return this.compare(count, operator, value as number);
      }
      case 'time_since_sync': {
        const elapsed = Date.now() - this.lastSyncTime;
        return this.compare(elapsed, operator, value as number);
      }
      case 'duplicate_detected': {
        return (data?.isDuplicate as boolean) === (value === 1);
      }
      case 'category_match': {
        const category = data?.category as string;
        const categories = value as string[];
        return operator === 'in' ? categories.includes(category) : !categories.includes(category);
      }
      default:
        return true;
    }
  }

  private compare(
    a: number,
    operator: RuleCondition['operator'],
    b: number
  ): boolean {
    switch (operator) {
      case 'gt': return a > b;
      case 'lt': return a < b;
      case 'eq': return a === b;
      case 'gte': return a >= b;
      case 'lte': return a <= b;
      default: return false;
    }
  }

  private async executeActions(
    rule: UpdateRule,
    data?: Record<string, unknown>
  ): Promise<UpdateResult> {
    const result: UpdateResult = {
      ruleId: rule.id,
      success: true,
      actionsExecuted: [],
      errors: [],
    };

    for (const action of rule.actions) {
      try {
        await this.executeAction(action, data);
        result.actionsExecuted.push(action.type);
      } catch (error) {
        result.success = false;
        result.errors!.push(`${action.type}: ${error}`);
      }
    }

    return result;
  }

  private async executeAction(
    action: RuleAction,
    data?: Record<string, unknown>
  ): Promise<void> {
    const system = getUnifiedSystem();
    const bridge = getNCOSkillBridge();

    switch (action.type) {
      case 'extract_assets':
        // Extraction is handled by the unified system
        systemLogger.info('[UpdateRules] Extract assets triggered');
        break;

      case 'register_skill': {
        const asset = data?.asset as ExtractedAsset | undefined;
        if (asset) {
          await bridge.registerAsSkill(asset);
        }
        break;
      }

      case 'sync_nco':
        await bridge.syncToNCO();
        this.lastSyncTime = Date.now();
        break;

      case 'deduplicate':
        this.deduplicateAssets();
        break;

      case 'recalculate_quality':
        // Quality recalculation is done during extraction
        systemLogger.info('[UpdateRules] Quality recalculation triggered');
        break;

      case 'archive':
        this.archiveOldAssets();
        break;

      case 'notify':
        systemLogger.info('[UpdateRules] Notification:', action.params);
        break;
    }
  }

  private deduplicateAssets(): void {
    const system = getUnifiedSystem();
    const entries = system.search({});
    const seen = new Map<string, UnifiedRegistryEntry>();
    const duplicates: string[] = [];

    for (const entry of entries) {
      const hash = entry.asset.source.structureHash;
      if (hash) {
        const existing = seen.get(hash);
        if (existing) {
          // Keep the higher quality one
          if (entry.asset.learning.qualityScore.overall >
              existing.asset.learning.qualityScore.overall) {
            duplicates.push(existing.asset.id);
            seen.set(hash, entry);
          } else {
            duplicates.push(entry.asset.id);
          }
        } else {
          seen.set(hash, entry);
        }
      }
    }

    // Remove duplicates
    for (const id of duplicates) {
      system.deleteAsset(id);
    }

    if (duplicates.length > 0) {
      systemLogger.info(`[UpdateRules] Removed ${duplicates.length} duplicate assets`);
    }
  }

  private archiveOldAssets(): void {
    if (!this.config.archiveOldAssets) return;

    const system = getUnifiedSystem();
    const cutoffDate = Date.now() - (this.config.archiveAfterDays * 24 * 60 * 60 * 1000);

    const oldEntries = system.search({
      dateRange: { from: 0, to: cutoffDate },
    });

    let archived = 0;
    for (const entry of oldEntries) {
      // Only archive low-usage assets
      if (entry.usage.totalUsages < 5) {
        system.deleteAsset(entry.asset.id);
        archived++;
      }
    }

    if (archived > 0) {
      systemLogger.info(`[UpdateRules] Archived ${archived} old assets`);
    }
  }

  private pruneEventLog(): void {
    const maxEvents = 1000;
    if (this.eventLog.length > maxEvents) {
      this.eventLog = this.eventLog.slice(-maxEvents);
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let engineInstance: UpdateRulesEngine | null = null;

export function getUpdateRulesEngine(config?: Partial<UpdateRulesConfig>): UpdateRulesEngine {
  if (!engineInstance) {
    engineInstance = new UpdateRulesEngine(config);
  }
  return engineInstance;
}

// ============================================================================
// Convenience Functions
// ============================================================================

export async function onDownloadComplete(
  taskId: string,
  url: string
): Promise<UpdateResult[]> {
  const engine = getUpdateRulesEngine();
  return engine.handleTrigger('download_complete', { taskId, url });
}

export async function onAssetRegistered(asset: ExtractedAsset): Promise<UpdateResult[]> {
  const engine = getUpdateRulesEngine();
  return engine.handleTrigger('asset_registered', {
    asset,
    quality: asset.learning.qualityScore.overall,
    confidence: asset.learning.confidence,
    category: asset.category,
  });
}

export async function onAssetUpdated(asset: ExtractedAsset): Promise<UpdateResult[]> {
  const engine = getUpdateRulesEngine();
  return engine.handleTrigger('asset_updated', { asset });
}

export default UpdateRulesEngine;
