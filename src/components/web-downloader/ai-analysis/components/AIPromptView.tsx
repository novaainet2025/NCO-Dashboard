/**
 * AIPromptView Component
 * AI prompt generation view with copy functionality
 */

import React from 'react';
import { Sparkles, Copy, Download, Target, Globe } from 'lucide-react';
import type { ExtractedComponent, PageAnalysis } from '../types';
import { generateAIPrompt } from '../prompts/generateAIPrompt';
import { generateFullProjectPrompt } from '../prompts/generateFullProjectPrompt';

export interface AIPromptViewProps {
  selectedComponent?: ExtractedComponent;
  allComponents: ExtractedComponent[];
  page: PageAnalysis;
}

export function AIPromptView({ selectedComponent, page }: AIPromptViewProps) {
  return (
    <div className="flex-1 p-10 overflow-y-auto flex flex-col items-center">
      <div className="max-w-4xl w-full">
        <div className="bg-gradient-to-br from-blue-600/20 to-purple-600/20 p-8 rounded-3xl border border-blue-500/20 mb-10 text-center">
          <Sparkles className="w-12 h-12 text-blue-400 mx-auto mb-6" />
          <h2 className="text-3xl font-bold text-white mb-4">AI Reconstruction Prompt</h2>
          <p className="text-gray-400 mb-8 max-w-lg mx-auto">
            Generate hyper-optimized prompts for Cursor, Aider, or ChatGPT to recreate your website with
            pixel-perfect accuracy.
          </p>

          <div className="flex justify-center gap-4">
            <button
              onClick={() => {
                navigator.clipboard.writeText(generateFullProjectPrompt(page));
              }}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-900/40 transition-all flex items-center gap-2"
            >
              <Copy className="w-4 h-4" /> Copy Full Project Prompt
            </button>
            <button className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold transition-all border border-white/10 flex items-center gap-2">
              <Download className="w-4 h-4" /> Download JSON Package
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="p-6 bg-[#1a1a1e] rounded-2xl border border-white/5">
            <h4 className="font-bold text-white mb-2 flex items-center gap-2">
              <Target className="w-4 h-4 text-pink-400" /> Focus Mode
            </h4>
            <p className="text-xs text-gray-500 mb-4">
              Recreate only the currently selected element with deep details.
            </p>
            <button
              onClick={() => {
                if (selectedComponent) navigator.clipboard.writeText(generateAIPrompt(selectedComponent));
              }}
              className="w-full py-2.5 bg-white/5 hover:bg-white/10 rounded-lg text-xs font-bold transition disabled:opacity-30"
              disabled={!selectedComponent}
            >
              Copy Component Prompt
            </button>
          </div>
          <div className="p-6 bg-[#1a1a1e] rounded-2xl border border-white/5">
            <h4 className="font-bold text-white mb-2 flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" /> Global Mode
            </h4>
            <p className="text-xs text-gray-500 mb-4">
              Recreate the whole page layout including all design tokens.
            </p>
            <button className="w-full py-2.5 bg-white/5 hover:bg-white/10 rounded-lg text-xs font-bold transition">
              Copy Page Prompt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
