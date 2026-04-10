import React, { useState } from 'react';
import { Editor } from '@monaco-editor/react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { 
  X, 
  Maximize2, 
  Copy, 
  Check, 
  FileText, 
  AlertCircle 
} from 'lucide-react';
import { KanbanTask, KANBAN_COLUMNS } from '../types';
import { componentLogger } from '@/lib/logger';

interface TaskResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: KanbanTask;
}

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 }
};

const modalVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 10 },
  visible: { 
    opacity: 1, 
    scale: 1, 
    y: 0,
    transition: { type: 'spring', damping: 25, stiffness: 300 } 
  },
  exit: { opacity: 0, scale: 0.95, y: 10 }
};

export const TaskResultModal: React.FC<TaskResultModalProps> = ({
  isOpen,
  onClose,
  task
}) => {
  const [copied, setCopied] = useState(false);

  const content = task.result || (task as any).response || '';
  
  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      componentLogger.error('Failed to copy:', err);
    }
  };

  const statusColor = KANBAN_COLUMNS.find(c => c.id === task.status)?.color || 'slate';
  
  const statusStyles: Record<string, string> = {
    slate: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    red: 'bg-red-500/10 text-red-400 border-red-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    gray: 'bg-gray-500/10 text-gray-400 border-gray-500/20'
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={overlayVariants}
            onClick={onClose}
          />

          <motion.div
            className="relative w-full max-w-4xl h-[80vh] flex flex-col bg-[#09090b] border border-white/10 rounded-xl shadow-2xl overflow-hidden"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={modalVariants}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-zinc-900/50 backdrop-blur-md z-10">
              <div className="flex items-center gap-4 min-w-0">
                <div className={`flex items-center justify-center w-10 h-10 rounded-lg ${statusStyles[statusColor] || statusStyles.gray}`}>
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-zinc-100 truncate">
                    {task.title}
                  </h2>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`px-2 py-0.5 rounded-full border ${statusStyles[statusColor] || statusStyles.gray}`}>
                      {task.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="text-zinc-500 font-mono">
                      {task.id.slice(0, 8)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 ml-4">
                <button
                  onClick={onClose}
                  className="p-2 text-zinc-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 relative bg-[#1e1e1e] overflow-hidden">
              {content ? (
                <Editor
                  height="100%"
                  defaultLanguage="markdown"
                  value={content}
                  theme="vs-dark"
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    fontSize: 14,
                    fontFamily: "'JetBrains Mono', 'Menlo', 'Monaco', 'Courier New', monospace",
                    padding: { top: 20, bottom: 20 },
                    lineNumbers: 'on',
                    renderLineHighlight: 'all',
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    cursorSmoothCaretAnimation: 'on'
                  }}
                  loading={
                    <div className="flex items-center justify-center h-full text-zinc-500 gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      Loading editor...
                    </div>
                  }
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500">
                  <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4">
                    <AlertCircle className="w-8 h-8 opacity-50" />
                  </div>
                  <p className="text-lg font-medium text-zinc-400">No result available</p>
                  <p className="text-sm opacity-60 mt-1 max-w-xs text-center">
                    This task hasn't produced any output yet, or the result was empty.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-white/5 bg-zinc-900/50 backdrop-blur-md">
              <div className="text-xs text-zinc-500 font-mono">
                {content ? `${content.length.toLocaleString()} chars` : '0 chars'}
              </div>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={handleCopy}
                  disabled={!content}
                  className={`
                    flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                    ${!content 
                      ? 'opacity-50 cursor-not-allowed text-zinc-500' 
                      : copied 
                        ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20' 
                        : 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                    }
                  `}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy Result
                    </>
                  )}
                </button>
                
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-100 text-zinc-900 hover:bg-white transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
