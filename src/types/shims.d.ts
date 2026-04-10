// Global shims for browser-like APIs and import.meta.env in Vite build

// Minimal env typing
interface ImportMeta {
  env: Record<string, string | undefined>;
}

// Browser globals used in code paths
declare const window: any;
declare const document: any;

// Fetch HeadersInit fallback for TS DOM lib gaps in some build contexts
type HeadersInit = Record<string, string> | string[] | Array<[string, string]>;

// Node.js modules used in server-side code
declare module 'node-fetch' {
  const fetch: typeof globalThis.fetch;
  export default fetch;
}

declare module 'pngjs' {
  export const PNG: any;
}

// WebContainer API (optional feature - not always installed)
declare module '@webcontainer/api' {
  export interface WebContainerProcess {
    exit: Promise<number>;
    kill: () => void;
    output: ReadableStream<string>;
    input: WritableStream<string>;
  }

  export interface SpawnOptions {
    env?: Record<string, string>;
    cwd?: string;
    terminal?: { cols: number; rows: number };
  }

  export interface FileSystemTree {
    [path: string]: {
      file?: { contents: string | Uint8Array };
      directory?: FileSystemTree;
    };
  }

  export interface WebContainer {
    mount(tree: FileSystemTree): Promise<void>;
    spawn(command: string, args?: string[], options?: SpawnOptions): Promise<WebContainerProcess>;
    fs: {
      readFile(path: string, encoding?: string): Promise<string | Uint8Array>;
      writeFile(path: string, contents: string | Uint8Array): Promise<void>;
      readdir(path: string): Promise<string[]>;
      mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
      rm(path: string, options?: { recursive?: boolean; force?: boolean }): Promise<void>;
    };
    on(event: 'server-ready', callback: (port: number, url: string) => void): void;
    on(event: 'error', callback: (error: Error) => void): void;
    teardown(): void;
  }

  export const WebContainer: {
    boot(): Promise<WebContainer>;
  };
}
