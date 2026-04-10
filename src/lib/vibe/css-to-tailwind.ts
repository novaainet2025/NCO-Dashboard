/**
 * CSS to Tailwind Class Converter
 *
 * Converts CSS property-value pairs to Tailwind CSS utility classes.
 * Supports ~50 core CSS properties with intelligent value mapping.
 *
 * Part of Phase 1: Visual Editing (Sub-Phase 1.2 Style Sync Engine)
 */

// ============================================================================
// Utility Conversion Functions
// ============================================================================

/** Convert px value to Tailwind spacing scale (4px = 1 unit) */
export function pxToTailwind(value: string): string {
  const num = parseFloat(value);
  if (isNaN(num)) return value.replace('px', '');

  // Common Tailwind spacing values
  const spacingMap: Record<number, string> = {
    0: '0', 1: 'px', 2: '0.5', 4: '1', 6: '1.5', 8: '2',
    10: '2.5', 12: '3', 14: '3.5', 16: '4', 20: '5', 24: '6',
    28: '7', 32: '8', 36: '9', 40: '10', 44: '11', 48: '12',
    56: '14', 64: '16', 80: '20', 96: '24', 112: '28', 128: '32',
    144: '36', 160: '40', 176: '44', 192: '48', 208: '52', 224: '56',
    240: '60', 256: '64', 288: '72', 320: '80', 384: '96',
  };

  if (num in spacingMap) return spacingMap[num];

  // Use arbitrary value for non-standard sizes
  return `[${value}]`;
}

/** Convert font-size value to Tailwind text size class */
export function fontSizeClass(value: string): string {
  const num = parseFloat(value);
  const sizeMap: Record<number, string> = {
    12: 'xs', 14: 'sm', 16: 'base', 18: 'lg', 20: 'xl',
    24: '2xl', 30: '3xl', 36: '4xl', 48: '5xl', 60: '6xl',
    72: '7xl', 96: '8xl', 128: '9xl',
  };
  if (!isNaN(num) && num in sizeMap) return sizeMap[num];
  return `[${value}]`;
}

/** Convert font-weight to Tailwind weight class */
export function weightClass(value: string): string {
  const weightMap: Record<string, string> = {
    '100': 'thin', '200': 'extralight', '300': 'light',
    '400': 'normal', '500': 'medium', '600': 'semibold',
    '700': 'bold', '800': 'extrabold', '900': 'black',
    'normal': 'normal', 'bold': 'bold',
  };
  return weightMap[value] || `[${value}]`;
}

/** Convert border-radius to Tailwind rounded class */
export function radiusClass(value: string): string {
  const num = parseFloat(value);
  const radiusMap: Record<number, string> = {
    0: 'none', 2: 'sm', 4: '', 6: 'md', 8: 'lg',
    12: 'xl', 16: '2xl', 24: '3xl',
  };
  if (value === '9999px' || value === '50%') return 'full';
  if (!isNaN(num) && num in radiusMap) return radiusMap[num];
  return `[${value}]`;
}

/** Convert flex alignment values */
export function flexValue(value: string): string {
  const flexMap: Record<string, string> = {
    'flex-start': 'start', 'flex-end': 'end', 'center': 'center',
    'space-between': 'between', 'space-around': 'around',
    'space-evenly': 'evenly', 'stretch': 'stretch',
    'baseline': 'baseline',
  };
  return flexMap[value] || value;
}

// ============================================================================
// CSS-to-Tailwind Mapping Table
// ============================================================================

type TailwindConverter = (value: string) => string | null;

