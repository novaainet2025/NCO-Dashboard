import React, { useState } from 'react';
import type { Issue, ResolveIssueRequest } from '../../types/issue';
import { format } from 'date-fns';

interface IssueDetailModalProps {
  issue: Issue;
  workspaceId: string;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: () => void;
}

export const IssueDetailModal: React.FC<IssueDetailModalProps> = ({
  issue,
  workspaceId,
  onClose,
  onUpdated,
  onDeleted
}) => {
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [resolveData, setResolveData] = useState<ResolveIssueRequest>({
    resolution: '',
    resolution_details: '',
    commit_hash: '',
    resolver: 'user'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleResolve = async () => {
    if (!resolveData.resolution.trim()) {
      setError('Resolution summary is required');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/issues/${issue.issue_id}/resolve?workspace_id=${workspaceId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(resolveData)
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to resolve issue: ${response.statusText}`);
      }

      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this issue?')) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/issues/${issue.issue_id}?workspace_id=${workspaceId}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        throw new Error(`Failed to delete issue: ${response.statusText}`);
      }

      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-border mx-4">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-2xl font-bold text-foreground">{issue.title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-foreground text-2xl leading-none">
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-700 text-red-200 rounded">
            {error}
          </div>
        )}

        {/* Metadata */}
        <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-background rounded border border-border">
          <div className="text-gray-300"><strong className="text-foreground">상태:</strong> <span className="capitalize">{issue.status}</span></div>
          <div className="text-gray-300"><strong className="text-foreground">심각도:</strong> <span className="capitalize">{issue.severity}</span></div>
          <div className="text-gray-300"><strong className="text-foreground">카테고리:</strong> <span className="capitalize">{issue.category.replace('_', ' ')}</span></div>
          <div className="text-gray-300"><strong className="text-foreground">작성자:</strong> {issue.reporter}</div>
          <div className="text-gray-300"><strong className="text-foreground">생성:</strong> {format(new Date(issue.created_at), 'PPpp')}</div>
          <div className="text-gray-300"><strong className="text-foreground">수정:</strong> {format(new Date(issue.updated_at), 'PPpp')}</div>
        </div>

        {/* Description */}
        <div className="mb-6">
          <h3 className="font-semibold mb-2 text-foreground">설명</h3>
          <p className="whitespace-pre-wrap text-gray-300">{issue.description || '설명 없음'}</p>
        </div>

        {/* Error Message */}
        {issue.error_message && (
          <div className="mb-6">
            <h3 className="font-semibold mb-2 text-foreground">에러 메시지</h3>
            <pre className="p-3 bg-gray-950 text-foreground rounded overflow-x-auto text-sm border border-border">
              {issue.error_message}
            </pre>
          </div>
        )}

        {/* Affected Components */}
        {issue.affected_components && (
          <div className="mb-6">
            <h3 className="font-semibold mb-2 text-foreground">영향받는 컴포넌트</h3>
            <div className="flex flex-wrap gap-2">
              {issue.affected_components.split(',').map((comp, idx) => (
                <span key={idx} className="px-2 py-1 bg-blue-900/50 text-blue-200 border border-blue-700 rounded text-sm">
                  {comp.trim()}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Tags */}
        {issue.tags && (
          <div className="mb-6">
            <h3 className="font-semibold mb-2 text-foreground">태그</h3>
            <div className="flex flex-wrap gap-2">
              {issue.tags.split(',').map((tag, idx) => (
                <span key={idx} className="px-2 py-1 bg-gray-700 text-foreground border border-border rounded text-sm">
                  #{tag.trim()}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Resolution */}
        {issue.status === 'resolved' && issue.resolution && (
          <div className="mb-6 p-4 bg-green-900/30 border border-green-700 rounded">
            <h3 className="font-semibold mb-2 text-green-200">해결 방법</h3>
            <p className="mb-2 text-foreground">{issue.resolution}</p>
            {issue.resolution_details && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-green-300 hover:text-green-200">상세 내용</summary>
                <pre className="mt-2 p-3 bg-gray-950 text-foreground border border-border rounded text-sm whitespace-pre-wrap">
                  {issue.resolution_details}
                </pre>
              </details>
            )}
            {issue.commit_hash && (
              <div className="mt-2 text-sm text-gray-300">
                <strong className="text-foreground">커밋:</strong> <code className="px-2 py-1 bg-background text-foreground border border-border rounded">{issue.commit_hash}</code>
              </div>
            )}
            {issue.resolver && (
              <div className="mt-1 text-sm text-green-300">
                {issue.resolver}에 의해 해결됨
              </div>
            )}
          </div>
        )}

        {/* Resolve Form */}
        {issue.status !== 'resolved' && !showResolveForm && (
          <button
            onClick={() => setShowResolveForm(true)}
            className="mb-4 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
          >
            해결됨으로 표시
          </button>
        )}

        {showResolveForm && (
          <div className="mb-6 p-4 border-2 border-green-700 rounded bg-green-900/20">
            <h3 className="font-semibold mb-4 text-foreground">이슈 해결</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">해결 요약 *</label>
                <input
                  type="text"
                  value={resolveData.resolution}
                  onChange={e => setResolveData({ ...resolveData, resolution: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-border text-foreground rounded focus:outline-none focus:border-green-500"
                  placeholder="해결 방법에 대한 간단한 요약"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">해결 상세 내용</label>
                <textarea
                  value={resolveData.resolution_details}
                  onChange={e => setResolveData({ ...resolveData, resolution_details: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-border text-foreground rounded h-24 focus:outline-none focus:border-green-500"
                  placeholder="해결을 위해 수행한 상세 단계..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">커밋 해시</label>
                <input
                  type="text"
                  value={resolveData.commit_hash}
                  onChange={e => setResolveData({ ...resolveData, commit_hash: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-border text-foreground rounded font-mono focus:outline-none focus:border-green-500"
                  placeholder="abc1234"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleResolve}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                  disabled={loading}
                >
                  {loading ? '해결 중...' : '해결 확인'}
                </button>
                <button
                  onClick={() => setShowResolveForm(false)}
                  className="px-4 py-2 bg-gray-700 text-foreground border border-border rounded hover:bg-gray-600 transition-colors"
                  disabled={loading}
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-between pt-4 border-t border-border">
          <button
            onClick={handleDelete}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            disabled={loading}
          >
            이슈 삭제
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 text-foreground border border-border rounded hover:bg-gray-600 transition-colors"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};
