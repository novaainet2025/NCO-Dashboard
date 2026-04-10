/**
 * BackgroundSection - Color, Gradient, Image backgrounds
 * Webflow/Figma style background controls
 */

import React, { useState } from 'react';
import { Paintbrush, Image, Plus, Trash2 } from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { ColorInput, SelectInput, NumberInput } from '../inputs';
import type { ElementStyles } from '../types';

interface BackgroundSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

type BackgroundType = 'color' | 'gradient' | 'image';

export function BackgroundSection({ styles, onStyleChange }: BackgroundSectionProps) {
  const [bgType, setBgType] = useState<BackgroundType>(() => {
    if (styles.backgroundImage?.includes('gradient')) return 'gradient';
    if (styles.backgroundImage?.includes('url')) return 'image';
    return 'color';
  });

  const [gradientAngle, setGradientAngle] = useState(135);
  const [gradientColor1, setGradientColor1] = useState('#3b82f6');
  const [gradientColor2, setGradientColor2] = useState('#8b5cf6');

  // Update gradient
  const updateGradient = (angle?: number, color1?: string, color2?: string) => {
    const a = angle ?? gradientAngle;
    const c1 = color1 ?? gradientColor1;
    const c2 = color2 ?? gradientColor2;
    onStyleChange('backgroundImage', `linear-gradient(${a}deg, ${c1}, ${c2})`);
  };

  return (
    <PropertySection
      title="Background"
      icon={<Paintbrush className="w-3.5 h-3.5" />}
      defaultOpen={true}
    >
      {/* Background Type Selector */}
      <div className="flex rounded overflow-hidden border border-border mb-3">
        {[
          { type: 'color' as const, label: 'Color' },
          { type: 'gradient' as const, label: 'Gradient' },
          { type: 'image' as const, label: 'Image' },
        ].map((item, index) => (
          <button
            key={item.type}
            onClick={() => setBgType(item.type)}
            className={`flex-1 px-2 py-1 text-xs transition ${
              index > 0 ? 'border-l border-border' : ''
            } ${
              bgType === item.type
                ? 'bg-blue-600 text-white'
                : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Solid Color */}
      {bgType === 'color' && (
        <ColorInput
          label="Background Color"
          value={styles.backgroundColor || 'transparent'}
          onChange={(v) => {
            onStyleChange('backgroundColor', v);
            onStyleChange('backgroundImage', 'none');
          }}
          allowTransparent={true}
        />
      )}

      {/* Gradient */}
      {bgType === 'gradient' && (
        <div className="space-y-3">
          {/* Gradient Preview */}
          <div
            className="h-12 rounded border border-border"
            style={{
              backgroundImage: `linear-gradient(${gradientAngle}deg, ${gradientColor1}, ${gradientColor2})`,
            }}
          />

          {/* Gradient Type */}
          <SelectInput
            label="Type"
            value="linear"
            onChange={() => {}}
            options={[
              { value: 'linear', label: 'Linear' },
              { value: 'radial', label: 'Radial' },
            ]}
          />

          {/* Angle */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-gray-500 uppercase tracking-wider">
              Angle
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="0"
                max="360"
                value={gradientAngle}
                onChange={(e) => {
                  const angle = parseInt(e.target.value);
                  setGradientAngle(angle);
                  updateGradient(angle);
                }}
                className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
              />
              <span className="text-xs text-gray-400 w-10 text-right">{gradientAngle}°</span>
            </div>
          </div>

          {/* Color Stops */}
          <div className="grid grid-cols-2 gap-2">
            <ColorInput
              label="Color 1"
              value={gradientColor1}
              onChange={(v) => {
                setGradientColor1(v);
                updateGradient(undefined, v);
              }}
            />
            <ColorInput
              label="Color 2"
              value={gradientColor2}
              onChange={(v) => {
                setGradientColor2(v);
                updateGradient(undefined, undefined, v);
              }}
            />
          </div>

          {/* Preset Gradients */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-gray-500 uppercase tracking-wider">
              Presets
            </label>
            <div className="grid grid-cols-6 gap-1">
              {[
                { c1: '#667eea', c2: '#764ba2' },
                { c1: '#f093fb', c2: '#f5576c' },
                { c1: '#4facfe', c2: '#00f2fe' },
                { c1: '#43e97b', c2: '#38f9d7' },
                { c1: '#fa709a', c2: '#fee140' },
                { c1: '#a18cd1', c2: '#fbc2eb' },
                { c1: '#ff9a9e', c2: '#fecfef' },
                { c1: '#667db6', c2: '#0082c8' },
                { c1: '#f857a6', c2: '#ff5858' },
                { c1: '#00c6fb', c2: '#005bea' },
                { c1: '#6a11cb', c2: '#2575fc' },
                { c1: '#fc4a1a', c2: '#f7b733' },
              ].map((preset, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setGradientColor1(preset.c1);
                    setGradientColor2(preset.c2);
                    updateGradient(undefined, preset.c1, preset.c2);
                  }}
                  className="w-full h-5 rounded border border-border hover:border-gray-500"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${preset.c1}, ${preset.c2})`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Background Image */}
      {bgType === 'image' && (
        <div className="space-y-3">
          {/* Image URL */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-gray-500 uppercase tracking-wider">
              Image URL
            </label>
            <input
              type="text"
              value={styles.backgroundImage?.match(/url\(['"]?([^'"]+)['"]?\)/)?.[1] || ''}
              onChange={(e) => {
                const url = e.target.value;
                onStyleChange('backgroundImage', url ? `url('${url}')` : 'none');
              }}
              placeholder="https://..."
              className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Background Size */}
          <SelectInput
            label="Size"
            value={styles.backgroundSize || 'auto'}
            onChange={(v) => onStyleChange('backgroundSize', v)}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'cover', label: 'Cover' },
              { value: 'contain', label: 'Contain' },
              { value: '100% 100%', label: 'Stretch' },
            ]}
          />

          {/* Background Position */}
          <SelectInput
            label="Position"
            value={styles.backgroundPosition || 'center'}
            onChange={(v) => onStyleChange('backgroundPosition', v)}
            options={[
              { value: 'center', label: 'Center' },
              { value: 'top', label: 'Top' },
              { value: 'bottom', label: 'Bottom' },
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
              { value: 'top left', label: 'Top Left' },
              { value: 'top right', label: 'Top Right' },
              { value: 'bottom left', label: 'Bottom Left' },
              { value: 'bottom right', label: 'Bottom Right' },
            ]}
          />

          {/* Background Repeat */}
          <SelectInput
            label="Repeat"
            value={styles.backgroundRepeat || 'repeat'}
            onChange={(v) => onStyleChange('backgroundRepeat', v)}
            options={[
              { value: 'repeat', label: 'Repeat' },
              { value: 'no-repeat', label: 'No Repeat' },
              { value: 'repeat-x', label: 'Repeat X' },
              { value: 'repeat-y', label: 'Repeat Y' },
            ]}
          />

          {/* Background Attachment */}
          <SelectInput
            label="Attachment"
            value={styles.backgroundAttachment || 'scroll'}
            onChange={(v) => onStyleChange('backgroundAttachment', v)}
            options={[
              { value: 'scroll', label: 'Scroll' },
              { value: 'fixed', label: 'Fixed' },
              { value: 'local', label: 'Local' },
            ]}
          />
        </div>
      )}
    </PropertySection>
  );
}

export default BackgroundSection;
