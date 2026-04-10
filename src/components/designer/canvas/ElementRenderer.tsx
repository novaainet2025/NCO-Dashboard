/**
 * Element Renderer
 *
 * Renders design elements as SVG based on their type and properties
 */

import React, { useMemo } from 'react';
import type {
  DesignElement,
  Fill,
  Stroke,
  Effect,
  RGBAColor,
  LinearGradient,
  RadialGradient,
} from '@/types/designer';
import { rgbaToCss } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface ElementRendererProps {
  element: DesignElement;
  isSelected: boolean;
  isHovered: boolean;
  zoom: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

function generateGradientId(elementId: string, fillIndex: number): string {
  return `gradient-${elementId}-${fillIndex}`;
}

function renderGradientDef(
  gradient: LinearGradient | RadialGradient,
  gradientId: string
): React.ReactNode {
  if (gradient.type === 'linear') {
    const angle = gradient.angle || 0;
    const angleRad = (angle * Math.PI) / 180;
    const x1 = 50 - Math.cos(angleRad) * 50;
    const y1 = 50 - Math.sin(angleRad) * 50;
    const x2 = 50 + Math.cos(angleRad) * 50;
    const y2 = 50 + Math.sin(angleRad) * 50;

    return (
      <linearGradient
        key={gradientId}
        id={gradientId}
        x1={`${x1}%`}
        y1={`${y1}%`}
        x2={`${x2}%`}
        y2={`${y2}%`}
      >
        {gradient.stops.map((stop, i) => (
          <stop
            key={i}
            offset={`${stop.position * 100}%`}
            stopColor={rgbaToCss(stop.color)}
          />
        ))}
      </linearGradient>
    );
  }

  return (
    <radialGradient
      key={gradientId}
      id={gradientId}
      cx={`${(gradient.centerX || 0.5) * 100}%`}
      cy={`${(gradient.centerY || 0.5) * 100}%`}
      r={`${(gradient.radius || 0.5) * 100}%`}
    >
      {gradient.stops.map((stop, i) => (
        <stop
          key={i}
          offset={`${stop.position * 100}%`}
          stopColor={rgbaToCss(stop.color)}
        />
      ))}
    </radialGradient>
  );
}

function getFillStyle(
  fill: Fill,
  elementId: string,
  fillIndex: number
): { fill: string; fillOpacity: number } | null {
  if (!fill.visible) return null;

  switch (fill.type) {
    case 'solid':
      return {
        fill: rgbaToCss(fill.color),
        fillOpacity: fill.opacity,
      };
    case 'gradient':
      return {
        fill: `url(#${generateGradientId(elementId, fillIndex)})`,
        fillOpacity: fill.opacity,
      };
    case 'image':
      // Image fills would need pattern definitions
      return null;
    default:
      return null;
  }
}

function getStrokeStyle(stroke: Stroke): Record<string, any> | null {
  if (!stroke.visible) return null;

  return {
    stroke: rgbaToCss(stroke.color),
    strokeWidth: stroke.width,
    strokeOpacity: stroke.opacity,
    strokeLinecap: stroke.cap,
    strokeLinejoin: stroke.join,
    strokeDasharray: stroke.dashPattern.length > 0 ? stroke.dashPattern.join(' ') : undefined,
  };
}

function getFilterId(elementId: string): string {
  return `filter-${elementId}`;
}

function renderEffectsFilter(
  effects: Effect[],
  filterId: string
): React.ReactNode {
  const visibleEffects = effects.filter((e) => e.visible);
  if (visibleEffects.length === 0) return null;

  return (
    <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
      {visibleEffects.map((effect, i) => {
        switch (effect.type) {
          case 'drop-shadow':
            return (
              <feDropShadow
                key={i}
                dx={effect.offsetX}
                dy={effect.offsetY}
                stdDeviation={effect.blur / 2}
                floodColor={rgbaToCss(effect.color)}
                floodOpacity={effect.color.a}
              />
            );
          case 'layer-blur':
            return (
              <feGaussianBlur key={i} stdDeviation={effect.radius / 2} />
            );
          default:
            return null;
        }
      })}
    </filter>
  );
}

// ============================================================================
// Sub-Components
// ============================================================================

function RectangleElement({
  element,
  fillStyle,
  strokeStyle,
  filterId,
}: {
  element: DesignElement;
  fillStyle: Record<string, any> | null;
  strokeStyle: Record<string, any> | null;
  filterId: string | null;
}) {
  const { position, size, cornerRadius, rotation } = element;

  // Check if all corners have the same radius
  const uniformRadius =
    cornerRadius.topLeft === cornerRadius.topRight &&
    cornerRadius.topLeft === cornerRadius.bottomRight &&
    cornerRadius.topLeft === cornerRadius.bottomLeft;

  const transform = rotation !== 0
    ? `rotate(${rotation} ${position.x + size.width / 2} ${position.y + size.height / 2})`
    : undefined;

  if (uniformRadius) {
    return (
      <rect
        x={position.x}
        y={position.y}
        width={size.width}
        height={size.height}
        rx={cornerRadius.topLeft}
        ry={cornerRadius.topLeft}
        transform={transform}
        filter={filterId ? `url(#${filterId})` : undefined}
        {...fillStyle}
        {...strokeStyle}
      />
    );
  }

  // Variable corner radius - use path
  const { topLeft, topRight, bottomRight, bottomLeft } = cornerRadius;
  const w = size.width;
  const h = size.height;
  const x = position.x;
  const y = position.y;

  const path = `
    M ${x + topLeft} ${y}
    L ${x + w - topRight} ${y}
    Q ${x + w} ${y} ${x + w} ${y + topRight}
    L ${x + w} ${y + h - bottomRight}
    Q ${x + w} ${y + h} ${x + w - bottomRight} ${y + h}
    L ${x + bottomLeft} ${y + h}
    Q ${x} ${y + h} ${x} ${y + h - bottomLeft}
    L ${x} ${y + topLeft}
    Q ${x} ${y} ${x + topLeft} ${y}
    Z
  `;

  return (
    <path
      d={path}
      transform={transform}
      filter={filterId ? `url(#${filterId})` : undefined}
      {...fillStyle}
      {...strokeStyle}
    />
  );
}

function EllipseElement({
  element,
  fillStyle,
  strokeStyle,
  filterId,
}: {
  element: DesignElement;
  fillStyle: Record<string, any> | null;
  strokeStyle: Record<string, any> | null;
  filterId: string | null;
}) {
  const { position, size, rotation } = element;
  const cx = position.x + size.width / 2;
  const cy = position.y + size.height / 2;

  const transform = rotation !== 0 ? `rotate(${rotation} ${cx} ${cy})` : undefined;

  return (
    <ellipse
      cx={cx}
      cy={cy}
      rx={size.width / 2}
      ry={size.height / 2}
      transform={transform}
      filter={filterId ? `url(#${filterId})` : undefined}
      {...fillStyle}
      {...strokeStyle}
    />
  );
}

function LineElement({
  element,
  strokeStyle,
  filterId,
}: {
  element: DesignElement;
  strokeStyle: Record<string, any> | null;
  filterId: string | null;
}) {
  const { position, size, rotation } = element;
  const x1 = position.x;
  const y1 = position.y;
  const x2 = position.x + size.width;
  const y2 = position.y + size.height;

  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const transform = rotation !== 0 ? `rotate(${rotation} ${cx} ${cy})` : undefined;

  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      transform={transform}
      filter={filterId ? `url(#${filterId})` : undefined}
      {...strokeStyle}
    />
  );
}

