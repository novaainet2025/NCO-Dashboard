/**
import { Check } from 'lucide-react';

 * File Handler for @File symbol
 * Handles file reading and glob pattern matching
 */

import { ParsedSymbol } from '../symbol-parser';

export interface FileHandlerResult {
  success: boolean;
  files: FileContent[];
  error?: string;
}

export interface FileContent {
  path: string;
  content: string;
  size: number;
  mimeType?: string;
  error?: string;
}

/**
 * Handle @File symbol references
 */
export class FileHandler {
  private apiBaseUrl: string;

  constructor(apiBaseUrl: string = '/api') {
    this.apiBaseUrl = apiBaseUrl;
  }

  /**
   * Process @File symbol
   */
  async handle(symbol: ParsedSymbol): Promise<FileHandlerResult> {
    const path = symbol.argument;

    if (!path) {
      return {
        success: false,
        files: [],
        error: '@File requires a path argument (e.g., @File:src/main.ts)',
      };
    }

    // Check if path contains glob pattern
    if (this.isGlobPattern(path)) {
      return await this.handleGlobPattern(path);
    }

    // Handle single file
    return await this.handleSingleFile(path);
  }

  /**
   * Check if path contains glob patterns
   */
  private isGlobPattern(path: string): boolean {
    return /[*?[\]{}]/.test(path);
  }

  /**
   * Handle single file read
   */
  private async handleSingleFile(path: string): Promise<FileHandlerResult> {
    try {
      // Validate file path
      const validation = this.validatePath(path);
      if (!validation.valid) {
        return {
          success: false,
          files: [],
          error: validation.error,
        };
      }

      const response = await fetch(`${this.apiBaseUrl}/files/read`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ path }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          files: [],
          error: errorData.error || `Failed to read file: ${response.statusText}`,
        };
      }

      const fileData = await response.json();

      return {
        success: true,
        files: [
          {
            path,
            content: fileData.content,
            size: fileData.size,
            mimeType: fileData.mimeType,
          },
        ],
      };
    } catch (error) {
      return {
        success: false,
        files: [],
        error: error instanceof Error ? error.message : 'Unknown error reading file',
      };
    }
  }

  /**
   * Handle glob pattern matching
   */
  private async handleGlobPattern(pattern: string): Promise<FileHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/files/glob`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pattern }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          files: [],
          error: errorData.error || `Failed to match pattern: ${response.statusText}`,
        };
      }

      const data = await response.json();
      const files: FileContent[] = [];

      // Read each matched file
      for (const filePath of data.files || []) {
        const fileResult = await this.handleSingleFile(filePath);
        if (fileResult.success && fileResult.files.length > 0) {
          files.push(fileResult.files[0]);
        } else {
          files.push({
            path: filePath,
            content: '',
            size: 0,
            error: fileResult.error || 'Failed to read file',
          });
        }
      }

      return {
        success: true,
        files,
      };
    } catch (error) {
      return {
        success: false,
        files: [],
        error: error instanceof Error ? error.message : 'Unknown error matching pattern',
      };
    }
  }

  /**
   * Validate file path
   */
  private validatePath(path: string): { valid: boolean; error?: string } {
    if (!path || path.trim().length === 0) {
      return { valid: false, error: 'Path cannot be empty' };
    }

    // Check for path traversal attempts
    if (path.includes('..')) {
      return { valid: false, error: 'Path traversal not allowed' };
    }

    // Check for absolute paths (might be valid depending on system)
    // This is a basic check - adjust based on your requirements
    if (path.startsWith('/') || /^[A-Z]:/i.test(path)) {
      // Absolute path - might want to restrict this
      // For now, we'll allow it but you can change this logic
    }

    return { valid: true };
  }

  /**
   * Check if file exists
   */
  async fileExists(path: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/files/exists`, {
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
   * Get file metadata without reading content
   */
  async getFileMetadata(path: string): Promise<{
    exists: boolean;
    size?: number;
    mimeType?: string;
    error?: string;
  }> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/files/metadata`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ path }),
      });

      if (!response.ok) {
        return { exists: false, error: response.statusText };
      }

      const data = await response.json();
      return {
        exists: true,
        size: data.size,
        mimeType: data.mimeType,
      };
    } catch (error) {
      return {
        exists: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}
