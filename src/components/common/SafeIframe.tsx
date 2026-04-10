/**
 * SafeIframe Component (Enhanced v2.0)
 *
 * 서버 도달 가능 여부를 확인한 후에만 iframe을 렌더링하여
 * "localhost에서 연결을 거부했습니다" 오류를 방지합니다.
 *
 * 개선사항 (v2.0):
 * - NCO Service Registry 통합으로 자동 서비스 감지
 * - 서비스별 맞춤 에러 메시지 및 시작 명령어 표시
 * - ErrorBoundary 통합으로 iframe 내부 오류 처리
 * - 개발 서버 포트 자동 감지
 *
 * @example
 * <SafeIframe
 *   src="http://localhost:6260"
 *   title="NCO Dashboard"
 *   className="w-full h-full"
 * />
 */

import React, { forwardRef, memo, useImperativeHandle, useRef, useMemo, Component, ReactNode, useState } from 'react';
import {
  RefreshCw,
  AlertCircle,
  Wifi,
  WifiOff,
  ExternalLink,
  Server,
  Workflow,
  Database,
  LayoutDashboard,
  Terminal,
  Copy,
  Check,
} from 'lucide-react';
import { useSafeIframe, UseSafeIframeOptions } from '@/hooks/useSafeIframe';
import {
  getServiceByUrl,
  getServiceErrorMessage,
  getServiceStartCommand,
  isDevServerPort,
} from '@/lib/nco-service-registry';

// Icon mapping for service icons
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Server,
  Workflow,
  Database,
  LayoutDashboard,
  Wifi,
  Terminal,
};

export interface SafeIframeProps
  extends Omit<React.IframeHTMLAttributes<HTMLIFrameElement>, 'src'> {
  /** iframe URL */
  src: string | null;
  /** 서버 체크 활성화 여부 (기본: true) */
  checkEnabled?: boolean;
  /** 최대 재시도 횟수 */
  maxRetries?: number;
  /** 초기 재시도 간격 ms */
  initialRetryDelay?: number;
  /** 헬스체크 경로 */
  healthCheckPath?: string;
  /** 타임아웃 ms */
  timeout?: number;
  /** 로딩 중 표시 텍스트 */
  loadingText?: string;
  /** 에러 제목 (자동 감지 우선) */
  errorTitle?: string;
  /** 에러 설명 (자동 감지 우선) */
  errorDescription?: string;
  /** 재시도 버튼 텍스트 */
  retryButtonText?: string;
  /** 새 탭에서 열기 버튼 표시 */
  showOpenInNewTab?: boolean;
  /** 새 탭에서 열기 버튼 텍스트 */
  openInNewTabText?: string;
  /** 시작 명령어 표시 여부 (기본: true) */
  showStartCommand?: boolean;
  /** 커스텀 로딩 컴포넌트 */
  loadingComponent?: React.ReactNode;
  /** 커스텀 에러 컴포넌트 */
  errorComponent?: React.ReactNode;
  /** 연결 성공 시 콜백 */
  onReachable?: () => void;
  /** 연결 실패 시 콜백 */
  onUnreachable?: (error: string) => void;
  /** iframe 로드 완료 시 콜백 */
  onLoad?: (event: React.SyntheticEvent<HTMLIFrameElement>) => void;
  /** iframe 에러 시 콜백 */
  onError?: (event: React.SyntheticEvent<HTMLIFrameElement>) => void;
  /** 신뢰된 URL 패턴 (체크 스킵) */
  trustedPatterns?: RegExp[];
  /** WebContainer URL 자동 신뢰 (기본: true) */
  trustWebContainerUrls?: boolean;
  /** 서비스 유형 강제 지정 */
  serviceType?: 'nco-api' | 'dashboard' | 'dev-server' | 'custom';
}

export interface SafeIframeRef {
  /** iframe 엘리먼트 */
  iframe: HTMLIFrameElement | null;
  /** 수동 재시도 */
  retry: () => void;
  /** 상태 리셋 */
  reset: () => void;
  /** iframe 새로고침 */
  refresh: () => void;
}

/**
 * ErrorBoundary for iframe content errors
 */
interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class IframeErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * 기본 로딩 컴포넌트
 */
