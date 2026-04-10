/**
import { Check, Framer, Image, Link } from 'lucide-react';

 * Parallel Verification Workers
 *
 * 병렬 검증 워커 - 이미지, 링크, 스타일, 애니메이션 검증
 * 50개 동시 검증 지원
 */

import type { VerificationTask, VerificationResult } from './parallel-engine';

// Node.js caches modules internally, so dynamic imports are fast after first load
// We import on each call to avoid race condition issues with parallel execution
async function getModules() {
  const fs = await import('fs/promises');
  const path = await import('path');
  return { fs, path };
}

export interface ImageVerificationResult {
  src: string;
  exists: boolean;
  accessible: boolean;
  dimensions?: { width: number; height: number };
  format?: string;
  size?: number;
  issue?: string;
}

export interface LinkVerificationResult {
  href: string;
  exists: boolean;
  isExternal: boolean;
  isValid: boolean;
  statusCode?: number;
  issue?: string;
}

export interface StyleVerificationResult {
  selector: string;
  property: string;
  value: string;
  isValid: boolean;
  computed?: string;
  issue?: string;
}

export interface AnimationVerificationResult {
  name: string;
  type: 'css' | 'framer' | 'webflow' | 'js';
  isPreserved: boolean;
  keyframesFound: boolean;
  triggerPresent: boolean;
  issue?: string;
}

/**
 * Image Verification Worker
 * 이미지 존재 여부, 접근성, 형식 검증
 */
export async function verifyImage(filePath: string, baseUrl: string): Promise<VerificationResult> {
  const issues: VerificationResult['issues'] = [];
  let passed = true;

  try {
    const { fs, path } = await getModules();

    const content = await fs.readFile(filePath, 'utf-8');

    // Find all image references
    const imgPatterns = [
      /<img[^>]+src=["']([^"']+)["']/gi,
      /background(?:-image)?:\s*url\(["']?([^"')]+)["']?\)/gi,
      /srcset=["']([^"']+)["']/gi,
    ];

    const images: Set<string> = new Set();

    for (const pattern of imgPatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const src = match[1];
        if (src.startsWith('data:')) continue;

        // For srcset, split by comma and extract URLs
        if (pattern.source.includes('srcset')) {
          src.split(',').forEach((item) => {
            const url = item.trim().split(/\s+/)[0];
            if (url && !url.startsWith('data:')) images.add(url);
          });
        } else {
          images.add(src);
        }
      }
    }

    const dir = path.dirname(filePath);

    for (const imgSrc of images) {
      if (imgSrc.startsWith('http://') || imgSrc.startsWith('https://')) {
        // External image - check if it should be local
        if (imgSrc.includes(new URL(baseUrl).hostname)) {
          issues.push({
            type: 'external-image',
            message: `Image still points to external URL: ${imgSrc.slice(0, 80)}...`,
            location: filePath,
            severity: 'warning',
          });
        }
        continue;
      }

      // Resolve local path
      let imgPath: string;
      if (imgSrc.startsWith('/')) {
        imgPath = path.join(path.dirname(filePath).split('/').slice(0, -1).join('/'), imgSrc);
      } else if (imgSrc.startsWith('../')) {
        imgPath = path.resolve(dir, imgSrc);
      } else if (imgSrc.startsWith('./')) {
        imgPath = path.join(dir, imgSrc.slice(2));
      } else {
        imgPath = path.join(dir, imgSrc);
      }

      try {
        await fs.access(imgPath);
        const stats = await fs.stat(imgPath);
        if (stats.size === 0) {
          issues.push({
            type: 'empty-image',
            message: `Image file is empty: ${imgSrc}`,
            location: filePath,
            severity: 'error',
          });
          passed = false;
        }
      } catch {
        issues.push({
          type: 'missing-image',
          message: `Image file not found: ${imgSrc}`,
          location: filePath,
          severity: 'error',
        });
        passed = false;
      }
    }
  } catch (error) {
    issues.push({
      type: 'verification-error',
      message: `Failed to verify images: ${error instanceof Error ? error.message : String(error)}`,
      location: filePath,
      severity: 'error',
    });
    passed = false;
  }

  return {
    checkType: 'image',
    passed,
    issues,
  };
}

/**
 * Link Verification Worker
 * 내부/외부 링크 검증, 깨진 링크 탐지
 */
