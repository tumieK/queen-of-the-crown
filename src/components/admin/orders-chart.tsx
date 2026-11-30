"use client";
import { useState } from "react";
import { formatZAR } from "@/lib/money";

/**
 * 14-day daily orders bar chart (single series → single hue, no legend; title names it).
 * Order value is shown in the hover tooltip rather than on a second axis.
 * A visually-hidden table provides the accessible data view.
 */
const BAR = "#a87a2c"; // validated: lightness band, chroma floor, ≥3:1 vs surface

export function OrdersChart({ data }: { data: { date: string; orders: number; valueCents: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, padL = 32, padB = 26, padT = 12;
  const max = Math.max(4, ...data.map((d) => d.orders));
  const niceMax = Math.ceil(max / 4) * 4;
  const plotW = W - padL - 8, plotH = H - padB - padT;
  const slot = plotW / data.length;
  const barW = Math.max(6, slot - 6);
  const y = (v: number) => padT + plotH - (v / niceMax) * plotH;
  const ticks = [0, niceMax / 4, niceMax / 2, (3 * niceMax) / 4, niceMax];
  const label = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-ZA", { day: "numeric", month: "short", timeZone: "UTC" });
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Orders per day over the last 14 days">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 8} y1={y(t)} y2={y(t)} stroke="#ece6dd" strokeWidth={1} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#6f625c">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * slot + (slot - barW) / 2;
          const top = y(d.orders);
          const hgt = padT + plotH - top;
          const r = Math.min(4, hgt, barW / 2);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${label(d.date)}: ${d.orders} orders, ${formatZAR(d.valueCents)}`}>
              <rect x={padL + i * slot} y={padT} width={slot} height={plotH} fill="transparent" />
              {d.orders > 0 && (
                <path
                  d={`M${x},${padT + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${padT + plotH} Z`}
                  fill={BAR}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  className="transition-opacity"
                />
              )}
              {(i % 2 === 0 || data.length <= 7) && <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#6f625c">{label(d.date)}</text>}
            </g>
          );
        })}
        <line x1={padL} x2={W - 8} y1={padT + plotH} y2={padT + plotH} stroke="#cfc6ba" strokeWidth={1} />
      </svg>
      {h && hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-md border border-sand bg-white px-3 py-2 text-xs shadow-lg" style={{ left: `clamp(0px, calc(${((padL + hover * slot + slot / 2) / W) * 100}% - 70px), calc(100% - 140px))` }}>
          <p className="font-semibold">{label(h.date)}</p>
          <p className="text-ink">{h.orders} order{h.orders === 1 ? "" : "s"}</p>
          <p className="text-muted">{formatZAR(h.valueCents)} order value</p>
        </div>
      )}
      <table className="sr-only">
        <caption>Orders per day</caption>
        <thead><tr><th>Date</th><th>Orders</th><th>Order value</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.date}><td>{d.date}</td><td>{d.orders}</td><td>{formatZAR(d.valueCents)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
