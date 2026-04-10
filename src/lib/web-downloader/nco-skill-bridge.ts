/**
import { Check, Map, Save, Search, Tag, Tags, Type } from 'lucide-react';

 * NCO Skill Bridge - Register unified assets as NCO skills
 *
 * Converts extracted assets to NCO skill format and syncs with the skill registry
 * for AI recognition and context injection.
 */

import type {
  ExtractedAsset,
  AssetType,
  AssetCategory,
  CategoryGroup,
  CATEGORY_GROUP_MAP,
  UnifiedRegistryEntry,
} from './types/unified-asset';

import { systemLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export interface SkillManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  category: CategoryGroup;
  tags: string[];
  triggers: SkillTrigger[];
  context: SkillContext;
  preview?: {
    thumbnail?: string;
    html?: string;
  };
  metadata: SkillMetadata;
}

export interface SkillTrigger {
  type: 'keyword' | 'pattern' | 'category' | 'context';
  value: string;
  weight: number;
}

export interface SkillContext {
  html?: string;
  css?: string;
  reactCode?: string;
  usage: string;
  examples: string[];
}

export interface SkillMetadata {
  sourceUrl?: string;
  sourceDomain?: string;
  extractedAt: number;
  quality: number;
  confidence: number;
  assetType: AssetType;
  assetCategory: AssetCategory;
}

export interface NCOSkillBridgeConfig {
  skillsBasePath: string;
  autoSync: boolean;
  minQualityThreshold: number;
  minConfidenceThreshold: number;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG: NCOSkillBridgeConfig = {
  skillsBasePath: '.nco-workspace/skills/ui-assets',
  autoSync: true,
  minQualityThreshold: 60,
  minConfidenceThreshold: 0.6,
};

const CATEGORY_GROUP_MAP_LOCAL: Record<AssetCategory, CategoryGroup> = {
  // Components
  hero: 'components',
  navigation: 'components',
  footer: 'components',
  features: 'components',
  testimonials: 'components',
  pricing: 'components',
  cta: 'components',
  card: 'components',
  list: 'components',
  gallery: 'components',
  // Styles
  'color-palette': 'styles',
  typography: 'styles',
  spacing: 'styles',
  shadow: 'styles',
  border: 'styles',
  gradient: 'styles',
  // Animations
  transition: 'animations',
  keyframes: 'animations',
  'hover-effect': 'animations',
  'scroll-animation': 'animations',
  entrance: 'animations',
  exit: 'animations',
  attention: 'animations',
  // Layouts
  flexbox: 'layouts',
  grid: 'layouts',
  container: 'layouts',
  responsive: 'layouts',
  section: 'layouts',
  layout: 'layouts',
  // Patterns
  form: 'patterns',
  button: 'patterns',
  input: 'patterns',
  modal: 'patterns',
  dropdown: 'patterns',
  tooltip: 'patterns',
  badge: 'patterns',
  alert: 'patterns',
  avatar: 'patterns',
  progress: 'patterns',
  skeleton: 'patterns',
  accordion: 'patterns',
  tabs: 'patterns',
  // Utilities
  utility: 'utilities',
  other: 'utilities',
  unknown: 'utilities',
};

// ============================================================================
// NCO Skill Bridge Class
// ============================================================================

export class NCOSkillBridge {
  private config: NCOSkillBridgeConfig;
  private registeredSkills: Map<string, SkillManifest> = new Map();
  private syncQueue: Set<string> = new Set();
  private isSyncing = false;

  constructor(config: Partial<NCOSkillBridgeConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.loadRegisteredSkills();
  }

  /**
   * Register an asset as an NCO skill
   */
  async registerAsSkill(asset: ExtractedAsset): Promise<string | null> {
    // Check thresholds
    if (asset.learning.qualityScore.overall < this.config.minQualityThreshold) {
      systemLogger.info(`[NCOSkillBridge] Asset ${asset.id} below quality threshold`);
      return null;
    }

    if (asset.learning.confidence < this.config.minConfidenceThreshold) {
      systemLogger.info(`[NCOSkillBridge] Asset ${asset.id} below confidence threshold`);
      return null;
    }

    // Generate skill manifest
    const manifest = this.generateSkillManifest(asset);
    this.registeredSkills.set(manifest.id, manifest);

    // Add to sync queue
    if (this.config.autoSync) {
      this.syncQueue.add(manifest.id);
      this.triggerSync();
    }

    systemLogger.info(`[NCOSkillBridge] Registered asset ${asset.id} as skill ${manifest.id}`);
    return manifest.id;
  }

  /**
   * Register multiple assets as skills
   */
  async registerBatch(assets: ExtractedAsset[]): Promise<Map<string, string | null>> {
    const results = new Map<string, string | null>();

    for (const asset of assets) {
      const skillId = await this.registerAsSkill(asset);
      results.set(asset.id, skillId);
    }

    return results;
  }

