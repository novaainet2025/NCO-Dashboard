import React, { useState, useEffect } from 'react';
import type { CreateIssueRequest } from '../../types/issue';
import { useWorkspaces } from '../../lib/hooks';

interface CreateIssueModalProps {
  workspaceId: string;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateIssueModal: React.FC<CreateIssueModalProps> = ({
  workspaceId: initialWorkspaceId,
  onClose,
  onCreated
}) => {
  // Get available workspaces from both general workspaces and issue-specific workspaces
  const { data: workspacesData } = useWorkspaces();
  const workspaces = workspacesData?.workspaces || [];
  const availableWorkspaceIds = workspaces.map(w => w.id || w.name).filter(Boolean);
  
  // Fetch issue-specific workspaces
  const [issueWorkspaces, setIssueWorkspaces] = useState<string[]>([]);
  
  useEffect(() => {
    const fetchIssueWorkspaces = async () => {
      try {
        const response = await fetch('/api/issues/workspaces/list');
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.workspaces) {
            setIssueWorkspaces(data.workspaces);
          }
        }
      } catch (err) {
        // [REMOVED] console.warn('Failed to fetch issue workspaces:', err);
      }
    };
    fetchIssueWorkspaces();
  }, []);
  
  // Combine all workspace sources
  const allWorkspaceOptions = Array.from(new Set([
    'nco',
    'default',
    'global',
    ...availableWorkspaceIds,
    ...issueWorkspaces
  ])).sort();

  const [formData, setFormData] = useState<CreateIssueRequest>({
    workspace_id: initialWorkspaceId || 'nco',
    title: '',
    description: '',
    severity: 'medium',
    category: 'general',
    affected_components: '',
    tags: '',
    error_message: '',
    reporter: 'user'
  });

  // Update workspace_id when prop changes
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      workspace_id: initialWorkspaceId || 'nco'
    }));
  }, [initialWorkspaceId]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError('Title is required');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        throw new Error(`Failed to create issue: ${response.statusText}`);
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-border mx-4">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-2xl font-bold text-foreground">새 이슈 생성</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-foreground text-2xl leading-none">
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-700 text-red-200 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Workspace Selection */}
          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">워크스페이스 *</label>
            <select
              value={formData.workspace_id || 'nco'}
              onChange={e => setFormData({ ...formData, workspace_id: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border text-foreground rounded focus:outline-none focus:border-blue-500"
              required
            >
              {allWorkspaceOptions.map(ws => (
                <option key={ws} value={ws}>
                  {ws}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-400">이슈를 등록할 워크스페이스를 선택하세요</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">제목 *</label>
            <input
              type="text"
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border text-foreground rounded focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">설명</label>
            <textarea
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border text-foreground rounded h-24 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1 text-foreground">심각도</label>
              <select
                value={formData.severity}
                onChange={e => setFormData({ ...formData, severity: e.target.value as any })}
                className="w-full px-3 py-2 bg-background border border-border text-foreground rounded focus:outline-none focus:border-blue-500"
              >
                <option value="low">낮음</option>
                <option value="medium">보통</option>
                <option value="high">높음</option>
                <option value="critical">치명적</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1 text-foreground">카테고리</label>
              <select
                value={formData.category}
                onChange={e => setFormData({ ...formData, category: e.target.value as any })}
                className="w-full px-3 py-2 bg-background border border-border text-foreground rounded focus:outline-none focus:border-blue-500"
              >
                <option value="general">일반</option>
                <option value="daemon_crash">데몬 크래시</option>
                <option value="rate_limit">Rate Limit</option>
                <option value="performance">성능</option>
                <option value="network">네트워크</option>
                <option value="configuration">설정</option>
                <option value="authentication">인증</option>
                <option value="database">데이터베이스</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">영향받는 컴포넌트 (쉼표로 구분)</label>
            <input
              type="text"
              value={formData.affected_components}
              onChange={e => setFormData({ ...formData, affected_components: e.target.value })}
              placeholder="daemon-lock.sh, ai-daemon-claude-code.sh"
              className="w-full px-3 py-2 bg-background border border-border text-foreground rounded focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">태그 (쉼표로 구분)</label>
            <input
              type="text"
              value={formData.tags}
              onChange={e => setFormData({ ...formData, tags: e.target.value })}
              placeholder="crash, environment, bash"
              className="w-full px-3 py-2 bg-background border border-border text-foreground rounded focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">에러 메시지</label>
            <textarea
              value={formData.error_message}
              onChange={e => setFormData({ ...formData, error_message: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border text-foreground rounded h-20 font-mono text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-700 text-foreground border border-border rounded hover:bg-gray-600 transition-colors"
              disabled={loading}
            >
              취소
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              disabled={loading}
            >
              {loading ? '생성 중...' : '이슈 생성'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
