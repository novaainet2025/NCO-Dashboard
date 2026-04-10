/**
 * Template Auto-Evolution System v1.0
 *
 * Genetic algorithm-based template evolution for Vibe Coding.
 * Auto-evolves templates based on quality scores with:
 * - Selection: Top 20% survive, bottom 20% retire
 * - Mutation: Small random changes to styles/animations
 * - Crossover: Combine features from 2 successful templates
 * - Fitness: Based on user ratings and engagement
 *
 * Uses SQLite via db-manager for persistence.
 */

import { v4 as uuidv4 } from 'uuid';

import { vibeLogger } from '../logger';
// ============================================================================
// Types & Interfaces
// ============================================================================

export interface AnimationConfigEvolution {
  initial?: {
    opacity?: number;
    x?: number;
    y?: number;
    scale?: number;
    rotate?: number;
  };
  animate?: {
    opacity?: number;
    x?: number;
    y?: number;
    scale?: number;
    rotate?: number;
  };
  transition?: {
    duration?: number;
    delay?: number;
    ease?: string | number[];
  };
  whileHover?: Record<string, unknown>;
  whileInView?: Record<string, unknown>;
}

export interface EvolvableTemplate {
  id: string;
  name: string;
  generation: number; // 0 = original, 1+ = evolved
  parentIds: string[];
  code: string;
  styles: Record<string, string>;
  animations: AnimationConfigEvolution[];
  score: number;
  sampleCount: number;
  createdAt: number;
  lastScoredAt?: number;
  metadata?: Record<string, unknown>;
}

export interface EvolutionResult {
  retired: string[];
  mutated: EvolvableTemplate[];
  crossbred: EvolvableTemplate[];
  promoted: string[];
  generationNumber: number;
  timestamp: number;
}

export interface EvolutionGeneration {
  id: string;
  generationNumber: number;
  timestamp: number;
  templateCount: number;
  avgScore: number;
  topScore: number;
  retired: string[];
  mutated: string[];
  crossbred: string[];
  promoted: string[];
}

export interface EvolutionConfig {
  // Selection thresholds
  survivalRate: number; // Top X% survive (default: 0.2)
  retirementRate: number; // Bottom X% retire (default: 0.2)
  minSamplesRequired: number; // Minimum samples before evolution (default: 10)
  protectedCount: number; // Always keep top N templates (default: 5)

  // Mutation parameters
  mutationRate: number; // Probability of mutation (default: 0.3)
  colorVariation: number; // +-X% hue/saturation (default: 0.1)
  timingVariation: number; // +-X% animation timing (default: 0.2)
  spacingVariation: number; // +-X px spacing (default: 10)

  // Crossover parameters
  crossoverRate: number; // Probability of crossover (default: 0.5)
  crossoverCount: number; // Max crossovers per evolution (default: 3)

  // Scheduler
  evolutionIntervalHours: number; // Run every X hours (default: 24)
}

export interface TemplateEvolution {
  // Register template with initial score
  registerTemplate(template: EvolvableTemplate): void;

  // Update template score based on feedback
  updateScore(templateId: string, score: number): void;

  // Evolve templates (run periodically)
  evolve(): EvolutionResult;

  // Get top performing templates
  getTopTemplates(count: number): EvolvableTemplate[];

  // Get evolution history
  getEvolutionHistory(): EvolutionGeneration[];

  // Get all templates
  getAllTemplates(): EvolvableTemplate[];

  // Get template by ID
  getTemplate(id: string): EvolvableTemplate | null;

  // Get configuration
  getConfig(): EvolutionConfig;

  // Update configuration
  updateConfig(config: Partial<EvolutionConfig>): void;

  // Start/stop scheduler
  startScheduler(): void;
  stopScheduler(): void;
  isSchedulerRunning(): boolean;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: EvolutionConfig = {
  survivalRate: 0.2,
  retirementRate: 0.2,
  minSamplesRequired: 10,
  protectedCount: 5,
  mutationRate: 0.3,
  colorVariation: 0.1,
  timingVariation: 0.2,
  spacingVariation: 10,
  crossoverRate: 0.5,
  crossoverCount: 3,
  evolutionIntervalHours: 24,
};

// ============================================================================
// Color Utilities
// ============================================================================

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;

  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  h = h / 360;
  s = s / 100;
  l = l / 100;

