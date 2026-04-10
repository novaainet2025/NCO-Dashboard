/**
import { Check, Link, Replace } from 'lucide-react';

 * Parallel Migration Workers
 *
 * 병렬 마이그레이션 워커 - 링크 수정, CSS 패치, JS 변환
 * 50개 동시 처리 지원
 */

import type { MigrationTask } from './parallel-engine';

import { systemLogger } from '../logger';
// Node.js caches modules internally, so dynamic imports are fast after first load
// We import on each call to avoid race condition issues with parallel execution
async function getModules() {
  const fs = await import('fs/promises');
  const path = await import('path');
  return { fs, path };
}

export interface MigrationResult {
  modified: boolean;
  changes: number;
  details?: Array<{
    type: string;
    from: string;
    to: string;
    line?: number;
  }>;
}

/**
 * Link Fix Worker
 * 모든 링크를 로컬 상대 경로로 변환
 * 존재하지 않는 페이지 링크는 제거하거나 홈으로 대체
 */
export async function fixLinks(
  filePath: string,
  config: { baseUrl: string; validateLinks?: boolean }
): Promise<MigrationResult> {
  let changes = 0;
  const details: MigrationResult['details'] = [];

  try {
    const { fs, path } = await getModules();

    let content = await fs.readFile(filePath, 'utf-8');
    const originalContent = content;

    const baseUrlObj = new URL(config.baseUrl);
    const baseHost = baseUrlObj.hostname;
    const escapedHost = baseHost.replace(/\./g, '\\.');

    // Calculate base directory and relative prefix
    const saveDir = filePath.split('/').find((p) => p.startsWith('dl-'));
    const saveDirIndex = filePath.indexOf(saveDir || '');
    const basePath =
      saveDirIndex >= 0 ? filePath.slice(0, saveDirIndex + (saveDir?.length || 0)) : '';
    const relativePath = saveDir ? filePath.split(saveDir)[1] : '';
    const depth = (relativePath.match(/\//g) || []).length - 1;
    const relativePrefix = depth > 0 ? '../'.repeat(depth) : './';
    const currentDir = path.dirname(filePath);

    // Helper: Check if target file exists
    const fileExists = async (targetPath: string): Promise<boolean> => {
      try {
        await fs.access(targetPath);
        return true;
      } catch {
        return false;
      }
    };

    // Helper: Resolve and validate link
    const resolveLink = async (
      localPath: string
    ): Promise<{ valid: boolean; resolved: string }> => {
      const fullPath = path.resolve(currentDir, localPath);
      const exists = await fileExists(fullPath);
      return { valid: exists, resolved: fullPath };
    };

    // Collect all links to validate
    const linksToValidate: Array<{
      original: string;
      local: string;
      index: number;
    }> = [];

    // 1. Fix absolute URLs to the same domain
    const absolutePattern = new RegExp(`href=["']https?://${escapedHost}/([^"'#?]*)["']`, 'gi');
    content = content.replace(absolutePattern, (match, pathPart) => {
      if (!pathPart || pathPart.endsWith('.html')) return match;
      if (/\.[a-z0-9]+$/i.test(pathPart)) return match;

      const cleanPath = pathPart.replace(/\/$/, '');
      changes++;

      if (!cleanPath || cleanPath === 'index') {
        details?.push({
          type: 'absolute-to-local',
          from: match.slice(0, 60),
          to: 'index.html',
        });
        return `href="${relativePrefix}index.html"`;
      }

      const localPath = `${relativePrefix}${cleanPath}/index.html`;
      linksToValidate.push({
        original: match,
        local: localPath,
        index: linksToValidate.length,
      });
      details?.push({
        type: 'absolute-to-local',
        from: match.slice(0, 60),
        to: localPath,
      });
      return `href="${localPath}"`;
    });

    // 2. Fix root path links (href="/")
    content = content.replace(/href=["']\/["']/gi, () => {
      changes++;
      details?.push({
        type: 'root-to-local',
        from: 'href="/"',
        to: `href="${relativePrefix}index.html"`,
      });
      return `href="${relativePrefix}index.html"`;
    });

    // 3. Fix absolute path links (href="/path")
    content = content.replace(/href=["']\/([^"'#?]+)["']/gi, (match, pathPart) => {
      if (pathPart.endsWith('.html')) return match;
      if (/\.[a-z0-9]+$/i.test(pathPart)) return match;
      if (pathPart.startsWith('http') || pathPart.startsWith('//')) return match;

      const cleanPath = pathPart.replace(/\/$/, '');
      changes++;

      if (cleanPath === 'index') {
        details?.push({
          type: 'path-to-local',
          from: match,
          to: 'index.html',
        });
        return `href="${relativePrefix}index.html"`;
      }

      const localPath = `${relativePrefix}${cleanPath}/index.html`;
      linksToValidate.push({
        original: match,
        local: localPath,
        index: linksToValidate.length,
      });
      details?.push({ type: 'path-to-local', from: match, to: localPath });
      return `href="${localPath}"`;
    });

    // 4. Fix data attributes with links
    content = content.replace(
      /data-(href|link|to|page)=["']\/([^"']+)["']/gi,
      (match, attr, pathPart) => {
        if (pathPart.endsWith('.html')) return match;
        if (/\.[a-z0-9]+$/i.test(pathPart)) return match;

        const cleanPath = pathPart.replace(/\/$/, '');
        changes++;
        return `data-${attr}="${relativePrefix}${cleanPath}/index.html"`;
      }
    );

    // 5. Validate existing relative links and fix broken ones
    const relLinkPattern = /href=["']([^"'#:]+\/index\.html)["']/gi;
    const brokenLinks: string[] = [];
    let tempContent = content;
    let relMatch;

    while ((relMatch = relLinkPattern.exec(content)) !== null) {
      const localPath = relMatch[1];
      if (localPath.startsWith('http') || localPath.startsWith('//')) continue;

      const { valid } = await resolveLink(localPath);
      if (!valid) {
        brokenLinks.push(localPath);
      }
    }

    // Replace broken links with home link
    for (const brokenLink of brokenLinks) {
      const escapedLink = brokenLink.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const brokenPattern = new RegExp(`href=["']${escapedLink}["']`, 'gi');
      tempContent = tempContent.replace(brokenPattern, (match) => {
        changes++;
        details?.push({
          type: 'broken-to-home',
          from: brokenLink.slice(0, 50),
          to: `${relativePrefix}index.html`,
        });
        return `href="${relativePrefix}index.html" data-original-href="${brokenLink}"`;
      });
    }
    content = tempContent;

    if (content !== originalContent) {
      await fs.writeFile(filePath, content, 'utf-8');
      return { modified: true, changes, details };
    }

    return { modified: false, changes: 0 };
  } catch (error) {
    systemLogger.error(`[fixLinks] Error processing ${filePath}:`, error);
    return { modified: false, changes: 0 };
  }
}

/**
 * CSS Patch Worker
 * CSS 내 URL 수정 및 최적화
 */
export async function patchCSS(
  filePath: string,
  config: { baseUrl: string }
): Promise<MigrationResult> {
  let changes = 0;
  const details: MigrationResult['details'] = [];

  try {
    const { fs, path } = await getModules();

    // Only process HTML and CSS files
    const ext = path.extname(filePath).toLowerCase();
    if (!['.html', '.htm', '.css'].includes(ext)) {
      return { modified: false, changes: 0 };
    }

    let content = await fs.readFile(filePath, 'utf-8');
    const originalContent = content;
    const baseHost = new URL(config.baseUrl).hostname;

    // Fix external CSS URLs in url()
    const urlPattern = /url\(["']?(https?:\/\/[^"')]+)["']?\)/gi;
    content = content.replace(urlPattern, (match, url) => {
      try {
        const urlObj = new URL(url);

        // Convert to local path if same domain or CDN
        if (
          urlObj.hostname === baseHost ||
          urlObj.hostname.includes('webflow') ||
          urlObj.hostname.includes('framer') ||
          urlObj.hostname.includes('cloudinary') ||
          urlObj.hostname.includes('unsplash')
        ) {
          const filename = urlObj.pathname.split('/').pop() || 'file';
          const ext = path.extname(filename).toLowerCase();

          let localPath: string;
          if (['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(ext)) {
            localPath = `fonts/${filename}`;
          } else if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(ext)) {
            localPath = `images/${filename}`;
          } else if (ext === '.css') {
            localPath = `css/${filename}`;
          } else {
            localPath = `assets/${filename}`;
          }

          changes++;
          details?.push({
            type: 'css-url-fix',
            from: url.slice(0, 50),
            to: localPath,
          });
          return `url("${localPath}")`;
        }
      } catch {
        // [NCO Fix] Skip invalid URLs, return original match
      }
      return match;
    });

    // Fix relative URLs that might be broken
    content = content.replace(/url\(["']?(\.\.\/.+?)["']?\)/gi, (match, relPath) => {
      // Normalize path
      const normalized = relPath.replace(/\\/g, '/').replace(/\/+/g, '/');
      if (normalized !== relPath) {
        changes++;
        return `url("${normalized}")`;
      }
      return match;
    });

    // Remove empty CSS rules
    content = content.replace(/[^{}]+\{\s*\}/g, (match) => {
      if (match.includes('@')) return match; // Keep empty @rules
      changes++;
      return '';
    });

    if (content !== originalContent) {
      await fs.writeFile(filePath, content, 'utf-8');
      return { modified: true, changes, details };
    }

    return { modified: false, changes: 0 };
  } catch (error) {
    systemLogger.error(`[patchCSS] Error processing ${filePath}:`, error);
    return { modified: false, changes: 0 };
  }
}

/**
 * JS Transform Worker
 * JavaScript URL 수정 및 동적 로딩 패치
 */
export async function transformJS(
  filePath: string,
  config: { baseUrl: string }
): Promise<MigrationResult> {
  let changes = 0;
  const details: MigrationResult['details'] = [];

  try {
    const { fs, path } = await getModules();

    // Only process HTML and JS files
    const ext = path.extname(filePath).toLowerCase();
    if (!['.html', '.htm', '.js'].includes(ext)) {
      return { modified: false, changes: 0 };
    }

    let content = await fs.readFile(filePath, 'utf-8');
    const originalContent = content;
    const baseHost = new URL(config.baseUrl).hostname;
    const escapedHost = baseHost.replace(/\./g, '\\.');

    // Fix absolute URLs in JavaScript strings
    const jsUrlPattern = new RegExp(`["'](https?://${escapedHost}/[^"']+)["']`, 'gi');
    content = content.replace(jsUrlPattern, (match, url) => {
      try {
        const urlObj = new URL(url);
        const localPath = urlObj.pathname.slice(1) || 'index.html';
        changes++;
        details?.push({
          type: 'js-url-fix',
          from: url.slice(0, 50),
          to: localPath,
        });
        return `"${localPath}"`;
      } catch {
        // [NCO Fix] Skip invalid URLs, return original match
      }
      return match;
    });

    // Fix fetch/XMLHttpRequest URLs
    content = content.replace(/fetch\s*\(\s*["']([^"']+)["']/gi, (match, url) => {
      if (url.startsWith('http') || url.startsWith('//')) {
        return match; // Keep external API calls
      }
      // Ensure local paths are relative
      if (url.startsWith('/')) {
        changes++;
        return `fetch(".${url}"`;
      }
      return match;
    });

    // Fix dynamic import paths
    content = content.replace(/import\s*\(\s*["']([^"']+)["']\s*\)/gi, (match, importPath) => {
      if (importPath.startsWith('http')) {
        const urlObj = new URL(importPath);
        if (urlObj.hostname === baseHost) {
          changes++;
          return `import(".${urlObj.pathname}")`;
        }
      }
      return match;
    });

    // Add offline fallback for critical resources
    if (ext === '.html' && !content.includes('NCO_OFFLINE_MODE')) {
      const offlineScript = `
<script>
// NCO Offline Mode Support
window.NCO_OFFLINE_MODE = true;
window.NCO_BASE_URL = "${config.baseUrl}";
</script>`;

      if (content.includes('<head>')) {
        content = content.replace('<head>', '<head>' + offlineScript);
        changes++;
      }
    }

    if (content !== originalContent) {
      await fs.writeFile(filePath, content, 'utf-8');
      return { modified: true, changes, details };
    }

    return { modified: false, changes: 0 };
  } catch (error) {
    systemLogger.error(`[transformJS] Error processing ${filePath}:`, error);
    return { modified: false, changes: 0 };
  }
}

/**
 * HTML Optimize Worker
 * HTML 최적화 및 리소스 인라인
 */
export async function optimizeHTML(
  filePath: string,
  config: { baseUrl: string }
): Promise<MigrationResult> {
  let changes = 0;
  const details: MigrationResult['details'] = [];

  try {
    const { fs, path } = await getModules();

    const ext = path.extname(filePath).toLowerCase();
    if (!['.html', '.htm'].includes(ext)) {
      return { modified: false, changes: 0 };
    }

    let content = await fs.readFile(filePath, 'utf-8');
    const originalContent = content;

    // Add meta tags for offline usage
    if (!content.includes('mobile-web-app-capable')) {
      const metaTags = `
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">`;

      if (content.includes('<head>')) {
        content = content.replace('<head>', '<head>' + metaTags);
        changes++;
      }
    }

    // Fix srcset attributes
    const srcsetPattern = /srcset=["']([^"']+)["']/gi;
    content = content.replace(srcsetPattern, (match, srcset) => {
      let modified = false;
      const newSrcset = srcset.replace(/(https?:\/\/[^\s,]+)/g, (url: string) => {
        try {
          const urlObj = new URL(url);
          const filename = urlObj.pathname.split('/').pop() || 'image';
          modified = true;
          changes++;
          return `images/${filename}`;
        } catch {
          // [NCO Fix] Skip invalid URLs, return original
        }
        return url;
      });

      if (modified) {
        details?.push({
          type: 'srcset-fix',
          from: srcset.slice(0, 50),
          to: newSrcset.slice(0, 50),
        });
        return `srcset="${newSrcset}"`;
      }
      return match;
    });

    // Fix picture source elements
    content = content.replace(/<source[^>]+srcset=["']([^"']+)["'][^>]*>/gi, (match, srcset) => {
      if (srcset.startsWith('http')) {
        const filename = srcset.split('/').pop()?.split('?')[0] || 'image';
        changes++;
        return match.replace(srcset, `images/${filename}`);
      }
      return match;
    });

    // Remove tracking scripts
    content = content.replace(
      /<script[^>]*(analytics|gtag|fbq|pixel|tracking)[^>]*>[\s\S]*?<\/script>/gi,
      () => {
        changes++;
        return '<!-- Tracking script removed for offline use -->';
      }
    );

    // Remove external iframes (maps, embeds)
    content = content.replace(
      /<iframe[^>]+src=["']https?:\/\/[^"']+["'][^>]*>[\s\S]*?<\/iframe>/gi,
      (match) => {
        if (match.includes('youtube') || match.includes('vimeo') || match.includes('maps')) {
          changes++;
          return '<!-- External embed removed for offline use -->';
        }
        return match;
      }
    );

    if (content !== originalContent) {
      await fs.writeFile(filePath, content, 'utf-8');
      return { modified: true, changes, details };
    }

    return { modified: false, changes: 0 };
  } catch (error) {
    systemLogger.error(`[optimizeHTML] Error processing ${filePath}:`, error);
    return { modified: false, changes: 0 };
  }
}

/**
 * Master Migration Function
 * 모든 마이그레이션 타입을 처리하는 통합 함수
 */
export async function migrateTask(task: MigrationTask): Promise<MigrationResult> {
  switch (task.type) {
    case 'link-fix':
      return fixLinks(task.filePath, task.config as { baseUrl: string });
    case 'css-patch':
      return patchCSS(task.filePath, task.config as { baseUrl: string });
    case 'js-transform':
      return transformJS(task.filePath, task.config as { baseUrl: string });
    case 'html-optimize':
      return optimizeHTML(task.filePath, task.config as { baseUrl: string });
    default:
      return { modified: false, changes: 0 };
  }
}

export default {
  fixLinks,
  patchCSS,
  transformJS,
  optimizeHTML,
  migrateTask,
};
