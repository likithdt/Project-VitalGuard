import React from 'react';
import { Link, useNavigate, useLocation, useInRouterContext } from 'react-router-dom';
import {
  Shield,
  Home,
  Siren,
  Compass,
  Bot,
  ClipboardList,
  User,
  Users,
  HeartPulse,
  Stethoscope,
  Building2,
  BedDouble,
  Truck,
  Zap,
  Radio,
  ScrollText,
  LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Sidebar - Primary Application Navigation System
 * Role-tailored navigation with active indicator, medical brand logo, and sign out.
 * Single source of navigation truth across all VitalGuard dashboards.
 * Safe in both Router and non-Router test environments.
 */

const getNavItemsForRole = (role) => {
  switch (role) {
    case 'PATIENT':
      return [
        { path: '/user-dashboard', label: 'Overview', Icon: Home, ariaLabel: 'Overview' },
        { path: '/user-dashboard?tab=emergency', label: 'Emergency Tracking', Icon: Siren, ariaLabel: 'Emergency' },
        { path: '/user-dashboard?tab=tracking', label: 'Live GPS Tracking', Icon: Compass, ariaLabel: 'Live GPS Tracking' },
        { path: '/user-dashboard?tab=chat', label: 'Med-AI Advisor', Icon: Bot, ariaLabel: 'Med-AI Advisor' },
        { path: '/user-dashboard?tab=history', label: 'Incident History', Icon: ClipboardList, ariaLabel: 'History' },
        { path: '/profile', label: 'Patient Profile', Icon: User, ariaLabel: 'Patient Profile' },
      ];
    case 'FAMILY_MEMBER':
      return [
        { path: '/family-dashboard', label: 'Family Guardian Console', Icon: Users, ariaLabel: 'Overview' },
        { path: '/family-dashboard?tab=emergency', label: 'Emergency Tracking', Icon: Siren, ariaLabel: 'Emergency Tracking' },
        { path: '/family-dashboard?tab=telemetry', label: 'Live Telemetry', Icon: HeartPulse, ariaLabel: 'Live Telemetry' },
        { path: '/family-dashboard?tab=history', label: 'Incident History', Icon: ClipboardList, ariaLabel: 'History' },
        { path: '/profile', label: 'Guardian Profile', Icon: User, ariaLabel: 'Guardian Profile' },
      ];
    case 'DOCTOR':
      return [
        { path: '/healthcare-dashboard', label: 'Doctor Cases', Icon: Stethoscope, ariaLabel: 'Doctor Cases' },
        { path: '/profile', label: 'My Profile', Icon: User, ariaLabel: 'My Profile' },
      ];
    case 'HOSPITAL_ADMIN':
      return [
        { path: '/healthcare-dashboard', label: 'Command Center', Icon: Building2, ariaLabel: 'Command Center' },
        { path: '/healthcare-dashboard?tab=resources', label: 'Hospital Resources', Icon: BedDouble, ariaLabel: 'Hospital Resources' },
        { path: '/profile', label: 'Admin Profile', Icon: User, ariaLabel: 'Admin Profile' },
      ];
    case 'AMBULANCE_DRIVER':
      return [
        { path: '/healthcare-dashboard', label: 'Ambulance Console', Icon: Truck, ariaLabel: 'Ambulance Console' },
        { path: '/profile', label: 'Driver Profile', Icon: User, ariaLabel: 'Driver Profile' },
      ];
    case 'ADMIN':
    case 'SYSTEM_ADMIN':
      return [
        { path: '/admin', label: 'Admin Dashboard', Icon: Zap, ariaLabel: 'Admin Dashboard' },
        { path: '/admin?tab=doctors', label: 'Doctors', Icon: Stethoscope, ariaLabel: 'Doctors' },
        { path: '/admin?tab=hospital-admins', label: 'Hospital Admins', Icon: Building2, ariaLabel: 'Hospital Admins' },
        { path: '/admin?tab=drivers', label: 'Ambulance Drivers', Icon: Truck, ariaLabel: 'Ambulance Drivers' },
        { path: '/admin?tab=hospitals', label: 'Hospitals', Icon: Building2, ariaLabel: 'Hospitals' },
        { path: '/admin?tab=ambulances', label: 'Ambulances', Icon: Siren, ariaLabel: 'Ambulances' },
        { path: '/admin?tab=emergencies', label: 'System Emergencies', Icon: Radio, ariaLabel: 'System Emergencies' },
        { path: '/admin?tab=users', label: 'User Accounts', Icon: Users, ariaLabel: 'User Accounts' },
        { path: '/admin?tab=audit-logs', label: 'Audit Trail', Icon: ScrollText, ariaLabel: 'Audit Trail' },
        { path: '/profile', label: 'Admin Profile', Icon: User, ariaLabel: 'Admin Profile' },
      ];
    default:
      return [
        { path: '/user-dashboard', label: 'Overview', Icon: Home, ariaLabel: 'Overview' },
        { path: '/user-dashboard?tab=emergency', label: 'Emergency Tracking', Icon: Siren, ariaLabel: 'Emergency' },
        { path: '/user-dashboard?tab=tracking', label: 'Live GPS Tracking', Icon: Compass, ariaLabel: 'Live GPS Tracking' },
        { path: '/user-dashboard?tab=chat', label: 'Med-AI Advisor', Icon: Bot, ariaLabel: 'Med-AI Advisor' },
        { path: '/user-dashboard?tab=history', label: 'Incident History', Icon: ClipboardList, ariaLabel: 'History' },
        { path: '/profile', label: 'Profile', Icon: User, ariaLabel: 'Profile' },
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
  isCollapsed,
  isOpenMobile,
  onCloseMobile,
  pathname = '/',
  search = '',
  onNavigate,
  onLogout,
  user,
  useRouterLink = false,
  activeSubtab = null
}) => {
  const role = user?.role || 'PATIENT';
  const navItems = getNavItemsForRole(role);

  const getRoleDisplayName = (r) => {
    const roles = {
      PATIENT: 'Patient',
      FAMILY_MEMBER: 'Family Member',
      DOCTOR: 'Physician / Doctor',
      HOSPITAL_ADMIN: 'Hospital Admin',
      AMBULANCE_DRIVER: 'Ambulance Driver',
      ADMIN: 'System Admin',
      SYSTEM_ADMIN: 'System Admin',
    };
    return roles[r] || r;
  };

  return (
    <aside
      className={`dashboard-sidebar ${isCollapsed ? 'collapsed' : ''} ${isOpenMobile ? 'mobile-open' : ''}`}
      role="navigation"
      aria-label="Main Application Navigation"
    >
      {/* Brand Header */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon" aria-hidden="true">
          <Shield size={18} strokeWidth={1.8} />
        </div>
        {!isCollapsed && (
          <div>
            <div className="sidebar-brand-name">VitalGuard</div>
            <div className="sidebar-brand-sub">Emergency Platform</div>
          </div>
        )}
      </div>

      {/* Navigation List */}
      <nav className="sidebar-nav">
        <div className="sidebar-nav-section-title">
          {!isCollapsed && 'Navigation'}
        </div>

        {navItems.map((item) => {
          const isActive = checkIsItemActive(item.path, pathname, search, activeSubtab);
          const NavIcon = item.Icon;

          if (useRouterLink) {
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => {
                  onNavigate?.(item.path);
                  onCloseMobile?.();
                }}
                className={`sidebar-nav-link ${isActive ? 'active' : ''}`}
                title={item.label}
                aria-label={item.ariaLabel || item.label}
                role="button"
              >
                <span className="sidebar-nav-icon" aria-hidden="true">
                  {NavIcon && <NavIcon size={18} strokeWidth={1.8} />}
                </span>
                {!isCollapsed && <span>{item.label}</span>}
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
                onCloseMobile?.();
              }}
              className={`sidebar-nav-link ${isActive ? 'active' : ''}`}
              title={item.label}
              aria-label={item.ariaLabel || item.label}
              role="button"
              style={{
                width: '100%',
                textAlign: 'left',
                fontFamily: 'inherit'
              }}
            >
              <span className="sidebar-nav-icon" aria-hidden="true">
                {NavIcon && <NavIcon size={18} strokeWidth={1.8} />}
              </span>
              {!isCollapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* User Section at bottom */}
      <div className="sidebar-user">
        {!isCollapsed ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <div className="sidebar-user-avatar">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="sidebar-user-name">
                  {user?.fullName || 'User'}
                </div>
                <div className="sidebar-user-role">
                  {getRoleDisplayName(role)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="sidebar-signout-btn"
              title="Sign Out"
              aria-label="Sign Out"
              data-testid="sidebar-signout-btn"
            >
              <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="sidebar-signout-btn"
            style={{ width: '100%', justifyContent: 'center' }}
            title="Sign Out"
            aria-label="Sign Out"
            data-testid="sidebar-signout-btn"
          >
            <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        )}
      </div>
    </aside>
  );
};

const SidebarWithRouter = (props) => {
  const { user, logout } = useAuth();
  const location = useLocation();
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
    <SidebarContent
      {...props}
      user={user}
      pathname={location.pathname}
      search={location.search}
      fullPath={location.pathname + location.search}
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