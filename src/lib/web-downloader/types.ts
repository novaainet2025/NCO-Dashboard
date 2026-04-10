/**
 * Web Downloader Types
 * TypeScript 마이그레이션 - 웹사이트 다운로더 타입 정의
 */

export type ResourceType = 'html' | 'css' | 'js' | 'image' | 'font' | 'video' | 'audio' | 'other';

// [P11-A] 에러 분류 타입
export type ErrorCategory = 'transient' | 'permanent' | 'unknown';

// [P11-A] Rate Limiting 엔트리 타입
export interface RateLimitEntry {
  count: number;
  resetTime: number;
}

export interface DownloadOptions {
  url: string;
  saveDir: string;
  maxDepth?: number;
  maxConcurrency?: number;
  timeout?: number;
  waitForSelector?: string;
  waitForTimeout?: number;
  includeExternalResources?: boolean;
  respectRobotsTxt?: boolean;
  userAgent?: string;
  headers?: Record<string, string>;
  cookies?: Array<{
    name: string;
    value: string;
    domain?: string;
    path?: string;
  }>;
  viewport?: {
    width: number;
    height: number;
  };
  // 엄격한 비교를 위한 옵션
  comparisonThreshold?: number; // 기본값: 0.01 (1%)
  enableVisualComparison?: boolean;
  // FIX: 누락 페이지 방지 옵션
  /** 우선순위 페이지 목록 (maxDepth 무시하고 반드시 다운로드) */
  priorityPages?: string[];
  /** sitemap.xml 자동 발견 및 파싱 */
  discoverSitemap?: boolean;
}

/**
 * URL 매핑 정보 - CSS 후처리 시 사용
 */
export interface UrlMappingInfo {
  fonts: Array<{ from: string; to: string }>;
  images: Array<{ from: string; to: string }>;
}

export interface DownloadedResource {
  id: string;
  originalUrl: string;
  localPath: string;
  type: ResourceType;
  size: number;
  hash: string;
  downloadedAt: Date;
  status: 'success' | 'failed' | 'skipped';
  error?: string;
  parentUrl?: string;
  depth: number;
  /** CSS 파일에 대한 URL 매핑 정보 (P1 수정: @font-face, background-image URL 변환) */
  urlMappings?: UrlMappingInfo;
}

export interface DownloadProgress {
  taskId: string;
  url: string;
  phase:
    | 'initializing'
    | 'crawling'
    | 'downloading'
    | 'processing'
    | 'comparing'
    | 'completed'
    | 'failed';
  totalResources: number;
  downloadedResources: number;
  failedResources: number;
  currentResource?: string;
  percentage: number;
  bytesDownloaded: number;
  estimatedTotalBytes: number;
  startedAt: Date;
  estimatedTimeRemaining?: number;
  errors: Array<{
    url: string;
    error: string;
    timestamp: Date;
  }>;
}

export interface CrawledPage {
  url: string;
  title: string;
  depth: number;
  links: string[];
  resources: Array<{
    url: string;
    type: ResourceType;
  }>;
  html: string;
  screenshot?: Buffer;
}

/**
 * CSS 후처리 결과
 */
export interface CssProcessingResult {
  processed: number;
  fontUrls: number;
  bgUrls: number;
}

export interface DownloadResult {
  taskId: string;
  url: string;
  saveDir: string;
  success: boolean;
  startedAt: Date;
  completedAt: Date;
  duration: number;
  pages: CrawledPage[];
  resources: DownloadedResource[];
  totalSize: number;
  comparison?: ComparisonResult;
  /** 엄격한 기능 검증 결과 */
  validation?: StrictValidationResult;
  /** CSS 후처리 결과 (P1 수정: @font-face, background-image URL 변환) */
  cssProcessing?: CssProcessingResult;
  errors: Array<{
    url: string;
    error: string;
  }>;
}

export interface ComparisonResult {
  passed: boolean;
  threshold: number;
  actualDifference: number;
  similarity: number; // 유사도 (0-100%)
  pages: Array<{
    url: string;
    originalScreenshot: string;
    downloadedScreenshot: string;
    diffImage?: string;
    differencePercentage: number;
    passed: boolean;
    structuralMatch: boolean;
    domDifferences: DomDifference[];
  }>;
  summary: {
    totalPages: number;
    passedPages: number;
    failedPages: number;
    averageDifference: number;
  };
}

/**
 * 엄격한 기능 검증 결과
 * 이미지, 링크, 리소스, 스크롤, 네비게이션 등 실제 기능 검증
 */
export interface StrictValidationResult {
  passed: boolean;
  images: {
    total: number;
    accessible: number;
    broken: string[]; // 접근 불가 이미지 경로 목록
  };
  links: {
    total: number;
    valid: number;
    broken: string[]; // 깨진 링크 목록
    external: number; // 외부 링크 수
  };
  resources: {
    css: { total: number; loaded: number; failed: string[] };
    js: { total: number; loaded: number; failed: string[] };
    fonts: { total: number; loaded: number; failed: string[] };
  };
  scroll: {
    tested: boolean;
    works: boolean;
  };
  navigation: {
    tested: boolean;
    works: boolean;
    failedLinks: string[];
  };
  summary: string;
}

export interface DomDifference {
  type: 'added' | 'removed' | 'modified' | 'attribute';
  selector: string;
  description: string;
  originalValue?: string;
  newValue?: string;
}

export interface DownloadTask {
  id: string;
  url: string;
  options: DownloadOptions;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: DownloadProgress;
  result?: DownloadResult;
  createdAt: Date;
  updatedAt: Date;
}

// Python to TypeScript 변환 관련 타입
export interface CodeConversionResult {
  success: boolean;
  originalFile: string;
  convertedFile: string;
  originalCode: string;
  convertedCode: string;
  warnings: string[];
  errors: string[];
  mappings: Array<{
    pythonConstruct: string;
    typescriptEquivalent: string;
    line: number;
  }>;
}

export interface LibraryMapping {
  python: string;
  typescript: string;
  importStatement: string;
  notes?: string;
}

// WebSocket 이벤트 타입
export interface DownloaderWebSocketEvent {
  type: 'progress' | 'resource' | 'page' | 'comparison' | 'error' | 'complete';
  taskId: string;
  timestamp: Date;
  data:
    | DownloadProgress
    | DownloadedResource
    | CrawledPage
    | ComparisonResult
    | { error: string }
    | DownloadResult;
}
