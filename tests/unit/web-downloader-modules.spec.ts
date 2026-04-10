/**
 * Web Downloader Modules Unit Tests
 * P0-P8 모듈화 검증 테스트
 * [P9-A] NCO AI 협업 테스트
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// ============================================
// Constants Module Tests
// ============================================

describe('constants.ts', () => {
  it('should export FRAMER_DOMAINS', async () => {
    const { FRAMER_DOMAINS } = await import('@/lib/web-downloader/constants');
    expect(FRAMER_DOMAINS).toBeDefined();
    expect(FRAMER_DOMAINS).toContain('framer.website');
    expect(FRAMER_DOMAINS).toContain('framer.com');
  });

  it('should export RATE_LIMIT_CONFIG', async () => {
    const { RATE_LIMIT_CONFIG } = await import('@/lib/web-downloader/constants');
    expect(RATE_LIMIT_CONFIG).toBeDefined();
    expect(RATE_LIMIT_CONFIG.maxRequests).toBe(20);
    expect(RATE_LIMIT_CONFIG.windowMs).toBe(60000);
  });

  it('should export ERROR_CLASSIFICATION', async () => {
    const { ERROR_CLASSIFICATION } = await import('@/lib/web-downloader/constants');
    expect(ERROR_CLASSIFICATION).toBeDefined();
    expect(ERROR_CLASSIFICATION[404]).toEqual({
      category: 'permanent',
      retryable: false,
      action: 'URL이 존재하지 않습니다',
    });
    expect(ERROR_CLASSIFICATION[429]).toEqual({
      category: 'transient',
      retryable: true,
      action: 'Rate limit 초과, 잠시 후 재시도',
    });
  });

  it('should export ALLOWED_ORIGINS', async () => {
    const { ALLOWED_ORIGINS } = await import('@/lib/web-downloader/constants');
    expect(ALLOWED_ORIGINS).toBeDefined();
    expect(ALLOWED_ORIGINS).toContain('http://localhost:6260');
  });
});

// ============================================
// Validation Utils Tests
// ============================================

describe('validation-utils.ts', () => {
  it('should validate task IDs correctly', async () => {
    const { isValidTaskId } = await import('@/lib/web-downloader/validation-utils');

    // Valid task IDs
    expect(isValidTaskId('abcd1234567890')).toBe(true);
    expect(isValidTaskId('task-id-with-dashes')).toBe(true);
    expect(isValidTaskId('task_id_with_underscores')).toBe(true);

    // Invalid task IDs
    expect(isValidTaskId('')).toBe(false);
    expect(isValidTaskId(null)).toBe(false);
    expect(isValidTaskId(undefined)).toBe(false);
    expect(isValidTaskId('short')).toBe(false); // Too short
    expect(isValidTaskId('has spaces in it')).toBe(false);
  });

  it('should validate file names correctly', async () => {
    const { isValidFileName } = await import('@/lib/web-downloader/validation-utils');

    // Valid file names
    expect(isValidFileName('file.html')).toBe(true);
    expect(isValidFileName('my-file.css')).toBe(true);
    expect(isValidFileName('script_v2.js')).toBe(true);

    // Invalid file names (path traversal)
    expect(isValidFileName('../etc/passwd')).toBe(false);
    expect(isValidFileName('..\\windows\\system32')).toBe(false);
    expect(isValidFileName('/absolute/path')).toBe(false);
    expect(isValidFileName(null)).toBe(false);
  });

  it('should validate URLs correctly', async () => {
    const { isValidUrl } = await import('@/lib/web-downloader/validation-utils');

    // Valid URLs
    expect(isValidUrl('https://example.com')).toBe(true);
    expect(isValidUrl('http://localhost:3000')).toBe(true);

    // Invalid URLs
    expect(isValidUrl('ftp://example.com')).toBe(false);
    expect(isValidUrl('javascript:alert(1)')).toBe(false);
    expect(isValidUrl('not-a-url')).toBe(false);
    expect(isValidUrl(null)).toBe(false);
  });

  it('should validate port numbers correctly', async () => {
    const { isValidPort } = await import('@/lib/web-downloader/validation-utils');

    expect(isValidPort(80)).toBe(true);
    expect(isValidPort(443)).toBe(true);
    expect(isValidPort(3000)).toBe(true);
    expect(isValidPort(65535)).toBe(true);

    expect(isValidPort(0)).toBe(false);
    expect(isValidPort(-1)).toBe(false);
    expect(isValidPort(65536)).toBe(false);
    expect(isValidPort('3000')).toBe(false);
  });
});

// ============================================
// State Machine Tests
// ============================================

describe('state-machine.ts', () => {
  it('should validate state transitions', async () => {
    const { isValidStatusTransition } = await import('@/lib/web-downloader/state-machine');

    // Valid transitions
    expect(isValidStatusTransition('queued', 'running')).toBe(true);
    expect(isValidStatusTransition('running', 'completed')).toBe(true);
    expect(isValidStatusTransition('running', 'failed')).toBe(true);
    expect(isValidStatusTransition('failed', 'queued')).toBe(true); // Retry

    // Invalid transitions
    expect(isValidStatusTransition('completed', 'running')).toBe(false);
    expect(isValidStatusTransition('queued', 'completed')).toBe(false);
  });

  it('should identify terminal statuses', async () => {
    const { isTerminalStatus } = await import('@/lib/web-downloader/state-machine');

    expect(isTerminalStatus('completed')).toBe(true);
    expect(isTerminalStatus('failed')).toBe(true);
    expect(isTerminalStatus('cancelled')).toBe(true);

    expect(isTerminalStatus('queued')).toBe(false);
    expect(isTerminalStatus('running')).toBe(false);
  });

  it('should provide status labels', async () => {
    const { getStatusLabel } = await import('@/lib/web-downloader/state-machine');

    expect(getStatusLabel('queued')).toBe('대기 중');
    expect(getStatusLabel('running')).toBe('진행 중');
    expect(getStatusLabel('completed')).toBe('완료');
  });
});

// ============================================
// Download Queue Tests
// ============================================

describe('download-queue.ts', () => {
  it('should create queue with default concurrency', async () => {
    const { DownloadQueue } = await import('@/lib/web-downloader/download-queue');
    const queue = new DownloadQueue();

    expect(queue.concurrencyLimit).toBe(10);
    expect(queue.isEmpty).toBe(true);
  });

  it('should create queue with custom concurrency', async () => {
    const { DownloadQueue } = await import('@/lib/web-downloader/download-queue');
    const queue = new DownloadQueue(5);

    expect(queue.concurrencyLimit).toBe(5);
  });

  it('should add and execute tasks', async () => {
    const { DownloadQueue } = await import('@/lib/web-downloader/download-queue');
    const queue = new DownloadQueue(2);

    const results: number[] = [];

    await queue.addAll([
      async () => { results.push(1); return 1; },
      async () => { results.push(2); return 2; },
      async () => { results.push(3); return 3; },
    ]);

    expect(results).toContain(1);
    expect(results).toContain(2);
    expect(results).toContain(3);
    expect(queue.isEmpty).toBe(true);
  });

  it('should handle task failures gracefully', async () => {
    const { DownloadQueue } = await import('@/lib/web-downloader/download-queue');
    const queue = new DownloadQueue(2);

    const results = await queue.addAllSettled([
      async () => 'success',
      async () => { throw new Error('fail'); },
      async () => 'another success',
    ]);

    expect(results[0].status).toBe('fulfilled');
    expect(results[1].status).toBe('rejected');
    expect(results[2].status).toBe('fulfilled');
  });

  it('should report stats correctly', async () => {
    const { DownloadQueue } = await import('@/lib/web-downloader/download-queue');
    const queue = new DownloadQueue(2);

    const stats = queue.getStats();
    expect(stats.active).toBe(0);
    expect(stats.pending).toBe(0);
    expect(stats.maxConcurrency).toBe(2);
  });
});

// ============================================
// HTTP Utils Tests (Mock-based)
// ============================================

describe('http-utils.ts', () => {
  it('should check allowed origins', async () => {
    const { isAllowedOrigin } = await import('@/lib/web-downloader/http-utils');

    expect(isAllowedOrigin('http://localhost:6260')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:6260')).toBe(true);
    expect(isAllowedOrigin('http://evil.com')).toBe(false);
    expect(isAllowedOrigin(undefined)).toBe(false);
  });

  it('should get correct MIME types', async () => {
    const { getMimeType } = await import('@/lib/web-downloader/http-utils');

    expect(getMimeType('file.html')).toBe('text/html');
    expect(getMimeType('style.css')).toBe('text/css');
    expect(getMimeType('script.js')).toBe('application/javascript');
    expect(getMimeType('image.png')).toBe('image/png');
    expect(getMimeType('font.woff2')).toBe('font/woff2');
    expect(getMimeType('unknown.xyz')).toBe('application/octet-stream');
  });

  it('should extract path params', async () => {
    const { extractPathParams } = await import('@/lib/web-downloader/http-utils');

    const params = extractPathParams(
      '/api/tasks/abc123/files',
      '/api/tasks/:taskId/files'
    );

    expect(params.taskId).toBe('abc123');
  });
});

// ============================================
// SSE Manager Tests (Mock-based)
// ============================================

describe('sse-manager.ts', () => {
  it('should track client count', async () => {
    const { getClientCount, clearAllClients } = await import('@/lib/web-downloader/sse-manager');

    clearAllClients();
    expect(getClientCount()).toBe(0);
  });

  it('should get SSE headers', async () => {
    const { getSSEHeaders } = await import('@/lib/web-downloader/sse-manager');

    const headers = getSSEHeaders('http://localhost:6260');

    expect(headers['Content-Type']).toBe('text/event-stream');
    expect(headers['Cache-Control']).toBe('no-cache');
    expect(headers['Connection']).toBe('keep-alive');
    expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:6260');
  });

  it('should get SSE stats', async () => {
    const { getSSEStats, clearAllClients, stopPingInterval } = await import('@/lib/web-downloader/sse-manager');

    clearAllClients();
    stopPingInterval();

    const stats = getSSEStats();
    expect(stats.clientCount).toBe(0);
    expect(stats.pingActive).toBe(false);
  });
});

// ============================================
// File Utils Tests (Mock-based)
// ============================================

describe('file-utils.ts', () => {
  it('should get storage file path', async () => {
    const { getStorageFilePath } = await import('@/lib/web-downloader/file-utils');

    const path = getStorageFilePath();
    expect(path).toContain('.nco-workspace');
    expect(path).toContain('web-downloader-tasks.json');
  });

  it('should get downloads directory', async () => {
    const { getDownloadsDir } = await import('@/lib/web-downloader/file-utils');

    const dir = getDownloadsDir();
    expect(dir).toContain('downloads');
  });

  it('should generate task save directory', async () => {
    const { getTaskSaveDir } = await import('@/lib/web-downloader/file-utils');

    const dir = getTaskSaveDir('test-task-123');
    expect(dir).toContain('downloads');
    expect(dir).toContain('test-task-123');
  });
});
