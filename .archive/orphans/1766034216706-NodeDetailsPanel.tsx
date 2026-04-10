/**
 * NodeDetailsPanel - 노드 상세 정보 및 한글 설명 패널
 */

import { memo, useState, useEffect } from 'react';
import { X, FileCode, Folder, Box, Database, Server, Cpu, ExternalLink, Copy, Check } from 'lucide-react';

interface AnalyzerNode {
  id: string;
  type: 'file' | 'directory' | 'class' | 'function' | 'service' | 'database' | 'worker';
  label: string;
  path?: string;
  description?: string;
  descriptionKo?: string;
  metadata?: Record<string, any>;
}

interface NodeDetailsPanelProps {
  node: AnalyzerNode | null;
  onClose: () => void;
}

// Korean descriptions for common patterns
const PATTERN_DESCRIPTIONS: Record<string, { title: string; description: string }> = {
  // React patterns
  'use': { title: '커스텀 훅', description: '상태 관리나 부수 효과를 캡슐화하는 React 커스텀 훅입니다.' },
  'Context': { title: '컨텍스트', description: 'React Context API를 사용한 전역 상태 관리 파일입니다.' },
  'Provider': { title: '프로바이더', description: '하위 컴포넌트에 값을 제공하는 Context Provider입니다.' },
  'Page': { title: '페이지 컴포넌트', description: '라우트에 매핑되는 페이지 레벨 컴포넌트입니다.' },
  'Layout': { title: '레이아웃', description: '페이지의 공통 레이아웃 구조를 정의합니다.' },
  'Modal': { title: '모달', description: '오버레이로 표시되는 대화 상자 컴포넌트입니다.' },
  'Panel': { title: '패널', description: '정보를 그룹화하여 표시하는 패널 컴포넌트입니다.' },
  'Button': { title: '버튼', description: '사용자 상호작용을 위한 버튼 컴포넌트입니다.' },
  'Form': { title: '폼', description: '사용자 입력을 처리하는 폼 컴포넌트입니다.' },
  'List': { title: '목록', description: '아이템 목록을 렌더링하는 컴포넌트입니다.' },
  'Card': { title: '카드', description: '콘텐츠를 카드 형태로 표시하는 컴포넌트입니다.' },
  'Table': { title: '테이블', description: '데이터를 표 형태로 표시하는 컴포넌트입니다.' },

  // File types
  '.tsx': { title: 'React 컴포넌트', description: 'TypeScript로 작성된 React 컴포넌트 파일입니다.' },
  '.ts': { title: 'TypeScript', description: '순수 TypeScript 로직 파일입니다.' },
  '.css': { title: '스타일시트', description: 'CSS 스타일 정의 파일입니다.' },
  '.json': { title: 'JSON 설정', description: 'JSON 형식의 설정 또는 데이터 파일입니다.' },
  '.md': { title: '마크다운', description: '문서 또는 README 파일입니다.' },

  // Folder patterns
  'components': { title: '컴포넌트 폴더', description: '재사용 가능한 UI 컴포넌트들이 위치합니다.' },
  'pages': { title: '페이지 폴더', description: '라우트별 페이지 컴포넌트들이 위치합니다.' },
  'lib': { title: '라이브러리 폴더', description: '유틸리티 함수와 공통 로직이 위치합니다.' },
  'hooks': { title: '훅 폴더', description: '커스텀 React 훅들이 위치합니다.' },
  'types': { title: '타입 폴더', description: 'TypeScript 타입 정의 파일들이 위치합니다.' },
  'context': { title: '컨텍스트 폴더', description: 'React Context 관련 파일들이 위치합니다.' },
  'stores': { title: '스토어 폴더', description: '상태 관리 스토어 파일들이 위치합니다.' },
  'utils': { title: '유틸리티 폴더', description: '헬퍼 함수들이 위치합니다.' },
  'api': { title: 'API 폴더', description: 'API 호출 관련 파일들이 위치합니다.' },
  'assets': { title: '에셋 폴더', description: '이미지, 폰트 등 정적 리소스가 위치합니다.' },
};

