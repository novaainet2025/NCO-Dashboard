import React, { Suspense } from 'react';

/**
 * Terminal Loading Fallback
 * Shows a loading state while xterm library is being loaded
 */
const TerminalLoadingFallback: React.FC = () => (
  <div className="w-full h-full flex items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-3">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div>
      <p className="text-sm text-gray-400">Loading terminal...</p>
    </div>
  </div>
);

/**
 * Props for components that need to be wrapped in lazy loading
 */
export interface LazyTerminalWrapperProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Lazy Terminal Wrapper
 * Wraps terminal components with Suspense and loading fallback
 */
export const LazyTerminalWrapper: React.FC<LazyTerminalWrapperProps> = ({
  children,
  fallback = <TerminalLoadingFallback />
}) => {
  return (
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  );
};

export default LazyTerminalWrapper;
