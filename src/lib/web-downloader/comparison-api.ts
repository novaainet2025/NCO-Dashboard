/**
import { Factory, Route } from 'lucide-react';

 * Animation Comparison API Module
 * vite-web-downloader-plugin.ts에서 사용하는 비교 API 핸들러
 */

import type { IncomingMessage, ServerResponse } from 'http';
import * as path from 'path';
import * as fs from 'fs/promises';
import {
  AnimationComparisonEngine,
  ComparisonConfig,
  ComparisonResult,
} from './animation-comparison-engine';

import { systemLogger } from '../logger';
// ============================================
// Types
// ============================================

export interface ComparisonAPIConfig {
  downloadsDir: string;
  sendJson: (res: ServerResponse, data: any, status?: number) => void;
  parseBody: (req: IncomingMessage) => Promise<any>;
}

export interface QuickCompareRequest {
  originalUrl: string;
  localUrl: string;
  scrollPositions?: number[];
}

export interface FullCompareRequest {
  originalUrl: string;
  localUrl: string;
  options?: Partial<ComparisonConfig>;
}

export interface QuickCompareResult {
  success: boolean;
  comparisonId: string;
  score: number;
  status: 'pass' | 'partial' | 'fail';
  comparisons: Array<{
    scrollY: number;
    originalPath: string;
    localPath: string;
    match: boolean;
  }>;
  outputDir: string;
}

// ============================================
// Comparison API Handler Class
// ============================================

export class ComparisonAPIHandler {
  private config: ComparisonAPIConfig;

  constructor(config: ComparisonAPIConfig) {
    this.config = config;
  }

  /**
   * 전체 애니메이션 비교 (3계층 검증)
   */
  async handleFullComparison(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    try {
      const body = (await this.config.parseBody(req)) as FullCompareRequest;

      if (!body.originalUrl || !body.localUrl) {
        this.config.sendJson(res, { error: 'originalUrl and localUrl are required' }, 400);
        return true;
      }

      const comparisonId = `compare-${Date.now()}`;
      const outputDir = path.join(this.config.downloadsDir, comparisonId);

      const engine = new AnimationComparisonEngine({
        originalUrl: body.originalUrl,
        localUrl: body.localUrl,
        outputDir,
        ...(body.options || {}),
      });

      const startTime = Date.now();

      // 타임아웃 설정 (5분)
      const result = await Promise.race([
        engine.run(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Comparison timeout')), 300000)
        ),
      ]);

      const executionTime = Date.now() - startTime;

      this.config.sendJson(res, {
        success: true,
        comparisonId,
        result,
        executionTime,
        reportUrl: `/downloads/${comparisonId}/comparison-report.html`,
      });

      return true;
    } catch (error) {
      systemLogger.error('[AnimationCompare] Error:', error);
      this.config.sendJson(res, { error: String(error) }, 500);
      return true;
    }
  }

  /**
   * 빠른 비교 (스크린샷만)
   */
  async handleQuickComparison(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    try {
      const body = (await this.config.parseBody(req)) as QuickCompareRequest;

      if (!body.originalUrl || !body.localUrl) {
        this.config.sendJson(res, { error: 'originalUrl and localUrl are required' }, 400);
        return true;
      }

      const { chromium } = await import('playwright');
      const comparisonId = `quick-${Date.now()}`;
      const outputDir = path.join(this.config.downloadsDir, comparisonId);
      await fs.mkdir(outputDir, { recursive: true });

      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        colorScheme: 'dark',
      });

      const [originalPage, localPage] = await Promise.all([context.newPage(), context.newPage()]);

