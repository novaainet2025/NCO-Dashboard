/**
 * Deploy Manager
 *
 * BYOK (Bring Your Own Key) deployment abstraction.
 * Supports Netlify, Vercel, and zip export.
 * Based on bolt.diy + dyad patterns.
 */

// ============================================================================
// Types
// ============================================================================

export type DeployTarget = 'netlify' | 'vercel' | 'zip';

export type DeployStatus =
  | 'idle'
  | 'preparing'
  | 'uploading'
  | 'building'
  | 'deployed'
  | 'error';

export interface DeployConfig {
  target: DeployTarget;
  /** API token (stored in localStorage only, never sent to backend) */
  token?: string;
  /** Site name / project name */
  siteName?: string;
  /** Custom domain */
  customDomain?: string;
  /** Build command override */
  buildCommand?: string;
  /** Output directory override */
  outputDir?: string;
}

export interface DeployResult {
  success: boolean;
  url?: string;
  deployId?: string;
  error?: string;
  duration: number;
}

export interface DeployState {
  status: DeployStatus;
  progress: number;
  message: string;
  result: DeployResult | null;
}

// ============================================================================
// BYOK Key Manager
// ============================================================================

const STORAGE_KEY = 'vibe-deploy-keys';

export interface BYOKKeys {
  netlify?: string;
  vercel?: string;
}

