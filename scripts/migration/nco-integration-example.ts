/**
 * NCO Integration Example
 * 
 * This example shows how to integrate the migration system with NCO Dashboard
 * for real-time monitoring and AI intervention.
 */

import { ncoClient } from '../../src/lib/nco-client';
import type { AIProvider } from '../../src/lib/nco-client';
import { MigrationOrchestrator } from './migration-orchestrator';
import type { MigrationConfig, MigrationResult } from './types';

/**
 * NCO Dashboard 통합 마이그레이션 실행기
 * 
 * NCO Dashboard의 WebSocket을 통해 실시간 진행 상황을 전송하고,
 * 실패 시 NCO AI를 자동으로 호출하여 문제를 해결합니다.
 */
export class NCOIntegratedMigration {
  private config: MigrationConfig;
  private wsConnection: WebSocket | null = null;

  constructor(config: MigrationConfig) {
    this.config = config;
  }

  /**
   * NCO WebSocket 연결 및 실시간 업데이트 전송
   */
  async connectWebSocket(): Promise<void> {
    const wsUrl = import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201';
    
    return new Promise((resolve, reject) => {
      this.wsConnection = new WebSocket(wsUrl);

      this.wsConnection.onopen = () => {
        console.log('✅ Connected to NCO WebSocket');
        resolve();
      };

      this.wsConnection.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        reject(error);
      };
    });
  }

  /**
   * 진행 상황을 NCO Dashboard로 전송
   */
  private sendProgress(stage: string, progress: number, message?: string): void {
    if (!this.wsConnection || this.wsConnection.readyState !== WebSocket.OPEN) {
      return;
    }

    this.wsConnection.send(JSON.stringify({
      type: 'migration_progress',
      stage,
      progress,
      message,
      timestamp: Date.now(),
    }));
  }

  /**
   * 마이그레이션 실행 (NCO 통합)
   */
  async migrate(): Promise<MigrationResult> {
    // WebSocket 연결
    await this.connectWebSocket();

    // 마이그레이션 시작 알림
    this.sendProgress('initialization', 0, 'Starting migration...');

    const orchestrator = new MigrationOrchestrator(this.config);

    // 진행 상황 콜백 설정
    const originalMigrate = orchestrator.migrate.bind(orchestrator);
    orchestrator.migrate = async function() {
      // 진행 상황을 실시간으로 전송
      this.sendProgress('analysis', 10, 'Analyzing source files...');
      // ... 실제 마이그레이션 로직
      return await originalMigrate();
    };

    try {
      const result = await orchestrator.migrate();

      // 완료 알림
      this.sendProgress('completed', 100, result.success ? 'Migration completed!' : 'Migration failed');

      return result;
    } catch (error) {
      this.sendProgress('error', 0, `Error: ${error.message}`);
      throw error;
    } finally {
      if (this.wsConnection) {
        this.wsConnection.close();
      }
    }
  }

  /**
   * NCO AI를 통한 자동 문제 해결
   * 
   * 마이그레이션 중 발생한 문제를 NCO AI에게 자동으로 전달하여 해결합니다.
   */
  async requestAIFix(
    stage: string,
    error: string,
    context: Record<string, any>,
    preferredAI?: AIProvider
  ): Promise<{ success: boolean; fixes?: any[]; explanation?: string }> {
    const ai = preferredAI || this.selectBestAI(stage);

    // Rate limit 체크
    try {
      const health = await ncoClient.healthCheck();
      const worker = health.workers?.find(w => w.ai === ai);
      if (!worker || worker.status !== 'online') {
        console.warn(`⚠️  ${ai} is not available, trying alternative...`);
        const alternatives = this.config.aiProviders.filter(p => p !== ai);
        if (alternatives.length > 0) {
          return await this.requestAIFix(stage, error, context, alternatives[0]);
        }
      }
    } catch (e) {
      console.error('Failed to check AI availability:', e);
    }

    // NCO에 작업 제출
    const prompt = this.buildFixPrompt(stage, error, context);

    try {
      const taskResult = await ncoClient.submitTask({
        ai,
        prompt,
        task_name: `Migration Fix: ${stage}`,
        metadata: {
          source: 'Migration System',
          stage,
          errorType: this.classifyError(error),
        },
      });

      // 작업 완료 대기
      const result = await ncoClient.waitForTask(taskResult.taskId, ai, {
        maxWaitTime: 300000, // 5분
        onProgress: (progress) => {
          this.sendProgress(`ai_fix_${stage}`, progress.progress || 0, `AI fixing ${stage}...`);
        },
      });

      if (result.status === 'completed' && result.response) {
        // 응답 파싱
        const fixes = this.parseAIResponse(result.response);
        return {
          success: true,
          fixes,
          explanation: result.response,
        };
      } else {
        return {
          success: false,
          explanation: result.error || 'AI task failed',
        };
      }
    } catch (error: any) {
      // Rate limit 등 에러 처리
      if (error.message?.includes('rate limited')) {
        console.warn(`⚠️  ${ai} is rate limited, waiting...`);
        await new Promise(resolve => setTimeout(resolve, 60000));
        return await this.requestAIFix(stage, error, context, ai);
      }

      return {
        success: false,
        explanation: error.message || 'Unknown error',
      };
    }
  }

  /**
   * 단계에 따라 최적의 AI 선택
   */
  private selectBestAI(stage: string): AIProvider {
    const aiMapping: Record<string, AIProvider[]> = {
      analysis: ['claude-code', 'gemini'],
      conversion: ['claude-code', 'copilot'],
      validation: ['gemini', 'claude-code'],
      optimization: ['claude-code', 'gemini'],
    };

    const candidates = aiMapping[stage] || this.config.aiProviders;
    return candidates[0];
  }

  /**
   * 에러 분류
   */
  private classifyError(error: string): string {
    if (/parse|syntax/i.test(error)) return 'parsing';
    if (/convert|transform/i.test(error)) return 'conversion';
    if (/visual|functional/i.test(error)) return 'validation';
    return 'unknown';
  }

  /**
   * AI 수정 요청 프롬프트 생성
   */
  private buildFixPrompt(stage: string, error: string, context: Record<string, any>): string {
    return `
You are helping fix a Framer/Webflow to Next.js migration issue.

**Stage**: ${stage}
**Error**: ${error}

**Context**:
${JSON.stringify(context, null, 2)}

**Task**:
1. Analyze the error and identify the root cause
2. Provide specific fixes in JSON format:
   {
     "fixes": [
       {
         "file": "path/to/file.tsx",
         "line": 42,
         "action": "replace|insert|delete",
         "code": "fixed code here",
         "explanation": "why this fix works"
       }
     ]
   }
3. Ensure fixes maintain 100% visual and functional parity

**Requirements**:
- Be specific and actionable
- Include complete code snippets
- Explain your reasoning
`.trim();
  }

  /**
   * AI 응답 파싱
   */
  private parseAIResponse(response: string): any[] {
    // JSON 코드 블록 추출
    const jsonMatch = response.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        return parsed.fixes || [];
      } catch (e) {
        console.warn('Failed to parse AI response as JSON:', e);
      }
    }

    // 텍스트에서 수정사항 추출 시도
    return [];
  }
}

/**
 * 사용 예시
 */
export async function exampleUsage() {
  const config: MigrationConfig = {
    sourcePath: './downloaded-site',
    outputPath: './nextjs-app',
    aiProviders: ['claude-code', 'gemini', 'copilot'],
    validation: {
      visualThreshold: 0.01,
      performanceThresholds: {
        domContentLoaded: 1000,
        loadComplete: 2000,
        firstPaint: 1500,
      },
    },
  };

  const migrator = new NCOIntegratedMigration(config);

  try {
    const result = await migrator.migrate();
    
    if (result.success) {
      console.log('✅ Migration completed!');
    } else {
      console.error('❌ Migration failed:', result.errors);
    }
  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
}
