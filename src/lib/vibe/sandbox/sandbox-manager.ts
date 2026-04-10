// src/lib/vibe/sandbox/sandbox-manager.ts
import { SandboxProvider, SandboxProviderType } from './types';
import { E2BProvider } from './providers/e2b-provider';
import { vibeLogger } from '../../logger';

// TODO: Import WebContainerProvider when refactored into this interface
// import { WebContainerProvider } from './providers/webcontainer-provider';

class SandboxManager {
  private activeProvider: SandboxProvider | null = null;
  
  // Singleton instance
  private static instance: SandboxManager;

  private constructor() {}

  static getInstance(): SandboxManager {
    if (!SandboxManager.instance) {
      SandboxManager.instance = new SandboxManager();
    }
    return SandboxManager.instance;
  }

  async initializeProvider(type: SandboxProviderType): Promise<SandboxProvider> {
    if (this.activeProvider) {
      // Check if same type
      if (this.activeProvider instanceof E2BProvider && type === 'e2b') {
        return this.activeProvider;
      }
      // Switch provider: terminate old one
      await this.activeProvider.terminate();
    }

    vibeLogger.info(`[SandboxManager] Initializing provider: ${type}`);

    switch (type) {
      case 'e2b':
        this.activeProvider = new E2BProvider();
        break;
      case 'webcontainer':
        // this.activeProvider = new WebContainerProvider();
        throw new Error('WebContainer provider interface not yet fully migrated. Use useVibeProject hook for now.');
      default:
        throw new Error(`Unknown provider type: ${type}`);
    }

    await this.activeProvider.createSandbox();
    return this.activeProvider;
  }

  getProvider(): SandboxProvider | null {
    return this.activeProvider;
  }

  async terminate(): Promise<void> {
    if (this.activeProvider) {
      await this.activeProvider.terminate();
      this.activeProvider = null;
    }
  }
}

export const sandboxManager = SandboxManager.getInstance();
