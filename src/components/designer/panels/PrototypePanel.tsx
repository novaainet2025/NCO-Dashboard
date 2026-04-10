/**
 * Prototype Panel
 *
 * Figma-style prototype interaction editor
 * Supports triggers, actions, transitions, and prototype flows
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  MousePointer2, Play, Link2, ArrowRight, Settings2,
  ChevronDown, ChevronRight, Plus, Trash2, ExternalLink,
  Zap, Timer, Move, CornerUpRight, Variable, Scroll,
  MousePointerClick, Hand
} from 'lucide-react';
import type {
  DesignElement,
  PrototypeInteraction,
  InteractionTrigger,
  InteractionAction,
  TransitionType,
  TransitionEasing,
  TransitionConfig
} from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface PrototypePanelProps {
  element: DesignElement | null;
  elements: DesignElement[];
  onUpdate: (id: string, updates: Partial<DesignElement>) => void;
}

interface CollapsibleSectionProps {
  title: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

// ============================================================================
// Constants
// ============================================================================

const TRIGGERS: { value: InteractionTrigger; label: string; icon: React.ReactNode }[] = [
  { value: 'click', label: 'On Click', icon: <MousePointerClick className="w-4 h-4" /> },
  { value: 'hover', label: 'While Hovering', icon: <MousePointer2 className="w-4 h-4" /> },
  { value: 'press', label: 'While Pressing', icon: <Hand className="w-4 h-4" /> },
  { value: 'mouseEnter', label: 'Mouse Enter', icon: <CornerUpRight className="w-4 h-4" /> },
  { value: 'mouseLeave', label: 'Mouse Leave', icon: <CornerUpRight className="w-4 h-4 rotate-180" /> },
  { value: 'drag', label: 'On Drag', icon: <Move className="w-4 h-4" /> },
  { value: 'keyDown', label: 'Key Down', icon: <Zap className="w-4 h-4" /> },
];

const ACTIONS: { value: InteractionAction; label: string; icon: React.ReactNode }[] = [
  { value: 'navigate', label: 'Navigate to', icon: <ArrowRight className="w-4 h-4" /> },
  { value: 'overlay', label: 'Open Overlay', icon: <ExternalLink className="w-4 h-4" /> },
  { value: 'swap', label: 'Swap with', icon: <Link2 className="w-4 h-4" /> },
  { value: 'scroll', label: 'Scroll to', icon: <Scroll className="w-4 h-4" /> },
  { value: 'openUrl', label: 'Open Link', icon: <ExternalLink className="w-4 h-4" /> },
  { value: 'setVariable', label: 'Set Variable', icon: <Variable className="w-4 h-4" /> },
];

const TRANSITIONS: { value: TransitionType; label: string }[] = [
  { value: 'instant', label: 'Instant' },
  { value: 'dissolve', label: 'Dissolve' },
  { value: 'smartAnimate', label: 'Smart Animate' },
  { value: 'moveIn', label: 'Move In' },
  { value: 'moveOut', label: 'Move Out' },
  { value: 'push', label: 'Push' },
  { value: 'slideIn', label: 'Slide In' },
  { value: 'slideOut', label: 'Slide Out' },
];

const EASINGS: { value: TransitionEasing; label: string }[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'ease', label: 'Ease' },
  { value: 'easeIn', label: 'Ease In' },
  { value: 'easeOut', label: 'Ease Out' },
  { value: 'easeInOut', label: 'Ease In Out' },
  { value: 'spring', label: 'Spring' },
];

const DIRECTIONS = [
  { value: 'left', label: '←' },
  { value: 'right', label: '→' },
  { value: 'top', label: '↑' },
  { value: 'bottom', label: '↓' },
] as const;

// ============================================================================
// Collapsible Section Component
// ============================================================================

function CollapsibleSection({ title, icon, defaultOpen = true, children }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-gray-200 dark:border-gray-700">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
      >
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        {icon}
        <span>{title}</span>
      </button>
      {isOpen && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

// ============================================================================
// Select Component
// ============================================================================

interface SelectProps<T extends string> {
  value: T;
  options: { value: T; label: string; icon?: React.ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
}

function Select<T extends string>({ value, options, onChange, className = '' }: SelectProps<T>) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={`w-full px-2 py-1.5 text-sm bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 ${className}`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

// ============================================================================
// Interaction Editor Component
// ============================================================================

interface InteractionEditorProps {
  interaction: PrototypeInteraction;
  frames: DesignElement[];
  onUpdate: (updates: Partial<PrototypeInteraction>) => void;
  onDelete: () => void;
}

function InteractionEditor({ interaction, frames, onUpdate, onDelete }: InteractionEditorProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const triggerInfo = TRIGGERS.find(t => t.value === interaction.trigger);
  const actionInfo = ACTIONS.find(a => a.value === interaction.action);

  const needsTargetFrame = ['navigate', 'overlay', 'swap'].includes(interaction.action);
  const needsTransition = interaction.action !== 'setVariable';
  const needsUrl = interaction.action === 'openUrl';
  const needsDirection = ['moveIn', 'moveOut', 'push', 'slideIn', 'slideOut'].includes(interaction.transition?.type || '');

  return (
    <div className="bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800"
      >
        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {triggerInfo?.icon}
          <span className="text-xs font-medium truncate">{triggerInfo?.label}</span>
          <ArrowRight className="w-3 h-3 text-gray-400" />
          {actionInfo?.icon}
          <span className="text-xs font-medium truncate">{actionInfo?.label}</span>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-gray-400 hover:text-red-500"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Editor */}
      {isExpanded && (
        <div className="px-3 pb-3 space-y-3 border-t border-gray-200 dark:border-gray-700">
          {/* Trigger */}
          <div className="pt-2">
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Trigger</label>
            <Select
              value={interaction.trigger}
              options={TRIGGERS}
              onChange={(trigger) => onUpdate({ trigger })}
            />
          </div>

          {/* Action */}
          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Action</label>
            <Select
              value={interaction.action}
              options={ACTIONS}
              onChange={(action) => onUpdate({ action })}
            />
          </div>

          {/* Target Frame */}
          {needsTargetFrame && (
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Target Frame</label>
              <select
                value={interaction.targetFrameId || ''}
                onChange={(e) => onUpdate({ targetFrameId: e.target.value || undefined })}
                className="w-full px-2 py-1.5 text-sm bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">Select frame...</option>
                {frames.map((frame) => (
                  <option key={frame.id} value={frame.id}>
                    {frame.name || `Frame ${frame.id.slice(-4)}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* URL */}
          {needsUrl && (
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">URL</label>
              <input
                type="url"
                value={interaction.url || ''}
                onChange={(e) => onUpdate({ url: e.target.value })}
                placeholder="https://example.com"
                className="w-full px-2 py-1.5 text-sm bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Transition */}
          {needsTransition && (
            <>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Animation</label>
                <Select
                  value={interaction.transition?.type || 'instant'}
                  options={TRANSITIONS}
                  onChange={(type) => onUpdate({
                    transition: { ...interaction.transition, type, duration: interaction.transition?.duration || 300, easing: interaction.transition?.easing || 'ease' } as TransitionConfig
                  })}
                />
              </div>

              {interaction.transition?.type !== 'instant' && (
                <>
                  {/* Direction */}
                  {needsDirection && (
                    <div>
                      <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Direction</label>
                      <div className="flex gap-1">
                        {DIRECTIONS.map((dir) => (
                          <button
                            key={dir.value}
                            onClick={() => onUpdate({
                              transition: { ...interaction.transition!, direction: dir.value }
                            })}
                            className={`flex-1 py-1.5 text-sm rounded border ${
                              interaction.transition?.direction === dir.value
                                ? 'bg-blue-500 border-blue-500 text-white'
                                : 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700'
                            }`}
                          >
                            {dir.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Duration */}
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Duration</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="0"
                        max="1000"
                        step="50"
                        value={interaction.transition?.duration || 300}
                        onChange={(e) => onUpdate({
                          transition: { ...interaction.transition!, duration: parseInt(e.target.value) }
                        })}
                        className="flex-1"
                      />
                      <span className="text-xs text-gray-500 w-12 text-right">
                        {interaction.transition?.duration || 300}ms
                      </span>
                    </div>
                  </div>

                  {/* Easing */}
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Easing</label>
                    <Select
                      value={interaction.transition?.easing || 'ease'}
                      options={EASINGS}
                      onChange={(easing) => onUpdate({
                        transition: { ...interaction.transition!, easing }
                      })}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function PrototypePanel({ element, elements, onUpdate }: PrototypePanelProps) {
  // Get all frames for target selection
  const frames = useMemo(() => {
    return elements.filter(el => el.type === 'frame' && el.id !== element?.id);
  }, [elements, element?.id]);

  // Generate unique ID
  const generateId = useCallback(() => {
    return `int_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }, []);

  // Add new interaction
  const handleAddInteraction = useCallback(() => {
    if (!element) return;

    const newInteraction: PrototypeInteraction = {
      id: generateId(),
      trigger: 'click',
      action: 'navigate',
      transition: {
        type: 'dissolve',
        duration: 300,
        easing: 'ease',
      },
    };

    const interactions = [...(element.interactions || []), newInteraction];
    onUpdate(element.id, { interactions });
  }, [element, generateId, onUpdate]);

  // Update interaction
  const handleUpdateInteraction = useCallback((interactionId: string, updates: Partial<PrototypeInteraction>) => {
    if (!element) return;

    const interactions = (element.interactions || []).map(int =>
      int.id === interactionId ? { ...int, ...updates } : int
    );
    onUpdate(element.id, { interactions });
  }, [element, onUpdate]);

  // Delete interaction
  const handleDeleteInteraction = useCallback((interactionId: string) => {
    if (!element) return;

    const interactions = (element.interactions || []).filter(int => int.id !== interactionId);
    onUpdate(element.id, { interactions });
  }, [element, onUpdate]);

  // No element selected
  if (!element) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center">
        <Play className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Select an element to add prototype interactions
        </p>
      </div>
    );
  }

  const interactions = element.interactions || [];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-purple-500" />
          <span className="text-sm font-medium">Interactions</span>
          <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">
            {interactions.length}
          </span>
        </div>
        <button
          onClick={handleAddInteraction}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {interactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 text-center">
            <MousePointer2 className="w-10 h-10 text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
              No interactions yet
            </p>
            <button
              onClick={handleAddInteraction}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-blue-500 hover:bg-blue-600 text-white rounded-lg"
            >
              <Plus className="w-4 h-4" />
              Add Interaction
            </button>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {interactions.map((interaction) => (
              <InteractionEditor
                key={interaction.id}
                interaction={interaction}
                frames={frames}
                onUpdate={(updates) => handleUpdateInteraction(interaction.id, updates)}
                onDelete={() => handleDeleteInteraction(interaction.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer - Quick Actions */}
      {interactions.length > 0 && (
        <div className="border-t border-gray-200 dark:border-gray-700 px-3 py-2">
          <CollapsibleSection
            title="Flow Settings"
            icon={<Settings2 className="w-4 h-4" />}
            defaultOpen={false}
          >
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Starting Point</span>
                <input
                  type="checkbox"
                  checked={element.isStartingPoint || false}
                  onChange={(e) => onUpdate(element.id, { isStartingPoint: e.target.checked } as Partial<DesignElement>)}
                  className="rounded border-gray-300 text-blue-500 focus:ring-blue-500"
                />
              </div>
              <p className="text-xs text-gray-400">
                Mark this frame as the starting point for the prototype flow.
              </p>
            </div>
          </CollapsibleSection>
        </div>
      )}
    </div>
  );
}

export default PrototypePanel;
