/**
 * Design Tokens Panel
 *
 * Manage design system tokens: colors, typography, spacing, shadows
 * Figma-style token management with preview and editing
 */

import React, { useState, useCallback } from 'react';
import {
  Palette, Type, Maximize2, Layers, Plus, Trash2,
  ChevronDown, ChevronRight, Edit2, Copy, Check,
  Sun, Moon, Droplet
} from 'lucide-react';
import type {
  DesignSystem,
  ColorToken,
  TypographyToken,
  SpacingToken,
  ShadowToken,
  RGBAColor,
  TextStyle
} from '@/types/designer';
import { rgbaToHex, hexToRgba } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface DesignTokensPanelProps {
  designSystem: DesignSystem;
  onUpdate: (system: DesignSystem) => void;
}

type TokenTab = 'colors' | 'typography' | 'spacing' | 'shadows';

interface CollapsibleSectionProps {
  title: string;
  icon: React.ReactNode;
  count: number;
  defaultOpen?: boolean;
  onAdd?: () => void;
  children: React.ReactNode;
}

// ============================================================================
// Collapsible Section
// ============================================================================

function CollapsibleSection({ title, icon, count, defaultOpen = true, onAdd, children }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 flex-1"
        >
          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          {icon}
          <span className="text-sm font-medium">{title}</span>
          <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">
            {count}
          </span>
        </button>
        {onAdd && (
          <button
            onClick={onAdd}
            className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>
      {isOpen && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

// ============================================================================
// Color Token Editor
// ============================================================================

interface ColorTokenItemProps {
  token: ColorToken;
  onUpdate: (token: ColorToken) => void;
  onDelete: () => void;
}

function ColorTokenItem({ token, onUpdate, onDelete }: ColorTokenItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const hexColor = rgbaToHex(token.value);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(hexColor);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [hexColor]);

  return (
    <div className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 group">
      {/* Color Preview */}
      <div
        className="w-8 h-8 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm cursor-pointer"
        style={{ backgroundColor: hexColor }}
        onClick={() => setIsEditing(true)}
      />

      {/* Name & Value */}
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <input
            type="text"
            value={token.name}
            onChange={(e) => onUpdate({ ...token, name: e.target.value })}
            onBlur={() => setIsEditing(false)}
            autoFocus
            className="w-full px-1 py-0.5 text-sm bg-white dark:bg-gray-900 border border-blue-500 rounded focus:outline-none"
          />
        ) : (
          <p
            className="text-sm font-medium truncate cursor-pointer"
            onClick={() => setIsEditing(true)}
          >
            {token.name}
          </p>
        )}
        <p className="text-xs text-gray-500 font-mono">{hexColor.toUpperCase()}</p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={handleCopy}
          className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
          title="Copy hex"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={onDelete}
          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-gray-400 hover:text-red-500"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Color Picker (Hidden) */}
      <input
        type="color"
        value={hexColor}
        onChange={(e) => {
          const rgba = hexToRgba(e.target.value);
          onUpdate({ ...token, value: rgba });
        }}
        className="absolute opacity-0 w-0 h-0"
        id={`color-${token.name}`}
      />
    </div>
  );
}

// ============================================================================
// Typography Token Editor
// ============================================================================

interface TypographyTokenItemProps {
  token: TypographyToken;
  onUpdate: (token: TypographyToken) => void;
  onDelete: () => void;
}

function TypographyTokenItem({ token, onUpdate, onDelete }: TypographyTokenItemProps) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 group">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <input
              type="text"
              value={token.name}
              onChange={(e) => onUpdate({ ...token, name: e.target.value })}
              onBlur={() => setIsEditing(false)}
              autoFocus
              className="w-full px-1 py-0.5 text-sm bg-white dark:bg-gray-900 border border-blue-500 rounded focus:outline-none"
            />
          ) : (
            <p
              className="text-sm font-medium cursor-pointer"
              onClick={() => setIsEditing(true)}
            >
              {token.name}
            </p>
          )}
          <p className="text-xs text-gray-500 mt-0.5">
            {token.style.fontFamily} • {token.style.fontSize}px • {token.style.fontWeight}
          </p>
        </div>
        <button
          onClick={onDelete}
          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {/* Preview */}
      <div
        className="mt-2 p-2 bg-gray-100 dark:bg-gray-900 rounded text-gray-800 dark:text-gray-200"
        style={{
          fontFamily: token.style.fontFamily,
          fontSize: Math.min(token.style.fontSize, 24),
          fontWeight: token.style.fontWeight,
          lineHeight: token.style.lineHeight,
        }}
      >
        The quick brown fox
      </div>
    </div>
  );
}

