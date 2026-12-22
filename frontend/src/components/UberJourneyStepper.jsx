import React from 'react';
import { Check, Clock, Navigation } from 'lucide-react';

/**
 * UberJourneyStepper (Tailwind v4)
 * 9-stage clinical emergency transit tracker matching UberJourneyStepper.test.jsx contracts.
 */
export const UBER_JOURNEY_STEPS = [
  {
    key: 'EMERGENCY_REPORTED',
    label: 'Emergency Reported',
    shortLabel: 'Reported',
    icon: '🚨',
    description: 'Emergency registered & triage active',
    aliases: ['DETECTED', 'CREATED', 'SEARCHING_HOSPITAL', 'REQUESTED'],
  },
  {
    key: 'AMBULANCE_ASSIGNED',
    label: 'Ambulance Assigned',
    shortLabel: 'Assigned',
    icon: '📋',
    description: 'Unit allocated to incident',
    aliases: ['HOSPITAL_ASSIGNED', 'HOSPITAL_ACCEPTED', 'AMBULANCE_REQUESTED'],
  },
  {
    key: 'AMBULANCE_DISPATCHED',
    label: 'Ambulance Dispatched',
    shortLabel: 'Dispatched',
    icon: '⚡',
    description: 'Driver accepted & en route to vehicle',
    aliases: ['AMBULANCE_ACCEPTED', 'DISPATCHED'],
  },
  {
    key: 'EN_ROUTE_TO_PATIENT',
    label: 'En Route to Patient',
    shortLabel: 'En Route',
    icon: '🚑',
    description: 'Navigating to patient pickup location',
    aliases: ['IN_TRANSIT_PATIENT'],
  },
  {
    key: 'ARRIVED_AT_PATIENT',
    label: 'Arrived at Pickup',
    shortLabel: 'Arrived Pickup',
    icon: '📍',
    description: 'Paramedics on scene with patient',
    aliases: ['ON_SCENE'],
  },
  {
    key: 'PATIENT_PICKED_UP',
    label: 'Patient Onboard',
    shortLabel: 'Onboard',
    icon: '🩺',
    description: 'Secured inside ambulance with telemetry',
    aliases: ['PATIENT_LOADED', 'PATIENT_SECURED'],
  },
  {
    key: 'EN_ROUTE_TO_HOSPITAL',
    label: 'En Route to Hospital',
    shortLabel: 'Transit Hosp.',
    icon: '🏥',
    description: 'Emergency transit to destination hospital',
    aliases: ['IN_TRANSIT_HOSPITAL'],
  },
  {
    key: 'ARRIVED_AT_HOSPITAL',
    label: 'Arrived at Hospital',
    shortLabel: 'Arrived Hosp.',
    icon: '🏨',
    description: 'Arrived at ER trauma bay',
    aliases: ['AT_HOSPITAL'],
  },
  {
    key: 'JOURNEY_COMPLETED',
    label: 'Journey Completed',
    shortLabel: 'Completed',
    icon: '✓',
    description: 'Admitted & care safely transitioned',
    aliases: ['COMPLETED', 'RESOLVED'],
  },
];

export const getStepIndex = (status) => {
  if (!status) return 0;
  const normalized = String(status).toUpperCase().replace(/[\s-]/g, '_');

  if (normalized === 'RESOLVED' || normalized === 'COMPLETED' || normalized === 'JOURNEY_COMPLETED') {
    return UBER_JOURNEY_STEPS.length - 1;
  }

  const foundIndex = UBER_JOURNEY_STEPS.findIndex(
    (step) => step.key === normalized || (step.aliases && step.aliases.includes(normalized))
  );

  return foundIndex >= 0 ? foundIndex : 0;
};

export const UberJourneyStepper = ({
  currentStatus,
  status,
  timestamps = {},
  etaMinutes = null,
  distanceKm = null,
}) => {
  const resolvedStatus = currentStatus || status || 'EN_ROUTE_TO_PATIENT';
  const currentIndex = getStepIndex(resolvedStatus);
  const isCompleted = currentIndex === UBER_JOURNEY_STEPS.length - 1;
  const activeStep = UBER_JOURNEY_STEPS[currentIndex] || UBER_JOURNEY_STEPS[0];

  const formatTime = (ts) => {
    if (!ts) return null;
    try {
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) return null;
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return null;
    }
  };

  return (
    <div
      className="uber-journey-stepper-card bg-white rounded-xl border border-slate-200 p-4 sm:p-5 mb-4 shadow-xs"
      role="region"
      aria-label="Ambulance Journey Progress Tracker"
    >
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-bold shrink-0 ${
              isCompleted ? 'bg-emerald-600 text-white' : 'bg-teal-700 text-white'
            }`}
          >
            {activeStep.icon}
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Live Journey Status • Step {currentIndex + 1} of {UBER_JOURNEY_STEPS.length}
            </div>
            <div className="font-display text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>{activeStep.label}</span>
              {!isCompleted && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
              )}
            </div>
          </div>
        </div>

        {/* Live Metrics Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {distanceKm != null && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 font-mono">
              <Navigation className="w-3.5 h-3.5 text-slate-500" />
              <span>{distanceKm} km away</span>
            </div>
          )}

          {etaMinutes != null && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800 font-mono">
              <Clock className="w-3.5 h-3.5 text-teal-700" />
              <span>ETA ~{etaMinutes} min</span>
            </div>
          )}

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
              isCompleted
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-cyan-50 border-cyan-200 text-cyan-800'
            }`}
          >
            <span>{isCompleted ? '✓ Verified Complete' : '● Live Tracking Active'}</span>
          </div>
        </div>
      </div>

      {/* Horizontal 9-Step Progress Track */}
      <div className="uber-stepper-track-scroll flex items-start justify-between gap-2 overflow-x-auto py-2">
        {UBER_JOURNEY_STEPS.map((step, idx) => {
          const isPassed = idx < currentIndex || isCompleted;
          const isCurrent = idx === currentIndex && !isCompleted;
          const stepTimeRaw =
            timestamps[step.key] || (step.aliases && step.aliases.map((a) => timestamps[a]).find(Boolean));
          const stepTime = formatTime(stepTimeRaw);

          return (
            <div
              key={step.key}
              className="flex flex-col items-center text-center min-w-[78px] max-w-[100px] shrink-0"
            >
              <div
                className={`rounded-full flex items-center justify-center font-bold transition-all ${
                  isCurrent ? 'w-8 h-8 ring-4 ring-teal-100' : 'w-7 h-7'
                } ${
                  isPassed
                    ? 'bg-emerald-600 text-white border border-emerald-600'
                    : isCurrent
                    ? 'bg-teal-700 text-white border-2 border-teal-500'
                    : 'bg-white text-slate-400 border-2 border-slate-200'
                }`}
              >
                {isPassed ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <span className="text-[11px] font-mono">{idx + 1}</span>
                )}
              </div>

              <div
                className={`mt-2 text-[11px] font-semibold leading-tight ${
                  isPassed
                    ? 'text-emerald-700'
                    : isCurrent
                    ? 'text-teal-800 font-bold'
                    : 'text-slate-400'
                }`}
              >
                {step.shortLabel}
              </div>

              {stepTime && (
                <div className="mt-0.5 text-[10px] font-mono text-slate-400">{stepTime}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default UberJourneyStepper;
