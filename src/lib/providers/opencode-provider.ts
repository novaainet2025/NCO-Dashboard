/**
 * OpenCode Provider
 *
 * NCO용 OpenCode CLI 래퍼
 * - 75+ LLM 프로바이더 지원 (Models.dev 통합)
 * - antigravity 플러그인: 다중 계정 자동 로테이션, 이중 할당량 풀
 * - oh-my-opencode (Sisyphus): 목적별 에이전트 오케스트레이션
 *
 * @see https://opencode.ai
 * @see https://github.com/NoeFabris/opencode-antigravity-auth
 * @see https://github.com/code-yeongyu/oh-my-opencode
 */

import { exec, spawn } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface OpenCodeTaskResult {
  success: boolean;
  response?: string;
  error?: string;
  model?: string;
  executionTime?: number;
  provider?: string;
}

export interface OpenCodeStreamOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  thinkingBudget?: number;  // For Claude thinking models
  thinkingLevel?: 'low' | 'medium' | 'high';  // For Gemini 3 models
}

/**
 * OpenCode에서 사용 가능한 모델들
 */
export const OPENCODE_MODELS = {
  // Antigravity 할당량 (Google OAuth 기반)
  antigravity: {
    claude: [
      'antigravity-claude-opus-4-5-thinking',
      'antigravity-claude-sonnet-4-5-thinking',
    ],
    gemini: [
      'antigravity-gemini-3-pro',
      'antigravity-gemini-3-flash',
    ],
  },
  // Gemini CLI 할당량 (폴백)
  geminiCli: [
    'gemini-2.5-flash-preview',
    'gemini-2.5-pro-preview',
    'gemini-3-flash-preview',
    'gemini-3-pro-preview',
  ],
  // 기본 모델
  default: 'antigravity-gemini-3-flash',
};

/**
 * OpenCode CLI가 설치되어 있는지 확인
 */
export async function isOpenCodeInstalled(): Promise<boolean> {
  try {
    await execAsync('which opencode');
    return true;
  } catch {
    return false;
  }
}

/**
 * OpenCode 인증 상태 확인
 */
export async function checkOpenCodeAuth(): Promise<{ authenticated: boolean; providers: string[] }> {
  try {
    const { stdout } = await execAsync('opencode auth list --json 2>/dev/null || opencode auth list');
    // JSON 파싱 시도
    try {
      const data = JSON.parse(stdout);
      return {
        authenticated: true,
        providers: Object.keys(data),
      };
    } catch {
      // JSON이 아니면 텍스트 파싱
      const providers = stdout.split('\n').filter(line => line.trim()).map(line => line.trim());
      return {
        authenticated: providers.length > 0,
        providers,
      };
    }
  } catch {
    return { authenticated: false, providers: [] };
  }
}

/**
 * OpenCode CLI로 프롬프트 실행 (비스트리밍)
 */
export async function executeOpenCodeTask(
  prompt: string,
  options?: OpenCodeStreamOptions
): Promise<OpenCodeTaskResult> {
  const startTime = Date.now();
  const model = options?.model || OPENCODE_MODELS.default;

  try {
    // OpenCode 설치 확인
    const installed = await isOpenCodeInstalled();
    if (!installed) {
      return {
        success: false,
        error: 'OpenCode CLI가 설치되어 있지 않습니다. npm install -g opencode 로 설치하세요.',
      };
    }

    // 프롬프트를 안전하게 이스케이프
    const escapedPrompt = prompt.replace(/"/g, '\\"').replace(/\$/g, '\\$');

    // OpenCode 명령어 구성
    let cmd = `opencode chat "${escapedPrompt}"`;

    if (model) {
      cmd += ` --model ${model}`;
    }

    // Thinking 옵션 (모델에 따라)
    if (options?.thinkingBudget && model.includes('claude')) {
      cmd += ` --thinking-budget ${options.thinkingBudget}`;
    }
    if (options?.thinkingLevel && model.includes('gemini-3')) {
      cmd += ` --thinking-level ${options.thinkingLevel}`;
    }

    // 실행
    const { stdout, stderr } = await execAsync(cmd, {
      timeout: 120000, // 2분 타임아웃
      maxBuffer: 10 * 1024 * 1024, // 10MB
    });

    const executionTime = Date.now() - startTime;

    if (stderr && !stdout) {
      return {
        success: false,
        error: stderr,
        model,
        executionTime,
      };
    }

    return {
      success: true,
      response: stdout.trim(),
      model,
      executionTime,
      provider: 'opencode',
    };
  } catch (error) {
    const executionTime = Date.now() - startTime;
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      model,
      executionTime,
    };
  }
}

