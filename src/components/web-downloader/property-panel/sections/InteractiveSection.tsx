/**
 * InteractiveSection - Display and edit interactive styles
 *
 * Shows extracted hover effects, animations, and transitions
 * Allows users to view and copy interactive CSS code
 */

import React, { useState, useMemo } from 'react';
import {
  MousePointer2,
  Sparkles,
  Timer,
  Copy,
  ChevronDown,
  ChevronRight,
  Code2,
  Play,
  Pause,
  Eye,
} from 'lucide-react';
import type {
  InteractiveStyles,
  ExtractedAnimation,
  ExtractedTransition,
  ExtractedCSSRule,
} from '../../preview-editor/types';

interface InteractiveSectionProps {
  interactiveStyles?: InteractiveStyles;
  onCopyCSS?: (css: string) => void;
}

export function InteractiveSection({
  interactiveStyles,
  onCopyCSS,
}: InteractiveSectionProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    hover: true,
    animations: true,
    transitions: true,
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Check if there are any interactive styles
  const hasInteractiveStyles = useMemo(() => {
    if (!interactiveStyles) return false;
    return (
      (interactiveStyles.hover && Object.keys(interactiveStyles.hover).length > 0) ||
      (interactiveStyles.active && Object.keys(interactiveStyles.active).length > 0) ||
      (interactiveStyles.focus && Object.keys(interactiveStyles.focus).length > 0) ||
      (interactiveStyles.animations && interactiveStyles.animations.length > 0) ||
      (interactiveStyles.transitions && interactiveStyles.transitions.length > 0)
    );
  }, [interactiveStyles]);

  // Generate CSS text for copying
  const generateHoverCSS = () => {
    if (!interactiveStyles?.hover) return '';
    const props = Object.entries(interactiveStyles.hover)
      .map(([key, value]) => `  ${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value};`)
      .join('\n');
    return `/* :hover styles */\n.element:hover {\n${props}\n}`;
  };

  const generateAnimationCSS = () => {
    if (!interactiveStyles?.animations?.length) return '';
    return interactiveStyles.animations
      .map(anim => `/* Animation: ${anim.name} */\n${anim.keyframes}`)
      .join('\n\n');
  };

  const generateTransitionCSS = () => {
    if (!interactiveStyles?.transitions?.length) return '';
    const transitions = interactiveStyles.transitions
      .map(t => `${t.property} ${t.duration} ${t.timingFunction} ${t.delay}`)
      .join(', ');
    return `/* Transitions */\ntransition: ${transitions};`;
  };

  const copyAllInteractiveCSS = () => {
    const parts = [
      generateHoverCSS(),
      generateAnimationCSS(),
      generateTransitionCSS(),
    ].filter(Boolean);
    const css = parts.join('\n\n');
    onCopyCSS?.(css);
    navigator.clipboard.writeText(css);
  };

  if (!hasInteractiveStyles) {
    return (
      <div className="p-3 text-center text-gray-500 text-xs">
        <MousePointer2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p>인터렉티브 스타일 없음</p>
        <p className="text-[10px] mt-1">
          :hover, 애니메이션, 트랜지션이<br/>
          감지되지 않았습니다
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Copy All Button */}
      <button
        onClick={copyAllInteractiveCSS}
        className="w-full px-3 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white text-xs rounded flex items-center justify-center gap-2"
      >
        <Copy className="w-3 h-3" />
        전체 인터렉티브 CSS 복사
      </button>

      {/* Hover Styles */}
      {interactiveStyles?.hover && Object.keys(interactiveStyles.hover).length > 0 && (
        <div className="border border-gray-700 rounded overflow-hidden">
          <button
            onClick={() => toggleSection('hover')}
            className="w-full px-3 py-2 bg-gray-800 flex items-center justify-between text-xs"
          >
            <span className="flex items-center gap-2">
              <MousePointer2 className="w-3 h-3 text-blue-400" />
              <span>:hover 스타일</span>
              <span className="text-gray-500">
                ({Object.keys(interactiveStyles.hover).length})
              </span>
            </span>
            {expandedSections.hover ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
          {expandedSections.hover && (
            <div className="p-2 bg-gray-900/50 space-y-1">
              {Object.entries(interactiveStyles.hover).map(([prop, value]) => (
                <div key={prop} className="flex items-center justify-between text-[10px]">
                  <span className="text-purple-400 font-mono">
                    {prop.replace(/([A-Z])/g, '-$1').toLowerCase()}
                  </span>
                  <span className="text-gray-300 font-mono truncate max-w-[120px]" title={value}>
                    {value}
                  </span>
                </div>
              ))}
              <button
                onClick={() => {
                  const css = generateHoverCSS();
                  navigator.clipboard.writeText(css);
                  onCopyCSS?.(css);
                }}
                className="w-full mt-2 px-2 py-1 bg-gray-700 hover:bg-gray-600 text-[10px] rounded flex items-center justify-center gap-1"
              >
                <Copy className="w-2.5 h-2.5" />
                :hover CSS 복사
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Styles */}
      {interactiveStyles?.active && Object.keys(interactiveStyles.active).length > 0 && (
        <div className="border border-gray-700 rounded overflow-hidden">
          <button
            onClick={() => toggleSection('active')}
            className="w-full px-3 py-2 bg-gray-800 flex items-center justify-between text-xs"
          >
            <span className="flex items-center gap-2">
              <Play className="w-3 h-3 text-green-400" />
              <span>:active 스타일</span>
              <span className="text-gray-500">
                ({Object.keys(interactiveStyles.active).length})
              </span>
            </span>
            {expandedSections.active ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
          {expandedSections.active && (
            <div className="p-2 bg-gray-900/50 space-y-1">
              {Object.entries(interactiveStyles.active).map(([prop, value]) => (
                <div key={prop} className="flex items-center justify-between text-[10px]">
                  <span className="text-green-400 font-mono">
                    {prop.replace(/([A-Z])/g, '-$1').toLowerCase()}
                  </span>
                  <span className="text-gray-300 font-mono truncate max-w-[120px]" title={value}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Focus Styles */}
      {interactiveStyles?.focus && Object.keys(interactiveStyles.focus).length > 0 && (
        <div className="border border-gray-700 rounded overflow-hidden">
          <button
            onClick={() => toggleSection('focus')}
            className="w-full px-3 py-2 bg-gray-800 flex items-center justify-between text-xs"
          >
            <span className="flex items-center gap-2">
              <Eye className="w-3 h-3 text-yellow-400" />
              <span>:focus 스타일</span>
              <span className="text-gray-500">
                ({Object.keys(interactiveStyles.focus).length})
              </span>
            </span>
            {expandedSections.focus ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
          {expandedSections.focus && (
            <div className="p-2 bg-gray-900/50 space-y-1">
              {Object.entries(interactiveStyles.focus).map(([prop, value]) => (
                <div key={prop} className="flex items-center justify-between text-[10px]">
                  <span className="text-yellow-400 font-mono">
                    {prop.replace(/([A-Z])/g, '-$1').toLowerCase()}
                  </span>
                  <span className="text-gray-300 font-mono truncate max-w-[120px]" title={value}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Animations */}
      {interactiveStyles?.animations && interactiveStyles.animations.length > 0 && (
        <div className="border border-gray-700 rounded overflow-hidden">
          <button
            onClick={() => toggleSection('animations')}
            className="w-full px-3 py-2 bg-gray-800 flex items-center justify-between text-xs"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-3 h-3 text-pink-400" />
              <span>애니메이션</span>
              <span className="text-gray-500">
                ({interactiveStyles.animations.length})
              </span>
            </span>
            {expandedSections.animations ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
          {expandedSections.animations && (
            <div className="p-2 bg-gray-900/50 space-y-2">
              {interactiveStyles.animations.map((anim, idx) => (
                <div key={idx} className="border border-gray-700 rounded p-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-pink-400 text-xs font-medium">{anim.name}</span>
                    <span className="text-[10px] text-gray-500">
                      {anim.duration} {anim.timingFunction}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-400 space-y-0.5">
                    <div>Duration: <span className="text-gray-300">{anim.duration}</span></div>
                    <div>Timing: <span className="text-gray-300">{anim.timingFunction}</span></div>
                    <div>Delay: <span className="text-gray-300">{anim.delay}</span></div>
                    <div>Iterations: <span className="text-gray-300">{anim.iterationCount}</span></div>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(anim.keyframes);
                      onCopyCSS?.(anim.keyframes);
                    }}
                    className="w-full mt-2 px-2 py-1 bg-gray-700 hover:bg-gray-600 text-[10px] rounded flex items-center justify-center gap-1"
                  >
                    <Code2 className="w-2.5 h-2.5" />
                    @keyframes 복사
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Transitions */}
      {interactiveStyles?.transitions && interactiveStyles.transitions.length > 0 && (
        <div className="border border-gray-700 rounded overflow-hidden">
          <button
            onClick={() => toggleSection('transitions')}
            className="w-full px-3 py-2 bg-gray-800 flex items-center justify-between text-xs"
          >
            <span className="flex items-center gap-2">
              <Timer className="w-3 h-3 text-cyan-400" />
              <span>트랜지션</span>
              <span className="text-gray-500">
                ({interactiveStyles.transitions.length})
              </span>
            </span>
            {expandedSections.transitions ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
          {expandedSections.transitions && (
            <div className="p-2 bg-gray-900/50 space-y-1">
              {interactiveStyles.transitions.map((trans, idx) => (
                <div key={idx} className="flex items-center justify-between text-[10px] py-1 border-b border-gray-800 last:border-0">
                  <span className="text-cyan-400 font-mono">{trans.property}</span>
                  <span className="text-gray-400">
                    {trans.duration} {trans.timingFunction}
                  </span>
                </div>
              ))}
              <button
                onClick={() => {
                  const css = generateTransitionCSS();
                  navigator.clipboard.writeText(css);
                  onCopyCSS?.(css);
                }}
                className="w-full mt-2 px-2 py-1 bg-gray-700 hover:bg-gray-600 text-[10px] rounded flex items-center justify-center gap-1"
              >
                <Copy className="w-2.5 h-2.5" />
                transition CSS 복사
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
