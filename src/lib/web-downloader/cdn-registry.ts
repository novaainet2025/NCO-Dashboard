/**
import { Check, File, Package } from 'lucide-react';

 * CDN Pattern Registry and Handling System
 * Supports: Cloudflare, jsDelivr, unpkg, cdnjs, and other common CDNs
 *
 * Features:
 * - URL pattern matching and normalization
 * - Version detection and resolution
 * - Mirror/fallback strategies
 * - Rate limit handling per CDN
 * - Cache optimization metadata
 */

export type CDNName =
  | 'cloudflare'
  | 'jsdelivr'
  | 'unpkg'
  | 'cdnjs'
  | 'esm.sh'
  | 'skypack'
  | 'bunjs'
  | 'deno.land'
  | 'npm'
  | 'yarn'
  | 'custom';

export interface CDNPattern {
  /** CDN identifier */
  name: CDNName;
  /** Display name */
  displayName: string;
  /** Primary domain patterns */
  domains: string[];
  /** URL pattern regex for matching */
  patterns: RegExp[];
  /** Base URL for CDN */
  baseUrl: string;
  /** Whether this CDN requires specific handling */
  requiresSpecialHandling?: boolean;
  /** Version resolution strategy */
  versionStrategy?: 'latest' | 'pinned' | 'semver' | 'query-param';
  /** Rate limit info */
  rateLimit?: {
    requestsPerSecond: number;
    concurrentRequests: number;
    backoffMultiplier: number;
  };
  /** Supports CORS */
  supportsCors: boolean;
  /** Caching headers behavior */
  cacheStrategy?: 'aggressively-cacheable' | 'immutable' | 'time-limited';
  /** Alternative mirrors if available */
  mirrors?: string[];
}

export interface CDNUrl {
  /** Detected CDN name */
  cdnName: CDNName;
  /** Original URL */
  originalUrl: string;
  /** Normalized URL */
  normalizedUrl: string;
  /** Package name if detected */
  packageName?: string;
  /** Package version if detected */
  version?: string;
  /** File path within package */
  filePath?: string;
  /** Is this a minified version */
  isMinified?: boolean;
  /** Detected format/type */
  format?: 'umd' | 'esm' | 'cjs' | 'iife' | 'unknown';
}

export interface CDNDownloadStrategy {
  /** Primary URL to attempt first */
  primaryUrl: string;
  /** Fallback URLs in priority order */
  fallbackUrls: string[];
  /** Headers to use for this request */
  headers: Record<string, string>;
  /** Expected Content-Type */
  expectedContentType?: string[];
  /** Whether to follow redirects */
  followRedirects: boolean;
  /** Timeout in milliseconds */
  timeout: number;
  /** Whether to decompress gzip */
  decompressGzip: boolean;
  /** Cache control hint */
  cacheHint?: 'immutable' | 'long-term' | 'short-term';
}

/**
 * Cloudflare Workers/CDN patterns
 */
const CLOUDFLARE_PATTERN: CDNPattern = {
  name: 'cloudflare',
  displayName: 'Cloudflare',
  domains: ['cloudflare.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com'],
  patterns: [
    /https?:\/\/(cdn\.)?jsdelivr\.net\/npm\/(.+?)(?:@(.+?))?\/(.+)/,
    /https?:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(.+?)\/(.+?)\/(.+)/,
  ],
  baseUrl: 'https://cdn.jsdelivr.net',
  supportsCors: true,
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 30,
    concurrentRequests: 50,
    backoffMultiplier: 2,
  },
  mirrors: ['https://npm.elemecdn.com', 'https://unpkg.zhimg.com'],
};

/**
 * jsDelivr patterns
 */
