/**
 * VibeLayerPanel - Figma-style Layer Management
 *
 * Displays component tree as draggable layers with:
 * - Visibility toggle
 * - Lock toggle
 * - Drag reorder
 * - Click to select
 * Based on onlook + december patterns.
 */

import { memo, useState, useCallback } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ChevronRight,
  ChevronDown,
  Box,
  Type,
  Image,
  Layout,
  MousePointer2,
  Trash2,
  GripVertical,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ============================================================================
// Types
// ============================================================================

export interface LayerItem {
  id: string;
  name: string;
  type: 'div' | 'section' | 'text' | 'image' | 'button' | 'component' | 'other';
  visible: boolean;
  locked: boolean;
  children?: LayerItem[];
  /** Source file and line */
  source?: string;
  /** Depth level for indentation */
  depth: number;
}

interface VibeLayerPanelProps {
  layers?: LayerItem[];
  selectedLayerId?: string | null;
  onSelectLayer?: (id: string) => void;
  onToggleVisibility?: (id: string) => void;
  onToggleLock?: (id: string) => void;
  onDeleteLayer?: (id: string) => void;
  onReorderLayers?: (sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => void;
}

// ============================================================================
// Icon Map
// ============================================================================

const TYPE_ICONS: Record<LayerItem['type'], React.ElementType> = {
  div: Box,
  section: Layout,
  text: Type,
  image: Image,
  button: MousePointer2,
  component: Layout,
  other: Box,
};

const TYPE_COLORS: Record<LayerItem['type'], string> = {
  div: 'text-blue-400',
  section: 'text-purple-400',
  text: 'text-green-400',
  image: 'text-amber-400',
  button: 'text-cyan-400',
  component: 'text-pink-400',
  other: 'text-gray-400',
};

// ============================================================================
// Layer Row Component
// ============================================================================

const LayerRow = memo(function LayerRow({
  layer,
  isSelected,
  isExpanded,
  hasChildren,
  onSelect,
  onToggleExpand,
  onToggleVisibility,
  onToggleLock,
  onDelete,
}: {
  layer: LayerItem;
  isSelected: boolean;
  isExpanded: boolean;
  hasChildren: boolean;
  onSelect: () => void;
  onToggleExpand: () => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const Icon = TYPE_ICONS[layer.type];
  const iconColor = TYPE_COLORS[layer.type];

  return (
    <div
      className={`group flex items-center gap-1 px-2 py-1 text-xs cursor-pointer transition-colors ${
        isSelected
          ? 'bg-blue-500/20 border-l-2 border-blue-400'
          : 'hover:bg-white/5 border-l-2 border-transparent'
      }`}
      style={{ paddingLeft: `${layer.depth * 16 + 8}px` }}
      onClick={onSelect}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Drag handle */}
      <GripVertical className="w-3 h-3 text-gray-600 opacity-0 group-hover:opacity-100 cursor-grab flex-shrink-0" />

      {/* Expand toggle */}
      {hasChildren ? (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleExpand(); }}
          className="p-0.5 hover:bg-white/10 rounded flex-shrink-0"
        >
          {isExpanded ? (
            <ChevronDown className="w-3 h-3 text-muted-foreground" />
          ) : (
            <ChevronRight className="w-3 h-3 text-muted-foreground" />
          )}
        </button>
      ) : (
        <div className="w-4" />
      )}

      {/* Type icon */}
      <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${iconColor}`} />

      {/* Name */}
      <span className={`flex-1 truncate ${layer.visible ? 'text-gray-200' : 'text-gray-500 line-through'}`}>
        {layer.name}
      </span>

      {/* Actions (visible on hover) */}
      {isHovered && (
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); onToggleVisibility(); }}
            className="p-0.5 hover:bg-white/10 rounded"
            title={layer.visible ? 'Hide' : 'Show'}
          >
            {layer.visible ? (
              <Eye className="w-3 h-3 text-muted-foreground" />
            ) : (
              <EyeOff className="w-3 h-3 text-gray-600" />
            )}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onToggleLock(); }}
            className="p-0.5 hover:bg-white/10 rounded"
            title={layer.locked ? 'Unlock' : 'Lock'}
          >
            {layer.locked ? (
              <Lock className="w-3 h-3 text-amber-400" />
            ) : (
              <Unlock className="w-3 h-3 text-muted-foreground" />
            )}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-0.5 hover:bg-red-500/20 rounded"
            title="Delete"
          >
            <Trash2 className="w-3 h-3 text-red-400" />
          </button>
        </div>
      )}
    </div>
  );
});

// ============================================================================
// Main Panel Component
// ============================================================================

export const VibeLayerPanel = memo(function VibeLayerPanel({
  layers = [],
  selectedLayerId = null,
  onSelectLayer = () => {},
  onToggleVisibility = () => {},
  onToggleLock = () => {},
  onDeleteLayer = () => {},
  onReorderLayers = () => {},
}: VibeLayerPanelProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Flatten layers for rendering
  const flattenLayers = useCallback((items: LayerItem[]): LayerItem[] => {
    const result: LayerItem[] = [];
    for (const item of items) {
      result.push(item);
      if (item.children && expandedIds.has(item.id)) {
        result.push(...flattenLayers(item.children));
      }
    }
    return result;
  }, [expandedIds]);

  const flatLayers = flattenLayers(layers);

  return (
    <div className="flex flex-col h-full bg-[#0d0d1a] border-r border-white/5">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <span className="text-xs font-semibold text-gray-300">Layers</span>
        <span className="text-[10px] text-muted-foreground">{flatLayers.length}</span>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto">
        {flatLayers.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground">
            No elements detected
          </div>
        ) : (
          <AnimatePresence>
            {flatLayers.map((layer) => (
              <motion.div
                key={layer.id}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <LayerRow
                  layer={layer}
                  isSelected={selectedLayerId === layer.id}
                  isExpanded={expandedIds.has(layer.id)}
                  hasChildren={!!layer.children && layer.children.length > 0}
                  onSelect={() => onSelectLayer(layer.id)}
                  onToggleExpand={() => toggleExpand(layer.id)}
                  onToggleVisibility={() => onToggleVisibility(layer.id)}
                  onToggleLock={() => onToggleLock(layer.id)}
                  onDelete={() => onDeleteLayer(layer.id)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
});

VibeLayerPanel.displayName = 'VibeLayerPanel';
export default VibeLayerPanel;
