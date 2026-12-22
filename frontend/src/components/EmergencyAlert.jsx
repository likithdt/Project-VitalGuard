import React from 'react';
import { Check, Eye, ShieldAlert, X } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * EmergencyAlert - Real-time incoming emergency alert card (Tailwind v4)
 */
const EmergencyAlert = ({
  emergency,
  onView,
  onAccept,
  onDecline,
  onCancel,
  role = 'hospital',
  isAccepted = false,
}) => {
  if (!emergency) return null;

  const severity = emergency.severity || 'CRITICAL';
  const riskScore =
    emergency.riskScore != null ? emergency.riskScore : emergency.risk_score || 92;
  const patientName =
    emergency.patientName || emergency.patient?.fullName || emergency.patientUid || 'Emergency Patient';

  const vitalsText = emergency.detectedVitals || 'HR 145 BPM • SpO2 82% • Temp 39.8°C';
  const isEmergencyActive =
    !emergency.cancelled &&
    !['RESOLVED', 'COMPLETED', 'CANCELLED'].includes(emergency.status?.toUpperCase());
  const canCancel = Boolean(onCancel && isEmergencyActive);

  return (
    <div
      className="bg-white/90 backdrop-blur-xl border border-rose-200/80 rounded-[28px] p-5 sm:p-6 space-y-4 shadow-[0_18px_40px_-24px_rgba(225,29,72,0.28)]"
      role="alert"
      aria-live="assertive"
    >
      {/* Alert Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-rose-100">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <span className="font-display text-sm font-bold text-rose-950">
            NEW EMERGENCY DETECTED
          </span>
          <StatusBadge status={severity} size="sm" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Priority Triage
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold font-mono tabular-nums">
            RISK {riskScore}/100
          </span>
        </div>
      </div>

      {/* Key Info Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Patient
          </p>
          <p className="text-sm font-bold text-slate-900 mt-0.5">{patientName}</p>
          {emergency.patientUid && (
            <p className="text-[11px] font-mono text-slate-500">UID: {emergency.patientUid}</p>
          )}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Detected Vitals
          </p>
          <p className="text-xs font-bold text-red-700 font-mono mt-0.5">{vitalsText}</p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Ambulance Required
          </p>
          <p
            className={`text-xs font-bold mt-0.5 ${
              emergency.requiresAmbulance === true
                ? 'text-red-700'
                : emergency.requiresAmbulance === false
                ? 'text-emerald-700'
                : 'text-amber-700'
            }`}
          >
            {emergency.requiresAmbulance === true
              ? 'YES'
              : emergency.requiresAmbulance === false
              ? 'NO'
              : 'Pending Doctor Assessment'}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Required Department
          </p>
          <p className="text-xs font-semibold text-slate-900 mt-0.5">
            {emergency.requiredDepartment || 'Emergency / Trauma'}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-3 border-t border-red-200/70 flex flex-wrap items-center justify-end gap-2">
        {onDecline && (
          <button
            type="button"
            onClick={() => onDecline(emergency.id)}
            data-testid="reject-emergency-btn"
            aria-label="Reject Emergency"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>REJECT EMERGENCY</span>
          </button>
        )}

        {onView && (
          <button
            type="button"
            onClick={() => onView(emergency)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>VIEW DETAILS</span>
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            onClick={() => onCancel(emergency)}
            aria-label="Cancel Emergency"
            className="btn-cancel-emergency inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel Emergency</span>
          </button>
        )}

        {onAccept && !isAccepted && (
          <button
            type="button"
            onClick={() => onAccept(emergency.id)}
            data-testid="accept-emergency-btn"
            aria-label="Accept Emergency"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>ACCEPT EMERGENCY</span>
          </button>
        )}

        {isAccepted && role !== 'patient' && (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-xs">
            <Check className="w-3.5 h-3.5" />
            <span>Emergency Accepted</span>
          </span>
        )}
      </div>
    </div>
  );
};

export default EmergencyAlert;
