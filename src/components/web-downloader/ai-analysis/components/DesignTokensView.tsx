/**
 * DesignTokensView Component
 * Display design tokens (colors, typography) extracted from pages
 */

import React from 'react';
import { Palette, Type } from 'lucide-react';
import type { DesignTokens, ColorToken, TypographyToken } from '../types';

export interface DesignTokensViewProps {
  tokens: DesignTokens;
}

export function DesignTokensView({ tokens }: DesignTokensViewProps) {
  const colors = tokens?.colors || [];
  const typography = tokens?.typography || [];

  return (
    <div className="flex-1 p-10 overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-12">
        <section>
          <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Palette className="w-5 h-5 text-blue-400" /> Color Palette
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {colors.map((color: ColorToken, idx: number) => (
              <div key={idx} className="p-2 bg-white/5 rounded-xl border border-white/5 group">
                <div
                  className="aspect-square rounded-lg mb-3 shadow-inner"
                  style={{ backgroundColor: color.value }}
                />
                <p className="text-[10px] font-bold text-white truncate">{color.name}</p>
                <p className="text-[10px] font-mono text-gray-500 uppercase">{color.value}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Type className="w-5 h-5 text-purple-400" /> Typography
          </h3>
          <div className="space-y-4">
            {typography.slice(0, 5).map((font: TypographyToken, idx: number) => (
              <div key={idx} className="p-6 bg-white/5 rounded-xl border border-white/5">
                <p className="text-xs text-gray-500 mb-2">
                  {font.fontFamily} &bull; {font.fontSize} &bull; {font.fontWeight}
                </p>
                <p
                  className="text-2xl"
                  style={{ fontFamily: font.fontFamily, fontWeight: font.fontWeight }}
                >
                  The quick brown fox jumps over the lazy dog
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