function TextElement({
  element,
  fillStyle,
  filterId,
}: {
  element: DesignElement;
  fillStyle: Record<string, any> | null;
  filterId: string | null;
}) {
  const { position, size, rotation, textContent, textStyle } = element;

  if (!textContent || !textStyle) return null;

  const cx = position.x + size.width / 2;
  const cy = position.y + size.height / 2;
  const transform = rotation !== 0 ? `rotate(${rotation} ${cx} ${cy})` : undefined;

  const textAnchor =
    textStyle.textAlign === 'center'
      ? 'middle'
      : textStyle.textAlign === 'right'
      ? 'end'
      : 'start';

  const x =
    textStyle.textAlign === 'center'
      ? position.x + size.width / 2
      : textStyle.textAlign === 'right'
      ? position.x + size.width
      : position.x;

  const dominantBaseline =
    textStyle.textVerticalAlign === 'middle'
      ? 'central'
      : textStyle.textVerticalAlign === 'bottom'
      ? 'text-after-edge'
      : 'text-before-edge';

  const y =
    textStyle.textVerticalAlign === 'middle'
      ? position.y + size.height / 2
      : textStyle.textVerticalAlign === 'bottom'
      ? position.y + size.height
      : position.y;

  return (
    <text
      x={x}
      y={y}
      transform={transform}
      filter={filterId ? `url(#${filterId})` : undefined}
      fontFamily={textStyle.fontFamily}
      fontSize={textStyle.fontSize}
      fontWeight={textStyle.fontWeight}
      fontStyle={textStyle.fontStyle}
      textAnchor={textAnchor}
      dominantBaseline={dominantBaseline}
      textDecoration={textStyle.textDecoration !== 'none' ? textStyle.textDecoration : undefined}
      letterSpacing={textStyle.letterSpacing !== 0 ? `${textStyle.letterSpacing}em` : undefined}
      {...fillStyle}
    >
      {textContent}
    </text>
  );
}

