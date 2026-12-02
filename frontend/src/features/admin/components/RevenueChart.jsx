import { useState } from 'react';
import { cn } from '@/lib/cn';
import { money, number } from '@/lib/format';
import { shortDay } from '../lib/dates';

const W = 720;
const H = 220;
const PAD = { top: 12, right: 8, bottom: 28, left: 52 };

/** Round a maximum up to a "nice" axis ceiling (1, 2, 5 × 10^n). */
function niceCeil(value) {
  if (value <= 0) return 100;
  const exp = 10 ** Math.floor(Math.log10(value));
  const n = value / exp;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * exp;
}

/**
 * Hand-built daily revenue bar chart. Hover/focus reveals a tooltip; a
 * visually hidden table carries the same data for screen readers.
 */
export function RevenueChart({ data, currency = 'GBP' }) {
  const [active, setActive] = useState(null);
  const max = niceCeil(Math.max(...data.map((d) => d.revenue), 0));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(28, slot * 0.68));
  const labelEvery = Math.ceil(data.length / 8);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = active !== null ? data[active] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Daily revenue chart" onMouseLeave={() => setActive(null)}>
        {ticks.map((t) => {
          const y = PAD.top + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : '3 4'} />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="fill-muted font-mono" fontSize="10">
                {money(max * t, currency).replace(/\.00$/, '')}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = max ? (d.revenue / max) * innerH : 0;
          const x = PAD.left + slot * i + (slot - barW) / 2;
          const isActive = active === i;
          return (
            <g key={d.date}>
              {/* Full-height hit area makes small bars easy to hover. */}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={innerH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${shortDay(d.date)}: ${money(d.revenue, currency)}, ${d.orders} orders`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="outline-none"
              />
              <rect
                x={x}
                y={PAD.top + innerH - h}
                width={barW}
                height={Math.max(h, d.revenue > 0 ? 1.5 : 0)}
                rx={1.5}
                className={cn('pointer-events-none transition-colors', isActive ? 'fill-accent' : 'fill-ink')}
              />
              {i % labelEvery === 0 && (
                <text x={PAD.left + slot * i + slot / 2} y={H - 8} textAnchor="middle" className="fill-muted font-mono" fontSize="10">
                  {shortDay(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hovered && (
        <div
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-md bg-ink px-3 py-2 text-xs text-paper shadow-pop"
          style={{ left: `${((PAD.left + slot * active + slot / 2) / W) * 100}%` }}
        >
          <p className="font-mono text-2xs text-paper/60 uppercase">{shortDay(hovered.date)}</p>
          <p className="num mt-0.5 text-sm font-semibold">{money(hovered.revenue, currency)}</p>
          <p className="num text-paper/70">{number(hovered.orders)} orders</p>
        </div>
      )}
      <table className="sr-only">
        <caption>Revenue per day</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Revenue</th>
            <th scope="col">Orders</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{d.date}</td>
              <td>{money(d.revenue, currency)}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