  /**
   * Generate SKILL.md manifest content
   */
  generateSkillManifest(asset: ExtractedAsset): SkillManifest {
    const skillId = this.generateSkillId(asset);
    const categoryGroup = CATEGORY_GROUP_MAP_LOCAL[asset.category] || 'utilities';

    return {
      id: skillId,
      name: asset.name,
      version: '1.0.0',
      description: asset.description || `${asset.type} - ${asset.category}`,
      category: categoryGroup,
      tags: [...asset.metadata.tags, asset.type, asset.category],
      triggers: this.generateTriggers(asset),
      context: {
        html: asset.source.html,
        css: asset.source.css,
        reactCode: asset.source.reactCode,
        usage: this.generateUsageDescription(asset),
        examples: this.generateExamples(asset),
      },
      preview: {
        html: asset.source.html,
      },
      metadata: {
        sourceUrl: asset.learning.sourceInfo.url,
        sourceDomain: asset.learning.sourceInfo.domain,
        extractedAt: asset.extraction.extractedAt,
        quality: asset.learning.qualityScore.overall,
        confidence: asset.learning.confidence,
        assetType: asset.type,
        assetCategory: asset.category,
      },
    };
  }

  /**
   * Generate SKILL.md file content
   */
  generateSkillMarkdown(manifest: SkillManifest): string {
    return `# ${manifest.name}

## Overview
${manifest.description}

**Category**: ${manifest.category}
**Type**: ${manifest.metadata.assetType}
**Quality Score**: ${manifest.metadata.quality}/100
**Confidence**: ${Math.round(manifest.metadata.confidence * 100)}%

## Tags
${manifest.tags.map(t => `- ${t}`).join('\n')}

## Triggers
${manifest.triggers.map(t => `- **${t.type}**: \`${t.value}\` (weight: ${t.weight})`).join('\n')}

## Usage
${manifest.context.usage}

## HTML
\`\`\`html
${manifest.context.html || '(No HTML)'}
\`\`\`

## CSS
\`\`\`css
${manifest.context.css || '(No CSS)'}
\`\`\`

${manifest.context.reactCode ? `## React Component
\`\`\`tsx
${manifest.context.reactCode}
\`\`\`` : ''}

## Examples
${manifest.context.examples.map((ex, i) => `### Example ${i + 1}\n${ex}`).join('\n\n')}

