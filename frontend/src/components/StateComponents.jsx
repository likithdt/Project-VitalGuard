import React from 'react';
import { ClipboardList, AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * Clean reusable state components (Section 22 & 23)
 * LoadingState, EmptyState, ErrorState
 */

export const LoadingState = ({ message = 'Loading emergency care data...' }) => (
  <div style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
    <div style={{
      width: '40px',
      height: '40px',
      margin: '0 auto var(--space-4)',
      border: '3px solid var(--line)',
      borderTopColor: 'var(--blue)',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    }} />
    <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--mute)' }}>
      {message}
    </div>
  </div>
);

export const EmptyState = ({
  icon,
  title = 'No active emergencies',
  message = 'All emergency care systems operational and standby.'
}) => {
  const renderIcon = () => {
    if (!icon || typeof icon === 'string') {
      return <ClipboardList size={18} strokeWidth={1.8} aria-hidden="true" />;
    }
    return icon;
  };

  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">{renderIcon()}</div>
      <div className="empty-state-title">{title}</div>
      <div className="empty-state-text">{message}</div>
    </div>
  );
};

export const ErrorState = ({
  title = 'Unable to load emergency data',
  message = 'A connection or network error occurred.',
  onRetry
}) => (
  <div style={{
    padding: 'var(--space-8)',
    textAlign: 'center',
    background: 'var(--red-bg)',
    border: '1px solid var(--red)',
    borderRadius: 'var(--radius-lg)',
    maxWidth: '480px',
    margin: 'var(--space-6) auto'
  }}>
    <div style={{ display: 'inline-flex', color: 'var(--red)', marginBottom: 'var(--space-2)' }} aria-hidden="true">
      <AlertTriangle size={18} strokeWidth={1.8} />
    </div>
    <h4 style={{ color: 'var(--red-ink)', fontWeight: 700, marginBottom: '6px' }}>
      {title}
    </h4>
    <p style={{ color: 'var(--mute)', fontSize: '13px', marginBottom: 'var(--space-4)' }}>
      {message}
    </p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm">
        <RefreshCw size={18} strokeWidth={1.8} aria-hidden="true" />
        <span>Retry Connection</span>
      </button>
    )}
  </div>
);
