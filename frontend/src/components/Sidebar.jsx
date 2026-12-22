import React from 'react';
import { Link, useNavigate, useLocation, useInRouterContext } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertCircle,
  MapPin,
  Bot,
  History,
  User,
  Users,
  HeartPulse,
  Stethoscope,
  Building2,
  BedDouble,
  Ambulance,
  ShieldAlert,
  FileText,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * VitalGuardMark — Standalone studio-rendered mint-green glass shield emblem.
 * Uses subtle layered CSS shadows + gentle contrast boost so the shield reads cleanly on light backgrounds.
 */
export const VitalGuardMark = ({ className = 'w-10 h-10' }) => (
  <img
    src="/vitalguard-logo.png"
    alt="VitalGuard"
    draggable="false"
    className={`${className} object-contain select-none shrink-0`}
    style={{
      filter:
        'contrast(1.12) saturate(1.22) drop-shadow(0 1px 1px rgba(6, 78, 59, 0.28)) drop-shadow(0 5px 10px rgba(16, 185, 129, 0.28))',
    }}
  />
);

const getNavItemsForRole = (role) => {
  switch (role) {
    case 'PATIENT':
      return [
        { path: '/user-dashboard', label: 'Overview', icon: LayoutDashboard, ariaLabel: 'Overview' },
        { path: '/user-dashboard?tab=emergency', label: 'Emergency Tracking', icon: AlertCircle, ariaLabel: 'Emergency' },
        { path: '/user-dashboard?tab=tracking', label: 'Live GPS Tracking', icon: MapPin, ariaLabel: 'Live GPS Tracking' },
        { path: '/user-dashboard?tab=chat', label: 'Med-AI Advisor', icon: Bot, ariaLabel: 'Med-AI Advisor' },
        { path: '/user-dashboard?tab=history', label: 'Incident History', icon: History, ariaLabel: 'History' },
        { path: '/profile', label: 'Patient Profile', icon: User, ariaLabel: 'Patient Profile' },
      ];
    case 'FAMILY_MEMBER':
      return [
        { path: '/family-dashboard', label: 'Family Guardian Console', icon: Users, ariaLabel: 'Overview' },
        { path: '/family-dashboard?tab=emergency', label: 'Emergency Tracking', icon: AlertCircle, ariaLabel: 'Emergency Tracking' },
        { path: '/family-dashboard?tab=telemetry', label: 'Live Telemetry', icon: HeartPulse, ariaLabel: 'Live Telemetry' },
        { path: '/family-dashboard?tab=history', label: 'Incident History', icon: History, ariaLabel: 'History' },
        { path: '/profile', label: 'Guardian Profile', icon: User, ariaLabel: 'Guardian Profile' },
      ];
    case 'DOCTOR':
      return [
        { path: '/healthcare-dashboard', label: 'Doctor Cases', icon: Stethoscope, ariaLabel: 'Doctor Cases' },
        { path: '/profile', label: 'My Profile', icon: User, ariaLabel: 'My Profile' },
      ];
    case 'HOSPITAL_ADMIN':
      return [
        { path: '/healthcare-dashboard', label: 'Command Center', icon: Building2, ariaLabel: 'Command Center' },
        { path: '/healthcare-dashboard?tab=resources', label: 'Hospital Resources', icon: BedDouble, ariaLabel: 'Hospital Resources' },
        { path: '/profile', label: 'Admin Profile', icon: User, ariaLabel: 'Admin Profile' },
      ];
    case 'AMBULANCE_DRIVER':
      return [
        { path: '/healthcare-dashboard', label: 'Ambulance Console', icon: Ambulance, ariaLabel: 'Ambulance Console' },
        { path: '/profile', label: 'Driver Profile', icon: User, ariaLabel: 'Driver Profile' },
      ];
    case 'ADMIN':
    case 'SYSTEM_ADMIN':
      return [
        { path: '/admin', label: 'Admin Dashboard', icon: ShieldAlert, ariaLabel: 'Admin Dashboard' },
        { path: '/admin?tab=doctors', label: 'Doctors', icon: Stethoscope, ariaLabel: 'Doctors' },
        { path: '/admin?tab=hospital-admins', label: 'Hospital Admins', icon: Building2, ariaLabel: 'Hospital Admins' },
        { path: '/admin?tab=drivers', label: 'Ambulance Drivers', icon: Ambulance, ariaLabel: 'Ambulance Drivers' },
        { path: '/admin?tab=hospitals', label: 'Hospitals', icon: Building2, ariaLabel: 'Hospitals' },
        { path: '/admin?tab=ambulances', label: 'Ambulances', icon: AlertCircle, ariaLabel: 'Ambulances' },
        { path: '/admin?tab=emergencies', label: 'System Emergencies', icon: ShieldAlert, ariaLabel: 'System Emergencies' },
        { path: '/admin?tab=users', label: 'User Accounts', icon: Users, ariaLabel: 'User Accounts' },
        { path: '/admin?tab=audit-logs', label: 'Audit Trail', icon: FileText, ariaLabel: 'Audit Trail' },
        { path: '/profile', label: 'Admin Profile', icon: User, ariaLabel: 'Admin Profile' },
      ];
    default:
      return [
        { path: '/user-dashboard', label: 'Overview', icon: LayoutDashboard, ariaLabel: 'Overview' },
        { path: '/user-dashboard?tab=emergency', label: 'Emergency Tracking', icon: AlertCircle, ariaLabel: 'Emergency' },
        { path: '/user-dashboard?tab=tracking', label: 'Live GPS Tracking', icon: MapPin, ariaLabel: 'Live GPS Tracking' },
        { path: '/user-dashboard?tab=chat', label: 'Med-AI Advisor', icon: Bot, ariaLabel: 'Med-AI Advisor' },
        { path: '/user-dashboard?tab=history', label: 'Incident History', icon: History, ariaLabel: 'History' },
        { path: '/profile', label: 'Profile', icon: User, ariaLabel: 'Profile' },
      ];
  }
};

