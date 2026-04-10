/**
 * ProjectView Component
 * Project overview grid displaying all analyzed pages
 */

import React from 'react';
import { motion } from 'framer-motion';
import { Globe, RefreshCw, Loader2, Box, Zap, MousePointer2, FileText } from 'lucide-react';
import type { PageAnalysis } from '../types';
import { PageThumbnail } from './PageThumbnail';
import { PlusIcon } from './PlusIcon';

export interface ProjectViewProps {
  pages: PageAnalysis[];
  onPageSelect: (id: string) => void;
  onAnalyzeAll: () => void;
  analyzingAll: boolean;
}

export function ProjectView({ pages, onPageSelect, onAnalyzeAll, analyzingAll }: ProjectViewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      className="flex-1 p-10 overflow-y-auto"
    >
      <div className="max-w-7xl mx-auto">
        <header className="mb-10 flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-bold text-white mb-2">Project Overview</h2>
            <p className="text-gray-500">View and select pages to begin interactive skill extraction.</p>
          </div>
          <button
            onClick={onAnalyzeAll}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-900/40 transition-all flex items-center gap-2 disabled:opacity-50"
            disabled={analyzingAll}
          >
            {analyzingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {analyzingAll ? 'Analyzing...' : 'Run Comprehensive Analysis'}
          </button>
        </header>

        {pages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 bg-[#141418] rounded-3xl border border-white/5 border-dashed">
            <div className="p-6 bg-white/5 rounded-full mb-6">
              <Globe className="w-16 h-16 text-gray-700" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No Analyzed Pages Found</h3>
            <p className="text-gray-500 mb-8 max-w-md text-center">
              We couldn&apos;t find any completed downloads with analysis data. Click the button above to start the
              AI analysis engine on your downloads.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 pb-20">
            {pages.map((page) => (
              <motion.div
                key={page.id}
                whileHover={{ y: -5 }}
                onClick={() => onPageSelect(page.id)}
                className="group relative bg-[#141418] rounded-2xl border border-white/5 overflow-hidden cursor-pointer hover:border-blue-500/30 transition-all flex flex-col h-full"
              >
                <div className="aspect-video bg-black relative overflow-hidden border-b border-white/5">
                  <PageThumbnail page={page} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="absolute bottom-4 left-4 right-4 translate-y-4 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all">
                    <button className="w-full py-2 bg-blue-600 text-white text-xs font-bold rounded-lg shadow-lg flex items-center justify-center gap-2">
                      <MousePointer2 className="w-3 h-3" /> Launch Interactive Canvas
                    </button>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="font-bold text-white truncate mb-1 text-sm" title={page.title}>
                    {page.title || 'Untitled Page'}
                  </h3>
                  <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mb-4 bg-white/5 p-1.5 rounded border border-white/5">
                    <FileText className="w-3 h-3" />
                    <span className="truncate font-mono" title={page.file}>
                      {page.file}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center justify-between">
                    <div className="flex items-center gap-3 text-[10px] font-bold text-gray-400 uppercase tracking-tighter">
                      <span className="flex items-center gap-1" title="Extracted Components">
                        <Box className="w-3 h-3 text-purple-500" /> {page.components.length}
                      </span>
                      <span className="flex items-center gap-1" title="Detected Skills">
                        <Zap className="w-3 h-3 text-yellow-500" /> {page.skills.length}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-600 font-mono">
                      {new Date(page.downloadedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}

            {/* Add New Page Placeholder */}
            <div className="aspect-video rounded-2xl border-2 border-dashed border-white/5 flex flex-col items-center justify-center text-gray-600 hover:border-blue-500/20 hover:text-blue-500/50 transition-all cursor-not-allowed opacity-50 hover:opacity-100 min-h-[250px]">
              <PlusIcon className="w-8 h-8 mb-2" />
              <span className="text-xs font-bold uppercase tracking-widest">Scan More Pages</span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