const JSDELIVR_PATTERN: CDNPattern = {
  name: 'jsdelivr',
  displayName: 'jsDelivr',
  domains: ['jsdelivr.net', 'cdn.jsdelivr.net'],
  patterns: [
    /https?:\/\/cdn\.jsdelivr\.net\/npm\/(.+?)(?:@(.+?))?\/(.+)/,
    /https?:\/\/cdn\.jsdelivr\.net\/gh\/(.+?)\/(.+?)(?:@(.+?))?\/(.+)/,
    /https?:\/\/jsdelivr\.net\/npm\/(.+?)(?:@(.+?))?\/(.+)/,
  ],
  baseUrl: 'https://cdn.jsdelivr.net',
  supportsCors: true,
  versionStrategy: 'semver',
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 30,
    concurrentRequests: 50,
    backoffMultiplier: 2,
  },
  mirrors: ['https://npm.elemecdn.com', 'https://unpkg.zhimg.com', 'https://cdnjs.cloudflare.com'],
};

/**
 * unpkg patterns
 */
const UNPKG_PATTERN: CDNPattern = {
  name: 'unpkg',
  displayName: 'unpkg',
  domains: ['unpkg.com'],
  patterns: [
    /https?:\/\/unpkg\.com\/(.+?)(?:@(.+?))?(?:\/(.+))?/,
    /https?:\/\/unpkg\.com\/(.+?)@(.+?)\/(.+)/,
  ],
  baseUrl: 'https://unpkg.com',
  supportsCors: true,
  versionStrategy: 'semver',
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 20,
    concurrentRequests: 30,
    backoffMultiplier: 2,
  },
  mirrors: ['https://cdn.jsdelivr.net/npm', 'https://cdnjs.cloudflare.com'],
};

/**
 * cdnjs patterns
 */
const CDNJS_PATTERN: CDNPattern = {
  name: 'cdnjs',
  displayName: 'cdnjs',
  domains: ['cdnjs.cloudflare.com'],
  patterns: [/https?:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(.+?)\/(.+?)\/(.+)/],
  baseUrl: 'https://cdnjs.cloudflare.com/ajax/libs',
  supportsCors: true,
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 30,
    concurrentRequests: 50,
    backoffMultiplier: 2,
  },
};

/**
 * esm.sh patterns (ES modules)
 */
const ESM_SH_PATTERN: CDNPattern = {
  name: 'esm.sh',
  displayName: 'esm.sh',
  domains: ['esm.sh'],
  patterns: [
    /https?:\/\/esm\.sh\/(.+?)(?:@(.+?))?(?:\/(.+))?/,
    /https?:\/\/esm\.sh\/v\d+\/(.+?)@(.+?)(\/(.+))?/,
  ],
  baseUrl: 'https://esm.sh',
  supportsCors: true,
  requiresSpecialHandling: true,
  versionStrategy: 'semver',
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 20,
    concurrentRequests: 30,
    backoffMultiplier: 2,
  },
};

/**
 * Skypack patterns (deprecated but still in use)
 */
const SKYPACK_PATTERN: CDNPattern = {
  name: 'skypack',
  displayName: 'Skypack',
  domains: ['cdn.skypack.dev', 'skypack.dev'],
  patterns: [
    /https?:\/\/cdn\.skypack\.dev\/(.+?)(?:@(.+?))?(?:\/(.+))?/,
    /https?:\/\/skypack\.dev\/(.+?)(?:@(.+?))?/,
  ],
  baseUrl: 'https://cdn.skypack.dev',
  supportsCors: true,
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 15,
    concurrentRequests: 20,
    backoffMultiplier: 2,
  },
  mirrors: ['https://esm.sh', 'https://cdn.jsdelivr.net/npm'],
};

/**
 * bun.sh patterns
 */
const BUNJS_PATTERN: CDNPattern = {
  name: 'bunjs',
  displayName: 'bun.sh',
  domains: ['bunjs.com', 'bun.sh'],
  patterns: [/https?:\/\/bunjs\.com\/(.+?)(?:@(.+?))?(?:\/(.+))?/],
  baseUrl: 'https://bunjs.com',
  supportsCors: true,
  requiresSpecialHandling: true,
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 20,
    concurrentRequests: 25,
    backoffMultiplier: 2,
  },
};

/**
 * deno.land patterns
 */
