/**
 * PrototypePlayer - Interactive Prototype Preview
 *
 * Runs prototype interactions in a preview mode
 * Supports navigation, overlays, transitions, and state management
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play, Pause, RotateCcw, X, Maximize2, Minimize2,
  ChevronLeft, ChevronRight, Smartphone, Tablet, Monitor,
  MousePointer2, Hand
} from 'lucide-react';
import type {
  DesignElement,
  PrototypeInteraction,
  TransitionConfig,
  TransitionType
} from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface PrototypePlayerProps {
  elements: DesignElement[];
  startingFrameId?: string;
  onClose: () => void;
}

interface PlayerState {
  currentFrameId: string;
  history: string[];
  historyIndex: number;
  overlays: string[];
  variables: Record<string, unknown>;
}

type DevicePreset = 'desktop' | 'tablet' | 'mobile';

const DEVICE_PRESETS: Record<DevicePreset, { width: number; height: number; label: string }> = {
  desktop: { width: 1440, height: 900, label: 'Desktop' },
  tablet: { width: 768, height: 1024, label: 'Tablet' },
  mobile: { width: 375, height: 812, label: 'Mobile' },
};

// ============================================================================
// Transition Helpers
// ============================================================================

function getTransitionVariants(transition?: TransitionConfig) {
  const type = transition?.type || 'instant';
  const duration = (transition?.duration || 300) / 1000;
  const direction = transition?.direction || 'right';

  const baseTransition = {
    duration,
    ease: getEasing(transition?.easing || 'ease'),
  };

  switch (type) {
    case 'instant':
      return {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
        exit: { opacity: 1 },
        transition: { duration: 0 },
      };

    case 'dissolve':
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: baseTransition,
      };

    case 'smartAnimate':
      return {
        initial: { opacity: 0, scale: 0.95 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.05 },
        transition: baseTransition,
      };

    case 'moveIn':
    case 'slideIn':
      return {
        initial: getDirectionOffset(direction, 100),
        animate: { x: 0, y: 0, opacity: 1 },
        exit: { opacity: 0 },
        transition: baseTransition,
      };

    case 'moveOut':
    case 'slideOut':
      return {
        initial: { x: 0, y: 0, opacity: 1 },
        animate: { x: 0, y: 0, opacity: 1 },
        exit: { ...getDirectionOffset(direction, 100), opacity: 0 },
        transition: baseTransition,
      };

    case 'push':
      return {
        initial: getDirectionOffset(direction, 100),
        animate: { x: 0, y: 0 },
        exit: getDirectionOffset(direction, -100),
        transition: baseTransition,
      };

    default:
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: baseTransition,
      };
  }
}

function getDirectionOffset(direction: string, amount: number) {
  switch (direction) {
    case 'left': return { x: -amount, y: 0, opacity: 0 };
    case 'right': return { x: amount, y: 0, opacity: 0 };
    case 'top': return { x: 0, y: -amount, opacity: 0 };
    case 'bottom': return { x: 0, y: amount, opacity: 0 };
    default: return { x: amount, y: 0, opacity: 0 };
  }
}

function getEasing(easing: string): [number, number, number, number] | 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'circIn' | 'circOut' | 'circInOut' | 'backIn' | 'backOut' | 'backInOut' | 'anticipate' {
  switch (easing) {
    case 'linear': return 'linear';
    case 'ease': return [0.25, 0.1, 0.25, 1];
    case 'easeIn': return 'easeIn';
    case 'easeOut': return 'easeOut';
    case 'easeInOut': return 'easeInOut';
    case 'spring': return 'anticipate';
    default: return [0.25, 0.1, 0.25, 1];
  }
}

// ============================================================================
// Frame Renderer Component
// ============================================================================

interface FrameRendererProps {
  frame: DesignElement;
  elements: DesignElement[];
  onInteraction: (interaction: PrototypeInteraction) => void;
  scale: number;
}

function FrameRenderer({ frame, elements, onInteraction, scale }: FrameRendererProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pressedId, setPressedId] = useState<string | null>(null);

  // Get children of this frame
  const children = useMemo(() => {
    return elements.filter(el => el.parentId === frame.id);
  }, [elements, frame.id]);

  const handleInteraction = useCallback((
    element: DesignElement,
    trigger: PrototypeInteraction['trigger']
  ) => {
    const interaction = element.interactions?.find(i => i.trigger === trigger);
    if (interaction) {
      onInteraction(interaction);
    }
  }, [onInteraction]);

  const renderElement = (element: DesignElement, depth: number = 0): React.ReactNode => {
    const hasInteraction = element.interactions && element.interactions.length > 0;
    const isHovered = hoveredId === element.id;
    const isPressed = pressedId === element.id;

    const style: React.CSSProperties = {
      position: 'absolute',
      left: element.position.x * scale,
      top: element.position.y * scale,
      width: element.size.width * scale,
      height: element.size.height * scale,
      opacity: element.opacity,
      transform: `rotate(${element.rotation}deg)`,
      cursor: hasInteraction ? 'pointer' : 'default',
      borderRadius: typeof element.cornerRadius === 'number'
        ? element.cornerRadius * scale
        : `${(element.cornerRadius.topLeft || 0) * scale}px ${(element.cornerRadius.topRight || 0) * scale}px ${(element.cornerRadius.bottomRight || 0) * scale}px ${(element.cornerRadius.bottomLeft || 0) * scale}px`,
    };

    // Apply fills
    if (element.fills && element.fills.length > 0 && element.fills[0].visible) {
      const fill = element.fills[0];
      if (fill.type === 'solid' && fill.color) {
        style.backgroundColor = `rgba(${fill.color.r * 255}, ${fill.color.g * 255}, ${fill.color.b * 255}, ${fill.color.a})`;
      }
    }

    // Apply strokes
    if (element.strokes && element.strokes.length > 0 && element.strokes[0].visible) {
      const stroke = element.strokes[0];
      if (stroke.color) {
        style.border = `${stroke.width * scale}px solid rgba(${stroke.color.r * 255}, ${stroke.color.g * 255}, ${stroke.color.b * 255}, ${stroke.color.a})`;
      }
    }

    // Hover highlight for interactive elements
    if (hasInteraction && isHovered) {
      style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
    }

    const elementChildren = elements.filter(el => el.parentId === element.id);

    return (
      <div
        key={element.id}
        style={style}
        onMouseEnter={() => {
          setHoveredId(element.id);
          handleInteraction(element, 'mouseEnter');
          handleInteraction(element, 'hover');
        }}
        onMouseLeave={() => {
          setHoveredId(null);
          handleInteraction(element, 'mouseLeave');
        }}
        onMouseDown={() => {
          setPressedId(element.id);
          handleInteraction(element, 'press');
        }}
        onMouseUp={() => {
          setPressedId(null);
        }}
        onClick={() => handleInteraction(element, 'click')}
      >
        {/* Text content */}
        {element.type === 'text' && element.textContent && (
          <span
            style={{
              fontSize: (element.textStyle?.fontSize || 14) * scale,
              fontWeight: element.textStyle?.fontWeight || 400,
              fontFamily: element.textStyle?.fontFamily || 'Inter',
              color: element.fills?.[0]?.type === 'solid' && element.fills[0].color
                ? `rgba(${element.fills[0].color.r * 255}, ${element.fills[0].color.g * 255}, ${element.fills[0].color.b * 255}, ${element.fills[0].color.a})`
                : 'inherit',
            }}
          >
            {element.textContent}
          </span>
        )}

        {/* Image content */}
        {element.type === 'image' && element.imageUrl && (
          <img
            src={element.imageUrl}
            alt={element.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )}

        {/* Children */}
        {elementChildren.map(child => renderElement(child, depth + 1))}
      </div>
    );
  };

  // Get background color from first solid fill
  const getBackgroundColor = () => {
    const fill = frame.fills?.[0];
    if (fill?.visible && fill.type === 'solid' && fill.color) {
      return `rgba(${fill.color.r * 255}, ${fill.color.g * 255}, ${fill.color.b * 255}, ${fill.color.a})`;
    }
    return '#ffffff';
  };

  return (
    <div
      style={{
        position: 'relative',
        width: frame.size.width * scale,
        height: frame.size.height * scale,
        backgroundColor: getBackgroundColor(),
        overflow: 'hidden',
        borderRadius: typeof frame.cornerRadius === 'number'
          ? frame.cornerRadius * scale
          : 0,
      }}
    >
      {children.map(child => renderElement(child, 0))}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function PrototypePlayer({ elements, startingFrameId, onClose }: PrototypePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Get all frames
  const frames = useMemo(() => {
    return elements.filter(el => el.type === 'frame' && !el.parentId);
  }, [elements]);

  // Find starting frame
  const initialFrameId = useMemo(() => {
    if (startingFrameId) return startingFrameId;
    const startingFrame = frames.find(f => f.isStartingPoint);
    return startingFrame?.id || frames[0]?.id || '';
  }, [frames, startingFrameId]);

  // Player state
  const [state, setState] = useState<PlayerState>({
    currentFrameId: initialFrameId,
    history: [initialFrameId],
    historyIndex: 0,
    overlays: [],
    variables: {},
  });

  const [isPlaying, setIsPlaying] = useState(true);
  const [device, setDevice] = useState<DevicePreset>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCursor, setShowCursor] = useState(true);

  const currentFrame = useMemo(() => {
    return frames.find(f => f.id === state.currentFrameId);
  }, [frames, state.currentFrameId]);

  // Calculate scale to fit device
  const scale = useMemo(() => {
    if (!currentFrame || !containerRef.current) return 1;
    const preset = DEVICE_PRESETS[device];
    const containerWidth = containerRef.current.clientWidth - 64;
    const containerHeight = containerRef.current.clientHeight - 64;
    const scaleX = containerWidth / preset.width;
    const scaleY = containerHeight / preset.height;
    return Math.min(scaleX, scaleY, 1);
  }, [currentFrame, device]);

  // Handle interaction
  const handleInteraction = useCallback((interaction: PrototypeInteraction) => {
    if (!isPlaying) return;

    switch (interaction.action) {
      case 'navigate':
        if (interaction.targetFrameId) {
          setState(prev => ({
            ...prev,
            currentFrameId: interaction.targetFrameId!,
            history: [...prev.history.slice(0, prev.historyIndex + 1), interaction.targetFrameId!],
            historyIndex: prev.historyIndex + 1,
          }));
        }
        break;

      case 'overlay':
        if (interaction.targetFrameId) {
          setState(prev => ({
            ...prev,
            overlays: [...prev.overlays, interaction.targetFrameId!],
          }));
        }
        break;

      case 'swap':
        if (interaction.targetFrameId) {
          setState(prev => ({
            ...prev,
            currentFrameId: interaction.targetFrameId!,
          }));
        }
        break;

      case 'openUrl':
        if (interaction.url) {
          window.open(interaction.url, '_blank');
        }
        break;

      case 'setVariable':
        if (interaction.variable) {
          setState(prev => ({
            ...prev,
            variables: {
              ...prev.variables,
              [interaction.variable!.name]: interaction.variable!.value,
            },
          }));
        }
        break;

      case 'scroll':
        // TODO: Implement scroll behavior
        break;
    }
  }, [isPlaying]);

  // Navigation
  const canGoBack = state.historyIndex > 0;
  const canGoForward = state.historyIndex < state.history.length - 1;

  const goBack = useCallback(() => {
    if (canGoBack) {
      setState(prev => ({
        ...prev,
        currentFrameId: prev.history[prev.historyIndex - 1],
        historyIndex: prev.historyIndex - 1,
      }));
    }
  }, [canGoBack]);

  const goForward = useCallback(() => {
    if (canGoForward) {
      setState(prev => ({
        ...prev,
        currentFrameId: prev.history[prev.historyIndex + 1],
        historyIndex: prev.historyIndex + 1,
      }));
    }
  }, [canGoForward]);

  const restart = useCallback(() => {
    setState({
      currentFrameId: initialFrameId,
      history: [initialFrameId],
      historyIndex: 0,
      overlays: [],
      variables: {},
    });
  }, [initialFrameId]);

  const closeOverlay = useCallback(() => {
    setState(prev => ({
      ...prev,
      overlays: prev.overlays.slice(0, -1),
    }));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (state.overlays.length > 0) {
          closeOverlay();
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft' && canGoBack) {
        goBack();
      } else if (e.key === 'ArrowRight' && canGoForward) {
        goForward();
      } else if (e.key === 'r' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        restart();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canGoBack, canGoForward, goBack, goForward, restart, closeOverlay, onClose, state.overlays]);

  // Get current transition config from the interaction that led here
  const currentTransition: TransitionConfig = {
    type: 'dissolve',
    duration: 300,
    easing: 'ease',
  };

  const variants = getTransitionVariants(currentTransition);

  if (frames.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center">
        <div className="text-center text-white">
          <p className="text-lg mb-2">No frames to preview</p>
          <p className="text-sm text-gray-400">Create frames to start prototyping</p>
          <button
            onClick={onClose}
            className="mt-4 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 z-50 bg-gray-900 flex flex-col ${isFullscreen ? '' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-4">
          {/* Navigation */}
          <div className="flex items-center gap-1">
            <button
              onClick={goBack}
              disabled={!canGoBack}
              className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={goForward}
              disabled={!canGoForward}
              className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5 text-white" />
            </button>
          </div>

          {/* Play/Pause */}
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-1.5 rounded hover:bg-gray-700"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 text-white" />
            ) : (
              <Play className="w-5 h-5 text-white" />
            )}
          </button>

          {/* Restart */}
          <button
            onClick={restart}
            className="p-1.5 rounded hover:bg-gray-700"
            title="Restart (Cmd+R)"
          >
            <RotateCcw className="w-5 h-5 text-white" />
          </button>

          {/* Frame info */}
          <span className="text-sm text-gray-400">
            {currentFrame?.name || 'Frame'} ({state.historyIndex + 1}/{state.history.length})
          </span>
        </div>

        <div className="flex items-center gap-4">
          {/* Device selector */}
          <div className="flex items-center gap-1 bg-gray-700 rounded-lg p-1">
            <button
              onClick={() => setDevice('mobile')}
              className={`p-1.5 rounded ${device === 'mobile' ? 'bg-gray-600' : 'hover:bg-gray-600'}`}
              title="Mobile"
            >
              <Smartphone className="w-4 h-4 text-white" />
            </button>
            <button
              onClick={() => setDevice('tablet')}
              className={`p-1.5 rounded ${device === 'tablet' ? 'bg-gray-600' : 'hover:bg-gray-600'}`}
              title="Tablet"
            >
              <Tablet className="w-4 h-4 text-white" />
            </button>
            <button
              onClick={() => setDevice('desktop')}
              className={`p-1.5 rounded ${device === 'desktop' ? 'bg-gray-600' : 'hover:bg-gray-600'}`}
              title="Desktop"
            >
              <Monitor className="w-4 h-4 text-white" />
            </button>
          </div>

          {/* Cursor toggle */}
          <button
            onClick={() => setShowCursor(!showCursor)}
            className={`p-1.5 rounded ${showCursor ? 'bg-gray-700' : 'hover:bg-gray-700'}`}
            title="Toggle cursor"
          >
            {showCursor ? (
              <MousePointer2 className="w-5 h-5 text-white" />
            ) : (
              <Hand className="w-5 h-5 text-white" />
            )}
          </button>

          {/* Fullscreen */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded hover:bg-gray-700"
          >
            {isFullscreen ? (
              <Minimize2 className="w-5 h-5 text-white" />
            ) : (
              <Maximize2 className="w-5 h-5 text-white" />
            )}
          </button>

          {/* Close */}
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-700"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      {/* Preview Area */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center overflow-hidden"
        style={{ cursor: showCursor ? 'default' : 'none' }}
      >
        {/* Device Frame */}
        <div
          className="relative bg-white rounded-lg shadow-2xl overflow-hidden"
          style={{
            width: DEVICE_PRESETS[device].width * scale,
            height: DEVICE_PRESETS[device].height * scale,
          }}
        >
          <AnimatePresence mode="wait">
            {currentFrame && (
              <motion.div
                key={state.currentFrameId}
                initial={variants.initial}
                animate={variants.animate}
                exit={variants.exit}
                transition={variants.transition}
                className="absolute inset-0"
              >
                <FrameRenderer
                  frame={currentFrame}
                  elements={elements}
                  onInteraction={handleInteraction}
                  scale={scale}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Overlays */}
          <AnimatePresence>
            {state.overlays.map((overlayId, index) => {
              const overlayFrame = frames.find(f => f.id === overlayId);
              if (!overlayFrame) return null;

              return (
                <motion.div
                  key={overlayId}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 flex items-center justify-center bg-black/50"
                  onClick={closeOverlay}
                  style={{ zIndex: 10 + index }}
                >
                  <div onClick={e => e.stopPropagation()}>
                    <FrameRenderer
                      frame={overlayFrame}
                      elements={elements}
                      onInteraction={handleInteraction}
                      scale={scale * 0.8}
                    />
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer - Hotspots indicator */}
      <div className="px-4 py-2 bg-gray-800 border-t border-gray-700 text-center">
        <span className="text-xs text-gray-500">
          Press <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-gray-400">Esc</kbd> to close
          {' • '}
          <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-gray-400">←</kbd>
          <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-gray-400">→</kbd> to navigate
          {' • '}
          <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-gray-400">⌘R</kbd> to restart
        </span>
      </div>
    </div>
  );
}

export default PrototypePlayer;
