/**
 * IssueResolverPanel - 안전한 이슈 자동 수정 패널
 *
 * 수정 프로세스:
 * 1. 분석 (Dry-run) - 수정 대상 미리보기
 * 2. 선택 - 수정할 이슈 개별 선택
 * 3. 검증 - 수정 전 영향 분석
 * 4. 실행 - 실제 수정 적용
 * 5. 롤백 - 문제 발생 시 되돌리기
 */

import { memo, useState, useCallback } from 'react';
import {
  Shield, AlertTriangle, CheckCircle, XCircle, Play, Eye,
  Undo2, FileX, Copy, Code, RefreshCw, ChevronDown, ChevronRight,
  Lock, Unlock, Trash2, Archive, FolderInput, Settings2
} from 'lucide-react';

// Types
interface OrphanFile {
  path: string;
  reason?: string;
  reasonKo: string;
  suggestion?: string;
  suggestionKo: string;
}

interface DuplicateGroup {
  files: string[];
  similarity: number;
  type?: 'exact' | 'similar' | 'pattern';
  suggestion?: string;
  suggestionKo: string;
}

interface MockDataLocation {
  path: string;
  line: number;
  pattern: string;
  content: string;
  suggestion?: string;
  suggestionKo: string;
}

interface FixPreview {
  dryRun: boolean;
  message: string;
  messageKo: string;
  preview: {
    orphans: string[];
    orphansTotal: number;
    orphansToFix: number;
    duplicates: string[][];
    duplicatesTotal: number;
    duplicatesToFix: number;
    mockDataTotal: number;
    mockDataToFix: number;
  };
  warning?: string;
}

interface FixResult {
  success: boolean;
  sessionRollbackId: string;
  fixedCount: number;
  summary: {
    orphansFixed: number;
    orphansTotal: number;
    duplicatesFixed: number;
    duplicatesTotal: number;
    mockDataFixed: number;
    mockDataTotal: number;
  };
  remaining?: {
    count: number;
    message: string;
    messageKo: string;
  };
}

interface IssueResolverPanelProps {
  orphans: OrphanFile[];
  duplicates: DuplicateGroup[];
  mockData: MockDataLocation[];
  healthScore: number;
  onRefresh: () => void;
}

type FixStep = 'idle' | 'preview' | 'select' | 'verify' | 'executing' | 'completed' | 'error';
type OrphanAction = 'archive' | 'delete';
type DuplicateAction = 'extract' | 'merge';
type MockDataAction = 'env' | 'config' | 'skip';

