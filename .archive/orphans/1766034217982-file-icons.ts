/**
 * File Icons Mapping
 * Maps file extensions and special files to lucide-react icons
 */

import {
  FileText,
  FileCode,
  FileJson,
  FileType,
  FileImage,
  File,
  Folder,
  FolderOpen,
  Settings,
  Package,
  GitBranch,
  Lock,
  Palette,
  Globe,
  Database,
  LayoutTemplate,
  type LucideIcon,
} from 'lucide-react';

export interface FileIconConfig {
  icon: LucideIcon;
  color: string;
}

/**
 * Get icon configuration for a file or folder
 */
export function getFileIcon(
  name: string,
  isDirectory: boolean,
  isOpen?: boolean
): FileIconConfig {
  // Directory icons
  if (isDirectory) {
    return {
      icon: isOpen ? FolderOpen : Folder,
      color: 'text-blue-500',
    };
  }

  // Special files (exact match)
  const specialFiles: Record<string, FileIconConfig> = {
    'package.json': { icon: Package, color: 'text-green-600' },
    'package-lock.json': { icon: Package, color: 'text-gray-500' },
    'tsconfig.json': { icon: Settings, color: 'text-blue-600' },
    'tsconfig.app.json': { icon: Settings, color: 'text-blue-500' },
    'tsconfig.node.json': { icon: Settings, color: 'text-blue-500' },
    'vite.config.ts': { icon: Settings, color: 'text-purple-600' },
    'vite.config.js': { icon: Settings, color: 'text-purple-600' },
    'tailwind.config.js': { icon: Palette, color: 'text-cyan-600' },
    'tailwind.config.ts': { icon: Palette, color: 'text-cyan-600' },
    'postcss.config.js': { icon: Settings, color: 'text-orange-600' },
    '.gitignore': { icon: GitBranch, color: 'text-orange-500' },
    '.env': { icon: Lock, color: 'text-yellow-600' },
    '.env.local': { icon: Lock, color: 'text-yellow-600' },
    '.env.development': { icon: Lock, color: 'text-yellow-600' },
    '.env.production': { icon: Lock, color: 'text-yellow-600' },
    'README.md': { icon: FileText, color: 'text-blue-500' },
    'CLAUDE.md': { icon: FileText, color: 'text-purple-500' },
  };

  const lowerName = name.toLowerCase();
  if (specialFiles[name]) {
    return specialFiles[name];
  }

  // Extension-based matching
  const extension = getFileExtension(name);
  const extensionMap: Record<string, FileIconConfig> = {
    // TypeScript/JavaScript
    ts: { icon: FileCode, color: 'text-blue-600' },
    tsx: { icon: FileCode, color: 'text-blue-500' },
    js: { icon: FileCode, color: 'text-yellow-600' },
    jsx: { icon: FileCode, color: 'text-yellow-500' },
    mjs: { icon: FileCode, color: 'text-yellow-600' },
    cjs: { icon: FileCode, color: 'text-yellow-600' },

    // Config/Data files
    json: { icon: FileJson, color: 'text-yellow-600' },
    yaml: { icon: FileJson, color: 'text-purple-500' },
    yml: { icon: FileJson, color: 'text-purple-500' },
    toml: { icon: FileJson, color: 'text-gray-600' },
    xml: { icon: FileCode, color: 'text-orange-500' },

    // Markup/Documentation
    md: { icon: FileText, color: 'text-blue-500' },
    mdx: { icon: FileText, color: 'text-blue-600' },
    txt: { icon: FileText, color: 'text-gray-500' },
    pdf: { icon: FileText, color: 'text-red-500' },

    // Styles
    css: { icon: Palette, color: 'text-blue-500' },
    scss: { icon: Palette, color: 'text-pink-500' },
    sass: { icon: Palette, color: 'text-pink-600' },
    less: { icon: Palette, color: 'text-blue-600' },

    // Web
    html: { icon: Globe, color: 'text-orange-600' },
    htm: { icon: Globe, color: 'text-orange-600' },
    svg: { icon: FileImage, color: 'text-yellow-500' },

    // Images
    png: { icon: FileImage, color: 'text-purple-500' },
    jpg: { icon: FileImage, color: 'text-purple-500' },
    jpeg: { icon: FileImage, color: 'text-purple-500' },
    gif: { icon: FileImage, color: 'text-purple-500' },
    webp: { icon: FileImage, color: 'text-purple-500' },
    ico: { icon: FileImage, color: 'text-gray-500' },

    // Data
    sql: { icon: Database, color: 'text-orange-600' },
    db: { icon: Database, color: 'text-blue-600' },
    sqlite: { icon: Database, color: 'text-blue-600' },

    // Templates
    ejs: { icon: LayoutTemplate, color: 'text-green-600' },
    hbs: { icon: LayoutTemplate, color: 'text-orange-500' },
    handlebars: { icon: LayoutTemplate, color: 'text-orange-500' },

    // Other code files
    py: { icon: FileCode, color: 'text-blue-500' },
    rb: { icon: FileCode, color: 'text-red-600' },
    go: { icon: FileCode, color: 'text-cyan-600' },
    rs: { icon: FileCode, color: 'text-orange-700' },
    java: { icon: FileCode, color: 'text-red-500' },
    c: { icon: FileCode, color: 'text-blue-700' },
    cpp: { icon: FileCode, color: 'text-blue-600' },
    h: { icon: FileCode, color: 'text-purple-600' },
    sh: { icon: FileCode, color: 'text-green-600' },
    bash: { icon: FileCode, color: 'text-green-600' },
  };

  if (extensionMap[extension]) {
    return extensionMap[extension];
  }

  // Default icon
  return { icon: File, color: 'text-gray-500' };
}

/**
 * Extract file extension from filename
 */
function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

/**
 * Check if a file should be hidden by default
 */
export function isHiddenFile(name: string): boolean {
  // Hidden files start with . (except .gitignore, .env files which we want to show)
  if (name.startsWith('.')) {
    const visibleDotFiles = [
      '.gitignore',
      '.env',
      '.env.local',
      '.env.development',
      '.env.production',
      '.eslintrc',
      '.prettierrc',
    ];
    return !visibleDotFiles.some((visible) => name.startsWith(visible));
  }

  // Common hidden directories
  const hiddenDirs = ['node_modules', '.git', '.vscode', 'dist', 'build', '.next', '.cache'];
  return hiddenDirs.includes(name);
}

/**
 * Get color class for file type
 */
export function getFileTypeColor(name: string, isDirectory: boolean): string {
  return getFileIcon(name, isDirectory).color;
}
