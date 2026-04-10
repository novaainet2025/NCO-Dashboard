/**
 * ComponentCard Component
 * Display card for extracted components
 */

import React from 'react';
import { Code } from 'lucide-react';
import type { ExtractedComponent, ComponentMetadata } from '../types';
import { classifyElementType } from '../utils/classifyElement';

export interface ComponentCardProps {
  component: ExtractedComponent;
  onSelect: () => void;
}

export function ComponentCard({ component, onSelect }: ComponentCardProps) {
  // Reclassify if type is OTHER (case-insensitive) or empty
  const displayType =
    !component.type || component.type.toLowerCase() === 'other'
      ? classifyElementType(component.html, component.name)
      : component.type;

  return (
    <div
      onClick={onSelect}
      className="bg-[#141418] rounded-xl border border-white/5 overflow-hidden hover:border-blue-500/20 transition-all group cursor-pointer flex flex-col h-full"
    >
      <div className="h-40 bg-black/50 p-4 flex items-center justify-center relative overflow-hidden pattern-grid-lg">
        {component.preview ? (
          <img
            src={component.preview}
            alt={component.name}
            className="max-w-full max-h-full object-contain shadow-xl"
          />
        ) : (
          <div className="text-[9px] text-gray-600 font-mono overflow-hidden opacity-50 select-none w-full h-full bg-white/5 p-2 rounded border border-white/5">
            {component.html.slice(0, 500)}
          </div>
        )}
        <div className="absolute inset-0 bg-blue-600/0 group-hover:bg-blue-600/10 transition-colors" />

        {/* Type Badge - with reclassified type */}
        <div className="absolute top-2 left-2 flex gap-1">
          <span className="text-[9px] font-bold px-2 py-0.5 bg-black/60 text-white backdrop-blur-md rounded-full border border-white/10 shadow-sm uppercase tracking-wider">
            {displayType}
          </span>
          {(() => {
            const pageCount = (component.metadata as ComponentMetadata)?.pageCount || 1;
            return pageCount > 1 ? (
              <span
                className="text-[9px] font-bold px-2 py-0.5 bg-purple-500/60 text-white backdrop-blur-md rounded-full border border-purple-300/20 shadow-sm"
                title={`Appears on ${pageCount} pages`}
              >
                x{pageCount}
              </span>
            ) : null;
          })()}
        </div>
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] text-gray-500 font-mono flex items-center gap-1">
            <Code className="w-3 h-3" /> {component.selector.substring(0, 20)}
            {component.selector.length > 20 ? '...' : ''}
          </span>
        </div>
        <h4 className="font-bold text-sm text-white truncate mb-1">{component.name}</h4>
      </div>
    </div>
  );
}