  let r: number, g: number, b: number;

  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (x: number) => {
    const hex = Math.round(x * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function mutateColor(color: string, variation: number): string {
  const hsl = hexToHsl(color);
  if (!hsl) return color;

  // Mutate hue +-variation%
  const hueChange = (Math.random() - 0.5) * 2 * variation * 360;
  hsl.h = (hsl.h + hueChange + 360) % 360;

  // Mutate saturation +-variation%
  const satChange = (Math.random() - 0.5) * 2 * variation * 100;
  hsl.s = Math.max(0, Math.min(100, hsl.s + satChange));

  return hslToHex(hsl.h, hsl.s, hsl.l);
}

// ============================================================================
// Mutation Functions
// ============================================================================

function mutateStyles(
  styles: Record<string, string>,
  config: EvolutionConfig
): Record<string, string> {
  const mutated = { ...styles };

  for (const [key, value] of Object.entries(mutated)) {
    // Skip mutation randomly based on rate
    if (Math.random() > config.mutationRate) continue;

    // Color mutation
    if (value.startsWith('#') || value.startsWith('rgb')) {
      if (value.startsWith('#')) {
        mutated[key] = mutateColor(value, config.colorVariation);
      }
    }
    // Spacing mutation (px values)
    else if (value.endsWith('px')) {
      const numValue = parseFloat(value);
      if (!isNaN(numValue)) {
        const change = (Math.random() - 0.5) * 2 * config.spacingVariation;
        mutated[key] = `${Math.max(0, Math.round(numValue + change))}px`;
      }
    }
    // Font size mutation
    else if (key.toLowerCase().includes('fontsize') || key.toLowerCase().includes('font-size')) {
      const numValue = parseFloat(value);
      if (!isNaN(numValue)) {
        const change = (Math.random() - 0.5) * 2 * 4; // +-4px
        mutated[key] = `${Math.max(8, Math.round(numValue + change))}px`;
      }
    }
    // Border radius mutation
    else if (key.toLowerCase().includes('radius')) {
      const numValue = parseFloat(value);
      if (!isNaN(numValue)) {
        const change = (Math.random() - 0.5) * 2 * 8; // +-8px
        mutated[key] = `${Math.max(0, Math.round(numValue + change))}px`;
      }
    }
  }

  return mutated;
}

function mutateAnimations(
  animations: AnimationConfigEvolution[],
  config: EvolutionConfig
): AnimationConfigEvolution[] {
  return animations.map((anim) => {
    if (Math.random() > config.mutationRate) return anim;

    const mutated = JSON.parse(JSON.stringify(anim)) as AnimationConfigEvolution;

    // Mutate transition timing
    if (mutated.transition) {
      if (mutated.transition.duration !== undefined) {
        const change = (Math.random() - 0.5) * 2 * config.timingVariation;
        mutated.transition.duration = Math.max(
          0.1,
          mutated.transition.duration * (1 + change)
        );
      }
      if (mutated.transition.delay !== undefined) {
        const change = (Math.random() - 0.5) * 2 * config.timingVariation;
        mutated.transition.delay = Math.max(0, mutated.transition.delay * (1 + change));
      }
    }

    // Mutate initial/animate values
    const mutateTransform = (obj: Record<string, unknown> | undefined) => {
      if (!obj) return;

      if (typeof obj.y === 'number') {
        const change = (Math.random() - 0.5) * 2 * 20; // +-20px
        obj.y = Math.round(obj.y + change);
      }
      if (typeof obj.x === 'number') {
        const change = (Math.random() - 0.5) * 2 * 20;
        obj.x = Math.round(obj.x + change);
      }
      if (typeof obj.scale === 'number') {
        const change = (Math.random() - 0.5) * 2 * 0.1; // +-0.1
        obj.scale = Math.max(0.5, Math.min(1.5, obj.scale + change));
      }
      if (typeof obj.rotate === 'number') {
        const change = (Math.random() - 0.5) * 2 * 10; // +-10deg
        obj.rotate = obj.rotate + change;
      }
    };

    mutateTransform(mutated.initial as Record<string, unknown>);
    mutateTransform(mutated.animate as Record<string, unknown>);

    return mutated;
  });
}

function mutateCode(code: string, config: EvolutionConfig): string {
  // Simple code mutations for layout variations
  let mutated = code;

  if (Math.random() < config.mutationRate) {
    // Toggle between grid and flex
    if (mutated.includes('display: grid') && Math.random() > 0.7) {
      mutated = mutated.replace('display: grid', 'display: flex');
      mutated = mutated.replace(/grid-template-columns:[^;]+;/g, 'flex-wrap: wrap;');
    } else if (mutated.includes('display: flex') && Math.random() > 0.7) {
      mutated = mutated.replace('display: flex', 'display: grid');
    }

    // Shuffle gap values
    const gapMatch = mutated.match(/gap:\s*(\d+)px/);
    if (gapMatch) {
      const gapValue = parseInt(gapMatch[1], 10);
      const newGap = Math.max(4, gapValue + Math.round((Math.random() - 0.5) * 16));
      mutated = mutated.replace(/gap:\s*\d+px/, `gap: ${newGap}px`);
    }
  }

  return mutated;
}

// ============================================================================
// Crossover Functions
// ============================================================================

function crossoverStyles(
  parent1: Record<string, string>,
  parent2: Record<string, string>
): Record<string, string> {
  const result: Record<string, string> = {};
  const allKeys = Array.from(new Set([...Object.keys(parent1), ...Object.keys(parent2)]));

  for (const key of allKeys) {
    // Random selection from either parent
    if (Math.random() > 0.5 && parent1[key]) {
      result[key] = parent1[key];
    } else if (parent2[key]) {
      result[key] = parent2[key];
    } else if (parent1[key]) {
      result[key] = parent1[key];
    }
  }

  return result;
}

function crossoverAnimations(
  parent1: AnimationConfigEvolution[],
  parent2: AnimationConfigEvolution[]
): AnimationConfigEvolution[] {
  const result: AnimationConfigEvolution[] = [];
  const maxLen = Math.max(parent1.length, parent2.length);

  for (let i = 0; i < maxLen; i++) {
    // Alternate between parents or random selection
    if (i % 2 === 0 && parent1[i]) {
      result.push(JSON.parse(JSON.stringify(parent1[i])));
    } else if (parent2[i]) {
      result.push(JSON.parse(JSON.stringify(parent2[i])));
    } else if (parent1[i]) {
      result.push(JSON.parse(JSON.stringify(parent1[i])));
    }
  }

  return result;
}

function crossoverCode(code1: string, code2: string): string {
  // Simple crossover: take sections from each parent
  const lines1 = code1.split('\n');
  const lines2 = code2.split('\n');

  const midpoint = Math.floor(Math.min(lines1.length, lines2.length) / 2);

  // Take first half from parent1, second half from parent2
  const result = [
    ...lines1.slice(0, midpoint),
    ...lines2.slice(midpoint),
  ].join('\n');

  return result;
}

// ============================================================================
// Storage Layer (SQLite via API or IndexedDB)
// ============================================================================

interface StorageAdapter {
  loadTemplates(): Promise<EvolvableTemplate[]>;
  saveTemplate(template: EvolvableTemplate): Promise<void>;
  deleteTemplate(id: string): Promise<void>;
  loadHistory(): Promise<EvolutionGeneration[]>;
  saveGeneration(gen: EvolutionGeneration): Promise<void>;
  loadConfig(): Promise<EvolutionConfig | null>;
  saveConfig(config: EvolutionConfig): Promise<void>;
}

// IndexedDB-based storage for browser environment
class IndexedDBStorage implements StorageAdapter {
  private dbName = 'nco_template_evolution';
  private version = 1;
  private db: IDBDatabase | null = null;

  private async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Templates store
        if (!db.objectStoreNames.contains('templates')) {
          const templateStore = db.createObjectStore('templates', { keyPath: 'id' });
          templateStore.createIndex('score', 'score', { unique: false });
          templateStore.createIndex('generation', 'generation', { unique: false });
          templateStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // History store
        if (!db.objectStoreNames.contains('history')) {
          const historyStore = db.createObjectStore('history', { keyPath: 'id' });
          historyStore.createIndex('generationNumber', 'generationNumber', { unique: false });
          historyStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // Config store
        if (!db.objectStoreNames.contains('config')) {
          db.createObjectStore('config', { keyPath: 'id' });
        }
      };
    });
  }

  async loadTemplates(): Promise<EvolvableTemplate[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('templates', 'readonly');
      const store = transaction.objectStore('templates');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async saveTemplate(template: EvolvableTemplate): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('templates', 'readwrite');
      const store = transaction.objectStore('templates');
      const request = store.put(template);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async deleteTemplate(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('templates', 'readwrite');
      const store = transaction.objectStore('templates');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async loadHistory(): Promise<EvolutionGeneration[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('history', 'readonly');
      const store = transaction.objectStore('history');
      const index = store.index('timestamp');
      const request = index.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async saveGeneration(gen: EvolutionGeneration): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('history', 'readwrite');
      const store = transaction.objectStore('history');
      const request = store.put(gen);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async loadConfig(): Promise<EvolutionConfig | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('config', 'readonly');
      const store = transaction.objectStore('config');
      const request = store.get('evolution_config');

      request.onsuccess = () => resolve(request.result?.config || null);
      request.onerror = () => reject(request.error);
    });
  }

  async saveConfig(config: EvolutionConfig): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('config', 'readwrite');
      const store = transaction.objectStore('config');
      const request = store.put({ id: 'evolution_config', config });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

// API-based storage that proxies to SQLite backend
class APIStorage implements StorageAdapter {
  private baseUrl = '/api/template-evolution';

  async loadTemplates(): Promise<EvolvableTemplate[]> {
    try {
      const res = await fetch(`${this.baseUrl}/templates`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      vibeLogger.warn('[TemplateEvolution] API unavailable, falling back to empty');
      return [];
    }
  }

  async saveTemplate(template: EvolvableTemplate): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      });
    } catch {
      vibeLogger.warn('[TemplateEvolution] Failed to save template to API');
    }
  }

  async deleteTemplate(id: string): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/templates/${id}`, { method: 'DELETE' });
    } catch {
      vibeLogger.warn('[TemplateEvolution] Failed to delete template from API');
    }
  }

  async loadHistory(): Promise<EvolutionGeneration[]> {
    try {
      const res = await fetch(`${this.baseUrl}/history`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return [];
    }
  }

  async saveGeneration(gen: EvolutionGeneration): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gen),
      });
    } catch {
      vibeLogger.warn('[TemplateEvolution] Failed to save generation to API');
    }
  }

  async loadConfig(): Promise<EvolutionConfig | null> {
    try {
      const res = await fetch(`${this.baseUrl}/config`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async saveConfig(config: EvolutionConfig): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
    } catch {
      vibeLogger.warn('[TemplateEvolution] Failed to save config to API');
    }
  }
}

// ============================================================================
// Main Implementation
// ============================================================================

class TemplateEvolutionEngine implements TemplateEvolution {
  private templates: Map<string, EvolvableTemplate> = new Map();
  private history: EvolutionGeneration[] = [];
  private config: EvolutionConfig;
  private storage: StorageAdapter;
  private schedulerInterval: ReturnType<typeof setInterval> | null = null;
  private currentGeneration = 0;
  private initialized = false;

  constructor(storage?: StorageAdapter) {
    this.config = { ...DEFAULT_CONFIG };
    // Use IndexedDB in browser, API storage otherwise
    this.storage =
      storage ||
      (typeof indexedDB !== 'undefined' ? new IndexedDBStorage() : new APIStorage());
  }

  private async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      // Load config
      const savedConfig = await this.storage.loadConfig();
      if (savedConfig) {
        this.config = { ...DEFAULT_CONFIG, ...savedConfig };
      }

      // Load templates
      const templates = await this.storage.loadTemplates();
      for (const t of templates) {
        this.templates.set(t.id, t);
      }

      // Load history
      this.history = await this.storage.loadHistory();
      this.currentGeneration = this.history.length > 0
        ? Math.max(...this.history.map((h) => h.generationNumber)) + 1
        : 1;

      this.initialized = true;
      vibeLogger.info(
        `[TemplateEvolution] Initialized with ${this.templates.size} templates, generation ${this.currentGeneration}`
      );
    } catch (error) {
      vibeLogger.error('[TemplateEvolution] Initialization failed:', error);
      this.initialized = true; // Prevent retry loops
    }
  }

  registerTemplate(template: EvolvableTemplate): void {
    this.initialize().then(() => {
      const t: EvolvableTemplate = {
        ...template,
        id: template.id || uuidv4(),
        generation: template.generation ?? 0,
        score: template.score ?? 0,
        sampleCount: template.sampleCount ?? 0,
        createdAt: template.createdAt ?? Date.now(),
        parentIds: template.parentIds ?? [],
      };

      this.templates.set(t.id, t);
      this.storage.saveTemplate(t).catch(e => vibeLogger.error('Template storage failed', e));

      vibeLogger.info(`[TemplateEvolution] Registered template: ${t.name} (${t.id})`);
    });
  }

  updateScore(templateId: string, score: number): void {
    this.initialize().then(() => {
      const template = this.templates.get(templateId);
      if (!template) {
        vibeLogger.warn(`[TemplateEvolution] Template not found: ${templateId}`);
        return;
      }

      // Update running average
      const newSampleCount = template.sampleCount + 1;
      const newScore =
        (template.score * template.sampleCount + score) / newSampleCount;

      template.score = newScore;
      template.sampleCount = newSampleCount;
      template.lastScoredAt = Date.now();

      this.storage.saveTemplate(template).catch(e => vibeLogger.error('Template storage failed', e));

      vibeLogger.info(
        `[TemplateEvolution] Updated score for ${template.name}: ${newScore.toFixed(2)} (${newSampleCount} samples)`
      );
    });
  }

  evolve(): EvolutionResult {
    const result: EvolutionResult = {
      retired: [],
      mutated: [],
      crossbred: [],
      promoted: [],
      generationNumber: this.currentGeneration,
      timestamp: Date.now(),
    };

    // Get templates with enough samples
    const eligibleTemplates = Array.from(this.templates.values()).filter(
      (t) => t.sampleCount >= this.config.minSamplesRequired
    );

    if (eligibleTemplates.length < 3) {
      vibeLogger.info(
        `[TemplateEvolution] Not enough eligible templates (${eligibleTemplates.length}). Need at least 3 with ${this.config.minSamplesRequired}+ samples.`
      );
      return result;
    }

    // Sort by score descending
    eligibleTemplates.sort((a, b) => b.score - a.score);

    const totalCount = eligibleTemplates.length;
    const survivalCount = Math.max(
      this.config.protectedCount,
      Math.ceil(totalCount * this.config.survivalRate)
    );
    const retirementCount = Math.floor(totalCount * this.config.retirementRate);

    // ========== Selection ==========
    // Identify templates to retire (bottom performers)
    const toRetire = eligibleTemplates.slice(-retirementCount);
    for (const t of toRetire) {
      // Don't retire protected templates
      if (result.promoted.length < this.config.protectedCount) continue;

      result.retired.push(t.id);
      this.templates.delete(t.id);
      this.storage.deleteTemplate(t.id).catch(e => vibeLogger.error('Template storage failed', e));
    }

    // Identify survivors (top performers)
    const survivors = eligibleTemplates.slice(0, survivalCount);
    result.promoted = survivors.map((t) => t.id);

    // ========== Mutation ==========
    // Mutate survivors to create variations
    for (const survivor of survivors) {
      if (Math.random() > this.config.mutationRate) continue;

      const mutated: EvolvableTemplate = {
        id: uuidv4(),
        name: `${survivor.name} (Mutated G${this.currentGeneration})`,
        generation: this.currentGeneration,
        parentIds: [survivor.id],
        code: mutateCode(survivor.code, this.config),
        styles: mutateStyles(survivor.styles, this.config),
        animations: mutateAnimations(survivor.animations, this.config),
        score: 0,
        sampleCount: 0,
        createdAt: Date.now(),
        metadata: {
          mutatedFrom: survivor.id,
          originalScore: survivor.score,
        },
      };

      this.templates.set(mutated.id, mutated);
      this.storage.saveTemplate(mutated).catch(e => vibeLogger.error('Template storage failed', e));
      result.mutated.push(mutated);
    }

    // ========== Crossover ==========
    // Cross-breed top performers
    const crossoverCount = Math.min(this.config.crossoverCount, Math.floor(survivors.length / 2));

    for (let i = 0; i < crossoverCount; i++) {
      if (Math.random() > this.config.crossoverRate) continue;

      // Select two random parents from survivors
      const parent1 = survivors[Math.floor(Math.random() * survivors.length)];
      let parent2 = survivors[Math.floor(Math.random() * survivors.length)];

      // Ensure different parents
      let attempts = 0;
      while (parent2.id === parent1.id && attempts < 10) {
        parent2 = survivors[Math.floor(Math.random() * survivors.length)];
        attempts++;
      }

      if (parent2.id === parent1.id) continue;

      const crossbred: EvolvableTemplate = {
        id: uuidv4(),
        name: `${parent1.name.split(' ')[0]} x ${parent2.name.split(' ')[0]} (G${this.currentGeneration})`,
        generation: this.currentGeneration,
        parentIds: [parent1.id, parent2.id],
        code: crossoverCode(parent1.code, parent2.code),
        styles: crossoverStyles(parent1.styles, parent2.styles),
        animations: crossoverAnimations(parent1.animations, parent2.animations),
        score: 0,
        sampleCount: 0,
        createdAt: Date.now(),
        metadata: {
          crossbreedParents: [parent1.id, parent2.id],
          parentScores: [parent1.score, parent2.score],
        },
      };

      this.templates.set(crossbred.id, crossbred);
      this.storage.saveTemplate(crossbred).catch(e => vibeLogger.error('Template storage failed', e));
      result.crossbred.push(crossbred);
    }

    // ========== Record History ==========
    const allTemplates = Array.from(this.templates.values());
    const avgScore =
      allTemplates.length > 0
        ? allTemplates.reduce((sum, t) => sum + t.score, 0) / allTemplates.length
        : 0;
    const topScore = allTemplates.length > 0 ? Math.max(...allTemplates.map((t) => t.score)) : 0;

    const generation: EvolutionGeneration = {
      id: uuidv4(),
      generationNumber: this.currentGeneration,
      timestamp: Date.now(),
      templateCount: this.templates.size,
      avgScore,
      topScore,
      retired: result.retired,
      mutated: result.mutated.map((t) => t.id),
      crossbred: result.crossbred.map((t) => t.id),
      promoted: result.promoted,
    };

    this.history.push(generation);
    this.storage.saveGeneration(generation).catch(e => vibeLogger.error('Template storage failed', e));

    this.currentGeneration++;

    vibeLogger.info(
      `[TemplateEvolution] Generation ${generation.generationNumber} complete:`,
      `${result.retired.length} retired, ${result.mutated.length} mutated, ${result.crossbred.length} crossbred`
    );

    return result;
  }

  getTopTemplates(count: number): EvolvableTemplate[] {
    const templates = Array.from(this.templates.values());
    templates.sort((a, b) => b.score - a.score);
    return templates.slice(0, count);
  }

  getEvolutionHistory(): EvolutionGeneration[] {
    return [...this.history].sort((a, b) => b.timestamp - a.timestamp);
  }

  getAllTemplates(): EvolvableTemplate[] {
    return Array.from(this.templates.values());
  }

  getTemplate(id: string): EvolvableTemplate | null {
    return this.templates.get(id) || null;
  }

  getConfig(): EvolutionConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<EvolutionConfig>): void {
    this.config = { ...this.config, ...config };
    this.storage.saveConfig(this.config).catch(e => vibeLogger.error('Template storage failed', e));
  }

  startScheduler(): void {
    if (this.schedulerInterval) {
      vibeLogger.warn('[TemplateEvolution] Scheduler already running');
      return;
    }

    const intervalMs = this.config.evolutionIntervalHours * 60 * 60 * 1000;

    this.schedulerInterval = setInterval(() => {
      vibeLogger.info('[TemplateEvolution] Running scheduled evolution...');
      this.evolve();
    }, intervalMs);

    vibeLogger.info(
      `[TemplateEvolution] Scheduler started (every ${this.config.evolutionIntervalHours} hours)`
    );
  }

  stopScheduler(): void {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
      vibeLogger.info('[TemplateEvolution] Scheduler stopped');
    }
  }

  isSchedulerRunning(): boolean {
    return this.schedulerInterval !== null;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let instance: TemplateEvolutionEngine | null = null;

export function getTemplateEvolution(): TemplateEvolution {
  if (!instance) {
    instance = new TemplateEvolutionEngine();
  }
  return instance;
}

export function createTemplateEvolution(storage?: StorageAdapter): TemplateEvolution {
  return new TemplateEvolutionEngine(storage);
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a basic template from design system components
 */
export function createTemplateFromDesignSystem(
  name: string,
  code: string,
  styles: Record<string, string>,
  animations: AnimationConfigEvolution[] = []
): EvolvableTemplate {
  return {
    id: uuidv4(),
    name,
    generation: 0,
    parentIds: [],
    code,
    styles,
    animations,
    score: 0,
    sampleCount: 0,
    createdAt: Date.now(),
  };
}

/**
 * Seed initial templates from existing premium templates
 */
export function seedFromPremiumTemplates(evolution: TemplateEvolution): void {
  // Hero template
  evolution.registerTemplate(
    createTemplateFromDesignSystem(
      'Hero - Gradient Dark',
      `<section className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-black flex items-center justify-center">
  <div className="text-center">
    <h1 className="text-6xl font-bold text-white mb-6">Welcome</h1>
    <p className="text-xl text-gray-300 mb-8">Build something amazing</p>
    <button className="px-8 py-4 bg-purple-600 hover:bg-purple-700 text-white rounded-full">Get Started</button>
  </div>