// Generate Korean description based on node info
function generateKoreanDescription(node: AnalyzerNode): { title: string; description: string } {
  const name = node.label;
  const path = node.path || '';

  // Check patterns in name
  for (const [pattern, desc] of Object.entries(PATTERN_DESCRIPTIONS)) {
    if (name.includes(pattern) || path.includes(pattern)) {
      return desc;
    }
  }

  // Check file extension
  const ext = path.split('.').pop();
  if (ext && PATTERN_DESCRIPTIONS[`.${ext}`]) {
    return PATTERN_DESCRIPTIONS[`.${ext}`];
  }

  // Default descriptions by type
  const typeDescriptions: Record<string, { title: string; description: string }> = {
    file: { title: '파일', description: '프로젝트 파일입니다.' },
    directory: { title: '폴더', description: '파일들을 포함하는 디렉토리입니다.' },
    class: { title: '클래스', description: '객체 지향 프로그래밍의 클래스 정의입니다.' },
    function: { title: '함수', description: '특정 기능을 수행하는 함수입니다.' },
    service: { title: '서비스', description: '백엔드 서비스 또는 API 엔드포인트입니다.' },
    database: { title: '데이터베이스', description: '데이터 저장소 연결입니다.' },
    worker: { title: '워커', description: '백그라운드 작업을 처리하는 워커입니다.' },
  };

  return typeDescriptions[node.type] || { title: '항목', description: '프로젝트 구성 요소입니다.' };
}

const TYPE_ICONS: Record<string, typeof FileCode> = {
  file: FileCode,
  directory: Folder,
  class: Box,
  function: Box,
  service: Server,
  database: Database,
  worker: Cpu,
};

export const NodeDetailsPanel = memo(function NodeDetailsPanel({
  node,
  onClose
}: NodeDetailsPanelProps) {
  const [copied, setCopied] = useState(false);
  const [codePreview, setCodePreview] = useState<string | null>(null);

  // Fetch code preview for files
  useEffect(() => {
    if (node?.type === 'file' && node.path) {
      fetch(`/api/file-tree/read?path=${encodeURIComponent(node.path)}`)
        .then(res => res.ok ? res.text() : null)
        .then(content => setCodePreview(content?.slice(0, 1000) || null))
        .catch(() => setCodePreview(null));
    } else {
      setCodePreview(null);
    }
  }, [node]);

  // Copy path to clipboard
  const handleCopyPath = () => {
    if (node?.path) {
      navigator.clipboard.writeText(node.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!node) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-shrink-0 px-3 py-2 border-b border-gray-700">
          <h2 className="text-sm font-medium text-gray-300">노드 상세</h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
          노드를 선택하면 상세 정보가 표시됩니다
        </div>
      </div>
    );
  }

  const Icon = TYPE_ICONS[node.type] || FileCode;
  const koreanInfo = node.descriptionKo
    ? { title: node.label, description: node.descriptionKo }
    : generateKoreanDescription(node);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 px-3 py-2 border-b border-gray-700 flex items-center justify-between">
        <h2 className="text-sm font-medium text-gray-300">노드 상세</h2>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-700 rounded"
        >
          <X className="w-4 h-4 text-gray-400" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-3 space-y-4">
        {/* Node Info */}
        <div className="flex items-start gap-3">
          <div className={`
            p-2 rounded-lg
            ${node.type === 'directory' ? 'bg-yellow-500/20 text-yellow-400' :
              node.type === 'class' ? 'bg-blue-500/20 text-blue-400' :
              node.type === 'service' ? 'bg-green-500/20 text-green-400' :
              'bg-purple-500/20 text-purple-400'}
          `}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-white truncate">{node.label}</h3>
            <p className="text-xs text-gray-400 truncate">{koreanInfo.title}</p>
          </div>
        </div>

        {/* Path */}
        {node.path && (
          <div className="bg-gray-800 rounded-lg p-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-400">경로</span>
              <button
                onClick={handleCopyPath}
                className="p-1 hover:bg-gray-700 rounded"
              >
                {copied ? (
                  <Check className="w-3 h-3 text-green-400" />
                ) : (
                  <Copy className="w-3 h-3 text-gray-400" />
                )}
              </button>
            </div>
            <code className="text-xs text-blue-400 break-all">{node.path}</code>
          </div>
        )}

        {/* Korean Description */}
        <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-3">
          <h4 className="text-sm font-medium text-blue-400 mb-2">한글 설명</h4>
          <p className="text-sm text-gray-300">{koreanInfo.description}</p>
        </div>

        {/* Metadata */}
        {node.metadata && Object.keys(node.metadata).length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-gray-400 uppercase">메타데이터</h4>
            <div className="bg-gray-800 rounded-lg p-2 space-y-1">
              {Object.entries(node.metadata).map(([key, value]) => (
                <div key={key} className="flex justify-between text-xs">
                  <span className="text-gray-400">{key}</span>
                  <span className="text-white">
                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Code Preview */}
        {codePreview && (
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-gray-400 uppercase">코드 미리보기</h4>
            <pre className="bg-gray-800 rounded-lg p-2 text-xs text-gray-300 overflow-auto max-h-48 font-mono">
              {codePreview}
              {codePreview.length >= 1000 && <span className="text-gray-500">...</span>}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
});