const CSS_TO_TAILWIND: Record<string, TailwindConverter> = {
  // Margin
  'margin': (v) => `m-${pxToTailwind(v)}`,
  'margin-top': (v) => `mt-${pxToTailwind(v)}`,
  'margin-right': (v) => `mr-${pxToTailwind(v)}`,
  'margin-bottom': (v) => `mb-${pxToTailwind(v)}`,
  'margin-left': (v) => `ml-${pxToTailwind(v)}`,
  'margin-inline': (v) => `mx-${pxToTailwind(v)}`,
  'margin-block': (v) => `my-${pxToTailwind(v)}`,

  // Padding
  'padding': (v) => `p-${pxToTailwind(v)}`,
  'padding-top': (v) => `pt-${pxToTailwind(v)}`,
  'padding-right': (v) => `pr-${pxToTailwind(v)}`,
  'padding-bottom': (v) => `pb-${pxToTailwind(v)}`,
  'padding-left': (v) => `pl-${pxToTailwind(v)}`,
  'padding-inline': (v) => `px-${pxToTailwind(v)}`,
  'padding-block': (v) => `py-${pxToTailwind(v)}`,

  // Size
  'width': (v) => {
    if (v === '100%') return 'w-full';
    if (v === '100vw') return 'w-screen';
    if (v === 'auto') return 'w-auto';
    if (v === 'fit-content') return 'w-fit';
    if (v === 'min-content') return 'w-min';
    if (v === 'max-content') return 'w-max';
    return `w-${pxToTailwind(v)}`;
  },
  'height': (v) => {
    if (v === '100%') return 'h-full';
    if (v === '100vh') return 'h-screen';
    if (v === 'auto') return 'h-auto';
    if (v === 'fit-content') return 'h-fit';
    if (v === 'min-content') return 'h-min';
    if (v === 'max-content') return 'h-max';
    return `h-${pxToTailwind(v)}`;
  },
  'min-width': (v) => v === '0' ? 'min-w-0' : `min-w-${pxToTailwind(v)}`,
  'max-width': (v) => `max-w-${pxToTailwind(v)}`,
  'min-height': (v) => v === '0' ? 'min-h-0' : `min-h-${pxToTailwind(v)}`,
  'max-height': (v) => `max-h-${pxToTailwind(v)}`,

  // Display
  'display': (v) => {
    const map: Record<string, string> = {
      'flex': 'flex', 'grid': 'grid', 'block': 'block',
      'inline': 'inline', 'inline-block': 'inline-block',
      'inline-flex': 'inline-flex', 'inline-grid': 'inline-grid',
      'none': 'hidden', 'contents': 'contents',
    };
    return map[v] || null;
  },

  // Position
  'position': (v) => {
    const map: Record<string, string> = {
      'static': 'static', 'relative': 'relative', 'absolute': 'absolute',
      'fixed': 'fixed', 'sticky': 'sticky',
    };
    return map[v] || null;
  },
  'top': (v) => `top-${pxToTailwind(v)}`,
  'right': (v) => `right-${pxToTailwind(v)}`,
  'bottom': (v) => `bottom-${pxToTailwind(v)}`,
  'left': (v) => `left-${pxToTailwind(v)}`,

  // Flex
  'flex-direction': (v) => v === 'column' ? 'flex-col' : v === 'row' ? 'flex-row' : `flex-${v}`,
  'justify-content': (v) => `justify-${flexValue(v)}`,
  'align-items': (v) => `items-${flexValue(v)}`,
  'align-self': (v) => `self-${flexValue(v)}`,
  'flex-wrap': (v) => v === 'wrap' ? 'flex-wrap' : v === 'nowrap' ? 'flex-nowrap' : 'flex-wrap-reverse',
  'flex-grow': (v) => v === '1' ? 'grow' : v === '0' ? 'grow-0' : `grow-[${v}]`,
  'flex-shrink': (v) => v === '1' ? 'shrink' : v === '0' ? 'shrink-0' : `shrink-[${v}]`,
  'gap': (v) => `gap-${pxToTailwind(v)}`,
  'row-gap': (v) => `gap-y-${pxToTailwind(v)}`,
  'column-gap': (v) => `gap-x-${pxToTailwind(v)}`,

  // Typography
  'color': (v) => `text-[${v}]`,
  'font-size': (v) => `text-${fontSizeClass(v)}`,
  'font-weight': (v) => `font-${weightClass(v)}`,
  'font-family': () => null, // Too complex for auto-conversion
  'line-height': (v) => {
    const map: Record<string, string> = {
      '1': 'leading-none', '1.25': 'leading-tight', '1.375': 'leading-snug',
      '1.5': 'leading-normal', '1.625': 'leading-relaxed', '2': 'leading-loose',
    };
    return map[v] || `leading-[${v}]`;
  },
  'text-align': (v) => `text-${v}`,
  'letter-spacing': (v) => `tracking-[${v}]`,
  'text-decoration': (v) => {
    const map: Record<string, string> = {
      'underline': 'underline', 'line-through': 'line-through',
      'none': 'no-underline', 'overline': 'overline',
    };
    return map[v] || null;
  },
  'text-transform': (v) => {
    const map: Record<string, string> = {
      'uppercase': 'uppercase', 'lowercase': 'lowercase',
      'capitalize': 'capitalize', 'none': 'normal-case',
    };
    return map[v] || null;
  },

  // Background
  'background-color': (v) => `bg-[${v}]`,

  // Border
  'border-radius': (v) => {
    const r = radiusClass(v);
    return r === '' ? 'rounded' : `rounded-${r}`;
  },
  'border-width': (v) => {
    if (v === '0' || v === '0px') return 'border-0';
    if (v === '1px') return 'border';
    if (v === '2px') return 'border-2';
    if (v === '4px') return 'border-4';
    if (v === '8px') return 'border-8';
    return `border-[${v}]`;
  },
  'border-color': (v) => `border-[${v}]`,
  'border-style': (v) => {
    const map: Record<string, string> = {
      'solid': 'border-solid', 'dashed': 'border-dashed',
      'dotted': 'border-dotted', 'double': 'border-double',
      'none': 'border-none',
    };
    return map[v] || null;
  },

  // Effects
  'opacity': (v) => `opacity-${Math.round(parseFloat(v) * 100)}`,
  'box-shadow': () => null, // Too complex for auto-conversion
  'overflow': (v) => `overflow-${v}`,
  'overflow-x': (v) => `overflow-x-${v}`,
  'overflow-y': (v) => `overflow-y-${v}`,
  'z-index': (v) => `z-${v}`,
  'cursor': (v) => `cursor-${v}`,
};

