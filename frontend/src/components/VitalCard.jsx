import React from 'react';
import { HeartPulse, Wind, Thermometer, Stethoscope, Droplet, Cpu } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * VitalCard - Section 3
 * Modern clean card for vitals (Heart Rate, SpO2, Temperature, Blood Pressure, Glucose, AI Risk Score)
 */

const VITAL_CONFIGS = {
  hr: {
    title: 'Heart Rate',
    unit: 'BPM',
    Icon: HeartPulse,
    normal: '60 - 100 BPM'
  },
  spo2: {
    title: 'SpO2 Oxygen',
    unit: '%',
    Icon: Wind,
    normal: '95 - 100%'
  },
  temp: {
    title: 'Temperature',
    unit: '°C',
    Icon: Thermometer,
    normal: '36.1 - 37.2°C'
  },
  bp: {
    title: 'Blood Pressure',
    unit: 'mmHg',
    Icon: Stethoscope,
    normal: '120/80 mmHg'
  },
  glucose: {
    title: 'Blood Glucose',
    unit: 'mg/dL',
    Icon: Droplet,
    normal: '70 - 140 mg/dL'
  },
  risk: {
    title: 'AI Risk Score',
    unit: '/100',
    Icon: Cpu,
    normal: '< 30 Low Risk'
  }
};

const VitalCard = ({
  type = 'hr',
  label,
  value,
  unit,
  icon,
  status = 'normal',
  trend,
  trendUp = false,
  onClick
}) => {
  const config = VITAL_CONFIGS[type] || VITAL_CONFIGS.hr;
  const displayTitle = label || config.title;
  const displayUnit = unit || config.unit;
  const VitalIcon = config.Icon;
  const displayValue = value != null ? value : '--';

  const statusClass = status === 'critical' ? 'critical' : status === 'warning' ? 'warning' : 'success';
  const iconColor = status === 'critical' ? 'var(--red)' : status === 'warning' ? 'var(--amber)' : 'var(--teal)';

  return (
    <div
      className={`vital-card ${statusClass}`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="vital-header">
        <div className="vital-icon-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', color: iconColor }} aria-hidden="true">
            {icon && typeof icon !== 'string' ? icon : <VitalIcon size={18} strokeWidth={1.8} />}
          </span>
          <span className="vital-title">{displayTitle}</span>
        </div>
        <StatusBadge
          status={status === 'critical' ? 'CRITICAL' : status === 'warning' ? 'HIGH' : 'NORMAL'}
          size="sm"
          showIcon={false}
        />
      </div>

      <div className="vital-body">
        <span className="vital-value">{displayValue}</span>
        <span className="vital-unit">{displayUnit}</span>
      </div>

      <div className="vital-footer">
        <span>Normal: {config.normal}</span>
        {trend && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
            fontWeight: 700,
            color: trendUp ? 'var(--red-ink)' : 'var(--teal-ink)'
          }}>
            {trendUp ? '↑' : '↓'} {trend}
          </span>
        )}
      </div>
    </div>
  );
};

export default VitalCard;