      try {
        // 페이지 로드
        await Promise.all([
          originalPage.goto(body.originalUrl, {
            waitUntil: 'networkidle',
            timeout: 60000,
          }),
          localPage.goto(body.localUrl, {
            waitUntil: 'networkidle',
            timeout: 60000,
          }),
        ]);

        await Promise.all([originalPage.waitForTimeout(2000), localPage.waitForTimeout(2000)]);

        const scrollPositions = body.scrollPositions || [0, 500, 1000, 2000];
        const comparisons: QuickCompareResult['comparisons'] = [];

        for (const scrollY of scrollPositions) {
          await Promise.all([
            originalPage.evaluate((y) => window.scrollTo(0, y), scrollY),
            localPage.evaluate((y) => window.scrollTo(0, y), scrollY),
          ]);

          await Promise.all([originalPage.waitForTimeout(300), localPage.waitForTimeout(300)]);

          const originalPath = path.join(outputDir, `original-${scrollY}.png`);
          const localPath = path.join(outputDir, `local-${scrollY}.png`);

          await Promise.all([
            originalPage.screenshot({ path: originalPath }),
            localPage.screenshot({ path: localPath }),
          ]);

          // 파일 크기 기반 비교
          const [origStats, localStats] = await Promise.all([
            fs.stat(originalPath),
            fs.stat(localPath),
          ]);

          const sizeDiff =
            Math.abs(origStats.size - localStats.size) / Math.max(origStats.size, localStats.size);

          comparisons.push({
            scrollY,
            originalPath: `/downloads/${comparisonId}/original-${scrollY}.png`,
            localPath: `/downloads/${comparisonId}/local-${scrollY}.png`,
            match: sizeDiff < 0.1,
          });
        }

        const passedCount = comparisons.filter((c) => c.match).length;
        const score = Math.round((passedCount / comparisons.length) * 100);

        const result: QuickCompareResult = {
          success: true,
          comparisonId,
          score,
          status: score >= 80 ? 'pass' : score >= 50 ? 'partial' : 'fail',
          comparisons,
          outputDir: `/downloads/${comparisonId}`,
        };

        this.config.sendJson(res, result);
        return true;
      } finally {
        await browser.close();
      }
    } catch (error) {
      systemLogger.error('[QuickCompare] Error:', error);
      this.config.sendJson(res, { error: String(error) }, 500);
      return true;
    }
  }

  /**
   * 비교 결과 조회
   */
  async handleGetComparison(comparisonId: string, res: ServerResponse): Promise<boolean> {
    try {
      const reportPath = path.join(
        this.config.downloadsDir,
        comparisonId,
        'comparison-report.json'
      );

      try {
        const report = await fs.readFile(reportPath, 'utf-8');
        this.config.sendJson(res, JSON.parse(report));
        return true;
      } catch {
        this.config.sendJson(res, { error: 'Comparison not found' }, 404);
        return true;
      }
    } catch (error) {
      this.config.sendJson(res, { error: String(error) }, 500);
      return true;
    }
  }

  /**
   * 비교 목록 조회
   */
  async handleListComparisons(res: ServerResponse): Promise<boolean> {
    try {
      const entries = await fs.readdir(this.config.downloadsDir, {
        withFileTypes: true,
      });
      const comparisons = entries
        .filter(
          (e) => e.isDirectory() && (e.name.startsWith('compare-') || e.name.startsWith('quick-'))
        )
        .map((e) => ({
          id: e.name,
          type: e.name.startsWith('compare-') ? 'full' : 'quick',
          timestamp: parseInt(e.name.split('-')[1] || '0'),
        }))
        .sort((a, b) => b.timestamp - a.timestamp);

      this.config.sendJson(res, { comparisons, total: comparisons.length });
      return true;
    } catch (error) {
      this.config.sendJson(res, { error: String(error) }, 500);
      return true;
    }
  }

  /**
   * 비교 삭제
   */
  async handleDeleteComparison(comparisonId: string, res: ServerResponse): Promise<boolean> {
    try {
      const comparisonDir = path.join(this.config.downloadsDir, comparisonId);

      // 보안: downloads 디렉토리 내에 있는지 확인
      const normalizedPath = path.normalize(comparisonDir);
      if (!normalizedPath.startsWith(this.config.downloadsDir)) {
        this.config.sendJson(res, { error: 'Invalid comparison ID' }, 403);
        return true;
      }

      try {
        await fs.rm(comparisonDir, { recursive: true, force: true });
        this.config.sendJson(res, {
          success: true,
          message: `Deleted ${comparisonId}`,
        });
        return true;
      } catch {
        this.config.sendJson(res, { error: 'Comparison not found' }, 404);
        return true;
      }
    } catch (error) {
      this.config.sendJson(res, { error: String(error) }, 500);
      return true;
    }
  }
}

// ============================================
// Factory Function
// ============================================

export function createComparisonAPIHandler(config: ComparisonAPIConfig): ComparisonAPIHandler {
  return new ComparisonAPIHandler(config);
}

// ============================================
// Route Matcher
// ============================================

export function matchComparisonRoute(
  url: string,
  method: string
): {
  handler: 'full' | 'quick' | 'get' | 'list' | 'delete';
  params?: { id: string };
} | null {
  // POST /api/downloader/animation-compare
  if (url === '/api/downloader/animation-compare' && method === 'POST') {
    return { handler: 'full' };
  }

  // POST /api/downloader/quick-compare
  if (url === '/api/downloader/quick-compare' && method === 'POST') {
    return { handler: 'quick' };
  }

  // GET /api/downloader/comparisons
  if (url === '/api/downloader/comparisons' && method === 'GET') {
    return { handler: 'list' };
  }

  // GET /api/downloader/comparison/:id
  const getMatch = url.match(/^\/api\/downloader\/comparison\/([^\/]+)$/);
  if (getMatch && method === 'GET') {
    return { handler: 'get', params: { id: getMatch[1] } };
  }

  // DELETE /api/downloader/comparison/:id
  if (getMatch && method === 'DELETE') {
    return { handler: 'delete', params: { id: getMatch[1] } };
  }

  return null;
}