/** Get stored API keys (localStorage only) */
export function getBYOKKeys(): BYOKKeys {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

/** Save API key (localStorage only) */
export function saveBYOKKey(target: DeployTarget, token: string): void {
  const keys = getBYOKKeys();
  if (target === 'netlify' || target === 'vercel') {
    keys[target] = token;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

/** Remove API key */
export function removeBYOKKey(target: DeployTarget): void {
  const keys = getBYOKKeys();
  if (target === 'netlify' || target === 'vercel') {
    delete keys[target];
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

/** Check if a key is stored */
export function hasBYOKKey(target: DeployTarget): boolean {
  const keys = getBYOKKeys();
  if (target === 'netlify') return !!keys.netlify;
  if (target === 'vercel') return !!keys.vercel;
  return true; // zip doesn't need a key
}

// ============================================================================
// Deploy Manager
// ============================================================================

export class DeployManager {
  private state: DeployState = {
    status: 'idle',
    progress: 0,
    message: '',
    result: null,
  };

  private onStateChange?: (state: DeployState) => void;

  constructor(onStateChange?: (state: DeployState) => void) {
    this.onStateChange = onStateChange;
  }

  private updateState(updates: Partial<DeployState>): void {
    this.state = { ...this.state, ...updates };
    this.onStateChange?.({ ...this.state });
  }

  /**
   * Deploy project files to the specified target
   */
  async deploy(
    files: Record<string, string>,
    config: DeployConfig
  ): Promise<DeployResult> {
    const startTime = Date.now();

    try {
      this.updateState({ status: 'preparing', progress: 10, message: 'Preparing deployment...' });

      switch (config.target) {
        case 'zip':
          return await this.deployZip(files, config, startTime);
        case 'netlify':
          return await this.deployNetlify(files, config, startTime);
        case 'vercel':
          return await this.deployVercel(files, config, startTime);
        default:
          throw new Error(`Unknown deploy target: ${config.target}`);
      }
    } catch (error) {
      const result: DeployResult = {
        success: false,
        error: error instanceof Error ? error.message : 'Deployment failed',
        duration: Date.now() - startTime,
      };
      this.updateState({ status: 'error', progress: 0, message: result.error!, result });
      return result;
    }
  }

  /**
   * Export as zip download
   */
  private async deployZip(
    files: Record<string, string>,
    config: DeployConfig,
    startTime: number
  ): Promise<DeployResult> {
    this.updateState({ progress: 50, message: 'Creating zip archive...' });

    const { exportProjectAsZip } = await import('./export-utils');
    const name = config.siteName || 'vibe-project';
    await exportProjectAsZip(name, files);

    const result: DeployResult = {
      success: true,
      duration: Date.now() - startTime,
    };

    this.updateState({ status: 'deployed', progress: 100, message: 'Download started!', result });
    return result;
  }

  /**
   * Deploy to Netlify via API
   */
  private async deployNetlify(
    files: Record<string, string>,
    config: DeployConfig,
    startTime: number
  ): Promise<DeployResult> {
    const token = config.token || getBYOKKeys().netlify;
    if (!token) {
      throw new Error('Netlify API token required. Add your token in Settings.');
    }

    this.updateState({ progress: 30, message: 'Creating Netlify site...' });

    // Create a new site or get existing
    const siteResponse = await fetch('https://api.netlify.com/api/v1/sites', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: config.siteName,
      }),
    });

    if (!siteResponse.ok) {
      const err = await siteResponse.json().catch(() => ({}));
      throw new Error(err.message || `Netlify API error: ${siteResponse.status}`);
    }

    const site = await siteResponse.json();

    this.updateState({ status: 'uploading', progress: 50, message: 'Uploading files...' });

    // Create deploy with file digest
    const fileDigests: Record<string, string> = {};
    const fileContents: Record<string, string> = {};
    for (const [path, content] of Object.entries(files)) {
      // Simple hash for digest
      const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(content));
      const hashHex = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
      fileDigests[`/${path}`] = hashHex;
      fileContents[hashHex] = content;
    }

    const deployResponse = await fetch(`https://api.netlify.com/api/v1/sites/${site.id}/deploys`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: fileDigests,
      }),
    });

    if (!deployResponse.ok) {
      throw new Error(`Deploy creation failed: ${deployResponse.status}`);
    }

    const deploy = await deployResponse.json();

    this.updateState({ status: 'building', progress: 70, message: 'Uploading file contents...' });

    // Upload required files
    const requiredFiles = deploy.required || [];
    for (const hash of requiredFiles) {
      const content = fileContents[hash];
      if (content) {
        await fetch(`https://api.netlify.com/api/v1/deploys/${deploy.id}/files/${hash}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/octet-stream',
          },
          body: content,
        });
      }
    }

    this.updateState({ progress: 90, message: 'Finalizing deployment...' });

    const result: DeployResult = {
      success: true,
      url: site.ssl_url || site.url || `https://${site.subdomain}.netlify.app`,
      deployId: deploy.id,
      duration: Date.now() - startTime,
    };

    this.updateState({ status: 'deployed', progress: 100, message: 'Deployed to Netlify!', result });
    return result;
  }

  /**
   * Deploy to Vercel via API
   */
  private async deployVercel(
    files: Record<string, string>,
    config: DeployConfig,
    startTime: number
  ): Promise<DeployResult> {
    const token = config.token || getBYOKKeys().vercel;
    if (!token) {
      throw new Error('Vercel API token required. Add your token in Settings.');
    }

    this.updateState({ progress: 30, message: 'Creating Vercel deployment...' });

    // Convert files to Vercel format
    const vercelFiles = Object.entries(files).map(([path, content]) => ({
      file: path,
      data: btoa(unescape(encodeURIComponent(content))),
      encoding: 'base64' as const,
    }));

    this.updateState({ status: 'uploading', progress: 50, message: 'Uploading to Vercel...' });

    const response = await fetch('https://api.vercel.com/v13/deployments', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: config.siteName || 'vibe-project',
        files: vercelFiles,
        projectSettings: {
          framework: 'vite',
          buildCommand: config.buildCommand || 'npm run build',
          outputDirectory: config.outputDir || 'dist',
        },
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `Vercel API error: ${response.status}`);
    }

    const deployment = await response.json();

    this.updateState({ status: 'building', progress: 80, message: 'Building on Vercel...' });

    const result: DeployResult = {
      success: true,
      url: `https://${deployment.url}`,
      deployId: deployment.id,
      duration: Date.now() - startTime,
    };

    this.updateState({ status: 'deployed', progress: 100, message: 'Deployed to Vercel!', result });
    return result;
  }

  /** Get current state */
  getState(): DeployState {
    return { ...this.state };
  }

  /** Reset state */
  reset(): void {
    this.state = { status: 'idle', progress: 0, message: '', result: null };
    this.onStateChange?.(this.state);
  }
}

// ============================================================================
// Singleton
// ============================================================================

let deployManagerInstance: DeployManager | null = null;

export function getDeployManager(onStateChange?: (state: DeployState) => void): DeployManager {
  if (!deployManagerInstance) {
    deployManagerInstance = new DeployManager(onStateChange);
  }
  return deployManagerInstance;
}

export default getDeployManager;
