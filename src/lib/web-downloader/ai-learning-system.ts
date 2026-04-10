/**
import { Check, Component, Download, File, Import, Merge, Replace, Save, User } from 'lucide-react';

 * NCO Web Downloader - AI Learning System
 *
 * Collects learning data, analyzes patterns, and provides intelligent recommendations
 */

import * as fs from 'fs/promises';
import * as path from 'path';

import { systemLogger } from '../logger';
export interface LearningData {
  componentPatterns: ComponentPattern[];
  downloadHistory: DownloadRecord[];
  siteConfigs: SiteConfig[];
  userFeedback: FeedbackRecord[];
  errorPatterns: ErrorPattern[];
}

export interface ComponentPattern {
  id: string;
  type: 'navigation' | 'hero' | 'footer' | 'card' | 'form' | 'modal' | 'custom';
  htmlPattern: string;
  cssClasses: string[];
  attributes: Record<string, string>;
  frequency: number;
  successRate: number;
  lastSeen: Date;
  sites: string[];
}

export interface DownloadRecord {
  id: string;
  url: string;
  timestamp: Date;
  success: boolean;
  duration: number;
  fileSize: number;
  errorType?: string;
  errorMessage?: string;
  config: DownloadConfig;
  metrics: DownloadMetrics;
}

export interface DownloadConfig {
  timeout: number;
  waitForSelector?: string;
  blockResources: string[];
  captureScreenshots: boolean;
  downloadAssets: boolean;
}

export interface DownloadMetrics {
  totalRequests: number;
  failedRequests: number;
  totalBytes: number;
  renderTime: number;
  domContentLoaded: number;
}

export interface SiteConfig {
  domain: string;
  platform?: 'wordpress' | 'shopify' | 'webflow' | 'framer' | 'custom';
  optimalSettings: DownloadConfig;
  successRate: number;
  avgDuration: number;
  downloadCount: number;
  lastDownload: Date;
  notes: string[];
}

export interface FeedbackRecord {
  id: string;
  downloadId: string;
  timestamp: Date;
  rating: 1 | 2 | 3 | 4 | 5;
  issues: string[];
  improvements: string[];
  command?: NaturalLanguageCommand;
}

export interface NaturalLanguageCommand {
  raw: string;
  intent: 'remove' | 'replace' | 'modify' | 'extract' | 'unknown';
  target: string;
  action: string;
  parameters?: Record<string, any>;
}

export interface ErrorPattern {
  type: string;
  message: string;
  frequency: number;
  affectedDomains: string[];
  resolution?: string;
  lastOccurrence: Date;
}

export interface Recommendation {
  type: 'config' | 'timeout' | 'selector' | 'resource' | 'platform';
  confidence: number; // 0-1
  suggestion: string;
  reason: string;
  impact?: 'high' | 'medium' | 'low';
}

export class AILearningSystem {
  private dataPath: string;
  private learningData: LearningData;

  constructor(dataPath: string = '.nco-workspace/web-downloader-learning.json') {
    this.dataPath = dataPath;
    this.learningData = {
      componentPatterns: [],
      downloadHistory: [],
      siteConfigs: [],
      userFeedback: [],
      errorPatterns: [],
    };
  }

