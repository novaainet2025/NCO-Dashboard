/**
import { Check } from 'lucide-react';

 * CDN Utilities - Helper functions for CDN operations
 * Includes URL transformation, validation, and analysis tools
 */

import {
  detectCDN,
  parseCDNUrl,
  normalizeUrl,
  getRateLimitInfo,
  CDNName,
  CDN_REGISTRY,
  CDNUrl,
} from './cdn-registry';

/**
 * Validate if URL is from a known CDN
 */
export function isKnownCDNUrl(url: string): boolean {
  const cdnName = detectCDN(url);
  return cdnName !== 'custom';
}

/**
 * Get all alternative CDN URLs for a package
 */
export function getAlternativeCDNUrls(url: string): string[] {
  const parsed = parseCDNUrl(url);

  if (!parsed.packageName) {
    return [url];
  }

  const alternatives: string[] = [url];

  // Build URLs for different CDNs
  if (parsed.filePath) {
    // jsDelivr npm
    alternatives.push(
      `https://cdn.jsdelivr.net/npm/${parsed.packageName}@${parsed.version || 'latest'}/${parsed.filePath}`
    );

    // unpkg
    alternatives.push(
      `https://unpkg.com/${parsed.packageName}@${parsed.version || 'latest'}/${parsed.filePath}`
    );

    // cdnjs (only if library name doesn't have slash)
    if (!parsed.packageName.includes('/')) {
      alternatives.push(
        `https://cdnjs.cloudflare.com/ajax/libs/${parsed.packageName}/${parsed.version || 'latest'}/${parsed.filePath}`
      );
    }

    // esm.sh
    alternatives.push(
      `https://esm.sh/${parsed.packageName}@${parsed.version || 'latest'}/${parsed.filePath}`
    );
  }

  // Remove duplicates
  return Array.from(new Set(alternatives));
}

/**
 * Transform URL to preferred CDN
 */
export function transformUrlToCDN(url: string, targetCDN: CDNName): string | null {
  const parsed = parseCDNUrl(url);

  if (!parsed.packageName || !parsed.filePath) {
    return null;
  }

  const version = parsed.version || 'latest';

  switch (targetCDN) {
    case 'jsdelivr':
      return `https://cdn.jsdelivr.net/npm/${parsed.packageName}@${version}/${parsed.filePath}`;

    case 'unpkg':
      return `https://unpkg.com/${parsed.packageName}@${version}/${parsed.filePath}`;

    case 'cdnjs':
      if (parsed.packageName.includes('/')) return null;
      return `https://cdnjs.cloudflare.com/ajax/libs/${parsed.packageName}/${version}/${parsed.filePath}`;

    case 'esm.sh':
      return `https://esm.sh/${parsed.packageName}@${version}/${parsed.filePath}`;

    case 'skypack':
      return `https://cdn.skypack.dev/${parsed.packageName}@${version}/${parsed.filePath}`;

    case 'bunjs':
      return `https://bunjs.com/${parsed.packageName}@${version}/${parsed.filePath}`;

    case 'npm':
      return `https://registry.npmjs.org/${parsed.packageName}/${version}/${parsed.filePath}`;

    default:
      return null;
  }
}

/**
 * Batch transform URLs to a target CDN
 */
export function transformUrlsBatch(urls: string[], targetCDN: CDNName): Map<string, string | null> {
  const results = new Map<string, string | null>();

  for (const url of urls) {
    results.set(url, transformUrlToCDN(url, targetCDN));
  }

  return results;
}

/**
 * Check if URL is minified
 */
export function isMinified(url: string): boolean {
  return /\.min\.(js|css)$/.test(url);
}

/**
 * Get unminified version of URL
 */
export function getUnminifiedUrl(url: string): string {
  return url.replace(/\.min\.(js|css)$/, '.$1');
}

/**
 * Get minified version of URL
 */
export function getMinifiedUrl(url: string): string {
  if (isMinified(url)) return url;

  return url.replace(/\.(js|css)$/, '.min.$1');
}

