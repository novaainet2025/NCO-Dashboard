// src/lib/vibe/sandbox/types.ts

export type SandboxProviderType = 'webcontainer' | 'e2b';

export interface SandboxInfo {
  sandboxId: string;
  provider: SandboxProviderType;
  url?: string;
  createdAt: Date;
  lastAccessed: Date;
}

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  success: boolean;
}

export interface SandboxConfig {
  apiKey?: string;
  timeoutMs?: number;
  cwd?: string;
}

export abstract class SandboxProvider {
  protected sandboxInfo: SandboxInfo | null = null;
  protected config: SandboxConfig;

  constructor(config: SandboxConfig = {}) {
    this.config = config;
  }

  abstract createSandbox(): Promise<SandboxInfo>;
  abstract runCommand(command: string): Promise<CommandResult>;
  abstract writeFile(path: string, content: string): Promise<void>;
  abstract readFile(path: string): Promise<string>;
  abstract listFiles(directory?: string): Promise<string[]>;
  abstract installPackages(packages: string[]): Promise<CommandResult>;
  abstract getSandboxUrl(): string | null;
  abstract terminate(): Promise<void>;
  abstract isAlive(): boolean;
  
  get info(): SandboxInfo | null {
    return this.sandboxInfo;
  }
}