  /**
   * Initialize learning system
   */
  async initialize(): Promise<void> {
    try {
      const content = await fs.readFile(this.dataPath, 'utf-8');
      this.learningData = JSON.parse(content, (key, value) => {
        // Revive Date objects
        if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
          return new Date(value);
        }
        return value;
      });
    } catch {
      // File doesn't exist, use empty data
      await this.save();
    }
  }

  /**
   * Save learning data
   */
  async save(): Promise<void> {
    const dir = path.dirname(this.dataPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(this.dataPath, JSON.stringify(this.learningData, null, 2));
  }

  /**
   * Record download attempt
   */
  async recordDownload(record: DownloadRecord): Promise<void> {
    this.learningData.downloadHistory.push(record);

    // Update site config
    await this.updateSiteConfig(record);

    // Record error pattern if failed
    if (!record.success && record.errorType) {
      await this.recordErrorPattern({
        type: record.errorType,
        message: record.errorMessage || '',
        frequency: 1,
        affectedDomains: [new URL(record.url).hostname],
        lastOccurrence: record.timestamp,
      });
    }

    // Limit history size
    if (this.learningData.downloadHistory.length > 1000) {
      this.learningData.downloadHistory = this.learningData.downloadHistory.slice(-1000);
    }

    await this.save();
  }

  /**
   * Update site configuration based on download
   */
  private async updateSiteConfig(record: DownloadRecord): Promise<void> {
    const domain = new URL(record.url).hostname;
    let siteConfig = this.learningData.siteConfigs.find((s) => s.domain === domain);

    if (!siteConfig) {
      siteConfig = {
        domain,
        optimalSettings: record.config,
        successRate: record.success ? 1 : 0,
        avgDuration: record.duration,
        downloadCount: 1,
        lastDownload: record.timestamp,
        notes: [],
      };
      this.learningData.siteConfigs.push(siteConfig);
    } else {
      // Update statistics
      siteConfig.downloadCount++;
      siteConfig.successRate =
        (siteConfig.successRate * (siteConfig.downloadCount - 1) + (record.success ? 1 : 0)) /
        siteConfig.downloadCount;
      siteConfig.avgDuration =
        (siteConfig.avgDuration * (siteConfig.downloadCount - 1) + record.duration) /
        siteConfig.downloadCount;
      siteConfig.lastDownload = record.timestamp;

      // Update optimal settings if this was more successful
      if (record.success && record.duration < siteConfig.avgDuration) {
        siteConfig.optimalSettings = record.config;
      }
    }
  }

  /**
   * Record error pattern
   */
  private async recordErrorPattern(error: ErrorPattern): Promise<void> {
    const existing = this.learningData.errorPatterns.find(
      (e) => e.type === error.type && e.message === error.message
    );

    if (existing) {
      existing.frequency++;
      existing.lastOccurrence = error.lastOccurrence;
      const combinedDomains = [...existing.affectedDomains, ...error.affectedDomains];
      existing.affectedDomains = Array.from(new Set(combinedDomains));
    } else {
      this.learningData.errorPatterns.push(error);
    }
  }

  /**
   * Learn component pattern
   */
  async learnComponentPattern(pattern: ComponentPattern): Promise<void> {
    const existing = this.learningData.componentPatterns.find(
      (p) => p.htmlPattern === pattern.htmlPattern
    );

    if (existing) {
      existing.frequency++;
      existing.lastSeen = pattern.lastSeen;
      const combinedSites = [...existing.sites, ...pattern.sites];
      existing.sites = Array.from(new Set(combinedSites));
    } else {
      this.learningData.componentPatterns.push(pattern);
    }

    await this.save();
  }

  /**
   * Record user feedback
   */
  async recordFeedback(feedback: FeedbackRecord): Promise<void> {
    this.learningData.userFeedback.push(feedback);

    // Process natural language command if present
    if (feedback.command) {
      await this.processNaturalLanguageCommand(feedback.command, feedback.downloadId);
    }

    await this.save();
  }

  /**
   * Parse natural language command
   */
  parseNaturalLanguageCommand(text: string): NaturalLanguageCommand {
    const lowerText = text.toLowerCase().trim();

    // Remove intent patterns
    const removePatterns = [
      /remove (the )?(.+)/i,
      /delete (the )?(.+)/i,
      /get rid of (the )?(.+)/i,
      /hide (the )?(.+)/i,
    ];

    for (const pattern of removePatterns) {
      const match = lowerText.match(pattern);
      if (match) {
        return {
          raw: text,
          intent: 'remove',
          target: match[2],
          action: 'remove',
          parameters: { element: match[2] },
        };
      }
    }

    // Replace intent patterns
    const replacePatterns = [
      /replace (the )?(.+?) with (.+)/i,
      /change (the )?(.+?) to (.+)/i,
      /swap (the )?(.+?) with (.+)/i,
    ];

    for (const pattern of replacePatterns) {
      const match = lowerText.match(pattern);
      if (match) {
        return {
          raw: text,
          intent: 'replace',
          target: match[2],
          action: 'replace',
          parameters: { element: match[2], newValue: match[3] },
        };
      }
    }

    // Modify intent patterns
    const modifyPatterns = [
      /make (the )?(.+?) (.+)/i,
      /set (the )?(.+?) to (.+)/i,
      /update (the )?(.+?) with (.+)/i,
    ];

    for (const pattern of modifyPatterns) {
      const match = lowerText.match(pattern);
      if (match) {
        return {
          raw: text,
          intent: 'modify',
          target: match[2],
          action: 'modify',
          parameters: { element: match[2], modification: match[3] },
        };
      }
    }

    // Extract intent patterns
    const extractPatterns = [/extract (the )?(.+)/i, /get (the )?(.+)/i, /pull out (the )?(.+)/i];

    for (const pattern of extractPatterns) {
      const match = lowerText.match(pattern);
      if (match) {
        return {
          raw: text,
          intent: 'extract',
          target: match[2],
          action: 'extract',
          parameters: { element: match[2] },
        };
      }
    }

    return {
      raw: text,
      intent: 'unknown',
      target: '',
      action: 'unknown',
    };
  }

  /**
   * Process natural language command
   */
  private async processNaturalLanguageCommand(
    command: NaturalLanguageCommand,
    downloadId: string
  ): Promise<void> {
    // This would be implemented by the component that uses this system
    // For now, we just store the command for later analysis
    systemLogger.info(`Processing command for download ${downloadId}:`, command);
  }

  /**
   * Get recommendations for a URL
   */
  async getRecommendations(url: string): Promise<Recommendation[]> {
    const domain = new URL(url).hostname;
    const recommendations: Recommendation[] = [];

    // Check site config
    const siteConfig = this.learningData.siteConfigs.find((s) => s.domain === domain);
    if (siteConfig) {
      if (siteConfig.successRate > 0.8) {
        recommendations.push({
          type: 'config',
          confidence: siteConfig.successRate,
          suggestion: 'Use optimal settings from previous successful downloads',
          reason: `${siteConfig.downloadCount} previous downloads with ${(siteConfig.successRate * 100).toFixed(0)}% success rate`,
          impact: 'high',
        });
      }

      if (siteConfig.avgDuration > 30000) {
        recommendations.push({
          type: 'timeout',
          confidence: 0.9,
          suggestion: `Increase timeout to ${Math.ceil(siteConfig.avgDuration / 1000) + 10} seconds`,
          reason: `Site typically takes ${Math.ceil(siteConfig.avgDuration / 1000)} seconds to load`,
          impact: 'medium',
        });
      }

      if (siteConfig.platform) {
        recommendations.push({
          type: 'platform',
          confidence: 0.95,
          suggestion: `Detected ${siteConfig.platform} platform`,
          reason: 'Apply platform-specific optimizations',
          impact: 'high',
        });
      }
    }

    // Check error patterns
    const domainErrors = this.learningData.errorPatterns.filter((e) =>
      e.affectedDomains.includes(domain)
    );

    for (const error of domainErrors) {
      if (error.resolution) {
        recommendations.push({
          type: 'config',
          confidence: 0.8,
          suggestion: error.resolution,
          reason: `Known issue: ${error.message}`,
          impact: 'high',
        });
      }
    }

    // Check component patterns
    const commonPatterns = this.learningData.componentPatterns
      .filter((p) => p.sites.includes(domain))
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 3);

    if (commonPatterns.length > 0) {
      recommendations.push({
        type: 'selector',
        confidence: 0.7,
        suggestion: 'Common component patterns detected',
        reason: `Found ${commonPatterns.length} recurring patterns on this site`,
        impact: 'low',
      });
    }

    return recommendations.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Analyze download patterns
   */
  async analyzePatterns(): Promise<AnalysisReport> {
    const totalDownloads = this.learningData.downloadHistory.length;
    const successfulDownloads = this.learningData.downloadHistory.filter((d) => d.success).length;
    const overallSuccessRate = totalDownloads > 0 ? successfulDownloads / totalDownloads : 0;

    // Most common errors
    const topErrors = this.learningData.errorPatterns
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 5);

    // Best performing sites
    const topSites = this.learningData.siteConfigs
      .filter((s) => s.downloadCount >= 3)
      .sort((a, b) => b.successRate - a.successRate)
      .slice(0, 10);

    // Most common component patterns
    const topPatterns = this.learningData.componentPatterns
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 10);

    // Average download time
    const avgDownloadTime =
      totalDownloads > 0
        ? this.learningData.downloadHistory.reduce((sum, d) => sum + d.duration, 0) / totalDownloads
        : 0;

    // User satisfaction
    const avgRating =
      this.learningData.userFeedback.length > 0
        ? this.learningData.userFeedback.reduce((sum, f) => sum + f.rating, 0) /
          this.learningData.userFeedback.length
        : 0;

    return {
      totalDownloads,
      successfulDownloads,
      overallSuccessRate,
      avgDownloadTime,
      avgRating,
      topErrors,
      topSites,
      topPatterns,
      insights: this.generateInsights(),
    };
  }

  /**
   * Generate insights from data
   */
  private generateInsights(): string[] {
    const insights: string[] = [];

    // Success rate insights
    const totalDownloads = this.learningData.downloadHistory.length;
    const successfulDownloads = this.learningData.downloadHistory.filter((d) => d.success).length;
    const successRate = totalDownloads > 0 ? successfulDownloads / totalDownloads : 0;

    if (successRate < 0.5) {
      insights.push(
        'Success rate is low. Consider adjusting default timeout and resource blocking settings.'
      );
    } else if (successRate > 0.9) {
      insights.push('High success rate indicates optimal configuration.');
    }

    // Timeout insights
    const timeouts = this.learningData.errorPatterns.filter((e) => e.type === 'timeout');
    if (timeouts.length > 0 && timeouts[0].frequency > 5) {
      insights.push('Frequent timeout errors detected. Consider increasing default timeout value.');
    }

    // Platform insights
    const platformCounts = new Map<string, number>();
    this.learningData.siteConfigs.forEach((s) => {
      if (s.platform) {
        platformCounts.set(s.platform, (platformCounts.get(s.platform) || 0) + 1);
      }
    });

    if (platformCounts.size > 0) {
      const topPlatform = Array.from(platformCounts.entries()).sort((a, b) => b[1] - a[1])[0];
      insights.push(`Most common platform: ${topPlatform[0]} (${topPlatform[1]} sites)`);
    }

    // Component pattern insights
    const totalPatterns = this.learningData.componentPatterns.length;
    if (totalPatterns > 50) {
      insights.push(
        `Learned ${totalPatterns} component patterns. System is building a strong knowledge base.`
      );
    }

    // User feedback insights
    const avgRating =
      this.learningData.userFeedback.length > 0
        ? this.learningData.userFeedback.reduce((sum, f) => sum + f.rating, 0) /
          this.learningData.userFeedback.length
        : 0;

    if (avgRating > 0) {
      if (avgRating >= 4) {
        insights.push(
          `High user satisfaction (${avgRating.toFixed(1)}/5). System is performing well.`
        );
      } else if (avgRating < 3) {
        insights.push(
          `Low user satisfaction (${avgRating.toFixed(1)}/5). Review common issues and feedback.`
        );
      }
    }

    return insights;
  }

  /**
   * Export learning data
   */
  async exportData(outputPath: string): Promise<void> {
    await fs.writeFile(outputPath, JSON.stringify(this.learningData, null, 2));
  }

  /**
   * Import learning data
   */
  async importData(inputPath: string): Promise<void> {
    const content = await fs.readFile(inputPath, 'utf-8');
    const importedData = JSON.parse(content);

    // Merge with existing data
    this.learningData.componentPatterns.push(...(importedData.componentPatterns || []));
    this.learningData.downloadHistory.push(...(importedData.downloadHistory || []));
    this.learningData.siteConfigs.push(...(importedData.siteConfigs || []));
    this.learningData.userFeedback.push(...(importedData.userFeedback || []));
    this.learningData.errorPatterns.push(...(importedData.errorPatterns || []));

    await this.save();
  }

  /**
   * Clear old data
   */
  async cleanupOldData(daysToKeep: number = 90): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    // Clean download history
    this.learningData.downloadHistory = this.learningData.downloadHistory.filter(
      (d) => d.timestamp > cutoffDate
    );

    // Clean user feedback
    this.learningData.userFeedback = this.learningData.userFeedback.filter(
      (f) => f.timestamp > cutoffDate
    );

    // Clean component patterns (keep if seen recently)
    this.learningData.componentPatterns = this.learningData.componentPatterns.filter(
      (p) => p.lastSeen > cutoffDate
    );

    // Clean error patterns (keep if occurred recently)
    this.learningData.errorPatterns = this.learningData.errorPatterns.filter(
      (e) => e.lastOccurrence > cutoffDate
    );

    await this.save();
  }
}

