import React from 'react';
import {
  Siren,
  Ambulance,
  Check,
  Clock,
  Eye,
  X,
  HeartPulse,
  Wind,
  Thermometer,
  MapPin
} from 'lucide-react';

const EmergencyCard = ({ 
  emergency, 
  onClick, 
  onAccept,
  onCancel,
  variant = 'default', // default, compact, alert
  selected = false,
  showActions = false,
  role = 'patient', // patient, hospital, doctor, driver
}) => {
  const severityColors = {
    CRITICAL: 'critical',
    HIGH: 'critical',
    MODERATE: 'warning',
    LOW: 'success',
    NORMAL: 'secondary',
  };

  const severityClass = severityColors[emergency?.severity] || 'secondary';
  const statusClass = `status-${(emergency?.status || '').toLowerCase().replace(/_/g, '-')}`;
  const ambulanceRequired = emergency?.requiresAmbulance === true || emergency?.requiresAmbulance === 'true';

  const isEmergencyActive = !emergency?.cancelled && !['RESOLVED', 'COMPLETED', 'CANCELLED'].includes(emergency?.status?.toUpperCase());
  const canCancel = Boolean(onCancel && isEmergencyActive);

  const formatVitals = (vitals) => {
    if (!vitals) return 'No vitals recorded';
    return vitals;
  };

  if (variant === 'alert') {
    return (
      <div className="card emergency-alert-card critical-panel" style={{ 
        borderLeft: '4px solid var(--red)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 280 }}>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 'var(--space-2)',
              marginBottom: 'var(--space-2)',
              flexWrap: 'wrap',
            }}>
              <Siren size={18} strokeWidth={1.8} style={{ color: 'var(--red)' }} aria-hidden="true" />
              <h3 style={{ 
                fontSize: '16px', 
                fontWeight: 700,
                color: 'var(--red-ink)',
                margin: 0,
              }}>
                NEW EMERGENCY REQUEST
              </h3>
              <span className="badge badge-critical">
                {emergency?.severity}
              </span>
              <span className={`badge badge-${severityClass}`}>
                Risk: {emergency?.riskScore || 0}/100
              </span>
            </div>
            <p style={{ 
              color: 'var(--ink)', 
              marginBottom: 'var(--space-3)',
              fontSize: '14px',
            }}>
              <strong>Patient:</strong> {emergency?.patientName || emergency?.patientUid}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', fontSize: '13px' }}>
              <span style={{ 
                background: 'var(--red-bg)', 
                padding: '4px 8px', 
                borderRadius: '8px',
                fontWeight: 600,
                color: 'var(--red-ink)',
              }}>
                HR: {emergency?.heartRate || '?'} BPM
              </span>
              <span style={{ 
                background: 'var(--red-bg)', 
                padding: '4px 8px', 
                borderRadius: '8px',
                fontWeight: 600,
                color: 'var(--red-ink)',
              }}>
                SpO₂: {emergency?.spo2 || '?'}%
              </span>
              <span style={{ 
                background: 'var(--red-bg)', 
                padding: '4px 8px', 
                borderRadius: '8px',
                fontWeight: 600,
                color: 'var(--red-ink)',
              }}>
                Temp: {emergency?.temperature || '?'}°C
              </span>
              <span className={`badge badge-${ambulanceRequired === true ? 'critical' : ambulanceRequired === false ? 'success' : 'warning'}`}>
                {ambulanceRequired === true ? (
                  <>
                    <Ambulance size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>Ambulance Required</span>
                  </>
                ) : ambulanceRequired === false ? (
                  <>
                    <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>Ambulance Not Required</span>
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
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}>
            {showActions && role === 'hospital' && (emergency?.status === 'HOSPITAL_ASSIGNED' || emergency?.status === 'PENDING_HOSPITAL_ACCEPTANCE' || emergency?.status === 'NEXT_HOSPITAL_REQUESTED') && (
              <>
                <button 
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onClick?.(emergency); }}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>View Details</span>
                </button>
                <button 
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onAccept?.(emergency); }}
                  className="btn btn-critical"
                  style={{ flex: 1, fontWeight: 700 }}
                  data-testid="accept-emergency-btn"
                >
                  <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>ACCEPT EMERGENCY</span>
                </button>
                {onDecline && (
                  <button 
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onDecline?.(emergency); }}
                    className="btn btn-secondary"
                    style={{ flex: 1, fontWeight: 700, color: 'var(--red-ink)' }}
                    data-testid="reject-emergency-btn"
                  >
                    <X size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>REJECT</span>
                  </button>
                )}
              </>
            )}
            {showActions && role === 'hospital' && emergency?.status !== 'HOSPITAL_ASSIGNED' && emergency?.status !== 'PENDING_HOSPITAL_ACCEPTANCE' && emergency?.status !== 'NEXT_HOSPITAL_REQUESTED' && (
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); onClick?.(emergency); }}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>View Details</span>
              </button>
            )}
            {showActions && role !== 'hospital' && (
              <>
                <button 
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onClick?.(emergency); }}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>View Details</span>
                </button>
                {canCancel && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); onCancel?.(emergency); }}
                    className="btn btn-cancel-emergency"
                    type="button"
                    aria-label="Cancel Emergency"
                  >
                    <X size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>Cancel Emergency</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div 
        className={`card emergency-card-compact ${selected ? 'selected' : ''}`}
        onClick={() => onClick?.(emergency)}
        style={{ 
          cursor: onClick ? 'pointer' : 'default',
          transition: 'all var(--transition-fast)',
          borderLeft: selected ? `4px solid var(--color-primary)` : 'none',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-3)', marginBottom: 'var(--space-2)' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <span style={{ 
                fontSize: 'var(--font-size-sm)', 
                fontWeight: 'var(--font-weight-bold)',
                color: 'var(--color-gray-900)',
              }}>
                SOS-{emergency?.id}
              </span>
              <span className={`badge badge-${severityClass}`}>
                {emergency?.severity}
              </span>
              <span className={`badge badge-${statusClass}`}>
                {emergency?.status}
              </span>
            </div>
          </div>
          <div style={{ textAlign: 'right', minWidth: '120px' }}>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-gray-500)', marginBottom: '2px' }}>
              RISK SCORE
            </div>
            <div style={{ 
              fontSize: 'var(--font-size-lg)', 
              fontWeight: 'var(--font-weight-extrabold)',
              color: severityClass === 'critical' ? 'var(--color-critical)' : 'var(--color-gray-900)',
            }}>
              {emergency?.riskScore || 0}/100
            </div>
          </div>
        </div>
        <div style={{ 
          fontSize: 'var(--font-size-sm)', 
          color: 'var(--color-gray-600)',
          marginBottom: 'var(--space-3)',
        }}>
          <strong>Patient:</strong> {emergency?.patientName || emergency?.patientUid}
        </div>
        <div style={{ 
          fontSize: 'var(--font-size-sm)', 
          color: 'var(--color-gray-600)',
          marginBottom: 'var(--space-2)',
        }}>
          <strong>Vitals:</strong> {formatVitals(emergency?.detectedVitals || emergency?.currentVitals)}
        </div>
        <div style={{ 
          display: 'flex', 
          gap: 'var(--space-4)', 
          fontSize: 'var(--font-size-xs)', 
          color: 'var(--color-gray-500)',
          flexWrap: 'wrap',
        }}>
          <span><strong>Dept:</strong> {emergency?.requiredDepartment || 'N/A'}</span>
          <span><strong>Hospital:</strong> {emergency?.hospitalName || 'Unassigned'}</span>
          <span><strong>Dr:</strong> {emergency?.doctorName || 'Unassigned'}</span>
          <span><strong>Amb:</strong> {emergency?.ambulanceUnitId ? 'Assigned' : (ambulanceRequired === true ? 'Requested' : ambulanceRequired === false ? 'Not Required' : 'Pending Assessment')}</span>
        </div>
      </div>
    );
  }

  // Default variant
  return (
    <div 
      className={`card emergency-card ${selected ? 'selected' : ''}`}
      onClick={() => onClick?.(emergency)}
      style={{ 
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all var(--transition-fast)',
        borderLeft: selected ? `4px solid var(--color-primary)` : 'none',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-4)', marginBottom: 'var(--space-4)', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
            <span style={{ 
              fontSize: 'var(--font-size-lg)', 
              fontWeight: 'var(--font-weight-extrabold)',
              color: 'var(--color-gray-900)',
            }}>
              SOS-{emergency?.id}
            </span>
            <span className={`badge badge-${severityClass}`}>
              {emergency?.severity}
            </span>
            <span className={`badge badge-${statusClass}`}>
              {emergency?.status}
            </span>
            {ambulanceRequired === true && (
              <span className="badge badge-critical">
                <Ambulance size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Required</span>
              </span>
            )}
            {ambulanceRequired === false && (
              <span className="badge badge-success">
                <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Not Required</span>
              </span>
            )}
            {ambulanceRequired === null && (
              <span className="badge badge-warning">
                <Clock size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Pending Assessment</span>
              </span>
            )}
          </div>
          <p style={{ 
            fontSize: 'var(--font-size-base)', 
            color: 'var(--color-gray-700)',
            marginBottom: 'var(--space-3)',
          }}>
            <strong>Patient:</strong> {emergency?.patientName || emergency?.patientUid}
            {emergency?.patientAge && <span style={{ marginLeft: 'var(--space-3)' }}> • Age: {emergency.patientAge}</span>}
            {emergency?.patientBloodGroup && <span style={{ marginLeft: 'var(--space-3)' }}> • Blood: {emergency.patientBloodGroup}</span>}
          </p>
        </div>
        <div style={{ textAlign: 'right', minWidth: '140px' }}>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-gray-500)', marginBottom: 'var(--space-1)', textTransform: 'uppercase' }}>
            Risk Score
          </div>
          <div style={{ 
            fontSize: 'var(--font-size-3xl)', 
            fontWeight: 'var(--font-weight-extrabold)',
            color: severityClass === 'critical' ? 'var(--color-critical)' : 'var(--color-gray-900)',
            lineHeight: 'var(--line-height-tight)',
          }}>
            {emergency?.riskScore || 0}/100
          </div>
        </div>
      </div>

      <div style={{ 
        background: 'var(--surface-subtle)', 
        borderRadius: '10px', 
        padding: 'var(--space-4)',
        marginBottom: 'var(--space-4)',
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', fontSize: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <HeartPulse size={18} strokeWidth={1.8} style={{ color: 'var(--red)' }} aria-hidden="true" />
            <strong>HR:</strong> {emergency?.heartRate || emergency?.currentVitals?.heartRate || '—'} BPM
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Wind size={18} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
            <strong>SpO₂:</strong> {emergency?.spo2 || emergency?.currentVitals?.spo2 || '—'}%
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Thermometer size={18} strokeWidth={1.8} style={{ color: 'var(--amber)' }} aria-hidden="true" />
            <strong>Temp:</strong> {emergency?.temperature || emergency?.currentVitals?.temperature || '—'}°C
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={18} strokeWidth={1.8} style={{ color: 'var(--teal)' }} aria-hidden="true" />
            <strong>Loc:</strong> {emergency?.latitude?.toFixed(4)}, {emergency?.longitude?.toFixed(4)}
          </div>
        </div>
      </div>

      <div style={{ 
        display: 'flex', 
        flexWrap: 'wrap', 
        gap: 'var(--space-4)', 
        fontSize: '14px', 
        color: 'var(--mute)',
        paddingTop: 'var(--space-3)',
        borderTop: '1px solid var(--line)',
      }}>
        <span><strong>Dept:</strong> {emergency?.requiredDepartment || 'N/A'}</span>
        <span><strong>Hospital:</strong> {emergency?.hospitalName || 'Unassigned'}</span>
        <span><strong>Doctor:</strong> {emergency?.doctorName || 'Unassigned'}</span>
        <span><strong>Ambulance:</strong> {emergency?.ambulanceUnitId ? emergency.ambulanceUnitId + ' (' + (emergency.ambulanceStatus || 'En Route') + ')' : (ambulanceRequired ? 'Requested' : 'Not Required')}</span>
      </div>

      {showActions && (
        <div style={{ 
          display: 'flex', 
          gap: 'var(--space-2)', 
          marginTop: 'var(--space-4)',
          paddingTop: 'var(--space-4)',
          borderTop: '1px solid var(--line)',
        }}>
          <button 
            type="button"
            onClick={(e) => { e.stopPropagation(); onClick?.(emergency); }}
            className="btn btn-primary"
            style={{ flex: 1 }}
          >
            <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>View Details</span>
          </button>
          {role === 'hospital' && (emergency?.status === 'HOSPITAL_ASSIGNED' || emergency?.status === 'PENDING_HOSPITAL_ACCEPTANCE' || emergency?.status === 'NEXT_HOSPITAL_REQUESTED') && (
            <button 
              type="button"
              onClick={(e) => { e.stopPropagation(); onAccept?.(emergency); }}
              className="btn btn-critical"
              style={{ flex: 1, fontWeight: 700 }}
              data-testid="accept-emergency-btn"
            >
              <Check size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>ACCEPT EMERGENCY</span>
            </button>
          )}
          {role === 'driver' && emergency?.status === 'AMBULANCE_REQUESTED' && (
            <div style={{ display: 'flex', gap: 'var(--space-2)', flex: 1 }}>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); onAccept?.(emergency, true); }}
                className="btn btn-success"
                style={{ flex: 1 }}
              >
                <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>ACCEPT</span>
              </button>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); onAccept?.(emergency, false); }}
                className="btn btn-critical"
                style={{ flex: 1 }}
              >
                <X size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>DECLINE</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function formatVitals(vitals) {
  if (!vitals) return 'No vitals recorded';
  return vitals;
}

export default EmergencyCard;