import React, { useState } from 'react';

interface ExpandTaskButtonProps {
  taskId: string;
  onExpanded: () => void;
}

export const ExpandTaskButton: React.FC<ExpandTaskButtonProps> = ({
  taskId,
  onExpanded,
}) => {
  const [isExpanding, setIsExpanding] = useState(false);
  const [numSubtasks, setNumSubtasks] = useState(5);
  const [aiModel, setAiModel] = useState<'gemini' | 'codex' | 'ollama'>('gemini');
  const [autoExecute, setAutoExecute] = useState(true); // Default to auto-execute
  const [backgroundMode, setBackgroundMode] = useState(false); // Background mode (don't wait)
  const [error, setError] = useState<string | null>(null);

  const handleExpand = async () => {
    setIsExpanding(true);
    setError(null);

    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/expand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          num_subtasks: numSubtasks,
          ai_model: aiModel,
          auto_execute: autoExecute,
          background: backgroundMode,
        }),
      });

      if (!response.ok) {
        throw new Error('태스크 확장에 실패했습니다');
      }

      // Success - wait a moment for subtasks to be created
      await new Promise(resolve => setTimeout(resolve, 2000));
      onExpanded();
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다');
    } finally {
      setIsExpanding(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg p-5 border-2 border-blue-300 dark:border-blue-700 shadow-lg">
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className="flex-shrink-0">
          <div className="w-12 h-12 bg-blue-600 dark:bg-blue-500 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-blue-900 dark:text-blue-300 mb-1 flex items-center gap-2">
            ✨ AI 태스크 확장
            <span className="text-xs font-normal text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 rounded">
              자동
            </span>
          </h4>
          <p className="text-sm text-blue-700 dark:text-blue-300 mb-4">
            AI가 이 태스크를 실행 가능한 서브태스크로 자동 분해합니다
          </p>

          {/* Controls */}
          <div className="space-y-3">
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  서브태스크 개수
                </label>
                <input
                  type="number"
                  min="2"
                  max="10"
                  value={numSubtasks}
                  onChange={(e) => setNumSubtasks(parseInt(e.target.value))}
                  disabled={isExpanding}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 dark:disabled:bg-gray-700 disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  AI 모델
                </label>
                <select
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value as any)}
                  disabled={isExpanding}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 dark:disabled:bg-gray-700 disabled:cursor-not-allowed"
                >
                  <option value="gemini">Gemini (빠름, 8-12초)</option>
                  <option value="codex">Codex (상세함, 20-30초)</option>
                  <option value="ollama">Ollama (균형, 7-10초)</option>
                </select>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="auto-execute"
                    checked={autoExecute}
                    onChange={(e) => setAutoExecute(e.target.checked)}
                    disabled={isExpanding}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <label htmlFor="auto-execute" className="text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                    생성 후 자동 실행
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="background-mode"
                    checked={backgroundMode}
                    onChange={(e) => setBackgroundMode(e.target.checked)}
                    disabled={isExpanding}
                    className="w-4 h-4 text-purple-600 bg-gray-100 border-gray-300 rounded focus:ring-purple-500 dark:focus:ring-purple-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <label htmlFor="background-mode" className="text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                    백그라운드 모드 (즉시 반환)
                  </label>
                </div>
              </div>

              <button
                onClick={handleExpand}
                disabled={isExpanding}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 dark:hover:from-blue-600 dark:hover:to-indigo-600 disabled:from-gray-400 disabled:to-gray-500 dark:disabled:from-gray-600 dark:disabled:to-gray-600 disabled:cursor-not-allowed transition-all font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-95"
              >
                {isExpanding ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    확장 중...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    AI 확장 시작
                  </span>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
              <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}

          {isExpanding && (
            <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md">
              <p className="text-sm text-blue-700 dark:text-blue-300">
                AI가 태스크를 분석하고 있습니다... 잠시만 기다려주세요.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