export const IssueResolverPanel = memo(function IssueResolverPanel({
  orphans,
  duplicates,
  mockData,
  healthScore,
  onRefresh
}: IssueResolverPanelProps) {
  // State
  const [step, setStep] = useState<FixStep>('idle');
  const [preview, setPreview] = useState<FixPreview | null>(null);
  const [result, setResult] = useState<FixResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['orphans']));

  // Selection state
  const [selectedOrphans, setSelectedOrphans] = useState<Set<string>>(new Set());
  const [selectedDuplicates, setSelectedDuplicates] = useState<Set<number>>(new Set());
  const [selectedMockData, setSelectedMockData] = useState<Set<string>>(new Set());

  // Fix options
  const [orphanAction, setOrphanAction] = useState<OrphanAction>('archive');
  const [duplicateAction, setDuplicateAction] = useState<DuplicateAction>('extract');
  const [mockDataAction, setMockDataAction] = useState<MockDataAction>('skip');
  const [maxItems, setMaxItems] = useState(5);

  // Toggle section
  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  };

  // Toggle selection
  const toggleOrphan = (path: string) => {
    setSelectedOrphans(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleDuplicate = (idx: number) => {
    setSelectedDuplicates(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleMockData = (key: string) => {
    setSelectedMockData(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Select all / none
  const selectAllOrphans = () => {
    if (selectedOrphans.size === orphans.length) {
      setSelectedOrphans(new Set());
    } else {
      setSelectedOrphans(new Set(orphans.map(o => o.path)));
    }
  };

  // Fetch preview (dry-run)
  const fetchPreview = useCallback(async () => {
    setStep('preview');
    setError(null);

    try {
      const response = await fetch('/api/analyzer/fix/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dryRun: true,
          maxOrphans: maxItems,
          maxDuplicates: maxItems,
          maxMockData: maxItems * 2,
          orphanAction,
          duplicateAction,
          mockDataAction
        })
      });

      if (!response.ok) throw new Error('Preview failed');

      const data = await response.json();
      setPreview(data);
      setStep('select');

      // Auto-select items from preview
      if (data.preview?.orphans) {
        setSelectedOrphans(new Set(data.preview.orphans));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
      setStep('error');
    }
  }, [maxItems, orphanAction, duplicateAction, mockDataAction]);

  // Verify before fix
  const verifyFix = useCallback(() => {
    if (selectedOrphans.size === 0 && selectedDuplicates.size === 0 && selectedMockData.size === 0) {
      setError('수정할 항목을 선택하세요');
      return;
    }
    setStep('verify');
  }, [selectedOrphans, selectedDuplicates, selectedMockData]);

  // Execute fix
  const executeFix = useCallback(async () => {
    setStep('executing');
    setError(null);

    try {
      const response = await fetch('/api/analyzer/fix/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dryRun: false,
          maxOrphans: selectedOrphans.size || maxItems,
          maxDuplicates: selectedDuplicates.size || maxItems,
          maxMockData: selectedMockData.size || maxItems * 2,
          orphanAction,
          duplicateAction,
          mockDataAction,
          confirmationToken: 'I_UNDERSTAND_THE_RISKS'
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.messageKo || errData.message || 'Fix failed');
      }

      const data = await response.json();
      setResult(data);
      setStep('completed');

      // Refresh parent data
      setTimeout(onRefresh, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fix failed');
      setStep('error');
    }
  }, [selectedOrphans, selectedDuplicates, selectedMockData, maxItems, orphanAction, duplicateAction, mockDataAction, onRefresh]);

  // Rollback
  const executeRollback = useCallback(async () => {
    if (!result?.sessionRollbackId) return;

    try {
      const response = await fetch('/api/analyzer/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollbackId: result.sessionRollbackId })
      });

      if (response.ok) {
        setResult(null);
        setStep('idle');
        onRefresh();
      }
    } catch (err) {
      setError('Rollback failed');
    }
  }, [result, onRefresh]);

  // Reset
  const reset = () => {
    setStep('idle');
    setPreview(null);
    setResult(null);
    setError(null);
    setSelectedOrphans(new Set());
    setSelectedDuplicates(new Set());
    setSelectedMockData(new Set());
  };

  // Total issues
  const totalIssues = orphans.length + duplicates.length + mockData.length;
  const selectedCount = selectedOrphans.size + selectedDuplicates.size + selectedMockData.size;

  return (
    <div className="h-full flex flex-col bg-card/50 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">이슈 자동 수정</h2>
          </div>
          <div className={`text-xs px-2 py-1 rounded ${
            healthScore >= 80 ? 'bg-green-500/20 text-green-400' :
            healthScore >= 60 ? 'bg-yellow-500/20 text-yellow-400' :
            'bg-red-500/20 text-red-400'
          }`}>
            건강 점수: {healthScore}%
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mt-3">
          {['preview', 'select', 'verify', 'executing', 'completed'].map((s, idx) => (
            <div key={s} className="flex items-center">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                step === s ? 'bg-blue-600 text-white' :
                ['preview', 'select', 'verify', 'executing', 'completed'].indexOf(step) > idx ? 'bg-green-600 text-white' :
                'bg-gray-700 text-gray-400'
              }`}>
                {idx + 1}
              </div>
              {idx < 4 && <div className={`w-8 h-0.5 ${
                ['preview', 'select', 'verify', 'executing', 'completed'].indexOf(step) > idx ? 'bg-green-600' : 'bg-gray-700'
              }`} />}
            </div>
          ))}
          <span className="text-xs text-gray-400 ml-2">
            {step === 'idle' && '시작 대기'}
            {step === 'preview' && '미리보기 중...'}
            {step === 'select' && '항목 선택'}
            {step === 'verify' && '검증 확인'}
            {step === 'executing' && '수정 중...'}
            {step === 'completed' && '완료'}
            {step === 'error' && '오류 발생'}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Error display */}
        {error && (
          <div className="bg-red-900/30 border border-red-800 rounded-lg p-3 flex items-start gap-2">
            <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <div>
              <p className="text-sm text-red-400 font-medium">오류 발생</p>
              <p className="text-xs text-red-300">{error}</p>
            </div>
          </div>
        )}

        {/* Completed result */}
        {step === 'completed' && result && (
          <div className="bg-green-900/30 border border-green-800 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle className="w-5 h-5 text-green-400" />
              <span className="text-green-400 font-medium">수정 완료!</span>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-green-400">{result.summary.orphansFixed}</p>
                <p className="text-xs text-gray-400">고아 파일 수정</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-yellow-400">{result.summary.duplicatesFixed}</p>
                <p className="text-xs text-gray-400">중복 수정</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-400">{result.summary.mockDataFixed}</p>
                <p className="text-xs text-gray-400">Mock 데이터 수정</p>
              </div>
            </div>
            {result.remaining && (
              <p className="text-xs text-yellow-400 mt-3 text-center">
                {result.remaining.messageKo}
              </p>
            )}
            <div className="flex gap-2 mt-4">
              <button
                onClick={executeRollback}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-orange-600 hover:bg-orange-700 rounded-lg text-sm"
              >
                <Undo2 className="w-4 h-4" />
                되돌리기
              </button>
              <button
                onClick={reset}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                새로 시작
              </button>
            </div>
          </div>
        )}

        {/* Verify step */}
        {step === 'verify' && (
          <div className="bg-yellow-900/30 border border-yellow-800 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-yellow-400" />
              <span className="text-yellow-400 font-medium">수정 전 확인</span>
            </div>
            <div className="space-y-2 text-sm">
              <p className="text-gray-300">다음 항목이 수정됩니다:</p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                {selectedOrphans.size > 0 && (
                  <li>고아 파일 {selectedOrphans.size}개 → {orphanAction === 'archive' ? '아카이브' : '삭제'}</li>
                )}
                {selectedDuplicates.size > 0 && (
                  <li>중복 그룹 {selectedDuplicates.size}개 → {duplicateAction === 'extract' ? '공유 모듈로 추출' : '병합'}</li>
                )}
                {selectedMockData.size > 0 && (
                  <li>Mock 데이터 {selectedMockData.size}개 → {mockDataAction === 'env' ? '환경변수로 변환' : '설정 파일로 이동'}</li>
                )}
              </ul>
              <p className="text-yellow-300 text-xs mt-2">
                ⚠️ 수정 후에도 "되돌리기"로 복구할 수 있습니다.
              </p>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setStep('select')}
                className="flex-1 px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg text-sm"
              >
                뒤로
              </button>
              <button
                onClick={executeFix}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium"
              >
                <Play className="w-4 h-4" />
                수정 실행
              </button>
            </div>
          </div>
        )}

        {/* Idle state - show options */}
        {(step === 'idle' || step === 'select') && (
          <>
            {/* Options */}
            <div className="bg-gray-700/50 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-3">
                <Settings2 className="w-4 h-4 text-gray-400" />
                <span className="text-sm text-gray-300">수정 옵션</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-gray-400 block mb-1">고아 파일 처리</label>
                  <select
                    value={orphanAction}
                    onChange={(e) => setOrphanAction(e.target.value as OrphanAction)}
                    className="w-full bg-card border border-border rounded px-2 py-1.5 text-white"
                  >
                    <option value="archive">아카이브 (안전)</option>
                    <option value="delete">삭제</option>
                  </select>
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">최대 수정 개수</label>
                  <select
                    value={maxItems}
                    onChange={(e) => setMaxItems(Number(e.target.value))}
                    className="w-full bg-card border border-border rounded px-2 py-1.5 text-white"
                  >
                    <option value={3}>3개씩</option>
                    <option value={5}>5개씩</option>
                    <option value={10}>10개씩</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Orphans section */}
            <div className="border border-border rounded-lg overflow-hidden">
              <button
                onClick={() => toggleSection('orphans')}
                className="w-full flex items-center justify-between px-3 py-2 bg-gray-700/50 hover:bg-gray-700"
              >
                <div className="flex items-center gap-2">
                  {expandedSections.has('orphans') ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  <FileX className="w-4 h-4 text-red-400" />
                  <span className="text-sm text-white">고아 파일</span>
                  <span className="text-xs bg-red-500/20 text-red-400 px-1.5 rounded">{orphans.length}</span>
                </div>
                {step === 'select' && (
                  <button
                    onClick={(e) => { e.stopPropagation(); selectAllOrphans(); }}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    {selectedOrphans.size === orphans.length ? '선택 해제' : '전체 선택'}
                  </button>
                )}
              </button>
              {expandedSections.has('orphans') && (
                <div className="p-2 space-y-1 max-h-48 overflow-auto">
                  {orphans.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-2">고아 파일이 없습니다</p>
                  ) : (
                    orphans.map((orphan, idx) => (
                      <div
                        key={idx}
                        onClick={() => step === 'select' && toggleOrphan(orphan.path)}
                        className={`flex items-start gap-2 p-2 rounded text-xs cursor-pointer ${
                          selectedOrphans.has(orphan.path) ? 'bg-red-900/40 border border-red-700' : 'bg-card/50 hover:bg-card'
                        }`}
                      >
                        {step === 'select' && (
                          <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center ${
                            selectedOrphans.has(orphan.path) ? 'bg-red-500 border-red-500' : 'border-border'
                          }`}>
                            {selectedOrphans.has(orphan.path) && <CheckCircle className="w-3 h-3 text-white" />}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-white truncate">{orphan.path}</p>
                          <p className="text-gray-500 truncate">{orphan.reasonKo}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Duplicates section */}
            <div className="border border-border rounded-lg overflow-hidden">
              <button
                onClick={() => toggleSection('duplicates')}
                className="w-full flex items-center justify-between px-3 py-2 bg-gray-700/50 hover:bg-gray-700"
              >
                <div className="flex items-center gap-2">
                  {expandedSections.has('duplicates') ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  <Copy className="w-4 h-4 text-yellow-400" />
                  <span className="text-sm text-white">중복 코드</span>
                  <span className="text-xs bg-yellow-500/20 text-yellow-400 px-1.5 rounded">{duplicates.length}</span>
                </div>
              </button>
              {expandedSections.has('duplicates') && (
                <div className="p-2 space-y-1 max-h-48 overflow-auto">
                  {duplicates.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-2">중복 코드가 없습니다</p>
                  ) : (
                    duplicates.map((dup, idx) => (
                      <div
                        key={idx}
                        onClick={() => step === 'select' && toggleDuplicate(idx)}
                        className={`p-2 rounded text-xs cursor-pointer ${
                          selectedDuplicates.has(idx) ? 'bg-yellow-900/40 border border-yellow-700' : 'bg-card/50 hover:bg-card'
                        }`}
                      >
                        <p className="text-white">{dup.files.length}개 파일 ({dup.similarity}% 유사)</p>
                        <p className="text-gray-500 truncate">{dup.files.join(', ')}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Mock Data section */}
            <div className="border border-border rounded-lg overflow-hidden">
              <button
                onClick={() => toggleSection('mockData')}
                className="w-full flex items-center justify-between px-3 py-2 bg-gray-700/50 hover:bg-gray-700"
              >
                <div className="flex items-center gap-2">
                  {expandedSections.has('mockData') ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  <Code className="w-4 h-4 text-blue-400" />
                  <span className="text-sm text-white">Mock 데이터</span>
                  <span className="text-xs bg-blue-500/20 text-blue-400 px-1.5 rounded">{mockData.length}</span>
                </div>
              </button>
              {expandedSections.has('mockData') && (
                <div className="p-2 space-y-1 max-h-48 overflow-auto">
                  {mockData.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-2">Mock 데이터가 없습니다</p>
                  ) : (
                    mockData.slice(0, 20).map((mock, idx) => {
                      const key = `${mock.path}:${mock.line}`;
                      return (
                        <div
                          key={idx}
                          onClick={() => step === 'select' && toggleMockData(key)}
                          className={`p-2 rounded text-xs cursor-pointer ${
                            selectedMockData.has(key) ? 'bg-blue-900/40 border border-blue-700' : 'bg-card/50 hover:bg-card'
                          }`}
                        >
                          <p className="text-white truncate">{mock.path}:{mock.line}</p>
                          <code className="text-yellow-300 block truncate">{mock.content}</code>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Loading state */}
        {(step === 'preview' || step === 'executing') && (
          <div className="flex flex-col items-center justify-center py-8">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-gray-400">
              {step === 'preview' ? '미리보기 생성 중...' : '수정 적용 중...'}
            </p>
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="flex-shrink-0 px-4 py-3 bg-card border-t border-border">
        <div className="flex items-center justify-between">
          <div className="text-xs text-gray-400">
            {totalIssues > 0 ? (
              <>총 {totalIssues}개 이슈 {selectedCount > 0 && `(${selectedCount}개 선택됨)`}</>
            ) : (
              '이슈 없음'
            )}
          </div>
          <div className="flex gap-2">
            {step === 'idle' && totalIssues > 0 && (
              <button
                onClick={fetchPreview}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium"
              >
                <Eye className="w-4 h-4" />
                미리보기
              </button>
            )}
            {step === 'select' && (
              <>
                <button
                  onClick={reset}
                  className="px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg text-sm"
                >
                  취소
                </button>
                <button
                  onClick={verifyFix}
                  disabled={selectedCount === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg text-sm font-medium"
                >
                  <Shield className="w-4 h-4" />
                  검증 ({selectedCount}개)
                </button>
              </>
            )}
            {step === 'error' && (
              <button
                onClick={reset}
                className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                다시 시도
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default IssueResolverPanel;
