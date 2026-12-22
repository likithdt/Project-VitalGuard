import React from 'react';

/**
 * HealthScoreOrb — Atmospheric radial health score centerpiece
 * Inspired by calm, editorial consumer-biometrics dashboards.
 */
export const HealthScoreOrb = ({
  healthScore,
  severity = 'NO_DATA',
  hrValue,
  spo2Value,
  tempValue,
}) => {
  const numericScore =
    typeof healthScore === 'number' && Number.isFinite(healthScore)
      ? Math.max(0, Math.min(100, Math.round(healthScore)))
      : null;

  const isCritical = severity === 'CRITICAL';
  const isHigh = severity === 'HIGH';
  const isModerate = severity === 'MODERATE';

  const ringColor = isCritical
    ? '#E11D48'
    : isHigh
    ? '#EA580C'
    : isModerate
    ? '#CA8A04'
    : numericScore == null
    ? '#94A3B8'
    : '#5B67CA';

  const ringGlow = isCritical
    ? 'rgba(225, 29, 72, 0.28)'
    : isHigh
    ? 'rgba(234, 88, 12, 0.24)'
    : isModerate
    ? 'rgba(202, 138, 4, 0.22)'
    : numericScore == null
    ? 'rgba(148, 163, 184, 0.2)'
    : 'rgba(99, 102, 241, 0.28)';

  const outerRadius = 114;
  const circumference = 2 * Math.PI * outerRadius;
  const progressRatio = numericScore != null ? numericScore / 100 : 0.08;
  const dashOffset = circumference * (1 - progressRatio);
  const angleRad = (-90 + 360 * progressRatio) * (Math.PI / 180);
  const dotX = 148 + outerRadius * Math.cos(angleRad);
  const dotY = 148 + outerRadius * Math.sin(angleRad);

  return (
    <div className="relative w-[248px] h-[248px] mx-auto select-none">
      {/* Ambient diffused halo */}
      <div
        className="absolute inset-4 rounded-full blur-2xl opacity-75 pointer-events-none transition-colors duration-500"
        style={{
          background: isCritical
            ? 'radial-gradient(circle, rgba(251,113,133,0.42) 0%, rgba(196,181,253,0.18) 55%, transparent 78%)'
            : isHigh
            ? 'radial-gradient(circle, rgba(253,186,116,0.42) 0%, rgba(196,181,253,0.18) 55%, transparent 78%)'
            : 'radial-gradient(circle, rgba(165,180,252,0.52) 0%, rgba(244,184,196,0.34) 48%, transparent 76%)',
        }}
      />

      <svg viewBox="0 0 296 296" className="w-full h-full relative z-10 overflow-visible">
        <defs>
          <linearGradient id="healthArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isCritical ? '#FB7185' : isHigh ? '#FDBA74' : '#818CF8'} />
            <stop offset="52%" stopColor={ringColor} />
            <stop offset="100%" stopColor={isCritical ? '#BE123C' : isHigh ? '#EA580C' : '#E2A3B7'} />
          </linearGradient>
          <filter id="orbGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <path
            id="arcLabelTop"
            d="M 52,148 A 96,96 0 0,1 244,148"
            fill="none"
          />
          <path
            id="arcLabelRight"
            d="M 148,18 A 130,130 0 0,1 278,148"
            fill="none"
          />
          <path
            id="arcLabelBottom"
            d="M 18,148 A 130,130 0 0,0 278,148"
            fill="none"
          />
        </defs>

        {/* Outer whisper orbital circle */}
        <circle
          cx="148"
          cy="148"
          r="130"
          fill="none"
          stroke="rgba(100, 116, 139, 0.22)"
          strokeWidth="1"
          strokeDasharray="2 5"
        />

        {/* Delicate orbital metric labels */}
        <text className="fill-slate-500 text-[9px] font-semibold tracking-[0.22em] uppercase">
          <textPath href="#arcLabelRight" startOffset="52%" textAnchor="middle">
            {hrValue != null ? `HR ${hrValue}` : 'HEART RATE'}
          </textPath>
        </text>
        <text className="fill-slate-500 text-[9px] font-semibold tracking-[0.22em] uppercase">
          <textPath href="#arcLabelBottom" startOffset="50%" textAnchor="middle">
            {spo2Value != null ? `SPO2 ${spo2Value}%` : 'OXYGEN'} · {tempValue != null ? `${tempValue}°C` : 'TEMP'}
          </textPath>
        </text>

        {/* Soft petal/segment ticks around the ring */}
        {Array.from({ length: 48 }).map((_, i) => {
          const a = (i / 48) * 360 - 90;
          const rad = (a * Math.PI) / 180;
          const filled = numericScore != null && i / 48 <= progressRatio;
          const inner = 98;
          const outer = filled ? 105 + (i % 3 === 0 ? 3 : 0) : 102;
          return (
            <line
              key={i}
              x1={148 + inner * Math.cos(rad)}
              y1={148 + inner * Math.sin(rad)}
              x2={148 + outer * Math.cos(rad)}
              y2={148 + outer * Math.sin(rad)}
              stroke={filled ? ringColor : 'rgba(148, 163, 184, 0.28)'}
              strokeOpacity={filled ? 0.45 : 0.6}
              strokeWidth={i % 4 === 0 ? 2 : 1.2}
              strokeLinecap="round"
            />
          );
        })}

        {/* Track circle */}
        <circle
          cx="148"
          cy="148"
          r={outerRadius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.65)"
          strokeWidth="4.5"
        />

        {/* Progress arc */}
        <circle
          cx="148"
          cy="148"
          r={outerRadius}
          fill="none"
          stroke="url(#healthArcGrad)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 148 148)"
          style={{
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)',
            filter: `drop-shadow(0 0 6px ${ringGlow})`,
          }}
        />

        {/* Glowing endpoint bead */}
        <circle
          cx={dotX}
          cy={dotY}
          r="5"
          fill="#FFFFFF"
          stroke={ringColor}
          strokeWidth="2.5"
          filter="url(#orbGlow)"
        />
      </svg>

      {/* Center frosted glass medallion */}
      <div
        className="absolute inset-[50px] rounded-full flex flex-col items-center justify-center text-center backdrop-blur-xl border border-white/80 z-20"
        style={{
          background:
            'linear-gradient(145deg, rgba(255,255,255,0.88) 0%, rgba(238,240,250,0.68) 100%)',
          boxShadow:
            '0 20px 50px -20px rgba(71, 85, 105, 0.25), inset 0 1px 0 rgba(255,255,255,0.9)',
        }}
      >
        <span className="font-display text-[44px] font-light tracking-[-0.04em] leading-none text-slate-900 tabular-nums">
          {numericScore != null ? `${numericScore}%` : '--'}
        </span>
        <span className="mt-2 text-xs font-medium text-slate-600 tracking-tight">
          Overall Body Health
        </span>
        <span
          className={`mt-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
            isCritical
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : isHigh
              ? 'bg-orange-50 text-orange-700 border-orange-200'
              : isModerate
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : numericScore == null
              ? 'bg-slate-100 text-slate-500 border-slate-200'
              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
          }`}
        >
          {severity === 'NO_DATA' ? 'Awaiting Data' : `${severity} RISK`}
        </span>
      </div>
    </div>
  );
};

