import { useState } from 'react';
import { formatInt } from '../utils/format.js';

/**
 * Accessible, crisp SVG dual/single-series trend line chart.
 * Follows tastecode-dev charts.js & ui-ux-pro-max rules: round ticks, subtle horizontal gridlines, tabular figures.
 */
export function TrendLineChart({
  data,
  xKey,
  series,
  height = 210,
  ariaLabel = 'Time-series chart',
  formatValue = formatInt,
  formatTick = formatInt,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data || data.length === 0) {
    return <p className="muted small-copy">No timeline records available for this view.</p>;
  }

  const width = 650;
  const padL = 56;
  const padR = 44;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxRaw = Math.max(
    4,
    ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0))
  );
  const mag = 10 ** Math.floor(Math.log10(maxRaw));
  const step = [1, 2, 2.5, 5, 10].map((m) => (m * mag) / 4).find((s) => s * 4 >= maxRaw) || maxRaw / 4;
  const yMax = Math.ceil(maxRaw / step) * step;
  const yTicks = [0, 1, 2, 3, 4].map((i) => Math.round(i * (yMax / 4) * 100) / 100);

  const xPos = (i) => (data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW);
  const yPos = (val) => padT + plotH - (Math.max(0, val) / (yMax || 1)) * plotH;

  const buildPath = (key) =>
    data.reduce((acc, row, i) => {
      const val = Number(row[key]) || 0;
      const x = xPos(i);
      const y = yPos(val);
      if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const prevX = xPos(i - 1);
      const prevY = yPos(Number(data[i - 1][key]) || 0);
      const midX = ((prevX + x) / 2).toFixed(1);
      return `${acc} C ${midX} ${prevY.toFixed(1)}, ${midX} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    }, '');

  const maxLabels = 6;
  const labelStep = Math.max(1, Math.ceil(data.length / maxLabels));
  const primary = series[0];

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id="mv-chart-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-strong)" stopOpacity=".14" />
            <stop offset="100%" stopColor="var(--accent-strong)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={padL} x2={width - padR} y1={yPos(tick)} y2={yPos(tick)} className="chart-grid" />
            <text x={padL - 8} y={yPos(tick) + 4} textAnchor="end" className="chart-label">
              {formatTick(tick)}
            </text>
          </g>
        ))}

        {primary && data.length > 1 && (
          <path
            d={`${buildPath(primary.key)} L ${xPos(data.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`}
            fill="url(#mv-chart-area)"
          />
        )}

        {series.map((s, idx) => (
          <path
            key={s.key}
            d={buildPath(s.key)}
            className={idx === 0 ? 'chart-line' : 'chart-line-secondary'}
            style={s.color ? { stroke: s.color } : undefined}
          />
        ))}

        {data.map((row, idx) => {
          const val = Number(row[primary.key]) || 0;
          const x = xPos(idx);
          const showLabel =
            (idx % labelStep === 0 && data.length - 1 - idx >= Math.max(1, Math.ceil(labelStep * 0.75))) ||
            idx === data.length - 1;
          return (
            <g key={row[xKey] || idx} onMouseEnter={() => setHoverIdx(idx)} onMouseLeave={() => setHoverIdx(null)}>
              <rect x={x - 20} y={padT} width="40" height={plotH + 12} fill="transparent" />
              <circle
                cx={x}
                cy={yPos(val)}
                r={hoverIdx === idx ? 5 : 3}
                className="chart-point"
                style={primary.color ? { fill: primary.color } : undefined}
              />
              {showLabel && (
                <text x={x} y={height - 10} textAnchor="middle" className="chart-label">
                  {row[xKey]}
                </text>
              )}
              <title>
                {row[xKey]}: {series.map((s) => `${s.label} ${formatValue(row[s.key])}`).join(' · ')}
              </title>
            </g>
          );
        })}

        {hoverIdx !== null && data[hoverIdx] && (
          <g aria-hidden="true">
            <line x1={xPos(hoverIdx)} x2={xPos(hoverIdx)} y1={padT} y2={padT + plotH} className="chart-crosshair" />
            <rect
              x={Math.min(width - padR - 156, Math.max(padL, xPos(hoverIdx) - 78))}
              y={4}
              width="156"
              height="30"
              rx="6"
              className="chart-tooltip-bg"
            />
            <text
              x={Math.min(width - padR - 78, Math.max(padL + 78, xPos(hoverIdx)))}
              y={23}
              textAnchor="middle"
              className="chart-tooltip-text"
            >
              {data[hoverIdx][xKey]} · {formatValue(data[hoverIdx][primary.key])}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Clean ranked horizontal bar list (one row = label + value + proportional emerald bar).
 */
export function HorizontalBarList({ items, formatValue = formatInt, labelTransform, onSelect }) {
  if (!items || items.length === 0) {
    return <p className="muted small-copy">No breakdown items recorded.</p>;
  }
  const max = Math.max(1, ...items.map((x) => Number(x.count ?? x.value) || 0));

  return (
    <div className="bar-list">
      {items.map((item, idx) => {
        const val = Number(item.count ?? item.value) || 0;
        const pct = Math.max(2, Math.round((val / max) * 100));
        const text = labelTransform ? labelTransform(item.label) : item.label;
        return (
          <div key={item.label || idx} className="bar-list-row">
            <div className="bar-list-head">
              {onSelect ? (
                <button type="button" className="text-button bar-list-label" onClick={() => onSelect(item)}>
                  {text}
                </button>
              ) : (
                <span className="bar-list-label" title={text}>
                  {text}
                </span>
              )}
              <span className="bar-list-value mono">
                {formatValue(val)}
                {item.units ? ` ${item.units}` : ''}
              </span>
            </div>
            <div className="bar-track" aria-hidden="true">
              <div className="bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