## Metadata
- **Source**: ${manifest.metadata.sourceUrl || 'Unknown'}
- **Domain**: ${manifest.metadata.sourceDomain || 'Unknown'}
- **Extracted At**: ${new Date(manifest.metadata.extractedAt).toISOString()}
- **Skill ID**: ${manifest.id}
`;
  }

  /**
   * Sync registered skills to NCO
   */
  async syncToNCO(): Promise<{ synced: number; failed: number }> {
    if (this.isSyncing) {
      return { synced: 0, failed: 0 };
    }

    this.isSyncing = true;
    let synced = 0;
    let failed = 0;

    try {
      for (const skillId of this.syncQueue) {
        const manifest = this.registeredSkills.get(skillId);
        if (!manifest) continue;

        try {
          await this.syncSkill(manifest);
          synced++;
        } catch (error) {
          systemLogger.error(`[NCOSkillBridge] Failed to sync skill ${skillId}:`, error);
          failed++;
        }
      }

      this.syncQueue.clear();
    } finally {
      this.isSyncing = false;
    }

    systemLogger.info(`[NCOSkillBridge] Synced ${synced} skills, ${failed} failed`);
    return { synced, failed };
  }

  /**
   * Get all registered skills
   */
  getRegisteredSkills(): SkillManifest[] {
    return Array.from(this.registeredSkills.values());
  }

  /**
   * Get skill by ID
   */
  getSkill(skillId: string): SkillManifest | undefined {
    return this.registeredSkills.get(skillId);
  }

  /**
   * Search skills by query
   */
  searchSkills(query: string, limit: number = 10): SkillManifest[] {
    const queryLower = query.toLowerCase();
    const results: { manifest: SkillManifest; score: number }[] = [];

    for (const manifest of this.registeredSkills.values()) {
      let score = 0;

      // Name match
      if (manifest.name.toLowerCase().includes(queryLower)) {
        score += 10;
      }

      // Tag match
      for (const tag of manifest.tags) {
        if (tag.toLowerCase().includes(queryLower)) {
          score += 5;
        }
      }

      // Description match
      if (manifest.description.toLowerCase().includes(queryLower)) {
        score += 3;
      }

      // Trigger match
      for (const trigger of manifest.triggers) {
        if (trigger.value.toLowerCase().includes(queryLower)) {
          score += trigger.weight * 2;
        }
      }

      if (score > 0) {
        results.push({ manifest, score });
      }
    }

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(r => r.manifest);
  }

  /**
   * Find relevant skills for a context
   */
  findRelevantSkills(
    context: { keywords?: string[]; category?: CategoryGroup; tags?: string[] },
    limit: number = 5
  ): SkillManifest[] {
    const scores = new Map<string, number>();

    for (const manifest of this.registeredSkills.values()) {
      let score = 0;

      // Category match
      if (context.category && manifest.category === context.category) {
        score += 10;
      }

      // Tag match
      if (context.tags) {
        for (const tag of context.tags) {
          if (manifest.tags.includes(tag.toLowerCase())) {
            score += 3;
          }
        }
      }

      // Keyword match in triggers
      if (context.keywords) {
        for (const keyword of context.keywords) {
          for (const trigger of manifest.triggers) {
            if (trigger.value.toLowerCase().includes(keyword.toLowerCase())) {
              score += trigger.weight;
            }
          }
        }
      }

      // Quality bonus
      score += manifest.metadata.quality / 100 * 2;

      if (score > 0) {
        scores.set(manifest.id, score);
      }
    }

    return Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id]) => this.registeredSkills.get(id)!)
      .filter(Boolean);
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private generateSkillId(asset: ExtractedAsset): string {
    const category = asset.category.replace(/[^a-z0-9]/g, '-');
    const name = asset.name.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30);
    const hash = asset.id.slice(-6);
    return `ui-${category}-${name}-${hash}`;
  }

  private generateTriggers(asset: ExtractedAsset): SkillTrigger[] {
    const triggers: SkillTrigger[] = [];

    // Category trigger
    triggers.push({
      type: 'category',
      value: asset.category,
      weight: 10,
    });

    // Type trigger
    triggers.push({
      type: 'category',
      value: asset.type,
      weight: 8,
    });

    // Tag triggers
    for (const tag of asset.metadata.tags.slice(0, 5)) {
      triggers.push({
        type: 'keyword',
        value: tag,
        weight: 5,
      });
    }

    // Pattern-based triggers from name
    const nameWords = asset.name.toLowerCase().split(/\s+/);
    for (const word of nameWords) {
      if (word.length >= 3) {
        triggers.push({
          type: 'keyword',
          value: word,
          weight: 3,
        });
      }
    }

    return triggers;
  }

  private generateUsageDescription(asset: ExtractedAsset): string {
    const parts: string[] = [];

    parts.push(`Use this ${asset.type} when you need a ${asset.category} element.`);

    if (asset.metadata.complexity <= 3) {
      parts.push('Simple and lightweight implementation.');
    } else if (asset.metadata.complexity >= 7) {
      parts.push('Complex component with multiple interactive elements.');
    }

    if (asset.metadata.accessibility.hasAriaLabels) {
      parts.push('Includes proper accessibility attributes.');
    }

    if (asset.metadata.variants && asset.metadata.variants.length > 0) {
      parts.push(`Available variants: ${asset.metadata.variants.map(v => v.name).join(', ')}.`);
    }

    return parts.join(' ');
  }

  private generateExamples(asset: ExtractedAsset): string[] {
    const examples: string[] = [];

    // Basic usage example
    if (asset.source.html) {
      examples.push(`**Basic Usage**:\n\`\`\`html\n${asset.source.html}\n\`\`\``);
    }

    // React example
    if (asset.source.reactCode) {
      examples.push(`**React Usage**:\n\`\`\`tsx\n${asset.source.reactCode}\n\`\`\``);
    }

    // Variant examples
    if (asset.metadata.variants) {
      for (const variant of asset.metadata.variants.slice(0, 2)) {
        if (variant.html) {
          examples.push(`**${variant.name}**:\n\`\`\`html\n${variant.html}\n\`\`\``);
        }
      }
    }

    return examples;
  }

  private async syncSkill(manifest: SkillManifest): Promise<void> {
    const markdown = this.generateSkillMarkdown(manifest);

    // Save to NCO skills directory via API
    const response = await fetch('/api/skills/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: manifest.id,
        category: manifest.category,
        content: markdown,
        metadata: manifest.metadata,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to sync skill: ${response.statusText}`);
    }
  }

  private loadRegisteredSkills(): void {
    // Load from localStorage if available
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('nco-skill-registry');
      if (stored) {
        try {
          const skills = JSON.parse(stored) as SkillManifest[];
          for (const skill of skills) {
            this.registeredSkills.set(skill.id, skill);
          }
        } catch (e) {
          systemLogger.warn('[NCOSkillBridge] Failed to load stored skills');
        }
      }
    }
  }

  private saveRegisteredSkills(): void {
    if (typeof window !== 'undefined') {
      const skills = Array.from(this.registeredSkills.values());
      localStorage.setItem('nco-skill-registry', JSON.stringify(skills));
    }
  }

  private triggerSync(): void {
    // Debounce sync
    setTimeout(() => {
      this.syncToNCO();
      this.saveRegisteredSkills();
    }, 1000);
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let bridgeInstance: NCOSkillBridge | null = null;

export function getNCOSkillBridge(config?: Partial<NCOSkillBridgeConfig>): NCOSkillBridge {
  if (!bridgeInstance) {
    bridgeInstance = new NCOSkillBridge(config);
  }
  return bridgeInstance;
}

export default NCOSkillBridge;
