import React, { useState, useEffect } from 'react';

interface IssueLogDetailModalProps {
  filename: string;
  onClose: () => void;
}

interface IssueLogDetail {
  title: string;
  content: string;
  metadata: {
    severity: string;
    category: string;
    date: string;
    summary: string;
  };
}

export const IssueLogDetailModal: React.FC<IssueLogDetailModalProps> = ({
  filename,
  onClose
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [issueLog, setIssueLog] = useState<IssueLogDetail | null>(null);

  useEffect(() => {
    const fetchIssueLog = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/issue-logs/${filename}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch issue log: ${response.statusText}`);
        }
        const data = await response.json();
        setIssueLog({
          title: data.title,
          content: data.content,
          metadata: data.metadata
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchIssueLog();
  }, [filename]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return 'text-red-400 bg-red-900/30 border-red-700';
      case 'HIGH': return 'text-orange-400 bg-orange-900/30 border-orange-700';
      case 'MEDIUM': return 'text-yellow-400 bg-yellow-900/30 border-yellow-700';
      case 'LOW': return 'text-blue-400 bg-blue-900/30 border-blue-700';
      default: return 'text-gray-400 bg-gray-800 border-gray-700';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-lg w-full max-w-5xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-start p-6 border-b border-gray-700">
          <div className="flex-1">
            {loading ? (
              <div className="h-8 w-3/4 bg-gray-800 animate-pulse rounded"></div>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-gray-100 mb-2">
                  {issueLog?.title || filename}
                </h2>
                {issueLog && (
                  <div className="flex gap-2 flex-wrap">
                    <span className={`px-2 py-1 text-xs font-medium border rounded ${getSeverityColor(issueLog.metadata.severity)}`}>
                      {issueLog.metadata.severity}
                    </span>
                    <span className="px-2 py-1 text-xs bg-blue-900/30 text-blue-300 border border-blue-700 rounded">
                      {issueLog.metadata.category}
                    </span>
                    <span className="px-2 py-1 text-xs bg-gray-800 text-gray-300 border border-gray-700 rounded">
                      📅 {issueLog.metadata.date}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="ml-4 text-gray-400 hover:text-gray-200 text-2xl"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="space-y-3">
              {[...Array(10)].map((_, i) => (
                <div key={i} className="h-4 bg-gray-800 animate-pulse rounded" style={{ width: `${Math.random() * 40 + 60}%` }}></div>
              ))}
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-900/50 border border-red-700 text-red-200 rounded">
              Error: {error}
            </div>
          )}

          {issueLog && (
            <div className="prose prose-invert max-w-none">
              <pre className="whitespace-pre-wrap text-gray-300 leading-relaxed font-sans">
                {issueLog.content}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};
