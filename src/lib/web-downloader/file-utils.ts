/**
import { File } from 'lucide-react';

 * File Utilities - 파일 저장/로드 유틸리티
 * vite-web-downloader-plugin.ts에서 추출
 * [P8-B] NCO AI 협업 모듈화
 *
 * 기능:
 * - JSON 파일 읽기/쓰기
 * - 디렉토리 관리
 * - 파일 검색
 * - 통계 수집
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { STORAGE_FILE, DOWNLOADS_DIR } from './constants';

// ============================================
// 타입 정의
// ============================================

/** 파일 통계 */
export interface FileStats {
  totalFiles: number;
  totalSize: number;
  byExtension: Record<string, { count: number; size: number }>;
}

/** 다운로드 통계 */
export interface DownloadStats {
  exists: boolean;
  hasResourceMap: boolean;
  hasIndexHtml: boolean;
  fileCount: number;
  totalSize: number;
  byType: Record<string, number>;
}

/** 리소스 매핑 */
export interface ResourceMapping {
  originalUrl: string;
  localPath: string;
  relativePath: string;
  type: string;
  originalName: string;
  hash: string;
  size: number;
  downloadedAt: string;
}

/** 리소스 맵 파일 구조 */
export interface ResourceMapFile {
  taskId: string;
  baseUrl: string;
  createdAt: string;
  updatedAt: string;
  resources: ResourceMapping[];
}

// ============================================
// JSON 파일 유틸리티
// ============================================

/**
 * JSON 파일 읽기
 * @param filePath 파일 경로
 * @returns 파싱된 JSON 데이터 또는 null
 */
export async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}

/**
 * JSON 파일 쓰기
 * @param filePath 파일 경로
 * @param data 저장할 데이터
 * @param pretty 들여쓰기 여부
 */
export async function writeJsonFile<T>(
  filePath: string,
  data: T,
  pretty = true
): Promise<void> {
  // 디렉토리 생성
  await fs.mkdir(path.dirname(filePath), { recursive: true });

  // JSON 직렬화 및 저장
  const json = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  await fs.writeFile(filePath, json, 'utf-8');
}

/**
 * JSON 파일 안전하게 읽기 (기본값 반환)
 * @param filePath 파일 경로
 * @param defaultValue 기본값
 */
export async function readJsonFileWithDefault<T>(
  filePath: string,
  defaultValue: T
): Promise<T> {
  const data = await readJsonFile<T>(filePath);
  return data ?? defaultValue;
}

// ============================================
// 디렉토리 유틸리티
// ============================================

/**
 * 디렉토리 존재 확인
 * @param dirPath 디렉토리 경로
 */
