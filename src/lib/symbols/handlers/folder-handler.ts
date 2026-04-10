/**
import { Check, Merge } from 'lucide-react';

 * Folder Handler for @Folder symbol
 * Handles directory listing and tree structure
 */

import { ParsedSymbol } from '../symbol-parser';

export interface FolderHandlerResult {
  success: boolean;
  tree?: FileTreeNode;
  files?: string[];
  error?: string;
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileTreeNode[];
  error?: string;
}

export interface FolderListOptions {
  recursive?: boolean;
  maxDepth?: number;
  includeHidden?: boolean;
  pattern?: string;
}

/**
 * Handle @Folder symbol references
 */
export class FolderHandler {
  private apiBaseUrl: string;
  private defaultMaxDepth: number = 3;

  constructor(apiBaseUrl: string = '/api') {
    this.apiBaseUrl = apiBaseUrl;
  }

  /**
   * Process @Folder symbol
   */
  async handle(
    symbol: ParsedSymbol,
    options: FolderListOptions = {}
  ): Promise<FolderHandlerResult> {
    const path = symbol.argument;

    if (!path) {
      return {
        success: false,
        error: '@Folder requires a path argument (e.g., @Folder:src)',
      };
    }

    // Parse options from argument if present
    const { folderPath, parsedOptions } = this.parseArgument(path);

    // Merge options
    const finalOptions: FolderListOptions = {
      ...options,
      ...parsedOptions,
    };

    // Validate path
    const validation = this.validatePath(folderPath);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      };
    }

    // Check if recursive listing is requested
    if (finalOptions.recursive) {
      return await this.handleRecursiveListing(folderPath, finalOptions);
    }

    return await this.handleFlatListing(folderPath, finalOptions);
  }

  /**
   * Parse argument to extract path and options
   * Format: path/to/folder or path/to/folder?recursive=true&maxDepth=2
   */
  private parseArgument(argument: string): {
    folderPath: string;
    parsedOptions: FolderListOptions;
  } {
    const [path, queryString] = argument.split('?');
    const parsedOptions: FolderListOptions = {};

    if (queryString) {
      const params = new URLSearchParams(queryString);

      if (params.has('recursive')) {
        parsedOptions.recursive = params.get('recursive') === 'true';
      }

      if (params.has('maxDepth')) {
        parsedOptions.maxDepth = parseInt(params.get('maxDepth') || '3', 10);
      }

      if (params.has('hidden')) {
        parsedOptions.includeHidden = params.get('hidden') === 'true';
      }

      if (params.has('pattern')) {
        parsedOptions.pattern = params.get('pattern') || undefined;
      }
    }

    return {
      folderPath: path.trim(),
      parsedOptions,
    };
  }

  /**
   * Handle flat directory listing (non-recursive)
   */
  private async handleFlatListing(
    path: string,
    options: FolderListOptions
  ): Promise<FolderHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/folders/list`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          path,
          includeHidden: options.includeHidden || false,
          pattern: options.pattern,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Failed to list directory: ${response.statusText}`,
        };
      }

      const data = await response.json();

      return {
        success: true,
        files: data.files || [],
        tree: this.convertToTreeNode(path, data.files || []),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error listing directory',
      };
    }
  }

  /**
   * Handle recursive directory listing
   */
  private async handleRecursiveListing(
    path: string,
    options: FolderListOptions
  ): Promise<FolderHandlerResult> {
    try {
      const maxDepth = options.maxDepth || this.defaultMaxDepth;

      const response = await fetch(`${this.apiBaseUrl}/folders/tree`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          path,
          maxDepth,
          includeHidden: options.includeHidden || false,
          pattern: options.pattern,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Failed to get directory tree: ${response.statusText}`,
        };
      }

      const data = await response.json();

      return {
        success: true,
        tree: data.tree,
        files: this.flattenTree(data.tree),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error getting directory tree',
      };
    }
  }

  /**
   * Convert flat file list to tree structure
   */
  private convertToTreeNode(path: string, files: string[]): FileTreeNode {
    const children: FileTreeNode[] = files.map((file) => ({
      name: file.split('/').pop() || file,
      path: `${path}/${file}`,
      type: file.endsWith('/') ? 'directory' : 'file',
    }));

    return {
      name: path.split('/').pop() || path,
      path,
      type: 'directory',
      children,
    };
  }

  /**
   * Flatten tree structure to file list
   */
  private flattenTree(node: FileTreeNode): string[] {
    const files: string[] = [];

    if (node.type === 'file') {
      files.push(node.path);
    }

    if (node.children) {
      for (const child of node.children) {
        files.push(...this.flattenTree(child));
      }
    }

    return files;
  }

  /**
   * Validate folder path
   */
  private validatePath(path: string): { valid: boolean; error?: string } {
    if (!path || path.trim().length === 0) {
      return { valid: false, error: 'Path cannot be empty' };
    }

    // Check for path traversal attempts
    if (path.includes('..')) {
      return { valid: false, error: 'Path traversal not allowed' };
    }

    return { valid: true };
  }

  /**
   * Check if folder exists
   */
  async folderExists(path: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/folders/exists`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ path }),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.exists === true;
    } catch {
      return false;
    }
  }

  /**
   * Get folder statistics
   */
  async getFolderStats(path: string): Promise<{
    success: boolean;
    fileCount?: number;
    directoryCount?: number;
    totalSize?: number;
    error?: string;
  }> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/folders/stats`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ path }),
      });

      if (!response.ok) {
        return { success: false, error: response.statusText };
      }

      const data = await response.json();
      return {
        success: true,
        fileCount: data.fileCount,
        directoryCount: data.directoryCount,
        totalSize: data.totalSize,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}
