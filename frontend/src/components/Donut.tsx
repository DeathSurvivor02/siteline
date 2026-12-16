import { useState } from 'react';
import type { WeeklyReport } from '../logic';

/** SVG port of Controls/DonutChartControl.cs: 72% inner radius ring, slice borders, % and "WK n" in the centre. */
export function Donut({ report, dark, size = 118 }: { report: WeeklyReport; dark: boolean; size?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const c = size / 2;
  const R = size / 2 - 6;
  const r = R * 0.72;
  const total = report.slices.reduce((a, s) => a + s.count, 0);
  const starts = report.slices.reduce<number[]>((acc, _sl, i) => [...acc, i === 0 ? -90 : acc[i - 1] + (report.slices[i - 1].count / (total || 1)) * 360], []);
  const arc = (a0: number, a1: number) => {
    const rad = (d: number) => (d * Math.PI) / 180;
    const p = (rr: number, a: number) => `${c + rr * Math.cos(rad(a))} ${c + rr * Math.sin(rad(a))}`;
    const large = a1 - a0 > 180 ? 1 : 0;
    return `M ${p(R, a0)} A ${R} ${R} 0 ${large} 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 ${large} 0 ${p(r, a0)} Z`;
  };
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block', margin: '0 auto 8px' }}>
      {total === 0 && <circle cx={c} cy={c} r={(R + r) / 2} fill="none" stroke={dark ? '#3E3E42' : '#E5E7EB'} strokeWidth={R - r} />}
      {report.slices.map((s, i) => {
        if (s.count <= 0) return null;
        const sweep = (s.count / total) * 360;
        const a0 = starts[i], a1 = a0 + Math.min(sweep, 359.99);
        const sel = hover === i;
        return (
          <path key={s.name} d={arc(a0, a1)} fill={s.color}
            stroke={sel ? (dark ? '#fff' : '#111827') : dark ? '#252526' : '#fff'} strokeWidth={sel ? 2.5 : 2}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ cursor: 'pointer' }}>
            <title>{`${s.name}: ${s.count} (${Math.round(s.pct)}%)`}</title>
          </path>
        );
      })}
      <text x={c} y={c - 1} textAnchor="middle" fontSize="20" fontWeight="700" fill={dark ? '#F3F2F1' : '#111827'} style={{ fontFamily: 'var(--sans)' }}>
        {report.overallPct}%
      </text>
      <text x={c} y={c + 17} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={dark ? '#B4B4B8' : '#6B7280'} style={{ fontFamily: 'var(--sans)' }}>
        WK {report.week}
      </text>
    </svg>
  );
}
