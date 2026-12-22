import React from 'react';

/**
 * CommandScoreOrb — Sculpted radial hero centerpiece reusable across every role dashboard
 * (Bed Occupancy for Hospital Admin, Fleet Readiness for System Admin, Case Load for Doctor,
 * Journey Progress for Ambulance Driver, Body Health for Family Guardian).
 */
export const CommandScoreOrb = ({
  value = 0,
  displayText = null,
  label = 'System Readiness',
  badge = 'OPTIMAL',
  topArcLabel = 'LIVE TELEMETRY',
  bottomArcLabel = 'VITALGUARD NETWORK',
  tone = 'emerald', // 'emerald' | 'indigo' | 'rose' | 'amber'
  size = 244,
}) => {
  const safeVal = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const palette = {
    emerald: { stroke: '#10B981', gradA: '#6EE7B7', gradB: '#059669', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', halo: 'rgba(110,231,183,0.42)' },
    indigo: { stroke: '#5B67CA', gradA: '#A5B4FC', gradB: '#4F46E5', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', halo: 'rgba(165,180,252,0.48)' },
    rose: { stroke: '#E11D48', gradA: '#FB7185', gradB: '#BE123C', badge: 'bg-rose-50 text-rose-700 border-rose-200', halo: 'rgba(251,113,133,0.42)' },
    amber: { stroke: '#D97706', gradA: '#FCD34D', gradB: '#B45309', badge: 'bg-amber-50 text-amber-800 border-amber-200', halo: 'rgba(252,211,77,0.42)' },
  };
  const p = palette[tone] || palette.indigo;

  const r = 114;
  const circ = 2 * Math.PI * r;
  const ratio = Math.max(0.05, safeVal / 100);
  const offset = circ * (1 - ratio);
  const rad = (-90 + 360 * ratio) * (Math.PI / 180);
  const dotX = 148 + r * Math.cos(rad);
  const dotY = 148 + r * Math.sin(rad);
  const gradId = `cmdArc-${tone}`;

  return (
    <div
      className="relative mx-auto select-none shrink-0"
      style={{ width: size, height: size }}
    >
      <div
        className="absolute inset-4 rounded-full blur-2xl opacity-75 pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${p.halo} 0%, rgba(244,184,196,0.22) 55%, transparent 78%)`,
        }}
      />

      <svg viewBox="0 0 296 296" className="w-full h-full relative z-10 overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.gradA} />
            <stop offset="60%" stopColor={p.stroke} />
            <stop offset="100%" stopColor={p.gradB} />
          </linearGradient>
          <path id={`cmdTop-${tone}`} d="M 148,18 A 130,130 0 0,1 278,148" fill="none" />
          <path id={`cmdBot-${tone}`} d="M 18,148 A 130,130 0 0,0 278,148" fill="none" />
        </defs>

        <circle
          cx="148"
          cy="148"
          r="130"
          fill="none"
          stroke="rgba(100, 116, 139, 0.22)"
          strokeWidth="1"
          strokeDasharray="2 5"
        />

        <text className="fill-slate-500 text-[9px] font-semibold tracking-[0.22em] uppercase">
          <textPath href={`#cmdTop-${tone}`} startOffset="52%" textAnchor="middle">
            {topArcLabel}
          </textPath>
        </text>
        <text className="fill-slate-500 text-[9px] font-semibold tracking-[0.22em] uppercase">
          <textPath href={`#cmdBot-${tone}`} startOffset="50%" textAnchor="middle">
            {bottomArcLabel}
          </textPath>
        </text>

        {Array.from({ length: 44 }).map((_, i) => {
          const a = (i / 44) * 360 - 90;
          const ar = (a * Math.PI) / 180;
          const filled = i / 44 <= safeVal / 100;
          return (
            <line
              key={i}
              x1={148 + 98 * Math.cos(ar)}
              y1={148 + 98 * Math.sin(ar)}
              x2={148 + (filled ? 105 : 102) * Math.cos(ar)}
              y2={148 + (filled ? 105 : 102) * Math.sin(ar)}
              stroke={filled ? p.stroke : 'rgba(148, 163, 184, 0.28)'}
              strokeOpacity={filled ? 0.45 : 0.6}
              strokeWidth={i % 4 === 0 ? 2 : 1.2}
              strokeLinecap="round"
            />
          );
        })}

        <circle cx="148" cy="148" r={r} fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="4.5" />
        <circle
          cx="148"
          cy="148"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 148 148)"
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        <circle cx={dotX} cy={dotY} r="5" fill="#FFFFFF" stroke={p.stroke} strokeWidth="2.5" />
      </svg>

      <div
        className="absolute inset-[50px] rounded-full flex flex-col items-center justify-center text-center backdrop-blur-xl border border-white/80 z-20"
        style={{
          background: 'linear-gradient(145deg, rgba(255,255,255,0.9) 0%, rgba(238,240,250,0.72) 100%)',
          boxShadow: '0 20px 50px -20px rgba(71, 85, 105, 0.25), inset 0 1px 0 rgba(255,255,255,0.9)',
        }}
      >
        <span className="font-display text-[42px] font-light tracking-[-0.04em] leading-none text-slate-900 tabular-nums">
          {displayText ?? `${Math.round(safeVal)}%`}
        </span>
        <span className="mt-1.5 text-[11px] font-medium text-slate-600 px-2 leading-tight">
          {label}
        </span>
        <span className={`mt-2 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${p.badge}`}>
          {badge}
        </span>
      </div>
    </div>
  );
};

/**
 * ObsidianCommandDock — Signature high-contrast dark bottom command dock (#0B0D10).
 */
export const ObsidianCommandDock = ({ children, caption = null }) => (
  <section
    className="relative rounded-[32px] bg-[#0B0D10] text-white p-5 sm:p-7 pt-8 shadow-[0_30px_70px_-30px_rgba(11,13,16,0.6)] overflow-hidden"
  >
    <div className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-12 h-5 rounded-b-2xl bg-[#EEF0F7]" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-1">{children}</div>
    {caption && <p className="mt-5 text-[10px] text-white/35 text-center">{caption}</p>}
  </section>
);