/**
 * Extract package info from URL
 */
export interface PackageInfo {
  name: string;
  version?: string;
  file: string;
  minified: boolean;
  format?: 'umd' | 'esm' | 'cjs' | 'iife' | 'unknown';
  cdn: CDNName;
}

export function extractPackageInfo(url: string): PackageInfo | null {
  const parsed = parseCDNUrl(url);

  if (!parsed.packageName || !parsed.filePath) {
    return null;
  }

  return {
    name: parsed.packageName,
    version: parsed.version,
    file: parsed.filePath,
    minified: parsed.isMinified ?? false,
    format: parsed.format,
    cdn: parsed.cdnName,
  };
}

/**
 * Check if URL is for a specific package version
 */
export function isVersionedUrl(url: string): boolean {
  const parsed = parseCDNUrl(url);
  return !!parsed.version && parsed.version !== 'latest';
}

/**
 * Get version from URL if present
 */
export function getVersionFromUrl(url: string): string | undefined {
  const parsed = parseCDNUrl(url);
  return parsed.version;
}

/**
 * Check if two URLs reference the same package
 */
export function isSamePackage(url1: string, url2: string): boolean {
  const parsed1 = parseCDNUrl(url1);
  const parsed2 = parseCDNUrl(url2);

  return parsed1.packageName === parsed2.packageName;
}

/**
 * Check CDN health with a test request
 */