/**
 * HeartRateSparkline — Smooth editorial line waveform with glowing endpoint dot.
 */
export const HeartRateSparkline = ({ values = [], status = 'normal' }) => {
  const safe = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const series = safe.length >= 2 ? safe.slice(-12) : [68, 71, 70, 74, 72, 75, 73, 72, 74, 72];
  const min = Math.min(...series) - 4;
  const max = Math.max(...series) + 4;
  const range = Math.max(max - min, 1);

  const w = 152;
  const h = 44;
  const pts = series.map((v, i) => ({
    x: (i / (series.length - 1)) * (w - 8) + 4,
    y: h - 6 - ((v - min) / range) * (h - 14),
  }));

  const pathD = pts
    .map((p, i) => {
      if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const prev = pts[i - 1];
      const cx = ((prev.x + p.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');

  const last = pts[pts.length - 1];
  const strokeColor =
    status === 'critical'
      ? '#E11D48'
      : status === 'warning'
      ? '#D97706'
      : status === 'nodata'
      ? '#94A3B8'
      : '#0F172A';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible" aria-hidden="true">
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={safe.length >= 2 ? 0.92 : 0.45}
      />
      <circle cx={last.x} cy={last.y} r="3.5" fill="#FFFFFF" stroke={strokeColor} strokeWidth="2" />
    </svg>
  );
};

/**
 * Spo2PulseBars — Minimalist vertical bar pulse indicator inspired by Reference 2.
 */
export const Spo2PulseBars = ({ values = [], status = 'normal' }) => {
  const safe = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const series = safe.length >= 4 ? safe.slice(-14) : [97, 98, 97, 98, 99, 98, 98, 97, 98, 99, 98, 98, 97, 98];
  const accent =
    status === 'critical'
      ? '#E11D48'
      : status === 'warning'
      ? '#D97706'
      : '#0F172A';

  return (
    <svg viewBox="0 0 140 40" className="w-full h-10" aria-hidden="true">
      {series.map((v, idx) => {
        const norm = Math.max(0.18, Math.min(1, (v - 82) / 18));
        const barH = 6 + norm * 28;
        const y = 36 - barH;
        const isHighlight = idx === series.length - 1 || idx === Math.floor(series.length / 2);
        return (
          <rect
            key={idx}
            x={idx * 10 + 1}
            y={y}
            width="3.2"
            height={barH}
            rx="1.6"
            fill={isHighlight ? accent : '#CBD5E1'}
            opacity={safe.length >= 4 ? 1 : 0.6}
          />
        );
      })}
    </svg>
  );
};

/**
 * TempScaleDots — Calm 5-step thermal dot scale inspired by Reference 2.
 */
export const TempScaleDots = ({ value, status = 'normal' }) => {
  const activeCount =
    value == null
      ? 0
      : value < 35.8
      ? 1
      : value < 36.4
      ? 2
      : value <= 37.3
      ? 3
      : value <= 38.2
      ? 4
      : 5;

  const activeColor =
    status === 'critical'
      ? 'border-rose-600 bg-rose-600'
      : status === 'warning'
      ? 'border-amber-500 bg-amber-500'
      : 'border-slate-900 bg-slate-900';

  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((dot) => {
        const isCurrent = dot === activeCount;
        const isPast = dot < activeCount;
        return (
          <span
            key={dot}
            className={`w-4 h-4 rounded-full border transition-all ${
              isCurrent
                ? `${activeColor} scale-110 shadow-xs`
                : isPast
                ? 'border-slate-500 bg-transparent'
                : 'border-slate-300 bg-transparent'
            }`}
          />
        );
      })}
    </div>
  );
};

/**
 * DarkAreaSparkline — Soft glowing area curve for the obsidian bottom telemetry dock.
 */
export const DarkAreaSparkline = ({ values = [], stroke = '#F4B89B', id = 'darkArea' }) => {
  const safe = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const series = safe.length >= 2 ? safe.slice(-10) : [48, 42, 38, 34, 29, 25, 22, 18, 16, 14];
  const min = Math.min(...series);
  const max = Math.max(...series);
  const range = Math.max(max - min, 1);

  const w = 180;
  const h = 44;
  const pts = series.map((v, i) => ({
    x: (i / (series.length - 1)) * w,
    y: h - 6 - ((v - min) / range) * (h - 12),
  }));
  const lineD = pts
    .map((p, i) => {
      if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const prev = pts[i - 1];
      const cx = ((prev.x + p.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');
  const areaD = `${lineD} L ${w} ${h} L 0 ${h} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.34" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${id})`} />
      <path d={lineD} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <circle cx={last.x} cy={last.y} r="3.5" fill={stroke} />
    </svg>
  );
};

/**
 * DarkTickScale — High-precision vertical tick scale inspired by Reference 2's Deep Focus card.
 */
export const DarkTickScale = ({ score = 0, optimal = 80 }) => {
  const ticks = 28;
  const filledCount = Math.round((Math.max(0, Math.min(100, score)) / 100) * ticks);
  const optIdx = Math.round((Math.max(0, Math.min(100, optimal)) / 100) * (ticks - 1));

  return (
    <div className="relative flex items-end justify-between h-9 pt-2" aria-hidden="true">
      {Array.from({ length: ticks }).map((_, i) => {
        const isMarker = i === optIdx;
        const isFilled = i <= filledCount;
        const h = isMarker ? 26 : i % 5 === 0 ? 18 : 11;
        return (
          <div key={i} className="relative flex flex-col items-center">
            {isMarker && (
              <span className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
            )}
            <span
              className="w-[1.5px] rounded-full transition-colors"
              style={{
                height: `${h}px`,
                backgroundColor: isMarker
                  ? '#FFFFFF'
                  : isFilled
                  ? 'rgba(217, 249, 157, 0.85)'
                  : 'rgba(255, 255, 255, 0.18)',
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
