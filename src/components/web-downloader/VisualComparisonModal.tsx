import React from 'react';
import { X } from 'lucide-react';

type ComparisonStatus = 'pass' | 'partial' | 'fail';

export interface VisualComparisonResult {
  score: number;
  status: ComparisonStatus;
  comparisons: Array<{
    scrollY: number;
    original: string;
    local: string;
    match: boolean;
  }>;
}

interface VisualComparisonModalProps {
  open: boolean;
  loading?: boolean;
  error?: string | null;
  result: VisualComparisonResult | null;
  onClose: () => void;
  title?: string;
}

const STATUS_STYLES: Record<ComparisonStatus, string> = {
  pass: 'bg-green-500/20 text-green-300 border-green-500/40',
  partial: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
  fail: 'bg-red-500/20 text-red-300 border-red-500/40',
};

export default function VisualComparisonModal({
  open,
  loading = false,
  error = null,
  result,
  onClose,
  title = 'Visual Comparison',
}: VisualComparisonModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="w-full max-w-5xl max-h-[85vh] bg-gray-900 border border-gray-700 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
          <div className="text-sm font-semibold text-white">{title}</div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-gray-800"
            title="닫기"
          >
            <X className="w-4 h-4 text-gray-300" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-auto max-h-[calc(85vh-60px)]">
          {loading && (
            <div className="text-sm text-gray-300">시각 비교 중...</div>
          )}
          {error && !loading && (
            <div className="text-sm text-red-300">{error}</div>
          )}

          {result && !loading && (
            <>
              <div className="flex items-center gap-3">
                <div className={`px-3 py-1 rounded border text-xs font-medium ${STATUS_STYLES[result.status]}`}>
                  {result.status.toUpperCase()}
                </div>
                <div className="text-sm text-gray-200">
                  유사도 점수: <span className="font-semibold">{result.score}%</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {result.comparisons.map((item, idx) => (
                  <div key={`${item.scrollY}-${idx}`} className="border border-gray-800 rounded-lg p-3 bg-gray-950/40">
                    <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                      <span>Scroll Y: {item.scrollY}px</span>
                      <span className={item.match ? 'text-green-400' : 'text-yellow-400'}>
                        {item.match ? 'Match' : 'Mismatch'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <div className="text-[10px] text-gray-500">Original</div>
                        <img src={item.original} alt="original" className="w-full rounded border border-gray-800" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] text-gray-500">Local</div>
                        <img src={item.local} alt="local" className="w-full rounded border border-gray-800" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
