import React from 'react';
import { BarChart3 } from 'lucide-react';

/**
 * StatCard - Section 6 & 10
 * Clean metric card for command center dashboards
 */

const StatCard = ({
  label,
  value,
  icon,
  color = 'primary', // primary, critical, warning, success, info
  status,
  subtitle,
  trend,
  trendUp,
  trendDirection
}) => {
  const effectiveColor =
    color !== 'primary'
      ? color
      : status === 'CRITICAL'
        ? 'critical'
        : status === 'NORMAL'
          ? 'success'
          : 'primary';

  const isUp = trendUp ?? (trendDirection === 'up');

  const renderIcon = () => {
    if (!icon || typeof icon === 'string') {
      return <BarChart3 size={18} strokeWidth={1.8} aria-hidden="true" />;
    }
    return icon;
  };

  return (
    <div className={`stat-card accent-${effectiveColor}`}>
      <div>
        <div className="stat-card-label">{label}</div>
        <div className={`stat-card-value ${effectiveColor === 'critical' ? 'critical' : effectiveColor === 'success' ? 'success' : ''}`}>
          {value != null ? value : '--'}
        </div>
        {subtitle && (
          <div style={{ fontSize: '12px', color: 'var(--mute)', marginTop: '4px' }}>
            {subtitle}
          </div>
        )}
        {trend && (
          <div style={{
            fontSize: '12px',
            fontWeight: 600,
            marginTop: '4px',
            color: isUp ? 'var(--red-ink)' : 'var(--teal-ink)'
          }}>
            {isUp ? '↑' : '↓'} {trend}
          </div>
        )}
      </div>

      <div className={`stat-card-icon ${effectiveColor}`} aria-hidden="true">
        {renderIcon()}
      </div>
    </div>
  );
};

export default StatCard;