</section>`,
      {
        bgGradientFrom: '#111827',
        bgGradientVia: '#581c87',
        bgGradientTo: '#000000',
        textColor: '#ffffff',
        accentColor: '#9333ea',
      },
      [
        {
          initial: { opacity: 0, y: 60 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.8, delay: 0.2 },
        },
      ]
    )
  );

  // Features template
  evolution.registerTemplate(
    createTemplateFromDesignSystem(
      'Features - Card Grid',
      `<section className="py-24 bg-gray-900">
  <div className="max-w-6xl mx-auto px-4">
    <h2 className="text-4xl font-bold text-white text-center mb-16">Features</h2>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
      {features.map(f => <FeatureCard key={f.id} {...f} />)}
    </div>
  </div>
</section>`,
      {
        bgColor: '#111827',
        textColor: '#ffffff',
        cardBg: '#1f2937',
        gap: '32px',
      },
      [
        {
          initial: { opacity: 0, y: 30 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5 },
        },
      ]
    )
  );

  // CTA template
  evolution.registerTemplate(
    createTemplateFromDesignSystem(
      'CTA - Gradient Button',
      `<section className="py-20 bg-gradient-to-r from-purple-600 to-pink-600">
  <div className="max-w-4xl mx-auto text-center px-4">
    <h2 className="text-4xl font-bold text-white mb-6">Ready to start?</h2>
    <p className="text-xl text-white/80 mb-8">Join thousands of happy users today.</p>
    <button className="px-10 py-4 bg-white text-purple-600 font-bold rounded-full hover:shadow-2xl transition-all">
      Get Started Free
    </button>
  </div>