// ============================================================================
// Public API
// ============================================================================

/**
 * Convert a CSS property-value pair to a Tailwind CSS class.
 * Returns null if conversion is not possible.
 */
export function cssToTailwind(property: string, value: string): string | null {
  const converter = CSS_TO_TAILWIND[property];
  if (!converter) return null;

  try {
    return converter(value);
  } catch {
    return null;
  }
}

/**
 * Convert a camelCase CSS property to kebab-case.
 */
export function camelToKebab(prop: string): string {
  return prop.replace(/([A-Z])/g, '-$1').toLowerCase();
}

/**
 * Convert a kebab-case CSS property to camelCase.
 */
export function kebabToCamel(prop: string): string {
  return prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

/**
 * Find and remove an existing Tailwind class for the same property.
 * For example, if adding 'mt-4', remove existing 'mt-*' classes.
 */
export function getClassPrefix(tailwindClass: string): string | null {
  // Extract prefix before the value part
  // e.g., "mt-4" → "mt-", "text-blue-500" → "text-", "flex" → "flex"
  const match = tailwindClass.match(/^([a-z]+-(?:[a-z]+-)*)/);
  if (match) return match[1];

  // Single-word classes like "flex", "hidden", etc.
  return tailwindClass;
}

/**
 * Replace or add a Tailwind class in a className string.
 * Removes conflicting classes (same prefix) before adding the new one.
 */
export function updateTailwindClass(
  existingClasses: string,
  newClass: string,
  oldProperty?: string
): string {
  const classes = existingClasses.split(/\s+/).filter(Boolean);
  const prefix = getClassPrefix(newClass);

  // Remove conflicting classes (same prefix)
  const filtered = classes.filter(cls => {
    if (!prefix) return true;
    const clsPrefix = getClassPrefix(cls);
    return clsPrefix !== prefix;
  });

  // If the property had a specific old class, also remove it
  if (oldProperty) {
    const oldTw = cssToTailwind(camelToKebab(oldProperty), '');
    if (oldTw) {
      const oldPrefix = getClassPrefix(oldTw);
      if (oldPrefix) {
        const idx = filtered.findIndex(cls => getClassPrefix(cls) === oldPrefix);
        if (idx !== -1) filtered.splice(idx, 1);
      }
    }
  }

  filtered.push(newClass);
  return filtered.join(' ');
}

/** Check if a CSS property is supported for Tailwind conversion */
export function isSupportedProperty(property: string): boolean {
  return property in CSS_TO_TAILWIND;
}

/** Get all supported CSS properties */
export function getSupportedProperties(): string[] {
  return Object.keys(CSS_TO_TAILWIND);
}
