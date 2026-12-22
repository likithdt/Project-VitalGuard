import React from 'react';
import { Clock, MapPin, Building2, Ambulance, Activity } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * EmergencyCard - Compact Clinical Incident Summary Card (Tailwind v4)
 */
const EmergencyCard = ({ emergency, onClick, isSelected = false, actions = null }) => {
  if (!emergency) return null;

  const isCritical =
    ['HIGH', 'CRITICAL'].includes(String(emergency.severity).toUpperCase()) ||
    ['CONFIRMED_EMERGENCY', 'AMBULANCE_DISPATCHED'].includes(emergency.status);

  const severityTone = isCritical
    ? 'border-rose-200 hover:border-rose-300'
    : 'border-slate-200 hover:border-slate-300';

  return (
    <div
      onClick={() => onClick?.(emergency)}
      className={`rounded-xl border bg-white p-4 transition-all ${
        onClick ? 'cursor-pointer hover:shadow-sm' : ''
      } ${isSelected ? 'ring-2 ring-teal-600 border-teal-500' : severityTone}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-slate-900">
              {emergency.emergencyCode || `SOS-${emergency.id}`}
            </span>
            <StatusBadge status={emergency.severity} size="sm" />
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 truncate">
            {emergency.patientName || emergency.userName || `Patient #${emergency.userId}`}
          </div>
        </div>
        <StatusBadge
          status={emergency.status}
          pulse={emergency.status !== 'RESOLVED' && emergency.status !== 'CANCELLED'}
          size="sm"
        />
      </div>

      {emergency.symptoms && (
        <div className="mt-2.5 text-xs text-slate-600 line-clamp-2 flex items-start gap-1.5">
          <Activity className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
          <span>{emergency.symptoms}</span>
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
        {emergency.hospitalName && (
          <span className="inline-flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>{emergency.hospitalName}</span>
          </span>
        )}
        {emergency.ambulanceUnit && (
          <span className="inline-flex items-center gap-1 font-mono">
            <Ambulance className="w-3.5 h-3.5 text-slate-400" />
            <span>{emergency.ambulanceUnit}</span>
          </span>
        )}
        {emergency.patientLat != null && (
          <span className="inline-flex items-center gap-1 font-mono">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {Number(emergency.patientLat).toFixed(3)}, {Number(emergency.patientLng).toFixed(3)}
            </span>
          </span>
        )}
        {(emergency.createdAt || emergency.detectedAt) && (
          <span className="inline-flex items-center gap-1 ml-auto font-mono">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {new Date(emergency.createdAt || emergency.detectedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
        )}
      </div>

      {actions && (
        <div
          className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {actions}
        </div>
      )}
    </div>
  );
};

export default EmergencyCard;
