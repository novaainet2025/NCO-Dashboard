/**
import { Accessibility, Check, Delete, Filter, Import, Save, Search } from 'lucide-react';

 * NCO Web Downloader - Component Registry
 *
 * Central registry for extracted components:
 * - Component storage and indexing
 * - Thumbnail generation (Playwright screenshots)
 * - Search and filtering
 * - Component versioning
 * - Export/import functionality
 */

import { Page } from 'playwright';
import { writeFile, readFile, mkdir, readdir } from 'fs/promises';
import { join, dirname } from 'path';
import { existsSync } from 'fs';
import { ExtractedComponent, ComponentCategory, ExtractionResult } from './component-extractor';

import { systemLogger } from '../logger';
export interface ComponentRegistryEntry {
  component: ExtractedComponent;
  thumbnail?: string; // Base64 or file path
  sourceUrl?: string;
  createdAt: number;
  updatedAt: number;
  version: number;
  usage: ComponentUsage;
  quality: ComponentQuality;
}

export interface ComponentUsage {
  count: number;
  lastUsed?: number;
  projects: string[];
}

export interface ComponentQuality {
  score: number; // 0-100
  accessibility: number; // 0-100
  performance: number; // 0-100
  maintainability: number; // 0-100
  issues: string[];
}

export interface RegistryFilter {
  categories?: ComponentCategory[];
  tags?: string[];
  minComplexity?: number;
  maxComplexity?: number;
  minQuality?: number;
  searchQuery?: string;
  hasThumbna?: boolean;
}

export interface RegistryExport {
  version: string;
  exportedAt: number;
  components: ComponentRegistryEntry[];
  metadata: {
    totalComponents: number;
    categories: string[];
    tags: string[];
  };
}

export interface ThumbnailOptions {
  width?: number;
  height?: number;
  format?: 'png' | 'jpeg';
  quality?: number;
  fullPage?: boolean;
}

/**
 * Component Registry Manager
 */
export class ComponentRegistry {
  private components: Map<string, ComponentRegistryEntry> = new Map();
  private registryPath: string;
  private thumbnailsPath: string;

  constructor(registryPath: string = '.nco-workspace/components') {
    this.registryPath = registryPath;
    this.thumbnailsPath = join(registryPath, 'thumbnails');
  }

  /**
   * Initialize registry (create directories, load existing data)
   */
  async initialize(): Promise<void> {
    // Create directories if they don't exist
    await mkdir(this.registryPath, { recursive: true });
    await mkdir(this.thumbnailsPath, { recursive: true });

    // Load existing registry
    await this.load();
  }

  /**
   * Register a component
   */
  async register(
    component: ExtractedComponent,
    options?: {
      sourceUrl?: string;
      generateThumbnail?: boolean;
      page?: Page;
    }
  ): Promise<ComponentRegistryEntry> {
    const now = Date.now();

    // Check if component already exists
    const existing = this.components.get(component.id);

    const entry: ComponentRegistryEntry = {
      component,
      sourceUrl: options?.sourceUrl,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      version: existing ? existing.version + 1 : 1,
      usage: existing?.usage || {
        count: 0,
        projects: [],
      },
      quality: this.calculateQuality(component),
    };

    // Generate thumbnail if requested
    if (options?.generateThumbnail && options.page) {
      entry.thumbnail = await this.generateThumbnail(component, options.page);
    }

    this.components.set(component.id, entry);

    // Save to disk
    await this.save();

    return entry;
  }

  /**
   * Register multiple components from extraction result
   */
  async registerBatch(
    result: ExtractionResult,
    options?: {
      sourceUrl?: string;
      page?: Page;
    }
  ): Promise<ComponentRegistryEntry[]> {
    const entries: ComponentRegistryEntry[] = [];

    for (const component of result.components) {
      const entry = await this.register(component, {
        sourceUrl: options?.sourceUrl,
        generateThumbnail: !!options?.page,
        page: options?.page,
      });
      entries.push(entry);
    }

    return entries;
  }

