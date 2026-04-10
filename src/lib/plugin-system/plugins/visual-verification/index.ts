/**
 * NCO Visual Verification Plugin
 *
 * 시각적 검증 시스템 플러그인
 *
 * @module plugin-system/plugins/visual-verification
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import type {
  VerificationRequest,
  VerificationResult,
  VerificationMode,
  ApiVerificationOptions,
  ApiVerificationResult,
  ScreenshotOptions,
  ScreenshotResult,
  VisualVerificationEvent,
  VerifierStatus,
  TargetVerificationResult,
} from './types';

import { pluginLogger } from '../../logger';
// Re-export
export * from './types';

/**
 * Visual Verification Plugin API
 */
interface VisualVerificationAPI {
  [key: string]: (...args: any[]) => any;

  /** 검증 실행 */
  verify(request: VerificationRequest): Promise<VerificationResult>;

  /** API 검증 */
  verifyApi(url: string, options?: ApiVerificationOptions): Promise<ApiVerificationResult>;

  /** 스크린샷 캡처 */
  captureScreenshot(url: string, options?: ScreenshotOptions): Promise<ScreenshotResult>;

  /** 빠른 검증 (API only) */
  quickVerify(url: string): Promise<{ success: boolean; statusCode: number; responseTime: number }>;

  /** 상태 조회 */
  getStatus(): VerifierStatus;

  /** 정리 */
  cleanup(): Promise<void>;

  /** 이벤트 구독 */
  onEvent(handler: (event: VisualVerificationEvent) => void): () => void;
}

// Internal state
const eventHandlers = new Set<(event: VisualVerificationEvent) => void>();
let completedCount = 0;
let failedCount = 0;
let lastVerificationAt: string | undefined;

/**
 * 시각적 검증 플러그인
 */
export const visualVerificationPlugin = createPlugin({
  metadata: {
    id: 'nco-visual-verification',
    name: 'NCO Visual Verification',
    version: '1.0.0',
    description: 'Playwright 기반 시각적 검증 시스템',
    category: 'verification',
    author: 'NCO Team',
    tags: ['visual', 'verification', 'playwright', 'screenshot', 'testing'],
    dependencies: [],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      defaultMode: 'api_only',
      screenshotPath: '.playwright-mcp',
      defaultTimeout: 30000,
      browser: 'chromium',
      headless: true,
    },
    priority: 55,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Visual Verification plugin loading...');
    await ctx.storage.set('initialized', true);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Visual Verification plugin unloading...');
    eventHandlers.clear();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Visual Verification plugin enabled');
    ctx.events.emit('visual-verification:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Visual Verification plugin disabled');
    ctx.events.emit('visual-verification:disabled', {});
  },

  getAPI: (ctx: PluginContext): VisualVerificationAPI => {
    return {
      verify: async (request) => {
        ctx.logger.info(`Starting verification: ${request.id}`);
        emitEvent({ type: 'verification:started', requestId: request.id });

        const startTime = Date.now();
        const targetResults: TargetVerificationResult[] = [];

        for (const target of request.targets) {
          try {
            if (target.type === 'api' || target.type === 'url') {
              const apiResult = await verifyApiInternal(target.url, ctx);
              targetResults.push({
                targetId: target.id,
                success: apiResult.success,
                statusCode: apiResult.statusCode,
                responseTime: apiResult.responseTime,
              });
            } else {
              // element/component 검증은 브라우저 필요
              targetResults.push({
                targetId: target.id,
                success: false,
                error: 'Browser-based verification not implemented in this version',
              });
            }
          } catch (error) {
            targetResults.push({
              targetId: target.id,
              success: false,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }

        const allSuccess = targetResults.every((r) => r.success);
        lastVerificationAt = new Date().toISOString();

        if (allSuccess) {
          completedCount++;
        } else {
          failedCount++;
        }

        const result: VerificationResult = {
          requestId: request.id,
          status: 'completed',
          success: allSuccess,
          targetResults,
          totalTime: Date.now() - startTime,
          completedAt: lastVerificationAt,
        };

        emitEvent({ type: 'verification:completed', result });
        return result;
      },

      verifyApi: async (url, options) => {
        ctx.logger.debug(`API verification: ${url}`);
        const result = await verifyApiInternal(url, ctx, options);
        emitEvent({ type: 'api:verified', url, success: result.success });
        return result;
      },

      captureScreenshot: async (url, options) => {
        ctx.logger.debug(`Screenshot capture: ${url}`);

        // 실제 구현에서는 Playwright 사용
        // 여기서는 시뮬레이션
        const result: ScreenshotResult = {
          success: false,
          error: 'Screenshot capture requires Playwright MCP server',
        };

        if (result.success && result.path) {
          emitEvent({ type: 'screenshot:captured', path: result.path });
        }

        return result;
      },

      quickVerify: async (url) => {
        const result = await verifyApiInternal(url, ctx);
        return {
          success: result.success,
          statusCode: result.statusCode,
          responseTime: result.responseTime,
        };
      },

      getStatus: () => ({
        browserRunning: false, // Playwright MCP 사용 시 true
        activeVerifications: 0,
        completedCount,
        failedCount,
        lastVerificationAt,
      }),

      cleanup: async () => {
        ctx.logger.info('Cleaning up visual verification resources');
        emitEvent({ type: 'browser:closed' });
      },

      onEvent: (handler) => {
        eventHandlers.add(handler);
        return () => eventHandlers.delete(handler);
      },
    };
  },
});

// Helper functions
function emitEvent(event: VisualVerificationEvent): void {
  for (const handler of eventHandlers) {
    try {
      handler(event);
    } catch (error) {
      pluginLogger.error('Visual verification event handler error:', error);
    }
  }
}

async function verifyApiInternal(
  url: string,
  ctx: PluginContext,
  options?: ApiVerificationOptions
): Promise<ApiVerificationResult> {
  const startTime = Date.now();

  try {
    const response = await fetch(url, {
      method: options?.method || 'GET',
      headers: options?.headers,
      body: options?.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options?.timeout || 30000),
    });

    const responseTime = Date.now() - startTime;
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });

    let body: unknown;
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      body = await response.json();
    } else {
      body = await response.text();
    }

    const expectedStatus = options?.expectedStatus;
    const statusMatch = expectedStatus
      ? Array.isArray(expectedStatus)
        ? expectedStatus.includes(response.status)
        : response.status === expectedStatus
      : response.ok;

    return {
      success: statusMatch,
      statusCode: response.status,
      responseTime,
      headers,
      body,
    };
  } catch (error) {
    return {
      success: false,
      statusCode: 0,
      responseTime: Date.now() - startTime,
      headers: {},
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export default visualVerificationPlugin;
