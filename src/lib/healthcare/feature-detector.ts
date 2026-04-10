/**
import { Check } from 'lucide-react';

 * NCO Auto Healthcare System - Feature Detector
 * Detects missing features and handles auto-installation
 */

import type { Feature, FeatureCategory, FeatureStatus, InstallAction } from './types';
import { toast } from '../toast';
import { ALL_AI_PROVIDERS } from '@/types/ai-provider';

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

/**
 * Feature definition with detection logic
 */
interface FeatureDefinition {
  id: string;
  name: string;
  description: string;
  category: FeatureCategory;
  detect: () => Promise<FeatureStatus>;
  install?: InstallAction;
  dependencies?: string[];
}

/**
 * Feature Detector Class
 */
export class FeatureDetector {
  private featureDefinitions: FeatureDefinition[] = [];
  private detectedFeatures: Map<string, Feature> = new Map();
  private installHistory: Array<{
    featureId: string;
    timestamp: number;
    success: boolean;
  }> = [];

  constructor() {
    this.registerDefaultFeatures();
  }

  /**
   * Register default features to detect
   */
  private registerDefaultFeatures() {
    // NCO Backend Features
    this.featureDefinitions.push({
      id: 'nco-gateway',
      name: 'NCO Gateway',
      description: 'NCO API Gateway for task submission and management',
      category: 'integration',
      detect: async () => {
        try {
          const response = await fetch('/health');
          return response.ok ? 'installed' : 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    this.featureDefinitions.push({
      id: 'nco-websocket',
      name: 'NCO WebSocket',
      description: 'Real-time WebSocket connection for streaming',
      category: 'integration',
      detect: async () => {
        return new Promise((resolve) => {
          try {
            // Use relative URL for Vite proxy in development, absolute for production
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = import.meta.env.DEV
              ? `${protocol}//${window.location.host}/nco-ws` // Vite proxy
              : import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201';

            const ws = new WebSocket(wsUrl);
            const timeout = setTimeout(() => {
              ws.close();
              resolve('missing');
            }, 3000);

            ws.onopen = () => {
              clearTimeout(timeout);
              ws.close();
              resolve('installed');
            };

            ws.onerror = () => {
              clearTimeout(timeout);
              // In dev mode, WebSocket errors are often due to HMR - check /health instead
              if (import.meta.env.DEV) {
                fetch('/health')
                  .then((r) => resolve(r.ok ? 'installed' : 'missing'))
                  .catch(() => resolve('missing'));
              } else {
                resolve('missing');
              }
            };
          } catch {
            resolve('missing');
          }
        });
      },
    });

    // AI Provider Features - Use /api/chat/ais endpoint for accurate detection
    const aiProviders = ALL_AI_PROVIDERS.filter(ai => ai !== 'gemini-api'); // gemini-api is handled separately
    aiProviders.forEach((ai) => {
      this.featureDefinitions.push({
        id: `ai-${ai}`,
        name: `${ai.charAt(0).toUpperCase() + ai.slice(1)} Provider`,
        description: `${ai} AI provider integration`,
        category: 'ai-provider',
        detect: async () => {
          try {
            // Use /api/chat/ais which returns actual AI provider status
            const response = await fetch('/api/chat/ais');
            if (!response.ok) return 'missing';
            const data = await response.json();
            const aiProvider = data.ais?.find((a: any) => a.id === ai);
            if (!aiProvider) return 'missing';
            return aiProvider.isRunning || aiProvider.status === 'running'
              ? 'installed'
              : 'missing';
          } catch {
            return 'missing';
          }
        },
      });
    });

    // Dashboard Plugin Features
    this.featureDefinitions.push({
      id: 'file-tree-plugin',
      name: 'File Tree Plugin',
      description: 'File browser and editor functionality',
      category: 'plugin',
      detect: async () => {
        try {
          const response = await fetch('/api/file-tree/workspaces');
          return response.ok ? 'installed' : 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    this.featureDefinitions.push({
      id: 'terminal-plugin',
      name: 'Terminal Plugin',
      description: 'In-browser terminal emulator',
      category: 'plugin',
      detect: async () => {
        try {
          // Check if xterm is available
          const xtermAvailable = await import('@xterm/xterm').then(() => true).catch(() => false);
          return xtermAvailable ? 'installed' : 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    this.featureDefinitions.push({
      id: 'monaco-editor',
      name: 'Monaco Editor',
      description: 'Code editor with syntax highlighting',
      category: 'plugin',
      detect: async () => {
        try {
          const monacoAvailable = await import('monaco-editor').then(() => true).catch(() => false);
          return monacoAvailable ? 'installed' : 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    // Monitoring Features
    this.featureDefinitions.push({
      id: 'rate-limit-manager',
      name: 'Rate Limit Manager',
      description: 'Manages AI provider rate limits',
      category: 'monitoring',
      detect: async () => {
        try {
          // Dynamic import with error handling
          const module =
            await import('@/../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager');
          if (module.getRateLimitManager) {
            module.getRateLimitManager();
            return 'installed';
          }
          return 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    this.featureDefinitions.push({
      id: 'issue-logger',
      name: 'Issue Logger',
      description: 'Automatic issue logging system',
      category: 'monitoring',
      detect: async () => {
        try {
          const { issueLogger } = await import('../issue-logger');
          return issueLogger ? 'installed' : 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    // UI Component Features
    this.featureDefinitions.push({
      id: 'chart-library',
      name: 'Chart Library',
      description: 'Recharts for data visualization',
      category: 'ui-component',
      detect: async () => {
        try {
          await import('recharts');
          return 'installed';
        } catch {
          return 'missing';
        }
      },
      install: {
        type: 'npm',
        command: 'npm install recharts',
      },
    });

    this.featureDefinitions.push({
      id: 'toast-notifications',
      name: 'Toast Notifications',
      description: 'Toast notification system',
      category: 'ui-component',
      detect: async () => {
        // Check if toast lib is available
        try {
          const { toast } = await import('../toast');
          return toast ? 'installed' : 'missing';
        } catch {
          return 'missing';
        }
      },
    });

    // Storage Features
    this.featureDefinitions.push({
      id: 'local-storage',
      name: 'Local Storage',
      description: 'Browser local storage availability',
      category: 'utility',
      detect: async () => {
        try {
          localStorage.setItem('_test', 'test');
          localStorage.removeItem('_test');
          return 'installed';
        } catch {
          return 'missing';
        }
      },
    });

    this.featureDefinitions.push({
      id: 'indexed-db',
      name: 'IndexedDB',
      description: 'IndexedDB for large data storage',
      category: 'utility',
      detect: async () => {
        try {
          const request = indexedDB.open('_test', 1);
          return new Promise((resolve) => {
            request.onsuccess = () => {
              indexedDB.deleteDatabase('_test');
              resolve('installed');
            };
            request.onerror = () => resolve('missing');
          });
        } catch {
          return 'missing';
        }
      },
    });
  }

  /**
   * Detect all features
   */
  async detectAll(): Promise<Feature[]> {
    const features: Feature[] = [];

    for (const def of this.featureDefinitions) {
      try {
        const status = await def.detect();
        const feature: Feature = {
          id: def.id,
          name: def.name,
          description: def.description,
          category: def.category,
          status,
          dependencies: def.dependencies || [],
          installAction: def.install,
        };

        features.push(feature);
        this.detectedFeatures.set(def.id, feature);
      } catch (error) {
        // [REMOVED] console.error(`[FeatureDetector] Failed to detect ${def.id}:`, error);
        features.push({
          id: def.id,
          name: def.name,
          description: def.description,
          category: def.category,
          status: 'missing',
          dependencies: def.dependencies || [],
        });
      }
    }

    return features;
  }

  /**
   * Get missing features
   */
  async getMissingFeatures(): Promise<Feature[]> {
    const all = await this.detectAll();
    return all.filter((f) => f.status === 'missing');
  }

  /**
   * Get features by category
   */
  async getFeaturesByCategory(category: FeatureCategory): Promise<Feature[]> {
    const all = await this.detectAll();
    return all.filter((f) => f.category === category);
  }

  /**
   * Check if a specific feature is installed
   */
  async isFeatureInstalled(featureId: string): Promise<boolean> {
    const def = this.featureDefinitions.find((d) => d.id === featureId);
    if (!def) return false;

    const status = await def.detect();
    return status === 'installed';
  }

  /**
   * Install a feature (if install action is available)
   */
  async installFeature(featureId: string): Promise<boolean> {
    const feature = this.detectedFeatures.get(featureId);
    if (!feature || !feature.installAction) {
      // [REMOVED] console.warn(`[FeatureDetector] Cannot install ${featureId} - no install action`);
      return false;
    }

    // [REMOVED] console.log(`[FeatureDetector] Installing feature: ${featureId}`);
    toast.info(`Installing ${feature.name}...`);

    try {
      switch (feature.installAction.type) {
        case 'npm':
          // NPM install - show instructions (can't run npm from browser)
          toast.info(`To install ${feature.name}, run: ${feature.installAction.command}`);
          // [REMOVED] console.log(`[FeatureDetector] NPM command: ${feature.installAction.command}`);
          // Log to localStorage for later execution
          this.queueInstallCommand(feature.installAction.command!);
          break;

        case 'api':
          // Call API endpoint
          if (feature.installAction.endpoint) {
            const response = await fetch(feature.installAction.endpoint, {
              method: 'POST',
            });
            if (!response.ok) throw new Error('API install failed');
          }
          break;

        case 'script':
          // Execute script via backend
          if (feature.installAction.command) {
            await fetch('/api/admin/execute', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ command: feature.installAction.command }),
            });
          }
          break;

        default:
        // [REMOVED] console.warn(`[FeatureDetector] Unknown install type: ${feature.installAction.type}`);
      }

      // Verify installation
      if (feature.installAction.postInstallCheck) {
        const success = await feature.installAction.postInstallCheck();
        if (!success) throw new Error('Post-install check failed');
      }

      this.installHistory.push({
        featureId,
        timestamp: Date.now(),
        success: true,
      });
      toast.success(`${feature.name} installed successfully`);
      return true;
    } catch (error) {
      // [REMOVED] console.error(`[FeatureDetector] Install failed for ${featureId}:`, error);
      this.installHistory.push({
        featureId,
        timestamp: Date.now(),
        success: false,
      });
      toast.error(`Failed to install ${feature.name}`);
      return false;
    }
  }

  /**
   * Queue install command for later execution
   */
  private queueInstallCommand(command: string) {
    const queue = JSON.parse(localStorage.getItem('nco_install_queue') || '[]');
    if (!queue.includes(command)) {
      queue.push(command);
      localStorage.setItem('nco_install_queue', JSON.stringify(queue));
    }
  }

  /**
   * Get queued install commands
   */
  getQueuedInstallCommands(): string[] {
    return JSON.parse(localStorage.getItem('nco_install_queue') || '[]');
  }

  /**
   * Clear queued install commands
   */
  clearInstallQueue() {
    localStorage.removeItem('nco_install_queue');
  }

  /**
   * Register a custom feature definition
   */
  registerFeature(definition: FeatureDefinition) {
    this.featureDefinitions.push(definition);
  }

  /**
   * Get install history
   */
  getInstallHistory() {
    return [...this.installHistory];
  }

  /**
   * Get all detected features
   */
  getAllFeatures(): Feature[] {
    return Array.from(this.detectedFeatures.values());
  }

  /**
   * Get feature by ID
   */
  getFeature(id: string): Feature | undefined {
    return this.detectedFeatures.get(id);
  }
}

/**
 * Singleton instance
 */
export const featureDetector = new FeatureDetector();
