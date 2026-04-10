/**
 * E2B Runtime - Server-Side Sandbox Fallback
 *
 * Provides cloud-based sandboxes for:
 * - Python workloads (WebContainer doesn't support Python)
 * - Docker containers
 * - Heavy compute tasks
 * - Fallback when WebContainer fails
 *
 * E2B (e2b.dev) provides secure, isolated environments
 * with full OS access and file system persistence.
 */

import { useState, useCallback, useEffect, useRef } from 'react';

import { vibeLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export interface E2BConfig {
  apiKey?: string;
  template?: E2BTemplate;
  timeout?: number;
  persistent?: boolean;
  onStdout?: (data: string) => void;
  onStderr?: (data: string) => void;
  onExit?: (code: number) => void;
}

export type E2BTemplate =
  | 'base'           // Basic Linux sandbox
  | 'python'         // Python 3.11+ with pip
  | 'nodejs'         // Node.js 20+ with npm
  | 'go'             // Go 1.21+
  | 'rust'           // Rust with cargo
  | 'docker'         // Docker-in-Docker
  | 'jupyter'        // Jupyter notebook
  | 'code-interpreter'; // AI code interpreter

export interface E2BSandbox {
  id: string;
  template: E2BTemplate;
  status: 'creating' | 'running' | 'stopped' | 'error';
  url?: string;
  createdAt: number;
}

export interface E2BFile {
  path: string;
  content: string;
  isDirectory: boolean;
}

export interface E2BProcess {
  pid: number;
  command: string;
  status: 'running' | 'completed' | 'failed';
  exitCode?: number;
  stdout: string[];
  stderr: string[];
}

export interface E2BResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================================================
// E2B Client Class
// ============================================================================

export class E2BClient {
  private apiKey: string;
  private baseUrl: string;
  private currentSandbox: E2BSandbox | null = null;
  private ws: WebSocket | null = null;
  private eventListeners: Map<string, Set<(data: any) => void>> = new Map();

  constructor(config: E2BConfig = {}) {
    this.apiKey = config.apiKey || import.meta.env.VITE_E2B_API_KEY || '';
    this.baseUrl = 'https://api.e2b.dev/v1';

    if (config.onStdout) this.on('stdout', config.onStdout);
    if (config.onStderr) this.on('stderr', config.onStderr);
    if (config.onExit) this.on('exit', config.onExit);
  }

  /**
   * Check if E2B is available (has API key)
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }

  /**
   * Create a new sandbox
   */
  async createSandbox(template: E2BTemplate = 'nodejs'): Promise<E2BResult<E2BSandbox>> {
    if (!this.isAvailable()) {
      return {
        success: false,
        error: 'E2B API key not configured. Set VITE_E2B_API_KEY environment variable.'
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/sandboxes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({ template })
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `Failed to create sandbox: ${error}` };
      }

      const data = await response.json();
      this.currentSandbox = {
        id: data.sandboxId,
        template,
        status: 'running',
        url: data.url,
        createdAt: Date.now()
      };

      // Connect WebSocket for real-time output
      await this.connectWebSocket(data.sandboxId);

      return { success: true, data: this.currentSandbox };
    } catch (error) {
      return {
        success: false,
        error: `E2B error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Connect to sandbox WebSocket for real-time output
   */
  private async connectWebSocket(sandboxId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const wsUrl = `wss://api.e2b.dev/v1/sandboxes/${sandboxId}/ws?apiKey=${this.apiKey}`;
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        vibeLogger.info('[E2B] WebSocket connected');
        resolve();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'stdout') {
            this.emit('stdout', data.content);
          } else if (data.type === 'stderr') {
            this.emit('stderr', data.content);
          } else if (data.type === 'exit') {
            this.emit('exit', data.exitCode);
          }
        } catch {
          // Non-JSON message, treat as stdout
          this.emit('stdout', event.data);
        }
      };

      this.ws.onerror = (error) => {
        vibeLogger.error('[E2B] WebSocket error:', error);
        reject(error);
      };

      this.ws.onclose = () => {
        vibeLogger.info('[E2B] WebSocket closed');
      };
    });
  }

  /**
   * Execute a command in the sandbox
   */
  async exec(command: string, args: string[] = []): Promise<E2BResult<E2BProcess>> {
    if (!this.currentSandbox) {
      return { success: false, error: 'No active sandbox. Call createSandbox() first.' };
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/sandboxes/${this.currentSandbox.id}/processes`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`
          },
          body: JSON.stringify({
            cmd: command,
            args,
            env: {}
          })
        }
      );

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error };
      }

      const data = await response.json();
      return {
        success: true,
        data: {
          pid: data.pid,
          command: `${command} ${args.join(' ')}`,
          status: 'running',
          stdout: [],
          stderr: []
        }
      };
    } catch (error) {
      return {
        success: false,
        error: `Exec error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Write a file to the sandbox
   */
  async writeFile(path: string, content: string): Promise<E2BResult> {
    if (!this.currentSandbox) {
      return { success: false, error: 'No active sandbox' };
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/sandboxes/${this.currentSandbox.id}/files`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`
          },
          body: JSON.stringify({ path, content })
        }
      );

      if (!response.ok) {
        return { success: false, error: await response.text() };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Write error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Read a file from the sandbox
   */
  async readFile(path: string): Promise<E2BResult<string>> {
    if (!this.currentSandbox) {
      return { success: false, error: 'No active sandbox' };
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/sandboxes/${this.currentSandbox.id}/files?path=${encodeURIComponent(path)}`,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`
          }
        }
      );

      if (!response.ok) {
        return { success: false, error: await response.text() };
      }

      const data = await response.json();
      return { success: true, data: data.content };
    } catch (error) {
      return {
        success: false,
        error: `Read error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * List directory contents
   */
  async listDir(path: string = '/'): Promise<E2BResult<E2BFile[]>> {
    if (!this.currentSandbox) {
      return { success: false, error: 'No active sandbox' };
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/sandboxes/${this.currentSandbox.id}/files/list?path=${encodeURIComponent(path)}`,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`
          }
        }
      );

      if (!response.ok) {
        return { success: false, error: await response.text() };
      }

      const data = await response.json();
      return { success: true, data: data.files };
    } catch (error) {
      return {
        success: false,
        error: `List error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Install packages (npm, pip, etc.)
   */
  async installPackages(
    packages: string[],
    manager: 'npm' | 'pip' | 'cargo' | 'go' = 'npm'
  ): Promise<E2BResult> {
    const commands: Record<string, { cmd: string; args: string[] }> = {
      npm: { cmd: 'npm', args: ['install', ...packages] },
      pip: { cmd: 'pip', args: ['install', ...packages] },
      cargo: { cmd: 'cargo', args: ['add', ...packages] },
      go: { cmd: 'go', args: ['get', ...packages] }
    };

    const { cmd, args } = commands[manager];
    return this.exec(cmd, args);
  }

  /**
   * Start a dev server
   */
  async startDevServer(
    command: string = 'npm',
    args: string[] = ['run', 'dev']
  ): Promise<E2BResult<{ port: number; url: string }>> {
    const execResult = await this.exec(command, args);
    if (!execResult.success) {
      return { success: false, error: execResult.error };
    }

    // E2B exposes ports on a URL like: https://{sandboxId}-{port}.e2b.dev
    const port = 3000; // Default Vite port
    const url = `https://${this.currentSandbox!.id}-${port}.e2b.dev`;

    return {
      success: true,
      data: { port, url }
    };
  }

  /**
   * Stop the sandbox
   */
  async stop(): Promise<void> {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    if (this.currentSandbox) {
      try {
        await fetch(
          `${this.baseUrl}/sandboxes/${this.currentSandbox.id}`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${this.apiKey}`
            }
          }
        );
      } catch (error) {
        vibeLogger.error('[E2B] Failed to stop sandbox:', error);
      }
      this.currentSandbox = null;
    }
  }

  /**
   * Event handling
   */
  on(event: string, callback: (data: any) => void): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
  }

  off(event: string, callback: (data: any) => void): void {
    this.eventListeners.get(event)?.delete(callback);
  }

  private emit(event: string, data: any): void {
    this.eventListeners.get(event)?.forEach(callback => callback(data));
  }

  /**
   * Get current sandbox
   */
  getSandbox(): E2BSandbox | null {
    return this.currentSandbox;
  }
}

// ============================================================================
// React Hooks
// ============================================================================

/**
 * Hook for using E2B sandbox
 */
export function useE2B(config: E2BConfig = {}) {
  const clientRef = useRef<E2BClient | null>(null);
  const [sandbox, setSandbox] = useState<E2BSandbox | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string[]>([]);

  // Initialize client
  useEffect(() => {
    clientRef.current = new E2BClient({
      ...config,
      onStdout: (data) => {
        setOutput(prev => [...prev, data]);
        config.onStdout?.(data);
      },
      onStderr: (data) => {
        setOutput(prev => [...prev, `[stderr] ${data}`]);
        config.onStderr?.(data);
      },
      onExit: (code) => {
        config.onExit?.(code);
      }
    });

    return () => {
      clientRef.current?.stop();
    };
  }, []);

  const create = useCallback(async (template: E2BTemplate = 'nodejs') => {
    if (!clientRef.current) return;

    setIsLoading(true);
    setError(null);

    const result = await clientRef.current.createSandbox(template);

    if (result.success) {
      setSandbox(result.data!);
    } else {
      setError(result.error || 'Failed to create sandbox');
    }

    setIsLoading(false);
    return result;
  }, []);

  const exec = useCallback(async (command: string, args: string[] = []) => {
    if (!clientRef.current) return { success: false, error: 'Client not initialized' };
    return clientRef.current.exec(command, args);
  }, []);

  const writeFile = useCallback(async (path: string, content: string) => {
    if (!clientRef.current) return { success: false, error: 'Client not initialized' };
    return clientRef.current.writeFile(path, content);
  }, []);

  const readFile = useCallback(async (path: string) => {
    if (!clientRef.current) return { success: false, error: 'Client not initialized' };
    return clientRef.current.readFile(path);
  }, []);

  const installPackages = useCallback(async (
    packages: string[],
    manager: 'npm' | 'pip' | 'cargo' | 'go' = 'npm'
  ) => {
    if (!clientRef.current) return { success: false, error: 'Client not initialized' };
    return clientRef.current.installPackages(packages, manager);
  }, []);

  const startDevServer = useCallback(async () => {
    if (!clientRef.current) return { success: false, error: 'Client not initialized' };
    return clientRef.current.startDevServer();
  }, []);

  const stop = useCallback(async () => {
    await clientRef.current?.stop();
    setSandbox(null);
    setOutput([]);
  }, []);

  const clearOutput = useCallback(() => {
    setOutput([]);
  }, []);

  return {
    // State
    sandbox,
    isLoading,
    error,
    output,
    isAvailable: clientRef.current?.isAvailable() ?? false,

    // Actions
    create,
    exec,
    writeFile,
    readFile,
    installPackages,
    startDevServer,
    stop,
    clearOutput
  };
}

// ============================================================================
// Hybrid Runtime Hook
// ============================================================================

export type RuntimeType = 'webcontainer' | 'e2b' | 'auto';

export interface HybridRuntimeConfig {
  preferredRuntime?: RuntimeType;
  e2bApiKey?: string;
  onRuntimeSwitch?: (from: RuntimeType, to: RuntimeType, reason: string) => void;
}

/**
 * Hybrid runtime hook that automatically falls back to E2B
 * when WebContainer is unavailable or for unsupported workloads.
 */
export function useHybridRuntime(config: HybridRuntimeConfig = {}) {
  const { preferredRuntime = 'auto', onRuntimeSwitch } = config;

  const [activeRuntime, setActiveRuntime] = useState<'webcontainer' | 'e2b'>('webcontainer');
  const [isWebContainerAvailable, setIsWebContainerAvailable] = useState(true);

  const e2b = useE2B({ apiKey: config.e2bApiKey });

  // Check WebContainer availability
  useEffect(() => {
    const checkWebContainer = async () => {
      try {
        // Check if WebContainer API is available
        const hasWebContainer = typeof window !== 'undefined' &&
          'crossOriginIsolated' in window &&
          window.crossOriginIsolated;

        setIsWebContainerAvailable(hasWebContainer);

        if (!hasWebContainer && preferredRuntime === 'auto') {
          switchToE2B('WebContainer not available (requires cross-origin isolation)');
        }
      } catch {
        setIsWebContainerAvailable(false);
        if (preferredRuntime === 'auto') {
          switchToE2B('WebContainer check failed');
        }
      }
    };

    checkWebContainer();
  }, [preferredRuntime]);

  const switchToE2B = useCallback((reason: string) => {
    if (activeRuntime !== 'e2b') {
      onRuntimeSwitch?.('webcontainer', 'e2b', reason);
      setActiveRuntime('e2b');
    }
  }, [activeRuntime, onRuntimeSwitch]);

  const switchToWebContainer = useCallback((reason: string) => {
    if (activeRuntime !== 'webcontainer' && isWebContainerAvailable) {
      onRuntimeSwitch?.('e2b', 'webcontainer', reason);
      setActiveRuntime('webcontainer');
    }
  }, [activeRuntime, isWebContainerAvailable, onRuntimeSwitch]);

  /**
   * Check if a workload should use E2B
   */
  const shouldUseE2B = useCallback((workload: {
    language?: string;
    requiresDocker?: boolean;
    requiresGpu?: boolean;
  }) => {
    // Python workloads always use E2B (WebContainer doesn't support Python)
    if (workload.language === 'python') return true;

    // Docker workloads use E2B
    if (workload.requiresDocker) return true;

    // GPU workloads use E2B
    if (workload.requiresGpu) return true;

    // WebContainer not available
    if (!isWebContainerAvailable) return true;

    return false;
  }, [isWebContainerAvailable]);

  return {
    activeRuntime,
    isWebContainerAvailable,
    e2b,
    switchToE2B,
    switchToWebContainer,
    shouldUseE2B
  };
}

// ============================================================================
// Singleton Export
// ============================================================================

export const e2bClient = new E2BClient();

export default E2BClient;
