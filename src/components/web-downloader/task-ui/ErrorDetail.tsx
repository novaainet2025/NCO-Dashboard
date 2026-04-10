/**
 * ErrorDetail Component
 * NCO Consensus P1-4: 실패 상세 정보 (P0 에러 분류 연동)
 */

import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  XCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  CheckCircle,
  RotateCcw,
  ExternalLink
} from 'lucide-react';

export type ErrorCategory = 'transient' | 'permanent' | 'unknown';

interface ClassifiedError {
  category: ErrorCategory;
  code: string;
  message: string;
  retryable: boolean;
  suggestedAction: string;
  timestamp: string;
  url?: string;
  statusCode?: number;
}

interface ErrorDetailProps {
  /** 에러 메시지 (기본) */
  error?: string;
  /** 분류된 에러 정보 (P0 연동) */
  classifiedError?: ClassifiedError;
  /** 재시도 횟수 */
  retryCount?: number;
  /** 최대 재시도 횟수 */
  maxRetries?: number;
  /** 재시도 핸들러 */
  onRetry?: () => void;
  /** 표시 모드 */
  mode?: 'inline' | 'card' | 'modal';
  /** 확장 가능 여부 */
  expandable?: boolean;
  className?: string;
}

const CATEGORY_CONFIG: Record<ErrorCategory, {
  icon: React.ElementType;
  label: string;
  labelKo: string;
  color: string;
  bgColor: string;
  borderColor: string;
}> = {
  transient: {
    icon: AlertTriangle,
    label: 'Transient Error',
    labelKo: '일시적 오류',
    color: 'text-yellow-600 dark:text-yellow-400',
    bgColor: 'bg-yellow-50 dark:bg-yellow-900/20',
    borderColor: 'border-yellow-200 dark:border-yellow-800',
  },
  permanent: {
    icon: XCircle,
    label: 'Permanent Error',
    labelKo: '영구적 오류',
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-50 dark:bg-red-900/20',
    borderColor: 'border-red-200 dark:border-red-800',
  },
  unknown: {
    icon: HelpCircle,
    label: 'Unknown Error',
    labelKo: '원인 불명',
    color: 'text-gray-600 dark:text-gray-400',
    bgColor: 'bg-gray-50 dark:bg-gray-900/20',
    borderColor: 'border-gray-200 dark:border-gray-800',
  },
};

// 에러 코드에서 사용자 친화적 메시지 생성
function getHumanReadableMessage(code: string, message: string): string {
  const codeMessages: Record<string, string> = {
    'HTTP_400': '잘못된 요청입니다. URL을 확인해주세요.',
    'HTTP_401': '인증이 필요합니다. 로그인이 필요할 수 있습니다.',
    'HTTP_403': '접근이 거부되었습니다. 권한을 확인해주세요.',
    'HTTP_404': '페이지를 찾을 수 없습니다. URL이 올바른지 확인해주세요.',
    'HTTP_408': '요청 시간이 초과되었습니다. 네트워크 상태를 확인해주세요.',
    'HTTP_429': '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
    'HTTP_500': '서버에 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
    'HTTP_502': '게이트웨이 오류입니다. 잠시 후 다시 시도해주세요.',
    'HTTP_503': '서비스를 사용할 수 없습니다. 잠시 후 다시 시도해주세요.',
    'HTTP_504': '게이트웨이 시간 초과입니다. 잠시 후 다시 시도해주세요.',
    'NETWORK_ERROR': '네트워크 연결 오류입니다. 인터넷 연결을 확인해주세요.',
    'UNKNOWN_ERROR': '알 수 없는 오류가 발생했습니다.',
  };

  return codeMessages[code] || message;
}