export async function verifyLink(filePath: string, baseUrl: string): Promise<VerificationResult> {
  const issues: VerificationResult['issues'] = [];
  let passed = true;

  try {
    const { fs, path } = await getModules();

    const content = await fs.readFile(filePath, 'utf-8');

    // Find all links - but skip those with data-original-href (intentionally redirected)
    const linkPattern = /href=["']([^"'#]+)["'](?:\s+data-original-href=["'][^"']+["'])?/gi;
    const links: Set<string> = new Set();
    const redirectedLinks: Set<string> = new Set();

    let match;
    while ((match = linkPattern.exec(content)) !== null) {
      const fullMatch = match[0];
      const href = match[1];

      if (href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) {
        continue;
      }

      // Skip links that were intentionally redirected (have data-original-href)
      if (fullMatch.includes('data-original-href')) {
        redirectedLinks.add(href);
        continue;
      }

      links.add(href);
    }

    const dir = path.dirname(filePath);
    const baseHost = new URL(baseUrl).hostname;

    for (const href of links) {
      // External links
      if (href.startsWith('http://') || href.startsWith('https://')) {
        if (href.includes(baseHost)) {
          // Link still points to original site - should be converted
          issues.push({
            type: 'unconverted-link',
            message: `Link still points to original site: ${href.slice(0, 80)}...`,
            location: filePath,
            severity: 'warning',
          });
        }
        continue;
      }

      // Local links
      let linkPath: string;
      if (href.startsWith('/')) {
        // Root-relative path
        const rootDir = filePath.split('/').slice(0, -1);
        while (rootDir.length > 0 && !rootDir[rootDir.length - 1].startsWith('dl-')) {
          rootDir.pop();
        }
        linkPath = path.join(rootDir.join('/'), href);
      } else if (href.startsWith('../')) {
        linkPath = path.resolve(dir, href);
      } else if (href.startsWith('./')) {
        linkPath = path.join(dir, href.slice(2));
      } else {
        linkPath = path.join(dir, href);
      }

      // Skip CSS/JS/image files for link verification
      const ext = path.extname(linkPath).toLowerCase();
      if (
        [
          '.css',
          '.js',
          '.png',
          '.jpg',
          '.jpeg',
          '.gif',
          '.webp',
          '.svg',
          '.woff',
          '.woff2',
          '.ttf',
        ].includes(ext)
      ) {
        continue;
      }

      try {
        await fs.access(linkPath);
      } catch {
        issues.push({
          type: 'broken-link',
          message: `Link target not found: ${href}`,
          location: filePath,
          severity: 'error',
        });
        passed = false;
      }
    }
  } catch (error) {
    issues.push({
      type: 'verification-error',
      message: `Failed to verify links: ${error instanceof Error ? error.message : String(error)}`,
      location: filePath,
      severity: 'error',
    });
    passed = false;
  }

  return {
    checkType: 'link',
    passed,
    issues,
  };
}

/**
 * Style Verification Worker
 * CSS 스타일 검증, 깨진 URL 탐지
 */
