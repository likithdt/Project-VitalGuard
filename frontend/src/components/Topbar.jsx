import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useInRouterContext } from 'react-router-dom';
import {
  Menu,
  Bell,
  ChevronDown,
  User,
  Settings,
  LogOut,
  CheckCheck,
  Wifi,
  WifiOff,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Topbar - Clinical Header Bar (Tailwind v4)
 * Safe in both Router and non-Router unit test environments.
 */
const TopbarContent = ({
  onMenuToggle,
  title = 'Dashboard',
  subtitle = '',
  notifications = [],
  onNotificationClick,
  onMarkAllRead,
  wsConnected = false,
  actions = null,
  user,
  onNavigate,
  onLogout,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read && !n.is_read).length;

  const getRoleBadge = (role) => {
    const roleMap = {
      PATIENT: { label: 'Patient', bg: 'bg-teal-50 text-teal-800 border-teal-200' },
      FAMILY_MEMBER: { label: 'Family', bg: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
      DOCTOR: { label: 'Physician', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
      HOSPITAL_ADMIN: { label: 'Hospital Admin', bg: 'bg-amber-50 text-amber-800 border-amber-200' },
      AMBULANCE_DRIVER: { label: 'EMS Unit', bg: 'bg-rose-50 text-rose-800 border-rose-200' },
      ADMIN: { label: 'Admin', bg: 'bg-slate-100 text-slate-800 border-slate-200' },
      SYSTEM_ADMIN: { label: 'System Admin', bg: 'bg-slate-100 text-slate-800 border-slate-200' },
    };
    return roleMap[role] || { label: role || 'User', bg: 'bg-slate-100 text-slate-700 border-slate-200' };
  };

  const roleBadge = getRoleBadge(user?.role);

  return (
    <header className="dashboard-topbar h-[72px] bg-white/65 backdrop-blur-xl border-b border-white/80 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
      {/* Left: Mobile Menu + Title & Subtitle */}
      <div className="flex items-center gap-3 min-w-0">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            className="lg:hidden p-2 rounded-full text-slate-600 bg-white/80 hover:bg-white border border-white cursor-pointer shadow-xs"
            aria-label="Toggle Menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {title}
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                wsConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
              title={wsConnected ? 'Real-time WebSocket stream active' : 'Polling / standby mode'}
            >
              {wsConnected ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <Wifi className="w-3 h-3" />
                  <span>Live Telemetry</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3" />
                  <span>Standby</span>
                </>
              )}
            </span>
          </div>
          {subtitle && (
            <p className="text-xs text-slate-500 truncate hidden sm:block mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Right: Actions + Notifications + User Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {actions && <div className="flex items-center gap-2">{actions}</div>}

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            className="relative w-10 h-10 rounded-full bg-white/80 hover:bg-white border border-white text-slate-700 flex items-center justify-center shadow-[0_8px_20px_-14px_rgba(15,23,42,0.25)] transition-colors cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white/95 backdrop-blur-xl rounded-3xl border border-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.3)] overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {onMarkAllRead && unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onMarkAllRead()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="py-8 px-4 text-center text-xs text-slate-500">
                    No notifications at this time.
                  </div>
                ) : (
                  notifications.slice(0, 10).map((notif, idx) => {
                    const isRead = notif.read || notif.is_read;
                    return (
                      <div
                        key={notif.id || idx}
                        onClick={() => {
                          onNotificationClick?.(notif);
                          setNotificationsOpen(false);
                        }}
                        className={`px-4 py-3 cursor-pointer transition-colors hover:bg-slate-50 ${
                          isRead ? 'bg-white' : 'bg-teal-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-slate-900">
                            {notif.title || notif.type || 'Clinical Alert'}
                          </div>
                          {!isRead && (
                            <span className="w-2 h-2 rounded-full bg-teal-600 mt-1 shrink-0" />
                          )}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {notif.message || notif.body}
                        </div>
                        {(notif.createdAt || notif.timestamp) && (
                          <div className="text-[11px] text-slate-400 mt-1 font-mono">
                            {new Date(notif.createdAt || notif.timestamp).toLocaleString()}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Account Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-white/80 hover:bg-white border border-white shadow-[0_8px_20px_-14px_rgba(15,23,42,0.22)] transition-colors cursor-pointer"
            aria-label="Account menu"
          >
            <div className="w-7 h-7 rounded-full bg-[#0B0E14] text-white text-xs font-bold flex items-center justify-center">
              {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="hidden md:block text-left">
              <div className="text-xs font-semibold text-slate-900 leading-tight max-w-[120px] truncate">
                {user?.fullName || 'User'}
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-tight">
                {roleBadge.label}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-white/95 backdrop-blur-xl rounded-3xl border border-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.3)] py-1.5 z-50">
              <div className="px-3.5 py-2.5 border-b border-slate-100">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {user?.fullName || 'User'}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  {user?.email || 'No email'}
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 mt-2 rounded text-[10px] font-semibold border ${roleBadge.bg}`}
                >
                  {roleBadge.label}
                </span>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onNavigate?.('/profile');
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    My Profile
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-300" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onNavigate?.('/profile');
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    Settings & Safety
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-300" />
                </button>
              </div>

              <div className="pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onLogout?.();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

const TopbarWithRouter = (props) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <TopbarContent
      {...props}
      user={props.user || user}
      onNavigate={(path) => navigate(path)}
      onLogout={async () => {
        if (props.onLogout) {
          props.onLogout();
        } else {
          await logout();
          navigate('/login', { replace: true });
        }
      }}
    />
  );
};

const TopbarWithoutRouter = (props) => {
  const { user, logout } = useAuth();
  return (
    <TopbarContent
      {...props}
      user={props.user || user}
      onNavigate={(path) => {
        if (typeof window !== 'undefined') window.location.assign(path);
      }}
      onLogout={async () => {
        if (props.onLogout) {
          props.onLogout();
        } else {
          await logout?.();
          if (typeof window !== 'undefined') window.location.replace('/login');
        }
      }}
    />
  );
};

const Topbar = (props) => {
  const inRouter = useInRouterContext();
  return inRouter ? <TopbarWithRouter {...props} /> : <TopbarWithoutRouter {...props} />;
};

export default Topbar;
