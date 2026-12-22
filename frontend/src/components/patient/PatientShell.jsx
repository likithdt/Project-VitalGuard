import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bell,
  CheckCheck,
  LogOut,
  ShieldAlert,
  Sparkles,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { VitalGuardMark } from '../Sidebar';
import { FloatingGeminiChatbot } from '../GeminiChatbot';

/**
 * PatientShell — Shared atmospheric lavender-glass navigation shell for all Patient pages
 * (Dashboard tabs + Patient Profile). Features floating pill nav, always-accessible SOS pill,
 * notification dropdown, profile avatar trigger, and floating Med-AI assistant.
 */
const PatientShell = ({
  children,
  activeTab = 'overview',
  onSelectTab,
  onNavigate,
  onQuickSos,
  hasActiveSos = false,
  wsConnected = false,
  showFloatingChat = true,
  patientContext = null,
}) => {
  const { user, logout } = useAuth();
  const notifRef = useRef(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [fetchedNotifications, setFetchedNotifications] = useState([]);

  const handleLogout = () => {
    logout();
    if (typeof window !== 'undefined') {
      window.location.replace('/login');
    }
  };

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await API.get('/notifications');
      if (Array.isArray(res.data)) {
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

  const navTabs = [
    { key: 'overview', label: 'Overview', ariaLabel: 'Overview', path: '/user-dashboard' },
    {
      key: 'emergency',
      label: 'Emergency',
      ariaLabel: 'Emergency',
      path: '/user-dashboard?tab=emergency',
      alert: hasActiveSos,
    },
    {
      key: 'tracking',
      label: 'Live GPS',
      ariaLabel: 'Live GPS Tracking',
      path: '/user-dashboard?tab=tracking',
    },
    {
      key: 'chat',
      label: 'Med-AI Advisor',
      ariaLabel: 'Med-AI Advisor',
      path: '/user-dashboard?tab=chat',
      spark: true,
    },
    {
      key: 'history',
      label: 'History',
      ariaLabel: 'History',
      path: '/user-dashboard?tab=history',
    },
  ];

  const handleTabClick = (tab) => {
    if (typeof onSelectTab === 'function') {
      onSelectTab(tab.key);
    } else if (typeof onNavigate === 'function') {
      onNavigate(tab.path);
    }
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
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleTabClick(navTabs[0])}
            className="flex items-center gap-2.5 cursor-pointer bg-transparent border-0 p-0 text-left"
            aria-label="VitalGuard Home"
          >
            <VitalGuardMark className="w-11 h-11" />
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                VitalGuard
              </span>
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

          {/* Center Pill Tabs */}
          <nav
            aria-label="Patient Dashboard Navigation"
            className="order-3 lg:order-2 w-full lg:w-auto overflow-x-auto flex items-center gap-1 p-1.5 rounded-full bg-white/72 backdrop-blur-xl border border-white/90 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.22)]"
          >
            {navTabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabClick(tab)}
                  aria-label={tab.ariaLabel}
                  className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0B0E14] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {tab.spark && (
                    <Sparkles
                      className={`w-3.5 h-3.5 ${isActive ? 'text-amber-300' : 'text-slate-500'}`}
                    />
                  )}
                  <span>{tab.label}</span>
                  {tab.alert && (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Glass Utilities */}
          <div className="order-2 lg:order-3 flex items-center gap-2">
            {!hasActiveSos && (
              <button
                type="button"
                onClick={() => {
                  if (typeof onQuickSos === 'function') {
                    onQuickSos();
                  } else if (typeof onNavigate === 'function') {
                    onNavigate('/user-dashboard?tab=emergency');
                  }
                }}
                aria-label="Quick Emergency SOS"
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold tracking-wide shadow-[0_10px_24px_-10px_rgba(225,29,72,0.65)] transition-all cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>SOS</span>
              </button>
            )}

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
                <div className="absolute right-0 mt-2 w-80 bg-white/95 backdrop-blur-xl rounded-3xl border border-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.3)] overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-800 cursor-pointer"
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
                            isNotifRead(n) ? '' : 'bg-indigo-50/40'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900">
                            {n.title || 'Health Alert'}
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
              onClick={() => onNavigate?.('/profile')}
              aria-label="Patient Profile"
              title="Profile & Medical Details"
              className={`w-10 h-10 rounded-full text-xs font-bold flex items-center justify-center shadow-[0_8px_20px_-14px_rgba(15,23,42,0.45)] transition-all cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-[#0B0E14] text-white ring-2 ring-indigo-300'
                  : 'bg-[#0B0E14] text-white hover:bg-slate-800'
              }`}
            >
              {user?.fullName?.charAt(0)?.toUpperCase() || <User className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="w-10 h-10 rounded-full bg-white/78 hover:bg-rose-50 hover:text-rose-700 backdrop-blur-md border border-white/90 text-slate-600 flex items-center justify-center shadow-[0_8px_20px_-14px_rgba(15,23,42,0.22)] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-8 py-4 sm:py-6">
        <div className="max-w-[1380px] mx-auto">{children}</div>
      </main>

      {showFloatingChat && user && (
        <FloatingGeminiChatbot variant="glass" patientContext={patientContext} />
      )}
    </div>
  );
};

export default PatientShell;