export async function verifyStyle(filePath: string, baseUrl: string): Promise<VerificationResult> {
  const issues: VerificationResult['issues'] = [];
  let passed = true;

  try {
    const { fs, path } = await getModules();

    const content = await fs.readFile(filePath, 'utf-8');
    const dir = path.dirname(filePath);

    // Check inline styles
    const stylePattern = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    const styleMatches = content.matchAll(stylePattern);

    for (const styleMatch of styleMatches) {
      const css = styleMatch[1];

      // Check for url() references
      const urlPattern = /url\(["']?([^"')]+)["']?\)/gi;
      let urlMatch;
      while ((urlMatch = urlPattern.exec(css)) !== null) {
        const url = urlMatch[1];
        if (url.startsWith('data:')) continue;

        if (url.startsWith('http://') || url.startsWith('https://')) {
          issues.push({
            type: 'external-css-url',
            message: `CSS still references external URL: ${url.slice(0, 60)}...`,
            location: filePath,
            severity: 'warning',
          });
          continue;
        }

        // Check local file exists
        const cssPath = url.startsWith('/') ? path.join(dir, '..', url) : path.join(dir, url);

        try {
          await fs.access(cssPath);
        } catch {
          issues.push({
            type: 'missing-css-resource',
            message: `CSS resource not found: ${url}`,
            location: filePath,
            severity: 'error',
          });
          passed = false;
        }
      }
    }

    // Check linked stylesheets
    const linkPattern = /<link[^>]+href=["']([^"']+\.css)["'][^>]*>/gi;
    let linkMatch;
    while ((linkMatch = linkPattern.exec(content)) !== null) {
      const cssHref = linkMatch[1];

      if (cssHref.startsWith('http://') || cssHref.startsWith('https://')) {
        if (cssHref.includes(new URL(baseUrl).hostname)) {
          issues.push({
            type: 'external-stylesheet',
            message: `Stylesheet still external: ${cssHref.slice(0, 60)}...`,
            location: filePath,
            severity: 'warning',
          });
        }
        continue;
      }

      const cssPath = cssHref.startsWith('/')
        ? path.join(dir, '..', cssHref)
        : cssHref.startsWith('../')
          ? path.resolve(dir, cssHref)
          : path.join(dir, cssHref);

      try {
        await fs.access(cssPath);
      } catch {
        issues.push({
          type: 'missing-stylesheet',
          message: `Stylesheet not found: ${cssHref}`,
          location: filePath,
          severity: 'error',
        });
        passed = false;
      }
    }
  } catch (error) {
    issues.push({
      type: 'verification-error',
      message: `Failed to verify styles: ${error instanceof Error ? error.message : String(error)}`,
      location: filePath,
      severity: 'error',
    });
    passed = false;
  }

  return {
    checkType: 'style',
    passed,
    issues,
  };
}

/**
 * Animation Verification Worker
 * Framer/Webflow 애니메이션 보존 검증
 */