function DefaultLoadingState({
  text,
  retryCount,
  maxRetries,
  serviceName,
}: {
  text: string;
  retryCount: number;
  maxRetries: number;
  serviceName?: string;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-10">
      <div className="text-center p-6 max-w-sm">
        <div className="relative mx-auto w-16 h-16 mb-4">
          <Wifi className="w-16 h-16 text-blue-500/30 absolute" />
          <RefreshCw className="w-8 h-8 text-blue-500 animate-spin absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <p className="text-foreground font-medium mb-1">{text}</p>
        {serviceName && (
          <p className="text-sm text-muted-foreground mb-1">
            {serviceName} 연결 중...
          </p>
        )}
        {retryCount > 0 && (
          <p className="text-sm text-muted-foreground">
            재시도 중... ({retryCount}/{maxRetries})
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * 기본 에러 컴포넌트 (향상된 버전)
 */
function DefaultErrorState({
  title,
  description,
  error,
  retryButtonText,
  onRetry,
  showOpenInNewTab,
  openInNewTabText,
  url,
  startCommand,
  showStartCommand,
  serviceIcon,
}: {
  title: string;
  description: string;
  error: string | null;
  retryButtonText: string;
  onRetry: () => void;
  showOpenInNewTab: boolean;
  openInNewTabText: string;
  url: string | null;
  startCommand?: string;
  showStartCommand: boolean;
  serviceIcon?: string;
}) {
  const [copied, setCopied] = useState(false);
  const IconComponent = serviceIcon ? ICON_MAP[serviceIcon] || WifiOff : WifiOff;

  const handleCopy = async () => {
    if (startCommand) {
      await navigator.clipboard.writeText(startCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background z-10">
      <div className="text-center p-6 max-w-md">
        <div className="mx-auto w-16 h-16 mb-4 rounded-full bg-red-500/10 flex items-center justify-center">
          <IconComponent className="w-8 h-8 text-red-500" />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground mb-4">{description}</p>

        {error && (
          <div className="flex items-center justify-center gap-2 text-xs text-red-500 mb-4 p-2 bg-red-500/10 rounded">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {showStartCommand && startCommand && (
          <div className="mb-4 p-3 bg-gray-800 rounded-lg text-left">
            <p className="text-xs text-gray-400 mb-2">서비스 시작 명령어:</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs text-green-400 font-mono bg-gray-900 px-2 py-1 rounded">
                {startCommand}
              </code>
              <button
                onClick={handleCopy}
                className="p-1.5 hover:bg-gray-700 rounded transition-colors"
                title="명령어 복사"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-green-400" />
                ) : (
                  <Copy className="w-4 h-4 text-gray-400" />
                )}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-2">
          <button
            onClick={onRetry}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            {retryButtonText}
          </button>
          {showOpenInNewTab && url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/80 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              {openInNewTabText}
            </a>
          )}
        </div>

        {url && (
          <p className="text-xs text-muted-foreground mt-4">
            URL: {url}
          </p>
        )}
      </div>
    </div>
  );
}


/**
 * SafeIframe 컴포넌트 (Enhanced v2.0)
 *
 * 서버 도달 가능 여부를 확인한 후에만 iframe을 렌더링합니다.
 * NCO Service Registry를 통해 자동으로 서비스를 감지하고
 * 적절한 에러 메시지와 시작 명령어를 표시합니다.
 */
export const SafeIframe = memo(
  forwardRef<SafeIframeRef, SafeIframeProps>(function SafeIframe(
    {
      src,
      checkEnabled = true,
      maxRetries = 5,
      initialRetryDelay = 1000,
      healthCheckPath,
      timeout = 5000,
      loadingText,
      errorTitle,
      errorDescription,
      retryButtonText = '다시 시도',
      showOpenInNewTab = true,
      openInNewTabText = '새 탭에서 열기',
      showStartCommand = true,
      loadingComponent,
      errorComponent,
      onReachable,
      onUnreachable,
      onLoad,
      onError,
      trustedPatterns = [],
      trustWebContainerUrls = true,
      serviceType,
      className,
      style,
      ...iframeProps
    },
    ref
  ) {
    const iframeRef = useRef<HTMLIFrameElement>(null);

    // 서비스 정보 자동 감지
    const serviceInfo = useMemo(() => {
      if (!src) return null;
      const service = getServiceByUrl(src);
      const devInfo = isDevServerPort(src);
      const errorMsg = getServiceErrorMessage(src);
      const startCmd = getServiceStartCommand(src);

      return {
        service,
        isDevServer: devInfo.isDev,
        devServerName: devInfo.name,
        errorTitle: errorTitle || errorMsg.title,
        errorDescription: errorDescription || errorMsg.description,
        startCommand: startCmd,
        serviceName: service?.name || devInfo.name,
        serviceIcon: service?.icon,
        healthCheckPath: healthCheckPath || service?.healthCheckPath || '',
        timeout: service?.timeout || timeout,
      };
    }, [src, errorTitle, errorDescription, healthCheckPath, timeout]);

    const safeIframeOptions: UseSafeIframeOptions = {
      url: src,
      enabled: checkEnabled,
      maxRetries,
      initialRetryDelay,
      healthCheckPath: serviceInfo?.healthCheckPath || '',
      timeout: serviceInfo?.timeout || timeout,
      onReachable,
      onUnreachable,
      trustedPatterns,
      trustWebContainerUrls,
    };

    const { isReachable, isChecking, error, retryCount, retry, reset } =
      useSafeIframe(safeIframeOptions);

    // ref를 통해 외부에서 접근 가능한 메서드 노출
    useImperativeHandle(
      ref,
      () => ({
        iframe: iframeRef.current,
        retry,
        reset,
        refresh: () => {
          if (iframeRef.current && src) {
            // iframe 강제 새로고침
            const currentSrc = iframeRef.current.src;
            iframeRef.current.src = '';
            setTimeout(() => {
              if (iframeRef.current) {
                iframeRef.current.src = currentSrc;
              }
            }, 0);
          }
        },
      }),
      [retry, reset, src]
    );

    // URL이 없으면 빈 상태 표시
    if (!src) {
      return (
        <div
          className={`relative ${className || ''}`}
          style={style}
        >
          <div className="absolute inset-0 flex items-center justify-center bg-background">
            <p className="text-muted-foreground">URL이 지정되지 않았습니다</p>
          </div>
        </div>
      );
    }

    // 체크 비활성화 시 바로 iframe 렌더링
    if (!checkEnabled) {
      return (
        <IframeErrorBoundary
          fallback={
            <div className="flex items-center justify-center h-full bg-background">
              <div className="text-center p-6">
                <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <p className="text-foreground">iframe 로드 중 오류가 발생했습니다</p>
                <button
                  onClick={() => window.location.reload()}
                  className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-md"
                >
                  페이지 새로고침
                </button>
              </div>
            </div>
          }
        >
          <iframe
            ref={iframeRef}
            src={src}
            className={className}
            style={style}
            onLoad={onLoad}
            onError={onError}
            {...iframeProps}
          />
        </IframeErrorBoundary>
      );
    }

    const effectiveLoadingText = loadingText || `${serviceInfo?.serviceName || '서버'} 연결 중...`;

    return (
      <div className={`relative ${className || ''}`} style={style}>
        {/* 로딩 상태 */}
        {isChecking && !isReachable && (
          loadingComponent || (
            <DefaultLoadingState
              text={effectiveLoadingText}
              retryCount={retryCount}
              maxRetries={maxRetries}
              serviceName={serviceInfo?.serviceName}
            />
          )
        )}

        {/* 에러 상태 */}
        {!isChecking && !isReachable && error && (
          errorComponent || (
            <DefaultErrorState
              title={serviceInfo?.errorTitle || '서버에 연결할 수 없습니다'}
              description={serviceInfo?.errorDescription || '서버가 실행 중인지 확인해 주세요.'}
              error={error}
              retryButtonText={retryButtonText}
              onRetry={retry}
              showOpenInNewTab={showOpenInNewTab}
              openInNewTabText={openInNewTabText}
              url={src}
              startCommand={serviceInfo?.startCommand}
              showStartCommand={showStartCommand}
              serviceIcon={serviceInfo?.serviceIcon}
            />
          )
        )}

        {/* iframe - 도달 가능할 때만 렌더링 */}
        {isReachable && (
          <IframeErrorBoundary
            fallback={
              <div className="flex items-center justify-center h-full bg-background">
                <div className="text-center p-6">
                  <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                  <p className="text-foreground">iframe 콘텐츠 로드 중 오류</p>
                  <button
                    onClick={retry}
                    className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-md"
                  >
                    다시 시도
                  </button>
                </div>
              </div>
            }
          >
            <iframe
              ref={iframeRef}
              src={src}
              className="w-full h-full border-0"
              onLoad={onLoad}
              onError={onError}
              allow="clipboard-read; clipboard-write; cross-origin-isolated"
              sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals allow-popups-to-escape-sandbox allow-downloads"
              {...iframeProps}
            />
          </IframeErrorBoundary>
        )}
      </div>
    );
  })
);

export default SafeIframe;
