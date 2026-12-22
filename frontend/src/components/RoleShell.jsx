import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bell,
  CheckCheck,
  LogOut,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import { VitalGuardMark } from './Sidebar';
import { FloatingGeminiChatbot } from './GeminiChatbot';

/**
 * RoleShell — Shared floating-pill top navigation shell for all non-patient dashboards
 * (Family Guardian, Doctor, Hospital Admin, Ambulance Driver, System Admin).
 * Matches PatientShell pixel-for-pixel with atmospheric lavender-glass canvas,
 * obsidian active pill tabs, live telemetry badge, notification bell, avatar, and green Med-AI chat.
 */
const RoleShell = ({
  children,
  tabs = [],
  activeTab,
  onSelectTab,
  onNavigate,
  onLogout: propLogout,
  wsConnected = false,
  roleLabel = '',
  rightAction = null,
  showFloatingChat = true,
  patientContext = null,
  maxWidthClass = 'max-w-[1400px]',
}) => {
  const { user, logout } = useAuth() || {};
  const notifRef = useRef(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [fetchedNotifications, setFetchedNotifications] = useState([]);

  const handleLogout = () => {
    if (typeof propLogout === 'function') {
      propLogout();
      return;
    }
    logout?.();
    if (typeof window !== 'undefined') {
      window.location.replace('/login');
    }
  };

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await API.get('/notifications');
      if (Array.isArray(res?.data)) {
        setFetchedNotifications(res.data);
      }
    } catch {
      // Non-fatal in offline/test mode
    }
  }, [user?.id]);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 20000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isNotifRead = (n) => Boolean(n?.isRead ?? n?.read ?? n?.is_read);
  const unreadCount = fetchedNotifications.filter((n) => !isNotifRead(n)).length;

  const handleMarkAllRead = async () => {
    setFetchedNotifications((prev) =>
      prev.map((n) => ({ ...n, isRead: true, read: true, is_read: true }))
    );
    try {
      await API.post('/notifications/read-all');
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (notif) => {
    if (notif?.id && !isNotifRead(notif)) {
      setFetchedNotifications((prev) =>
        prev.map((n) =>
          n.id === notif.id ? { ...n, isRead: true, read: true, is_read: true } : n
        )
      );
      try {
        await API.patch(`/notifications/${notif.id}/read`);
      } catch {
        // ignore
      }
    }
    setNotificationsOpen(false);
  };

  return (
    <div
      className="min-h-screen text-slate-900 flex flex-col"
      style={{
        background:
          'radial-gradient(1200px 680px at 8% -10%, rgba(196, 200, 232, 0.55) 0%, transparent 62%), radial-gradient(900px 600px at 96% 6%, rgba(241, 206, 214, 0.48) 0%, transparent 58%), linear-gradient(180deg, #F3F4FA 0%, #F7F7FA 55%, #F2F0F7 100%)',
      }}
    >
      {/* Floating Pill Top Navigation Bar */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4 pb-3">
        <div className={`${maxWidthClass} mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-3`}>
          {/* Brand + Live Pill */}
          <button
            type="button"
            onClick={() => tabs[0] && onSelectTab?.(tabs[0].key)}
            className="flex items-center gap-2.5 cursor-pointer bg-transparent border-0 p-0 text-left shrink-0"
            aria-label="VitalGuard Home"
          >
            <VitalGuardMark className="w-11 h-11" />
            <div className="flex items-center gap-2">
              <div className="leading-tight">
                <span className="font-display text-base font-bold tracking-tight text-slate-900 block">
                  VitalGuard
                </span>
                {roleLabel && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    {roleLabel}
                  </span>
                )}
              </div>
              <span
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  wsConnected
                    ? 'bg-white/75 text-emerald-700 border-emerald-200/70'
                    : 'bg-white/60 text-slate-500 border-slate-200/70'
                }`}
                title={wsConnected ? 'Live WebSocket stream active' : 'Standby mode'}
              >
                {wsConnected ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <Wifi className="w-2.5 h-2.5" />
                    <span>Live</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-2.5 h-2.5" />
                    <span>Standby</span>
                  </>
                )}
              </span>
            </div>
          </button>

          {/* Center Floating Pill Tabs */}
          {tabs.length > 0 && (
            <nav
              aria-label={`${roleLabel || 'Role'} Navigation`}
              className="order-3 lg:order-2 w-full lg:w-auto lg:min-w-0 lg:flex-initial overflow-x-auto flex items-center gap-0.5 p-1 rounded-full bg-white/72 backdrop-blur-xl border border-white/90 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.22)]"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                const Icon = tab.icon;
                const compact = tabs.length > 6;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => onSelectTab?.(tab.key)}
                    aria-label={tab.ariaLabel || tab.label}
                    className={`relative inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
                    } ${
                      isActive
                        ? 'bg-[#0B0E14] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    {Icon && (
                      <Icon
                        className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-300' : 'text-slate-400'}`}
                      />
                    )}
                    <span>{tab.label}</span>
                    {tab.badge != null && Number(tab.badge) > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono leading-none ${
                          isActive ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                    {tab.alert && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Utilities */}
          <div className="order-2 lg:order-3 flex items-center gap-2 shrink-0">
            {rightAction}

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotificationsOpen((o) => !o)}
                aria-label="Notifications"
                className="relative w-10 h-10 rounded-full bg-white/78 hover:bg-white backdrop-blur-md border border-white/90 text-slate-700 flex items-center justify-center shadow-[0_8px_20px_-14px_rgba(15,23,42,0.25)] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-xl rounded-3xl border border-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.3)] overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {fetchedNotifications.length === 0 ? (
                      <div className="py-8 px-4 text-center text-xs text-slate-500">
                        No notifications at this time.
                      </div>
                    ) : (
                      fetchedNotifications.slice(0, 8).map((n, idx) => (
                        <div
                          key={n.id || idx}
                          onClick={() => handleNotificationClick(n)}
                          className={`px-4 py-3 cursor-pointer hover:bg-slate-50/80 ${
                            isNotifRead(n) ? '' : 'bg-emerald-50/40'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900">
                            {n.title || 'Clinical Alert'}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            {n.message || n.body}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar Pill */}
            <button
              type="button"
              onClick={() => {
                if (typeof onNavigate === 'function') {
                  onNavigate('/profile');
                } else if (typeof window !== 'undefined') {
                  window.location.assign('/profile');
                }
              }}
              aria-label="Profile"
              title="Profile & Settings"
              className="w-10 h-10 rounded-full bg-[#0B0E14] text-white text-xs font-bold flex items-center justify-center shadow-[0_8px_20px_-14px_rgba(15,23,42,0.45)] hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {user?.fullName?.charAt(0)?.toUpperCase() || <User className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              data-testid="sidebar-signout-btn"
              className="w-10 h-10 rounded-full bg-white/78 hover:bg-rose-50 hover:text-rose-700 backdrop-blur-md border border-white/90 text-slate-600 flex items-center justify-center shadow-[0_8px_20px_-14px_rgba(15,23,42,0.22)] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-8 py-4 sm:py-6">
        <div className={`${maxWidthClass} mx-auto`}>{children}</div>
      </main>

      {showFloatingChat && user && (
        <FloatingGeminiChatbot variant="glass" patientContext={patientContext} />
      )}
    </div>
  );
};

export default RoleShell;
