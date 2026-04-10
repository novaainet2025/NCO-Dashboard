/**
import { Check, Search } from 'lucide-react';

 * Script Integrator
 * Reads and integrates package.json scripts for command suggestions
 */

export interface PackageJson {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export interface PackageScript {
  name: string;
  command: string;
  fullCommand: string; // npm run {name}
  description?: string;
  category: ScriptCategory;
  dependencies?: string[]; // Scripts that this script might call
}

export type ScriptCategory =
  | 'development'
  | 'build'
  | 'test'
  | 'deploy'
  | 'lint'
  | 'format'
  | 'custom';

/**
 * Script patterns for categorization
 */
const SCRIPT_PATTERNS: Record<ScriptCategory, RegExp[]> = {
  development: [/^dev$/, /^start$/, /^serve$/, /watch/, /hot/],
  build: [/^build$/, /compile/, /bundle/, /pack/],
  test: [/^test$/, /spec/, /jest/, /mocha/, /vitest/, /playwright/],
  deploy: [/^deploy$/, /publish/, /release/, /ship/],
  lint: [/^lint$/, /eslint/, /tslint/, /stylelint/],
  format: [/^format$/, /prettier/, /fmt/],
  custom: [],
};

/**
 * Common script descriptions
 */
const SCRIPT_DESCRIPTIONS: Record<string, string> = {
  dev: 'Start development server',
  start: 'Start the application',
  build: 'Build for production',
  test: 'Run tests',
  'test:watch': 'Run tests in watch mode',
  'test:coverage': 'Run tests with coverage',
  'test:ui': 'Run tests with UI',
  lint: 'Lint code',
  'lint:fix': 'Fix linting errors',
  format: 'Format code',
  'format:check': 'Check code formatting',
  deploy: 'Deploy application',
  preview: 'Preview production build',
  clean: 'Clean build artifacts',
  typecheck: 'Check TypeScript types',
  prepare: 'Prepare for publishing',
  prepublishOnly: 'Pre-publish checks',
  postinstall: 'Post-install setup',
};

/**
 * Script Integrator Configuration
 */
export interface ScriptIntegratorConfig {
  packageJsonPath: string;
  autoRefresh: boolean;
  refreshInterval: number; // milliseconds
}

const DEFAULT_CONFIG: Partial<ScriptIntegratorConfig> = {
  autoRefresh: false,
  refreshInterval: 5000,
};

/**
 * Script Integrator
 * Parses package.json and provides script information for suggestions
 */
export class ScriptIntegrator {
  private config: ScriptIntegratorConfig;
  private packageJson: PackageJson | null = null;
  private scripts: Map<string, PackageScript> = new Map();
  private lastModified: number = 0;
  private refreshTimer?: ReturnType<typeof setTimeout>;

  constructor(packageJsonPath: string, config: Partial<ScriptIntegratorConfig> = {}) {
    this.config = {
      packageJsonPath,
      ...DEFAULT_CONFIG,
      ...config,
    } as ScriptIntegratorConfig;
  }

  /**
   * Initialize and load package.json
   */
  async initialize(): Promise<void> {
    await this.loadPackageJson();

    if (this.config.autoRefresh) {
      this.startAutoRefresh();
    }
  }

  /**
   * Load package.json file
   */
  async loadPackageJson(): Promise<void> {
    try {
      // In browser environment, we'll need to fetch this via API
      // For now, we'll use a placeholder that can be updated
      const response = await fetch(this.config.packageJsonPath);

      if (!response.ok) {
        throw new Error(`Failed to load package.json: ${response.statusText}`);
      }

      const data = await response.json();
      this.packageJson = data as PackageJson;
      this.lastModified = Date.now();

      // Parse scripts
      this.parseScripts();
    } catch (error) {
      // [REMOVED] console.warn('[ScriptIntegrator] Failed to load package.json:', error);
      this.packageJson = null;
    }
  }

  /**
   * Load package.json from string content
   */
  loadPackageJsonFromString(content: string): void {
    try {
      this.packageJson = JSON.parse(content) as PackageJson;
      this.lastModified = Date.now();
      this.parseScripts();
    } catch (error) {
      // [REMOVED] console.error('[ScriptIntegrator] Failed to parse package.json:', error);
      this.packageJson = null;
    }
  }

