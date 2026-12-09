import React, { useState, useMemo } from 'react';

export interface StatPoint {
  sort_key: string;
  label: string;
  value: string | number;
}

interface StatsSvgChartProps {
  stats: StatPoint[];
  height?: number;
  accentColor?: string;
  valuePrefix?: string;
}

interface ComputedPoint {
  x: number;
  y: number;
  label: string;
  value: number;
}

export const StatsSvgChart: React.FC<StatsSvgChartProps> = ({
  stats,
  height = 200,
  accentColor = '#0d6efd',
  valuePrefix = '',
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const width = 700;
  const pad = { top: 24, right: 24, bottom: 36, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { points, maxVal, gridLines, linePath, areaPath, labelStep } = useMemo(() => {
    if (!stats || stats.length === 0) {
      return {
        points: [],
        maxVal: 100,
        gridLines: [],
        linePath: '',
        areaPath: '',
        labelStep: 1,
      };
    }

    const parsed = stats.map((d) => ({
      label: d.label,
      value: Number(d.value) || 0,
    }));

    const rawMax = Math.max(...parsed.map((d) => d.value));
    const computedMax = rawMax === 0 ? 100 : rawMax * 1.1;

    const getX = (index: number) => {
      if (parsed.length === 1) return pad.left + plotW / 2;
      return pad.left + (index / (parsed.length - 1)) * plotW;
    };

    const getY = (val: number) => pad.top + plotH - (val / computedMax) * plotH;

    const computedPoints: ComputedPoint[] = parsed.map((d, i) => ({
      x: getX(i),
      y: getY(d.value),
      label: d.label,
      value: d.value,
    }));

    const steps = 4;
    const grids = Array.from({ length: steps + 1 }, (_, i) => {
      const val = (computedMax / steps) * i;
      return {
        y: getY(val),
        label: Math.round(val).toLocaleString(),
      };
    });

    const line = computedPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const area =
      computedPoints.length > 1
        ? `${line} L ${computedPoints[computedPoints.length - 1].x.toFixed(1)} ${pad.top + plotH} L ${computedPoints[0].x.toFixed(1)} ${pad.top + plotH} Z`
        : '';

    return {
      points: computedPoints,
      maxVal: computedMax,
      gridLines: grids,
      linePath: line,
      areaPath: area,
      labelStep: Math.ceil(parsed.length / 10),
    };
  }, [stats, plotW, plotH, pad.left, pad.top]);

  if (!stats || stats.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-gray-500 border border-dashed rounded-lg">
        No data available for this period.
      </div>
    );
  }

  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Statistics chart"
      >
        <defs>
          <linearGradient id="statsAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity={0.22} />
            <stop offset="100%" stopColor={accentColor} stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {/* Y-Axis Gridlines */}
        {gridLines.map((grid, idx) => (
          <g key={idx}>
            <line
              x1={pad.left}
              y1={grid.y}
              x2={width - pad.right}
              y2={grid.y}
              stroke="#e5e7eb"
              strokeWidth={0.1}
            />
            <text
              x={pad.left - 10}
              y={grid.y + 4}
              textAnchor="end"
              fontSize={11}
              fill="#6b7280"
            >
              {valuePrefix}
              {grid.label}
            </text>
          </g>
        ))}

        {/* Area Fill & Line */}
        {points.length > 1 && (
          <>
            <path d={areaPath} fill="url(#statsAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Hover Vertical Guide Line */}
        {hoveredPoint && (
          <line
            x1={hoveredPoint.x}
            y1={pad.top}
            x2={hoveredPoint.x}
            y2={pad.top + plotH}
            stroke={accentColor}
            strokeWidth={1}
            strokeDasharray="4 4"
            opacity={0.5}
          />
        )}

        {/* X-Axis Labels */}
        {points.map((p, i) => {
          const showLabel = i % labelStep === 0 || i === points.length - 1;
          if (!showLabel) return null;
          return (
            <text
              key={`label-${i}`}
              x={p.x}
              y={height - 10}
              textAnchor="middle"
              fontSize={11}
              fill="#6b7280"
            >
              {p.label}
            </text>
          );
        })}

        {/* Data Points + Invisible Wide Hover Targets */}
        {points.map((p, i) => {
          const isHovered = hoveredIndex === i;
          return (
            <g
              key={`pt-${i}`}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="cursor-pointer"
            >
              {/* Invisible hit target for easier hovering */}
              <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 6 : 4}
                fill={accentColor}
                stroke="#ffffff"
                strokeWidth={2}
                style={{ transition: 'r 150ms ease' }}
              />
            </g>
          );
        })}

        {/* SVG Floating Tooltip */}
        {hoveredPoint && (
          <g
            transform={`translate(${Math.min(
              Math.max(hoveredPoint.x - 45, pad.left),
              width - pad.right - 90
            )}, ${Math.max(hoveredPoint.y - 42, 4)})`}
            pointerEvents="none"
          >
            <rect width={90} height={32} rx={6} fill="#111827" opacity={0.92} />
            <text
              x={45}
              y={13}
              textAnchor="middle"
              fontSize={10}
              fill="#9ca3af"
            >
              {hoveredPoint.label}
            </text>
            <text
              x={45}
              y={26}
              textAnchor="middle"
              fontSize={11}
              fontWeight="bold"
              fill="#ffffff"
            >
              {valuePrefix}
              {hoveredPoint.value.toLocaleString()}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};