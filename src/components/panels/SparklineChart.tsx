import React, { useCallback, useMemo, useRef, useState } from "react";

interface DataPoint {
  ts: string;
  value: number;
}

interface SparklineChartProps {
  data: DataPoint[];
  width?: number;
  height?: number;
  color?: string;
  showDots?: boolean;
  showArea?: boolean;
  label?: string;
}

function SparklineChart({
  data,
  width = 120,
  height = 28,
  color = "#29B6F6",
  showDots = false,
  showArea = true,
  label,
}: SparklineChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const padding = { top: 2, right: 2, bottom: 2, left: 2 };
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;

  const points = useMemo(() => {
    if (data.length === 0) return [];
    const values = data.map((d) => d.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;

    return data.map((d, i) => ({
      x: padding.left + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW),
      y: padding.top + plotH - ((d.value - min) / range) * plotH,
      value: d.value,
      ts: d.ts,
    }));
  }, [data, plotW, plotH, padding.left, padding.top]);

  const polylinePoints = useMemo(
    () => points.map((p) => `${p.x},${p.y}`).join(" "),
    [points],
  );

  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const bottom = padding.top + plotH;
    return `M${points[0].x},${bottom} ` +
      points.map((p) => `L${p.x},${p.y}`).join(" ") +
      ` L${points[points.length - 1].x},${bottom} Z`;
  }, [points, padding.top, plotH]);

  const gradientId = useMemo(
    () => `spark-grad-${Math.random().toString(36).slice(2, 8)}`,
    [],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (points.length === 0 || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      let closest = 0;
      let minDist = Infinity;
      for (let i = 0; i < points.length; i++) {
        const dist = Math.abs(points[i].x - mouseX);
        if (dist < minDist) {
          minDist = dist;
          closest = i;
        }
      }
      setHoverIndex(closest);
    },
    [points],
  );

  const handleMouseLeave = useCallback(() => setHoverIndex(null), []);

  const labelWidth = label ? 40 : 0;
  const totalWidth = labelWidth + width;

  // Empty data: dashed line
  if (data.length === 0) {
    return (
      <svg
        width={totalWidth}
        height={height}
        style={{ background: "transparent", display: "block" }}
      >
        {label && (
          <text
            x={0}
            y={height / 2}
            dominantBaseline="central"
            fill="#888"
            fontSize={10}
            fontFamily="inherit"
          >
            {label}
          </text>
        )}
        <line
          x1={labelWidth + padding.left}
          y1={height / 2}
          x2={labelWidth + width - padding.right}
          y2={height / 2}
          stroke="#555"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
      </svg>
    );
  }

  const hoveredPoint = hoverIndex !== null ? points[hoverIndex] : null;

  return (
    <svg
      ref={svgRef}
      width={totalWidth}
      height={height}
      style={{ background: "transparent", display: "block" }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {label && (
        <text
          x={0}
          y={height / 2}
          dominantBaseline="central"
          fill="#888"
          fontSize={10}
          fontFamily="inherit"
        >
          {label}
        </text>
      )}

      <g transform={`translate(${labelWidth}, 0)`}>
        {showArea && (
          <>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <path d={areaPath} fill={`url(#${gradientId})`} />
          </>
        )}

        <polyline
          points={polylinePoints}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {showDots &&
          points.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={1.5}
              fill={color}
            />
          ))}

        {hoveredPoint && (
          <>
            <circle
              cx={hoveredPoint.x}
              cy={hoveredPoint.y}
              r={2.5}
              fill={color}
              stroke="#fff"
              strokeWidth={1.5}
            />
            <text
              x={hoveredPoint.x}
              y={hoveredPoint.y - 6}
              textAnchor="middle"
              fill="#fff"
              fontSize={9}
              fontFamily="inherit"
            >
              {hoveredPoint.value}
            </text>
          </>
        )}
      </g>
    </svg>
  );
}

export default SparklineChart;
export { SparklineChart };