function PathElement({
  element,
  fillStyle,
  strokeStyle,
  filterId,
}: {
  element: DesignElement;
  fillStyle: Record<string, any> | null;
  strokeStyle: Record<string, any> | null;
  filterId: string | null;
}) {
  const { position, pathData, rotation } = element;

  if (!pathData) return null;

  const pathString = pathData.commands
    .map((cmd) => {
      switch (cmd.type) {
        case 'M':
          return `M ${position.x + (cmd.x || 0)} ${position.y + (cmd.y || 0)}`;
        case 'L':
          return `L ${position.x + (cmd.x || 0)} ${position.y + (cmd.y || 0)}`;
        case 'C':
          return `C ${position.x + (cmd.x1 || 0)} ${position.y + (cmd.y1 || 0)} ${position.x + (cmd.x2 || 0)} ${position.y + (cmd.y2 || 0)} ${position.x + (cmd.x || 0)} ${position.y + (cmd.y || 0)}`;
        case 'Q':
          return `Q ${position.x + (cmd.x1 || 0)} ${position.y + (cmd.y1 || 0)} ${position.x + (cmd.x || 0)} ${position.y + (cmd.y || 0)}`;
        case 'Z':
          return 'Z';
        default:
          return '';
      }
    })
    .join(' ');

  return (
    <path
      d={pathString}
      filter={filterId ? `url(#${filterId})` : undefined}
      {...fillStyle}
      {...strokeStyle}
    />
  );
}

