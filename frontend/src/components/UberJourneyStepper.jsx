import React from 'react';
import {
  Siren,
  ClipboardList,
  Zap,
  Ambulance,
  MapPin,
  Stethoscope,
  Building2,
  Hospital,
  Check,
  Ruler,
  Timer
} from 'lucide-react';

/**
 * UberJourneyStepper
 * Uber-style visual journey progress indicator for emergency medical transit.
 * Strictly adheres to 9 defined journey statuses:
 * 1. Emergency reported
 * 2. Ambulance assigned
 * 3. Ambulance dispatched
 * 4. En route to patient
 * 5. Arrived at pickup location
 * 6. Patient onboard
 * 7. En route to hospital
 * 8. Arrived at hospital
 * 9. Journey completed
 * 
 * Only advances when corresponding events are received or confirmed.
 */

export const UBER_JOURNEY_STEPS = [
  {
    key: 'EMERGENCY_REPORTED',
    label: 'Emergency Reported',
    shortLabel: 'Reported',
    Icon: Siren,
    description: 'Emergency registered & triage active',
    aliases: ['DETECTED', 'CREATED', 'SEARCHING_HOSPITAL', 'REQUESTED']
  },
  {
    key: 'AMBULANCE_ASSIGNED',
    label: 'Ambulance Assigned',
    shortLabel: 'Assigned',
    Icon: ClipboardList,
    description: 'Unit allocated to incident',
    aliases: ['HOSPITAL_ASSIGNED', 'HOSPITAL_ACCEPTED', 'AMBULANCE_REQUESTED']
  },
  {
    key: 'AMBULANCE_DISPATCHED',
    label: 'Ambulance Dispatched',
    shortLabel: 'Dispatched',
    Icon: Zap,
    description: 'Driver accepted & en route to vehicle',
    aliases: ['AMBULANCE_ACCEPTED', 'DISPATCHED']
  },
  {
    key: 'EN_ROUTE_TO_PATIENT',
    label: 'En Route to Patient',
    shortLabel: 'En Route',
    Icon: Ambulance,
    description: 'Navigating to patient pickup location',
    aliases: ['IN_TRANSIT_PATIENT']
  },
  {
    key: 'ARRIVED_AT_PATIENT',
    label: 'Arrived at Pickup',
    shortLabel: 'Arrived Pickup',
    Icon: MapPin,
    description: 'Paramedics on scene with patient',
    aliases: ['ON_SCENE']
  },
  {
    key: 'PATIENT_PICKED_UP',
    label: 'Patient Onboard',
    shortLabel: 'Onboard',
    Icon: Stethoscope,
    description: 'Secured inside ambulance with telemetry',
    aliases: ['PATIENT_LOADED', 'PATIENT_SECURED']
  },
  {
    key: 'EN_ROUTE_TO_HOSPITAL',
    label: 'En Route to Hospital',
    shortLabel: 'Transit Hosp.',
    Icon: Building2,
    description: 'Emergency transit to destination hospital',
    aliases: ['IN_TRANSIT_HOSPITAL']
  },
  {
    key: 'ARRIVED_AT_HOSPITAL',
    label: 'Arrived at Hospital',
    shortLabel: 'Arrived Hosp.',
    Icon: Hospital,
    description: 'Arrived at ER trauma bay',
    aliases: ['AT_HOSPITAL']
  },
  {
    key: 'JOURNEY_COMPLETED',
    label: 'Journey Completed',
    shortLabel: 'Completed',
    Icon: Check,
    description: 'Admitted & care safely transitioned',
    aliases: ['COMPLETED', 'RESOLVED']
  }
];

export const getStepIndex = (status) => {
  if (!status) return 0;
  const normalized = String(status).toUpperCase().replace(/[\s-]/g, '_');
  
  if (normalized === 'RESOLVED' || normalized === 'COMPLETED' || normalized === 'JOURNEY_COMPLETED') {
    return UBER_JOURNEY_STEPS.length - 1;
  }
  
  const foundIndex = UBER_JOURNEY_STEPS.findIndex(
    step => step.key === normalized || (step.aliases && step.aliases.includes(normalized))
  );
  
  return foundIndex >= 0 ? foundIndex : 0;
};

