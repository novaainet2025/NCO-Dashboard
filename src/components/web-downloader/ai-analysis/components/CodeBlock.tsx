/**
 * CodeBlock Component
 * Code display with Monaco editor and copy functionality
 */

import React, { useState } from 'react';
import { Copy, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getMonacoLanguage } from '../utils/formatters';

import { systemLogger } from '@/lib/logger';
// Lazy load Monaco Editor for better performance
const MonacoEditorLazy = React.lazy(() => import('@/components/editor/MonacoEditor'));

export interface CodeBlockProps {
  title: string;
  code: string;
  language: string;
}

export function CodeBlock({ title, code, language }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      systemLogger.error('Copy failed:', err);
    }
  };

  // Determine line count for height calculation
  const lineCount = Math.min(Math.max((code || '').split('\n').length, 5), 20);
  const editorHeight = `${lineCount * 19 + 20}px`;

  return (
    <div className="flex flex-col border border-white/5 rounded-xl overflow-hidden">
      <div className="px-4 py-2 bg-white/5 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase text-gray-500">{title}</span>
          <span className="text-[9px] px-1.5 py-0.5 bg-blue-500/20 text-blue-400 rounded">{language}</span>
        </div>
        <button
          onClick={handleCopy}
          className={cn(
            'p-1.5 rounded text-gray-500 transition-colors flex items-center gap-1',
            copied ? 'bg-green-500/20 text-green-400' : 'hover:bg-white/10'
          )}
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          <span className="text-[10px]">{copied ? 'Copied!' : 'Copy'}</span>
        </button>
      </div>
      <div className="relative bg-[#1e1e1e]" style={{ height: editorHeight, minHeight: '100px' }}>
        <React.Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Loading editor...
            </div>
          }
        >
          <MonacoEditorLazy
            value={code || ''}
            language={getMonacoLanguage(language)}
            readOnly={true}
            theme="dark"
            height="100%"
            minimap={false}
            wordWrap="on"
          />
        </React.Suspense>
      </div>
    </div>
  );
}
