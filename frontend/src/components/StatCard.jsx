import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

/**
 * StatCard - Clinical KPI Summary Card (Tailwind v4)
 * Supports both (subtitle, trend, trendDirection, status, color) and (subtext, tone) APIs.
 */
const StatCard = ({
  icon,
  label,
  value,
  subtitle = null,
  subtext = null,
  trend = null,
  trendDirection = 'neutral',
  status = null,
  color = null,
  tone = null,
  className = '',
}) => {
  const effectiveTone = tone || status || color;
  const effectiveSub = subtitle ?? subtext;

  const toneColors = {
    critical: 'border-rose-200/80 bg-rose-50/60',
    warning: 'border-amber-200/80 bg-amber-50/60',
    success: 'border-emerald-200/80 bg-emerald-50/60',
    teal: 'border-emerald-200/80 bg-emerald-50/60',
    primary: 'border-indigo-200/70 bg-white/88',
    amber: 'border-amber-200/80 bg-amber-50/60',
    rose: 'border-rose-200/80 bg-rose-50/60',
    slate: 'border-white bg-white/88',
    neutral: 'border-white bg-white/88',
  };

  const iconTones = {
    critical: 'bg-rose-100 text-rose-700',
    rose: 'bg-rose-100 text-rose-700',
    warning: 'bg-amber-100 text-amber-700',
    amber: 'bg-amber-100 text-amber-700',
    success: 'bg-emerald-100 text-emerald-700',
    teal: 'bg-emerald-100 text-emerald-700',
    primary: 'bg-slate-100 text-slate-800',
  };

  const cardSurface = toneColors[effectiveTone] || 'border-white bg-white/88';
  const iconBg = iconTones[effectiveTone] || 'bg-slate-100 text-slate-800';

  const trendColors = {
    up: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    down: 'text-rose-700 bg-rose-50 border-rose-200',
    neutral: 'text-slate-600 bg-slate-100 border-slate-200',
  };

  return (
    <div
      className={`stat-card rounded-[24px] border backdrop-blur-xl p-5 shadow-[0_12px_30px_-20px_rgba(15,23,42,0.18)] transition-all ${cardSurface} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
            {label}
          </div>
          <div className="mt-1.5 font-display text-3xl font-light text-slate-900 tabular-nums tracking-[-0.03em]">
            {value}
          </div>
        </div>
        {icon && (
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-base ${iconBg}`}>
            {icon}
          </div>
        )}
      </div>

      {(effectiveSub || trend !== null) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {effectiveSub && <span className="text-slate-500 truncate">{effectiveSub}</span>}
          {trend !== null && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                trendColors[trendDirection] || trendColors.neutral
              }`}
            >
              {trendDirection === 'up' && <TrendingUp className="w-3 h-3" />}
              {trendDirection === 'down' && <TrendingDown className="w-3 h-3" />}
              <span>{trend}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default StatCard;