// ============================================================================
// Spacing Token Editor
// ============================================================================

interface SpacingTokenItemProps {
  token: SpacingToken;
  onUpdate: (token: SpacingToken) => void;
  onDelete: () => void;
}

function SpacingTokenItem({ token, onUpdate, onDelete }: SpacingTokenItemProps) {
  return (
    <div className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 group">
      {/* Visual Preview */}
      <div className="w-16 h-4 bg-gray-200 dark:bg-gray-700 rounded relative overflow-hidden">
        <div
          className="absolute left-0 top-0 h-full bg-blue-500"
          style={{ width: `${Math.min(token.value / 64 * 100, 100)}%` }}
        />
      </div>

      {/* Name & Value */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{token.name}</p>
        <input
          type="number"
          value={token.value}
          onChange={(e) => onUpdate({ ...token, value: parseInt(e.target.value) || 0 })}
          className="w-16 text-xs text-gray-500 bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-blue-500 rounded"
          min={0}
          max={256}
        />
      </div>

      {/* Delete */}
      <button
        onClick={onDelete}
        className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function DesignTokensPanel({ designSystem, onUpdate }: DesignTokensPanelProps) {
  // Generate unique ID
  const generateId = () => `token_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

  // Color handlers
  const addColor = useCallback(() => {
    const newColor: ColorToken = {
      name: `Color ${designSystem.colors.length + 1}`,
      value: { r: 0.5, g: 0.5, b: 0.5, a: 1 },
    };
    onUpdate({
      ...designSystem,
      colors: [...designSystem.colors, newColor],
    });
  }, [designSystem, onUpdate]);

  const updateColor = useCallback((index: number, token: ColorToken) => {
    const colors = [...designSystem.colors];
    colors[index] = token;
    onUpdate({ ...designSystem, colors });
  }, [designSystem, onUpdate]);

  const deleteColor = useCallback((index: number) => {
    const colors = designSystem.colors.filter((_, i) => i !== index);
    onUpdate({ ...designSystem, colors });
  }, [designSystem, onUpdate]);

  // Typography handlers
  const addTypography = useCallback(() => {
    const newTypo: TypographyToken = {
      name: `Text Style ${designSystem.typography.length + 1}`,
      style: {
        fontFamily: 'Inter',
        fontSize: 16,
        fontWeight: 400,
        fontStyle: 'normal',
        lineHeight: 1.5,
        letterSpacing: 0,
        textAlign: 'left',
        textVerticalAlign: 'top',
        textDecoration: 'none',
        textCase: 'original',
        paragraphSpacing: 0,
        paragraphIndent: 0,
      },
    };
    onUpdate({
      ...designSystem,
      typography: [...designSystem.typography, newTypo],
    });
  }, [designSystem, onUpdate]);

  const updateTypography = useCallback((index: number, token: TypographyToken) => {
    const typography = [...designSystem.typography];
    typography[index] = token;
    onUpdate({ ...designSystem, typography });
  }, [designSystem, onUpdate]);

  const deleteTypography = useCallback((index: number) => {
    const typography = designSystem.typography.filter((_, i) => i !== index);
    onUpdate({ ...designSystem, typography });
  }, [designSystem, onUpdate]);

  // Spacing handlers
  const addSpacing = useCallback(() => {
    const newSpacing: SpacingToken = {
      name: `Space ${designSystem.spacing.length + 1}`,
      value: 16,
    };
    onUpdate({
      ...designSystem,
      spacing: [...designSystem.spacing, newSpacing],
    });
  }, [designSystem, onUpdate]);

  const updateSpacing = useCallback((index: number, token: SpacingToken) => {
    const spacing = [...designSystem.spacing];
    spacing[index] = token;
    onUpdate({ ...designSystem, spacing });
  }, [designSystem, onUpdate]);

  const deleteSpacing = useCallback((index: number) => {
    const spacing = designSystem.spacing.filter((_, i) => i !== index);
    onUpdate({ ...designSystem, spacing });
  }, [designSystem, onUpdate]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-purple-500" />
          <span className="text-sm font-medium">Design Tokens</span>
        </div>
        <span className="text-xs text-gray-500">{designSystem.name}</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Colors */}
        <CollapsibleSection
          title="Colors"
          icon={<Droplet className="w-4 h-4 text-blue-500" />}
          count={designSystem.colors.length}
          onAdd={addColor}
        >
          <div className="space-y-1 mt-2">
            {designSystem.colors.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">
                No color tokens defined
              </p>
            ) : (
              designSystem.colors.map((color, index) => (
                <ColorTokenItem
                  key={`${color.name}-${index}`}
                  token={color}
                  onUpdate={(token) => updateColor(index, token)}
                  onDelete={() => deleteColor(index)}
                />
              ))
            )}
          </div>
        </CollapsibleSection>

        {/* Typography */}
        <CollapsibleSection
          title="Typography"
          icon={<Type className="w-4 h-4 text-amber-500" />}
          count={designSystem.typography.length}
          onAdd={addTypography}
        >
          <div className="space-y-2 mt-2">
            {designSystem.typography.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">
                No typography tokens defined
              </p>
            ) : (
              designSystem.typography.map((typo, index) => (
                <TypographyTokenItem
                  key={`${typo.name}-${index}`}
                  token={typo}
                  onUpdate={(token) => updateTypography(index, token)}
                  onDelete={() => deleteTypography(index)}
                />
              ))
            )}
          </div>
        </CollapsibleSection>

        {/* Spacing */}
        <CollapsibleSection
          title="Spacing"
          icon={<Maximize2 className="w-4 h-4 text-green-500" />}
          count={designSystem.spacing.length}
          onAdd={addSpacing}
        >
          <div className="space-y-1 mt-2">
            {designSystem.spacing.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">
                No spacing tokens defined
              </p>
            ) : (
              designSystem.spacing.map((space, index) => (
                <SpacingTokenItem
                  key={`${space.name}-${index}`}
                  token={space}
                  onUpdate={(token) => updateSpacing(index, token)}
                  onDelete={() => deleteSpacing(index)}
                />
              ))
            )}
          </div>
        </CollapsibleSection>

        {/* Shadows */}
        <CollapsibleSection
          title="Shadows"
          icon={<Layers className="w-4 h-4 text-indigo-500" />}
          count={designSystem.shadows.length}
          defaultOpen={false}
        >
          <div className="space-y-2 mt-2">
            {designSystem.shadows.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">
                No shadow tokens defined
              </p>
            ) : (
              designSystem.shadows.map((shadow, index) => (
                <div
                  key={`${shadow.name}-${index}`}
                  className="p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <p className="text-sm font-medium">{shadow.name}</p>
                  <div
                    className="mt-2 w-full h-8 bg-white dark:bg-gray-200 rounded"
                    style={{
                      boxShadow: shadow.value.type === 'drop-shadow'
                        ? `${shadow.value.offsetX}px ${shadow.value.offsetY}px ${shadow.value.blur}px rgba(0,0,0,0.2)`
                        : `inset ${shadow.value.offsetX}px ${shadow.value.offsetY}px ${shadow.value.blur}px rgba(0,0,0,0.2)`,
                    }}
                  />
                </div>
              ))
            )}
          </div>
        </CollapsibleSection>

        {/* Corner Radius */}
        <CollapsibleSection
          title="Corner Radius"
          icon={<Sun className="w-4 h-4 text-orange-500" />}
          count={designSystem.cornerRadius.length}
          defaultOpen={false}
        >
          <div className="grid grid-cols-3 gap-2 mt-2">
            {designSystem.cornerRadius.map((radius, index) => (
              <div
                key={`${radius.name}-${index}`}
                className="flex flex-col items-center p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <div
                  className="w-8 h-8 bg-blue-500"
                  style={{ borderRadius: radius.value }}
                />
                <p className="text-xs mt-1 text-center">{radius.name}</p>
                <p className="text-xs text-gray-500">{radius.value}px</p>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      </div>
    </div>
  );
}

export default DesignTokensPanel;
