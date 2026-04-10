/**
 * IssueResolverPanel - 이슈 해결 패널
 *
 * 기능:
 * - 고아파일 정리 (삭제/연결)
 * - 중복 코드 통합
 * - 병목지점 리팩토링
 * - Mock 데이터 → 실제 데이터 변환
 */

import { useState, useCallback } from 'react';
import {
  X, Trash2, Link, Merge, Split, RefreshCw, Check, AlertTriangle,
  FileX, Copy, Code, Zap, ChevronDown, ChevronRight, Undo2, Play
} from 'lucide-react';

// Types
interface OrphanFile {
  path: string;
  reasonKo: string;
  suggestionKo: string;
}

interface DuplicateGroup {
  files: string[];
  similarity: number;
  suggestionKo: string;
}

interface BottleneckInfo {
  path: string;
  type: string;
  dependencyCount: number;
  suggestionKo: string;
}

interface MockDataLocation {
  path: string;
  line: number;
  pattern: string;
  content: string;
  suggestionKo: string;
}

interface IssueResolverPanelProps {
  isOpen: boolean;
  onClose: () => void;
  issues: {
    orphans: OrphanFile[];
    duplicates: DuplicateGroup[];
    bottlenecks: BottleneckInfo[];
    mockData: MockDataLocation[];
  };
  onIssuesUpdated: () => void;
}

interface FixResult {
  success: boolean;
  message: string;
  rollbackId?: string;
}