const DENO_LAND_PATTERN: CDNPattern = {
  name: 'deno.land',
  displayName: 'deno.land',
  domains: ['deno.land', 'cdn.deno.land'],
  patterns: [/https?:\/\/(cdn\.)?deno\.land\/x\/(.+?)(?:@(.+?))?\/(.+)/],
  baseUrl: 'https://cdn.deno.land/x',
  supportsCors: true,
  requiresSpecialHandling: true,
  cacheStrategy: 'immutable',
  rateLimit: {
    requestsPerSecond: 20,
    concurrentRequests: 25,
    backoffMultiplier: 2,
  },
};

/**
 * npm/yarn CDN fallbacks
 */
const NPM_PATTERN: CDNPattern = {
  name: 'npm',
  displayName: 'npm Registry',
  domains: ['registry.npmjs.org', 'registry.npm.taobao.org'],
  patterns: [/https?:\/\/registry\.npmjs\.org\/(.+?)\/(.+?)\/(.*)/],
  baseUrl: 'https://registry.npmjs.org',
  supportsCors: true,
  versionStrategy: 'pinned',
  rateLimit: {
    requestsPerSecond: 10,
    concurrentRequests: 10,
    backoffMultiplier: 3,
  },
  mirrors: ['https://registry.npm.taobao.org', 'https://registry.yarnpkg.com'],
};

const YARN_PATTERN: CDNPattern = {
  name: 'yarn',
  displayName: 'Yarn Registry',
  domains: ['registry.yarnpkg.com'],
  patterns: [/https?:\/\/registry\.yarnpkg\.com\/(.+?)\/(.+?)\/(.*)/],
  baseUrl: 'https://registry.yarnpkg.com',
  supportsCors: true,
  versionStrategy: 'pinned',
  rateLimit: {
    requestsPerSecond: 10,
    concurrentRequests: 10,
    backoffMultiplier: 3,
  },
  mirrors: ['https://registry.npmjs.org', 'https://registry.npm.taobao.org'],
};

/**
 * CDN Registry - Master list of all supported CDNs
 */
export const CDN_REGISTRY: Record<CDNName, CDNPattern> = {
  cloudflare: CLOUDFLARE_PATTERN,
  jsdelivr: JSDELIVR_PATTERN,
  unpkg: UNPKG_PATTERN,
  cdnjs: CDNJS_PATTERN,
  'esm.sh': ESM_SH_PATTERN,
  skypack: SKYPACK_PATTERN,
  bunjs: BUNJS_PATTERN,
  'deno.land': DENO_LAND_PATTERN,
  npm: NPM_PATTERN,
  yarn: YARN_PATTERN,
  custom: {
    name: 'custom',
    displayName: 'Custom CDN',
    domains: [],
    patterns: [],
    baseUrl: '',
    supportsCors: false,
  },
};

/**
 * Detect CDN from URL
 */
export function detectCDN(url: string): CDNName {
  const urlLower = url.toLowerCase();

  for (const [name, pattern] of Object.entries(CDN_REGISTRY)) {
    if (pattern.domains.some((domain) => urlLower.includes(domain))) {
      return name as CDNName;
    }
    if (pattern.patterns.some((regex) => regex.test(url))) {
      return name as CDNName;
    }
  }

  return 'custom';
}

/**
 * Parse CDN URL and extract components
 */