  /**
   * Get a component by ID
   */
  get(id: string): ComponentRegistryEntry | undefined {
    return this.components.get(id);
  }

  /**
   * Get all components
   */
  getAll(): ComponentRegistryEntry[] {
    return Array.from(this.components.values());
  }

  /**
   * Search and filter components
   */
  search(filter: RegistryFilter = {}): ComponentRegistryEntry[] {
    let results = this.getAll();

    // Filter by categories
    if (filter.categories && filter.categories.length > 0) {
      results = results.filter((entry) => filter.categories!.includes(entry.component.category));
    }

    // Filter by tags
    if (filter.tags && filter.tags.length > 0) {
      results = results.filter((entry) =>
        filter.tags!.some((tag) => entry.component.tags.includes(tag))
      );
    }

    // Filter by complexity
    if (filter.minComplexity !== undefined) {
      results = results.filter(
        (entry) => entry.component.metadata.complexity >= filter.minComplexity!
      );
    }

    if (filter.maxComplexity !== undefined) {
      results = results.filter(
        (entry) => entry.component.metadata.complexity <= filter.maxComplexity!
      );
    }

    // Filter by quality
    if (filter.minQuality !== undefined) {
      results = results.filter((entry) => entry.quality.score >= filter.minQuality!);
    }

    // Filter by thumbnail
    if (filter.hasThumbna !== undefined) {
      results = results.filter((entry) =>
        filter.hasThumbna ? !!entry.thumbnail : !entry.thumbnail
      );
    }

    // Search query (fuzzy search in name, tags, category)
    if (filter.searchQuery) {
      const query = filter.searchQuery.toLowerCase();
      results = results.filter((entry) => {
        const name = entry.component.name.toLowerCase();
        const category = entry.component.category.toLowerCase();
        const tags = entry.component.tags.join(' ').toLowerCase();

        return name.includes(query) || category.includes(query) || tags.includes(query);
      });
    }

    return results;
  }

  /**
   * Get components by category
   */
  getByCategory(category: ComponentCategory): ComponentRegistryEntry[] {
    return this.search({ categories: [category] });
  }

  /**
   * Get components by tag
   */
  getByTag(tag: string): ComponentRegistryEntry[] {
    return this.search({ tags: [tag] });
  }

  /**
   * Get top quality components
   */
  getTopQuality(limit: number = 10): ComponentRegistryEntry[] {
    return this.getAll()
      .sort((a, b) => b.quality.score - a.quality.score)
      .slice(0, limit);
  }

  /**
   * Get most used components
   */
  getMostUsed(limit: number = 10): ComponentRegistryEntry[] {
    return this.getAll()
      .sort((a, b) => b.usage.count - a.usage.count)
      .slice(0, limit);
  }