const UberJourneyStepper = ({
  currentStatus = 'EN_ROUTE_TO_PATIENT',
  timestamps = {},
  etaMinutes = null,
  distanceKm = null
}) => {
  const currentIndex = getStepIndex(currentStatus);
  const isCompleted = currentIndex === UBER_JOURNEY_STEPS.length - 1;
  const activeStep = UBER_JOURNEY_STEPS[currentIndex] || UBER_JOURNEY_STEPS[0];

  const formatTime = (ts) => {
    if (!ts) return null;
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return null;
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return null;
    }
  };

  const ActiveIcon = activeStep.Icon;

  return (
    <div
      className="uber-journey-stepper-card card"
      style={{
        padding: '18px 22px',
        marginBottom: '16px'
      }}
      role="region"
      aria-label="Ambulance Journey Progress Tracker"
    >
      {/* Prominent Header Banner */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '18px',
        borderBottom: '1px solid var(--line)',
        paddingBottom: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: isCompleted ? 'var(--teal)' : 'var(--blue)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(14, 26, 51, 0.14)'
          }} aria-hidden="true">
            {ActiveIcon && <ActiveIcon size={18} strokeWidth={1.8} />}
          </div>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--mute)' }}>
              Live Journey Status • Step {currentIndex + 1} of {UBER_JOURNEY_STEPS.length}
            </div>
            <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{activeStep.label}</span>
              {!isCompleted && (
                <span
                  style={{
                    display: 'inline-block',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: 'var(--teal)',
                    boxShadow: '0 0 10px var(--teal)',
                    animation: 'beaconPulse 1.4s infinite'
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Live Metrics Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {distanceKm != null && (
            <div style={{
              background: 'var(--surface-subtle)',
              border: '1px solid var(--line)',
              borderRadius: '999px',
              padding: '5px 12px',
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--ink)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontVariantNumeric: 'tabular-nums'
            }}>
              <Ruler size={18} strokeWidth={1.8} style={{ color: 'var(--mute)' }} aria-hidden="true" />
              <span>{distanceKm} km away</span>
            </div>
          )}

          {etaMinutes != null && (
            <div style={{
              background: 'var(--teal-bg)',
              border: '1px solid var(--teal)',
              borderRadius: '999px',
              padding: '5px 12px',
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--teal-ink)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontVariantNumeric: 'tabular-nums'
            }}>
              <Timer size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>ETA ~{etaMinutes} min</span>
            </div>
          )}

          <div style={{
            background: isCompleted ? 'var(--teal-bg)' : 'var(--blue-bg)',
            border: `1px solid ${isCompleted ? 'var(--teal)' : 'var(--blue)'}`,
            borderRadius: '999px',
            padding: '5px 14px',
            fontSize: '12px',
            fontWeight: 700,
            color: isCompleted ? 'var(--teal-ink)' : 'var(--blue-ink)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            {isCompleted ? (
              <>
                <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Verified Complete</span>
              </>
            ) : (
              <span>● Live Tracking Active</span>
            )}
          </div>
        </div>
      </div>

      {/* Horizontal Progress Track (Uber Style) */}
      <div
        className="uber-stepper-track-scroll"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          position: 'relative',
          overflowX: 'auto',
          paddingBottom: '8px',
          paddingTop: '6px'
        }}
      >
        {UBER_JOURNEY_STEPS.map((step, idx) => {
          const isPassed = idx < currentIndex || isCompleted;
          const isCurrent = idx === currentIndex && !isCompleted;
          const StepIcon = step.Icon;

          const stepTimeRaw = timestamps[step.key] || (step.aliases && step.aliases.map(a => timestamps[a]).find(Boolean));
          const stepTime = formatTime(stepTimeRaw);

          return (
            <React.Fragment key={step.key}>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minWidth: '78px',
                  maxWidth: '100px',
                  textAlign: 'center',
                  position: 'relative',
                  zIndex: 2,
                  flexShrink: 0
                }}
              >
                {/* Node Circle */}
                <div
                  style={{
                    width: isCurrent ? '36px' : '28px',
                    height: isCurrent ? '36px' : '28px',
                    borderRadius: '50%',
                    background: isPassed
                      ? 'var(--teal)'
                      : isCurrent
                      ? 'var(--blue)'
                      : 'var(--card)',
                    border: isPassed
                      ? '2px solid var(--teal)'
                      : isCurrent
                      ? '3px solid var(--blue-bg)'
                      : '2px solid var(--line)',
                    color: isPassed || isCurrent ? '#FFFFFF' : 'var(--mute)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 700,
                    boxShadow: isCurrent
                      ? '0 0 0 4px var(--blue-bg)'
                      : 'none',
                    transition: 'all 0.2s ease',
                    marginBottom: '8px'
                  }}
                  title={`${step.label}: ${isPassed ? 'Completed' : isCurrent ? 'Active Now' : 'Pending'}`}
                >
                  {isPassed ? (
                    <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                  ) : isCurrent && StepIcon ? (
                    <StepIcon size={18} strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </div>

                {/* Step Label */}
                <span
                  style={{
                    fontSize: isCurrent ? '12px' : '11px',
                    fontWeight: isCurrent ? 700 : isPassed ? 600 : 500,
                    color: isCurrent
                      ? 'var(--blue-ink)'
                      : isPassed
                      ? 'var(--ink)'
                      : 'var(--mute)',
                    lineHeight: 1.25,
                    display: 'block'
                  }}
                >
                  {step.shortLabel}
                </span>

                {/* Optional Timestamp */}
                {stepTime && (
                  <span
                    style={{
                      fontSize: '10px',
                      color: 'var(--mute)',
                      marginTop: '2px',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {stepTime}
                  </span>
                )}
              </div>

              {/* Connecting Line Between Steps */}
              {idx < UBER_JOURNEY_STEPS.length - 1 && (
                <div
                  style={{
                    flex: 1,
                    height: '3px',
                    minWidth: '24px',
                    marginTop: '13px',
                    background: idx < currentIndex
                      ? 'var(--teal)'
                      : idx === currentIndex
                      ? 'linear-gradient(90deg, var(--blue) 0%, var(--line) 100%)'
                      : 'var(--line)',
                    transition: 'background 0.4s ease',
                    zIndex: 1
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      <style>{`
        @keyframes beaconPulse {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
          }
          50% {
            opacity: 0.4;
            transform: scale(1.3);
          }
        }
        .uber-stepper-track-scroll::-webkit-scrollbar {
          height: 4px;
        }
        .uber-stepper-track-scroll::-webkit-scrollbar-thumb {
          background: var(--line);
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
};

export default UberJourneyStepper;
