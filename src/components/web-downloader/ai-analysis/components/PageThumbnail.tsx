/**
 * PageThumbnail Component
 * Live iframe preview for page thumbnails
 */

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Globe, Loader2 } from 'lucide-react';
import type { PageAnalysis } from '../types';

export interface PageThumbnailProps {
  page: PageAnalysis;
  onLoad?: () => void;
}

export function PageThumbnail({ page, onLoad }: PageThumbnailProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Generate preview URL - use taskId from page data
  const previewUrl = useMemo(() => {
    const taskId = page.taskId || page.id;
    const file = page.file || 'index.html';
    // Add timestamp to prevent caching issues
    return `/api/downloader/preview?taskId=${taskId}&file=${encodeURIComponent(file)}&_t=${Date.now()}`;
  }, [page.taskId, page.id, page.file, retryCount]);

  const handleLoad = useCallback(() => {
    // Check if iframe actually loaded content
    try {
      const iframe = iframeRef.current;
      if (iframe?.contentDocument?.body) {
        const hasContent = iframe.contentDocument.body.innerHTML.length > 100;
        if (hasContent) {
          setIsLoaded(true);
          setHasError(false);
          onLoad?.();
          return;
        }
      }
    } catch {
      // Cross-origin, assume loaded
    }
    setIsLoaded(true);
    setHasError(false);
    onLoad?.();
  }, [onLoad]);

  const handleError = useCallback(() => {
    setHasError(true);
    setIsLoaded(true);
  }, []);

  // Auto-retry on error (up to 2 times)
  useEffect(() => {
    if (hasError && retryCount < 2) {
      const timer = setTimeout(() => {
        setRetryCount((prev) => prev + 1);
        setHasError(false);
        setIsLoaded(false);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [hasError, retryCount]);

  // If screenshot exists, use it preferentially
  if (page.screenshot) {
    return (
      <img
        src={page.screenshot}
        alt={page.title}
        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
      />
    );
  }

  // Error state - show fallback UI
  if (hasError && retryCount >= 2) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900/80 text-gray-500 gap-2 p-4">
        <Globe className="w-8 h-8 opacity-50" />
        <span className="text-[10px] uppercase tracking-wider">No Preview</span>
        <span className="text-[9px] text-gray-600 truncate max-w-full">{page.file || 'index.html'}</span>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative overflow-hidden bg-white">
      {/* Live iframe preview with scaling */}
      <div
        className="absolute inset-0"
        style={{
          width: '400%',
          height: '400%',
          transform: 'scale(0.25)',
          transformOrigin: 'top left',
        }}
      >
        <iframe
          ref={iframeRef}
          src={previewUrl}
          className="w-full h-full border-0 bg-white"
          onLoad={handleLoad}
          onError={handleError}
          sandbox="allow-same-origin allow-scripts allow-popups"
          style={{ pointerEvents: 'none' }}
          title={`Preview: ${page.title}`}
        />
      </div>

      {/* Loading overlay */}
      {!isLoaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/90 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <span className="text-[10px] text-gray-400">Loading preview...</span>
        </div>
      )}
    </div>
  );
}
