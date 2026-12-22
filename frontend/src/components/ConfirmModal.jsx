import React, { useState } from 'react';
import { AlertTriangle, Ambulance, Building2, MapPin, X } from 'lucide-react';

/**
 * ConfirmModal - Emergency Request & Ambulance Dispatch Form (Tailwind v4)
 */
const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Request Ambulance',
  patientName = 'Patient',
  patientLocation = { lat: 12.9716, lng: 77.5946 },
  pickupAddress = '',
  onAddressChange,
  emergencyType = 'Cardiac',
  onEmergencyTypeChange,
  vitals,
  symptoms = [],
  onSymptomToggle,
  description = '',
  onDescriptionChange,
  hospitalList = [],
  selectedHospitalId = '',
  onHospitalChange,
  isSubmitting = false,
}) => {
  const [validationError, setValidationError] = useState('');

  if (!isOpen) return null;

  const defaultSymptoms = [
    'Chest Pain',
    'Shortness of Breath',
    'Loss of Consciousness',
    'Severe Bleeding / Trauma',
    'High Fever / Seizure',
    'Stroke / Paralysis Symptoms',
  ];

  const emergencyTypes = [
    { label: 'Cardiac Emergency', value: 'Cardiac' },
    { label: 'Respiratory Distress', value: 'Respiratory' },
    { label: 'Trauma / Accident', value: 'Trauma' },
    { label: 'Stroke / Neurological', value: 'Neurology' },
    { label: 'General Critical', value: 'Critical Medical' },
  ];

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (symptoms.length === 0 && !description.trim()) {
      setValidationError('Please select at least one symptom or provide incident details.');
      return;
    }
    setValidationError('');
    onConfirm?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-white rounded-[28px] max-w-xl w-full shadow-[0_32px_70px_-24px_rgba(15,23,42,0.45)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-rose-50 via-red-50 to-orange-50/60 border-b border-rose-200/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Ambulance className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-red-800">
                {title} for {patientName}
              </h3>
              <p className="text-xs text-red-700">
                Immediate dispatch of nearest emergency ambulance unit to patient
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 max-h-[72vh] overflow-y-auto space-y-4">
          {validationError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Current Telemetry Snapshot */}
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Current Patient Telemetry
            </p>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white p-2.5 rounded-2xl border border-slate-200/70">
                <p className="text-[10px] text-slate-400 font-semibold">HEART RATE</p>
                <p className="text-sm font-bold text-rose-700 font-mono tabular-nums mt-0.5">
                  {vitals?.heartRate != null ? `${vitals.heartRate} BPM` : '--'}
                </p>
              </div>
              <div className="bg-white p-2.5 rounded-2xl border border-slate-200/70">
                <p className="text-[10px] text-slate-400 font-semibold">SpO2</p>
                <p className="text-sm font-bold text-indigo-700 font-mono tabular-nums mt-0.5">
                  {vitals?.spo2 != null ? `${vitals.spo2}%` : '--'}
                </p>
              </div>
              <div className="bg-white p-2.5 rounded-2xl border border-slate-200/70">
                <p className="text-[10px] text-slate-400 font-semibold">TEMPERATURE</p>
                <p className="text-sm font-bold text-amber-700 font-mono tabular-nums mt-0.5">
                  {vitals?.temperature != null ? `${vitals.temperature}°C` : '--'}
                </p>
              </div>
            </div>
          </div>

          {/* Emergency Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Emergency Type &amp; Priority Level
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {emergencyTypes.map((t) => {
                const isSelected = emergencyType === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEmergencyTypeChange?.(t.value);
                    }}
                    className={`px-3.5 py-2.5 rounded-2xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pickup Address */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-teal-700" />
                <span>Patient Pickup Address</span>
              </label>
              <span className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                GPS:{' '}
                {patientLocation?.lat
                  ? `${patientLocation.lat.toFixed(4)}, ${patientLocation.lng.toFixed(4)}`
                  : '12.9716, 77.5946'}
              </span>
            </div>
            <input
              type="text"
              placeholder="e.g. 42 Indiranagar 100ft Road, Bengaluru"
              value={pickupAddress}
              onChange={(e) => onAddressChange?.(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Destination Hospital */}
          <div>
            <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
              <Building2 className="w-3.5 h-3.5 text-teal-700" />
              <span>Destination Hospital</span>
            </label>
            <select
              value={selectedHospitalId}
              onChange={(e) => onHospitalChange?.(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200/80 text-sm bg-slate-50/80 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Auto-assign Nearest Emergency Trauma Hospital (Recommended)</option>
              {hospitalList &&
                hospitalList.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} — {h.address || 'Emergency Unit'} (
                    {h.availableBeds != null ? `${h.availableBeds} beds` : 'Open'})
                  </option>
                ))}
            </select>
          </div>

          {/* Reported Symptoms */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Reported Patient Symptoms
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {defaultSymptoms.map((s, idx) => {
                const checked = symptoms.includes(s);
                const inputId = `symptom-${idx}-${s.replace(/\s+/g, '-')}`;
                return (
                  <label
                    key={s}
                    htmlFor={inputId}
                    className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-rose-400 bg-rose-50 text-rose-800 font-semibold'
                        : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onSymptomToggle?.(s)}
                      className="accent-red-600 cursor-pointer"
                    />
                    <span>{s}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Incident Details &amp; Clinical Notes
            </label>
            <textarea
              rows={2}
              placeholder="e.g. onset 10 mins ago, sudden sharp chest tightness, patient responsive..."
              value={description}
              onChange={(e) => onDescriptionChange?.(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/80 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="request-ambulance-submit-btn"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-[0_10px_24px_-10px_rgba(225,29,72,0.55)] cursor-pointer disabled:opacity-60"
          >
            <Ambulance className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'DISPATCHING AMBULANCE...' : 'REQUEST AMBULANCE'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