export function parseCDNUrl(url: string): CDNUrl {
  const cdnName = detectCDN(url);
  const pattern = CDN_REGISTRY[cdnName];

  const result: CDNUrl = {
    cdnName,
    originalUrl: url,
    normalizedUrl: url,
  };

  // Parse based on CDN type
  if (cdnName === 'jsdelivr' || cdnName === 'cloudflare') {
    const npmMatch = url.match(/\/npm\/(@?[^@]+?)(?:@([^/]+?))?\/(.+)/);
    const ghMatch = url.match(/\/gh\/([^/]+?)\/([^/]+?)(?:@([^/]+?))?\/(.+)/);
    // Also check for cdnjs.cloudflare.com pattern
    const cdnjsMatch = url.match(/\/ajax\/libs\/([^/]+?)\/([^/]+?)\/(.+)/);

    if (npmMatch) {
      result.packageName = npmMatch[1];
      result.version = npmMatch[2];
      result.filePath = npmMatch[3];
    } else if (ghMatch) {
      result.packageName = `${ghMatch[1]}/${ghMatch[2]}`;
      result.version = ghMatch[3];
      result.filePath = ghMatch[4];
    } else if (cdnjsMatch) {
      // Handle cdnjs.cloudflare.com URLs
      result.packageName = cdnjsMatch[1];
      result.version = cdnjsMatch[2];
      result.filePath = cdnjsMatch[3];
    }
  } else if (cdnName === 'unpkg') {
    const match = url.match(/\/(@?[^@]+?)(?:@([^/]+?))?(?:\/(.+))?/);
    if (match) {
      result.packageName = match[1];
      result.version = match[2];
      result.filePath = match[3];
    }
  } else if (cdnName === 'cdnjs') {
    const match = url.match(/\/ajax\/libs\/([^/]+?)\/([^/]+?)\/(.+)/);
    if (match) {
      result.packageName = match[1];
      result.version = match[2];
      result.filePath = match[3];
    }
  } else if (cdnName === 'esm.sh') {
    const match = url.match(/\/(?:v\d+\/)?(@?[^@]+?)(?:@([^/]+?))?(?:\/(.+))?/);
    if (match) {
      result.packageName = match[1];
      result.version = match[2];
      result.filePath = match[3];
      result.format = 'esm';
    }
  }

  // Handle jQuery CDN (code.jquery.com)
  if (!result.version && url.includes('code.jquery.com')) {
    // Pattern: https://code.jquery.com/jquery-3.7.1.min.js
    const jqueryMatch = url.match(/jquery-(\d+\.\d+\.\d+)/);
    if (jqueryMatch) {
      result.packageName = 'jquery';
      result.version = jqueryMatch[1];
      result.filePath = url.split('/').pop() || '';
    }
  }

  // Detect minification
  result.isMinified = /\.min\.(js|css)$/.test(result.filePath || url);

  // Detect format
  if (url.includes('.mjs')) {
    result.format = 'esm';
  } else if (url.includes('.cjs')) {
    result.format = 'cjs';
  } else if (url.includes('umd')) {
    result.format = 'umd';
  }

  result.normalizedUrl = normalizeUrl(url, cdnName);

  return result;
}

/**
 * Normalize URLs for consistency
 */
export function normalizeUrl(url: string, cdnName?: CDNName): string {
  try {
    const urlObj = new URL(url);
    const cdn = cdnName || detectCDN(url);

    // Remove common tracking/optimization parameters
    const paramsToRemove = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
      'fbclid',
      'gclid',
      '_ga',
    ];

    paramsToRemove.forEach((param) => {
      urlObj.searchParams.delete(param);
    });

    // Normalize https
    urlObj.protocol = 'https:';

    // CDN-specific normalization
    if (cdn === 'jsdelivr') {
      // Prefer https://cdn.jsdelivr.net
      urlObj.hostname = 'cdn.jsdelivr.net';
    } else if (cdn === 'unpkg') {
      urlObj.hostname = 'unpkg.com';
    } else if (cdn === 'cdnjs') {
      urlObj.hostname = 'cdnjs.cloudflare.com';
    }

    return urlObj.href;
  } catch {
    return url;
  }
}

/**
 * Generate download strategy for a CDN URL
 */
