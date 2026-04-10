/**
 * Sequence Diagram Renderer - World-Class UML System
 * Task 2-2: Visualizes function call sequences and message flows
 *
 * Features:
 * - Object lifelines with activation boxes
 * - Synchronous/asynchronous message arrows
 * - Return messages with dotted lines
 * - Self-calls with loop notation
 * - Conditional fragments (alt/opt/loop)
 * - Async operations with special notation
 * - Event emissions and listeners
 * - Interactive timeline navigation
 */

import React, { useCallback, useMemo, useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronDown,
  ChevronRight,
  Clock,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  MessageSquare,
  Send,
} from 'lucide-react';
import type { CallChain, CallEdge, CallNode, EventFlow, CallType } from '@/lib/diagram/call-graph-generator';

// ============================================================================
// Types
// ============================================================================

export interface SequenceDiagramProps {
  chains: CallChain[];
  nodes: Map<string, CallNode>;
  edges: Map<string, CallEdge>;
  events?: EventFlow[];
  onLifelineClick?: (lifeline: Lifeline) => void;
  onMessageClick?: (message: Message) => void;
  theme?: 'light' | 'dark';
  animationSpeed?: number;
}

export interface Lifeline {
  id: string;
  name: string;
  type: 'object' | 'actor' | 'boundary' | 'control' | 'entity';
  filePath: string;
  position: number;  // X position
  activations: Activation[];
  color: string;
}

export interface Activation {
  id: string;
  startY: number;
  endY: number;
  level: number;  // Nesting level for self-calls
}

export interface Message {
  id: string;
  from: string;  // Lifeline id
  to: string;    // Lifeline id
  label: string;
  type: MessageType;
  y: number;
  isReturn: boolean;
  isAsync: boolean;
  parameters?: string;
  returnValue?: string;
  duration?: number;
}

export type MessageType =
  | 'sync'      // Solid arrow with filled head
  | 'async'    // Solid arrow with open head
  | 'return'   // Dashed arrow with open head
  | 'create'   // Dashed arrow to object creation
  | 'destroy'  // Arrow to X (object destruction)
  | 'self'     // Self-call loop
  | 'event'    // Event emission (broadcast)
  | 'lost'     // Lost message (to black circle)
  | 'found';   // Found message (from black circle)

export interface Fragment {
  id: string;
  type: FragmentType;
  label: string;
  condition?: string;
  startY: number;
  endY: number;
  lifelines: string[];  // Covered lifelines
  alternatives?: Fragment[];  // For alt fragments
}

export type FragmentType =
  | 'alt'    // Alternative (if-else)
  | 'opt'    // Optional (if)
  | 'loop'   // Loop
  | 'par'    // Parallel
  | 'break'  // Break out of loop
  | 'critical'  // Critical section
  | 'neg'    // Negative (should not happen)
  | 'assert' // Assertion
  | 'ignore' // Ignore
  | 'consider'; // Consider

// ============================================================================
// Constants
// ============================================================================

const LIFELINE_WIDTH = 120;
const LIFELINE_GAP = 80;
const LIFELINE_HEAD_HEIGHT = 50;
const ACTIVATION_WIDTH = 12;
const MESSAGE_HEIGHT = 40;
const FRAGMENT_PADDING = 10;

const LIFELINE_COLORS: Record<string, string> = {
  object: '#3b82f6',
  actor: '#10b981',
  boundary: '#f59e0b',
  control: '#8b5cf6',
  entity: '#ec4899',
};

const MESSAGE_COLORS: Record<MessageType, string> = {
  sync: '#3b82f6',
  async: '#10b981',
  return: '#6b7280',
  create: '#f59e0b',
  destroy: '#ef4444',
  self: '#8b5cf6',
  event: '#ec4899',
  lost: '#6b7280',
  found: '#6b7280',
};

const FRAGMENT_COLORS: Record<FragmentType, string> = {
  alt: 'rgba(59, 130, 246, 0.1)',
  opt: 'rgba(16, 185, 129, 0.1)',
  loop: 'rgba(245, 158, 11, 0.1)',
  par: 'rgba(139, 92, 246, 0.1)',
  break: 'rgba(239, 68, 68, 0.1)',
  critical: 'rgba(236, 72, 153, 0.1)',
  neg: 'rgba(239, 68, 68, 0.1)',
  assert: 'rgba(34, 197, 94, 0.1)',
  ignore: 'rgba(107, 114, 128, 0.1)',
  consider: 'rgba(14, 165, 233, 0.1)',
};

