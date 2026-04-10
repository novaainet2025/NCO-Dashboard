/**
 * IssueDetectionPanel - 이슈 탐지 결과 패널
 *
 * 탐지 항목:
 * - 고아 파일 (Orphan Files)
 * - 중복 코드 (Duplicate Code)
 * - 병목 지점 (Bottlenecks)
 * - 충돌 위험 (Conflict Risks)
 * - Mock 데이터/하드코딩 (Mock Data) // TODO: Review - mock data
 */

import { memo, useState } from 'react';
import {
  FileX, Copy, AlertTriangle, AlertCircle, Code,
  ChevronRight, ChevronDown, ExternalLink
} from 'lucide-react';

interface OrphanFile {
  path: string;
  reason: string;
  reasonKo: string;
  suggestion: string;
  suggestionKo: string;
}

interface DuplicateGroup {
  files: string[];
  similarity: number;
  type: 'exact' | 'similar' | 'pattern';
  suggestion: string;
  suggestionKo: string;
}

interface BottleneckInfo {
  path: string;
  type: 'high-dependency' | 'single-point-of-failure' | 'circular';
  dependencyCount: number;
  suggestion: string;
  suggestionKo: string;
}

interface ConflictRisk {
  files: string[];
  reason: string;
  reasonKo: string;
  riskLevel: 'low' | 'medium' | 'high';
}

interface MockDataLocation { // TODO: Review - mock data
  path: string;
  line: number;
  pattern: string;
  content: string;
  suggestion: string;
  suggestionKo: string;
}

interface IssueDetectionResult {
  orphans: OrphanFile[];
  duplicates: DuplicateGroup[];
  bottlenecks: BottleneckInfo[];
  conflicts: ConflictRisk[];
  mockData: MockDataLocation[]; // TODO: Review - mock data
  healthScore: number;
}

type IssueType = 'orphans' | 'duplicates' | 'bottlenecks' | 'conflicts' | 'mockData';

interface IssueDetectionPanelProps {
  issues: IssueDetectionResult;
  onIssueClick: (issue: OrphanFile | DuplicateGroup | BottleneckInfo | ConflictRisk | MockDataLocation) => void;
}

const ISSUE_TABS: { id: IssueType; label: string; labelKo: string; icon: typeof FileX; color: string }[] = [
  { id: 'orphans', label: 'Orphans', labelKo: '고아 파일', icon: FileX, color: 'text-red-400' },
  { id: 'duplicates', label: 'Duplicates', labelKo: '중복', icon: Copy, color: 'text-yellow-400' },
  { id: 'bottlenecks', label: 'Bottlenecks', labelKo: '병목', icon: AlertTriangle, color: 'text-orange-400' },
  { id: 'conflicts', label: 'Conflicts', labelKo: '충돌', icon: AlertCircle, color: 'text-purple-400' },
  { id: 'mockData', label: 'Mock Data', labelKo: 'Mock', icon: Code, color: 'text-blue-400' },
];