export function getDownloadStrategy(url: string): CDNDownloadStrategy {
  const cdnName = detectCDN(url);
  const pattern = CDN_REGISTRY[cdnName];

  const normalizedUrl = normalizeUrl(url, cdnName);
  const fallbackUrls: string[] = [];

  // Generate fallback URLs from mirrors
  if (pattern.mirrors && pattern.mirrors.length > 0) {
    fallbackUrls.push(
      ...pattern.mirrors.map((mirror) => {
        try {
          const originalUrlObj = new URL(url);
          const pathname = originalUrlObj.pathname + originalUrlObj.search;

          if (cdnName === 'jsdelivr' && mirror.includes('cdnjs')) {
            // Convert to cdnjs format
            const match = pathname.match(/\/npm\/([^@]+?)(?:@([^/]+?))?\/(.+)/);
            if (match) {
              return `${mirror}/${match[1]}/${match[2] || 'latest'}/${match[3]}`;
            }
          }

          return mirror + pathname;
        } catch {
          return mirror;
        }
      })
    );
  }

  // Add direct npm registry fallback for packages
  const parsed = parseCDNUrl(url);
  if (parsed.packageName && parsed.filePath && cdnName !== 'npm') {
    fallbackUrls.push(
      `https://unpkg.com/${parsed.packageName}@${parsed.version || 'latest'}/${parsed.filePath}`
    );
    fallbackUrls.push(
      `https://cdn.jsdelivr.net/npm/${parsed.packageName}@${parsed.version || 'latest'}/${parsed.filePath}`
    );
  }

  // Determine expected content type
  const expectedContentType: string[] = [];
  if (url.endsWith('.js') || url.endsWith('.mjs') || url.endsWith('.cjs')) {
    expectedContentType.push('application/javascript', 'text/javascript');
  } else if (url.endsWith('.css')) {
    expectedContentType.push('text/css');
  } else if (url.endsWith('.json') || url.includes('package.json')) {
    expectedContentType.push('application/json');
  }

  return {
    primaryUrl: normalizedUrl,
    fallbackUrls: fallbackUrls.slice(0, 3), // Limit to 3 fallbacks
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: expectedContentType.length > 0 ? expectedContentType.join(', ') : '*/*',
      'Accept-Encoding': 'gzip, deflate, br',
    },
    expectedContentType,
    followRedirects: true,
    timeout: 30000,
    decompressGzip: true,
    cacheHint: pattern.cacheStrategy as any,
  };
}

/**
 * Check if URL should be cached aggressively
 */
export function shouldAggressivelyCacheUrl(url: string): boolean {
  const cdnName = detectCDN(url);
  const pattern = CDN_REGISTRY[cdnName];

  return (
    pattern.cacheStrategy === 'immutable' || pattern.cacheStrategy === 'aggressively-cacheable'
  );
}

/**
 * Get rate limit info for CDN
 */
export function getRateLimitInfo(cdnName: CDNName) {
  const pattern = CDN_REGISTRY[cdnName];
  return (
    pattern.rateLimit || {
      requestsPerSecond: 10,
      concurrentRequests: 10,
      backoffMultiplier: 2,
    }
  );
}

/**
 * Check if CDN supports CORS
 */
export function supportsCors(cdnName: CDNName): boolean {
  return CDN_REGISTRY[cdnName].supportsCors;
}

/**
 * Get recommended headers for CDN
 */
export function getRecommendedHeaders(cdnName: CDNName): Record<string, string> {
  const pattern = CDN_REGISTRY[cdnName];

  const headers: Record<string, string> = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  };

  // Add CORS headers if supported
  if (pattern.supportsCors) {
    headers['Accept'] = '*/*';
    headers['Accept-Encoding'] = 'gzip, deflate, br';
  }

  return headers;
}

/**
 * Batch URLs by CDN for optimized downloading
 */
export function batchUrlsByCDN(urls: string[]): Partial<Record<CDNName, string[]>> {
  const batches: Partial<Record<CDNName, string[]>> = {};

  for (const url of urls) {
    const cdnName = detectCDN(url);
    if (!batches[cdnName]) {
      batches[cdnName] = [];
    }
    batches[cdnName]!.push(url);
  }

  return batches;
}

/**
 * Get best performing CDN for a URL from alternatives
 */
export function selectBestCDN(url: string): CDNDownloadStrategy {
  const cdnName = detectCDN(url);
  const pattern = CDN_REGISTRY[cdnName];

  // If this CDN has mirrors, create strategies for comparison
  const primaryStrategy = getDownloadStrategy(url);

  // For now, return primary strategy
  // In production, this could use historical performance data
  return primaryStrategy;
}
