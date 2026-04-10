/**
 * Color Picker
 *
 * Advanced color picker with HSB/RGB/HEX modes, eyedropper, and recent colors
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Pipette, X, Check } from 'lucide-react';
import type { RGBA } from '@/types/designer';
import { rgbaToHex, hexToRgba, rgbaToCss } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface ColorPickerProps {
  color: RGBA;
  onChange: (color: RGBA) => void;
  onClose: () => void;
  recentColors?: RGBA[];
}

interface HSB {
  h: number; // 0-360
  s: number; // 0-100
  b: number; // 0-100
}

// ============================================================================
// Color Conversion Utils
// ============================================================================

function rgbToHsb(r: number, g: number, b: number): HSB {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;

  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      case b:
        h = ((r - g) / d + 4) * 60;
        break;
    }
  }

  return { h, s, b: v };
}

function hsbToRgb(h: number, s: number, b: number): { r: number; g: number; b: number } {
  s /= 100;
  b /= 100;

  const c = b * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = b - c;

  let r = 0,
    g = 0,
    bl = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
    bl = 0;
  } else if (h >= 60 && h < 120) {
    r = x;
    g = c;
    bl = 0;
  } else if (h >= 120 && h < 180) {
    r = 0;
    g = c;
    bl = x;
  } else if (h >= 180 && h < 240) {
    r = 0;
    g = x;
    bl = c;
  } else if (h >= 240 && h < 300) {
    r = x;
    g = 0;
    bl = c;
  } else {
    r = c;
    g = 0;
    bl = x;
  }

  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((bl + m) * 255),
  };
}

// ============================================================================
// Main Component
// ============================================================================

export function ColorPicker({ color, onChange, onClose, recentColors = [] }: ColorPickerProps) {
  const [hsb, setHsb] = useState<HSB>(() => rgbToHsb(color.r, color.g, color.b));
  const [alpha, setAlpha] = useState(color.a);
  const [hexInput, setHexInput] = useState(() => rgbaToHex(color));
  const [mode, setMode] = useState<'hsb' | 'rgb' | 'hex'>('hsb');
  const [isInitialized, setIsInitialized] = useState(false);

  const satBrightRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const alphaRef = useRef<HTMLDivElement>(null);

  // Store onChange in a ref to avoid dependency issues
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Mark as initialized after first render
  useEffect(() => {
    setIsInitialized(true);
  }, []);

  // Update color when HSB/alpha changes (but not on initial render to avoid loops)
  useEffect(() => {
    if (!isInitialized) return;

    const rgb = hsbToRgb(hsb.h, hsb.s, hsb.b);
    const newColor = { ...rgb, a: alpha };

    // Avoid calling onChange if color hasn't actually changed
    const colorChanged =
      Math.abs(newColor.r - color.r) > 0.001 ||
      Math.abs(newColor.g - color.g) > 0.001 ||
      Math.abs(newColor.b - color.b) > 0.001 ||
      Math.abs(newColor.a - color.a) > 0.001;

    if (colorChanged) {
      onChangeRef.current(newColor);
    }
    setHexInput(rgbaToHex(newColor));
  }, [hsb, alpha, isInitialized, color.r, color.g, color.b, color.a]);

  // Handle saturation/brightness picker
  const handleSatBrightMove = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      if (!satBrightRef.current) return;
      const rect = satBrightRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      setHsb((prev) => ({ ...prev, s: x * 100, b: (1 - y) * 100 }));
    },
    []
  );

  const handleSatBrightDown = useCallback(
    (e: React.MouseEvent) => {
      handleSatBrightMove(e);
      const handleMove = (moveEvent: MouseEvent) => handleSatBrightMove(moveEvent);
      const handleUp = () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
      };
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
    },
    [handleSatBrightMove]
  );

  // Handle hue slider
  const handleHueMove = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      if (!hueRef.current) return;
      const rect = hueRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      setHsb((prev) => ({ ...prev, h: x * 360 }));
    },
    []
  );

  const handleHueDown = useCallback(
    (e: React.MouseEvent) => {
      handleHueMove(e);
      const handleMove = (moveEvent: MouseEvent) => handleHueMove(moveEvent);
      const handleUp = () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
      };
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
    },
    [handleHueMove]
  );

  // Handle alpha slider
  const handleAlphaMove = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      if (!alphaRef.current) return;
      const rect = alphaRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      setAlpha(x);
    },
    []
  );

  const handleAlphaDown = useCallback(
    (e: React.MouseEvent) => {
      handleAlphaMove(e);
      const handleMove = (moveEvent: MouseEvent) => handleAlphaMove(moveEvent);
      const handleUp = () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
      };
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
    },
    [handleAlphaMove]
  );

  // Handle hex input
  const handleHexChange = useCallback((value: string) => {
    setHexInput(value);
    if (/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(value)) {
      const rgba = hexToRgba(value);
      setHsb(rgbToHsb(rgba.r, rgba.g, rgba.b));
      setAlpha(rgba.a);
    }
  }, []);

  // Eyedropper API
  const handleEyedropper = useCallback(async () => {
    if ('EyeDropper' in window) {
      try {
        // @ts-expect-error - EyeDropper is experimental
        const eyeDropper = new window.EyeDropper();
        const result = await eyeDropper.open();
        const rgba = hexToRgba(result.sRGBHex);
        setHsb(rgbToHsb(rgba.r, rgba.g, rgba.b));
        setAlpha(rgba.a);
      } catch {
        // User cancelled
      }
    }
  }, []);

  const rgb = hsbToRgb(hsb.h, hsb.s, hsb.b);
  const currentColor = { ...rgb, a: alpha };
  const hueColor = `hsl(${hsb.h}, 100%, 50%)`;

  return (
    <div className="w-64 select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">색상 선택</span>
        <div className="flex items-center gap-1">
          {'EyeDropper' in window && (
            <button
              onClick={handleEyedropper}
              className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
              title="스포이드"
            >
              <Pipette className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Saturation/Brightness Picker */}
      <div
        ref={satBrightRef}
        className="relative w-full h-40 rounded cursor-crosshair mb-3"
        style={{
          background: `
            linear-gradient(to top, #000, transparent),
            linear-gradient(to right, #fff, ${hueColor})
          `,
        }}
        onMouseDown={handleSatBrightDown}
      >
        {/* Picker indicator */}
        <div
          className="absolute w-4 h-4 rounded-full border-2 border-white shadow-md pointer-events-none"
          style={{
            left: `${hsb.s}%`,
            top: `${100 - hsb.b}%`,
            transform: 'translate(-50%, -50%)',
            backgroundColor: rgbaToCss(currentColor),
          }}
        />
      </div>

      {/* Hue Slider */}
      <div
        ref={hueRef}
        className="relative w-full h-3 rounded cursor-pointer mb-3"
        style={{
          background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
        }}
        onMouseDown={handleHueDown}
      >
        <div
          className="absolute w-3 h-5 rounded border-2 border-white shadow-md pointer-events-none"
          style={{
            left: `${(hsb.h / 360) * 100}%`,
            top: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: hueColor,
          }}
        />
      </div>

      {/* Alpha Slider */}
      <div
        ref={alphaRef}
        className="relative w-full h-3 rounded cursor-pointer mb-3"
        style={{
          background: `
            linear-gradient(to right, transparent, ${rgbaToCss({ ...rgb, a: 1 })}),
            repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 8px 8px
          `,
        }}
        onMouseDown={handleAlphaDown}
      >
        <div
          className="absolute w-3 h-5 rounded border-2 border-white shadow-md pointer-events-none"
          style={{
            left: `${alpha * 100}%`,
            top: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: rgbaToCss(currentColor),
          }}
        />
      </div>

      {/* Color Preview & Input */}
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-10 h-10 rounded border border-gray-200 dark:border-gray-700"
          style={{
            backgroundColor: rgbaToCss(currentColor),
            backgroundImage: 'repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 8px 8px',
          }}
        >
          <div
            className="w-full h-full rounded"
            style={{ backgroundColor: rgbaToCss(currentColor) }}
          />
        </div>
        <div className="flex-1">
          <div className="flex gap-1 mb-1">
            {(['hsb', 'rgb', 'hex'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-0.5 text-xs rounded ${
                  mode === m
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                }`}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
          {mode === 'hex' && (
            <input
              type="text"
              value={hexInput}
              onChange={(e) => handleHexChange(e.target.value)}
              className="w-full px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
              placeholder="#000000"
            />
          )}
          {mode === 'rgb' && (
            <div className="flex gap-1">
              <input
                type="number"
                value={rgb.r}
                onChange={(e) => {
                  const newHsb = rgbToHsb(parseInt(e.target.value) || 0, rgb.g, rgb.b);
                  setHsb(newHsb);
                }}
                min={0}
                max={255}
                className="w-full px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
              />
              <input
                type="number"
                value={rgb.g}
                onChange={(e) => {
                  const newHsb = rgbToHsb(rgb.r, parseInt(e.target.value) || 0, rgb.b);
                  setHsb(newHsb);
                }}
                min={0}
                max={255}
                className="w-full px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
              />
              <input
                type="number"
                value={rgb.b}
                onChange={(e) => {
                  const newHsb = rgbToHsb(rgb.r, rgb.g, parseInt(e.target.value) || 0);
                  setHsb(newHsb);
                }}
                min={0}
                max={255}
                className="w-full px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
              />
            </div>
          )}
          {mode === 'hsb' && (
            <div className="flex gap-1">
              <input
                type="number"
                value={Math.round(hsb.h)}
                onChange={(e) => setHsb((prev) => ({ ...prev, h: parseInt(e.target.value) || 0 }))}
                min={0}
                max={360}
                className="w-full px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
              />
              <input
                type="number"
                value={Math.round(hsb.s)}
                onChange={(e) => setHsb((prev) => ({ ...prev, s: parseInt(e.target.value) || 0 }))}
                min={0}
                max={100}
                className="w-full px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
              />
              <input
                type="number"
                value={Math.round(hsb.b)}
                onChange={(e) => setHsb((prev) => ({ ...prev, b: parseInt(e.target.value) || 0 }))}
                min={0}
                max={100}
                className="w-full px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
              />
            </div>
          )}
        </div>
      </div>

      {/* Alpha Input */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs text-gray-500 w-8">Alpha</span>
        <input
          type="range"
          value={alpha * 100}
          onChange={(e) => setAlpha(parseInt(e.target.value) / 100)}
          min={0}
          max={100}
          className="flex-1"
        />
        <input
          type="number"
          value={Math.round(alpha * 100)}
          onChange={(e) => setAlpha((parseInt(e.target.value) || 0) / 100)}
          min={0}
          max={100}
          className="w-12 px-1 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
        />
        <span className="text-xs text-gray-400">%</span>
      </div>

      {/* Recent Colors */}
      {recentColors.length > 0 && (
        <div>
          <span className="text-xs text-gray-500 mb-1 block">최근 사용</span>
          <div className="flex flex-wrap gap-1">
            {recentColors.slice(0, 10).map((c, i) => (
              <button
                key={i}
                onClick={() => {
                  setHsb(rgbToHsb(c.r, c.g, c.b));
                  setAlpha(c.a);
                }}
                className="w-6 h-6 rounded border border-gray-200 dark:border-gray-700"
                style={{ backgroundColor: rgbaToCss(c) }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Preset Colors */}
      <div className="mt-3">
        <span className="text-xs text-gray-500 mb-1 block">프리셋</span>
        <div className="flex flex-wrap gap-1">
          {[
            '#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF',
            '#FFFF00', '#FF00FF', '#00FFFF', '#FF6B6B', '#4ECDC4',
            '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8',
          ].map((hex) => {
            const rgba = hexToRgba(hex);
            return (
              <button
                key={hex}
                onClick={() => {
                  setHsb(rgbToHsb(rgba.r, rgba.g, rgba.b));
                  setAlpha(1);
                }}
                className="w-5 h-5 rounded border border-gray-200 dark:border-gray-700"
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 mt-4">
        <button
          onClick={onClose}
          className="flex-1 py-1.5 text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
        >
          취소
        </button>
        <button
          onClick={onClose}
          className="flex-1 py-1.5 text-sm bg-blue-500 hover:bg-blue-600 text-white rounded flex items-center justify-center gap-1"
        >
          <Check className="w-4 h-4" /> 확인
        </button>
      </div>
    </div>
  );
}

export default ColorPicker;
