/**
 * Dependency Resolver
 * Based on open-lovable + bolt.diy patterns
 *
 * Auto-detects and suggests missing npm packages from code imports.
 * Integrates with WebContainer's package installation.
 */

// ============================================================================
// Types
// ============================================================================

export interface DependencyAnalysis {
  /** Missing packages that need installation */
  missing: PackageInfo[];
  /** Already installed packages */
  installed: string[];
  /** Packages with version mismatches */
  outdated: PackageInfo[];
}

export interface PackageInfo {
  name: string;
  /** Suggested version (latest if unknown) */
  version: string;
  /** Whether it's a dev dependency */
  isDev: boolean;
  /** Import path that triggered this detection */
  importedFrom: string;
}

// ============================================================================
// Known Package Mappings
// ============================================================================

/**
 * Map import paths to npm package names (when they differ)
 */
const IMPORT_TO_PACKAGE: Record<string, string> = {
  'react': 'react',
  'react-dom': 'react-dom',
  'react-dom/client': 'react-dom',
  'react-router-dom': 'react-router-dom',
  'framer-motion': 'framer-motion',
  'lucide-react': 'lucide-react',
  'zustand': 'zustand',
  'zustand/middleware': 'zustand',
  'clsx': 'clsx',
  'tailwind-merge': 'tailwind-merge',
  'class-variance-authority': 'class-variance-authority',
  '@radix-ui/react-dialog': '@radix-ui/react-dialog',
  '@radix-ui/react-dropdown-menu': '@radix-ui/react-dropdown-menu',
  '@radix-ui/react-tooltip': '@radix-ui/react-tooltip',
  'recharts': 'recharts',
  'date-fns': 'date-fns',
  'axios': 'axios',
  'swr': 'swr',
  '@tanstack/react-query': '@tanstack/react-query',
};

/** Packages that are always dev dependencies */
const DEV_PACKAGES = new Set([
  'typescript', '@types/react', '@types/react-dom', '@types/node',
  'vite', 'tailwindcss', 'postcss', 'autoprefixer',
  'eslint', 'prettier', 'vitest', 'jest',
]);

/** Built-in Node.js modules (should not be installed) */
const BUILTIN_MODULES = new Set([
  'fs', 'path', 'os', 'util', 'http', 'https', 'net', 'url',
  'stream', 'buffer', 'events', 'crypto', 'child_process', 'cluster',
  'dns', 'readline', 'zlib', 'querystring', 'assert', 'tty',
]);

// ============================================================================
// Dependency Resolver
// ============================================================================

export class DependencyResolver {
  /**
   * Analyze code files to find missing dependencies
   */
  analyze(
    files: Array<{ path: string; content: string }>,
    installedPackages: Record<string, string> = {}
  ): DependencyAnalysis {
    const imports = this.extractImports(files);
    const installed = new Set(Object.keys(installedPackages));
    const missing: PackageInfo[] = [];
    const outdated: PackageInfo[] = [];

    for (const [importPath, sourceFile] of imports) {
      // Skip relative imports
      if (importPath.startsWith('.') || importPath.startsWith('/')) continue;

      // Skip built-in modules
      const baseModule = importPath.split('/')[0];
      if (BUILTIN_MODULES.has(baseModule)) continue;

      // Resolve package name
      const packageName = this.resolvePackageName(importPath);
      if (!packageName) continue;

      // Check if installed
      if (!installed.has(packageName)) {
        // Avoid duplicates
        if (!missing.some(m => m.name === packageName)) {
          missing.push({
            name: packageName,
            version: 'latest',
            isDev: DEV_PACKAGES.has(packageName),
            importedFrom: sourceFile,
          });
        }
      }
    }

    return {
      missing,
      installed: Array.from(installed),
      outdated,
    };
  }

  /**
   * Extract all import paths from files
   */
  private extractImports(files: Array<{ path: string; content: string }>): Map<string, string> {
    const imports = new Map<string, string>();

    for (const file of files) {
      // Match: import ... from 'package'
      const importPattern = /(?:import|require)\s*(?:\(?\s*['"]([^'"]+)['"]|[\w{}\s,*]+\s+from\s+['"]([^'"]+)['"])/g;
      let match;
      while ((match = importPattern.exec(file.content)) !== null) {
        const importPath = match[1] || match[2];
        if (importPath) {
          imports.set(importPath, file.path);
        }
      }
    }

    return imports;
  }

  /**
   * Resolve import path to npm package name
   */
  private resolvePackageName(importPath: string): string | null {
    // Check known mappings first
    if (IMPORT_TO_PACKAGE[importPath]) {
      return IMPORT_TO_PACKAGE[importPath];
    }

    // Scoped packages: @scope/package
    if (importPath.startsWith('@')) {
      const parts = importPath.split('/');
      if (parts.length >= 2) {
        return `${parts[0]}/${parts[1]}`;
      }
      return null;
    }

    // Regular packages: take first path segment
    return importPath.split('/')[0] || null;
  }

  /**
   * Generate npm install command for missing packages
   */
  generateInstallCommand(analysis: DependencyAnalysis): string | null {
    const { missing } = analysis;
    if (missing.length === 0) return null;

    const regular = missing.filter(p => !p.isDev).map(p => p.name);
    const dev = missing.filter(p => p.isDev).map(p => p.name);

    const commands: string[] = [];
    if (regular.length > 0) {
      commands.push(`npm install ${regular.join(' ')}`);
    }
    if (dev.length > 0) {
      commands.push(`npm install -D ${dev.join(' ')}`);
    }

    return commands.join(' && ');
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const dependencyResolver = new DependencyResolver();
export default dependencyResolver;