export default function IssueResolverPanel({
  isOpen,
  onClose,
  issues,
  onIssuesUpdated
}: IssueResolverPanelProps) {
  const [activeTab, setActiveTab] = useState<'orphans' | 'duplicates' | 'bottlenecks' | 'mockData'>('orphans');
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<FixResult[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Toggle item selection
  const toggleSelection = useCallback((id: string) => {
    setSelectedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Select all in current tab
  const selectAll = useCallback(() => {
    const items = activeTab === 'orphans' ? issues.orphans.map(o => o.path) :
                  activeTab === 'duplicates' ? issues.duplicates.map((_, i) => `dup-${i}`) :
                  activeTab === 'bottlenecks' ? issues.bottlenecks.map(b => b.path) :
                  issues.mockData.map(m => `${m.path}:${m.line}`);
    setSelectedItems(new Set(items));
  }, [activeTab, issues]);

  // Clear selection
  const clearSelection = useCallback(() => {
    setSelectedItems(new Set());
  }, []);

  // Fix orphan files
  const fixOrphans = useCallback(async (action: 'delete' | 'archive') => {
    const selectedOrphans = issues.orphans.filter(o => selectedItems.has(o.path));
    if (selectedOrphans.length === 0) return;

    setIsProcessing(true);
    const newResults: FixResult[] = [];

    for (const orphan of selectedOrphans) {
      try {
        const response = await fetch('/api/analyzer/fix/orphan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: orphan.path, action })
        });

        const data = await response.json();
        newResults.push({
          success: data.success,
          message: data.success
            ? `${orphan.path} ${action === 'delete' ? '삭제됨' : '아카이브됨'}`
            : `실패: ${data.error}`,
          rollbackId: data.rollbackId
        });
      } catch (error) {
        newResults.push({
          success: false,
          message: `${orphan.path} 처리 실패: ${error}`
        });
      }
    }

    setResults(prev => [...prev, ...newResults]);
    setSelectedItems(new Set());
    setIsProcessing(false);
    onIssuesUpdated();
  }, [issues.orphans, selectedItems, onIssuesUpdated]);

  // Fix duplicates
  const fixDuplicates = useCallback(async (action: 'merge' | 'extract') => {
    const selectedDups = issues.duplicates.filter((_, i) => selectedItems.has(`dup-${i}`));
    if (selectedDups.length === 0) return;

    setIsProcessing(true);
    const newResults: FixResult[] = [];

    for (const dup of selectedDups) {
      try {
        const response = await fetch('/api/analyzer/fix/duplicate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: dup.files, action })
        });

        const data = await response.json();
        newResults.push({
          success: data.success,
          message: data.success
            ? `${dup.files.length}개 파일 ${action === 'merge' ? '통합됨' : '공통 모듈 추출됨'}`
            : `실패: ${data.error}`,
          rollbackId: data.rollbackId
        });
      } catch (error) {
        newResults.push({
          success: false,
          message: `중복 코드 처리 실패: ${error}`
        });
      }
    }

    setResults(prev => [...prev, ...newResults]);
    setSelectedItems(new Set());
    setIsProcessing(false);
    onIssuesUpdated();
  }, [issues.duplicates, selectedItems, onIssuesUpdated]);

  // Fix bottlenecks
  const fixBottlenecks = useCallback(async () => {
    const selectedBottlenecks = issues.bottlenecks.filter(b => selectedItems.has(b.path));
    if (selectedBottlenecks.length === 0) return;

    setIsProcessing(true);
    const newResults: FixResult[] = [];

    for (const bottleneck of selectedBottlenecks) {
      try {
        const response = await fetch('/api/analyzer/fix/bottleneck', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: bottleneck.path, type: bottleneck.type })
        });

        const data = await response.json();
        newResults.push({
          success: data.success,
          message: data.success
            ? `${bottleneck.path} 리팩토링 제안 생성됨`
            : `실패: ${data.error}`,
          rollbackId: data.rollbackId
        });
      } catch (error) {
        newResults.push({
          success: false,
          message: `병목지점 처리 실패: ${error}`
        });
      }
    }

    setResults(prev => [...prev, ...newResults]);
    setSelectedItems(new Set());
    setIsProcessing(false);
    onIssuesUpdated();
  }, [issues.bottlenecks, selectedItems, onIssuesUpdated]);

  // Fix mock data
  const fixMockData = useCallback(async (action: 'env' | 'config') => {
    const selectedMocks = issues.mockData.filter(m => selectedItems.has(`${m.path}:${m.line}`));
    if (selectedMocks.length === 0) return;

    setIsProcessing(true);
    const newResults: FixResult[] = [];

    for (const mock of selectedMocks) {
      try {
        const response = await fetch('/api/analyzer/fix/mock-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: mock.path,
            line: mock.line,
            pattern: mock.pattern,
            action
          })
        });

        const data = await response.json();
        newResults.push({
          success: data.success,
          message: data.success
            ? `${mock.path}:${mock.line} ${action === 'env' ? '환경변수로' : '설정파일로'} 전환됨`
            : `실패: ${data.error}`,
          rollbackId: data.rollbackId
        });
      } catch (error) {
        newResults.push({
          success: false,
          message: `Mock 데이터 처리 실패: ${error}`
        });
      }
    }

    setResults(prev => [...prev, ...newResults]);
    setSelectedItems(new Set());
    setIsProcessing(false);
    onIssuesUpdated();
  }, [issues.mockData, selectedItems, onIssuesUpdated]);

  // Fix all issues at once
  const fixAllIssues = useCallback(async () => {
    if (!confirm('모든 이슈를 자동으로 수정하시겠습니까?\n\n- 고아 파일: 아카이브\n- 중복 코드: 공통 모듈 추출\n- Mock 데이터: 환경변수로 전환')) {
      return;
    }

    setIsProcessing(true);

    try {
      const response = await fetch('/api/analyzer/fix/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orphanAction: 'archive',
          duplicateAction: 'extract',
          mockDataAction: 'env'
        })
      });

      const data = await response.json();
      setResults(prev => [...prev, {
        success: data.success,
        message: data.success
          ? `총 ${data.fixedCount}개 이슈 수정됨`
          : `일부 실패: ${data.error}`,
        rollbackId: data.sessionRollbackId
      }]);
    } catch (error) {
      setResults(prev => [...prev, {
        success: false,
        message: `전체 수정 실패: ${error}`
      }]);
    }

    setIsProcessing(false);
    onIssuesUpdated();
  }, [onIssuesUpdated]);

  // Rollback
  const rollback = useCallback(async (rollbackId: string) => {
    try {
      const response = await fetch('/api/analyzer/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollbackId })
      });

      const data = await response.json();
      if (data.success) {
        setResults(prev => prev.filter(r => r.rollbackId !== rollbackId));
        onIssuesUpdated();
      }
    } catch (error) {
      console.error('Rollback failed:', error);
    }
  }, [onIssuesUpdated]);

  if (!isOpen) return null;

  const tabs = [
    { id: 'orphans' as const, label: '고아파일', icon: FileX, count: issues.orphans.length, color: 'text-red-400' },
    { id: 'duplicates' as const, label: '중복코드', icon: Copy, count: issues.duplicates.length, color: 'text-yellow-400' },
    { id: 'bottlenecks' as const, label: '병목지점', icon: Zap, count: issues.bottlenecks.length, color: 'text-orange-400' },
    { id: 'mockData' as const, label: 'Mock 데이터', icon: Code, count: issues.mockData.length, color: 'text-blue-400' }
  ];

  const totalIssues = issues.orphans.length + issues.duplicates.length + issues.bottlenecks.length + issues.mockData.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-[900px] max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
              <RefreshCw className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">이슈 해결 센터</h2>
              <p className="text-sm text-gray-400">총 {totalIssues}개 이슈 발견</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fixAllIssues}
              disabled={isProcessing || totalIssues === 0}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-all"
            >
              <Play className="w-4 h-4" />
              모두 자동 수정
            </button>
            <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg transition-colors">
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-700">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); clearSelection(); }}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'text-white border-b-2 border-blue-500 bg-gray-800/50'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800/30'
                }`}
              >
                <Icon className={`w-4 h-4 ${tab.color}`} />
                {tab.label}
                <span className={`px-1.5 py-0.5 rounded text-xs ${
                  tab.count > 0 ? 'bg-gray-700 text-white' : 'bg-gray-800 text-gray-500'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex">
          {/* Issue List */}
          <div className="flex-1 overflow-y-auto p-4">
            {/* Selection Actions */}
            {selectedItems.size > 0 && (
              <div className="mb-4 p-3 bg-blue-900/30 border border-blue-700 rounded-lg flex items-center justify-between">
                <span className="text-sm text-blue-300">{selectedItems.size}개 선택됨</span>
                <div className="flex gap-2">
                  {activeTab === 'orphans' && (
                    <>
                      <button
                        onClick={() => fixOrphans('delete')}
                        disabled={isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded text-xs text-white disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        삭제
                      </button>
                      <button
                        onClick={() => fixOrphans('archive')}
                        disabled={isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 bg-yellow-600 hover:bg-yellow-700 rounded text-xs text-white disabled:opacity-50"
                      >
                        <Link className="w-3 h-3" />
                        아카이브
                      </button>
                    </>
                  )}
                  {activeTab === 'duplicates' && (
                    <>
                      <button
                        onClick={() => fixDuplicates('merge')}
                        disabled={isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 bg-yellow-600 hover:bg-yellow-700 rounded text-xs text-white disabled:opacity-50"
                      >
                        <Merge className="w-3 h-3" />
                        통합
                      </button>
                      <button
                        onClick={() => fixDuplicates('extract')}
                        disabled={isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-xs text-white disabled:opacity-50"
                      >
                        <Split className="w-3 h-3" />
                        공통 모듈 추출
                      </button>
                    </>
                  )}
                  {activeTab === 'bottlenecks' && (
                    <button
                      onClick={fixBottlenecks}
                      disabled={isProcessing}
                      className="flex items-center gap-1 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 rounded text-xs text-white disabled:opacity-50"
                    >
                      <Split className="w-3 h-3" />
                      리팩토링 제안
                    </button>
                  )}
                  {activeTab === 'mockData' && (
                    <>
                      <button
                        onClick={() => fixMockData('env')}
                        disabled={isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded text-xs text-white disabled:opacity-50"
                      >
                        <Code className="w-3 h-3" />
                        환경변수로
                      </button>
                      <button
                        onClick={() => fixMockData('config')}
                        disabled={isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-xs text-white disabled:opacity-50"
                      >
                        <Code className="w-3 h-3" />
                        설정파일로
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Select All / Clear */}
            <div className="mb-3 flex items-center justify-between">
              <button
                onClick={selectAll}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                전체 선택
              </button>
              <button
                onClick={clearSelection}
                className="text-xs text-gray-400 hover:text-gray-300"
              >
                선택 해제
              </button>
            </div>

            {/* Orphans Tab */}
            {activeTab === 'orphans' && (
              <div className="space-y-2">
                {issues.orphans.length === 0 ? (
                  <EmptyState message="고아파일이 없습니다" />
                ) : (
                  issues.orphans.map(orphan => (
                    <IssueItem
                      key={orphan.path}
                      id={orphan.path}
                      title={orphan.path}
                      description={orphan.reasonKo}
                      suggestion={orphan.suggestionKo}
                      isSelected={selectedItems.has(orphan.path)}
                      onToggle={() => toggleSelection(orphan.path)}
                      color="border-red-500/50"
                    />
                  ))
                )}
              </div>
            )}

            {/* Duplicates Tab */}
            {activeTab === 'duplicates' && (
              <div className="space-y-2">
                {issues.duplicates.length === 0 ? (
                  <EmptyState message="중복 코드가 없습니다" />
                ) : (
                  issues.duplicates.map((dup, idx) => (
                    <div key={idx} className={`border rounded-lg overflow-hidden ${
                      selectedItems.has(`dup-${idx}`) ? 'border-yellow-500' : 'border-gray-700'
                    }`}>
                      <div
                        className="flex items-center gap-3 p-3 bg-gray-800/50 cursor-pointer"
                        onClick={() => toggleSelection(`dup-${idx}`)}
                      >
                        <input
                          type="checkbox"
                          checked={selectedItems.has(`dup-${idx}`)}
                          onChange={() => toggleSelection(`dup-${idx}`)}
                          className="w-4 h-4 rounded border-gray-600"
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedGroups(prev => {
                              const next = new Set(prev);
                              if (next.has(`dup-${idx}`)) next.delete(`dup-${idx}`);
                              else next.add(`dup-${idx}`);
                              return next;
                            });
                          }}
                        >
                          {expandedGroups.has(`dup-${idx}`)
                            ? <ChevronDown className="w-4 h-4 text-gray-400" />
                            : <ChevronRight className="w-4 h-4 text-gray-400" />
                          }
                        </button>
                        <Copy className="w-4 h-4 text-yellow-400" />
                        <div className="flex-1">
                          <p className="text-sm text-white">{dup.files.length}개 파일 ({dup.similarity}% 유사)</p>
                          <p className="text-xs text-gray-400">{dup.suggestionKo}</p>
                        </div>
                      </div>
                      {expandedGroups.has(`dup-${idx}`) && (
                        <div className="p-3 bg-gray-900 border-t border-gray-700 space-y-1">
                          {dup.files.map(file => (
                            <p key={file} className="text-xs text-gray-300 font-mono pl-4">• {file}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Bottlenecks Tab */}
            {activeTab === 'bottlenecks' && (
              <div className="space-y-2">
                {issues.bottlenecks.length === 0 ? (
                  <EmptyState message="병목지점이 없습니다" />
                ) : (
                  issues.bottlenecks.map(bottleneck => (
                    <IssueItem
                      key={bottleneck.path}
                      id={bottleneck.path}
                      title={bottleneck.path}
                      description={`${bottleneck.type} - ${bottleneck.dependencyCount}개 의존성`}
                      suggestion={bottleneck.suggestionKo}
                      isSelected={selectedItems.has(bottleneck.path)}
                      onToggle={() => toggleSelection(bottleneck.path)}
                      color="border-orange-500/50"
                    />
                  ))
                )}
              </div>
            )}

            {/* Mock Data Tab */}
            {activeTab === 'mockData' && (
              <div className="space-y-2">
                {issues.mockData.length === 0 ? (
                  <EmptyState message="Mock 데이터가 없습니다" />
                ) : (
                  issues.mockData.map(mock => {
                    const id = `${mock.path}:${mock.line}`;
                    return (
                      <IssueItem
                        key={id}
                        id={id}
                        title={`${mock.path}:${mock.line}`}
                        description={`패턴: ${mock.pattern}`}
                        code={mock.content}
                        suggestion={mock.suggestionKo}
                        isSelected={selectedItems.has(id)}
                        onToggle={() => toggleSelection(id)}
                        color="border-blue-500/50"
                      />
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Results Panel */}
          {results.length > 0 && (
            <div className="w-64 border-l border-gray-700 bg-gray-800/30 overflow-y-auto p-4">
              <h3 className="text-sm font-medium text-gray-300 mb-3">수정 결과</h3>
              <div className="space-y-2">
                {results.map((result, idx) => (
                  <div
                    key={idx}
                    className={`p-2 rounded text-xs ${
                      result.success ? 'bg-green-900/30 border border-green-700' : 'bg-red-900/30 border border-red-700'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {result.success
                        ? <Check className="w-3 h-3 text-green-400 mt-0.5" />
                        : <AlertTriangle className="w-3 h-3 text-red-400 mt-0.5" />
                      }
                      <p className={result.success ? 'text-green-300' : 'text-red-300'}>
                        {result.message}
                      </p>
                    </div>
                    {result.rollbackId && (
                      <button
                        onClick={() => rollback(result.rollbackId!)}
                        className="mt-2 flex items-center gap-1 text-xs text-yellow-400 hover:text-yellow-300"
                      >
                        <Undo2 className="w-3 h-3" />
                        되돌리기
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-700 bg-gray-800/50 flex items-center justify-between">
          <p className="text-xs text-gray-400">
            모든 수정은 되돌리기가 가능합니다. 수정 전 자동으로 백업됩니다.
          </p>
          {isProcessing && (
            <div className="flex items-center gap-2 text-blue-400">
              <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm">처리 중...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Helper Components
function IssueItem({
  id,
  title,
  description,
  code,
  suggestion,
  isSelected,
  onToggle,
  color
}: {
  id: string;
  title: string;
  description: string;
  code?: string;
  suggestion: string;
  isSelected: boolean;
  onToggle: () => void;
  color: string;
}) {
  return (
    <div
      className={`border rounded-lg p-3 cursor-pointer transition-all ${
        isSelected ? `${color} bg-gray-800` : 'border-gray-700 hover:border-gray-600'
      }`}
      onClick={onToggle}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggle}
          className="w-4 h-4 mt-0.5 rounded border-gray-600"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white font-mono truncate">{title}</p>
          <p className="text-xs text-gray-400 mt-1">{description}</p>
          {code && (
            <code className="block text-xs text-yellow-300 bg-gray-900 rounded p-1 mt-2 truncate">
              {code}
            </code>
          )}
          <p className="text-xs text-blue-400 mt-2">💡 {suggestion}</p>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-500">
      <Check className="w-12 h-12 mb-3 text-green-500" />
      <p className="text-sm">{message}</p>
    </div>
  );
}