  /**
   * Parse scripts from package.json
   */
  private parseScripts(): void {
    this.scripts.clear();

    if (!this.packageJson?.scripts) {
      return;
    }

    for (const [name, command] of Object.entries(this.packageJson.scripts)) {
      const script: PackageScript = {
        name,
        command,
        fullCommand: `npm run ${name}`,
        description: this.getScriptDescription(name, command),
        category: this.categorizeScript(name, command),
        dependencies: this.extractScriptDependencies(command),
      };

      this.scripts.set(name, script);
    }
  }

  /**
   * Get script description
   */
  private getScriptDescription(name: string, command: string): string {
    // Check predefined descriptions
    if (SCRIPT_DESCRIPTIONS[name]) {
      return SCRIPT_DESCRIPTIONS[name];
    }

    // Try to infer from command
    if (command.includes('vite')) {
      if (command.includes('build')) return 'Build with Vite';
      if (command.includes('preview')) return 'Preview Vite build';
      return 'Run Vite';
    }

    if (command.includes('webpack')) {
      return 'Build with Webpack';
    }

    if (command.includes('tsc')) {
      return 'Compile TypeScript';
    }

    if (command.includes('jest')) {
      return 'Run Jest tests';
    }

    if (command.includes('eslint')) {
      return 'Lint with ESLint';
    }

    if (command.includes('prettier')) {
      return 'Format with Prettier';
    }

    // Generic description
    return `Run ${name} script`;
  }

  /**
   * Categorize script by name and command
   */
  private categorizeScript(name: string, command: string): ScriptCategory {
    const nameLower = name.toLowerCase();
    const commandLower = command.toLowerCase();

    for (const [category, patterns] of Object.entries(SCRIPT_PATTERNS)) {
      for (const pattern of patterns) {
        if (pattern.test(nameLower) || pattern.test(commandLower)) {
          return category as ScriptCategory;
        }
      }
    }

    return 'custom';
  }

  /**
   * Extract script dependencies (other scripts called within this script)
   */
  private extractScriptDependencies(command: string): string[] {
    const dependencies: string[] = [];

    // Match "npm run script-name" or "yarn run script-name"
    const npmRunRegex = /(?:npm|yarn)\s+run\s+([a-z0-9:_-]+)/gi;
    let match;

    while ((match = npmRunRegex.exec(command)) !== null) {
      dependencies.push(match[1]);
    }

    return dependencies;
  }

  /**
   * Get all available scripts
   */
  getAvailableScripts(): PackageScript[] {
    return Array.from(this.scripts.values());
  }

  /**
   * Get scripts by category
   */
  getScriptsByCategory(category: ScriptCategory): PackageScript[] {
    return Array.from(this.scripts.values()).filter(s => s.category === category);
  }

  /**
   * Get script by name
   */
  getScript(name: string): PackageScript | undefined {
    return this.scripts.get(name);
  }

  /**
   * Search scripts by query
   */
  searchScripts(query: string): PackageScript[] {
    const queryLower = query.toLowerCase();

    return Array.from(this.scripts.values()).filter(
      script =>
        script.name.toLowerCase().includes(queryLower) ||
        script.command.toLowerCase().includes(queryLower) ||
        script.description?.toLowerCase().includes(queryLower)
    );
  }

  /**
   * Get common development scripts
   */
  getCommonScripts(): PackageScript[] {
    const commonNames = ['dev', 'start', 'build', 'test', 'lint'];
    const scripts: PackageScript[] = [];

    for (const name of commonNames) {
      const script = this.scripts.get(name);
      if (script) {
        scripts.push(script);
      }
    }

    return scripts;
  }

  /**
   * Check if script exists
   */
  hasScript(name: string): boolean {
    return this.scripts.has(name);
  }

  /**
   * Get script command (for execution)
   */
  getScriptCommand(name: string): string | null {
    const script = this.scripts.get(name);
    return script ? script.fullCommand : null;
  }

  /**
   * Get package metadata
   */
  getPackageInfo(): { name?: string; version?: string } {
    return {
      name: this.packageJson?.name,
      version: this.packageJson?.version,
    };
  }

