/**
 * Component Deduplication Utilities
 * Hash, normalize, and deduplicate extracted components
 */

import type { ExtractedComponent, PageAnalysis } from '../types';
import { classifyElementType } from './classifyElement';

import { systemLogger } from '@/lib/logger';
/**
 * Simple hash function for deduplication
 */
export function simpleHash(str: string): string {
  if (!str) return '';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString(36);
}

/**
 * Normalize HTML for better comparison (remove ALL dynamic content)
 * AGGRESSIVE NORMALIZATION: Extract ONLY tag skeleton structure
 * This ensures elements with same structure but different text/links are considered duplicates
 */
export function normalizeHtml(html: string): string {
  if (!html) return '';

  const normalized = html
    // Remove HTML comments first
    .replace(/<!--[\s\S]*?-->/gi, '')
    // Remove script and style content entirely
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    // Remove all SVG content (varies too much)
    .replace(/<svg[\s\S]*?<\/svg>/gi, '<svg></svg>')
    // Remove all img tags (src varies)
    .replace(/<img[^>]*>/gi, '<img>')
    // Remove all a tag href variations - normalize links
    .replace(/<a[^>]*>/gi, '<a>')
    // Remove all other attributes from tags
    .replace(/<(\w+)[^>]*>/gi, '<$1>')
    // Remove ALL text content between tags - keep only tag structure
    .replace(/>([^<]+)</g, '><')
    // Normalize whitespace
    .replace(/\s+/g, '')
    .trim();

  // Return first 300 chars of tag skeleton
  return normalized.substring(0, 300);
}

interface SeenComponent {
  component: ExtractedComponent;
  pageCount: number;
  pages: string[];
}

/**
 * Deduplicate components GLOBALLY across all pages
 */
export function deduplicateComponents(
  components: ExtractedComponent[],
  pages: PageAnalysis[]
): ExtractedComponent[] {
  // Debug: Confirm function is called
  systemLogger.info('[Dedup] CALLED with', components.length, 'components from', pages.length, 'pages');

  const seen = new Map<string, SeenComponent>();

  // Create a map of component to page
  const componentToPage = new Map<string, string>();
  for (const page of pages) {
    for (const comp of page.components) {
      componentToPage.set(comp.id, page.url || page.id);
    }
  }

  // Debug: Log all navigation components to see their normalized HTML
  const debugNavs = components.filter(
    (c) => c.type?.toLowerCase() === 'navigation' || classifyElementType(c.html, c.name) === 'NAVIGATION'
  );
  if (debugNavs.length > 0) {
    systemLogger.info('[Dedup Debug] Found', debugNavs.length, 'NAVIGATION components');
    debugNavs.slice(0, 3).forEach((nav, i) => {
      const normalized = normalizeHtml(nav.html || '');
      systemLogger.info(`[Dedup Debug] Nav ${i + 1} normalized (first 200 chars):`, normalized.substring(0, 200));
      systemLogger.info(`[Dedup Debug] Nav ${i + 1} hash:`, simpleHash(normalized));
    });
  }

  for (const comp of components) {
    const pageUrl = componentToPage.get(comp.id) || 'unknown';
    const normalizedHtml = normalizeHtml(comp.html || '');
    const hash = simpleHash(normalizedHtml);

    if (seen.has(hash)) {
      // Already seen this component, just increment count
      const existing = seen.get(hash)!;
      existing.pageCount++;
      if (!existing.pages.includes(pageUrl)) {
        existing.pages.push(pageUrl);
      }
    } else {
      // New unique component
      seen.set(hash, {
        component: comp,
        pageCount: 1,
        pages: [pageUrl],
      });
    }
  }

  // Return unique components with page count info
  const result = Array.from(seen.values()).map(({ component, pageCount, pages }) => ({
    ...component,
    // Add metadata about occurrences (useful for UI display)
    metadata: {
      ...component.metadata,
      pageCount,
      appearsOn: pages.slice(0, 3).map((p) => p.split('/').pop() || p), // Short page names
    },
  }));

  systemLogger.info('[Dedup] Result:', result.length, 'unique components (from', components.length, 'total)');
  return result;
}
