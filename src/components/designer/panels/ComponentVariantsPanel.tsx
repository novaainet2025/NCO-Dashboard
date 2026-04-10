/**
 * Component Variants Panel
 *
 * Figma-style component variants management
 * Create, edit, and manage component variants and their properties
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  Component, Plus, Trash2, ChevronDown, ChevronRight,
  Edit2, Copy, Check, Settings, Layers, Box,
  ToggleLeft, List, Shuffle
} from 'lucide-react';
import type {
  DesignElement,
  ComponentDefinition,
  ComponentVariant,
  VariantProperty,
  VariantPropertyType
} from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface ComponentVariantsPanelProps {
  element: DesignElement | null;
  elements: DesignElement[];
  components: ComponentDefinition[];
  onCreateComponent: (element: DesignElement, name: string) => void;
  onUpdateComponent: (component: ComponentDefinition) => void;
  onDeleteComponent: (componentId: string) => void;
  onApplyVariant: (elementId: string, componentId: string, variantId: string) => void;
}

// ============================================================================
// Property Type Icons
// ============================================================================

function PropertyTypeIcon({ type }: { type: VariantPropertyType }) {
  switch (type) {
    case 'boolean':
      return <ToggleLeft className="w-4 h-4 text-green-500" />;
    case 'enum':
      return <List className="w-4 h-4 text-blue-500" />;
    case 'instance-swap':
      return <Shuffle className="w-4 h-4 text-purple-500" />;
    default:
      return <Box className="w-4 h-4 text-gray-500" />;
  }
}

// ============================================================================
// Variant Property Editor
// ============================================================================

interface VariantPropertyEditorProps {
  property: VariantProperty;
  onUpdate: (property: VariantProperty) => void;
  onDelete: () => void;
}

function VariantPropertyEditor({ property, onUpdate, onDelete }: VariantPropertyEditorProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        <PropertyTypeIcon type={property.type} />
        <span className="text-sm font-medium flex-1">{property.name}</span>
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
          {/* Name */}
          <div className="pt-2">
            <label className="block text-xs text-gray-500 mb-1">Property Name</label>
            <input
              type="text"
              value={property.name}
              onChange={(e) => onUpdate({ ...property, name: e.target.value })}
              className="w-full px-2 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Type */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">Type</label>
            <select
              value={property.type}
              onChange={(e) => onUpdate({ ...property, type: e.target.value as VariantPropertyType })}
              className="w-full px-2 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="boolean">Boolean (On/Off)</option>
              <option value="enum">Enum (Multiple options)</option>
              <option value="instance-swap">Instance Swap</option>
            </select>
          </div>

          {/* Options (for enum) */}
          {property.type === 'enum' && (
            <div>
              <label className="block text-xs text-gray-500 mb-1">Options (comma separated)</label>
              <input
                type="text"
                value={property.options?.join(', ') || ''}
                onChange={(e) => onUpdate({
                  ...property,
                  options: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                })}
                placeholder="Option 1, Option 2, Option 3"
                className="w-full px-2 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Default Value */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">Default Value</label>
            {property.type === 'boolean' ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={property.defaultValue === true || property.defaultValue === 'true'}
                  onChange={(e) => onUpdate({ ...property, defaultValue: e.target.checked })}
                  className="rounded border-gray-300 text-blue-500 focus:ring-blue-500"
                />
                <span className="text-sm">Enabled by default</span>
              </label>
            ) : property.type === 'enum' && property.options ? (
              <select
                value={String(property.defaultValue)}
                onChange={(e) => onUpdate({ ...property, defaultValue: e.target.value })}
                className="w-full px-2 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {property.options.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={String(property.defaultValue)}
                onChange={(e) => onUpdate({ ...property, defaultValue: e.target.value })}
                className="w-full px-2 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Component Card
// ============================================================================

interface ComponentCardProps {
  component: ComponentDefinition;
  isSelected: boolean;
  onSelect: () => void;
  onUpdate: (component: ComponentDefinition) => void;
  onDelete: () => void;
}

function ComponentCard({ component, isSelected, onSelect, onUpdate, onDelete }: ComponentCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div
      className={`rounded-lg border overflow-hidden ${
        isSelected
          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
      }`}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer"
        onClick={onSelect}
      >
        <Component className="w-4 h-4 text-pink-500" />
        {isEditing ? (
          <input
            type="text"
            value={component.name}
            onChange={(e) => onUpdate({ ...component, name: e.target.value })}
            onBlur={() => setIsEditing(false)}
            onClick={(e) => e.stopPropagation()}
            autoFocus
            className="flex-1 px-1 py-0.5 text-sm bg-white dark:bg-gray-900 border border-blue-500 rounded focus:outline-none"
          />
        ) : (
          <span className="flex-1 text-sm font-medium">{component.name}</span>
        )}
        <span className="text-xs text-gray-500">
          {component.variants.length} variant{component.variants.length !== 1 ? 's' : ''}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); setIsExpanded(!isExpanded); }}
          className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
        >
          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-3 pb-3 border-t border-gray-200 dark:border-gray-700">
          {/* Properties */}
          <div className="mt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-gray-500">Properties</span>
              <button
                onClick={() => {
                  const newProperty: VariantProperty = {
                    name: `Property ${component.variantProperties.length + 1}`,
                    type: 'enum',
                    defaultValue: 'Default',
                    options: ['Default', 'Option 2'],
                  };
                  onUpdate({
                    ...component,
                    variantProperties: [...component.variantProperties, newProperty],
                  });
                }}
                className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            <div className="space-y-2">
              {component.variantProperties.map((prop, index) => (
                <VariantPropertyEditor
                  key={`${prop.name}-${index}`}
                  property={prop}
                  onUpdate={(updated) => {
                    const props = [...component.variantProperties];
                    props[index] = updated;
                    onUpdate({ ...component, variantProperties: props });
                  }}
                  onDelete={() => {
                    const props = component.variantProperties.filter((_, i) => i !== index);
                    onUpdate({ ...component, variantProperties: props });
                  }}
                />
              ))}
              {component.variantProperties.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-2">
                  No variant properties defined
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setIsEditing(true)}
              className="flex-1 px-2 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
            >
              <Edit2 className="w-3 h-3 inline mr-1" />
              Rename
            </button>
            <button
              onClick={onDelete}
              className="flex-1 px-2 py-1.5 text-xs font-medium text-red-600 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded"
            >
              <Trash2 className="w-3 h-3 inline mr-1" />
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function ComponentVariantsPanel({
  element,
  elements,
  components,
  onCreateComponent,
  onUpdateComponent,
  onDeleteComponent,
  onApplyVariant
}: ComponentVariantsPanelProps) {
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [newComponentName, setNewComponentName] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  const selectedComponent = useMemo(() => {
    return components.find(c => c.id === selectedComponentId);
  }, [components, selectedComponentId]);

  const handleCreateComponent = useCallback(() => {
    if (!element || !newComponentName.trim()) return;
    onCreateComponent(element, newComponentName.trim());
    setNewComponentName('');
    setShowCreateDialog(false);
  }, [element, newComponentName, onCreateComponent]);

  // No element selected
  if (!element) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center">
        <Component className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Select an element to create or manage component variants
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Component className="w-4 h-4 text-pink-500" />
          <span className="text-sm font-medium">Components</span>
          <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">
            {components.length}
          </span>
        </div>
        <button
          onClick={() => setShowCreateDialog(true)}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
        >
          <Plus className="w-3.5 h-3.5" />
          Create
        </button>
      </div>

      {/* Create Dialog */}
      {showCreateDialog && (
        <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700 bg-blue-50 dark:bg-blue-900/20">
          <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
            Create component from "{element.name}"
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={newComponentName}
              onChange={(e) => setNewComponentName(e.target.value)}
              placeholder="Component name"
              autoFocus
              className="flex-1 px-2 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateComponent();
                if (e.key === 'Escape') setShowCreateDialog(false);
              }}
            />
            <button
              onClick={handleCreateComponent}
              disabled={!newComponentName.trim()}
              className="px-3 py-1.5 text-sm font-medium bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 text-white rounded"
            >
              Create
            </button>
            <button
              onClick={() => setShowCreateDialog(false)}
              className="px-2 py-1.5 text-sm text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {components.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 text-center h-full">
            <Layers className="w-10 h-10 text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
              No components yet
            </p>
            <button
              onClick={() => setShowCreateDialog(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-blue-500 hover:bg-blue-600 text-white rounded-lg"
            >
              <Plus className="w-4 h-4" />
              Create Component
            </button>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {components.map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
                isSelected={selectedComponentId === component.id}
                onSelect={() => setSelectedComponentId(
                  selectedComponentId === component.id ? null : component.id
                )}
                onUpdate={onUpdateComponent}
                onDelete={() => onDeleteComponent(component.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer - Apply Variant */}
      {selectedComponent && selectedComponent.variants.length > 0 && (
        <div className="border-t border-gray-200 dark:border-gray-700 px-3 py-2">
          <p className="text-xs text-gray-500 mb-2">Apply Variant</p>
          <div className="flex flex-wrap gap-1">
            {selectedComponent.variants.map((variant) => (
              <button
                key={variant.id}
                onClick={() => onApplyVariant(element.id, selectedComponent.id, variant.id)}
                className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
              >
                {variant.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default ComponentVariantsPanel;