export async function directoryExists(dirPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(dirPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

/**
 * 파일 존재 확인
 * @param filePath 파일 경로
 */
export async function fileExists(filePath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

/**
 * 디렉토리 생성 (재귀)
 * @param dirPath 디렉토리 경로
 */
export async function ensureDirectory(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

/**
 * 디렉토리에 파일이 있는지 확인
 * @param dirPath 디렉토리 경로
 */
export async function hasFiles(dirPath: string): Promise<boolean> {
  try {
    const files = await fs.readdir(dirPath);
    return files.length > 0;
  } catch {
    return false;
  }
}

// ============================================
// 파일 검색
// ============================================

/**
 * 재귀적으로 HTML 파일 검색
 * @param dir 시작 디렉토리
 * @param excludeDirs 제외할 디렉토리 목록
 */
export async function findHtmlFilesRecursive(
  dir: string,
  excludeDirs = ['screenshots', 'images', 'css', 'js', 'fonts', 'other', 'node_modules']
): Promise<string[]> {
  const htmlFiles: string[] = [];

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // 제외 디렉토리 스킵
        if (!excludeDirs.includes(entry.name)) {
          const subFiles = await findHtmlFilesRecursive(fullPath, excludeDirs);
          htmlFiles.push(...subFiles);
        }
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        htmlFiles.push(fullPath);
      }
    }
  } catch {
    // 접근 실패 시 무시
  }

  return htmlFiles;
}

/**
 * 특정 확장자 파일 검색
 * @param dir 시작 디렉토리
 * @param extensions 확장자 목록
 * @param recursive 재귀 검색 여부
 */
export async function findFilesByExtension(
  dir: string,
  extensions: string[],
  recursive = true
): Promise<string[]> {
  const files: string[] = [];
  const normalizedExts = extensions.map(ext =>
    ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`
  );

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory() && recursive) {
        const subFiles = await findFilesByExtension(fullPath, extensions, true);
        files.push(...subFiles);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (normalizedExts.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
  } catch {
    // 접근 실패 시 무시
  }

  return files;
}

// ============================================
// 통계 수집
// ============================================

/**
 * 디렉토리 파일 통계 수집
 * @param dir 디렉토리 경로
 */
export async function collectFileStats(dir: string): Promise<FileStats> {
  const stats: FileStats = {
    totalFiles: 0,
    totalSize: 0,
    byExtension: {},
  };

  async function scanDir(currentDir: string): Promise<void> {
    try {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);

        if (entry.isDirectory()) {
          await scanDir(fullPath);
        } else if (entry.isFile()) {
          try {
            const fileStat = await fs.stat(fullPath);
            const ext = path.extname(entry.name).toLowerCase() || '.unknown';

            stats.totalFiles++;
            stats.totalSize += fileStat.size;

            if (!stats.byExtension[ext]) {
              stats.byExtension[ext] = { count: 0, size: 0 };
            }
            stats.byExtension[ext].count++;
            stats.byExtension[ext].size += fileStat.size;
          } catch {
            // 파일 stat 실패 무시
          }
        }
      }
    } catch {
      // 디렉토리 접근 실패 무시
    }
  }

  await scanDir(dir);
  return stats;
}

/**
 * 다운로드 디렉토리 통계 수집
 * @param saveDir 저장 디렉토리
 */
export async function collectDownloadStats(saveDir: string): Promise<DownloadStats> {
  const stats: DownloadStats = {
    exists: false,
    hasResourceMap: false,
    hasIndexHtml: false,
    fileCount: 0,
    totalSize: 0,
    byType: {},
  };

  if (!(await directoryExists(saveDir))) {
    return stats;
  }

  stats.exists = true;
  stats.hasResourceMap = await fileExists(path.join(saveDir, 'resource-map.json'));
  stats.hasIndexHtml = await fileExists(path.join(saveDir, 'index.html'));

  const fileStats = await collectFileStats(saveDir);
  stats.fileCount = fileStats.totalFiles;
  stats.totalSize = fileStats.totalSize;

  // 확장자별 통계를 타입별로 그룹화
  const typeMap: Record<string, string[]> = {
    html: ['.html', '.htm'],
    css: ['.css'],
    js: ['.js', '.mjs'],
    image: ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico'],
    font: ['.woff', '.woff2', '.ttf', '.eot', '.otf'],
    video: ['.mp4', '.webm', '.ogg'],
    audio: ['.mp3', '.wav', '.ogg'],
  };

  for (const [ext, data] of Object.entries(fileStats.byExtension)) {
    let type = 'other';
    for (const [typeName, exts] of Object.entries(typeMap)) {
      if (exts.includes(ext)) {
        type = typeName;
        break;
      }
    }
    stats.byType[type] = (stats.byType[type] || 0) + data.count;
  }

  return stats;
}

// ============================================
// 리소스 맵 관리
// ============================================

/**
 * 리소스 맵 저장
 * @param saveDir 저장 디렉토리
 * @param resourceMap 리소스 맵 데이터
 */
export async function saveResourceMap(
  saveDir: string,
  resourceMap: ResourceMapFile
): Promise<void> {
  const mapPath = path.join(saveDir, 'resource-map.json');
  await writeJsonFile(mapPath, resourceMap);
}

/**
 * 리소스 맵 로드
 * @param saveDir 저장 디렉토리
 */
export async function loadResourceMap(
  saveDir: string
): Promise<ResourceMapFile | null> {
  const mapPath = path.join(saveDir, 'resource-map.json');
  return readJsonFile<ResourceMapFile>(mapPath);
}

// ============================================
// 스크린샷 유틸리티
// ============================================

/**
 * 스크린샷 썸네일 로드 (Base64)
 * @param saveDir 저장 디렉토리
 * @returns Base64 인코딩된 이미지 또는 null
 */
export async function loadScreenshotThumbnail(
  saveDir: string
): Promise<string | null> {
  const screenshotsDir = path.join(saveDir, 'screenshots');

  try {
    const files = await fs.readdir(screenshotsDir);
    const pngFiles = files.filter(f => f.endsWith('.png'));

    if (pngFiles.length === 0) return null;

    // 파일 크기 순으로 정렬하여 가장 작은 것 선택 (썸네일)
    const fileSizes = await Promise.all(
      pngFiles.map(async f => {
        const stat = await fs.stat(path.join(screenshotsDir, f));
        return { name: f, size: stat.size };
      })
    );
    fileSizes.sort((a, b) => a.size - b.size);

    const thumbnailPath = path.join(screenshotsDir, fileSizes[0].name);
    const buffer = await fs.readFile(thumbnailPath);
    return `data:image/png;base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

// ============================================
// 경로 유틸리티
// ============================================

/**
 * 저장소 파일 경로 가져오기
 */
export function getStorageFilePath(): string {
  return STORAGE_FILE;
}

/**
 * 다운로드 디렉토리 경로 가져오기
 */
export function getDownloadsDir(): string {
  return DOWNLOADS_DIR;
}

/**
 * 태스크 저장 디렉토리 경로 생성
 * @param taskId 태스크 ID
 */
export function getTaskSaveDir(taskId: string): string {
  return path.join(DOWNLOADS_DIR, taskId);
}
