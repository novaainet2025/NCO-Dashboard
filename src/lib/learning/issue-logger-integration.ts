/**
import { Check } from 'lucide-react';

 * NCO Learning System - Issue Logger Integration
 *
 * Integrates the learning system with the existing Issue Logger
 * to automatically collect issue data for pattern analysis.
 *
 * @module learning/issue-logger-integration
 * @version 1.0.0
 */

import { issueLogger, getIssueLogger } from '../issue-logger';
import type { CreateIssueRequest } from '@/types/issue';
import { getDataCollector } from './data-collector';
import type { IssueData } from './types/records';
import type { AIProvider } from './types';

import { aiLogger } from '../logger';
/**
 * Integration configuration
 */
export interface IssueLoggerIntegrationConfig {
  /** Enable automatic issue collection */
  enabled: boolean;
  /** Log integration events to console */
  debug: boolean;
  /** Only collect issues with these severities */
  severityFilter: Array<'low' | 'medium' | 'high' | 'critical'> | null;
  /** Only collect issues with these categories */
  categoryFilter: string[] | null;
}

const DEFAULT_CONFIG: IssueLoggerIntegrationConfig = {
  enabled: true,
  debug: false,
  severityFilter: null,  // All severities
  categoryFilter: null,  // All categories
};

/**
 * Issue Logger Integration class
 *
 * Listens to issue creation events and forwards them to the learning system.
 */
class IssueLoggerIntegration {
  private config: IssueLoggerIntegrationConfig;
  private unsubscribe: (() => void) | null = null;
  private initialized = false;

  constructor(config: Partial<IssueLoggerIntegrationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<IssueLoggerIntegrationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Initialize the integration
   */
  initialize(): void {
    if (this.initialized) {
      if (this.config.debug) {
        aiLogger.info('[LearningIntegration] Already initialized');
      }
      return;
    }

    if (!this.config.enabled) {
      if (this.config.debug) {
        aiLogger.info('[LearningIntegration] Disabled by configuration');
      }
      return;
    }

    // Subscribe to issue creation events
    this.unsubscribe = getIssueLogger().addListener(this.handleIssueCreated.bind(this));
    this.initialized = true;

    if (this.config.debug) {
      aiLogger.info('[LearningIntegration] Initialized - listening for issues');
    }
  }

  /**
   * Dispose the integration
   */
  dispose(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.initialized = false;

    if (this.config.debug) {
      aiLogger.info('[LearningIntegration] Disposed');
    }
  }

  /**
   * Handle issue creation event
   */
  private async handleIssueCreated(issue: CreateIssueRequest): Promise<void> {
    try {
      // Apply severity filter
      if (
        this.config.severityFilter &&
        issue.severity &&
        !this.config.severityFilter.includes(issue.severity)
      ) {
        if (this.config.debug) {
          aiLogger.info('[LearningIntegration] Skipping issue - severity filter:', issue.severity);
        }
        return;
      }

      // Apply category filter
      if (
        this.config.categoryFilter &&
        issue.category &&
        !this.config.categoryFilter.includes(issue.category)
      ) {
        if (this.config.debug) {
          aiLogger.info('[LearningIntegration] Skipping issue - category filter:', issue.category);
        }
        return;
      }

      // Convert to learning system format
      const issueData = this.convertToIssueData(issue);

      // Collect via DataCollector
      const collector = getDataCollector();
      await collector.collectIssue(issueData);

      if (this.config.debug) {
        aiLogger.info('[LearningIntegration] Issue collected:', issue.title);
      }
    } catch (error) {
      // Don't let collection errors affect the main flow
      if (this.config.debug) {
        aiLogger.error('[LearningIntegration] Failed to collect issue:', error);
      }
    }
  }

  /**
   * Convert CreateIssueRequest to IssueData
   */
  private convertToIssueData(issue: CreateIssueRequest): IssueData {
    // Generate a temporary ID (the real ID is assigned by the API)
    const tempId = `issue_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Parse affected components
    let affectedComponents: string[] = [];
    if (issue.affected_components) {
      if (typeof issue.affected_components === 'string') {
        affectedComponents = issue.affected_components.split(',').map((s) => s.trim());
      } else if (Array.isArray(issue.affected_components)) {
        affectedComponents = issue.affected_components;
      }
    }

    return {
      issueId: tempId,
      title: issue.title,
      description: issue.description,
      severity: issue.severity || 'medium',
      category: issue.category || 'general',
      errorMessage: issue.error_message,
      affectedComponents,
      reporter: issue.reporter,
      assignedAi: issue.assigned_ai,
      createdAt: new Date(),
    };
  }

  /**
   * Check if integration is active
   */
  isActive(): boolean {
    return this.initialized && this.config.enabled;
  }
}

// Singleton instance
let integrationInstance: IssueLoggerIntegration | null = null;

/**
 * Get the IssueLoggerIntegration singleton instance
 */
export function getIssueLoggerIntegration(): IssueLoggerIntegration {
  if (!integrationInstance) {
    integrationInstance = new IssueLoggerIntegration();
  }
  return integrationInstance;
}

/**
 * Initialize the Issue Logger integration
 */
export function initIssueLoggerIntegration(
  config?: Partial<IssueLoggerIntegrationConfig>
): void {
  const integration = getIssueLoggerIntegration();
  if (config) {
    integration.updateConfig(config);
  }
  integration.initialize();
}

/**
 * Dispose the Issue Logger integration
 */
export function disposeIssueLoggerIntegration(): void {
  if (integrationInstance) {
    integrationInstance.dispose();
  }
}

/**
 * Manually collect an issue (for external callers)
 */
export async function collectIssueForLearning(issue: CreateIssueRequest): Promise<void> {
  const integration = getIssueLoggerIntegration();
  // Access private method through the class
  await (integration as unknown as { handleIssueCreated: (issue: CreateIssueRequest) => Promise<void> })
    .handleIssueCreated(issue);
}

/**
 * Convenience object for integration management
 */
export const issueLoggerLearningIntegration = {
  /**
   * Initialize integration
   */
  init: initIssueLoggerIntegration,

  /**
   * Dispose integration
   */
  dispose: disposeIssueLoggerIntegration,

  /**
   * Check if active
   */
  isActive: () => getIssueLoggerIntegration().isActive(),

  /**
   * Update configuration
   */
  updateConfig: (config: Partial<IssueLoggerIntegrationConfig>) =>
    getIssueLoggerIntegration().updateConfig(config),

  /**
   * Manually collect an issue
   */
  collectIssue: collectIssueForLearning,
};

export default issueLoggerLearningIntegration;