/**
 * OpenCode CLI로 스트리밍 실행
 */
export function streamOpenCodeTask(
  prompt: string,
  options?: OpenCodeStreamOptions,
  onChunk?: (chunk: string) => void,
  onComplete?: (result: OpenCodeTaskResult) => void,
  onError?: (error: Error) => void
): { abort: () => void } {
  const startTime = Date.now();
  const model = options?.model || OPENCODE_MODELS.default;

  // 프롬프트를 안전하게 이스케이프
  const escapedPrompt = prompt.replace(/"/g, '\\"').replace(/\$/g, '\\$');

  // OpenCode 명령어 인자 구성
  const args = ['chat', escapedPrompt];

  if (model) {
    args.push('--model', model);
  }

  if (options?.thinkingBudget && model.includes('claude')) {
    args.push('--thinking-budget', String(options.thinkingBudget));
  }
  if (options?.thinkingLevel && model.includes('gemini-3')) {
    args.push('--thinking-level', options.thinkingLevel);
  }

  const child = spawn('opencode', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let fullResponse = '';
  let aborted = false;

  child.stdout.on('data', (data: Buffer) => {
    if (aborted) return;
    const chunk = data.toString();
    fullResponse += chunk;
    onChunk?.(chunk);
  });

  child.stderr.on('data', (data: Buffer) => {
    if (aborted) return;
    const errorMsg = data.toString();
    // stderr가 항상 에러는 아님 (진행 상황 출력일 수 있음)
    if (errorMsg.toLowerCase().includes('error')) {
      onError?.(new Error(errorMsg));
    }
  });

  child.on('close', (code) => {
    if (aborted) return;
    const executionTime = Date.now() - startTime;

    if (code === 0) {
      onComplete?.({
        success: true,
        response: fullResponse.trim(),
        model,
        executionTime,
        provider: 'opencode',
      });
    } else {
      onError?.(new Error(`OpenCode exited with code ${code}`));
    }
  });

  child.on('error', (error) => {
    if (aborted) return;
    onError?.(error);
  });

  return {
    abort: () => {
      aborted = true;
      child.kill('SIGTERM');
    },
  };
}

/**
 * OpenCode Provider 클래스
 */
export class OpenCodeProvider {
  private initialized = false;
  private available = false;
  private authStatus: { authenticated: boolean; providers: string[] } = {
    authenticated: false,
    providers: [],
  };

  /**
   * 프로바이더 초기화
   */
  async initialize(): Promise<boolean> {
    if (this.initialized) {
      return this.available;
    }

    this.available = await isOpenCodeInstalled();

    if (this.available) {
      this.authStatus = await checkOpenCodeAuth();
    }

    this.initialized = true;
    return this.available;
  }

  /**
   * 사용 가능 여부
   */
  isAvailable(): boolean {
    return this.available && this.authStatus.authenticated;
  }

  /**
   * 인증 상태
   */
  getAuthStatus() {
    return this.authStatus;
  }

  /**
   * 사용 가능한 모델 목록
   */
  getAvailableModels(): string[] {
    return [
      ...OPENCODE_MODELS.antigravity.claude,
      ...OPENCODE_MODELS.antigravity.gemini,
      ...OPENCODE_MODELS.geminiCli,
    ];
  }

  /**
   * 태스크 실행
   */
  async execute(prompt: string, options?: OpenCodeStreamOptions): Promise<OpenCodeTaskResult> {
    if (!this.initialized) {
      await this.initialize();
    }

    if (!this.isAvailable()) {
      return {
        success: false,
        error: 'OpenCode is not available or not authenticated',
      };
    }

    return executeOpenCodeTask(prompt, options);
  }

  /**
   * 스트리밍 실행
   */
  stream(
    prompt: string,
    options?: OpenCodeStreamOptions,
    onChunk?: (chunk: string) => void,
    onComplete?: (result: OpenCodeTaskResult) => void,
    onError?: (error: Error) => void
  ): { abort: () => void } {
    if (!this.isAvailable()) {
      onError?.(new Error('OpenCode is not available or not authenticated'));
      return { abort: () => {} };
    }

    return streamOpenCodeTask(prompt, options, onChunk, onComplete, onError);
  }
}

/**
 * Singleton 인스턴스
 */
export const openCodeProvider = new OpenCodeProvider();
