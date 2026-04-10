// src/lib/vibe/sandbox/providers/e2b-provider.ts
// @ts-expect-error - optional dependency, not always installed
import { Sandbox } from '@e2b/code-interpreter';
import { SandboxProvider, SandboxInfo, CommandResult } from '../types';
import { vibeLogger } from '../../../logger';

export class E2BProvider extends SandboxProvider {
  private sandbox: Sandbox | null = null;
  private existingFiles: Set<string> = new Set();

  async createSandbox(): Promise<SandboxInfo> {
    try {
      if (this.sandbox) {
        await this.terminate();
      }
      this.existingFiles.clear();

      vibeLogger.debug('[E2BProvider] Creating E2B sandbox...');
      
      // E2B API Key should be provided via config or env
      // In NCO, we might use a proxy or direct env
      const apiKey = this.config.apiKey || import.meta.env.VITE_E2B_API_KEY;
      
      if (!apiKey) {
        throw new Error('E2B API Key not found. Please set VITE_E2B_API_KEY.');
      }

      this.sandbox = await Sandbox.create({
        apiKey,
        timeoutMs: this.config.timeoutMs || 300000 // 5 min default
      });
      
      const sandboxId = this.sandbox.sandboxId;
      // Default Vite port 5173
      const host = this.sandbox.getHost(5173);

      this.sandboxInfo = {
        sandboxId,
        provider: 'e2b',
        url: `https://${host}`,
        createdAt: new Date(),
        lastAccessed: new Date()
      };

      vibeLogger.info(`[E2BProvider] Sandbox created: ${sandboxId}`);
      return this.sandboxInfo;

    } catch (error) {
      vibeLogger.error('[E2BProvider] Error creating sandbox:', error);
      throw error;
    }
  }

  async runCommand(command: string): Promise<CommandResult> {
    if (!this.sandbox) throw new Error('No active sandbox');

    vibeLogger.debug(`[E2BProvider] Running command: ${command}`);

    // Use Python wrapper for reliable execution and output capture in E2B Code Interpreter
    const result = await this.sandbox.runCode(`
import subprocess
import os

# Set working directory if configured
cwd = "${this.config.cwd || '/home/user/app'}"
if not os.path.exists(cwd):
    os.makedirs(cwd, exist_ok=True)
os.chdir(cwd)

result = subprocess.run(${JSON.stringify(command.split(' '))},
                      capture_output=True,
                      text=True,
                      shell=False)

print(result.stdout)
if result.stderr:
    print("STDERR_MARKER")
    print(result.stderr)
print(f"EXIT_CODE_MARKER: {result.returncode}")
    `);
    
    // Parse the output
    const fullOutput = result.logs.stdout.join('\n');
    const stderrMarkerIndex = fullOutput.indexOf("STDERR_MARKER");
    const exitCodeMarkerIndex = fullOutput.indexOf("EXIT_CODE_MARKER: ");
    
    let stdout = fullOutput;
    let stderr = "";
    let exitCode = 0;

    if (exitCodeMarkerIndex !== -1) {
        exitCode = parseInt(fullOutput.substring(exitCodeMarkerIndex + 18).trim());
        stdout = fullOutput.substring(0, exitCodeMarkerIndex).trim();
    }
    
    if (stderrMarkerIndex !== -1) {
        stderr = stdout.substring(stderrMarkerIndex + 13).trim();
        stdout = stdout.substring(0, stderrMarkerIndex).trim();
    }

    return {
      stdout,
      stderr,
      exitCode: result.error ? 1 : exitCode,
      success: !result.error && exitCode === 0
    };
  }

  async writeFile(path: string, content: string): Promise<void> {
    if (!this.sandbox) throw new Error('No active sandbox');

    const fullPath = path.startsWith('/') ? path : `/home/user/app/${path}`;
    
    // E2B SDK filesystem API
    if (this.sandbox.files && typeof this.sandbox.files.write === 'function') {
      await this.sandbox.files.write(fullPath, content);
    } else {
        // Fallback
        await this.sandbox.runCode(`
import os
os.makedirs(os.path.dirname("${fullPath}"), exist_ok=True)
with open("${fullPath}", 'w') as f:
    f.write(${JSON.stringify(content)})
        `);
    }
    this.existingFiles.add(path);
  }

  async readFile(path: string): Promise<string> {
    if (!this.sandbox) throw new Error('No active sandbox');
    const fullPath = path.startsWith('/') ? path : `/home/user/app/${path}`;
    return await this.sandbox.files.read(fullPath);
  }

  async listFiles(directory: string = '/home/user/app'): Promise<string[]> {
    if (!this.sandbox) throw new Error('No active sandbox');
    // Simple implementation via Python
    const result = await this.sandbox.runCode(`
import os
import json
files = []
for root, dirs, filenames in os.walk("${directory}"):
    dirs[:] = [d for d in dirs if d not in ['node_modules', '.git', 'dist']]
    for f in filenames:
        files.append(os.path.relpath(os.path.join(root, f), "${directory}"))
print(json.dumps(files))
    `);
    try {
        return JSON.parse(result.logs.stdout.join(''));
    } catch {
        return [];
    }
  }

  async installPackages(packages: string[]): Promise<CommandResult> {
    return this.runCommand(`npm install ${packages.join(' ')}`);
  }

  getSandboxUrl(): string | null {
    return this.sandboxInfo?.url || null;
  }

  async terminate(): Promise<void> {
    if (this.sandbox) {
        await this.sandbox.kill();
        this.sandbox = null;
        this.sandboxInfo = null;
    }
  }

  isAlive(): boolean {
    return !!this.sandbox;
  }
}
