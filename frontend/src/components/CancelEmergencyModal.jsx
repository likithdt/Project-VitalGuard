import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * CancelEmergencyModal (Tailwind v4)
 * Confirmation dialog for cancelling an active Emergency SOS.
 */
const CancelEmergencyModal = ({
  isOpen,
  emergency,
  onClose,
  onConfirm,
  isCancelling = false,
  error = null,
}) => {
  const [hasAcknowledged, setHasAcknowledged] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setHasAcknowledged(false);
    }
  }, [isOpen, emergency?.id]);

  if (!isOpen || !emergency) return null;

  const isAcceptedByUnits = Boolean(
    emergency.hospitalAccepted ||
      emergency.ambulanceId ||
      (emergency.hospitalId &&
        !['CREATED', 'SEARCHING_HOSPITAL', 'DETECTED'].includes(emergency.status)) ||
      [
        'HOSPITAL_ACCEPTED',
        'DOCTOR_ASSIGNED',
        'AMBULANCE_REQUESTED',
        'AMBULANCE_ACCEPTED',
        'AMBULANCE_DISPATCHED',
        'EN_ROUTE_TO_PATIENT',
        'ARRIVED_AT_PATIENT',
        'PATIENT_PICKED_UP',
        'EN_ROUTE_TO_HOSPITAL',
        'ARRIVED_AT_HOSPITAL',
      ].includes(emergency.status?.toUpperCase()) ||
      (emergency.ambulanceStatus &&
        !['STANDBY', 'NOT_REQUIRED', 'CANCELLED', 'RESOLVED'].includes(
          emergency.ambulanceStatus?.toUpperCase()
        ))
  );

  const canSubmit = !isCancelling && (!isAcceptedByUnits || hasAcknowledged);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm"
      onClick={!isCancelling ? onClose : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-emergency-title"
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-white rounded-[28px] max-w-lg w-full shadow-[0_32px_70px_-24px_rgba(15,23,42,0.45)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-rose-50 via-red-50 to-orange-50/60 border-b border-rose-200/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="cancel-emergency-title"
                className="font-display text-base font-bold text-red-800"
              >
                Cancel Emergency Request
              </h3>
              <p className="text-xs text-red-700 font-mono">
                Incident Reference: SOS-{emergency.id}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="font-display text-base font-bold text-slate-900 leading-snug">
            Are you sure you want to cancel this emergency request?
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Cancelling will halt all emergency tracking, release assigned hospital care teams, and
            stand down response dispatches.
          </p>

          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Active Incident
              </p>
              <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                SOS-{emergency.id}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <StatusBadge status={emergency.severity || 'CRITICAL'} size="sm" />
              <StatusBadge status={emergency.status || 'ACTIVE'} size="sm" />
            </div>
          </div>

          {isAcceptedByUnits && (
            <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200/80 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-900">
                    Response Teams Already Dispatched
                  </p>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                    An emergency response unit or hospital facility (
                    <strong>{emergency.hospitalName || 'Assigned Hospital'}</strong>
                    {emergency.ambulanceUnitId ? ` • Ambulance ${emergency.ambulanceUnitId}` : ''})
                    has already accepted this request.
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-2.5 border-t border-amber-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="confirm-cancellation-checkbox"
                  checked={hasAcknowledged}
                  onChange={(e) => setHasAcknowledged(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-red-600 cursor-pointer"
                />
                <span className="text-xs font-semibold text-amber-950 leading-snug">
                  I understand that response units are active and explicitly confirm this
                  cancellation.
                </span>
              </label>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="px-5 py-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Keep Emergency Active
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-[0_10px_24px_-10px_rgba(225,29,72,0.55)] cursor-pointer disabled:opacity-50"
          >
            {isCancelling ? (
              <span>Cancelling...</span>
            ) : (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Confirm Cancellation</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelEmergencyModal;