// ============================================================================
// Component
// ============================================================================

export const SequenceDiagramRenderer: React.FC<SequenceDiagramProps> = ({
  chains,
  nodes,
  edges,
  events = [],
  onLifelineClick,
  onMessageClick,
  theme = 'dark',
  animationSpeed = 1000,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // State
  const [lifelines, setLifelines] = useState<Lifeline[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [selectedLifeline, setSelectedLifeline] = useState<string | null>(null);
  const [hoveredMessage, setHoveredMessage] = useState<string | null>(null);
  const [transform, setTransform] = useState({ x: 50, y: 20, scale: 1 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [expandedChains, setExpandedChains] = useState<Set<string>>(new Set());

  // Process chains into sequence diagram elements
  const processedData = useMemo(() => {
    const lifelineMap = new Map<string, Lifeline>();
    const messageList: Message[] = [];
    const fragmentList: Fragment[] = [];
    let messageY = LIFELINE_HEAD_HEIGHT + 30;
    let lifelineIndex = 0;

    // Helper to get or create lifeline
    const getLifeline = (nodeId: string): Lifeline => {
      if (lifelineMap.has(nodeId)) {
        return lifelineMap.get(nodeId)!;
      }

      const node = nodes.get(nodeId);
      const lifeline: Lifeline = {
        id: nodeId,
        name: node?.name || nodeId,
        type: determineLifelineType(node),
        filePath: node?.filePath || '',
        position: lifelineIndex * (LIFELINE_WIDTH + LIFELINE_GAP),
        activations: [],
        color: LIFELINE_COLORS[determineLifelineType(node)],
      };

      lifelineMap.set(nodeId, lifeline);
      lifelineIndex++;
      return lifeline;
    };

    // Process each chain
    chains.forEach((chain, chainIdx) => {
      if (chain.nodes.length < 2) return;

      // Mark chain start with fragment
      const chainStartY = messageY;
      const coveredLifelines: string[] = [];

      // Process chain nodes
      chain.edges.forEach((edgeId, edgeIdx) => {
        const edge = edges.get(edgeId);
        if (!edge) return;

        const sourceLifeline = getLifeline(edge.source);
        const targetLifeline = getLifeline(edge.target);

        if (!coveredLifelines.includes(sourceLifeline.id)) {
          coveredLifelines.push(sourceLifeline.id);
        }
        if (!coveredLifelines.includes(targetLifeline.id)) {
          coveredLifelines.push(targetLifeline.id);
        }

        // Create message
        const message: Message = {
          id: `msg-${chainIdx}-${edgeIdx}`,
          from: sourceLifeline.id,
          to: targetLifeline.id,
          label: nodes.get(edge.target)?.name || edge.target,
          type: mapCallTypeToMessageType(edge.type),
          y: messageY,
          isReturn: false,
          isAsync: edge.isAsync,
          parameters: edge.metadata.arguments?.join(', '),
        };

        messageList.push(message);

        // Add activation
        const activation: Activation = {
          id: `act-${chainIdx}-${edgeIdx}`,
          startY: messageY - 5,
          endY: messageY + MESSAGE_HEIGHT,
          level: sourceLifeline.id === targetLifeline.id ? 1 : 0,
        };
        targetLifeline.activations.push(activation);

        messageY += MESSAGE_HEIGHT;

        // Add return message for sync calls
        if (!edge.isAsync && edge.type !== 'callback') {
          const returnMessage: Message = {
            id: `ret-${chainIdx}-${edgeIdx}`,
            from: targetLifeline.id,
            to: sourceLifeline.id,
            label: edge.metadata.returnValue || 'return',
            type: 'return',
            y: messageY,
            isReturn: true,
            isAsync: false,
            returnValue: edge.metadata.returnValue,
          };
          messageList.push(returnMessage);
          messageY += MESSAGE_HEIGHT * 0.6;
        }
      });

      // Create fragment for chain if it has special characteristics
      if (chain.hasLoop) {
        fragmentList.push({
          id: `frag-loop-${chainIdx}`,
          type: 'loop',
          label: 'loop',
          condition: chain.name,
          startY: chainStartY - 10,
          endY: messageY + 10,
          lifelines: coveredLifelines,
        });
      } else if (chain.type === 'async') {
        fragmentList.push({
          id: `frag-par-${chainIdx}`,
          type: 'par',
          label: 'async',
          startY: chainStartY - 10,
          endY: messageY + 10,
          lifelines: coveredLifelines,
        });
      }

      messageY += 30; // Gap between chains
    });

    // Process events
    events.forEach((event, eventIdx) => {
      event.emitters.forEach((emitter, emitterIdx) => {
        const sourceLifeline = getLifeline(emitter.nodeId);

        event.listeners.forEach((listener, listenerIdx) => {
          const targetLifeline = getLifeline(listener.nodeId);

          const message: Message = {
            id: `event-${eventIdx}-${emitterIdx}-${listenerIdx}`,
            from: sourceLifeline.id,
            to: targetLifeline.id,
            label: `${event.eventName}`,
            type: 'event',
            y: messageY,
            isReturn: false,
            isAsync: true,
          };
          messageList.push(message);
          messageY += MESSAGE_HEIGHT;
        });
      });
    });

    return {
      lifelines: Array.from(lifelineMap.values()),
      messages: messageList,
      fragments: fragmentList,
      totalHeight: messageY + 100,
    };
  }, [chains, nodes, edges, events]);

  // Initialize state
  useEffect(() => {
    setLifelines(processedData.lifelines);
    setMessages(processedData.messages);
    setFragments(processedData.fragments);
  }, [processedData]);

  // Animation control
  useEffect(() => {
    if (isPlaying && currentStep < messages.length) {
      const timer = setTimeout(() => {
        setCurrentStep(prev => prev + 1);
      }, animationSpeed);
      return () => clearTimeout(timer);
    } else if (currentStep >= messages.length) {
      setIsPlaying(false);
    }
  }, [isPlaying, currentStep, messages.length, animationSpeed]);

  // Controls
  const handlePlay = useCallback(() => {
    if (currentStep >= messages.length) {
      setCurrentStep(0);
    }
    setIsPlaying(true);
  }, [currentStep, messages.length]);

  const handlePause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleReset = useCallback(() => {
    setCurrentStep(0);
    setIsPlaying(false);
  }, []);

  const handleStepForward = useCallback(() => {
    setCurrentStep(prev => Math.min(prev + 1, messages.length));
  }, [messages.length]);

  const handleStepBack = useCallback(() => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  }, []);

  const handleZoom = useCallback((delta: number) => {
    setTransform(prev => ({
      ...prev,
      scale: Math.max(0.3, Math.min(2, prev.scale + delta)),
    }));
  }, []);

  // Render lifeline head
  const renderLifelineHead = (lifeline: Lifeline) => {
    const x = lifeline.position;
    const isDark = theme === 'dark';

    return (
      <g key={`head-${lifeline.id}`}>
        {/* Object box */}
        <rect
          x={x}
          y={10}
          width={LIFELINE_WIDTH}
          height={LIFELINE_HEAD_HEIGHT}
          rx="4"
          fill={lifeline.color}
          stroke={isDark ? '#475569' : '#94a3b8'}
          strokeWidth="1"
          className="cursor-pointer hover:brightness-110 transition-all"
          onClick={() => onLifelineClick?.(lifeline)}
        />

        {/* Name */}
        <text
          x={x + LIFELINE_WIDTH / 2}
          y={30}
          fill="white"
          fontSize="12"
          fontWeight="bold"
          textAnchor="middle"
        >
          {lifeline.name.length > 15 ? lifeline.name.slice(0, 12) + '...' : lifeline.name}
        </text>

        {/* Type indicator */}
        <text
          x={x + LIFELINE_WIDTH / 2}
          y={48}
          fill="rgba(255,255,255,0.7)"
          fontSize="10"
          textAnchor="middle"
        >
          :{lifeline.type}
        </text>

        {/* Dashed lifeline */}
        <line
          x1={x + LIFELINE_WIDTH / 2}
          y1={LIFELINE_HEAD_HEIGHT + 10}
          x2={x + LIFELINE_WIDTH / 2}
          y2={processedData.totalHeight}
          stroke={isDark ? '#475569' : '#94a3b8'}
          strokeDasharray="5,5"
          strokeWidth="1"
        />
      </g>
    );
  };

  // Render activation box
  const renderActivation = (lifeline: Lifeline, activation: Activation) => {
    const x = lifeline.position + LIFELINE_WIDTH / 2 - ACTIVATION_WIDTH / 2 + activation.level * 6;
    const isDark = theme === 'dark';

    return (
      <rect
        key={activation.id}
        x={x}
        y={activation.startY}
        width={ACTIVATION_WIDTH}
        height={activation.endY - activation.startY}
        fill={isDark ? '#334155' : '#e2e8f0'}
        stroke={lifeline.color}
        strokeWidth="1"
      />
    );
  };

  // Render message arrow
  const renderMessage = (message: Message, index: number) => {
    const fromLifeline = lifelines.find(l => l.id === message.from);
    const toLifeline = lifelines.find(l => l.id === message.to);
    if (!fromLifeline || !toLifeline) return null;

    const fromX = fromLifeline.position + LIFELINE_WIDTH / 2;
    const toX = toLifeline.position + LIFELINE_WIDTH / 2;
    const y = message.y;
    const isHovered = hoveredMessage === message.id;
    const isVisible = index < currentStep || !isPlaying;
    const isSelfCall = message.from === message.to;
    const isDark = theme === 'dark';
    const color = MESSAGE_COLORS[message.type];

    if (!isVisible) return null;

    if (isSelfCall) {
      // Self-call: loop arrow
      const loopWidth = 40;
      const loopHeight = 30;

      return (
        <g
          key={message.id}
          onMouseEnter={() => setHoveredMessage(message.id)}
          onMouseLeave={() => setHoveredMessage(null)}
          onClick={() => onMessageClick?.(message)}
          className="cursor-pointer"
        >
          <motion.path
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
            d={`M${fromX + ACTIVATION_WIDTH / 2},${y} h${loopWidth} v${loopHeight} h-${loopWidth}`}
            fill="none"
            stroke={color}
            strokeWidth={isHovered ? 2.5 : 1.5}
            markerEnd={`url(#arrow-${message.type})`}
          />
          <text
            x={fromX + ACTIVATION_WIDTH / 2 + loopWidth / 2}
            y={y - 5}
            fill={isDark ? '#e2e8f0' : '#1e293b'}
            fontSize="11"
            textAnchor="middle"
          >
            {message.label}
          </text>
        </g>
      );
    }

    const direction = toX > fromX ? 1 : -1;
    const startX = fromX + (direction * ACTIVATION_WIDTH / 2);
    const endX = toX - (direction * ACTIVATION_WIDTH / 2);

    return (
      <g
        key={message.id}
        onMouseEnter={() => setHoveredMessage(message.id)}
        onMouseLeave={() => setHoveredMessage(null)}
        onClick={() => onMessageClick?.(message)}
        className="cursor-pointer"
      >
        {/* Arrow line */}
        <motion.line
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          x1={startX}
          y1={y}
          x2={endX}
          y2={y}
          stroke={color}
          strokeWidth={isHovered ? 2.5 : 1.5}
          strokeDasharray={message.isReturn ? '5,5' : message.isAsync ? '10,5' : 'none'}
          markerEnd={`url(#arrow-${message.type})`}
        />

        {/* Message label */}
        <rect
          x={(startX + endX) / 2 - message.label.length * 3.5}
          y={y - 18}
          width={message.label.length * 7 + 10}
          height={16}
          rx="3"
          fill={isDark ? 'rgba(30, 41, 59, 0.9)' : 'rgba(248, 250, 252, 0.9)'}
        />
        <text
          x={(startX + endX) / 2}
          y={y - 6}
          fill={isDark ? '#e2e8f0' : '#1e293b'}
          fontSize="11"
          textAnchor="middle"
          fontWeight={message.isReturn ? 'normal' : 'medium'}
          fontStyle={message.isReturn ? 'italic' : 'normal'}
        >
          {message.isAsync && '⚡ '}
          {message.label}
          {message.parameters && ` (${message.parameters})`}
        </text>

        {/* Sequence number */}
        <circle
          cx={startX + direction * 12}
          cy={y}
          r="8"
          fill={color}
        />
        <text
          x={startX + direction * 12}
          y={y + 3}
          fill="white"
          fontSize="9"
          textAnchor="middle"
        >
          {index + 1}
        </text>

        {/* Hover tooltip */}
        {isHovered && (
          <foreignObject
            x={(startX + endX) / 2 - 100}
            y={y + 10}
            width="200"
            height="60"
          >
            <div className="bg-slate-800 p-2 rounded-lg shadow-lg text-xs">
              <div className="text-slate-300">Type: {message.type}</div>
              {message.parameters && (
                <div className="text-slate-400">Params: {message.parameters}</div>
              )}
              {message.returnValue && (
                <div className="text-green-400">Returns: {message.returnValue}</div>
              )}
            </div>
          </foreignObject>
        )}
      </g>
    );
  };

  // Render fragment box
  const renderFragment = (fragment: Fragment) => {
    const coveredLifelines = lifelines.filter(l => fragment.lifelines.includes(l.id));
    if (coveredLifelines.length === 0) return null;

    const minX = Math.min(...coveredLifelines.map(l => l.position)) - FRAGMENT_PADDING;
    const maxX = Math.max(...coveredLifelines.map(l => l.position + LIFELINE_WIDTH)) + FRAGMENT_PADDING;
    const width = maxX - minX;
    const isDark = theme === 'dark';

    return (
      <g key={fragment.id}>
        {/* Fragment box */}
        <rect
          x={minX}
          y={fragment.startY}
          width={width}
          height={fragment.endY - fragment.startY}
          fill={FRAGMENT_COLORS[fragment.type]}
          stroke={isDark ? '#475569' : '#94a3b8'}
          strokeWidth="1"
          rx="4"
        />

        {/* Fragment label */}
        <rect
          x={minX}
          y={fragment.startY}
          width="60"
          height="20"
          fill={isDark ? '#475569' : '#94a3b8'}
          rx="4"
        />
        <text
          x={minX + 30}
          y={fragment.startY + 14}
          fill="white"
          fontSize="10"
          fontWeight="bold"
          textAnchor="middle"
        >
          {fragment.type}
        </text>

        {/* Condition */}
        {fragment.condition && (
          <text
            x={minX + 70}
            y={fragment.startY + 14}
            fill={isDark ? '#94a3b8' : '#64748b'}
            fontSize="10"
          >
            [{fragment.condition}]
          </text>
        )}
      </g>
    );
  };

  const isDark = theme === 'dark';
  const bgColor = isDark ? '#0f172a' : '#f8fafc';
  const totalWidth = Math.max(800, lifelines.length * (LIFELINE_WIDTH + LIFELINE_GAP) + 100);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden"
      style={{ backgroundColor: bgColor }}
    >
      {/* Controls */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 bg-slate-800/90 rounded-lg p-2">
        <button
          onClick={handleReset}
          className="p-2 hover:bg-slate-700 rounded transition-colors"
          title="Reset"
        >
          <SkipBack className="w-4 h-4 text-white" />
        </button>
        <button
          onClick={handleStepBack}
          className="p-2 hover:bg-slate-700 rounded transition-colors"
          title="Step Back"
        >
          <ArrowLeft className="w-4 h-4 text-white" />
        </button>
        <button
          onClick={isPlaying ? handlePause : handlePlay}
          className="p-2 bg-blue-600 hover:bg-blue-500 rounded transition-colors"
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 text-white" />
          ) : (
            <Play className="w-4 h-4 text-white" />
          )}
        </button>
        <button
          onClick={handleStepForward}
          className="p-2 hover:bg-slate-700 rounded transition-colors"
          title="Step Forward"
        >
          <ArrowRight className="w-4 h-4 text-white" />
        </button>
        <div className="px-3 text-sm text-slate-300">
          {currentStep} / {messages.length}
        </div>
        <div className="w-px h-6 bg-slate-600" />
        <button
          onClick={() => handleZoom(0.1)}
          className="p-2 hover:bg-slate-700 rounded transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4 text-white" />
        </button>
        <button
          onClick={() => handleZoom(-0.1)}
          className="p-2 hover:bg-slate-700 rounded transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4 text-white" />
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-10 p-3 bg-slate-800/90 rounded-lg text-xs space-y-1">
        <div className="font-semibold text-slate-300 mb-2">Message Types</div>
        {Object.entries(MESSAGE_COLORS).slice(0, 6).map(([type, color]) => (
          <div key={type} className="flex items-center gap-2">
            <div
              className="w-6 h-0.5"
              style={{
                backgroundColor: color,
                borderStyle: type === 'return' ? 'dashed' : type === 'async' ? 'dashed' : 'solid'
              }}
            />
            <span className="text-slate-400 capitalize">{type}</span>
          </div>
        ))}
      </div>

      {/* Chain List */}
      <div className="absolute top-20 right-4 z-10 max-h-96 overflow-y-auto bg-slate-800/90 rounded-lg p-2 text-xs">
        <div className="font-semibold text-slate-300 mb-2 px-2">Call Chains</div>
        {chains.map((chain, idx) => (
          <div
            key={chain.id}
            className={`p-2 rounded cursor-pointer hover:bg-slate-700 transition-colors ${
              idx < Math.floor(currentStep / 2) ? 'opacity-50' : ''
            }`}
            onClick={() => {
              setExpandedChains(prev => {
                const next = new Set(prev);
                if (next.has(chain.id)) {
                  next.delete(chain.id);
                } else {
                  next.add(chain.id);
                }
                return next;
              });
            }}
          >
            <div className="flex items-center gap-1">
              {expandedChains.has(chain.id) ? (
                <ChevronDown className="w-3 h-3 text-slate-400" />
              ) : (
                <ChevronRight className="w-3 h-3 text-slate-400" />
              )}
              <span className="text-slate-300">{chain.name}</span>
              <span className={`px-1 rounded text-[10px] ${
                chain.type === 'async' ? 'bg-green-900 text-green-300' :
                chain.type === 'mixed' ? 'bg-yellow-900 text-yellow-300' :
                'bg-blue-900 text-blue-300'
              }`}>
                {chain.type}
              </span>
            </div>
            {expandedChains.has(chain.id) && (
              <div className="mt-1 ml-4 text-slate-500">
                {chain.nodes.length} nodes, depth {chain.maxDepth}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        width={totalWidth}
        height={processedData.totalHeight}
        className="cursor-grab active:cursor-grabbing"
      >
        <defs>
          {/* Arrow markers for different message types */}
          <marker
            id="arrow-sync"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 Z" fill={MESSAGE_COLORS.sync} />
          </marker>
          <marker
            id="arrow-async"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10" fill="none" stroke={MESSAGE_COLORS.async} strokeWidth="2" />
          </marker>
          <marker
            id="arrow-return"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10" fill="none" stroke={MESSAGE_COLORS.return} strokeWidth="1.5" />
          </marker>
          <marker
            id="arrow-create"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10" fill="none" stroke={MESSAGE_COLORS.create} strokeWidth="2" />
          </marker>
          <marker
            id="arrow-destroy"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 Z" fill={MESSAGE_COLORS.destroy} />
          </marker>
          <marker
            id="arrow-self"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10" fill="none" stroke={MESSAGE_COLORS.self} strokeWidth="2" />
          </marker>
          <marker
            id="arrow-event"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <circle cx="5" cy="5" r="4" fill={MESSAGE_COLORS.event} />
          </marker>
          <marker
            id="arrow-lost"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <circle cx="5" cy="5" r="4" fill="#1e293b" stroke={MESSAGE_COLORS.lost} />
          </marker>
          <marker
            id="arrow-found"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <circle cx="5" cy="5" r="4" fill={MESSAGE_COLORS.found} />
          </marker>
        </defs>

        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          {/* Fragments (background) */}
          {fragments.map(renderFragment)}

          {/* Lifeline heads and lines */}
          {lifelines.map(renderLifelineHead)}

          {/* Activation boxes */}
          {lifelines.map(lifeline =>
            lifeline.activations.map(activation =>
              renderActivation(lifeline, activation)
            )
          )}

          {/* Messages */}
          <AnimatePresence>
            {messages.map((message, index) => renderMessage(message, index))}
          </AnimatePresence>
        </g>
      </svg>

      {/* Timeline */}
      <div className="absolute bottom-4 right-4 left-60 h-2 bg-slate-700 rounded-full z-10">
        <motion.div
          className="h-full bg-blue-500 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${(currentStep / messages.length) * 100}%` }}
        />
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function determineLifelineType(node?: CallNode): Lifeline['type'] {
  if (!node) return 'object';

  const name = node.name.toLowerCase();

  if (name.includes('controller') || name.includes('handler')) return 'control';
  if (name.includes('service') || name.includes('manager')) return 'control';
  if (name.includes('api') || name.includes('gateway')) return 'boundary';
  if (name.includes('repository') || name.includes('store')) return 'entity';
  if (name.includes('user') || name.includes('client')) return 'actor';

  return 'object';
}

function mapCallTypeToMessageType(callType: CallType): MessageType {
  const mapping: Record<CallType, MessageType> = {
    direct: 'sync',
    method: 'sync',
    callback: 'async',
    'promise-then': 'async',
    'promise-catch': 'async',
    await: 'async',
    'event-emit': 'event',
    'event-listen': 'event',
    'api-request': 'async',
    'websocket-send': 'async',
    'websocket-receive': 'async',
    'ipc-send': 'async',
    'ipc-receive': 'async',
    broadcast: 'event',
    subscription: 'async',
    scheduled: 'async',
    'animation-frame': 'async',
  };

  return mapping[callType] || 'sync';
}

export default SequenceDiagramRenderer;
