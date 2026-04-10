/**
 * BYOK (Bring Your Own Key) Manager
 *
 * Per-user API key management stored in localStorage only.
 * Keys are never sent to NCO servers — only used client-side
 * for direct API calls to AI providers and deployment targets.
 */

// ============================================================================
// Types
// ============================================================================

export interface BYOKProvider {
  id: string;
  name: string;
  description: string;
  keyPattern?: RegExp;
  keyPlaceholder: string;
  docsUrl: string;
}

export interface StoredKey {
  providerId: string;
  key: string;
  addedAt: number;
  lastUsedAt: number | null;
}

// ============================================================================
// Supported Providers
// ============================================================================

export const BYOK_PROVIDERS: BYOKProvider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    description: 'GPT-4, GPT-3.5 API access',
    keyPattern: /^sk-[A-Za-z0-9]{20,}$/,
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    description: 'Claude API access',
    keyPattern: /^sk-ant-[A-Za-z0-9-]{20,}$/,
    keyPlaceholder: 'sk-ant-...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    id: 'netlify',
    name: 'Netlify',
    description: 'Deploy to Netlify',
    keyPlaceholder: 'Personal access token',
    docsUrl: 'https://app.netlify.com/user/applications#personal-access-tokens',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    description: 'Deploy to Vercel',
    keyPlaceholder: 'API token',
    docsUrl: 'https://vercel.com/account/tokens',
  },
  {
    id: 'github',
    name: 'GitHub',
    description: 'GitHub API access for import/export',
    keyPattern: /^gh[ps]_[A-Za-z0-9]{20,}$/,
    keyPlaceholder: 'ghp_...',
    docsUrl: 'https://github.com/settings/tokens',
  },
];

// ============================================================================
// BYOK Manager
// ============================================================================

const STORAGE_KEY = 'vibe-byok-keys';

export class BYOKManager {
  /**
   * Get all stored keys
   */
  getAll(): StoredKey[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }

  /**
   * Get key for a specific provider
   */
  getKey(providerId: string): string | null {
    const keys = this.getAll();
    const found = keys.find(k => k.providerId === providerId);
    return found?.key || null;
  }

  /**
   * Save a key for a provider
   */
  saveKey(providerId: string, key: string): void {
    const keys = this.getAll();
    const existingIdx = keys.findIndex(k => k.providerId === providerId);

    if (existingIdx >= 0) {
      keys[existingIdx].key = key;
      keys[existingIdx].addedAt = Date.now();
    } else {
      keys.push({
        providerId,
        key,
        addedAt: Date.now(),
        lastUsedAt: null,
      });
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }

  /**
   * Remove a key
   */
  removeKey(providerId: string): void {
    const keys = this.getAll().filter(k => k.providerId !== providerId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }

  /**
   * Check if a key exists for a provider
   */
  hasKey(providerId: string): boolean {
    return this.getKey(providerId) !== null;
  }

  /**
   * Mark a key as recently used
   */
  markUsed(providerId: string): void {
    const keys = this.getAll();
    const found = keys.find(k => k.providerId === providerId);
    if (found) {
      found.lastUsedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
    }
  }

  /**
   * Validate a key format against provider pattern
   */
  validateFormat(providerId: string, key: string): boolean {
    const provider = BYOK_PROVIDERS.find(p => p.id === providerId);
    if (!provider?.keyPattern) return true; // No pattern = accept any
    return provider.keyPattern.test(key);
  }

  /**
   * Get provider info
   */
  getProvider(providerId: string): BYOKProvider | undefined {
    return BYOK_PROVIDERS.find(p => p.id === providerId);
  }

  /**
   * Get all providers with their key status
   */
  getProvidersWithStatus(): Array<BYOKProvider & { hasKey: boolean; lastUsed: number | null }> {
    const keys = this.getAll();
    return BYOK_PROVIDERS.map(provider => {
      const stored = keys.find(k => k.providerId === provider.id);
      return {
        ...provider,
        hasKey: !!stored,
        lastUsed: stored?.lastUsedAt || null,
      };
    });
  }

  /**
   * Clear all stored keys
   */
  clearAll(): void {
    localStorage.removeItem(STORAGE_KEY);
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const byokManager = new BYOKManager();
export default byokManager;
