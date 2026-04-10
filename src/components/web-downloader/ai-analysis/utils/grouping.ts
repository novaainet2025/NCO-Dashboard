/**
 * Component Grouping Utilities
 * Group components by type for organized display
 */

import type { ExtractedComponent } from '../types';
import { classifyElementType, MEANINGFUL_TYPES, type ElementType } from './classifyElement';

/**
 * Group components by type
 */
export function groupComponentsByType(components: ExtractedComponent[]): Map<string, ExtractedComponent[]> {
  const groups = new Map<string, ExtractedComponent[]>();

  for (const comp of components) {
    const type =
      !comp.type || comp.type.toLowerCase() === 'other'
        ? classifyElementType(comp.html, comp.name)
        : (comp.type.toUpperCase() as ElementType);

    // Group meaningful types, put rest in OTHER
    const groupKey = MEANINGFUL_TYPES.includes(type as ElementType) ? type : 'OTHER';

    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
    }
    groups.get(groupKey)!.push({ ...comp, type: type });
  }

  // Sort groups by importance
  const sortedGroups = new Map<string, ExtractedComponent[]>();
  const order: string[] = [...MEANINGFUL_TYPES, 'OTHER'];
  for (const key of order) {
    if (groups.has(key)) {
      sortedGroups.set(key, groups.get(key)!);
    }
  }

  return sortedGroups;
}

/**
 * Default expanded groups for the sidebar
 */
export const DEFAULT_EXPANDED_GROUPS = new Set<string>([
  'NAVIGATION',
  'FOOTER',
  'HERO',
  'CARD',
  'BUTTON',
  'SECTION',
  'IMAGE',
  'TESTIMONIAL',
  'PRICING',
]);
