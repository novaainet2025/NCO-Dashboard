/**
 * NCO Auto Fix Plugin
 *
 * 자동 에러/버그 수정 플러그인
 *
 * @module plugin-system/plugins/auto-fix
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import type {
  DetectedError,
  FixSuggestion,
  FixResult,
  AutoFixOptions,
  AutoFixReport,
  AutoFixEvent,
  ErrorCategory,
} from './types';

import { pluginLogger } from '../../logger';
// Re-export
export * from './types';

/**
 * Auto Fix Plugin API
 */
interface AutoFixPluginAPI {
  [key: string]: (...args: any[]) => any;

  /** 에러 분석 */
  analyzeError(error: DetectedError): Promise<FixSuggestion[]>;

  /** 수정 적용 */
  applyFix(suggestion: FixSuggestion): Promise<FixResult>;

  /** 자동 수정 실행 */
  autoFix(errors: DetectedError[], options?: Partial<AutoFixOptions>): Promise<AutoFixReport>;

  /** 롤백 */
  rollback(resultId: string): Promise<boolean>;

  /** 지원 카테고리 */
  getSupportedCategories(): ErrorCategory[];

  /** 이벤트 구독 */
  onEvent(handler: (event: AutoFixEvent) => void): () => void;
}

// Internal state
const eventHandlers = new Set<(event: AutoFixEvent) => void>();
const fixHistory: FixResult[] = [];

/**
 * 자동 수정 플러그인
 */
export const autoFixPlugin = createPlugin({
  metadata: {
    id: 'nco-auto-fix',
    name: 'NCO Auto Fix',
    version: '1.0.0',
    description: '자동 에러/버그 감지 및 수정',
    category: 'ai',
    author: 'NCO Team',
    tags: ['auto-fix', 'error', 'bug', 'ai'],
    dependencies: ['nco-cli-adapter'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      autoApply: false,
      minConfidence: 0.8,
      maxRiskLevel: 'moderate',
      verifyAfterFix: true,
      enableRollback: true,
      supportedCategories: ['syntax', 'type', 'logic', 'style'],
    },
    priority: 40,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Auto Fix plugin loading...');
    await ctx.storage.set('initialized', true);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Auto Fix plugin unloading...');
    eventHandlers.clear();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Auto Fix plugin enabled');

    // 에러 이벤트 리스닝
    ctx.events.on('error:detected', async (data: unknown) => {
      const error = data as DetectedError;
      ctx.logger.debug(`Error detected: ${error.message}`);

      const event: AutoFixEvent = { type: 'error:detected', error };
      emitEvent(event);
    });

    ctx.events.emit('auto-fix:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Auto Fix plugin disabled');
    ctx.events.emit('auto-fix:disabled', {});
  },

  hooks: {
    // 태스크 에러 발생 시 자동 분석
    onError: async (error) => {
      const detectedError: DetectedError = {
        id: `err_${Date.now()}`,
        message: error.message,
        category: 'runtime',
        severity: 'high',
        source: 'task',
        detectedAt: new Date().toISOString(),
        fingerprint: hashString(error.message),
        stack: error.stack,
      };

      emitEvent({ type: 'error:detected', error: detectedError });
    },
  },

  getAPI: (ctx: PluginContext): AutoFixPluginAPI => {
    return {
      analyzeError: async (error: DetectedError): Promise<FixSuggestion[]> => {
        ctx.logger.info(`Analyzing error: ${error.id}`);
        emitEvent({ type: 'error:analyzing', errorId: error.id });

        // 실제 구현에서는 AI를 통해 분석
        const suggestion: FixSuggestion = {
          id: `sug_${Date.now()}`,
          errorId: error.id,
          description: `Suggested fix for: ${error.message}`,
          fix: [],
          confidence: 0.85,
          suggestedBy: 'claude-code',
          autoApplicable: true,
          riskLevel: 'safe',
          impactScope: [error.file || 'unknown'],
          createdAt: new Date().toISOString(),
        };

        emitEvent({ type: 'suggestion:generated', suggestion });
        return [suggestion];
      },

      applyFix: async (suggestion: FixSuggestion): Promise<FixResult> => {
        ctx.logger.info(`Applying fix: ${suggestion.id}`);
        emitEvent({ type: 'fix:applying', suggestionId: suggestion.id });

        // 실제 구현에서는 코드 수정 적용
        const result: FixResult = {
          errorId: suggestion.errorId,
          suggestionId: suggestion.id,
          success: true,
          status: 'completed',
          appliedFixes: suggestion.fix,
          canRollback: true,
          executionTime: 100,
          completedAt: new Date().toISOString(),
        };

        fixHistory.push(result);
        emitEvent({ type: 'fix:applied', result });

        return result;
      },

      autoFix: async (
        errors: DetectedError[],
        options?: Partial<AutoFixOptions>
      ): Promise<AutoFixReport> => {
        ctx.logger.info(`Starting auto-fix for ${errors.length} errors`);
        emitEvent({ type: 'autofix:started', errorCount: errors.length });

        const startTime = Date.now();
        const results: FixResult[] = [];

        for (const error of errors) {
          try {
            const suggestions = await (ctx.services as unknown as { getPluginAPI: (id: string) => AutoFixPluginAPI }).getPluginAPI('nco-auto-fix')?.analyzeError(error) || [];

            if (suggestions.length > 0 && suggestions[0].confidence >= (options?.minConfidence || 0.8)) {
              const result = await (ctx.services as unknown as { getPluginAPI: (id: string) => AutoFixPluginAPI }).getPluginAPI('nco-auto-fix')?.applyFix(suggestions[0]);
              if (result) {
                results.push(result);
              }
            }
          } catch (err) {
            ctx.logger.error(`Failed to fix error ${error.id}:`, err);
          }
        }

        const report: AutoFixReport = {
          totalErrors: errors.length,
          analyzedCount: errors.length,
          suggestionsCount: results.length,
          appliedCount: results.length,
          successCount: results.filter((r) => r.success).length,
          failedCount: results.filter((r) => !r.success).length,
          rolledBackCount: 0,
          results,
          totalExecutionTime: Date.now() - startTime,
          generatedAt: new Date().toISOString(),
        };

        emitEvent({ type: 'autofix:completed', report });
        return report;
      },

      rollback: async (resultId: string): Promise<boolean> => {
        ctx.logger.info(`Rolling back fix: ${resultId}`);
        const result = fixHistory.find((r) => r.suggestionId === resultId);

        if (!result || !result.canRollback) {
          return false;
        }

        // 실제 구현에서는 롤백 수행
        emitEvent({ type: 'fix:rolled_back', resultId });
        return true;
      },

      getSupportedCategories: () => {
        const categories = ctx.config.settings.supportedCategories as ErrorCategory[];
        return categories || ['syntax', 'type', 'logic', 'style'];
      },

      onEvent: (handler) => {
        eventHandlers.add(handler);
        return () => eventHandlers.delete(handler);
      },
    };
  },
});

// Helper functions
function emitEvent(event: AutoFixEvent): void {
  for (const handler of eventHandlers) {
    try {
      handler(event);
    } catch (error) {
      pluginLogger.error('Auto-fix event handler error:', error);
    }
  }
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}

export default autoFixPlugin;
