import { CheckCircle, Eye, X } from 'lucide-react';
import { theme } from '@/styles/theme';

interface ComposerActionsProps {
  selectedCount: number;
  totalCount: number;
  isGenerating: boolean;
  onApplyAll: () => void;
  onReviewEach: () => void;
  onCancel: () => void;
}

export function ComposerActions({
  selectedCount,
  totalCount,
  isGenerating,
  onApplyAll,
  onReviewEach,
  onCancel,
}: ComposerActionsProps) {
  const hasSelection = selectedCount > 0;
  const allDone = !isGenerating;

  return (
    <div className="space-y-3">
      {/* Progress bar */}
      {totalCount > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className={theme.colors.text.secondary}>
              {selectedCount} of {totalCount} files selected
            </span>
            {allDone && (
              <span className="text-green-400 flex items-center gap-1">
                <CheckCircle size={14} />
                Ready to apply
              </span>
            )}
          </div>
          <div className={`h-2 ${theme.colors.background.input} rounded-full overflow-hidden`}>
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${(selectedCount / totalCount) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex items-center gap-3">
        <button
          onClick={onApplyAll}
          disabled={!hasSelection || !allDone}
          className={`flex-1 px-4 py-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
            hasSelection && allDone
              ? `${theme.colors.button.success} shadow-lg shadow-green-500/20`
              : 'bg-gray-700 text-gray-400 cursor-not-allowed'
          }`}
        >
          <CheckCircle size={18} />
          Apply All ({selectedCount})
        </button>

        <button
          onClick={onReviewEach}
          disabled={!hasSelection || !allDone}
          className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
            hasSelection && allDone
              ? theme.colors.button.secondary
              : 'bg-gray-700 text-gray-400 cursor-not-allowed'
          }`}
        >
          <Eye size={18} />
          Review Each
        </button>

        <button
          onClick={onCancel}
          disabled={isGenerating}
          className={`px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
            isGenerating
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : `${theme.colors.button.ghost} hover:bg-red-500/10 hover:border-red-500/50 hover:text-red-400`
          }`}
        >
          <X size={18} />
          Cancel
        </button>
      </div>

      {/* Hints */}
      {allDone && hasSelection && (
        <div className={`text-xs ${theme.colors.text.tertiary} space-y-1`}>
          <p>
            <strong className={theme.colors.text.secondary}>Apply All:</strong> Apply all selected changes immediately
          </p>
          <p>
            <strong className={theme.colors.text.secondary}>Review Each:</strong> Review and accept/reject each file individually
          </p>
        </div>
      )}
    </div>
  );
}
