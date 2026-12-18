import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useInRouterContext } from 'react-router-dom';
import { Menu, Bell, Check, Siren, ChevronDown, User, Building2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Topbar - Section 17 & 19
 * Application top navigation with Live WebSocket indicator, Notifications menu,
 * and Profile Dropdown (Profile, Settings, Logout).
 * Safe in both Router and non-Router test environments.
 */

const TopbarInner = ({
  onMenuToggle,
  title = 'VitalGuard',
  user,
  notifications = [],
  onNotificationClick,
  wsConnected = true,
  onNavigate,
  onLogout
}) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const getRoleLabel = (r) => {
    const roles = {
      PATIENT: 'Patient',
      FAMILY_MEMBER: 'Family Member',
      DOCTOR: 'Physician',
      HOSPITAL_ADMIN: 'Hospital Admin',
      AMBULANCE_DRIVER: 'Ambulance Driver',
      ADMIN: 'System Admin',
      SYSTEM_ADMIN: 'System Admin',
    };
    return roles[r] || r;
  };

  return (
    <header className="dashboard-topbar" role="banner">
      {/* Left: Mobile Menu Trigger + Page Title */}
      <div className="topbar-left">
        <button
          type="button"
          onClick={onMenuToggle}
          className="btn btn-ghost btn-icon topbar-menu-toggle"
          aria-label="Toggle navigation menu"
        >
          <Menu size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <h1 className="topbar-title">
          {title}
        </h1>
      </div>

      {/* Center: Live Telemetry Indicator */}
      <div className="topbar-center">
        <div className={`status-indicator-pill ${wsConnected ? 'live' : 'offline'}`}>
          <span className="pulse-dot" />
          <span>{wsConnected ? 'Live dispatch connected' : 'Disconnected'}</span>
        </div>
      </div>

      {/* Right: Notifications & Profile Menu */}
      <div className="topbar-right">
        {/* Notifications Dropdown */}
        <div className="dropdown" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setIsNotifOpen(!isNotifOpen);
              setIsProfileOpen(false);
            }}
            className="btn btn-ghost btn-icon"
            style={{ position: 'relative' }}
            aria-label={`Notifications (${notifications.length})`}
            aria-expanded={isNotifOpen}
          >
            <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
            {notifications.length > 0 && (
              <span style={{
                position: 'absolute',
                top: '4px',
                right: '4px',
                background: 'var(--red)',
                color: '#FFFFFF',
                fontSize: '10px',
                fontWeight: 700,
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {notifications.length > 9 ? '9+' : notifications.length}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="dropdown-menu" style={{ right: 0, width: '320px', padding: 0 }}>
              <div style={{
                padding: '12px 16px',
                borderBottom: '1px solid var(--line)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--ink)' }}>
                  Notifications
                </span>
                <span style={{ fontSize: '12px', color: 'var(--mute)' }}>
                  {notifications.length} active
                </span>
              </div>

              <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--mute)', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', color: 'var(--teal)' }}>
                      <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    No unread notifications
                  </div>
                ) : (
                  notifications.map((n, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        onNotificationClick?.(n);
                        setIsNotifOpen(false);
                      }}
                      style={{
                        padding: '10px 14px',
                        borderBottom: '1px solid var(--line)',
                        cursor: 'pointer',
                        display: 'flex',
                        gap: '10px',
                        alignItems: 'flex-start',
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      <span style={{ color: 'var(--red)', display: 'inline-flex', marginTop: '2px' }} aria-hidden="true">
                        <Siren size={18} strokeWidth={1.8} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink)' }}>
                          {n.title}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>
                          {n.message}
                        </div>
                        {n.time && (
                          <div style={{ fontSize: '11px', color: 'var(--mute)', marginTop: '3px' }}>
                            {n.time}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Menu Dropdown - Section 19 */}
        <div className="dropdown" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setIsProfileOpen(!isProfileOpen);
              setIsNotifOpen(false);
            }}
            className="topbar-profile-btn"
            aria-expanded={isProfileOpen}
            aria-haspopup="true"
          >
            <div style={{
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              backgroundColor: 'var(--blue)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '12px'
            }}>
              {user?.fullName?.charAt(0) || 'U'}
            </div>
            <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink)', lineHeight: 1.15 }}>
                {user?.fullName || 'User Profile'}
              </span>
              <span style={{ fontSize: '11px', color: 'var(--mute)', lineHeight: 1.15 }}>
                {getRoleLabel(user?.role)}
              </span>
            </div>
            <ChevronDown size={18} strokeWidth={1.8} style={{ color: 'var(--mute)', marginLeft: '2px' }} aria-hidden="true" />
          </button>

          {isProfileOpen && (
            <div className="dropdown-menu" style={{ right: 0, minWidth: '210px' }}>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink)' }}>
                  {user?.fullName || 'User'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>
                  {user?.email || 'Logged in'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  onNavigate('/profile');
                }}
                className="dropdown-item"
              >
                <User size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>My Profile</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  const role = user?.role;
                  if (role === 'ADMIN' || role === 'SYSTEM_ADMIN') {
                    onNavigate('/admin');
                  } else if (role === 'FAMILY_MEMBER') {
                    onNavigate('/family-dashboard');
                  } else if (role === 'PATIENT') {
                    onNavigate('/user-dashboard');
                  } else {
                    onNavigate('/healthcare-dashboard');
                  }
                }}
                className="dropdown-item"
              >
                <Building2 size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Dashboard Home</span>
              </button>

              <div className="dropdown-divider" />

              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  onLogout();
                }}
                className="dropdown-item critical"
              >
                <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

const TopbarWithRouter = (props) => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    if (props.onLogout) {
      props.onLogout();
    } else {
      logout();
      navigate('/login', { replace: true });
    }
  };

  return (
    <TopbarInner
      {...props}
      onNavigate={(path) => navigate(path)}
      onLogout={handleLogout}
    />
  );
};

const TopbarWithoutRouter = (props) => {
  const { logout } = useAuth();

  const handleLogout = () => {
    if (props.onLogout) {
      props.onLogout();
    } else {
      logout?.();
      if (typeof window !== 'undefined') {
        window.location.replace('/login');
      }
    }
  };

  return (
    <TopbarInner
      {...props}
      onNavigate={() => {}}
      onLogout={handleLogout}
    />
  );
};

const Topbar = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <TopbarWithRouter {...props} />;
  }
  return <TopbarWithoutRouter {...props} />;
};

export default Topbar;