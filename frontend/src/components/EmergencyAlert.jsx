import React from 'react';
import { Siren, Ambulance, Check, Clock, X, Eye } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * EmergencyAlert - Real-time incoming emergency alert card (Section 7)
 * Displays: Patient, Severity, Risk Score, Vitals, Ambulance Required, Action buttons
 * Subtle critical pulse animation without flashing the whole screen.
 */

const EmergencyAlert = ({
  emergency,
  onView,
  onAccept,
  onDecline,
  onCancel,
  role = 'hospital',
  isAccepted = false
}) => {
  if (!emergency) return null;

  const severity = emergency.severity || 'CRITICAL';
  const riskScore = emergency.riskScore != null ? emergency.riskScore : (emergency.risk_score || 92);
  const patientName = emergency.patientName || emergency.patient?.fullName || emergency.patientUid || 'Emergency Patient';
  
  // Extract or parse detected vitals
  const vitalsText = emergency.detectedVitals || 'HR 145 BPM • SpO2 82% • Temp 39.8°C';

  // Cancellation is permitted only when emergency is active and not already terminal
  const isEmergencyActive = !emergency.cancelled && !['RESOLVED', 'COMPLETED', 'CANCELLED'].includes(emergency.status?.toUpperCase());
  const canCancel = Boolean(onCancel && isEmergencyActive);

  return (
    <div className="incoming-alert-card" role="alert" aria-live="assertive">
      {/* Alert Header */}
      <div className="incoming-alert-header">
        <div className="incoming-alert-title">
          <Siren size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>NEW EMERGENCY DETECTED</span>
          <StatusBadge status={severity} size="sm" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--red-ink)', fontWeight: 700 }}>
            Priority triage
          </span>
          <span style={{
            background: 'var(--red)',
            color: '#FFFFFF',
            fontSize: '12px',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '6px'
          }}>
            RISK {riskScore}/100
          </span>
        </div>
      </div>

      {/* Grid of Key Info */}
      <div className="incoming-alert-grid">
        <div>
          <div className="incoming-alert-item-label">Patient</div>
          <div className="incoming-alert-item-value" style={{ fontSize: '15px' }}>
            {patientName}
          </div>
          {emergency.patientUid && (
            <div style={{ fontSize: '12px', color: 'var(--mute)', fontFamily: 'monospace' }}>
              UID: {emergency.patientUid}
            </div>
          )}
        </div>

        <div>
          <div className="incoming-alert-item-label">Detected Vitals</div>
          <div className="incoming-alert-item-value" style={{ fontSize: '13px', color: 'var(--red-ink)' }}>
            {vitalsText}
          </div>
        </div>

        <div>
          <div className="incoming-alert-item-label">Ambulance Required</div>
          <div className="incoming-alert-item-value" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 700,
              color: emergency.requiresAmbulance === true ? 'var(--red-ink)' : 
                     emergency.requiresAmbulance === false ? 'var(--teal-ink)' : 'var(--amber-ink)'
            }}>
              {emergency.requiresAmbulance === true ? (
                <>
                  <Ambulance size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>YES</span>
                </>
              ) : emergency.requiresAmbulance === false ? (
                <>
                  <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>NO</span>
                </>
              ) : (
                <>
                  <Clock size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>Pending Doctor Assessment</span>
                </>
              )}
            </span>
          </div>
        </div>

        <div>
          <div className="incoming-alert-item-label">Required Department</div>
          <div className="incoming-alert-item-value" style={{ fontSize: '13px' }}>
            {emergency.requiredDepartment || 'Emergency / Trauma'}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 'var(--space-3)',
        borderTop: '1px solid var(--line)',
        paddingTop: 'var(--space-4)',
        flexWrap: 'wrap'
      }}>
        {onDecline && (
          <button
            type="button"
            onClick={() => onDecline(emergency.id)}
            className="btn btn-secondary btn-sm"
            style={{ fontWeight: 700, color: 'var(--red-ink)' }}
            data-testid="reject-emergency-btn"
            aria-label="Reject Emergency"
          >
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>REJECT EMERGENCY</span>
          </button>
        )}

        {onView && (
          <button type="button" onClick={() => onView(emergency)} className="btn btn-secondary btn-sm" style={{ fontWeight: 600 }}>
            <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>VIEW DETAILS</span>
          </button>
        )}

        {/* Cancel Emergency button next to View Details */}
        {canCancel && (
          <button
            type="button"
            onClick={() => onCancel(emergency)}
            className="btn btn-cancel-emergency"
            aria-label="Cancel Emergency"
          >
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Cancel Emergency</span>
          </button>
        )}

        {onAccept && !isAccepted && (
          <button
            type="button"
            onClick={() => onAccept(emergency.id)}
            className="btn btn-critical btn-sm"
            style={{ fontWeight: 700, padding: '8px 16px' }}
            data-testid="accept-emergency-btn"
            aria-label="Accept Emergency"
          >
            <Check size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>ACCEPT EMERGENCY</span>
          </button>
        )}

        {isAccepted && role !== 'patient' && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: 'var(--teal-ink)',
            fontWeight: 700,
            fontSize: '13px'
          }}>
            <Check size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Emergency Accepted</span>
          </span>
        )}
      </div>
    </div>
  );
};

export default EmergencyAlert;