export const IssueDetectionPanel = memo(function IssueDetectionPanel({
  issues,
  onIssueClick
}: IssueDetectionPanelProps) {
  const [activeTab, setActiveTab] = useState<IssueType>('orphans');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const toggleExpanded = (id: string) => {
    setExpandedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const getIssueCount = (type: IssueType): number => {
    return issues[type]?.length || 0;
  };

  const renderOrphans = () => (
    <div className="space-y-2">
      {issues.orphans.length === 0 ? (
        <div className="text-center py-4 text-gray-500 text-sm">
          고아 파일이 없습니다
        </div>
      ) : (
        issues.orphans.map((orphan, idx) => (
          <div
            key={idx}
            className="bg-red-900/20 border border-red-800/50 rounded-lg p-2 cursor-pointer hover:bg-red-900/30"
            onClick={() => onIssueClick(orphan)}
          >
            <div className="flex items-center gap-2">
              <FileX className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span className="text-sm text-white truncate flex-1">
                {orphan.path.split('/').pop()}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1 truncate">{orphan.path}</p>
            <p className="text-xs text-red-300 mt-1">{orphan.reasonKo}</p>
            <p className="text-xs text-green-400 mt-1">{orphan.suggestionKo}</p>
          </div>
        ))
      )}
    </div>
  );

  const renderDuplicates = () => (
    <div className="space-y-2">
      {issues.duplicates.length === 0 ? (
        <div className="text-center py-4 text-gray-500 text-sm">
          중복 코드가 없습니다
        </div>
      ) : (
        issues.duplicates.map((dup, idx) => {
          const id = `dup-${idx}`;
          const isExpanded = expandedItems.has(id);

          return (
            <div
              key={idx}
              className="bg-yellow-900/20 border border-yellow-800/50 rounded-lg overflow-hidden"
            >
              <div
                className="flex items-center gap-2 p-2 cursor-pointer hover:bg-yellow-900/30"
                onClick={() => toggleExpanded(id)}
              >
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-yellow-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-yellow-400" />
                )}
                <Copy className="w-4 h-4 text-yellow-400" />
                <span className="text-sm text-white flex-1">
                  {dup.files.length}개 파일 ({Math.round(dup.similarity)}% 유사)
                </span>
                <span className={`text-xs px-2 py-0.5 rounded ${
                  dup.type === 'exact' ? 'bg-red-500/20 text-red-400' :
                  dup.type === 'similar' ? 'bg-yellow-500/20 text-yellow-400' :
                  'bg-blue-500/20 text-blue-400'
                }`}>
                  {dup.type === 'exact' ? '완전 동일' :
                   dup.type === 'similar' ? '유사' : '패턴'}
                </span>
              </div>
              {isExpanded && (
                <div className="p-2 pt-0 space-y-1">
                  {dup.files.map((file, fileIdx) => (
                    <div
                      key={fileIdx}
                      className="flex items-center gap-2 text-xs text-gray-400 hover:text-white cursor-pointer"
                      onClick={() => onIssueClick(dup)}
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span className="truncate">{file}</span>
                    </div>
                  ))}
                  <p className="text-xs text-green-400 mt-2">{dup.suggestionKo}</p>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );

  const renderBottlenecks = () => (
    <div className="space-y-2">
      {issues.bottlenecks.length === 0 ? (
        <div className="text-center py-4 text-gray-500 text-sm">
          병목 지점이 없습니다
        </div>
      ) : (
        issues.bottlenecks.map((bottleneck, idx) => (
          <div
            key={idx}
            className="bg-orange-900/20 border border-orange-800/50 rounded-lg p-2 cursor-pointer hover:bg-orange-900/30"
            onClick={() => onIssueClick(bottleneck)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-400" />
                <span className="text-sm text-white truncate">
                  {bottleneck.path.split('/').pop()}
                </span>
              </div>
              <span className="text-xs bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded">
                {bottleneck.dependencyCount}개 의존
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">{bottleneck.path}</p>
            <p className="text-xs text-orange-300 mt-1">
              {bottleneck.type === 'high-dependency' ? '높은 의존성' :
               bottleneck.type === 'single-point-of-failure' ? '단일 장애 지점' :
               '순환 의존성'}
            </p>
            <p className="text-xs text-green-400 mt-1">{bottleneck.suggestionKo}</p>
          </div>
        ))
      )}
    </div>
  );

  const renderConflicts = () => (
    <div className="space-y-2">
      {issues.conflicts.length === 0 ? (
        <div className="text-center py-4 text-gray-500 text-sm">
          충돌 위험이 없습니다
        </div>
      ) : (
        issues.conflicts.map((conflict, idx) => {
          const id = `conflict-${idx}`;
          const isExpanded = expandedItems.has(id);

          return (
            <div
              key={idx}
              className={`rounded-lg overflow-hidden ${
                conflict.riskLevel === 'high' ? 'bg-red-900/20 border border-red-800/50' :
                conflict.riskLevel === 'medium' ? 'bg-yellow-900/20 border border-yellow-800/50' :
                'bg-blue-900/20 border border-blue-800/50'
              }`}
            >
              <div
                className="flex items-center gap-2 p-2 cursor-pointer hover:opacity-80"
                onClick={() => toggleExpanded(id)}
              >
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
                <AlertCircle className={`w-4 h-4 ${
                  conflict.riskLevel === 'high' ? 'text-red-400' :
                  conflict.riskLevel === 'medium' ? 'text-yellow-400' :
                  'text-blue-400'
                }`} />
                <span className="text-sm text-white flex-1 truncate">
                  {conflict.reasonKo}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded ${
                  conflict.riskLevel === 'high' ? 'bg-red-500/20 text-red-400' :
                  conflict.riskLevel === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                  'bg-blue-500/20 text-blue-400'
                }`}>
                  {conflict.riskLevel === 'high' ? '높음' :
                   conflict.riskLevel === 'medium' ? '중간' : '낮음'}
                </span>
              </div>
              {isExpanded && (
                <div className="p-2 pt-0 space-y-1">
                  {conflict.files.map((file, fileIdx) => (
                    <div
                      key={fileIdx}
                      className="flex items-center gap-2 text-xs text-gray-400 hover:text-white cursor-pointer"
                      onClick={() => onIssueClick(conflict)}
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span className="truncate">{file}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );

  const renderMockData = () => (
    <div className="space-y-2">
      {issues.mockData.length === 0 ? (
        <div className="text-center py-4 text-gray-500 text-sm">
          Mock 데이터가 없습니다
        </div>
      ) : (
        issues.mockData.map((mock, idx) => (
          <div
            key={idx}
            className="bg-blue-900/20 border border-blue-800/50 rounded-lg p-2 cursor-pointer hover:bg-blue-900/30"
            onClick={() => onIssueClick(mock)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code className="w-4 h-4 text-blue-400" />
                <span className="text-sm text-white truncate">
                  {mock.path.split('/').pop()}
                </span>
              </div>
              <span className="text-xs text-gray-400">
                Line {mock.line}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">{mock.path}</p>
            <code className="block text-xs bg-card rounded p-1 mt-1 text-yellow-300 truncate">
              {mock.content}
            </code>
            <p className="text-xs text-blue-300 mt-1">패턴: {mock.pattern}</p>
            <p className="text-xs text-green-400 mt-1">{mock.suggestionKo}</p>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 px-3 py-2 border-b border-border">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-gray-300">이슈 탐지</h2>
          <div className={`text-xs px-2 py-0.5 rounded ${
            issues.healthScore >= 80 ? 'bg-green-500/20 text-green-400' :
            issues.healthScore >= 60 ? 'bg-yellow-500/20 text-yellow-400' :
            'bg-red-500/20 text-red-400'
          }`}>
            건강 점수: {issues.healthScore}%
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex-shrink-0 flex overflow-x-auto border-b border-border">
        {ISSUE_TABS.map(tab => {
          const count = getIssueCount(tab.id);
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center gap-1 px-3 py-2 text-xs font-medium whitespace-nowrap
                border-b-2 transition-colors
                ${activeTab === tab.id
                  ? `${tab.color} border-current`
                  : 'text-gray-400 border-transparent hover:text-white'
                }
              `}
            >
              <Icon className="w-3 h-3" />
              <span>{tab.labelKo}</span>
              {count > 0 && (
                <span className={`
                  px-1.5 py-0.5 rounded-full text-xs
                  ${activeTab === tab.id ? 'bg-white/20' : 'bg-gray-700'}
                `}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-3">
        {activeTab === 'orphans' && renderOrphans()}
        {activeTab === 'duplicates' && renderDuplicates()}
        {activeTab === 'bottlenecks' && renderBottlenecks()}
        {activeTab === 'conflicts' && renderConflicts()}
        {activeTab === 'mockData' && renderMockData()}
      </div>
    </div>
  );
});
