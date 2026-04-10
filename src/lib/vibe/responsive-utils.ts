/**
 * Responsive Utilities
 * Based on december + onlook responsive editing patterns
 *
 * Breakpoint detection, media query generation, and viewport helpers.
 */

// ============================================================================
// Types
// ============================================================================

export interface BreakpointInfo {
  name: string;
  minWidth: number;
  maxWidth: number | null;
  tailwindPrefix: string;
}

export interface MediaQueryRule {
  breakpoint: string;
  query: string;
  matches: boolean;
}

export interface ViewportSize {
  width: number;
  height: number;
  label: string;
  category: 'mobile' | 'tablet' | 'desktop' | 'wide';
}

// ============================================================================
// Tailwind Breakpoints
// ============================================================================

export const TAILWIND_BREAKPOINTS: BreakpointInfo[] = [
  { name: 'xs', minWidth: 0, maxWidth: 639, tailwindPrefix: '' },
  { name: 'sm', minWidth: 640, maxWidth: 767, tailwindPrefix: 'sm:' },
  { name: 'md', minWidth: 768, maxWidth: 1023, tailwindPrefix: 'md:' },
  { name: 'lg', minWidth: 1024, maxWidth: 1279, tailwindPrefix: 'lg:' },
  { name: 'xl', minWidth: 1280, maxWidth: 1535, tailwindPrefix: 'xl:' },
  { name: '2xl', minWidth: 1536, maxWidth: null, tailwindPrefix: '2xl:' },
];

export const COMMON_VIEWPORTS: ViewportSize[] = [
  { width: 320, height: 568, label: 'iPhone SE', category: 'mobile' },
  { width: 375, height: 812, label: 'iPhone 12/13', category: 'mobile' },
  { width: 390, height: 844, label: 'iPhone 14', category: 'mobile' },
  { width: 412, height: 915, label: 'Samsung Galaxy', category: 'mobile' },
  { width: 768, height: 1024, label: 'iPad', category: 'tablet' },
  { width: 834, height: 1194, label: 'iPad Pro 11"', category: 'tablet' },
  { width: 1024, height: 768, label: 'iPad Landscape', category: 'tablet' },
  { width: 1280, height: 800, label: 'Laptop', category: 'desktop' },
  { width: 1440, height: 900, label: 'Desktop', category: 'desktop' },
  { width: 1920, height: 1080, label: 'Full HD', category: 'wide' },
  { width: 2560, height: 1440, label: '2K', category: 'wide' },
];

// ============================================================================
// Functions
// ============================================================================

/**
 * Detect which Tailwind breakpoint a width falls into
 */
export function detectBreakpoint(width: number): BreakpointInfo {
  for (let i = TAILWIND_BREAKPOINTS.length - 1; i >= 0; i--) {
    if (width >= TAILWIND_BREAKPOINTS[i].minWidth) {
      return TAILWIND_BREAKPOINTS[i];
    }
  }
  return TAILWIND_BREAKPOINTS[0];
}

/**
 * Get all active breakpoints for a given width
 * (Tailwind is mobile-first, so all smaller breakpoints are also active)
 */
export function getActiveBreakpoints(width: number): BreakpointInfo[] {
  return TAILWIND_BREAKPOINTS.filter(bp => width >= bp.minWidth);
}

/**
 * Generate CSS media query string for a breakpoint
 */
export function generateMediaQuery(breakpoint: BreakpointInfo): string {
  if (breakpoint.maxWidth === null) {
    return `@media (min-width: ${breakpoint.minWidth}px)`;
  }
  return `@media (min-width: ${breakpoint.minWidth}px) and (max-width: ${breakpoint.maxWidth}px)`;
}

/**
 * Generate Tailwind responsive class from base class and breakpoint
 */
export function toResponsiveClass(baseClass: string, breakpoint: string): string {
  const bp = TAILWIND_BREAKPOINTS.find(b => b.name === breakpoint);
  if (!bp || bp.name === 'xs') return baseClass;
  return `${bp.tailwindPrefix}${baseClass}`;
}

/**
 * Parse Tailwind responsive classes from a className string
 * Returns map of breakpoint -> classes
 */
export function parseResponsiveClasses(className: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  result.set('base', []);

  for (const bp of TAILWIND_BREAKPOINTS) {
    if (bp.name !== 'xs') {
      result.set(bp.name, []);
    }
  }

  const classes = className.split(/\s+/).filter(Boolean);
  for (const cls of classes) {
    let matched = false;
    for (const bp of TAILWIND_BREAKPOINTS) {
      if (bp.tailwindPrefix && cls.startsWith(bp.tailwindPrefix)) {
        result.get(bp.name)?.push(cls.slice(bp.tailwindPrefix.length));
        matched = true;
        break;
      }
    }
    if (!matched) {
      result.get('base')?.push(cls);
    }
  }

  return result;
}

/**
 * Categorize a viewport width
 */
export function categorizeWidth(width: number): 'mobile' | 'tablet' | 'desktop' | 'wide' {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  if (width < 1920) return 'desktop';
  return 'wide';
}

/**
 * Find the closest common viewport to a given width
 */
export function findClosestViewport(width: number): ViewportSize {
  return COMMON_VIEWPORTS.reduce((closest, viewport) => {
    return Math.abs(viewport.width - width) < Math.abs(closest.width - width)
      ? viewport
      : closest;
  }, COMMON_VIEWPORTS[0]);
}

/**
 * Generate viewport meta tag for responsive testing
 */
export function generateViewportMeta(width: number): string {
  return `<meta name="viewport" content="width=${width}, initial-scale=1">`;
}

/**
 * Generate CSS injection for responsive testing in iframe
 */
export function generateResponsiveTestCSS(width: number): string {
  const bp = detectBreakpoint(width);
  return `
    /* NCO Responsive Test Override */
    :root { --viewport-width: ${width}px; --breakpoint: '${bp.name}'; }
    @media (min-width: ${width + 1}px) { body { max-width: ${width}px !important; margin: 0 auto !important; } }
  `;
}

/**
 * Find the nearest snap target (breakpoint or device width) for a given width
 * Returns the snapped width if within threshold, otherwise returns the original width
 */
export function snapToNearestTarget(width: number, threshold: number = 16): number {
  const snapTargets = [
    ...TAILWIND_BREAKPOINTS.map(bp => bp.minWidth),
    ...COMMON_VIEWPORTS.map(vp => vp.width),
  ];

  for (const target of snapTargets) {
    if (Math.abs(width - target) <= threshold) {
      return target;
    }
  }
  return width;
}