function FrameElement({
  element,
  fillStyle,
  strokeStyle,
  filterId,
}: {
  element: DesignElement;
  fillStyle: Record<string, any> | null;
  strokeStyle: Record<string, any> | null;
  filterId: string | null;
}) {
  const { position, size, cornerRadius, rotation } = element;

  const transform = rotation !== 0
    ? `rotate(${rotation} ${position.x + size.width / 2} ${position.y + size.height / 2})`
    : undefined;

  // Check if all corners have the same radius
  const radius =
    cornerRadius.topLeft === cornerRadius.topRight &&
    cornerRadius.topLeft === cornerRadius.bottomRight &&
    cornerRadius.topLeft === cornerRadius.bottomLeft
      ? cornerRadius.topLeft
      : 0;

  return (
    <g>
      <rect
        x={position.x}
        y={position.y}
        width={size.width}
        height={size.height}
        rx={radius}
        ry={radius}
        transform={transform}
        filter={filterId ? `url(#${filterId})` : undefined}
        {...fillStyle}
        {...strokeStyle}
      />
      {/* Frame name label */}
      <text
        x={position.x}
        y={position.y - 8}
        fontSize={11}
        fill="#A1A1AA"
        transform={transform}
      >
        {element.name}
      </text>
    </g>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function ElementRenderer({
  element,
  isSelected,
  isHovered,
  zoom,
}: ElementRendererProps) {
  // Get fill and stroke styles - hooks must be called before any early returns
  const fillStyle = useMemo(() => {
    const visibleFills = element.fills.filter((f) => f.visible);
    if (visibleFills.length === 0) return { fill: 'none' };
    // Use the first visible fill (stacking multiple fills would need multiple shapes)
    return getFillStyle(visibleFills[0], element.id, 0) || { fill: 'none' };
  }, [element.fills, element.id]);

  const strokeStyle = useMemo(() => {
    const visibleStrokes = element.strokes.filter((s) => s.visible);
    if (visibleStrokes.length === 0) return { stroke: 'none' };
    return getStrokeStyle(visibleStrokes[0]) || { stroke: 'none' };
  }, [element.strokes]);

  // Gradient definitions
  const gradientDefs = useMemo(() => {
    return element.fills
      .filter((f) => f.type === 'gradient' && f.visible)
      .map((fill, index) => {
        if (fill.type === 'gradient') {
          return renderGradientDef(
            fill.gradient,
            generateGradientId(element.id, index)
          );
        }
        return null;
      });
  }, [element.fills, element.id]);

  // Don't render invisible elements - early return after hooks
  if (!element.visible) return null;

  // Effects filter
  const filterId = element.effects.some((e) => e.visible)
    ? getFilterId(element.id)
    : null;

  // Render element by type
  const renderElement = () => {
    switch (element.type) {
      case 'rectangle':
        return (
          <RectangleElement
            element={element}
            fillStyle={fillStyle}
            strokeStyle={strokeStyle}
            filterId={filterId}
          />
        );
      case 'ellipse':
        return (
          <EllipseElement
            element={element}
            fillStyle={fillStyle}
            strokeStyle={strokeStyle}
            filterId={filterId}
          />
        );
      case 'line':
        return (
          <LineElement
            element={element}
            strokeStyle={strokeStyle}
            filterId={filterId}
          />
        );
      case 'text':
        return (
          <TextElement
            element={element}
            fillStyle={fillStyle}
            filterId={filterId}
          />
        );
      case 'path':
        return (
          <PathElement
            element={element}
            fillStyle={fillStyle}
            strokeStyle={strokeStyle}
            filterId={filterId}
          />
        );
      case 'frame':
        return (
          <FrameElement
            element={element}
            fillStyle={fillStyle}
            strokeStyle={strokeStyle}
            filterId={filterId}
          />
        );
      case 'group':
        // Groups just render their bounding box when selected
        return isSelected ? (
          <rect
            x={element.position.x}
            y={element.position.y}
            width={element.size.width}
            height={element.size.height}
            fill="none"
            stroke="rgba(59, 130, 246, 0.3)"
            strokeWidth={1 / zoom}
            strokeDasharray={`${4 / zoom}`}
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <g
      opacity={element.opacity}
      style={{
        mixBlendMode: element.blendMode as any,
        pointerEvents: element.locked ? 'none' : 'auto',
      }}
    >
      {/* Defs for gradients and filters */}
      <defs>
        {gradientDefs}
        {filterId && renderEffectsFilter(element.effects, filterId)}
      </defs>

      {/* Hover highlight */}
      {isHovered && !isSelected && (
        <rect
          x={element.position.x - 1 / zoom}
          y={element.position.y - 1 / zoom}
          width={element.size.width + 2 / zoom}
          height={element.size.height + 2 / zoom}
          fill="none"
          stroke="rgba(59, 130, 246, 0.5)"
          strokeWidth={1 / zoom}
          pointerEvents="none"
        />
      )}

      {/* Main element */}
      {renderElement()}
    </g>
  );
}

export default ElementRenderer;