export interface AnalysisReport {
  totalDownloads: number;
  successfulDownloads: number;
  overallSuccessRate: number;
  avgDownloadTime: number;
  avgRating: number;
  topErrors: ErrorPattern[];
  topSites: SiteConfig[];
  topPatterns: ComponentPattern[];
  insights: string[];
}

/**
 * Utility to format analysis report
 */
export function formatAnalysisReport(report: AnalysisReport): string {
  const sections: string[] = [];

  sections.push('=== AI Learning System Analysis ===\n');

  sections.push(`Total Downloads: ${report.totalDownloads}`);
  sections.push(
    `Successful: ${report.successfulDownloads} (${(report.overallSuccessRate * 100).toFixed(1)}%)`
  );
  sections.push(`Avg Download Time: ${(report.avgDownloadTime / 1000).toFixed(1)}s`);
  sections.push(`User Rating: ${report.avgRating.toFixed(1)}/5\n`);

  if (report.topErrors.length > 0) {
    sections.push('Top Errors:');
    report.topErrors.forEach((error, i) => {
      sections.push(`  ${i + 1}. ${error.type}: ${error.message} (${error.frequency}x)`);
    });
    sections.push('');
  }

  if (report.topSites.length > 0) {
    sections.push('Best Performing Sites:');
    report.topSites.forEach((site, i) => {
      sections.push(
        `  ${i + 1}. ${site.domain} (${(site.successRate * 100).toFixed(0)}% success, ${site.downloadCount} downloads)`
      );
    });
    sections.push('');
  }

  if (report.insights.length > 0) {
    sections.push('Insights:');
    report.insights.forEach((insight) => {
      sections.push(`  • ${insight}`);
    });
  }

  return sections.join('\n');
}
