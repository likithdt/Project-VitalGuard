import React, { useState } from 'react';
import {
  Ambulance,
  HeartPulse,
  Wind,
  Bandage,
  Brain,
  Siren,
  AlertTriangle,
  MapPin,
  Building2,
  X
} from 'lucide-react';

/**
 * ConfirmModal - Emergency Request & Ambulance Dispatch Form
 */

const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Request Ambulance',
  patientName = 'Patient',
  patientLocation = { lat: 12.9716, lng: 77.5946 },
  onLocationChange,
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
  isSubmitting = false
}) => {
  const [validationError, setValidationError] = useState('');

  if (!isOpen) return null;

  const defaultSymptoms = [
    'Chest Pain',
    'Shortness of Breath',
    'Loss of Consciousness',
    'Severe Bleeding / Trauma',
    'High Fever / Seizure',
    'Stroke / Paralysis Symptoms'
  ];

  const emergencyTypes = [
    { label: 'Cardiac Emergency', value: 'Cardiac', Icon: HeartPulse },
    { label: 'Respiratory Distress', value: 'Respiratory', Icon: Wind },
    { label: 'Trauma / Accident', value: 'Trauma', Icon: Bandage },
    { label: 'Stroke / Neurological', value: 'Neurology', Icon: Brain },
    { label: 'General Critical', value: 'Critical Medical', Icon: Siren }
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
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" style={{ pointerEvents: 'auto' }}>
      <div className="modal-card" style={{ maxWidth: '580px', width: '92%', pointerEvents: 'auto' }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header" style={{ background: 'var(--red-bg)', borderBottom: '1px solid var(--red)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ color: 'var(--red)', display: 'inline-flex' }} aria-hidden="true">
              <Ambulance size={18} strokeWidth={1.8} />
            </span>
            <div>
              <h3 className="modal-title" style={{ color: 'var(--red-ink)', margin: 0, fontSize: '18px', fontWeight: 700 }}>
                {title} for {patientName}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--red-ink)', margin: '2px 0 0 0', fontWeight: 500 }}>
                Immediate dispatch of nearest emergency ambulance unit to patient
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm" aria-label="Close" style={{ color: 'var(--red-ink)' }}>
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto', padding: 'var(--space-4)' }}>
          {validationError && (
            <div style={{
              background: 'var(--red-bg)',
              color: 'var(--red-ink)',
              border: '1px solid var(--red)',
              padding: '8px 12px',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: 'var(--space-3)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <AlertTriangle size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Vitals Summary Card */}
          <div style={{
            background: 'var(--surface-subtle)',
            border: '1px solid var(--line)',
            borderRadius: '10px',
            padding: 'var(--space-3) var(--space-4)',
            marginBottom: 'var(--space-4)'
          }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--mute)', marginBottom: '8px' }}>
              Current patient telemetry
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)', textAlign: 'center' }}>
              <div style={{ background: 'var(--card)', padding: '8px', borderRadius: '8px', border: '1px solid var(--line)' }}>
                <div style={{ fontSize: '11px', color: 'var(--mute)', fontWeight: 600 }}>Heart rate</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--red-ink)', fontVariantNumeric: 'tabular-nums' }}>
                  {vitals?.heartRate ? `${vitals.heartRate} BPM` : '78 BPM'}
                </div>
              </div>
              <div style={{ background: 'var(--card)', padding: '8px', borderRadius: '8px', border: '1px solid var(--line)' }}>
                <div style={{ fontSize: '11px', color: 'var(--mute)', fontWeight: 600 }}>SpO2</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--teal-ink)', fontVariantNumeric: 'tabular-nums' }}>
                  {vitals?.spo2 ? `${vitals.spo2}%` : '98%'}
                </div>
              </div>
              <div style={{ background: 'var(--card)', padding: '8px', borderRadius: '8px', border: '1px solid var(--line)' }}>
                <div style={{ fontSize: '11px', color: 'var(--mute)', fontWeight: 600 }}>Temperature</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--amber-ink)', fontVariantNumeric: 'tabular-nums' }}>
                  {vitals?.temperature ? `${vitals.temperature}°C` : '36.7°C'}
                </div>
              </div>
            </div>
          </div>

          {/* Emergency Type Selection */}
          <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginBottom: '6px', display: 'block' }}>
              Emergency Type & Priority Level
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '6px' }}>
              {emergencyTypes.map(t => {
                const isSelected = emergencyType === t.value;
                const TypeIcon = t.Icon;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEmergencyTypeChange?.(t.value);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      border: `1.5px solid ${isSelected ? 'var(--red)' : 'var(--line)'}`,
                      background: isSelected ? 'var(--red-bg)' : 'var(--card)',
                      color: isSelected ? 'var(--red-ink)' : 'var(--ink)',
                      fontSize: '12px',
                      fontWeight: isSelected ? 700 : 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                      pointerEvents: 'auto'
                    }}
                  >
                    <TypeIcon size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pickup Location & Address */}
          <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={18} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
                <span>Patient Pickup Address</span>
              </label>
              <span style={{ fontSize: '11px', color: 'var(--teal-ink)', fontWeight: 700, background: 'var(--teal-bg)', padding: '2px 8px', borderRadius: '999px' }}>
                GPS Locked: {patientLocation?.lat ? `${patientLocation.lat.toFixed(4)}, ${patientLocation.lng.toFixed(4)}` : '12.9716, 77.5946'}
              </span>
            </div>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. 42 Indiranagar 100ft Road, Bengaluru, Karnataka"
              value={pickupAddress}
              onChange={e => onAddressChange?.(e.target.value)}
              style={{ fontSize: '13px', pointerEvents: 'auto' }}
            />
          </div>

          {/* Destination Hospital (Optional Selection) */}
          <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building2 size={18} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
              <span>Destination Hospital</span>
            </label>
            <select
              className="form-input"
              value={selectedHospitalId}
              onChange={e => onHospitalChange?.(e.target.value)}
              style={{ fontSize: '13px', pointerEvents: 'auto' }}
            >
              <option value="">Auto-assign Nearest Emergency Trauma Hospital (Recommended)</option>
              {hospitalList && hospitalList.map(h => (
                <option key={h.id} value={h.id}>
                  {h.name} — {h.address || 'Emergency Unit'} ({h.availableBeds != null ? `${h.availableBeds} beds` : 'Open'})
                </option>
              ))}
            </select>
          </div>

          {/* Reported Symptoms Checklist */}
          <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginBottom: '6px', display: 'block' }}>
              Reported Patient Symptoms
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {defaultSymptoms.map((s, idx) => {
                const checked = symptoms.includes(s);
                const inputId = `symptom-${idx}-${s.replace(/\s+/g, '-')}`;
                return (
                  <label
                    key={s}
                    htmlFor={inputId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      border: `1px solid ${checked ? 'var(--red)' : 'var(--line)'}`,
                      background: checked ? 'var(--red-bg)' : 'var(--card)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: checked ? 700 : 500,
                      color: checked ? 'var(--red-ink)' : 'var(--ink)',
                      transition: 'all 0.15s ease',
                      pointerEvents: 'auto'
                    }}
                  >
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onSymptomToggle?.(s)}
                      style={{ accentColor: 'var(--red)', pointerEvents: 'auto' }}
                    />
                    <span>{s}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Additional Incident Notes */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px', display: 'block' }}>
              Incident Details & Clinical Notes
            </label>
            <textarea
              className="form-textarea"
              style={{ minHeight: '55px', fontSize: '13px', pointerEvents: 'auto' }}
              placeholder="e.g. onset 10 mins ago, sudden sharp chest tightness, patient responsive..."
              value={description}
              onChange={e => onDescriptionChange?.(e.target.value)}
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ borderTop: '1px solid var(--line)', padding: 'var(--space-3) var(--space-4)' }}>
          <button onClick={onClose} className="btn btn-secondary" disabled={isSubmitting} type="button">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="btn btn-critical"
            disabled={isSubmitting}
            style={{ fontWeight: 700, gap: '8px', pointerEvents: 'auto' }}
            type="button"
            id="request-ambulance-submit-btn"
          >
            {isSubmitting ? (
              <>
                <span className="status-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} />
                <span>DISPATCHING AMBULANCE...</span>
              </>
            ) : (
              <>
                <Ambulance size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>REQUEST AMBULANCE</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