const checkIsItemActive = (itemPath, currentPath, currentSearch = '', activeSubtab = null) => {
  if (itemPath === '/profile') {
    return currentPath === '/profile';
  }

  const currentParams = new URLSearchParams(currentSearch);
  const currentTab = activeSubtab || currentParams.get('tab');

  if (itemPath.includes('?tab=')) {
    const [itemBase, itemQuery] = itemPath.split('?');
    const itemParams = new URLSearchParams(itemQuery);
    const itemTab = itemParams.get('tab');

    if (currentPath === itemBase && currentTab === itemTab) {
      return true;
    }
    if (currentPath === '/admin/audit-logs' && itemTab === 'audit-logs') {
      return true;
    }
    return false;
  }

  if (currentPath === itemPath || (itemPath === '/admin' && currentPath === '/admin/system')) {
    return !currentTab || currentTab === 'overview' || currentTab === 'queue';
  }

  return false;
};

const SidebarContent = ({
  isCollapsed = false,
  isOpen,
  isOpenMobile,
  onClose,
  onCloseMobile,
  pathname = '/',
  search = '',
  onNavigate,
  onLogout,
  user,
  useRouterLink = false,
  activeSubtab = null,
}) => {
  const role = user?.role || 'PATIENT';
  const navItems = getNavItemsForRole(role);
  const mobileOpen = Boolean(isOpenMobile ?? isOpen);
  const handleClose = onCloseMobile || onClose;

  const getRoleDisplayName = (r) => {
    const roles = {
      PATIENT: 'Patient',
      FAMILY_MEMBER: 'Family Guardian',
      DOCTOR: 'Physician / Doctor',
      HOSPITAL_ADMIN: 'Hospital Admin',
      AMBULANCE_DRIVER: 'Ambulance Driver',
      ADMIN: 'System Admin',
      SYSTEM_ADMIN: 'System Admin',
    };
    return roles[r] || r;
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-xs lg:hidden"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`dashboard-sidebar fixed inset-y-0 left-0 z-50 flex flex-col bg-white/75 backdrop-blur-xl border-r border-white/85 transition-all duration-200 ease-out lg:static lg:h-screen shrink-0 shadow-[0_12px_40px_-24px_rgba(15,23,42,0.16)] ${
          isCollapsed ? 'w-[76px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}`}
        role="navigation"
        aria-label="Main Application Navigation"
      >
        {/* Brand Header */}
        <div className="h-[72px] px-4 flex items-center justify-between border-b border-slate-200/50 shrink-0">
          <div className={`flex items-center gap-2.5 min-w-0 ${isCollapsed ? 'mx-auto' : ''}`}>
            <VitalGuardMark className="w-10 h-10 shrink-0" />
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="font-display text-[15px] font-bold tracking-tight text-slate-900 leading-tight truncate">
                  VitalGuard
                </div>
                <div className="text-[11px] font-medium text-slate-500 tracking-wide truncate">
                  Clinical Telemetry
                </div>
              </div>
            )}
          </div>
          {handleClose && (
            <button
              type="button"
              onClick={handleClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!isCollapsed && (
            <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Navigation
            </div>
          )}

          {navItems.map((item) => {
            const isActive = checkIsItemActive(item.path, pathname, search, activeSubtab);
            const Icon = item.icon;
            const classes = `w-full flex items-center ${
              isCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
            } py-2.5 rounded-full text-[13px] font-medium transition-all ${
              isActive
                ? 'bg-[#0B0E14] text-white font-semibold shadow-sm'
                : 'text-slate-600 hover:bg-white/75 hover:text-slate-900'
            }`;

            if (useRouterLink) {
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => {
                    onNavigate?.(item.path);
                    handleClose?.();
                  }}
                  className={classes}
                  title={item.label}
                  aria-label={item.ariaLabel || item.label}
                  role="button"
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-300' : 'text-slate-400'}`} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            }

            return (
              <button
                type="button"
                key={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate?.(item.path);
                  handleClose?.();
                }}
                className={classes}
                title={item.label}
                aria-label={item.ariaLabel || item.label}
                role="button"
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-300' : 'text-slate-400'}`} />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* User Section at bottom */}
        <div className="p-3 border-t border-slate-200/50 bg-white/40 shrink-0">
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#0B0E14] text-white flex items-center justify-center font-semibold text-xs shrink-0 shadow-xs">
                  {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-900 truncate">
                    {user?.fullName || 'User'}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 truncate">
                    {getRoleDisplayName(role)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-rose-700 bg-rose-50/70 hover:bg-rose-100 border border-rose-200/70 transition-colors shrink-0 cursor-pointer"
                title="Sign Out"
                aria-label="Sign Out"
                data-testid="sidebar-signout-btn"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center p-2 rounded-lg text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
              data-testid="sidebar-signout-btn"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

const SidebarWithRouter = (props) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (props.onLogout) {
      props.onLogout();
    } else {
      await logout();
      navigate('/login', { replace: true });
    }
  };

  return (
    <SidebarContent
      {...props}
      user={user}
      pathname={location.pathname}
      search={location.search}
      useRouterLink={true}
      activeSubtab={props.activeSubtab}
      onNavigate={(path) => {
        if (props.onSelectSubtab) {
          const tab = new URLSearchParams(path.split('?')[1] || '').get('tab') || 'overview';
          props.onSelectSubtab(tab);
        }
        navigate(path);
      }}
      onLogout={handleLogout}
    />
  );
};

const SidebarWithoutRouter = (props) => {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    if (props.onLogout) {
      props.onLogout();
    } else {
      await logout?.();
      if (typeof window !== 'undefined') {
        window.location.replace('/login');
      }
    }
  };

  return (
    <SidebarContent
      {...props}
      user={user}
      pathname={typeof window !== 'undefined' ? window.location.pathname : '/'}
      search={typeof window !== 'undefined' ? window.location.search : ''}
      activeSubtab={props.activeSubtab}
      useRouterLink={false}
      onNavigate={(path) => {
        if (props.onSelectSubtab) {
          const tab = new URLSearchParams(path.split('?')[1] || '').get('tab') || 'overview';
          props.onSelectSubtab(tab);
        }
      }}
      onLogout={handleLogout}
    />
  );
};

const Sidebar = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <SidebarWithRouter {...props} />;
  }
  return <SidebarWithoutRouter {...props} />;
};

export default Sidebar;
