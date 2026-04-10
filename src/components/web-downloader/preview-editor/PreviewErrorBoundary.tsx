/**
 * PreviewEditor ErrorBoundary
 * PDCA #3: React 클래스 컴포넌트 기반 (새 라이브러리 없이)
 */

import React, { Component, type ReactNode, type ErrorInfo } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class PreviewErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[PreviewEditor] ErrorBoundary caught:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#1e1e1e] text-gray-300 p-8">
        <div className="max-w-md w-full bg-[#2d2d30] rounded-lg border border-red-500/30 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
            <h2 className="text-lg font-semibold text-red-400">편집기 오류</h2>
          </div>

          <p className="text-sm text-gray-400">
            {this.state.error?.message || '알 수 없는 오류가 발생했습니다.'}
          </p>

          {this.state.errorInfo && (
            <details className="text-xs text-gray-500 bg-[#1e1e1e] rounded p-2 max-h-40 overflow-auto">
              <summary className="cursor-pointer text-gray-400 hover:text-white">
                상세 정보
              </summary>
              <pre className="mt-2 whitespace-pre-wrap break-all">
                {this.state.errorInfo.componentStack}
              </pre>
            </details>
          )}

          <button
            onClick={this.handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            다시 시도
          </button>
        </div>
      </div>
    );
  }
}

export default PreviewErrorBoundary;
