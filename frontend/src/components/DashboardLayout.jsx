import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { FloatingGeminiChatbot } from './GeminiChatbot';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

/**
 * DashboardLayout - Unified Tailwind v4 Application Shell
 * Merges persistent /notifications synchronization, floating Med-AI chatbot,
 * and responsive collapsible sidebar + sticky clinical topbar.
 */
const DashboardLayout = ({
  children,
  title = 'Dashboard',
  subtitle = '',
  notifications: propNotifications,
  onNotificationClick: propNotificationClick,
  wsConnected = false,
  actions = null,
  activeSubtab = null,
  onSelectSubtab = null,
  showFloatingChat = true,
  patientContext = null,
}) => {
  const { user } = useAuth();
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [fetchedNotifications, setFetchedNotifications] = useState([]);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await api.get('/notifications');
      if (Array.isArray(res.data)) {
        setFetchedNotifications(res.data);
      }
    } catch {
      // Non-fatal in test/offline mode
    }
  }, [user?.id]);

  useEffect(() => {
    if (propNotifications !== undefined) return;
    loadNotifications();
    const timer = setInterval(loadNotifications, 20000);
    return () => clearInterval(timer);
  }, [propNotifications, loadNotifications]);

  const mergedNotifications = useMemo(() => {
    const base = propNotifications !== undefined ? propNotifications : [];
    const seen = new Set(base.map((n) => n.id).filter(Boolean));
    const extras = fetchedNotifications.filter((n) => !n.id || !seen.has(n.id));
    return [...base, ...extras].slice(0, 25);
  }, [propNotifications, fetchedNotifications]);

  const handleNotificationClick = async (notif) => {
    if (notif?.id && !notif.read && !notif.is_read) {
      setFetchedNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true, is_read: true } : n))
      );
      try {
        await api.post(`/notifications/${notif.id}/read`);
      } catch {
        // Ignore if notification came purely from client websocket state
      }
    }
    propNotificationClick?.(notif);
  };

  const handleMarkAllRead = async () => {
    setFetchedNotifications((prev) => prev.map((n) => ({ ...n, read: true, is_read: true })));
    try {
      await api.post('/notifications/read-all');
    } catch {
      // Ignore network failure
    }
  };

  return (
    <div
      className="dashboard-layout h-screen overflow-hidden flex text-slate-900"
      style={{
        background:
          'radial-gradient(1200px 680px at 8% -10%, rgba(196, 200, 232, 0.55) 0%, transparent 62%), radial-gradient(900px 600px at 96% 6%, rgba(241, 206, 214, 0.48) 0%, transparent 58%), linear-gradient(180deg, #F3F4FA 0%, #F7F7FA 55%, #F2F0F7 100%)',
      }}
    >
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isOpenMobile={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        activeSubtab={activeSubtab}
        onSelectSubtab={onSelectSubtab}
      />

      <div className="dashboard-main flex-1 min-w-0 h-full overflow-hidden flex flex-col">
        <Topbar
          onMenuToggle={() => {
            if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
              setSidebarCollapsed((c) => !c);
            } else {
              setSidebarOpenMobile((o) => !o);
            }
          }}
          title={title}
          subtitle={subtitle}
          notifications={mergedNotifications}
          onNotificationClick={handleNotificationClick}
          onMarkAllRead={handleMarkAllRead}
          wsConnected={wsConnected}
          actions={actions}
        />

        <div className="flex-1 overflow-y-auto min-h-0">
          <main className="dashboard-content p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>

      {showFloatingChat && user && (
        <FloatingGeminiChatbot variant="glass" patientContext={patientContext} />
      )}
    </div>
  );
};

export default DashboardLayout;
