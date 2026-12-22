import React from 'react';
import { Check, Circle } from 'lucide-react';

const LIFECYCLE_STEPS = [
  { key: 'DETECTED', label: 'Alert Detected' },
  { key: 'PENDING_DOCTOR_REVIEW', label: 'Doctor Review' },
  { key: 'CONFIRMED_EMERGENCY', label: 'SOS Confirmed' },
  { key: 'AMBULANCE_DISPATCHED', label: 'Dispatched' },
  { key: 'ARRIVED_AT_PATIENT', label: 'On Scene' },
  { key: 'EN_ROUTE_TO_HOSPITAL', label: 'Hospital Transit' },
  { key: 'RESOLVED', label: 'Resolved' },
];

/**
 * EmergencyTimeline - Chronological Incident Audit Timeline (Tailwind v4)
 * Supports both `timeline` array prop and `{ currentStatus, timestamps, compact }` props.
 */
const EmergencyTimeline = ({ timeline, currentStatus = 'DETECTED', timestamps = {}, compact = false }) => {
  if (Array.isArray(timeline) && timeline.length > 0) {
    return (
      <div className="space-y-3">
        {timeline.map((event, idx) => (
          <div key={event.id || idx} className="flex items-start gap-3">
            <div className="mt-1 w-2.5 h-2.5 rounded-full bg-teal-600 ring-4 ring-teal-50 shrink-0" />
            <div className="min-w-0 flex-1 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {event.title || event.eventType || event.status || 'Event Logged'}
                </span>
                {(event.timestamp || event.createdAt) && (
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">
                    {new Date(event.timestamp || event.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              {event.description && (
                <p className="text-xs text-slate-600 mt-0.5">{event.description}</p>
              )}
              {event.actor && (
                <span className="inline-block mt-1 text-[10px] font-medium text-slate-400">
                  Actor: {event.actor}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const normalized = String(currentStatus || 'DETECTED').toUpperCase();
  const currentIdx = Math.max(
    0,
    LIFECYCLE_STEPS.findIndex((s) => s.key === normalized)
  );

  return (
    <div className={`flex ${compact ? 'items-center gap-2 overflow-x-auto py-1' : 'flex-col gap-2.5'}`}>
      {LIFECYCLE_STEPS.map((step, idx) => {
        const done = idx < currentIdx || normalized === 'RESOLVED';
        const active = idx === currentIdx && normalized !== 'RESOLVED';
        return (
          <div key={step.key} className="flex items-center gap-2.5 shrink-0">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                done
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : active
                  ? 'bg-[#0B0E14] border-[#0B0E14] text-white ring-4 ring-indigo-100'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              {done ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-2.5 h-2.5" />}
            </div>
            <div>
              <div className={`text-xs font-semibold ${active || done ? 'text-slate-900' : 'text-slate-400'}`}>
                {step.label}
              </div>
              {timestamps[step.key] && (
                <div className="text-[10px] font-mono text-slate-400">
                  {new Date(timestamps[step.key]).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default EmergencyTimeline;