export async function verifyAnimation(
  filePath: string,
  baseUrl: string
): Promise<VerificationResult> {
  const issues: VerificationResult['issues'] = [];
  let passed = true;

  try {
    const { fs } = await getModules();

    const content = await fs.readFile(filePath, 'utf-8');

    // Check for Framer animations
    const framerPatterns = {
      appearId: /data-framer-appear-id/g,
      name: /data-framer-name/g,
      pageId: /data-framer-page-id/g,
      componentId: /data-framer-component-id/g,
      motion: /framer-motion|motion\./g,
      variants: /variants\s*[=:]/g,
    };

    const hasFramer = Object.values(framerPatterns).some((p) => p.test(content));

    if (hasFramer) {
      // Check for Framer runtime
      if (!content.includes('framerusercontent.com') && !content.includes('framer-motion')) {
        // Check for local Framer JS
        if (!content.includes('framer.') && !content.includes('data-framer')) {
          issues.push({
            type: 'missing-framer-runtime',
            message: 'Framer motion detected but runtime may be missing',
            location: filePath,
            severity: 'warning',
          });
        }
      }

      // Check for keyframes
      const keyframePattern = /@keyframes\s+[\w-]+\s*\{/g;
      if (!keyframePattern.test(content)) {
        // Check for inline motion styles or nco-animations
        if (!content.includes('nco-animations') && !content.includes('transform:')) {
          issues.push({
            type: 'missing-keyframes',
            message: 'Animation elements found but no keyframes detected',
            location: filePath,
            severity: 'warning',
          });
        }
      }
    }

    // Check for Webflow interactions
    const webflowPatterns = {
      wfId: /data-w-id/g,
      wfSite: /data-wf-site/g,
      wfPage: /data-wf-page/g,
      ix2: /window\.Webflow\s*=|IX2|Webflow\.require/g,
    };

    const hasWebflow = Object.values(webflowPatterns).some((p) => p.test(content));

    if (hasWebflow) {
      // Check for Webflow JS
      if (!content.includes('webflow.') && !content.includes('Webflow')) {
        issues.push({
          type: 'missing-webflow-runtime',
          message: 'Webflow interactions detected but runtime may be missing',
          location: filePath,
          severity: 'warning',
        });
      }
    }

    // Check CSS animations
    const cssAnimationPattern = /animation(?:-name)?:\s*([\w-]+)/g;
    const animations = new Set<string>();
    let animMatch;
    while ((animMatch = cssAnimationPattern.exec(content)) !== null) {
      animations.add(animMatch[1]);
    }

    for (const animName of animations) {
      if (animName === 'none' || animName === 'inherit' || animName === 'initial') continue;

      const keyframeCheck = new RegExp(`@keyframes\\s+${animName}\\s*\\{`);
      if (!keyframeCheck.test(content)) {
        issues.push({
          type: 'missing-animation-keyframes',
          message: `Animation "${animName}" referenced but keyframes not found`,
          location: filePath,
          severity: 'warning',
        });
      }
    }

    // Check for transition effects
    if (content.includes('transition:') || content.includes('transition-')) {
      // These are usually fine, just note them
    }
  } catch (error) {
    issues.push({
      type: 'verification-error',
      message: `Failed to verify animations: ${error instanceof Error ? error.message : String(error)}`,
      location: filePath,
      severity: 'error',
    });
    passed = false;
  }

  return {
    checkType: 'animation',
    passed,
    issues,
  };
}

/**
 * Resource Verification Worker
 * 모든 리소스 (JS, CSS, 폰트 등) 존재 및 접근 검증
 */
export async function verifyResource(
  filePath: string,
  baseUrl: string
): Promise<VerificationResult> {
  const issues: VerificationResult['issues'] = [];
  let passed = true;

  try {
    const { fs, path } = await getModules();

    const content = await fs.readFile(filePath, 'utf-8');
    const dir = path.dirname(filePath);

    // Check script sources
    const scriptPattern = /<script[^>]+src=["']([^"']+)["']/gi;
    let scriptMatch;
    while ((scriptMatch = scriptPattern.exec(content)) !== null) {
      const src = scriptMatch[1];
      if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//')) {
        if (src.includes(new URL(baseUrl).hostname)) {
          issues.push({
            type: 'external-script',
            message: `Script still external: ${src.slice(0, 60)}...`,
            location: filePath,
            severity: 'warning',
          });
        }
        continue;
      }

      const scriptPath = src.startsWith('/') ? path.join(dir, '..', src) : path.join(dir, src);

      try {
        await fs.access(scriptPath);
      } catch {
        issues.push({
          type: 'missing-script',
          message: `Script not found: ${src}`,
          location: filePath,
          severity: 'error',
        });
        passed = false;
      }
    }

    // Check font references
    const fontPattern = /url\(["']?([^"')]+\.(woff2?|ttf|otf|eot))["']?\)/gi;
    let fontMatch;
    while ((fontMatch = fontPattern.exec(content)) !== null) {
      const fontUrl = fontMatch[1];
      if (
        fontUrl.startsWith('http://') ||
        fontUrl.startsWith('https://') ||
        fontUrl.startsWith('data:')
      ) {
        continue;
      }

      const fontPath = fontUrl.startsWith('/')
        ? path.join(dir, '..', fontUrl)
        : path.join(dir, fontUrl);

      try {
        await fs.access(fontPath);
      } catch {
        issues.push({
          type: 'missing-font',
          message: `Font not found: ${fontUrl}`,
          location: filePath,
          severity: 'warning',
        });
      }
    }
  } catch (error) {
    issues.push({
      type: 'verification-error',
      message: `Failed to verify resources: ${error instanceof Error ? error.message : String(error)}`,
      location: filePath,
      severity: 'error',
    });
    passed = false;
  }

  return {
    checkType: 'resource',
    passed,
    issues,
  };
}

/**
 * Master Verification Function
 * 모든 검증 타입을 처리하는 통합 함수
 */
export async function verifyTask(task: VerificationTask): Promise<VerificationResult> {
  switch (task.checkType) {
    case 'image':
      return verifyImage(task.filePath, task.baseUrl);
    case 'link':
      return verifyLink(task.filePath, task.baseUrl);
    case 'style':
      return verifyStyle(task.filePath, task.baseUrl);
    case 'animation':
      return verifyAnimation(task.filePath, task.baseUrl);
    case 'resource':
      return verifyResource(task.filePath, task.baseUrl);
    default:
      return {
        checkType: task.checkType,
        passed: false,
        issues: [
          {
            type: 'unknown-check-type',
            message: `Unknown verification type: ${task.checkType}`,
            severity: 'error',
          },
        ],
      };
  }
}

export default {
  verifyImage,
  verifyLink,
  verifyStyle,
  verifyAnimation,
  verifyResource,
  verifyTask,
};
