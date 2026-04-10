/**
 * AssetPreview - Visual preview component for unified assets
 *
 * Features:
 * - Thumbnail grid view
 * - Full preview modal
 * - Live iframe rendering toggle
 * - Server-side screenshot fallback
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RefreshCw,
  Download,
  Code,
  Eye,
  EyeOff,
  Loader2,
  Image as ImageIcon,
  Monitor,
} from 'lucide-react';

import {
  getPreviewGenerator,
  CATEGORY_PREVIEW_STYLES,
  type PreviewResult,
  type PreviewOptions,
} from '@/lib/web-downloader/preview/preview-generator';
import type { ExtractedAsset, AssetCategory } from '@/lib/web-downloader/types/unified-asset';

// ============================================================================
// Types
// ============================================================================

interface AssetPreviewProps {
  asset: ExtractedAsset;
  onClose?: () => void;
  showFullPreview?: boolean;
  enableLivePreview?: boolean;
  className?: string;
}

interface AssetThumbnailProps {
  asset: ExtractedAsset;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

interface PreviewModalProps {
  asset: ExtractedAsset;
  onClose: () => void;
  preview: PreviewResult | null;
}

// ============================================================================
// Size Configurations
// ============================================================================

const THUMBNAIL_SIZES = {
  sm: { width: 128, height: 96 },
  md: { width: 192, height: 144 },
  lg: { width: 256, height: 192 },
};

// ============================================================================
// Main Component
// ============================================================================

export function AssetPreview({
  asset,
  onClose,
  showFullPreview = false,
  enableLivePreview = true,
  className,
}: AssetPreviewProps) {
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(showFullPreview);
  const [useLivePreview, setUseLivePreview] = useState(enableLivePreview);

  const generator = getPreviewGenerator();

  // Generate preview on mount
  useEffect(() => {
    let mounted = true;

    const generatePreview = async () => {
      setLoading(true);
      const result = await generator.generatePreview(asset);
      if (mounted) {
        setPreview(result);
        setLoading(false);
      }
    };

    generatePreview();

    return () => {
      mounted = false;
    };
  }, [asset, generator]);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    generator.clearCache();
    const result = await generator.generatePreview(asset);
    setPreview(result);
    setLoading(false);
  }, [asset, generator]);

  return (
    <div className={`relative ${className || ''}`}>
      {/* Thumbnail/Preview */}
      <div
        className="relative overflow-hidden rounded-lg border border-gray-700 bg-gray-800 cursor-pointer group"
        onClick={() => setShowModal(true)}
      >
        {loading ? (
          <div className="flex items-center justify-center w-full h-48 bg-gray-900">
            <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
          </div>
        ) : useLivePreview && preview?.iframeHtml ? (
          <LivePreview html={preview.iframeHtml} className="w-full h-48" />
        ) : preview?.thumbnail ? (
          <img
            src={preview.thumbnail}
            alt={asset.name}
            className="w-full h-48 object-cover"
          />
        ) : (
          <div className="flex items-center justify-center w-full h-48 bg-gray-900 text-gray-500">
            <ImageIcon className="w-12 h-12" />
          </div>
        )}

        {/* Overlay */}
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowModal(true);
            }}
            className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
          >
            <Maximize2 className="w-5 h-5 text-white" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setUseLivePreview(!useLivePreview);
            }}
            className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
          >
            {useLivePreview ? (
              <Monitor className="w-5 h-5 text-white" />
            ) : (
              <ImageIcon className="w-5 h-5 text-white" />
            )}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleRefresh();
            }}
            className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
          >
            <RefreshCw className={`w-5 h-5 text-white ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Preview method badge */}
        {preview && (
          <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/70 rounded text-xs text-gray-300">
            {preview.method === 'server' ? 'Server' : 'Client'}
          </div>
        )}
      </div>

      {/* Asset Info */}
      <div className="mt-2">
        <h4 className="text-sm font-medium text-white truncate">{asset.name}</h4>
        <p className="text-xs text-gray-500">{asset.category}</p>
      </div>

      {/* Full Preview Modal */}
      <AnimatePresence>
        {showModal && (
          <PreviewModal
            asset={asset}
            preview={preview}
            onClose={() => {
              setShowModal(false);
              onClose?.();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// Thumbnail Component
// ============================================================================

export function AssetThumbnail({
  asset,
  onClick,
  size = 'md',
  showLabel = true,
  className,
}: AssetThumbnailProps) {
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [loading, setLoading] = useState(true);

  const dimensions = THUMBNAIL_SIZES[size];
  const generator = getPreviewGenerator();

  useEffect(() => {
    let mounted = true;

    const loadPreview = async () => {
      // Check cache first
      const cached = generator.getCached(asset);
      if (cached) {
        setPreview(cached);
        setLoading(false);
        return;
      }

      // Generate new preview
      const result = await generator.generatePreview(asset, {
        thumbnailSize: dimensions,
        fullPreviewSize: dimensions,
      });

      if (mounted) {
        setPreview(result);
        setLoading(false);
      }
    };

    loadPreview();

    return () => {
      mounted = false;
    };
  }, [asset, generator, dimensions]);

  return (
    <div
      className={`cursor-pointer group ${className || ''}`}
      onClick={onClick}
      style={{ width: dimensions.width }}
    >
      <div
        className="relative overflow-hidden rounded-lg border border-gray-700 bg-gray-800"
        style={{ height: dimensions.height }}
      >
        {loading ? (
          <div className="flex items-center justify-center w-full h-full">
            <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
          </div>
        ) : preview?.thumbnail ? (
          <img
            src={preview.thumbnail}
            alt={asset.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <PlaceholderPreview asset={asset} dimensions={dimensions} />
        )}

        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Eye className="w-6 h-6 text-white" />
        </div>
      </div>

      {showLabel && (
        <div className="mt-1">
          <p className="text-xs text-white truncate">{asset.name}</p>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Live Preview Component
// ============================================================================

interface LivePreviewProps {
  html: string;
  className?: string;
  interactive?: boolean;
}

export function LivePreview({ html, className, interactive = false }: LivePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  return (
    <iframe
      ref={iframeRef}
      srcDoc={html}
      className={className}
      sandbox={interactive ? 'allow-scripts allow-same-origin' : 'allow-same-origin'}
      style={{
        border: 'none',
        pointerEvents: interactive ? 'auto' : 'none',
      }}
    />
  );
}

// ============================================================================
// Placeholder Preview
// ============================================================================

interface PlaceholderPreviewProps {
  asset: ExtractedAsset;
  dimensions: { width: number; height: number };
}

function PlaceholderPreview({ asset, dimensions }: PlaceholderPreviewProps) {
  const style = CATEGORY_PREVIEW_STYLES[asset.category as AssetCategory] || '';

  return (
    <div
      className="w-full h-full flex items-center justify-center text-gray-500"
      style={{ width: dimensions.width, height: dimensions.height }}
    >
      <div className="text-center">
        <Code className="w-8 h-8 mx-auto mb-1" />
        <span className="text-xs">{asset.type}</span>
      </div>
    </div>
  );
}

// ============================================================================
// Preview Modal
// ============================================================================

function PreviewModal({ asset, preview, onClose }: PreviewModalProps) {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [useLive, setUseLive] = useState(true);
  const [codeTab, setCodeTab] = useState<'html' | 'css' | 'react'>('html');

  const handleDownload = () => {
    if (!preview?.fullPreview) return;

    const link = document.createElement('a');
    link.href = preview.fullPreview;
    link.download = `${asset.name.replace(/\s+/g, '-')}-preview.png`;
    link.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-8"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative w-full max-w-4xl max-h-[90vh] bg-gray-900 rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-800">
          <div className="flex items-center gap-3">
            <h3 className="font-medium text-white">{asset.name}</h3>
            <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded">
              {asset.type}
            </span>
            <span className="text-xs text-gray-500">{asset.category}</span>
          </div>
          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex bg-gray-700 rounded-lg p-1">
              <button
                onClick={() => setViewMode('preview')}
                className={`px-3 py-1 text-xs rounded ${
                  viewMode === 'preview'
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('code')}
                className={`px-3 py-1 text-xs rounded ${
                  viewMode === 'code'
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Code className="w-4 h-4" />
              </button>
            </div>

            {/* Live/Static Toggle */}
            {viewMode === 'preview' && (
              <button
                onClick={() => setUseLive(!useLive)}
                className={`p-2 rounded-lg ${
                  useLive ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-400'
                }`}
                title={useLive ? 'Live preview' : 'Static preview'}
              >
                {useLive ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            )}

            <button
              onClick={handleDownload}
              className="p-2 bg-gray-700 text-gray-400 hover:text-white rounded-lg"
              title="Download preview"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={onClose}
              className="p-2 bg-gray-700 text-gray-400 hover:text-white rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden" style={{ height: 'calc(90vh - 120px)' }}>
          {viewMode === 'preview' ? (
            <div className="w-full h-full flex items-center justify-center bg-gray-950 p-8">
              {useLive && preview?.iframeHtml ? (
                <LivePreview
                  html={preview.iframeHtml}
                  className="w-full h-full rounded-lg"
                  interactive
                />
              ) : preview?.fullPreview ? (
                <img
                  src={preview.fullPreview}
                  alt={asset.name}
                  className="max-w-full max-h-full object-contain rounded-lg"
                />
              ) : (
                <div className="text-gray-500 text-center">
                  <ImageIcon className="w-16 h-16 mx-auto mb-4" />
                  <p>Preview not available</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col h-full">
              {/* Code Tabs */}
              <div className="flex gap-1 px-4 py-2 border-b border-gray-700 bg-gray-800">
                {(['html', 'css', 'react'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setCodeTab(tab)}
                    className={`px-4 py-1.5 text-sm rounded ${
                      codeTab === tab
                        ? 'bg-purple-600 text-white'
                        : 'text-gray-400 hover:text-white hover:bg-gray-700'
                    }`}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Code Content */}
              <div className="flex-1 overflow-auto p-4 bg-gray-950">
                <pre className="text-sm text-gray-300 font-mono whitespace-pre-wrap">
                  {codeTab === 'html'
                    ? asset.source.html || '(No HTML)'
                    : codeTab === 'css'
                    ? asset.source.css || '(No CSS)'
                    : asset.source.reactCode || '(No React code)'}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-gray-700 bg-gray-800 text-xs text-gray-500">
          <div>
            Quality: {asset.learning.qualityScore.overall} | Confidence:{' '}
            {Math.round(asset.learning.confidence * 100)}%
          </div>
          <div>
            {preview?.method === 'server' ? 'Server-rendered' : 'Client-rendered'} |{' '}
            {preview?.generatedAt
              ? new Date(preview.generatedAt).toLocaleTimeString()
              : 'N/A'}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ============================================================================
// Thumbnail Grid Component
// ============================================================================

interface ThumbnailGridProps {
  assets: ExtractedAsset[];
  onAssetSelect?: (asset: ExtractedAsset) => void;
  columns?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ThumbnailGrid({
  assets,
  onAssetSelect,
  columns = 4,
  size = 'md',
  className,
}: ThumbnailGridProps) {
  return (
    <div
      className={`grid gap-4 ${className || ''}`}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
    >
      {assets.map((asset) => (
        <AssetThumbnail
          key={asset.id}
          asset={asset}
          size={size}
          onClick={() => onAssetSelect?.(asset)}
        />
      ))}
    </div>
  );
}

export default AssetPreview;