export async function checkCDNHealth(
  cdnName: CDNName,
  timeout: number = 5000
): Promise<{
  healthy: boolean;
  responseTime: number;
  error?: string;
}> {
  const startTime = Date.now();

  try {
    // Use a small, common package as test
    const testUrl = getTestUrl(cdnName);

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(testUrl, {
      method: 'HEAD',
      signal: controller.signal,
    })
      .catch(async () => {
        // Fallback to GET if HEAD not supported
        return fetch(testUrl, { signal: controller.signal });
      })
      .finally(() => clearTimeout(timeoutId));

    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      return {
        healthy: false,
        responseTime,
        error: `HTTP ${response.status}`,
      };
    }

    return {
      healthy: true,
      responseTime,
    };
  } catch (error) {
    const responseTime = Date.now() - startTime;
    return {
      healthy: false,
      responseTime,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Batch check CDN health
 */
export async function checkAllCDNHealth(
  timeout: number = 5000
): Promise<Record<CDNName, { healthy: boolean; responseTime: number; error?: string }>> {
  const results: Record<string, { healthy: boolean; responseTime: number; error?: string }> = {};

  const cdnNames = Object.keys(CDN_REGISTRY) as CDNName[];

  for (const cdnName of cdnNames) {
    if (cdnName === 'custom') continue;

    results[cdnName] = await checkCDNHealth(cdnName, timeout);
  }

  return results as Record<CDNName, { healthy: boolean; responseTime: number; error?: string }>;
}

/**
 * Get test URL for CDN health check
 */
function getTestUrl(cdnName: CDNName): string {
  const testUrls: Record<CDNName, string> = {
    jsdelivr: 'https://cdn.jsdelivr.net/npm/jquery@3/dist/jquery.min.js',
    unpkg: 'https://unpkg.com/jquery@3/dist/jquery.min.js',
    cdnjs: 'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.0/jquery.min.js',
    cloudflare: 'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.0/jquery.min.js',
    'esm.sh': 'https://esm.sh/jquery@3',
    skypack: 'https://cdn.skypack.dev/jquery',
    bunjs: 'https://bunjs.com/jquery@3',
    'deno.land': 'https://cdn.deno.land/x/oak@v12/mod.ts',
    npm: 'https://registry.npmjs.org/jquery/3.7.0',
    yarn: 'https://registry.yarnpkg.com/jquery/3.7.0',
    custom: 'https://example.com',
  };

  return testUrls[cdnName];
}

/**
 * Analyze CDN URL patterns in a batch of URLs
 */
export interface CDNAnalysis {
  totalUrls: number;
  cdnDistribution: Partial<Record<CDNName, number>>;
  minifiedCount: number;
  versionedCount: number;
  packageCount: number;
  topPackages: Array<{
    name: string;
    count: number;
    versions: string[];
    cdns: CDNName[];
  }>;
}

export function analyzeCDNUsage(urls: string[]): CDNAnalysis {
  const cdnCounts: Partial<Record<CDNName, number>> = {};
  const packageMap = new Map<
    string,
    {
      count: number;
      versions: Set<string>;
      cdns: Set<CDNName>;
    }
  >();

  let minifiedCount = 0;
  let versionedCount = 0;

  for (const url of urls) {
    const parsed = parseCDNUrl(url);
    const cdnName = parsed.cdnName;

    // Count CDN usage
    cdnCounts[cdnName] = (cdnCounts[cdnName] || 0) + 1;

    // Count minified
    if (parsed.isMinified) minifiedCount++;

    // Track packages
    if (parsed.packageName) {
      const key = parsed.packageName;
      const existing = packageMap.get(key) || {
        count: 0,
        versions: new Set<string>(),
        cdns: new Set<CDNName>(),
      };

      existing.count++;
      if (parsed.version) existing.versions.add(parsed.version);
      existing.cdns.add(cdnName);

      packageMap.set(key, existing);
    }

    // Count versioned
    if (parsed.version && parsed.version !== 'latest') {
      versionedCount++;
    }
  }

  // Build top packages
  const topPackages = Array.from(packageMap.entries())
    .map(([name, data]) => ({
      name,
      count: data.count,
      versions: Array.from(data.versions),
      cdns: Array.from(data.cdns),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    totalUrls: urls.length,
    cdnDistribution: cdnCounts,
    minifiedCount,
    versionedCount,
    packageCount: packageMap.size,
    topPackages,
  };
}

/**
 * Get bandwidth savings estimate from minification
 */
export function estimateBandwidthSavings(urls: string[]): {
  minifiedCount: number;
  unminifiedCount: number;
  estimatedSavingsPercent: number;
  recommendation: string;
} {
  const minifiedCount = urls.filter((url) => isMinified(url)).length;
  const unminifiedCount = urls.length - minifiedCount;
  const estimatedSavingsPercent =
    minifiedCount > 0 ? Math.round((minifiedCount / urls.length) * 100) : 0;

  let recommendation = '';
  if (minifiedCount < urls.length * 0.5) {
    recommendation = 'Consider minifying more resources for bandwidth optimization';
  } else if (minifiedCount === urls.length) {
    recommendation = 'All resources are minified. Good optimization!';
  } else {
    recommendation = 'Most resources are minified. Minor optimization opportunity.';
  }

  return {
    minifiedCount,
    unminifiedCount,
    estimatedSavingsPercent,
    recommendation,
  };
}

/**
 * Get rate limit recommendations for a batch of URLs
 */
export function getRateLimitRecommendations(urls: string[]): {
  cdn: CDNName;
  count: number;
  recommendedConcurrency: number;
  estimatedDurationSeconds: number;
}[] {
  const urlsBycdn = new Map<CDNName, string[]>();

  for (const url of urls) {
    const cdnName = detectCDN(url);
    if (!urlsBycdn.has(cdnName)) {
      urlsBycdn.set(cdnName, []);
    }
    urlsBycdn.get(cdnName)!.push(url);
  }

  const recommendations = Array.from(urlsBycdn.entries()).map(([cdnName, cdnUrls]) => {
    const rateLimit = getRateLimitInfo(cdnName);
    const concurrency = Math.min(rateLimit.concurrentRequests, cdnUrls.length);
    const estimatedDurationSeconds = Math.ceil(cdnUrls.length / rateLimit.requestsPerSecond);

    return {
      cdn: cdnName,
      count: cdnUrls.length,
      recommendedConcurrency: concurrency,
      estimatedDurationSeconds,
    };
  });

  return recommendations.sort((a, b) => b.estimatedDurationSeconds - a.estimatedDurationSeconds);
}
