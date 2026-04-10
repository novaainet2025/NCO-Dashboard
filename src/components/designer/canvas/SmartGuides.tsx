/**
 * Smart Guides
 *
 * Renders alignment guides when moving/resizing elements
 */

import React from 'react';
import { useDesignerStore } from '@/stores/designer-store';
import type { SmartGuide } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface SmartGuidesProps {
  zoom: number;
}

// ============================================================================
// Constants
// ============================================================================

const GUIDE_EXTEND = 10000; // How far guides extend

// ============================================================================
// Component
// ============================================================================

export function SmartGuides({ zoom }: SmartGuidesProps) {
  const guides = useDesignerStore((state) => state.guides);

  if (guides.length === 0) return null;

  const strokeWidth = 1 / zoom;
  const dashArray = `${4 / zoom}`;

  return (
    <g className="smart-guides" pointerEvents="none">
      {guides.map((guide, index) => {
        const color = guide.snapType === 'center' ? '#F59E0B' : '#EC4899';

        if (guide.type === 'vertical') {
          return (
            <line
              key={`v-${index}`}
              x1={guide.position}
              y1={-GUIDE_EXTEND}
              x2={guide.position}
              y2={GUIDE_EXTEND}
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
            />
          );
        }

        return (
          <line
            key={`h-${index}`}
            x1={-GUIDE_EXTEND}
            y1={guide.position}
            x2={GUIDE_EXTEND}
            y2={guide.position}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        );
      })}
    </g>
  );
}

export default SmartGuides;
