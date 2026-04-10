/**
 * Web Downloader Test Sites Configuration
 *
 * 7 target sites for 98% coverage testing
 * - 5 Webflow sites
 * - 2 Framer sites
 */

export interface SiteConfig {
  url: string;
  name: string;
  type: 'webflow' | 'framer';
  expectedFeatures: {
    animations: boolean;
    interactions: boolean;
    fonts: boolean;
    images: boolean;
    multiPage: boolean;
  };
  criticalPaths: string[]; // Important paths to verify
  expectedResourceCounts: {
    minImages: number;
    minCss: number;
    minJs: number;
    minFonts: number;
  };
}

export const TEST_SITES: SiteConfig[] = [
  {
    url: 'https://congra-temlis.webflow.io/',
    name: 'congra-temlis',
    type: 'webflow',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: false,
    },
    criticalPaths: ['/'],
    expectedResourceCounts: {
      minImages: 5,
      minCss: 2,
      minJs: 3,
      minFonts: 1,
    },
  },
  {
    url: 'https://wallettemplate.framer.website/',
    name: 'wallettemplate',
    type: 'framer',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: false,
    },
    criticalPaths: ['/'],
    expectedResourceCounts: {
      minImages: 5,
      minCss: 2,
      minJs: 5,
      minFonts: 1,
    },
  },
  {
    url: 'https://oxbridge-template.webflow.io/',
    name: 'oxbridge-template',
    type: 'webflow',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: true,
    },
    criticalPaths: ['/', '/about', '/contact'],
    expectedResourceCounts: {
      minImages: 10,
      minCss: 3,
      minJs: 3,
      minFonts: 2,
    },
  },
  {
    url: 'https://vrtxs.webflow.io/',
    name: 'vrtxs',
    type: 'webflow',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: false,
    },
    criticalPaths: ['/'],
    expectedResourceCounts: {
      minImages: 5,
      minCss: 2,
      minJs: 3,
      minFonts: 1,
    },
  },
  {
    url: 'https://fitflow-template.framer.website/',
    name: 'fitflow-template',
    type: 'framer',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: false,
    },
    criticalPaths: ['/'],
    expectedResourceCounts: {
      minImages: 10,
      minCss: 2,
      minJs: 5,
      minFonts: 1,
    },
  },
  {
    url: 'https://awakeagency.webflow.io/',
    name: 'awakeagency',
    type: 'webflow',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: true,
    },
    criticalPaths: ['/', '/contact', '/changelog'],
    expectedResourceCounts: {
      minImages: 15,
      minCss: 3,
      minJs: 5,
      minFonts: 2,
    },
  },
  {
    url: 'https://vistraa.webflow.io/',
    name: 'vistraa',
    type: 'webflow',
    expectedFeatures: {
      animations: true,
      interactions: true,
      fonts: true,
      images: true,
      multiPage: false,
    },
    criticalPaths: ['/'],
    expectedResourceCounts: {
      minImages: 5,
      minCss: 2,
      minJs: 3,
      minFonts: 1,
    },
  },
];

/**
 * Coverage thresholds (percentage)
 */
export const COVERAGE_THRESHOLDS = {
  // Overall target
  overall: 98,

  // Per-category targets
  images: 99,
  css: 98,
  links: 100,
  fonts: 95,
  animations: 90,
  visual: 95, // Visual similarity percentage

  // Weight for overall calculation
  weights: {
    images: 0.25,
    css: 0.2,
    links: 0.2,
    fonts: 0.1,
    animations: 0.1,
    visual: 0.15,
  },
};

/**
 * Parallel download configuration
 */
export const PARALLEL_CONFIG = {
  maxConcurrentSites: 7, // All 7 sites in parallel
  maxConcurrentDownloads: 50, // Per site
  maxRetries: 3,
  timeoutMs: 30000,
  downloadDir: 'downloads',
};

/**
 * Helper function to get site by name
 */
export function getSiteByName(name: string): SiteConfig | undefined {
  return TEST_SITES.find((site) => site.name === name);
}

/**
 * Helper function to get sites by type
 */
export function getSitesByType(type: 'webflow' | 'framer'): SiteConfig[] {
  return TEST_SITES.filter((site) => site.type === type);
}

/**
 * Get all site URLs
 */
export function getAllSiteUrls(): string[] {
  return TEST_SITES.map((site) => site.url);
}

export default TEST_SITES;