</section>`,
      {
        gradientFrom: '#9333ea',
        gradientTo: '#db2777',
        buttonBg: '#ffffff',
        buttonText: '#9333ea',
      },
      [
        {
          initial: { opacity: 0, scale: 0.9 },
          animate: { opacity: 1, scale: 1 },
          transition: { duration: 0.6 },
        },
      ]
    )
  );

  // Testimonials template
  evolution.registerTemplate(
    createTemplateFromDesignSystem(
      'Testimonials - Cards',
      `<section className="py-24 bg-black">
  <div className="max-w-6xl mx-auto px-4">
    <h2 className="text-4xl font-bold text-white text-center mb-16">What our users say</h2>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {testimonials.map(t => <TestimonialCard key={t.id} {...t} />)}
    </div>
  </div>
</section>`,
      {
        bgColor: '#000000',
        textColor: '#ffffff',
        cardBg: '#1a1a1a',
        borderColor: '#333333',
      },
      [
        {
          initial: { opacity: 0, x: -30 },
          animate: { opacity: 1, x: 0 },
          transition: { duration: 0.6 },
        },
      ]
    )
  );

  // Footer template
  evolution.registerTemplate(
    createTemplateFromDesignSystem(
      'Footer - Multi Column',
      `<footer className="py-16 bg-gray-950 border-t border-gray-800">
  <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8">
    <div><Logo /><p className="text-gray-400 mt-4">Building the future.</p></div>
    <div><h3 className="text-white font-bold mb-4">Product</h3><nav>{productLinks}</nav></div>
    <div><h3 className="text-white font-bold mb-4">Company</h3><nav>{companyLinks}</nav></div>
    <div><h3 className="text-white font-bold mb-4">Connect</h3><SocialLinks /></div>
  </div>
</footer>`,
      {
        bgColor: '#030712',
        borderColor: '#1f2937',
        textColor: '#9ca3af',
        headingColor: '#ffffff',
      },
      []
    )
  );

  vibeLogger.info('[TemplateEvolution] Seeded 5 premium templates');
}

// ============================================================================
// Export default
// ============================================================================

export default {
  getTemplateEvolution,
  createTemplateEvolution,
  createTemplateFromDesignSystem,
  seedFromPremiumTemplates,
};
