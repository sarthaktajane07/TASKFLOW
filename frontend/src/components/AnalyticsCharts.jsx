import { useState } from 'react';

/**
 * Clean, zero-dependency SVG charts matching the TASKFLOW dark design system.
 * All charts render interactive hover tooltips from real backend data.
 */

export function CompletedOverTimeChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 620;
  const height = 210;
  const pad = { top: 20, right: 16, bottom: 32, left: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(1, ...data.map((d) => d.count));
  const stepX = data.length > 1 ? plotW / (data.length - 1) : plotW;

  const points = data.map((d, i) => ({
    ...d,
    x: pad.left + i * stepX,
    y: pad.top + plotH - (d.count / maxVal) * plotH,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : '';

  const ticks = [0, Math.ceil(maxVal / 2), maxVal];
  const active = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Tasks completed over time">
        <defs>
          <linearGradient id="tfAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C6CF2" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#7C6CF2" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {ticks.map((t, idx) => {
          const y = pad.top + plotH - (t / maxVal) * plotH;
          return (
            <g key={`${t}-${idx}`}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 4"
              />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {t}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#tfAreaGrad)" />}
        {linePath && (
          <path d={linePath} fill="none" stroke="#7C6CF2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {points.map((p, i) => (
          <g key={p.key} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
            <rect x={p.x - stepX / 2} y={pad.top} width={Math.max(stepX, 16)} height={plotH + 24} fill="transparent" />
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 5 : 3}
              fill={hoverIdx === i ? '#f5f6fa' : '#7C6CF2'}
              stroke="#171b26"
              strokeWidth="2"
            />
            {(i === 0 || i === points.length - 1 || i % 3 === 0) && (
              <text x={p.x} y={height - 10} textAnchor="middle" className="chart-axis-text">
                {p.label}
              </text>
            )}
          </g>
        ))}

        {active && (
          <g transform={`translate(${Math.min(Math.max(active.x - 46, pad.left), width - 110)}, ${Math.max(active.y - 40, 4)})`}>
            <rect width="92" height="30" rx="6" fill="#0b0d12" stroke="rgba(255,255,255,0.16)" />
            <text x="46" y="13" textAnchor="middle" fill="#9298a8" fontSize="9.5">
              {active.label}
            </text>
            <text x="46" y="25" textAnchor="middle" fill="#f5f6fa" fontSize="10.5" fontWeight="600">
              {active.count} done
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function PlannedVsCompletedChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (data.length === 0) {
    return <p className="chart-empty">No project data available yet.</p>;
  }

  const width = 620;
  const height = 210;
  const pad = { top: 20, right: 16, bottom: 38, left: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.planned, d.completed)));
  const groupW = plotW / data.length;
  const barW = Math.min(26, Math.max(10, groupW * 0.28));

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Planned versus completed tasks">
        {[0, Math.ceil(maxVal / 2), maxVal].map((t, idx) => {
          const y = pad.top + plotH - (t / maxVal) * plotH;
          return (
            <g key={`${t}-${idx}`}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 4"
              />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {t}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = pad.left + i * groupW + groupW / 2;
          const plannedH = (d.planned / maxVal) * plotH;
          const doneH = (d.completed / maxVal) * plotH;
          return (
            <g key={d.id} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
              <rect
                x={cx - barW - 2}
                y={pad.top + plotH - plannedH}
                width={barW}
                height={Math.max(plannedH, 2)}
                rx="3"
                fill="rgba(146, 152, 168, 0.35)"
              />
              <rect
                x={cx + 2}
                y={pad.top + plotH - doneH}
                width={barW}
                height={Math.max(doneH, 2)}
                rx="3"
                fill="#43C59E"
              />
              <text x={cx} y={height - 14} textAnchor="middle" className="chart-axis-text">
                {d.name}
              </text>
              {hoverIdx === i && (
                <g transform={`translate(${Math.min(Math.max(cx - 56, pad.left), width - 120)}, ${pad.top - 4})`}>
                  <rect width="112" height="32" rx="6" fill="#0b0d12" stroke="rgba(255,255,255,0.16)" />
                  <text x="56" y="13" textAnchor="middle" fill="#9298a8" fontSize="9.5">
                    {d.name}
                  </text>
                  <text x="56" y="25" textAnchor="middle" fill="#f5f6fa" fontSize="10.2" fontWeight="600">
                    {d.completed}/{d.planned} completed
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        <span className="legend-item">
          <span className="status-dot" style={{ background: 'rgba(146,152,168,0.55)' }} />
          Planned
        </span>
        <span className="legend-item">
          <span className="status-dot" style={{ background: '#43C59E' }} />
          Completed
        </span>
      </div>
    </div>
  );
}

export function PriorityDonutChart({ data = [] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const size = 152;
  const stroke = 18;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const segments = data.map((d) => {
    const pct = total > 0 ? d.count / total : 0;
    const len = pct * circumference;
    const seg = { ...d, len, offset, pct: Math.round(pct * 100) };
    offset += len;
    return seg;
  });

  return (
    <div className="donut-layout">
      <div className="donut-ring-wrap">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Priority distribution">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={stroke}
          />
          {total > 0 &&
            segments.map((s) => (
              <circle
                key={s.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={s.color}
                strokeWidth={stroke}
                strokeDasharray={`${s.len} ${circumference - s.len}`}
                strokeDashoffset={-s.offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            ))}
        </svg>
        <div className="donut-center">
          <span className="donut-total">{total}</span>
          <span className="donut-sub">tasks</span>
        </div>
      </div>

      <div className="donut-legend">
        {segments.map((s) => (
          <div key={s.key} className="donut-legend-row">
            <span className="legend-item">
              <span className="status-dot" style={{ background: s.color }} />
              <span>{s.label}</span>
            </span>
            <span className="donut-legend-val">
              {s.count} ({s.pct}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WeeklyTrendChart({ data = [] }) {
  const width = 460;
  const height = 190;
  const pad = { top: 20, right: 16, bottom: 32, left: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.completed, d.created)));
  const groupW = data.length > 0 ? plotW / data.length : plotW;
  const barW = Math.min(24, groupW * 0.28);

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Weekly productivity trends">
        {[0, Math.ceil(maxVal / 2), maxVal].map((t, idx) => {
          const y = pad.top + plotH - (t / maxVal) * plotH;
          return (
            <g key={`${t}-${idx}`}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 4"
              />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {t}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = pad.left + i * groupW + groupW / 2;
          const createdH = (d.created / maxVal) * plotH;
          const completedH = (d.completed / maxVal) * plotH;
          return (
            <g key={d.label}>
              <rect
                x={cx - barW - 2}
                y={pad.top + plotH - createdH}
                width={barW}
                height={Math.max(createdH, 2)}
                rx="3"
                fill="rgba(124, 108, 242, 0.45)"
              />
              <rect
                x={cx + 2}
                y={pad.top + plotH - completedH}
                width={barW}
                height={Math.max(completedH, 2)}
                rx="3"
                fill="#5EA0F7"
              />
              <text x={cx} y={height - 10} textAnchor="middle" className="chart-axis-text">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        <span className="legend-item">
          <span className="status-dot" style={{ background: 'rgba(124,108,242,0.65)' }} />
          Created
        </span>
        <span className="legend-item">
          <span className="status-dot" style={{ background: '#5EA0F7' }} />
          Completed
        </span>
      </div>
    </div>
  );
}
