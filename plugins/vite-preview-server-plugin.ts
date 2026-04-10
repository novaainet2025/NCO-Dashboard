/**
 * Vite Preview Server Plugin
 * 다운로드된 사이트의 미리보기를 올바른 MIME 타입으로 제공
 *
 * 이 플러그인은 다른 CORS 미들웨어보다 먼저 실행되어야 함
 * Content-Type 헤더가 덮어씌워지는 것을 방지
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fsSync from 'fs';
import * as path from 'path';

const DOWNLOADS_DIR = '/mnt/d/NCO-Dashboard/downloads';
const STORAGE_FILE = '/mnt/d/NCO-Dashboard/.nco-workspace/web-downloader-tasks.json';

// MIME 타입 매핑 (확장자 -> Content-Type)
const MIME_TYPES: Record<string, string> = {
  // JavaScript
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',

  // CSS
  '.css': 'text/css; charset=utf-8',

  // JSON
  '.json': 'application/json; charset=utf-8',
  '.lottie': 'application/json; charset=utf-8',

  // HTML
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',

  // Images
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',

  // Fonts
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',

  // Media
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',

  // Documents
  '.pdf': 'application/pdf',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',

  // Archives
  '.zip': 'application/zip',
  '.gz': 'application/gzip',
};

// 태스크 캐시
interface TaskInfo {
  id: string;
  saveDir: string;
}
const taskCache = new Map<string, TaskInfo>();

function findTaskDirectory(taskId: string): string | null {
  // 캐시 확인
  const cached = taskCache.get(taskId);
  if (cached) {
    if (fsSync.existsSync(cached.saveDir)) {
      return cached.saveDir;
    }
    taskCache.delete(taskId);
  }

  // 스토리지 파일에서 찾기 (sync to avoid async hanging in Vite middleware)
  try {
    const data = fsSync.readFileSync(STORAGE_FILE, 'utf-8');
    const saved = JSON.parse(data) as { tasks: Array<{ id: string; saveDir: string }> };
    const task = saved.tasks?.find(t => t.id === taskId);
    if (task?.saveDir) {
      taskCache.set(taskId, { id: taskId, saveDir: task.saveDir });
      return task.saveDir;
    }
  } catch { /* ignore */ }

  // downloads 폴더에서 직접 검색
  try {
    const entries = fsSync.readdirSync(DOWNLOADS_DIR);
    const matchingDir = entries.find((e: string) => e.includes(taskId));
    if (matchingDir) {
      const saveDir = path.join(DOWNLOADS_DIR, matchingDir as string);
      taskCache.set(taskId, { id: taskId, saveDir });
      return saveDir;
    }
  } catch { /* ignore */ }

  return null;
}

export function vitePreviewServerPlugin(): Plugin {
  return {
    name: 'vite-preview-server-plugin',
    enforce: 'pre', // 다른 플러그인보다 먼저 실행
    configureServer(server: ViteDevServer) {
      // 가장 먼저 실행되는 미들웨어로 등록
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // /api/downloader/preview/{taskId}/{...filePath} 패턴만 처리
        const previewMatch = url.match(/^\/api\/downloader\/preview\/([^\/\?]+)(?:\/(.+))?/);
        if (!previewMatch || req.method !== 'GET') {
          return next();
        }

        const taskId = previewMatch[1];
        const filePath = previewMatch[2] || 'index.html';

        // 파일 확장자 확인
        const ext = path.extname(filePath).toLowerCase();

        // HTML 파일은 web-downloader-plugin에서 처리 (URL 변환 필요)
        if (ext === '.html' || ext === '.htm' || ext === '') {
          return next();
        }

        try {
          // 태스크 디렉토리 찾기 (sync to avoid async hanging in Vite middleware)
          const saveDir = findTaskDirectory(taskId);
          if (!saveDir) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Task not found' }));
            return;
          }

          // 파일 경로 구성 (URL 인코딩된 경로 디코딩: %20 → 공백)
          const decodedFilePath = decodeURIComponent(filePath);
          const absolutePath = path.join(saveDir, decodedFilePath);

          // 보안: 디렉토리 탐색 공격 방지
          const normalizedPath = path.normalize(absolutePath);
          if (!normalizedPath.startsWith(saveDir)) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid file path' }));
            return;
          }

          // 파일 읽기 (sync to avoid async hanging in Vite middleware)
          const fileBuffer = fsSync.readFileSync(absolutePath);

          // Content-Type 결정
          const contentType = MIME_TYPES[ext] || 'application/octet-stream';

          // 응답 헤더 설정 (CORS 미들웨어보다 먼저 설정)
          res.statusCode = 200;
          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Length', fileBuffer.length.toString());
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
          res.setHeader('X-Content-Type-Options', 'nosniff');

          // 응답 전송
          res.end(fileBuffer);
        } catch (error) {
          // 파일을 찾을 수 없음
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            error: 'File not found',
            path: filePath,
            message: error instanceof Error ? error.message : 'Unknown error'
          }));
        }
      });

      console.log('[PreviewServer] Static file preview server initialized');
    }
  };
}
