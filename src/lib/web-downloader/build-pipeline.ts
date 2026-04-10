/**
import { Building, Check, Monitor, Type } from 'lucide-react';

 * NCO Web Downloader - Build Pipeline & CI/CD Integration
 *
 * Handles Next.js build execution, monitoring, and deployment integration
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';

import { systemLogger } from '../logger';
const execAsync = promisify(exec);

export interface BuildConfig {
  projectPath: string;
  buildCommand?: string;
  outputDir?: string;
  env?: Record<string, string>;
  deploymentPlatform?: 'vercel' | 'netlify' | 'none';
}

export interface BuildResult {
  success: boolean;
  duration: number;
  outputSize?: number;
  errors: BuildError[];
  warnings: string[];
  stats?: BuildStats;
}

export interface BuildError {
  type: 'syntax' | 'type' | 'runtime' | 'dependency' | 'config';
  message: string;
  file?: string;
  line?: number;
  column?: number;
  suggestion?: string;
}

export interface BuildStats {
  totalPages: number;
  staticPages: number;
  serverPages: number;
  apiRoutes: number;
  bundleSize: number;
  firstLoadJS: number;
}

export interface DeploymentResult {
  success: boolean;
  url?: string;
  deploymentId?: string;
  platform: string;
  errors: string[];
}

export class BuildPipeline {
  private projectPath: string;
  private buildCommand: string;
  private outputDir: string;
  private env: Record<string, string>;
  private platform: 'vercel' | 'netlify' | 'none';

  constructor(config: BuildConfig) {
    this.projectPath = config.projectPath;
    this.buildCommand = config.buildCommand || 'npm run build';
    this.outputDir = config.outputDir || '.next';
    this.env = config.env || {};
    this.platform = config.deploymentPlatform || 'none';
  }

  /**
   * Execute full build pipeline
   */
  async executeBuild(): Promise<BuildResult> {
    const startTime = Date.now();
    const errors: BuildError[] = [];
    const warnings: string[] = [];

    try {
      // Pre-build checks
      await this.validateProject();

      // Install dependencies if needed
      await this.ensureDependencies();

      // Run build command
      const buildOutput = await this.runBuildCommand();

      // Parse build output
      const parseResult = this.parseBuildOutput(buildOutput);
      errors.push(...parseResult.errors);
      warnings.push(...parseResult.warnings);

      // Collect build stats
      const stats = await this.collectBuildStats();

      // Calculate output size
      const outputSize = await this.calculateOutputSize();

      const duration = Date.now() - startTime;

      return {
        success: errors.length === 0,
        duration,
        outputSize,
        errors,
        warnings,
        stats,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      errors.push({
        type: 'runtime',
        message: error instanceof Error ? error.message : String(error),
      });

      return {
        success: false,
        duration,
        errors,
        warnings,
      };
    }
  }

  /**
   * Validate project structure
   */
  private async validateProject(): Promise<void> {
    const requiredFiles = ['package.json', 'next.config.js', 'tsconfig.json'];

    for (const file of requiredFiles) {
      const filePath = path.join(this.projectPath, file);
      try {
        await fs.access(filePath);
      } catch {
        throw new Error(`Missing required file: ${file}`);
      }
    }
  }

  /**
   * Ensure dependencies are installed
   */
  private async ensureDependencies(): Promise<void> {
    const nodeModulesPath = path.join(this.projectPath, 'node_modules');

    try {
      await fs.access(nodeModulesPath);
    } catch {
      systemLogger.info('Installing dependencies...');
      await execAsync('npm install', {
        cwd: this.projectPath,
        env: { ...process.env, ...this.env },
      });
    }
  }

  /**
   * Run build command
   */
  private async runBuildCommand(): Promise<string> {
    systemLogger.info(`Running: ${this.buildCommand}`);

    const { stdout, stderr } = await execAsync(this.buildCommand, {
      cwd: this.projectPath,
      env: { ...process.env, ...this.env },
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    });

    return stdout + stderr;
  }

  /**
   * Parse build output for errors and warnings
   */
  private parseBuildOutput(output: string): {
    errors: BuildError[];
    warnings: string[];
  } {
    const errors: BuildError[] = [];
    const warnings: string[] = [];

    const lines = output.split('\n');

    for (const line of lines) {
      // TypeScript errors
      if (line.includes('TS')) {
        const error = this.parseTypeScriptError(line);
        if (error) errors.push(error);
      }

      // ESLint warnings
      if (line.includes('warning')) {
        warnings.push(line.trim());
      }

      // Next.js specific errors
      if (line.includes('Error:') || line.includes('Failed to compile')) {
        errors.push({
          type: 'runtime',
          message: line.trim(),
        });
      }

      // Dependency errors
      if (line.includes('Cannot find module') || line.includes('Module not found')) {
        const error = this.parseDependencyError(line);
        if (error) errors.push(error);
      }
    }

    return { errors, warnings };
  }

  /**
   * Parse TypeScript error
   */
  private parseTypeScriptError(line: string): BuildError | null {
    // Format: src/components/Hero.tsx(10,5): error TS2322: Type 'string' is not assignable to type 'number'.
    const match = line.match(/(.+?)\((\d+),(\d+)\): error (TS\d+): (.+)/);

    if (match) {
      return {
        type: 'type',
        file: match[1],
        line: parseInt(match[2]),
        column: parseInt(match[3]),
        message: `${match[4]}: ${match[5]}`,
        suggestion: this.suggestTypeScriptFix(match[4], match[5]),
      };
    }

    return null;
  }

  /**
   * Parse dependency error
   */
  private parseDependencyError(line: string): BuildError | null {
    const match = line.match(/Cannot find module ['"](.+?)['"]/);

    if (match) {
      return {
        type: 'dependency',
        message: `Missing module: ${match[1]}`,
        suggestion: `Run: npm install ${match[1]}`,
      };
    }

    return null;
  }

  /**
   * Suggest TypeScript fix
   */
  private suggestTypeScriptFix(code: string, message: string): string {
    if (code === 'TS2322') {
      return 'Check type compatibility. Consider using type assertion or updating the type definition.';
    }
    if (code === 'TS2304') {
      return 'Import the missing type or install the required package.';
    }
    if (code === 'TS2307') {
      return 'Check the module path or install the missing dependency.';
    }
    return 'Review TypeScript documentation for this error code.';
  }

  /**
   * Collect build statistics
   */
  private async collectBuildStats(): Promise<BuildStats | undefined> {
    try {
      const buildManifest = await this.readBuildManifest();

      return {
        totalPages: buildManifest.pages?.length || 0,
        staticPages: buildManifest.static?.length || 0,
        serverPages: buildManifest.server?.length || 0,
        apiRoutes: buildManifest.api?.length || 0,
        bundleSize: buildManifest.bundleSize || 0,
        firstLoadJS: buildManifest.firstLoadJS || 0,
      };
    } catch {
      return undefined;
    }
  }

  /**
   * Read Next.js build manifest
   */
  private async readBuildManifest(): Promise<any> {
    const manifestPath = path.join(this.projectPath, this.outputDir, 'build-manifest.json');

    const content = await fs.readFile(manifestPath, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * Calculate total output size
   */
  private async calculateOutputSize(): Promise<number> {
    const outputPath = path.join(this.projectPath, this.outputDir);
    return await this.getDirectorySize(outputPath);
  }

  /**
   * Get directory size recursively
   */
  private async getDirectorySize(dirPath: string): Promise<number> {
    let totalSize = 0;

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          totalSize += await this.getDirectorySize(fullPath);
        } else {
          const stats = await fs.stat(fullPath);
          totalSize += stats.size;
        }
      }
    } catch {
      // Directory doesn't exist or not accessible
    }

    return totalSize;
  }

  /**
   * Deploy to platform
   */
  async deploy(): Promise<DeploymentResult> {
    if (this.platform === 'none') {
      return {
        success: false,
        platform: 'none',
        errors: ['No deployment platform configured'],
      };
    }

    try {
      if (this.platform === 'vercel') {
        return await this.deployToVercel();
      } else if (this.platform === 'netlify') {
        return await this.deployToNetlify();
      }
    } catch (error) {
      return {
        success: false,
        platform: this.platform,
        errors: [error instanceof Error ? error.message : String(error)],
      };
    }

    return {
      success: false,
      platform: this.platform,
      errors: ['Unsupported platform'],
    };
  }

  /**
   * Deploy to Vercel
   */
  private async deployToVercel(): Promise<DeploymentResult> {
    try {
      // Check if Vercel CLI is installed
      await execAsync('vercel --version');

      // Deploy
      const { stdout } = await execAsync('vercel --prod --yes', {
        cwd: this.projectPath,
        env: { ...process.env, ...this.env },
      });

      // Extract deployment URL
      const urlMatch = stdout.match(/https:\/\/[^\s]+/);
      const url = urlMatch ? urlMatch[0] : undefined;

      return {
        success: true,
        url,
        platform: 'vercel',
        errors: [],
      };
    } catch (error) {
      return {
        success: false,
        platform: 'vercel',
        errors: [
          'Vercel deployment failed',
          error instanceof Error ? error.message : String(error),
        ],
      };
    }
  }

  /**
   * Deploy to Netlify
   */
  private async deployToNetlify(): Promise<DeploymentResult> {
    try {
      // Check if Netlify CLI is installed
      await execAsync('netlify --version');

      // Deploy
      const { stdout } = await execAsync('netlify deploy --prod', {
        cwd: this.projectPath,
        env: { ...process.env, ...this.env },
      });

      // Extract deployment URL
      const urlMatch = stdout.match(/https:\/\/[^\s]+/);
      const url = urlMatch ? urlMatch[0] : undefined;

      return {
        success: true,
        url,
        platform: 'netlify',
        errors: [],
      };
    } catch (error) {
      return {
        success: false,
        platform: 'netlify',
        errors: [
          'Netlify deployment failed',
          error instanceof Error ? error.message : String(error),
        ],
      };
    }
  }

  /**
   * Monitor build in real-time
   */
  async *monitorBuild(): AsyncGenerator<BuildProgress> {
    const startTime = Date.now();
    let currentStep = 'Initializing';

    yield {
      step: currentStep,
      progress: 0,
      elapsed: 0,
    };

    // Validation
    currentStep = 'Validating project';
    yield { step: currentStep, progress: 10, elapsed: Date.now() - startTime };
    await this.validateProject();

    // Dependencies
    currentStep = 'Checking dependencies';
    yield { step: currentStep, progress: 20, elapsed: Date.now() - startTime };
    await this.ensureDependencies();

    // Building
    currentStep = 'Building project';
    yield { step: currentStep, progress: 40, elapsed: Date.now() - startTime };

    // This would need to be implemented with a real-time output parser
    // For now, we just wait for the build to complete
    await this.runBuildCommand();

    // Collecting stats
    currentStep = 'Collecting statistics';
    yield { step: currentStep, progress: 80, elapsed: Date.now() - startTime };
    await this.collectBuildStats();

    // Complete
    currentStep = 'Complete';
    yield { step: currentStep, progress: 100, elapsed: Date.now() - startTime };
  }
}

export interface BuildProgress {
  step: string;
  progress: number; // 0-100
  elapsed: number; // milliseconds
}

/**
 * Utility to format build errors for display
 */
export function formatBuildError(error: BuildError): string {
  let formatted = `[${error.type.toUpperCase()}] ${error.message}`;

  if (error.file) {
    formatted += `\n  File: ${error.file}`;
    if (error.line) {
      formatted += `:${error.line}`;
      if (error.column) {
        formatted += `:${error.column}`;
      }
    }
  }

  if (error.suggestion) {
    formatted += `\n  Suggestion: ${error.suggestion}`;
  }

  return formatted;
}

/**
 * Utility to format build stats
 */
export function formatBuildStats(stats: BuildStats): string {
  return `
Build Statistics:
  Pages: ${stats.totalPages} total (${stats.staticPages} static, ${stats.serverPages} server)
  API Routes: ${stats.apiRoutes}
  Bundle Size: ${(stats.bundleSize / 1024 / 1024).toFixed(2)} MB
  First Load JS: ${(stats.firstLoadJS / 1024).toFixed(2)} KB
  `.trim();
}
