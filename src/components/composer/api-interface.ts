/**
 * Composer API Interface
 *
 * This file defines the API contract for the Composer Mode.
 * Implement these endpoints in your backend to enable full functionality.
 */

import type {
  ComposerFile,
  ComposerMention,
  ComposerGenerateRequest,
  ComposerGenerateResponse,
  ComposerApplyRequest,
  ComposerApplyResponse,
  FileSuggestion,
} from '@/types/composer';

/**
 * Base API configuration
 */
const API_BASE_URL = process.env.VITE_API_URL || 'http://localhost:6200/api';

/**
 * Generate files based on a natural language prompt
 *
 * POST /api/composer/generate
 */
export async function generateFiles(
  prompt: string,
  mentions: ComposerMention[] = [],
  context?: {
    openFiles?: string[];
    currentFile?: string;
    selectedText?: string;
  }
): Promise<ComposerGenerateResponse> {
  const response = await fetch(`${API_BASE_URL}/composer/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      mentions,
      context,
    } as ComposerGenerateRequest),
  });

  if (!response.ok) {
    throw new Error(`Failed to generate files: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Apply generated files to the workspace
 *
 * POST /api/composer/apply
 */
export async function applyFiles(
  sessionId: string,
  fileIds: string[],
  mode: 'all' | 'selected' = 'selected'
): Promise<ComposerApplyResponse> {
  const response = await fetch(`${API_BASE_URL}/composer/apply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sessionId,
      fileIds,
      mode,
    } as ComposerApplyRequest),
  });

  if (!response.ok) {
    throw new Error(`Failed to apply files: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Get file suggestions for @mentions
 *
 * GET /api/workspace/files?query={query}&type={type}
 */
export async function getFileSuggestions(
  query: string,
  type?: 'file' | 'folder' | 'symbol'
): Promise<FileSuggestion[]> {
  const params = new URLSearchParams({ query });
  if (type) {
    params.append('type', type);
  }

  const response = await fetch(
    `${API_BASE_URL}/workspace/files?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Failed to get file suggestions: ${response.statusText}`);
  }

  const data = await response.json();
  return data.files || [];
}

/**
 * Get status of a generation session
 *
 * GET /api/composer/session/{sessionId}
 */
export async function getSessionStatus(sessionId: string): Promise<{
  sessionId: string;
  status: 'generating' | 'completed' | 'error';
  files: ComposerFile[];
  progress: number;
  error?: string;
}> {
  const response = await fetch(`${API_BASE_URL}/composer/session/${sessionId}`);

  if (!response.ok) {
    throw new Error(`Failed to get session status: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Cancel a generation session
 *
 * DELETE /api/composer/session/{sessionId}
 */
export async function cancelSession(sessionId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/composer/session/${sessionId}`,
    {
      method: 'DELETE',
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to cancel session: ${response.statusText}`);
  }
}

/**
 * Example Backend Implementation (Express.js)
 *
 * ```typescript
 * import express from 'express';
 * import { generateCodeWithAI } from './ai-service';
 *
 * const router = express.Router();
 *
 * // Generate files endpoint
 * router.post('/composer/generate', async (req, res) => {
 *   try {
 *     const { prompt, mentions, context } = req.body;
 *
 *     // Call your AI service (e.g., OpenAI, Claude, etc.)
 *     const result = await generateCodeWithAI(prompt, mentions, context);
 *
 *     // Parse AI response into files
 *     const files: ComposerFile[] = result.files.map((file, idx) => ({
 *       id: `file-${idx}`,
 *       path: file.path,
 *       operation: file.operation,
 *       status: 'done',
 *       selected: true,
 *       content: file.content,
 *       diff: file.diff,
 *     }));
 *
 *     res.json({
 *       sessionId: generateSessionId(),
 *       files,
 *       estimatedTime: files.length * 1000,
 *       warnings: [],
 *     });
 *   } catch (error) {
 *     res.status(500).json({ error: error.message });
 *   }
 * });
 *
 * // Apply files endpoint
 * router.post('/composer/apply', async (req, res) => {
 *   try {
 *     const { sessionId, fileIds, mode } = req.body;
 *
 *     // Retrieve session files
 *     const session = await getSession(sessionId);
 *     const filesToApply = session.files.filter(f => fileIds.includes(f.id));
 *
 *     const appliedFiles: string[] = [];
 *     const failedFiles: Array<{ fileId: string; error: string }> = [];
 *
 *     // Apply each file
 *     for (const file of filesToApply) {
 *       try {
 *         if (file.operation === 'create') {
 *           await fs.writeFile(file.path, file.content);
 *         } else if (file.operation === 'modify') {
 *           await applyDiff(file.path, file.diff);
 *         } else if (file.operation === 'delete') {
 *           await fs.unlink(file.path);
 *         }
 *         appliedFiles.push(file.id);
 *       } catch (error) {
 *         failedFiles.push({ fileId: file.id, error: error.message });
 *       }
 *     }
 *
 *     res.json({
 *       success: failedFiles.length === 0,
 *       appliedFiles,
 *       failedFiles,
 *     });
 *   } catch (error) {
 *     res.status(500).json({ error: error.message });
 *   }
 * });
 *
 * // File suggestions endpoint
 * router.get('/workspace/files', async (req, res) => {
 *   try {
 *     const { query, type } = req.query;
 *
 *     // Search workspace files
 *     const files = await searchWorkspaceFiles(query, type);
 *
 *     res.json({ files });
 *   } catch (error) {
 *     res.status(500).json({ error: error.message });
 *   }
 * });
 *
 * export default router;
 * ```
 */

/**
 * Mock API Implementation (for development/testing)
 */
export const mockAPI = {
  async generateFiles(
    prompt: string,
    mentions: ComposerMention[] = []
  ): Promise<ComposerGenerateResponse> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Generate mock files based on prompt keywords
    const files: ComposerFile[] = [];

    if (prompt.toLowerCase().includes('component')) {
      files.push({
        id: 'file-1',
        path: 'src/components/NewComponent.tsx',
        operation: 'create',
        status: 'done',
        selected: true,
        content: `import React from 'react';\n\nexport function NewComponent() {\n  return <div>New Component</div>;\n}`,
      });
    }

    if (prompt.toLowerCase().includes('style') || prompt.toLowerCase().includes('css')) {
      files.push({
        id: 'file-2',
        path: 'src/components/NewComponent.module.css',
        operation: 'create',
        status: 'done',
        selected: true,
        content: `.container {\n  padding: 1rem;\n  background: white;\n}`,
      });
    }

    if (prompt.toLowerCase().includes('test')) {
      files.push({
        id: 'file-3',
        path: 'src/components/NewComponent.test.tsx',
        operation: 'create',
        status: 'done',
        selected: true,
        content: `import { render } from '@testing-library/react';\nimport { NewComponent } from './NewComponent';\n\ntest('renders component', () => {\n  render(<NewComponent />);\n});`,
      });
    }

    return {
      sessionId: `session-${Date.now()}`,
      files,
      estimatedTime: files.length * 1000,
      warnings: [],
    };
  },

  async applyFiles(
    sessionId: string,
    fileIds: string[]
  ): Promise<ComposerApplyResponse> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));

    return {
      success: true,
      appliedFiles: fileIds,
      failedFiles: [],
    };
  },

  async getFileSuggestions(query: string): Promise<FileSuggestion[]> {
    // Mock file suggestions
    const allFiles = [
      { type: 'file' as const, label: 'src/App.tsx', path: 'src/App.tsx', icon: '📄' },
      { type: 'file' as const, label: 'src/main.tsx', path: 'src/main.tsx', icon: '📄' },
      { type: 'folder' as const, label: 'src/components/', path: 'src/components/', icon: '📁' },
      { type: 'folder' as const, label: 'src/lib/', path: 'src/lib/', icon: '📁' },
      { type: 'symbol' as const, label: 'ComposerPanel', path: 'src/components/composer/ComposerPanel.tsx', icon: '🔧' },
    ];

    return allFiles.filter(f =>
      f.label.toLowerCase().includes(query.toLowerCase())
    );
  },
};