  /**
   * Get recently added components
   */
  getRecent(limit: number = 10): ComponentRegistryEntry[] {
    return this.getAll()
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  /**
   * Get all categories
   */
  getCategories(): ComponentCategory[] {
    const categories = new Set<ComponentCategory>();
    for (const entry of this.components.values()) {
      categories.add(entry.component.category);
    }
    return Array.from(categories);
  }

  /**
   * Get all tags
   */
  getTags(): string[] {
    const tags = new Set<string>();
    for (const entry of this.components.values()) {
      entry.component.tags.forEach((tag) => tags.add(tag));
    }
    return Array.from(tags);
  }

  /**
   * Update component usage
   */
  async recordUsage(id: string, project: string): Promise<void> {
    const entry = this.components.get(id);
    if (!entry) return;

    entry.usage.count++;
    entry.usage.lastUsed = Date.now();

    if (!entry.usage.projects.includes(project)) {
      entry.usage.projects.push(project);
    }

    await this.save();
  }

  /**
   * Delete a component
   */
  async delete(id: string): Promise<boolean> {
    const entry = this.components.get(id);
    if (!entry) return false;

    // Delete thumbnail if exists
    if (entry.thumbnail && !entry.thumbnail.startsWith('data:')) {
      try {
        const fs = await import('fs/promises');
        await fs.unlink(entry.thumbnail);
      } catch (error) {
        systemLogger.warn('Failed to delete thumbnail:', error);
      }
    }

    this.components.delete(id);
    await this.save();

    return true;
  }

  /**
   * Generate thumbnail for component
   */
  async generateThumbnail(
    component: ExtractedComponent,
    page: Page,
    options: ThumbnailOptions = {}
  ): Promise<string> {
    const { width = 400, height = 300, format = 'png', quality = 80, fullPage = false } = options;

    try {
      // Create a temporary HTML page with the component
      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { margin: 0; padding: 20px; font-family: system-ui; }
              ${component.css}
            </style>
          </head>
          <body>
            ${component.html}
          </body>
        </html>
      `;

      // Set content
      await page.setContent(html, { waitUntil: 'networkidle' });

      // Set viewport
      await page.setViewportSize({ width, height });

      // Take screenshot
      const thumbnailPath = join(this.thumbnailsPath, `${component.id}.${format}`);

      await page.screenshot({
        path: thumbnailPath,
        type: format,
        quality: format === 'jpeg' ? quality : undefined,
        fullPage,
      });

      return thumbnailPath;
    } catch (error) {
      systemLogger.error('Failed to generate thumbnail:', error);
      return '';
    }
  }

  /**
   * Generate thumbnails for all components without one
   */
  async generateMissingThumbnails(page: Page): Promise<number> {
    let generated = 0;

    for (const entry of this.components.values()) {
      if (!entry.thumbnail) {
        const thumbnail = await this.generateThumbnail(entry.component, page);

        if (thumbnail) {
          entry.thumbnail = thumbnail;
          generated++;
        }
      }
    }

    if (generated > 0) {
      await this.save();
    }

    return generated;
  }

  /**
   * Calculate component quality score
   */
  private calculateQuality(component: ExtractedComponent): ComponentQuality {
    const issues: string[] = [];
    let score = 100;

    // Accessibility score (0-100)
    let accessibility = 100;
    if (!component.metadata.accessibility.hasAltTexts) {
      accessibility -= 30;
      issues.push('Missing alt texts for images');
    }
    if (!component.metadata.accessibility.hasAriaLabels) {
      accessibility -= 20;
      issues.push('Missing ARIA labels');
    }
    if (!component.metadata.accessibility.hasSemanticHTML) {
      accessibility -= 20;
      issues.push('Not using semantic HTML');
    }

    // Performance score (based on complexity)
    let performance = 100;
    if (component.metadata.complexity > 8) {
      performance -= 30;
      issues.push('High complexity may impact performance');
    } else if (component.metadata.complexity > 5) {
      performance -= 15;
    }

    // Maintainability score (based on props and structure)
    let maintainability = 100;
    if (component.props.variables.length === 0) {
      maintainability -= 20;
      issues.push('No props extracted - hard to reuse');
    }
    if (component.props.variables.length > 20) {
      maintainability -= 15;
      issues.push('Too many props - consider splitting');
    }

    // Calculate overall score
    score = Math.round(accessibility * 0.4 + performance * 0.3 + maintainability * 0.3);

    return {
      score,
      accessibility,
      performance,
      maintainability,
      issues,
    };
  }

  /**
   * Export components to JSON
   */
  async export(filter?: RegistryFilter, filePath?: string): Promise<RegistryExport> {
    const components = filter ? this.search(filter) : this.getAll();

    const exportData: RegistryExport = {
      version: '1.0.0',
      exportedAt: Date.now(),
      components,
      metadata: {
        totalComponents: components.length,
        categories: this.getCategories(),
        tags: this.getTags(),
      },
    };

    if (filePath) {
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, JSON.stringify(exportData, null, 2));
    }

    return exportData;
  }

  /**
   * Import components from JSON
   */
  async import(data: RegistryExport | string): Promise<number> {
    let exportData: RegistryExport;

    if (typeof data === 'string') {
      // Load from file
      const content = await readFile(data, 'utf-8');
      exportData = JSON.parse(content);
    } else {
      exportData = data;
    }

    let imported = 0;

    for (const entry of exportData.components) {
      // Check if component already exists
      const existing = this.components.get(entry.component.id);

      if (!existing || existing.version < entry.version) {
        this.components.set(entry.component.id, entry);
        imported++;
      }
    }

    if (imported > 0) {
      await this.save();
    }

    return imported;
  }

  /**
   * Get registry statistics
   */
  getStatistics(): {
    total: number;
    byCategory: Record<ComponentCategory, number>;
    byTag: Record<string, number>;
    averageQuality: number;
    averageComplexity: number;
    withThumbnails: number;
  } {
    const all = this.getAll();

    const byCategory = all.reduce(
      (acc, entry) => {
        const cat = entry.component.category;
        acc[cat] = (acc[cat] || 0) + 1;
        return acc;
      },
      {} as Record<ComponentCategory, number>
    );

    const byTag = all.reduce(
      (acc, entry) => {
        entry.component.tags.forEach((tag) => {
          acc[tag] = (acc[tag] || 0) + 1;
        });
        return acc;
      },
      {} as Record<string, number>
    );

    const avgQuality =
      all.length > 0 ? all.reduce((sum, e) => sum + e.quality.score, 0) / all.length : 0;

    const avgComplexity =
      all.length > 0
        ? all.reduce((sum, e) => sum + e.component.metadata.complexity, 0) / all.length
        : 0;

    const withThumbnails = all.filter((e) => !!e.thumbnail).length;

    return {
      total: all.length,
      byCategory,
      byTag,
      averageQuality: Math.round(avgQuality * 10) / 10,
      averageComplexity: Math.round(avgComplexity * 10) / 10,
      withThumbnails,
    };
  }

  /**
   * Save registry to disk
   */
  private async save(): Promise<void> {
    const registryFile = join(this.registryPath, 'registry.json');

    const data = {
      version: '1.0.0',
      updatedAt: Date.now(),
      components: Array.from(this.components.entries()).map(([id, entry]) => ({
        id,
        ...entry,
      })),
    };

    await writeFile(registryFile, JSON.stringify(data, null, 2));
  }

  /**
   * Load registry from disk
   */
  private async load(): Promise<void> {
    const registryFile = join(this.registryPath, 'registry.json');

    if (!existsSync(registryFile)) {
      return;
    }

    try {
      const content = await readFile(registryFile, 'utf-8');
      const data = JSON.parse(content);

      if (data.components && Array.isArray(data.components)) {
        for (const item of data.components) {
          const { id, ...entry } = item;
          this.components.set(id, entry);
        }
      }
    } catch (error) {
      systemLogger.error('Failed to load registry:', error);
    }
  }

  /**
   * Clear all components
   */
  async clear(): Promise<void> {
    this.components.clear();
    await this.save();
  }

  /**
   * Get component count
   */
  size(): number {
    return this.components.size;
  }
}

/**
 * Global registry instance
 */
let globalRegistry: ComponentRegistry | null = null;

/**
 * Get or create global registry
 */
export function getRegistry(path?: string): ComponentRegistry {
  if (!globalRegistry) {
    globalRegistry = new ComponentRegistry(path);
  }
  return globalRegistry;
}

/**
 * Initialize global registry
 */
export async function initializeRegistry(path?: string): Promise<ComponentRegistry> {
  const registry = getRegistry(path);
  await registry.initialize();
  return registry;
}
