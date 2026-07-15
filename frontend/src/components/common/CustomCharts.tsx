/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';

// --- Type Definitions ---
interface ChartDataPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

interface AreaChartProps {
  data: ChartDataPoint[];
  color: string;
  height?: number;
}

interface BarChartProps {
  data: ChartDataPoint[];
  color: string;
  height?: number;
}

interface PieChartProps {
  data: { name: string; value: number; color: string }[];
  height?: number;
}

export function CustomAreaChart({ data, color, height = 240 }: AreaChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return <div className="h-48 flex items-center justify-center text-slate-400">No data</div>;

  const paddingLeft = 60;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 40;

  const width = 600;
  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxVal = Math.max(...data.map(d => d.value), 1);
  const roundedMax = Math.ceil(maxVal / 100000) * 100000; // Round up for scale

  // Generate SVG Points
  const points = data.map((d, index) => {
    const x = paddingLeft + (index / (data.length - 1)) * chartWidth;
    const y = paddingTop + chartHeight - (d.value / roundedMax) * chartHeight;
    return { x, y, label: d.label, value: d.value };
  });

  const pathD = points.length > 0 
    ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ') 
    : '';

  const areaD = points.length > 0 
    ? `${pathD} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`
    : '';

  return (
    <div className="relative w-full" style={{ height: `${height}px` }} id="custom-area-chart-container">
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
          const y = paddingTop + ratio * chartHeight;
          const val = Math.round(roundedMax * (1 - ratio));
          return (
            <g key={i} className="opacity-40">
              <line 
                x1={paddingLeft} 
                y1={y} 
                x2={width - paddingRight} 
                y2={y} 
                stroke="#e2e8f0" 
                strokeWidth="1" 
                strokeDasharray="4,4" 
              />
              <text 
                x={paddingLeft - 10} 
                y={y + 4} 
                fill="#64748b" 
                fontSize="10" 
                fontFamily="JetBrains Mono, monospace" 
                textAnchor="end"
              >
                ₹{(val / 1000).toFixed(0)}k
              </text>
            </g>
          );
        })}

        {/* X-Axis labels */}
        {data.map((d, index) => {
          const x = paddingLeft + (index / (data.length - 1)) * chartWidth;
          return (
            <text 
              key={index} 
              x={x} 
              y={height - 15} 
              fill="#64748b" 
              fontSize="10" 
              fontFamily="Inter, sans-serif" 
              textAnchor="middle"
            >
              {d.label}
            </text>
          );
        })}

        {/* Area fill */}
        <path d={areaD} fill="url(#chartGradient)" />

        {/* Stroke path */}
        <path d={pathD} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {/* Interactive dots and hover guides */}
        {points.map((p, index) => (
          <g key={index}>
            {/* Interactive zone */}
            <rect
              x={p.x - chartWidth / (data.length * 2)}
              y={paddingTop}
              width={chartWidth / data.length}
              height={chartHeight}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
            />

            {hoveredIndex === index && (
              <>
                <line 
                  x1={p.x} 
                  y1={paddingTop} 
                  x2={p.x} 
                  y2={paddingTop + chartHeight} 
                  stroke={color} 
                  strokeWidth="1.5" 
                  strokeDasharray="2,2" 
                />
                <circle cx={p.x} cy={p.y} r="6" fill="#ffffff" stroke={color} strokeWidth="3" />
              </>
            )}

            {/* Standard small dots */}
            {hoveredIndex !== index && (
              <circle cx={p.x} cy={p.y} r="3" fill={color} />
            )}
          </g>
        ))}
      </svg>

      {/* Hover Tooltip Overlay */}
      {hoveredIndex !== null && data[hoveredIndex] && (
        <div 
          className="absolute z-10 p-3 bg-slate-900/95 backdrop-blur text-white text-xs rounded-xl shadow-xl border border-slate-800 flex flex-col gap-1 transition-all duration-150 text-left"
          style={{
            left: `${Math.max(10, Math.min(80, (hoveredIndex / (data.length - 1)) * 80 + 5))}%`,
            top: '10px'
          }}
          id={`area-chart-tooltip-${hoveredIndex}`}
        >
          <span className="font-bold text-slate-300 block mb-0.5">{data[hoveredIndex].label}</span>
          <span className="text-[11px] font-semibold text-blue-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400" /> Gross Sales: ₹{data[hoveredIndex].value.toLocaleString('en-IN')}
          </span>
          {data[hoveredIndex].secondaryValue !== undefined && (
            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Net Profit: ₹{data[hoveredIndex].secondaryValue.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function CustomBarChart({ data, color, height = 240 }: BarChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return <div className="h-48 flex items-center justify-center text-slate-400">No data</div>;

  const paddingLeft = 40;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 40;

  const width = 600;
  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxVal = Math.max(...data.map(d => d.value), 1);
  const roundedMax = Math.ceil(maxVal / 5) * 5;

  const barWidth = (chartWidth / data.length) * 0.6;
  const gap = (chartWidth / data.length) * 0.4;

  return (
    <div className="relative w-full" style={{ height: `${height}px` }} id="custom-bar-chart-container">
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        {/* Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
          const y = paddingTop + ratio * chartHeight;
          const val = Math.round(roundedMax * (1 - ratio));
          return (
            <g key={i} className="opacity-40">
              <line 
                x1={paddingLeft} 
                y1={y} 
                x2={width - paddingRight} 
                y2={y} 
                stroke="#e2e8f0" 
                strokeWidth="1" 
                strokeDasharray="4,4" 
              />
              <text 
                x={paddingLeft - 10} 
                y={y + 4} 
                fill="#64748b" 
                fontSize="10" 
                fontFamily="JetBrains Mono, monospace" 
                textAnchor="end"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Bars and labels */}
        {data.map((d, index) => {
          const x = paddingLeft + index * (barWidth + gap) + gap / 2;
          const barHeight = (d.value / roundedMax) * chartHeight;
          const y = paddingTop + chartHeight - barHeight;

          return (
            <g key={index}>
              {/* Animated hover background */}
              <rect
                x={x - gap / 4}
                y={paddingTop}
                width={barWidth + gap / 2}
                height={chartHeight}
                fill={hoveredIndex === index ? `${color}10` : 'transparent'}
                rx="6"
                className="cursor-pointer transition-colors"
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
              />

              {/* Bar */}
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 2)}
                fill={hoveredIndex === index ? color : `${color}cc`}
                rx="4"
                className="transition-all duration-200"
              />

              {/* Label */}
              <text
                x={x + barWidth / 2}
                y={height - 15}
                fill="#64748b"
                fontSize="10"
                fontFamily="Inter, sans-serif"
                textAnchor="middle"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Hover Tooltip */}
      {hoveredIndex !== null && data[hoveredIndex] && (
        <div 
          className="absolute z-10 p-3 bg-slate-900/95 backdrop-blur text-white text-xs rounded-xl shadow-xl border border-slate-800 flex flex-col gap-1 transition-all duration-150"
          style={{
            left: `${Math.max(10, Math.min(80, (hoveredIndex / data.length) * 90))}%`,
            top: '10px'
          }}
          id={`bar-chart-tooltip-${hoveredIndex}`}
        >
          <span className="font-semibold text-slate-300">{data[hoveredIndex].label}</span>
          <span className="text-sm font-bold text-blue-400">{data[hoveredIndex].value} Tickets</span>
        </div>
      )}
    </div>
  );
}

export function CustomPieChart({ data, height = 240 }: PieChartProps) {
  if (!data || data.length === 0) return <div className="h-48 flex items-center justify-center text-slate-400">No data</div>;

  const total = data.reduce((acc, d) => acc + d.value, 0);
  const size = 200;
  const radius = size / 2 - 20;
  const center = size / 2;

  let accumulatedAngle = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-8 py-4" id="custom-pie-chart-container">
      <svg width={size} height={size} className="overflow-visible">
        {data.map((d, index) => {
          const angle = (d.value / total) * 360;
          
          // Coordinate math for SVG pie slice
          const x1 = center + radius * Math.cos((accumulatedAngle - 90) * Math.PI / 180);
          const y1 = center + radius * Math.sin((accumulatedAngle - 90) * Math.PI / 180);
          
          accumulatedAngle += angle;
          
          const x2 = center + radius * Math.cos((accumulatedAngle - 90) * Math.PI / 180);
          const y2 = center + radius * Math.sin((accumulatedAngle - 90) * Math.PI / 180);

          const largeArcFlag = angle > 180 ? 1 : 0;

          const pathD = `
            M ${center} ${center}
            L ${x1} ${y1}
            A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}
            Z
          `;

          const percent = ((d.value / total) * 100).toFixed(0);

          return (
            <path
              key={index}
              d={pathD}
              fill={d.color}
              className="transition-transform duration-200 hover:scale-105 origin-center cursor-pointer opacity-90 hover:opacity-100"
              title={`${d.name}: ${percent}%`}
            />
          );
        })}
        {/* Inner cutout for donut effect */}
        <circle cx={center} cy={center} r={radius * 0.55} fill="#ffffff" />
        <text cx={center} cy={center} y={center + 5} textAnchor="middle" className="font-sans font-bold text-slate-800 text-sm">
          Total Stock
        </text>
      </svg>

      <div className="flex flex-col gap-3">
        {data.map((d, index) => {
          const percent = total > 0 ? ((d.value / total) * 100).toFixed(1) : '0';
          return (
            <div key={index} className="flex items-center gap-3 text-xs font-sans">
              <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: d.color }} />
              <div className="flex flex-col">
                <span className="font-medium text-slate-700">{d.name}</span>
                <span className="text-slate-400 font-mono">{d.value} units ({percent}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