export function ErrorDetail({
  error,
  classifiedError,
  retryCount,
  maxRetries,
  onRetry,
  mode = 'inline',
  expandable = true,
  className = '',
}: ErrorDetailProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  // 분류된 에러 또는 기본 에러에서 정보 추출
  const category: ErrorCategory = classifiedError?.category || 'unknown';
  const code = classifiedError?.code || 'UNKNOWN_ERROR';
  const message = classifiedError?.message || error || 'Unknown error';
  const retryable = classifiedError?.retryable ?? true;
  const suggestedAction = classifiedError?.suggestedAction || 'Please try again later';
  const timestamp = classifiedError?.timestamp || new Date().toISOString();
  const url = classifiedError?.url;
  const statusCode = classifiedError?.statusCode;

  const config = CATEGORY_CONFIG[category];
  const Icon = config.icon;
  const humanMessage = getHumanReadableMessage(code, message);

  // 에러 정보 복사
  const copyErrorInfo = async () => {
    const errorInfo = `
Error: ${code}
Category: ${category}
Message: ${message}
URL: ${url || 'N/A'}
Status Code: ${statusCode || 'N/A'}
Timestamp: ${timestamp}
Suggested Action: ${suggestedAction}
    `.trim();

    await navigator.clipboard.writeText(errorInfo);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 인라인 모드
  if (mode === 'inline') {
    return (
      <div className={`flex items-center gap-2 text-sm ${config.color} ${className}`}>
        <Icon className="w-4 h-4 flex-shrink-0" />
        <span className="truncate" title={message}>
          {humanMessage}
        </span>
        {retryable && onRetry && (
          <button
            onClick={onRetry}
            className="flex items-center gap-1 text-blue-500 hover:text-blue-600"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="text-xs">재시도</span>
          </button>
        )}
      </div>
    );
  }

  // 카드 모드
  return (
    <div
      className={`
        rounded-lg border ${config.borderColor} ${config.bgColor}
        ${className}
      `}
    >
      {/* 헤더 */}
      <div
        className={`flex items-center justify-between p-3 ${expandable ? 'cursor-pointer' : ''}`}
        onClick={() => expandable && setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <Icon className={`w-5 h-5 ${config.color}`} />
          <div>
            <div className={`font-medium ${config.color}`}>
              {config.labelKo}
              {statusCode && <span className="ml-2 text-xs opacity-75">({statusCode})</span>}
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              {humanMessage}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* 재시도 횟수 */}
          {retryCount !== undefined && maxRetries !== undefined && (
            <span className="text-xs text-gray-500">
              {retryCount}/{maxRetries} 시도
            </span>
          )}

          {/* 재시도 버튼 */}
          {retryable && onRetry && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRetry();
              }}
              className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
            >
              재시도
            </button>
          )}

          {/* 확장 아이콘 */}
          {expandable && (
            expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
          )}
        </div>
      </div>

      {/* 확장된 상세 정보 */}
      {expanded && (
        <div className="border-t border-gray-200 dark:border-gray-700 p-3 space-y-2 text-sm">
          {/* 에러 코드 */}
          <div className="flex items-center justify-between">
            <span className="text-gray-500">에러 코드:</span>
            <code className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-xs">
              {code}
            </code>
          </div>

          {/* 원본 메시지 */}
          <div className="flex flex-col gap-1">
            <span className="text-gray-500">원본 메시지:</span>
            <code className="p-2 bg-gray-100 dark:bg-gray-800 rounded text-xs break-all">
              {message}
            </code>
          </div>

          {/* URL */}
          {url && (
            <div className="flex items-center justify-between">
              <span className="text-gray-500">URL:</span>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-blue-500 hover:text-blue-600 text-xs truncate max-w-[200px]"
              >
                {url}
                <ExternalLink className="w-3 h-3 flex-shrink-0" />
              </a>
            </div>
          )}

          {/* 권장 조치 */}
          <div className="flex flex-col gap-1">
            <span className="text-gray-500">권장 조치:</span>
            <div className="flex items-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-blue-700 dark:text-blue-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{suggestedAction}</span>
            </div>
          </div>

          {/* 발생 시간 */}
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>발생 시간: {new Date(timestamp).toLocaleString()}</span>
            <button
              onClick={copyErrorInfo}
              className="flex items-center gap-1 hover:text-gray-600"
              title="에러 정보 복사"
            >
              {copied ? (
                <>
                  <CheckCircle className="w-3 h-3 text-green-500" />
                  <span>복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>복사</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ErrorDetail;