  /**
   * Get all dependencies
   */
  getDependencies(): {
    dependencies: string[];
    devDependencies: string[];
  } {
    return {
      dependencies: this.packageJson?.dependencies
        ? Object.keys(this.packageJson.dependencies)
        : [],
      devDependencies: this.packageJson?.devDependencies
        ? Object.keys(this.packageJson.devDependencies)
        : [],
    };
  }

  /**
   * Check if package has specific dependency
   */
  hasDependency(name: string): boolean {
    return !!(
      this.packageJson?.dependencies?.[name] ||
      this.packageJson?.devDependencies?.[name]
    );
  }

  /**
   * Detect project framework/tools
   */
  detectProjectType(): {
    framework?: string;
    buildTool?: string;
    testFramework?: string;
  } {
    const deps = this.getDependencies();
    const allDeps = [...deps.dependencies, ...deps.devDependencies];

    const detection: {
      framework?: string;
      buildTool?: string;
      testFramework?: string;
    } = {};

    // Detect framework
    if (allDeps.includes('react')) detection.framework = 'React';
    else if (allDeps.includes('vue')) detection.framework = 'Vue';
    else if (allDeps.includes('angular')) detection.framework = 'Angular';
    else if (allDeps.includes('svelte')) detection.framework = 'Svelte';
    else if (allDeps.includes('next')) detection.framework = 'Next.js';
    else if (allDeps.includes('nuxt')) detection.framework = 'Nuxt';

    // Detect build tool
    if (allDeps.includes('vite')) detection.buildTool = 'Vite';
    else if (allDeps.includes('webpack')) detection.buildTool = 'Webpack';
    else if (allDeps.includes('rollup')) detection.buildTool = 'Rollup';
    else if (allDeps.includes('parcel')) detection.buildTool = 'Parcel';

    // Detect test framework
    if (allDeps.includes('jest')) detection.testFramework = 'Jest';
    else if (allDeps.includes('vitest')) detection.testFramework = 'Vitest';
    else if (allDeps.includes('mocha')) detection.testFramework = 'Mocha';
    else if (allDeps.includes('@playwright/test')) detection.testFramework = 'Playwright';
    else if (allDeps.includes('cypress')) detection.testFramework = 'Cypress';

    return detection;
  }

  /**
   * Start auto-refresh timer
   */
  private startAutoRefresh(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }

    this.refreshTimer = setInterval(() => {
      this.loadPackageJson().catch(error => {
        // [REMOVED] console.warn('[ScriptIntegrator] Auto-refresh failed:', error);
      });
    }, this.config.refreshInterval);
  }

  /**
   * Stop auto-refresh timer
   */
  stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
  }

  /**
   * Refresh package.json
   */
  async refresh(): Promise<void> {
    await this.loadPackageJson();
  }

  /**
   * Get last modified timestamp
   */
  getLastModified(): number {
    return this.lastModified;
  }

  /**
   * Check if package.json is loaded
   */
  isLoaded(): boolean {
    return this.packageJson !== null;
  }

  /**
   * Get script count
   */
  getScriptCount(): number {
    return this.scripts.size;
  }

  /**
   * Dispose integrator
   */
  dispose(): void {
    this.stopAutoRefresh();
    this.scripts.clear();
    this.packageJson = null;
  }
}

/**
 * Create a new script integrator instance
 */
export function createScriptIntegrator(
  packageJsonPath: string,
  config?: Partial<ScriptIntegratorConfig>
): ScriptIntegrator {
  return new ScriptIntegrator(packageJsonPath, config);
}

/**
 * Parse package.json content
 */
export function parsePackageJson(content: string): PackageJson | null {
  try {
    return JSON.parse(content) as PackageJson;
  } catch (error) {
    // [REMOVED] console.error('[ScriptIntegrator] Failed to parse package.json:', error);
    return null;
  }
}

/**
 * Extract scripts from package.json
 */
export function extractScripts(packageJson: PackageJson): PackageScript[] {
  const scripts: PackageScript[] = [];

  if (!packageJson.scripts) {
    return scripts;
  }

  for (const [name, command] of Object.entries(packageJson.scripts)) {
    scripts.push({
      name,
      command,
      fullCommand: `npm run ${name}`,
      description: SCRIPT_DESCRIPTIONS[name] || `Run ${name} script`,
      category: 'custom',
    });
  }

  return scripts;
}

export default ScriptIntegrator;
