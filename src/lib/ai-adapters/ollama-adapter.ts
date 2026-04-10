/**
 * Ollama Adapter - Full Tool Access for Local Ollama Models
 *
 * Limitation: No API-based rate-limit tracking (local model)
 * Solution: VRAM-based status tracking + process monitoring
 *
 * @module ai-adapters/ollama
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface OllamaStatus {
  online: boolean;
  working: boolean;
  vramUsage: number;
  vramTotal: number;
  vramPercent: number;
  activeModel: string | null;
  processCount: number;
  gpuName: string;
  timestamp: string;
}

export interface OllamaModel {
  name: string;
  size: string;
  modified: string;
  digest: string;
}

export interface OllamaResponse {
  model: string;
  response: string;
  done: boolean;
  context?: number[];
  total_duration?: number;
  load_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

/**
 * Default Ollama URL: In WSL2, localhost doesn't reach Windows host.
 * Use VITE_OLLAMA_URL env var or fall back to Windows gateway IP.
 */
const DEFAULT_OLLAMA_URL =
  import.meta.env.VITE_OLLAMA_URL || 'http://172.29.80.1:11434';

/**
 * OllamaAdapter - Enables full monitoring and tool access for Ollama
 */
export class OllamaAdapter {
  private baseUrl: string;
  private workingThreshold: number; // VRAM GB threshold to consider "working"

  constructor(options: { baseUrl?: string; workingThreshold?: number } = {}) {
    this.baseUrl = options.baseUrl || DEFAULT_OLLAMA_URL;
    this.workingThreshold = options.workingThreshold || 10; // 10GB = working
  }

  /**
   * Get comprehensive Ollama status using VRAM monitoring
   */
  async getStatus(): Promise<OllamaStatus> {
    const timestamp = new Date().toISOString();

    try {
      // Check if Ollama API is responding
      const response = await fetch(`${this.baseUrl}/api/tags`);
      const online = response.ok;

      if (!online) {
        return {
          online: false,
          working: false,
          vramUsage: 0,
          vramTotal: 0,
          vramPercent: 0,
          activeModel: null,
          processCount: 0,
          gpuName: 'Unknown',
          timestamp,
        };
      }

      // Get VRAM usage via nvidia-smi
      const vramInfo = await this.getVRAMInfo();

      // Get active processes
      const processes = await this.getOllamaProcesses();

      // Determine if actively working based on VRAM usage
      const working = vramInfo.usage >= this.workingThreshold;

      // Get currently running model
      const activeModel = await this.getRunningModel();

      return {
        online: true,
        working,
        vramUsage: vramInfo.usage,
        vramTotal: vramInfo.total,
        vramPercent: vramInfo.percent,
        activeModel,
        processCount: processes.length,
        gpuName: vramInfo.gpuName,
        timestamp,
      };
    } catch {
      return {
        online: false,
        working: false,
        vramUsage: 0,
        vramTotal: 0,
        vramPercent: 0,
        activeModel: null,
        processCount: 0,
        gpuName: 'Unknown',
        timestamp,
      };
    }
  }

  /**
   * Get VRAM information from nvidia-smi
   */
  private async getVRAMInfo(): Promise<{
    usage: number;
    total: number;
    percent: number;
    gpuName: string;
  }> {
    try {
      const { stdout } = await execAsync(
        'nvidia-smi --query-gpu=memory.used,memory.total,name --format=csv,noheader,nounits'
      );

      const [used, total, name] = stdout.trim().split(', ');
      const usageGB = parseInt(used) / 1024;
      const totalGB = parseInt(total) / 1024;

      return {
        usage: Math.round(usageGB * 10) / 10,
        total: Math.round(totalGB * 10) / 10,
        percent: Math.round((usageGB / totalGB) * 100),
        gpuName: name?.trim() || 'Unknown GPU',
      };
    } catch {
      return { usage: 0, total: 0, percent: 0, gpuName: 'No GPU detected' };
    }
  }

  /**
   * Get Ollama processes
   */
  private async getOllamaProcesses(): Promise<string[]> {
    try {
      const { stdout } = await execAsync('pgrep -a ollama');
      return stdout.trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }

  /**
   * Get currently running model (if any)
   */
  private async getRunningModel(): Promise<string | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/ps`);
      if (!response.ok) return null;

      const data = await response.json() as { models?: { name: string }[] };
      if (data.models && data.models.length > 0) {
        return data.models[0].name;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * List available models
   */
  async listModels(): Promise<OllamaModel[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      if (!response.ok) return [];

      const data = await response.json() as { models?: OllamaModel[] };
      return data.models || [];
    } catch {
      return [];
    }
  }

  /**
   * Generate response from Ollama
   */
  async generate(prompt: string, options: {
    model?: string;
    stream?: boolean;
    context?: number[];
  } = {}): Promise<OllamaResponse> {
    const model = options.model || 'qwen2.5:3b';

    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        context: options.context,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    return response.json() as Promise<OllamaResponse>;
  }

  /**
   * Execute MCP tool via Ollama (function calling emulation)
   */
  async executeMCPTool(toolName: string, args: Record<string, unknown>): Promise<unknown> {
    // Ollama doesn't natively support MCP, so we bridge via NCO API
    const response = await fetch('http://localhost:6200/api/tools/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: toolName,
        args,
        provider: 'ollama',
      }),
    });

    if (!response.ok) {
      throw new Error(`MCP tool execution failed: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Execute skill via NCO
   */
  async executeSkill(skillName: string, args?: string): Promise<unknown> {
    const response = await fetch('http://localhost:6200/api/skills/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skill: skillName,
        args: args || '',
        provider: 'ollama',
      }),
    });

    return response.json();
  }

  /**
   * Execute plugin via Vite API
   */
  async executePlugin(pluginName: string, action: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const response = await fetch(`http://localhost:6260/api/plugins/${pluginName}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    return response.json();
  }

  /**
   * Check rate limit status (VRAM-based)
   * Returns simulated rate limit based on VRAM availability
   */
  async getRateLimitStatus(): Promise<{
    limited: boolean;
    reason: string;
    availableVRAM: number;
    recommendedAction: string;
  }> {
    const status = await this.getStatus();

    if (!status.online) {
      return {
        limited: true,
        reason: 'Ollama is offline',
        availableVRAM: 0,
        recommendedAction: 'Start Ollama service: ollama serve',
      };
    }

    const availableVRAM = status.vramTotal - status.vramUsage;

    if (availableVRAM < 2) {
      return {
        limited: true,
        reason: 'Insufficient VRAM available',
        availableVRAM,
        recommendedAction: 'Wait for current task to complete or use smaller model',
      };
    }

    return {
      limited: false,
      reason: 'Sufficient VRAM available',
      availableVRAM,
      recommendedAction: 'Ready to process requests',
    };
  }
}

// Export singleton instance
export const ollamaAdapter = new OllamaAdapter({
  baseUrl: DEFAULT_OLLAMA_URL,
  workingThreshold: 10, // 10GB VRAM = working
});
