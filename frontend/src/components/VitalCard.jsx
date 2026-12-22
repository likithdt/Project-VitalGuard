import React from 'react';

/**
 * VitalCard - Real-Time Biometric Parameter Display (Tailwind v4)
 * Supports both (label, value, unit, baseline, status, icon) and (type, trend) APIs.
 */
const VitalCard = ({
  type,
  label,
  value,
  unit = '',
  baseline = null,
  status = 'normal',
  trend = null,
  icon = null,
}) => {
  const statusMap = {
    normal: {
      border: 'border-white',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      valueColor: 'text-slate-900',
      badgeLabel: 'Normal',
    },
    warning: {
      border: 'border-amber-200/90 bg-amber-50/30',
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      valueColor: 'text-amber-700',
      badgeLabel: 'Elevated',
    },
    critical: {
      border: 'border-rose-200/90 bg-rose-50/40',
      badge: 'bg-rose-50 text-rose-800 border-rose-200',
      valueColor: 'text-rose-700',
      badgeLabel: 'Critical',
    },
    nodata: {
      border: 'border-white',
      badge: 'bg-slate-100 text-slate-500 border-slate-200/70',
      valueColor: 'text-slate-400',
      badgeLabel: 'No Data',
    },
  };

  const effectiveStatus = value == null ? 'nodata' : status;
  const s = statusMap[effectiveStatus] || statusMap.normal;

  return (
    <div
      className={`vital-card rounded-[24px] border bg-white/88 backdrop-blur-xl p-5 shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] transition-all ${s.border}`}
      data-vital-type={type}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && (
            <span className="w-9 h-9 rounded-full bg-slate-100/90 text-slate-700 flex items-center justify-center text-sm shrink-0">
              {icon}
            </span>
          )}
          <span className="text-xs font-semibold text-slate-600 truncate">{label}</span>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${s.badge}`}>
          {s.badgeLabel}
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className={`font-display text-3xl sm:text-4xl font-light tabular-nums tracking-[-0.03em] ${s.valueColor}`}>
          {value ?? '--'}
        </span>
        {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
      </div>

      {(baseline || trend) && (
        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          {baseline && <span>Baseline: {baseline}</span>}
          {trend && <span className="font-mono font-medium">{trend}</span>}
        </div>
      )}
    </div>
  );
};

export default VitalCard;
