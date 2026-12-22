import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, useLocation, useInRouterContext } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  ArrowRight,
  Bed,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Flag,
  Heart,
  Info,
  Lock,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Star,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  Wind,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import RoleShell from '../components/RoleShell';
import StatusBadge from '../components/StatusBadge';
import { useRealtimeRefresh } from '../services/websocket';
import LiveTrackingMap from '../components/LiveTrackingMap';
import CancelEmergencyModal from '../components/CancelEmergencyModal';

const CARD_CLS = 'bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]';
const TH_CLS = 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70 border-b border-slate-100 whitespace-nowrap';
const TD_CLS = 'px-4 py-3 text-sm text-slate-700 border-b border-slate-100/70 align-middle';
const LABEL_CLS = 'block text-xs font-semibold text-slate-700 mb-1.5';
const INPUT_CLS = 'w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/75 border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors';
const BTN_PRIMARY = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B0E14] hover:bg-slate-800 rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50';
const BTN_SECONDARY = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-full transition-colors cursor-pointer disabled:opacity-50';

function AccountActionButtons({ status, onUpdate, onView }) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {onView && (
        <button type="button" onClick={onView} className={BTN_SECONDARY}>
          View
        </button>
      )}
      {status !== 'ACTIVE' ? (
        <button
          type="button"
          onClick={() => onUpdate('ACTIVE')}
          className="inline-flex items-center px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors cursor-pointer"
        >
          Activate
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onUpdate('DEACTIVATED')}
            className="inline-flex items-center px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors cursor-pointer"
            title="Temporarily deactivate account"
          >
            Deactivate
          </button>
          <button
            type="button"
            onClick={() => onUpdate('SUSPENDED')}
            className="inline-flex items-center px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors cursor-pointer"
            title="Suspend account privileges"
          >
            Suspend
          </button>
        </>
      )}
    </div>
  );
}

function AdminModal({ title, subtitle, onClose, maxWidth = 'max-w-lg', children }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} bg-white/95 backdrop-blur-xl border border-white rounded-[28px] shadow-[0_32px_70px_-24px_rgba(15,23,42,0.45)] p-6 max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ZeroKnowledgeNotice({ message }) {
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs">
      <div className="flex items-center gap-2 font-semibold text-blue-900 mb-1">
        <Lock className="w-3.5 h-3.5 text-blue-700" />
        <span>Zero-Knowledge Password Setup</span>
      </div>
      <p className="text-blue-700 leading-relaxed">{message}</p>
    </div>
  );
}

function AdminDashboardInner({ defaultTab, navigate, location, searchParams, setSearchParams }) {
  const { user, logout } = useAuth();

  const handleAdminLogout = () => {
    logout?.();
    if (typeof window !== 'undefined') {
      window.location.replace('/login');
    }
  };

  // Navigation tabs: overview, doctors, hospital-admins, drivers, hospitals, ambulances, emergencies, users, audit-logs
  const isAuditPath = location?.pathname?.includes('/audit-logs');
  const queryTab = typeof searchParams?.get === 'function' ? searchParams.get('tab') : searchParams?.tab;
  const activeTab = queryTab || defaultTab || (isAuditPath ? 'audit-logs' : 'overview');

  const handleTabChange = (t) => {
    if (!navigate) {
      setSearchParams?.(t === 'overview' ? new URLSearchParams() : new URLSearchParams({ tab: t }));
      return;
    }
    if (t === 'overview') {
      navigate('/admin');
    } else if (t === 'audit-logs') {
      navigate('/admin/audit-logs');
    } else {
      navigate(`/admin?tab=${t}`);
    }
  };

  const getAdminPortalTitle = () => {
    switch (activeTab) {
      case 'doctors': return 'System Administration — Doctors Directory';
      case 'hospital-admins': return 'System Administration — Hospital Admins';
      case 'drivers': return 'System Administration — Ambulance Drivers';
      case 'hospitals': return 'System Administration — Hospitals Directory';
      case 'ambulances': return 'System Administration — Ambulances Fleet';
      case 'emergencies': return 'System Administration — Emergency Command Center';
      case 'users': return 'System Administration — User Accounts';
      case 'audit-logs': return 'System Administration — Audit Trail';
      default: return 'System Administration Portal — Overview';
    }
  };

  // State data
  const [stats, setStats] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [hospitalAdmins, setHospitalAdmins] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [users, setUsers] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [setupSuccessModal, setSetupSuccessModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null); // { message, type: 'success' | 'error' }
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);

  // Emergency Command Center & Live Telemetry States
  const [selectedEmergency, setSelectedEmergency] = useState(null);
  const [selectedEmergencyTimeline, setSelectedEmergencyTimeline] = useState([]);
  const [emergencyActionLoading, setEmergencyActionLoading] = useState(null); // 'resolve' | 'cancel' | 'dispatch'
  const [emergencySeverityFilter, setEmergencySeverityFilter] = useState('ALL');
  const [emergencyStatusFilter, setEmergencyStatusFilter] = useState('ALL');
  const [emergencySearchQuery, setEmergencySearchQuery] = useState('');
  const [newEmergencyAlert, setNewEmergencyAlert] = useState(null);
  const [isCancelEmergencyConfirmOpen, setIsCancelEmergencyConfirmOpen] = useState(false);
  const [emergencyToCancel, setEmergencyToCancel] = useState(null);
  const [cancelEmergencyError, setCancelEmergencyError] = useState(null);
  const [isHospitalOverrideModalOpen, setIsHospitalOverrideModalOpen] = useState(false);
  const previousEmergencyIdsRef = useRef(new Set());

  // Filter/Search states
  const [searchTerm, setSearchTerm] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');

  // Modals state
  const [activeModal, setActiveModal] = useState(null); // 'register-doctor', 'register-admin', 'register-driver', 'add-hospital', 'add-ambulance', 'view-item'
  const [modalItem, setModalItem] = useState(null);

  // Forms state
  const [doctorForm, setDoctorForm] = useState({
    name: '', email: '', phone: '', specialization: 'Cardiology', hospitalId: '', password: 'DoctorPass123!'
  });
  const [adminForm, setAdminForm] = useState({
    name: '', email: '', phone: '', hospitalId: '', password: 'AdminPass123!'
  });
  const [driverForm, setDriverForm] = useState({
    name: '', email: '', phone: '', ambulanceId: '', password: 'DriverPass123!'
  });
  const [hospitalForm, setHospitalForm] = useState({
    name: '', address: '', phone: '', totalBeds: 100, availableBeds: 80, totalIcuBeds: 20, availableIcuBeds: 15, totalDoctors: 20, availableDoctors: 15, rating: 4.8, lat: 12.9716, lng: 77.5946
  });
  const [ambulanceForm, setAmbulanceForm] = useState({
    unitId: '', hospitalName: 'Apollo Hospital', latitude: 12.9252, longitude: 77.6011
  });

  const showNotification = (message, type = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [
        statsRes,
        doctorsRes,
        adminsRes,
        driversRes,
        hospitalsRes,
        ambulancesRes,
        usersRes,
        pendingRes,
        emergenciesRes,
        auditLogsRes
      ] = await Promise.all([
        API.get('/admin/stats').catch(() => ({ data: {} })),
        API.get('/admin/doctors').catch(() => ({ data: [] })),
        API.get('/admin/hospital-admins').catch(() => ({ data: [] })),
        API.get('/admin/drivers').catch(() => ({ data: [] })),
        API.get('/admin/hospitals').catch(() => ({ data: [] })),
        API.get('/admin/ambulances').catch(() => ({ data: [] })),
        API.get('/admin/users').catch(() => ({ data: [] })),
        API.get('/admin/pending-approvals').catch(() => ({ data: [] })),
        API.get('/admin/emergencies/active').catch(() => ({ data: [] })),
        API.get('/admin/audit-logs').catch(() => ({ data: [] }))
      ]);

      setStats(statsRes.data);
      setDoctors(doctorsRes.data || []);
      setHospitalAdmins(adminsRes.data || []);
      setDrivers(driversRes.data || []);
      setHospitals(hospitalsRes.data || []);
      setAmbulances(ambulancesRes.data || []);
      setUsers(usersRes.data || []);
      setPendingApprovals(pendingRes.data || []);
      setEmergencies(emergenciesRes.data || []);
      setAuditLogs(auditLogsRes.data || []);

      // If hospitals exist and default hospitalId not set for forms, set to first hospital
      if (hospitalsRes.data && hospitalsRes.data.length > 0) {
        const firstHospId = hospitalsRes.data[0].id;
        setDoctorForm(prev => prev.hospitalId ? prev : { ...prev, hospitalId: firstHospId });
        setAdminForm(prev => prev.hospitalId ? prev : { ...prev, hospitalId: firstHospId });
      }
      if (ambulancesRes.data && ambulancesRes.data.length > 0) {
        setDriverForm(prev => prev.ambulanceId ? prev : { ...prev, ambulanceId: ambulancesRes.data[0].id });
      }
    } catch (err) {
      console.error('Failed to load admin portal data:', err);
      showNotification('Failed to load some admin data. Please ensure backend is active.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Real-time synchronization via WebSocket STOMP
  const {
    connected: wsConnected,
    revision,
    refresh: wsRefresh,
    lastEvent,
    ambulanceLocation,
    ambulanceLocationsMap
  } = useRealtimeRefresh(user?.uid, selectedEmergency?.id, null, user);

  // Synchronize emergencies and stats whenever revision changes or on mount
  useEffect(() => {
    fetchAllData();
  }, [revision]);

  // Deduplicate emergencies by ID and sort by severity (CRITICAL first) then recency
  const uniqueEmergencies = Array.from(
    new Map(emergencies.map(e => [e.id, e])).values()
  ).sort((a, b) => {
    const order = { CRITICAL: 4, HIGH: 3, MODERATE: 2, LOW: 1 };
    const diff = (order[b.severity] || 0) - (order[a.severity] || 0);
    if (diff !== 0) return diff;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  // Filtered emergencies based on search and status/severity filters
  const filteredEmergencies = uniqueEmergencies.filter(e => {
    if (emergencySeverityFilter !== 'ALL' && e.severity !== emergencySeverityFilter) return false;
    if (emergencyStatusFilter !== 'ALL' && e.status !== emergencyStatusFilter) return false;
    if (emergencySearchQuery.trim()) {
      const q = emergencySearchQuery.toLowerCase();
      const matchId = String(e.id).includes(q);
      const matchName = (e.patientName || '').toLowerCase().includes(q);
      const matchUid = (e.patientUid || '').toLowerCase().includes(q);
      const matchSymptoms = (e.symptoms || '').toLowerCase().includes(q);
      const matchHospital = (e.hospital?.name || '').toLowerCase().includes(q);
      if (!matchId && !matchName && !matchUid && !matchSymptoms && !matchHospital) return false;
    }
    return true;
  });

  // Keep selected emergency up-to-date with live state
  useEffect(() => {
    if (uniqueEmergencies.length > 0) {
      if (selectedEmergency) {
        const updated = uniqueEmergencies.find(e => e.id === selectedEmergency.id);
        if (updated) {
          setSelectedEmergency(updated);
        } else {
          setSelectedEmergency(uniqueEmergencies[0]);
        }
      } else {
        setSelectedEmergency(uniqueEmergencies[0]);
      }
    } else {
      setSelectedEmergency(null);
    }
  }, [emergencies]);

  // Fetch timeline whenever selected emergency changes
  useEffect(() => {
    if (selectedEmergency?.id) {
      API.get(`/admin/emergencies/${selectedEmergency.id}/timeline`)
        .then(res => setSelectedEmergencyTimeline(Array.isArray(res.data) ? res.data : []))
        .catch(() => setSelectedEmergencyTimeline([]));
    } else {
      setSelectedEmergencyTimeline([]);
    }
  }, [selectedEmergency?.id, revision]);

  // Detect new incoming emergency from WebSocket event
  useEffect(() => {
    if (!lastEvent) return;
    const eventId = lastEvent.emergencyId || lastEvent.id || lastEvent.sosId;
    if (eventId && !previousEmergencyIdsRef.current.has(eventId)) {
      previousEmergencyIdsRef.current.add(eventId);
      setNewEmergencyAlert({
        id: eventId,
        patientUid: lastEvent.patientUid,
        patientName: lastEvent.patientName || `Patient (${lastEvent.patientUid || 'Emergency SOS'})`,
        severity: lastEvent.severity || 'CRITICAL',
        riskScore: lastEvent.riskScore || 90,
        status: lastEvent.status || 'DETECTED'
      });
    }
  }, [lastEvent]);

  // Emergency Administrative Actions
  const handleResolveEmergency = async (id) => {
    try {
      setEmergencyActionLoading('resolve');
      await API.post(`/emergencies/${id}/resolve`);
      showNotification(`✓ Emergency Incident SOS-${id} has been marked as RESOLVED across all dashboards.`, 'success');
      wsRefresh();
      fetchAllData();
    } catch (err) {
      showNotification('Failed to resolve emergency: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setEmergencyActionLoading(null);
    }
  };

  const handleConfirmCancelEmergency = async () => {
    if (!emergencyToCancel) return;
    try {
      setEmergencyActionLoading('cancel');
      setCancelEmergencyError(null);
      await API.post(`/emergency/${emergencyToCancel.id}/cancel`);
      showNotification(`✓ Emergency Incident SOS-${emergencyToCancel.id} CANCELLED. Response units & beds released.`, 'success');
      setIsCancelEmergencyConfirmOpen(false);
      setEmergencyToCancel(null);
      wsRefresh();
      fetchAllData();
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message || 'Failed to cancel emergency';
      setCancelEmergencyError(errMsg);
      showNotification('Failed to cancel emergency: ' + errMsg, 'error');
    } finally {
      setEmergencyActionLoading(null);
    }
  };

  const handleDispatchAmbulance = async (id) => {
    try {
      setEmergencyActionLoading('dispatch');
      await API.post(`/emergencies/${id}/dispatch`);
      showNotification(`✓ Backup ambulance dispatch initiated for SOS-${id}. Nearest driver notified.`, 'success');
      wsRefresh();
      fetchAllData();
    } catch (err) {
      showNotification('Failed to dispatch ambulance: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setEmergencyActionLoading(null);
    }
  };

  const handleBackupAcceptIncident = async (id) => {
    try {
      setEmergencyActionLoading('accept');
      await API.post(`/emergencies/${id}/accept`);
      showNotification(`✓ Backup override: Incident SOS-${id} accepted and dispatch triggered.`, 'success');
      wsRefresh();
      fetchAllData();
    } catch (err) {
      showNotification('Failed to accept incident: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setEmergencyActionLoading(null);
    }
  };

  const handleBackupRejectIncident = async (id) => {
    try {
      setEmergencyActionLoading('reject');
      await API.post(`/emergencies/${id}/reject`, { reason: 'Rejected by System Admin backup override' });
      showNotification(`✓ Backup override: Incident SOS-${id} rejected and re-routed.`, 'success');
      wsRefresh();
      fetchAllData();
    } catch (err) {
      showNotification('Failed to reject incident: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setEmergencyActionLoading(null);
    }
  };

  // Handlers for Doctor
  const handleRegisterDoctor = async (e) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/doctors', doctorForm);
      showNotification('✓ Registration successful: Doctor account created.');
      setActiveModal(null);
      if (res.data?.setupToken) {
        setSetupSuccessModal({
          name: doctorForm.name,
          role: 'DOCTOR',
          email: doctorForm.email,
          setupUrl: `${window.location.origin}/setup-password?token=${res.data.setupToken}`
        });
      }
      setDoctorForm({ name: '', email: '', phone: '', specialization: 'Cardiology', hospitalId: hospitals[0]?.id || '', password: '' });
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to register doctor.', 'error');
    }
  };

  const handleUpdateDoctorStatus = async (docId, newStatus) => {
    try {
      await API.patch(`/admin/doctors/${docId}/status`, { status: newStatus });
      showNotification(`Doctor status updated to ${newStatus}.`);
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to update status.', 'error');
    }
  };

  // Handlers for Hospital Admin
  const handleRegisterHospitalAdmin = async (e) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/hospital-admins', adminForm);
      showNotification('✓ Registration successful: Hospital Admin account created.');
      setActiveModal(null);
      if (res.data?.setupToken) {
        setSetupSuccessModal({
          name: adminForm.name,
          role: 'HOSPITAL_ADMIN',
          email: adminForm.email,
          setupUrl: `${window.location.origin}/setup-password?token=${res.data.setupToken}`
        });
      }
      setAdminForm({ name: '', email: '', phone: '', hospitalId: hospitals[0]?.id || '', password: '' });
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to register hospital admin.', 'error');
    }
  };

  const handleUpdateAdminStatus = async (userId, newStatus) => {
    try {
      await API.patch(`/admin/hospital-admins/${userId}/status`, { status: newStatus });
      showNotification(`Hospital Admin status updated to ${newStatus}.`);
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to update status.', 'error');
    }
  };

  // Handlers for Ambulance Driver
  const handleRegisterDriver = async (e) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/drivers', driverForm);
      showNotification('✓ Registration successful: Ambulance Driver account created.');
      setActiveModal(null);
      if (res.data?.setupToken) {
        setSetupSuccessModal({
          name: driverForm.name,
          role: 'AMBULANCE_DRIVER',
          email: driverForm.email,
          setupUrl: `${window.location.origin}/setup-password?token=${res.data.setupToken}`
        });
      }
      setDriverForm({ name: '', email: '', phone: '', ambulanceId: ambulances[0]?.id || '', password: '' });
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to register ambulance driver.', 'error');
    }
  };

  const handleUpdateDriverStatus = async (userId, newStatus) => {
    try {
      await API.patch(`/admin/drivers/${userId}/status`, { status: newStatus });
      showNotification(`Ambulance Driver status updated to ${newStatus}.`);
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to update status.', 'error');
    }
  };

  // Handlers for Hospital
  const handleAddHospital = async (e) => {
    e.preventDefault();
    try {
      await API.post('/admin/hospitals', hospitalForm);
      showNotification('✓ Hospital registered successfully with standard triage departments.');
      setActiveModal(null);
      setHospitalForm({ name: '', address: '', phone: '', totalBeds: 100, availableBeds: 80, totalIcuBeds: 20, availableIcuBeds: 15, totalDoctors: 20, availableDoctors: 15, rating: 4.8, lat: 12.9716, lng: 77.5946 });
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to register hospital.', 'error');
    }
  };

  // Handlers for Ambulance
  const handleAddAmbulance = async (e) => {
    e.preventDefault();
    try {
      await API.post('/admin/ambulances', ambulanceForm);
      showNotification('✓ Ambulance registered successfully into active emergency fleet.');
      setActiveModal(null);
      setAmbulanceForm({ unitId: '', hospitalName: hospitals[0]?.name || 'City Central Hospital', latitude: 12.9252, longitude: 77.6011 });
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to register ambulance.', 'error');
    }
  };

  // Handlers for User status
  const handleUpdateUserStatus = async (userId, newStatus) => {
    try {
      await API.patch(`/admin/users/${userId}/status`, { status: newStatus });
      showNotification(`User account status set to ${newStatus}.`);
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to update status.', 'error');
    }
  };

  // Approve / Reject pending registration requests
  const handleApproveUser = async (userId) => {
    try {
      await API.post(`/admin/users/${userId}/approve`);
      showNotification('✓ Account approved & activated.');
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Approval failed.', 'error');
    }
  };

  const handleRejectUser = async (userId) => {
    try {
      await API.post(`/admin/users/${userId}/reject`);
      showNotification('Account registration request has been rejected.');
      fetchAllData();
    } catch (err) {
      showNotification(err.response?.data?.error || 'Rejection failed.', 'error');
    }
  };

  const pipelineSteps = [
    { icon: Users, label: '1. Patient', sub: 'Biometric SOS / Vitals' },
    { icon: AlertTriangle, label: '2. Emergency Request', sub: 'AI Risk Triage' },
    { icon: Building2, label: '3. Hospital Hub', sub: 'Beds & Dept Allocated' },
    { icon: Stethoscope, label: '4. Specialist Doctor', sub: 'Duty Team Assigned' },
    { icon: Ambulance, label: '5. Ambulance Unit', sub: 'GPS Route Tracking' },
    { icon: Flag, label: '6. Driver Pickup', sub: 'Transit to Hospital' },
  ];

  const kpiCards = [
    { label: 'Total Users', value: stats?.totalUsers ?? '...', sub: 'Registered accounts', border: 'border-l-teal-700', text: 'text-emerald-700' },
    { label: 'Active Doctors', value: stats?.activeDoctors ?? '...', sub: 'Verified physicians', border: 'border-l-sky-600', text: 'text-sky-600' },
    { label: 'Hospitals', value: stats?.hospitals ?? '...', sub: 'Active hospital hubs', border: 'border-l-emerald-600', text: 'text-emerald-600' },
    { label: 'Ambulances', value: stats?.ambulances ?? '...', sub: 'Active fleet units', border: 'border-l-amber-500', text: 'text-amber-600' },
    { label: 'Ambulance Drivers', value: stats?.ambulanceDrivers ?? '...', sub: 'Assigned personnel', border: 'border-l-violet-600', text: 'text-violet-600' },
    { label: 'Active Emergencies', value: uniqueEmergencies.length, sub: 'Live SOS dispatches', border: 'border-l-red-600', text: 'text-red-600' },
  ];

  const adminTabs = [
    { key: 'overview', label: 'Overview', icon: Shield },
    { key: 'emergencies', label: 'Emergencies', icon: AlertTriangle, badge: uniqueEmergencies.length },
    { key: 'doctors', label: 'Doctors', icon: Stethoscope },
    { key: 'hospital-admins', label: 'Admins', ariaLabel: 'Hospital Admins', icon: Building2 },
    { key: 'drivers', label: 'Drivers', ariaLabel: 'Ambulance Drivers', icon: Ambulance },
    { key: 'hospitals', label: 'Hospitals', icon: Bed },
    { key: 'ambulances', label: 'Fleet', ariaLabel: 'Ambulances', icon: Radio },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'audit-logs', label: 'Audit', ariaLabel: 'Audit Trail', icon: FileText },
  ];

  const sysReadiness = uniqueEmergencies.length === 0 ? 100 : Math.max(40, 100 - uniqueEmergencies.length * 12);

  return (
    <RoleShell
      tabs={adminTabs}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      onLogout={handleAdminLogout}
      wsConnected={wsConnected}
      roleLabel="System Admin"
      maxWidthClass="max-w-[1440px]"
    >
      <div className="space-y-6">
          {/* Notification Alert Toast */}
          {feedback && (
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-semibold ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {feedback.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Real-time Incoming Emergency Banner Alert */}
          {newEmergencyAlert && (
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-red-50 border-2 border-red-600 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-bold text-red-900">
                      NEW EMERGENCY SOS DETECTED: SOS-{newEmergencyAlert.id}
                    </strong>
                    <StatusBadge status={newEmergencyAlert.severity} size="sm" />
                    <span className="px-2 py-0.5 text-[11px] font-bold bg-red-600 text-white rounded">
                      Risk {newEmergencyAlert.riskScore}/100
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Patient: <strong className="text-slate-900">{newEmergencyAlert.patientName}</strong> ({newEmergencyAlert.patientUid}) • Status:{' '}
                    <strong className="text-slate-900">{newEmergencyAlert.status}</strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleTabChange('emergencies');
                    const target = uniqueEmergencies.find((e) => e.id === newEmergencyAlert.id);
                    if (target) setSelectedEmergency(target);
                    setNewEmergencyAlert(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
                >
                  Open Incident Command <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setNewEmergencyAlert(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: OVERVIEW & PIPELINE ARCHITECTURE */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Air-Traffic Control Mission Banner (distinct from Patient/Family/Doctor/Hospital/Driver) */}
              <div
                className="rounded-[30px] p-6 sm:p-7 text-white shadow-[0_22px_50px_-24px_rgba(11,14,20,0.65)] border border-white/10 space-y-5"
                style={{ background: 'linear-gradient(135deg, #090C12 0%, #141E30 58%, #134E4A 100%)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-emerald-200 border border-white/20">
                      ROLE: SYSTEM_ADMIN
                    </span>
                    <span className="text-xs font-mono text-white/60">
                      Platform ID: {user?.uid || 'SYS_01'}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                      wsConnected
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-300/30'
                        : 'bg-amber-500/20 text-amber-200 border-amber-300/30'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'}`} />
                    <span>{wsConnected ? 'LIVE COMMAND NETWORK SYNCHRONIZED' : 'RECONNECTING TELEMETRY...'}</span>
                  </span>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-white">
                      System Administration &amp; Security Control
                    </h1>
                    <p className="text-xs sm:text-sm text-white/75 mt-1.5 max-w-2xl">
                      {uniqueEmergencies.length === 0
                        ? 'All systems green. Auto-dispatch is doing the heavy lifting so you don’t have to.'
                        : `${uniqueEmergencies.length} active incident${uniqueEmergencies.length === 1 ? '' : 's'} flowing automatically through triage, hospital & fleet dispatch.`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => { fetchAllData(); wsRefresh(); }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/12 hover:bg-white/22 text-white text-xs font-semibold border border-white/20 cursor-pointer"
                      title="Refresh all registry data"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Sync State
                    </button>
                    <button type="button" onClick={() => setActiveModal('register-doctor')} className="px-4 py-2 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer">
                      + Register Doctor
                    </button>
                    <button type="button" onClick={() => setActiveModal('register-admin')} className="px-4 py-2 rounded-full bg-white/12 hover:bg-white/22 text-white text-xs font-semibold border border-white/20 cursor-pointer">
                      + Register Hospital Admin
                    </button>
                    <button type="button" onClick={() => setActiveModal('register-driver')} className="px-4 py-2 rounded-full bg-white/12 hover:bg-white/22 text-white text-xs font-semibold border border-white/20 cursor-pointer">
                      + Register Driver
                    </button>
                  </div>
                </div>
              </div>

              {/* Single Clean Horizontal 6-KPI Infrastructure Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {kpiCards.map((k) => (
                  <div key={k.label} className={`${CARD_CLS} p-4`}>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k.label}</div>
                    <div className={`font-display text-3xl font-light tabular-nums mt-1 ${k.text}`}>{k.value}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">{k.sub}</div>
                  </div>
                ))}
              </div>

              {/* Pending Approval / Registration Requests Banner */}
              {pendingApprovals && pendingApprovals.length > 0 && (
                <div className="bg-amber-50/85 backdrop-blur-xl border border-amber-300 rounded-[24px] p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-5 h-5 text-amber-700 shrink-0" />
                    <div>
                      <h3 className="text-sm font-bold text-amber-900">
                        Pending Registration &amp; Activation Requests ({pendingApprovals.length})
                      </h3>
                      <p className="text-xs text-amber-800">
                        These privileged accounts require System Admin approval before they can authenticate into their dashboards.
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto bg-white border border-amber-200 rounded-[18px]">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className={TH_CLS}>Name</th>
                          <th className={TH_CLS}>Email</th>
                          <th className={TH_CLS}>Requested Role</th>
                          <th className={TH_CLS}>Association</th>
                          <th className={TH_CLS}>Status</th>
                          <th className={TH_CLS}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pendingApprovals.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50">
                            <td className={`${TD_CLS} font-semibold text-slate-900`}>{p.fullName || 'Unnamed User'}</td>
                            <td className={TD_CLS}>{p.email}</td>
                            <td className={TD_CLS}><StatusBadge status={p.role} size="sm" /></td>
                            <td className={TD_CLS}>
                              {p.hospitalId ? `Hospital #${p.hospitalId}` : p.ambulanceId ? `Ambulance #${p.ambulanceId}` : 'Platform'}
                            </td>
                            <td className={TD_CLS}><StatusBadge status="PENDING" size="sm" /></td>
                            <td className={TD_CLS}>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleApproveUser(p.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-full cursor-pointer"
                                >
                                  <Check className="w-3 h-3" /> APPROVE
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRejectUser(p.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-full cursor-pointer"
                                >
                                  <X className="w-3 h-3" /> REJECT
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Compact Frosted Auto-Dispatch Pipeline & Zero-Escalation Gate */}
              <div className={`${CARD_CLS} p-5 sm:p-6 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                      <Lock className="w-3.5 h-3.5" /> Live Emergency System Pipeline · Zero Public Privilege Escalation
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                      Automated End-to-End Dispatch Architecture
                    </h2>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>ACCOUNT STATUS GATE: ACTIVE REQUIRED</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {pipelineSteps.map((step, i) => {
                    const StepIcon = step.icon;
                    return (
                      <div key={step.label} className="rounded-[20px] p-3.5 bg-slate-50/90 border border-slate-100 text-center space-y-1">
                        <div className="w-8 h-8 rounded-full bg-[#0B0E14] text-emerald-300 flex items-center justify-center mx-auto text-[11px] font-bold font-mono">
                          <StepIcon className="w-4 h-4" />
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">STEP {i + 1}</div>
                        <div className="text-xs font-bold text-slate-900">{step.label}</div>
                        <div className="text-[10px] text-slate-500">{step.sub}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Actions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`${CARD_CLS} p-5 flex flex-col justify-between`}>
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Doctor Management</h3>
                        <p className="text-xs text-slate-500">Register and assign specialist doctors</p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                      Register verified physicians, assign them to affiliated hospitals, and activate/deactivate emergency response privileges.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setActiveModal('register-doctor')} className={BTN_PRIMARY}>
                      + Register Doctor
                    </button>
                    <button type="button" onClick={() => handleTabChange('doctors')} className={BTN_SECONDARY}>
                      View All ({doctors.length})
                    </button>
                  </div>
                </div>

                <div className={`${CARD_CLS} p-5 flex flex-col justify-between`}>
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Hospital Admins</h3>
                        <p className="text-xs text-slate-500">Federated Hospital Command</p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                      Provision hospital staff administrators with strict data isolation to ensure they only view their hospital's emergencies.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setActiveModal('register-admin')} className={BTN_PRIMARY}>
                      + Register Admin
                    </button>
                    <button type="button" onClick={() => handleTabChange('hospital-admins')} className={BTN_SECONDARY}>
                      View All ({hospitalAdmins.length})
                    </button>
                  </div>
                </div>

                <div className={`${CARD_CLS} p-5 flex flex-col justify-between`}>
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
                        <Ambulance className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Ambulance Drivers</h3>
                        <p className="text-xs text-slate-500">Emergency Fleet Dispatch</p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                      Assign authorized drivers to ambulance units with live telemetry and GPS dispatch permissions.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setActiveModal('register-driver')} className={BTN_PRIMARY}>
                      + Register Driver
                    </button>
                    <button type="button" onClick={() => handleTabChange('drivers')} className={BTN_SECONDARY}>
                      View All ({drivers.length})
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Emergency Highlights */}
              <div className={CARD_CLS}>
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Live System Emergencies ({uniqueEmergencies.length})
                    </h3>
                    {uniqueEmergencies.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700">
                        ● {uniqueEmergencies.filter((e) => e.severity === 'CRITICAL').length} CRITICAL
                      </span>
                    )}
                  </div>
                  <button type="button" onClick={() => handleTabChange('emergencies')} className={BTN_SECONDARY}>
                    Open Incident Command Center <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {uniqueEmergencies.length === 0 ? (
                  <div className="p-8 text-center text-slate-500">
                    <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    <div className="font-bold text-slate-800">No Active Emergencies in the Network</div>
                    <div className="text-xs mt-1">All emergency queues and ambulance dispatches are clear. Telemetry synchronized.</div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className={TH_CLS}>SOS ID</th>
                          <th className={TH_CLS}>Patient</th>
                          <th className={TH_CLS}>Hospital</th>
                          <th className={TH_CLS}>Specialist Doctor</th>
                          <th className={TH_CLS}>Ambulance</th>
                          <th className={TH_CLS}>Severity</th>
                          <th className={TH_CLS}>Status</th>
                          <th className={TH_CLS}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {uniqueEmergencies.slice(0, 5).map((e) => (
                          <tr
                            key={e.id}
                            className="hover:bg-slate-50 cursor-pointer transition-colors"
                            onClick={() => {
                              setSelectedEmergency(e);
                              handleTabChange('emergencies');
                            }}
                          >
                            <td className={`${TD_CLS} font-bold font-mono`}>
                              <span className={e.severity === 'CRITICAL' ? 'text-red-600' : 'text-slate-900'}>
                                SOS-{e.id}
                              </span>
                            </td>
                            <td className={TD_CLS}>
                              <div className="font-semibold text-slate-900">{e.patientName || e.patientUid}</div>
                              <div className="text-xs text-slate-500">{e.symptoms || 'Cardiac alert'}</div>
                            </td>
                            <td className={TD_CLS}>{e.hospital?.name || (e.hospitalId ? `Hospital #${e.hospitalId}` : 'Assigning...')}</td>
                            <td className={TD_CLS}>{e.doctor?.name || 'Emergency Team'}</td>
                            <td className={TD_CLS}>{e.ambulance?.unitId || (e.ambulanceId ? `Unit #${e.ambulanceId}` : 'Not required')}</td>
                            <td className={TD_CLS}><StatusBadge status={e.severity} size="sm" /></td>
                            <td className={TD_CLS}><StatusBadge status={e.status} size="sm" /></td>
                            <td className={TD_CLS}>
                              <button
                                type="button"
                                className={BTN_SECONDARY}
                                onClick={(evt) => {
                                  evt.stopPropagation();
                                  setSelectedEmergency(e);
                                  handleTabChange('emergencies');
                                }}
                              >
                                Command <ArrowRight className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: DOCTOR MANAGEMENT */}
          {activeTab === 'doctors' && (
            <div className={CARD_CLS}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">Doctor Management & Authorization</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Only verified physicians approved by System Admin are permitted to authenticate
                  </p>
                </div>
                <button type="button" onClick={() => setActiveModal('register-doctor')} className={BTN_PRIMARY}>
                  + Register Doctor
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Doctor Name</th>
                      <th className={TH_CLS}>Email / Account</th>
                      <th className={TH_CLS}>Phone</th>
                      <th className={TH_CLS}>Specialization</th>
                      <th className={TH_CLS}>Hospital</th>
                      <th className={TH_CLS}>Duty / Available</th>
                      <th className={TH_CLS}>Account Status</th>
                      <th className={TH_CLS}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doctors.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className={`${TD_CLS} font-semibold text-slate-900`}>{d.name}</td>
                        <td className={TD_CLS}>
                          <div>{d.email || 'doctor@vitaguard.com'}</div>
                          <div className="text-xs text-slate-500 font-mono">UID: {d.userUid || 'Linked'}</div>
                        </td>
                        <td className={TD_CLS}>{d.phone || '9880123456'}</td>
                        <td className={TD_CLS}>
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200">
                            {d.specialization}
                          </span>
                        </td>
                        <td className={TD_CLS}>{d.hospitalName || `Hospital #${d.hospitalId}`}</td>
                        <td className={TD_CLS}>
                          <div className="flex items-center gap-1">
                            <StatusBadge status={d.onDuty ? 'ON' : 'OFF'} size="sm" />
                            <StatusBadge status={d.availableForEmergency ? 'FREE' : 'BUSY'} size="sm" />
                          </div>
                        </td>
                        <td className={TD_CLS}><StatusBadge status={d.status || 'ACTIVE'} size="sm" /></td>
                        <td className={TD_CLS}>
                          <AccountActionButtons
                            status={d.status}
                            onUpdate={(s) => handleUpdateDoctorStatus(d.id, s)}
                            onView={() => { setModalItem(d); setActiveModal('view-doctor'); }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: HOSPITAL ADMIN MANAGEMENT */}
          {activeTab === 'hospital-admins' && (
            <div className={CARD_CLS}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">Hospital Admin Management</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Administrators have strictly isolated data visibility bounded to their assigned hospital
                  </p>
                </div>
                <button type="button" onClick={() => setActiveModal('register-admin')} className={BTN_PRIMARY}>
                  + Register Hospital Admin
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Admin Name</th>
                      <th className={TH_CLS}>Email</th>
                      <th className={TH_CLS}>Phone</th>
                      <th className={TH_CLS}>Assigned Hospital</th>
                      <th className={TH_CLS}>Role</th>
                      <th className={TH_CLS}>Account Status</th>
                      <th className={TH_CLS}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hospitalAdmins.map((admin) => (
                      <tr key={admin.id} className="hover:bg-slate-50">
                        <td className={`${TD_CLS} font-semibold text-slate-900`}>{admin.fullName}</td>
                        <td className={TD_CLS}>{admin.email}</td>
                        <td className={TD_CLS}>{admin.phone || 'Not recorded'}</td>
                        <td className={TD_CLS}>
                          <div className="font-semibold text-slate-900">{admin.hospitalName || `Hospital #${admin.hospitalId}`}</div>
                          {admin.hospitalBeds && <div className="text-xs text-slate-500">Capacity: {admin.hospitalBeds} beds</div>}
                        </td>
                        <td className={TD_CLS}><StatusBadge status="HOSPITAL_ADMIN" size="sm" /></td>
                        <td className={TD_CLS}><StatusBadge status={admin.status || 'ACTIVE'} size="sm" /></td>
                        <td className={TD_CLS}>
                          <AccountActionButtons
                            status={admin.status}
                            onUpdate={(s) => handleUpdateAdminStatus(admin.id, s)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: AMBULANCE DRIVER MANAGEMENT */}
          {activeTab === 'drivers' && (
            <div className={CARD_CLS}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">Ambulance Driver Management</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Assigned drivers can only operate their linked ambulance unit
                  </p>
                </div>
                <button type="button" onClick={() => setActiveModal('register-driver')} className={BTN_PRIMARY}>
                  + Register Driver
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Driver Name</th>
                      <th className={TH_CLS}>Email</th>
                      <th className={TH_CLS}>Phone</th>
                      <th className={TH_CLS}>Assigned Ambulance</th>
                      <th className={TH_CLS}>Station Affinity</th>
                      <th className={TH_CLS}>Account Status</th>
                      <th className={TH_CLS}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drivers.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className={`${TD_CLS} font-semibold text-slate-900`}>{d.fullName}</td>
                        <td className={TD_CLS}>{d.email}</td>
                        <td className={TD_CLS}>{d.phone || 'Not recorded'}</td>
                        <td className={TD_CLS}>
                          <div className="font-semibold text-slate-900">{d.ambulanceUnitId || `Ambulance #${d.ambulanceId}`}</div>
                          {d.ambulanceStatus && (
                            <div className="mt-1"><StatusBadge status={d.ambulanceStatus} size="sm" /></div>
                          )}
                        </td>
                        <td className={TD_CLS}>{d.ambulanceHospital || 'City Base Depot'}</td>
                        <td className={TD_CLS}><StatusBadge status={d.status || 'ACTIVE'} size="sm" /></td>
                        <td className={TD_CLS}>
                          <AccountActionButtons
                            status={d.status}
                            onUpdate={(s) => handleUpdateDriverStatus(d.id, s)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: HOSPITALS */}
          {activeTab === 'hospitals' && (
            <div className={CARD_CLS}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">Hospital Infrastructure Federation</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage certified hospital nodes, bed allocations, and affiliated teams
                  </p>
                </div>
                <button type="button" onClick={() => setActiveModal('add-hospital')} className={BTN_PRIMARY}>
                  + Add Hospital
                </button>
              </div>

              <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {hospitals.map((h) => (
                  <div key={h.id} className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div>
                          <h4 className="font-display text-base font-bold text-slate-900">{h.name}</h4>
                          <div className="flex items-center gap-1 text-xs text-slate-500 font-mono mt-0.5">
                            <MapPin className="w-3 h-3" /> Lat: {h.lat?.toFixed(4)}, Lng: {h.lng?.toFixed(4)}
                          </div>
                        </div>
                        <StatusBadge status="ACTIVE" size="sm" />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100 mb-3">
                        <div>
                          <div className="text-[11px] text-slate-500">Available Beds</div>
                          <div className="text-sm font-bold font-mono text-emerald-600">{h.availableBeds} / {h.totalBeds}</div>
                          {h.totalIcuBeds > 0 && (
                            <div className="text-[10px] text-slate-500">ICU: {h.availableIcuBeds ?? 0} / {h.totalIcuBeds}</div>
                          )}
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Specialists</div>
                          <div className="text-sm font-bold font-mono text-emerald-700">{h.doctorsCount || h.totalDoctors}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Ambulance Fleet</div>
                          <div className="text-sm font-bold font-mono text-amber-600">{h.ambulancesCount || 1} units</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Hospital Rating</div>
                          <div className="text-sm font-bold font-mono text-amber-500 flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> {h.rating || 4.8}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className={`text-xs font-semibold ${h.activeEmergencies > 0 ? 'text-red-600' : 'text-slate-500'}`}>
                        {h.activeEmergencies > 0 ? `${h.activeEmergencies} Active Emergencies` : 'Normal Triage Load'}
                      </span>
                      <button
                        type="button"
                        onClick={() => { setModalItem(h); setActiveModal('view-hospital'); }}
                        className={BTN_SECONDARY}
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: AMBULANCES */}
          {activeTab === 'ambulances' && (
            <div className={CARD_CLS}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">Ambulance Fleet & Driver Linkage</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live status, current emergency assignment, and telemetry tracking
                  </p>
                </div>
                <button type="button" onClick={() => setActiveModal('add-ambulance')} className={BTN_PRIMARY}>
                  + Register Ambulance
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Unit ID</th>
                      <th className={TH_CLS}>Station Affinity</th>
                      <th className={TH_CLS}>Assigned Driver</th>
                      <th className={TH_CLS}>Fleet Status</th>
                      <th className={TH_CLS}>Coordinates</th>
                      <th className={TH_CLS}>Current Emergency</th>
                      <th className={TH_CLS}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ambulances.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className={`${TD_CLS} font-bold font-mono text-slate-900`}>{a.unitId}</td>
                        <td className={TD_CLS}>{a.hospitalName || 'City Central'}</td>
                        <td className={TD_CLS}>
                          {a.driverName ? (
                            <div>
                              <div className="font-semibold text-slate-900">{a.driverName}</div>
                              <div className="text-xs text-slate-500">{a.driverEmail}</div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className={TD_CLS}><StatusBadge status={a.status || 'AVAILABLE'} size="sm" /></td>
                        <td className={`${TD_CLS} font-mono text-xs`}>
                          {a.latitude?.toFixed(4)}, {a.longitude?.toFixed(4)}
                        </td>
                        <td className={TD_CLS}>
                          {a.currentEmergencyId ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                              SOS-{a.currentEmergencyId} ({a.currentEmergencySeverity || 'ACTIVE'})
                            </span>
                          ) : (
                            <span className="text-emerald-600 text-xs font-semibold">Available</span>
                          )}
                        </td>
                        <td className={TD_CLS}>
                          <button
                            type="button"
                            onClick={() => { setModalItem(a); setActiveModal('view-ambulance'); }}
                            className={BTN_SECONDARY}
                          >
                            View / Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: EMERGENCIES SYSTEM OVERVIEW & INCIDENT COMMAND CENTER */}
          {activeTab === 'emergencies' && (
            <div className="space-y-5">
              {/* Incident Command Header & Telemetry Health */}
              <div className="rounded-[28px] bg-gradient-to-br from-[#090C12] via-[#141E30] to-[#134E4A] text-white p-6 shadow-[0_20px_44px_-24px_rgba(11,14,20,0.65)]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 bg-white/10 px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5">
                      <span className={wsConnected ? 'text-emerald-400' : 'text-red-400'}>●</span>
                      <span>{wsConnected ? 'LIVE STOMP COMMAND NETWORK: SYNCHRONIZED' : 'RECONNECTING TELEMETRY STREAM...'}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Global Incident Command Center & Real-Time Dispatch
                    </h2>
                    <p className="text-xs text-slate-300 mt-1">
                      Continuous bi-directional emergency telemetry synchronized across Patient, Admin, Hospital, and Ambulance units.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-2 text-center">
                      <div className="text-[10px] uppercase text-sky-300 font-bold">Active Queue</div>
                      <div className="text-lg font-bold font-mono text-white">{uniqueEmergencies.length}</div>
                    </div>
                    <div className="bg-rose-500/20 border border-rose-400/40 rounded-2xl px-4 py-2 text-center">
                      <div className="text-[10px] uppercase text-rose-200 font-bold">Critical Alerts</div>
                      <div className="text-lg font-bold font-mono text-rose-300">
                        {uniqueEmergencies.filter((e) => e.severity === 'CRITICAL').length}
                      </div>
                    </div>
                    <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-2xl px-4 py-2 text-center">
                      <div className="text-[10px] uppercase text-emerald-200 font-bold">Ambulances Active</div>
                      <div className="text-lg font-bold font-mono text-emerald-300">
                        {uniqueEmergencies.filter((e) => e.ambulanceId || e.ambulance?.unitId).length}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { wsRefresh(); fetchAllData(); }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-full transition-colors cursor-pointer"
                      title="Force manual sync with backend"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Force Sync
                    </button>
                  </div>
                </div>
              </div>

              {/* Filters & Incident Search Bar */}
              <div className={`${CARD_CLS} p-3.5`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[240px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      className={`${INPUT_CLS} pl-9`}
                      placeholder="Search by SOS ID, Patient name/UID, Symptoms, or Hospital..."
                      value={emergencySearchQuery}
                      onChange={(e) => setEmergencySearchQuery(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs font-semibold text-slate-600">Severity:</label>
                    <select
                      className="px-3.5 py-1.5 text-xs bg-white border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-200"
                      value={emergencySeverityFilter}
                      onChange={(e) => setEmergencySeverityFilter(e.target.value)}
                    >
                      <option value="ALL">All Severities</option>
                      <option value="CRITICAL">CRITICAL Only</option>
                      <option value="HIGH">HIGH Only</option>
                      <option value="MODERATE">MODERATE Only</option>
                      <option value="LOW">LOW Only</option>
                    </select>

                    <label className="text-xs font-semibold text-slate-600 ml-1">Status:</label>
                    <select
                      className="px-3.5 py-1.5 text-xs bg-white border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-200"
                      value={emergencyStatusFilter}
                      onChange={(e) => setEmergencyStatusFilter(e.target.value)}
                    >
                      <option value="ALL">All Active Statuses</option>
                      <option value="DETECTED">DETECTED</option>
                      <option value="HOSPITAL_ASSIGNED">HOSPITAL_ASSIGNED</option>
                      <option value="AMBULANCE_REQUESTED">AMBULANCE_REQUESTED</option>
                      <option value="AMBULANCE_ACCEPTED">AMBULANCE_ACCEPTED</option>
                      <option value="EN_ROUTE_TO_PATIENT">EN_ROUTE_TO_PATIENT</option>
                      <option value="ARRIVED_AT_PATIENT">ARRIVED_AT_PATIENT</option>
                      <option value="PATIENT_PICKED_UP">PATIENT_PICKED_UP</option>
                      <option value="EN_ROUTE_TO_HOSPITAL">EN_ROUTE_TO_HOSPITAL</option>
                      <option value="ARRIVED_AT_HOSPITAL">ARRIVED_AT_HOSPITAL</option>
                    </select>

                    {(emergencySearchQuery || emergencySeverityFilter !== 'ALL' || emergencyStatusFilter !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmergencySearchQuery('');
                          setEmergencySeverityFilter('ALL');
                          setEmergencyStatusFilter('ALL');
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Main Dual-Pane Command Center */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* LEFT PANE: Active Incident Queue List */}
                <div className={`${CARD_CLS} lg:col-span-4 overflow-hidden`}>
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Active Incidents Queue ({filteredEmergencies.length})
                      </h3>
                      <span className="text-[11px] text-slate-500">Ranked by clinical severity & recency</span>
                    </div>
                    {filteredEmergencies.length > 0 && (
                      <span className="text-[11px] font-bold text-emerald-700">
                        {selectedEmergency ? `Selected: SOS-${selectedEmergency.id}` : 'Select to inspect'}
                      </span>
                    )}
                  </div>

                  <div className="max-h-[680px] overflow-y-auto p-3 space-y-2.5">
                    {filteredEmergencies.length === 0 ? (
                      <div className="py-10 px-4 text-center text-slate-500">
                        <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                        <div className="text-sm font-bold text-slate-700">No Incidents Found</div>
                        <p className="text-xs mt-1">
                          {uniqueEmergencies.length === 0
                            ? 'All network queues clear. No active emergencies reported.'
                            : 'No active incidents match the selected filter criteria.'}
                        </p>
                      </div>
                    ) : (
                      filteredEmergencies.map((e) => {
                        const isSelected = selectedEmergency?.id === e.id;
                        const isCritical = e.severity === 'CRITICAL';
                        return (
                          <div
                            key={e.id}
                            onClick={() => setSelectedEmergency(e)}
                            className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                              isSelected
                                ? 'border-2 border-teal-600 bg-teal-50/40 shadow-xs'
                                : isCritical
                                ? 'border-red-200 bg-red-50/60 hover:bg-red-50'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-1.5">
                                {isCritical && <AlertTriangle className="w-3.5 h-3.5 text-red-600" />}
                                <strong className={`text-xs font-mono ${isCritical ? 'text-red-900' : 'text-slate-900'}`}>
                                  SOS-{e.id}
                                </strong>
                                <StatusBadge status={e.severity} size="sm" />
                              </div>
                              <span
                                className={`text-[11px] font-bold px-1.5 py-0.5 rounded font-mono ${
                                  isCritical ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                Risk {e.riskScore ?? 85}/100
                              </span>
                            </div>

                            <div className="text-xs font-bold text-slate-800 mb-0.5">
                              {e.patientName || e.patientUid || 'Emergency Patient'}
                            </div>

                            <div className="text-[11px] text-slate-600 truncate mb-2">
                              <strong>Symptoms:</strong> {e.symptoms || 'Acute distress / Cardiac risk detected'}
                            </div>

                            <div className="flex flex-wrap gap-1.5 mb-2">
                              {e.heartRate && (
                                <span className="text-[10px] font-semibold bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-mono">
                                  HR {e.heartRate} bpm
                                </span>
                              )}
                              {e.oxygenLevel && (
                                <span className="text-[10px] font-semibold bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded font-mono">
                                  {e.oxygenLevel}% SpO2
                                </span>
                              )}
                              {e.bloodPressure && (
                                <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-mono">
                                  BP {e.bloodPressure}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-dashed border-slate-200">
                              <span className="truncate max-w-[140px]" title={e.hospital?.name || 'Assigned Hospital'}>
                                {e.hospital?.name || (e.hospitalId ? `Hospital #${e.hospitalId}` : 'Assigning...')}
                              </span>
                              <StatusBadge status={e.status} size="sm" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* RIGHT PANE: Selected Incident Command & Live Telemetry Console */}
                <div className="lg:col-span-8 space-y-4">
                  {!selectedEmergency ? (
                    <div className={`${CARD_CLS} py-16 px-6 text-center text-slate-500`}>
                      <Radio className="w-10 h-10 text-teal-600 mx-auto mb-3" />
                      <h3 className="text-base font-bold text-slate-800">No Incident Selected</h3>
                      <p className="text-xs max-w-sm mx-auto mt-1.5 text-slate-600">
                        Select any emergency incident from the active queue to view live GPS dispatch telemetry, patient vitals, hospital triage status, and execute administrative actions.
                      </p>
                    </div>
                  ) : (() => {
                    const e = selectedEmergency;
                    const liveAmb = ambulanceLocationsMap[e.id] || (e.ambulanceId ? ambulanceLocationsMap[e.ambulanceId] : null);
                    const ambCoords = liveAmb?.latitude && liveAmb?.longitude
                      ? [liveAmb.latitude, liveAmb.longitude]
                      : ambulanceLocation?.latitude && ambulanceLocation?.longitude
                      ? [ambulanceLocation.latitude, ambulanceLocation.longitude]
                      : e.ambulance?.latitude && e.ambulance?.longitude
                      ? [e.ambulance.latitude, e.ambulance.longitude]
                      : null;
                    const ambStatus = liveAmb?.status || ambulanceLocation?.status || e.ambulance?.status || e.ambulanceStatus || e.status;
                    const ambUnitId = liveAmb?.unitId || e.ambulance?.unitId || (e.ambulanceId ? `AMB-${e.ambulanceId}` : 'Awaiting Dispatch');
                    const driverName = e.ambulance?.driver?.fullName || e.ambulance?.driverName || 'Emergency Driver';

                    return (
                      <>
                        {/* Incident Header & Executive Action Controls */}
                        <div className={`${CARD_CLS} p-4 space-y-3`}>
                          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <AlertTriangle className="w-5 h-5 text-red-600" />
                                <h2 className="font-display text-lg font-bold text-slate-900">
                                  Incident Command: SOS-{e.id}
                                </h2>
                                <StatusBadge status={e.severity} size="sm" />
                                <StatusBadge status={e.status} size="sm" />
                              </div>
                              <div className="text-xs text-slate-600">
                                Patient: <strong className="text-slate-900">{e.patientName || e.patientUid}</strong> ({e.patientUid}) • Reported:{' '}
                                <strong>{e.createdAt ? new Date(e.createdAt).toLocaleString() : 'Just now'}</strong>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={emergencyActionLoading !== null}
                                onClick={() => handleResolveEmergency(e.id)}
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {emergencyActionLoading === 'resolve' ? 'Resolving...' : '✓ Resolve Incident'}
                              </button>

                              <button
                                type="button"
                                disabled={emergencyActionLoading !== null}
                                onClick={() => {
                                  setEmergencyToCancel(e);
                                  setIsCancelEmergencyConfirmOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {emergencyActionLoading === 'cancel' ? 'Cancelling...' : '✕ Cancel Incident'}
                              </button>

                              {['PENDING_HOSPITAL_ACCEPTANCE', 'HOSPITAL_ASSIGNED', 'NEXT_HOSPITAL_REQUESTED', 'DETECTED'].includes(String(e.status || '').toUpperCase()) && (
                                <>
                                  <button
                                    type="button"
                                    disabled={emergencyActionLoading !== null}
                                    onClick={() => handleBackupAcceptIncident(e.id)}
                                    title="Backup override if automatic acceptance did not complete"
                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {emergencyActionLoading === 'accept' ? 'Accepting...' : 'Accept Incident (Backup)'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={emergencyActionLoading !== null}
                                    onClick={() => handleBackupRejectIncident(e.id)}
                                    title="Backup override to reject and re-route to next hospital"
                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {emergencyActionLoading === 'reject' ? 'Rejecting...' : 'Reject Incident (Backup)'}
                                  </button>
                                </>
                              )}

                              {(!e.ambulanceId && !e.ambulance?.unitId) && (
                                <button
                                  type="button"
                                  disabled={emergencyActionLoading !== null}
                                  onClick={() => handleDispatchAmbulance(e.id)}
                                  title="Backup option if no ambulance was automatically dispatched"
                                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {emergencyActionLoading === 'dispatch' ? 'Dispatching...' : 'Dispatch Ambulance (Backup)'}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setIsHospitalOverrideModalOpen(true)}
                                className={BTN_SECONDARY}
                              >
                                🏥 Hospital Details / Override
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-50/85 border border-rose-200 rounded-[18px] px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                              <div>
                                <div className="text-xs font-bold text-red-900">
                                  AI Risk Severity Assessment: {e.severity} ({e.riskScore ?? 88}/100)
                                </div>
                                <div className="text-[11px] text-red-800">
                                  Chief Complaint: {e.symptoms || 'Acute symptoms requiring emergency triage'}
                                </div>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 text-[11px] font-bold bg-red-600 text-white rounded">
                              PRIORITY 1
                            </span>
                          </div>
                        </div>

                        {/* Live Route & GPS Telemetry Panel */}
                        <div className={`${CARD_CLS} p-4`}>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-emerald-700" />
                              Live Incident GPS Tracking & Dispatch Routing
                            </h3>
                            <span className={`text-xs font-semibold ${ambCoords ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {ambCoords ? '● Real-Time GPS Active' : '● Vehicle Coordinates Simulated / Standby'}
                            </span>
                          </div>

                          <LiveTrackingMap
                            patientLocation={[e.patientLatitude || e.latitude || 12.9716, e.patientLongitude || e.longitude || 77.5946]}
                            hospitalLocation={
                              e.hospital?.latitude && e.hospital?.longitude
                                ? [e.hospital.latitude, e.hospital.longitude]
                                : e.hospitalLat && e.hospitalLng
                                ? [e.hospitalLat, e.hospitalLng]
                                : [12.976, 77.6]
                            }
                            ambulanceLocation={ambCoords}
                            ambulanceStatus={ambStatus}
                            ambulanceUnitId={ambUnitId}
                            driverName={driverName}
                            emergencyId={e.id}
                            emergency={e}
                            height="340px"
                          />
                        </div>

                        {/* Diagnostic & Telemetry Detail Grids */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Card 1: Patient Telemetry & Vitals */}
                          <div className={`${CARD_CLS} p-4`}>
                            <div className="flex items-center gap-2 mb-3">
                              <Heart className="w-4 h-4 text-red-600" />
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">Patient Telemetry & Vitals</h4>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="bg-slate-50 p-2.5 rounded-lg">
                                <div className="text-[10px] uppercase text-slate-500">Heart Rate</div>
                                <div className="text-sm font-bold font-mono text-red-600">
                                  {e.heartRate || 108} <span className="text-[10px] font-normal">bpm</span>
                                </div>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-lg">
                                <div className="text-[10px] uppercase text-slate-500">Blood Oxygen</div>
                                <div className="text-sm font-bold font-mono text-sky-600">
                                  {e.oxygenLevel || 91} <span className="text-[10px] font-normal">% SpO2</span>
                                </div>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-lg">
                                <div className="text-[10px] uppercase text-slate-500">Blood Pressure</div>
                                <div className="text-sm font-bold font-mono text-slate-800">{e.bloodPressure || '142/92'}</div>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-lg">
                                <div className="text-[10px] uppercase text-slate-500">Respiratory Rate</div>
                                <div className="text-sm font-bold font-mono text-slate-800">
                                  {e.respiratoryRate || 24} <span className="text-[10px] font-normal">rpm</span>
                                </div>
                              </div>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5">
                              <div><strong>Patient UID:</strong> <span className="font-mono">{e.patientUid || 'LKT01'}</span></div>
                              <div>
                                <strong>GPS Coords:</strong>{' '}
                                <span className="font-mono">
                                  {(e.patientLatitude || 12.9716)?.toFixed(4)}, {(e.patientLongitude || 77.5946)?.toFixed(4)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Card 2: Assigned Hospital & Doctor */}
                          <div className={`${CARD_CLS} p-4`}>
                            <div className="flex items-center gap-2 mb-3">
                              <Building2 className="w-4 h-4 text-emerald-700" />
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">Assigned Hospital & Clinical Unit</h4>
                            </div>
                            <div className="space-y-2.5 text-xs">
                              <div>
                                <div className="text-[10px] uppercase text-slate-500">Hospital Name</div>
                                <div className="font-bold text-slate-900">
                                  {e.hospital?.name || (e.hospitalId ? `Hospital #${e.hospitalId}` : 'Assigned Nearest ER')}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="bg-slate-50 p-2 rounded-lg">
                                  <div className="text-[10px] text-slate-500">Available Beds</div>
                                  <div className="font-bold font-mono">{e.hospital?.availableBeds ?? 14} / {e.hospital?.totalBeds ?? 100}</div>
                                </div>
                                <div className="bg-slate-50 p-2 rounded-lg">
                                  <div className="text-[10px] text-slate-500">Triage Status</div>
                                  <div className="font-bold text-emerald-600">ACCEPTED</div>
                                </div>
                              </div>
                              <div className="pt-2 border-t border-slate-100">
                                <div className="text-[10px] text-slate-500">Assigned Specialist Doctor</div>
                                <div className="font-semibold text-slate-900">{e.doctor?.name || (e.doctorId ? `Doctor #${e.doctorId}` : 'Emergency On-Call Physician')}</div>
                                <div className="text-[11px] text-slate-500">{e.doctor?.specialization || 'Cardiology / Acute Care'}</div>
                              </div>
                            </div>
                          </div>

                          {/* Card 3: Dispatched Ambulance & Driver */}
                          <div className={`${CARD_CLS} p-4`}>
                            <div className="flex items-center gap-2 mb-3">
                              <Ambulance className="w-4 h-4 text-amber-600" />
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">Ambulance Fleet Telemetry</h4>
                            </div>
                            <div className="space-y-2.5 text-xs">
                              <div>
                                <div className="text-[10px] uppercase text-slate-500">Dispatched Unit</div>
                                <div className="font-bold font-mono text-slate-900">{ambUnitId}</div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="bg-slate-50 p-2 rounded-lg">
                                  <div className="text-[10px] text-slate-500">Driver</div>
                                  <div className="font-semibold text-slate-900">{driverName}</div>
                                </div>
                                <div className="bg-slate-50 p-2 rounded-lg">
                                  <div className="text-[10px] text-slate-500">Status</div>
                                  <div className="mt-0.5"><StatusBadge status={ambStatus} size="sm" /></div>
                                </div>
                              </div>
                              <div className="pt-2 border-t border-slate-100">
                                <div className="text-[10px] text-slate-500">GPS Live Stream Coordinates</div>
                                <div className="font-mono text-[11px] text-slate-700">
                                  {ambCoords ? `${ambCoords[0]?.toFixed(4)}, ${ambCoords[1]?.toFixed(4)}` : 'Awaiting mobile device ping'}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Card 4: Event Audit Trail Timeline */}
                          <div className={`${CARD_CLS} p-4`}>
                            <div className="flex items-center gap-2 mb-3">
                              <Activity className="w-4 h-4 text-emerald-700" />
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">Incident Timeline & Audit Trail</h4>
                            </div>
                            <div className="max-h-44 overflow-y-auto space-y-2 text-[11px]">
                              {selectedEmergencyTimeline.length > 0 ? (
                                selectedEmergencyTimeline.map((item, idx) => (
                                  <div key={idx} className="flex gap-2 border-l-2 border-teal-600 pl-2.5">
                                    <div className="text-slate-500 font-mono min-w-[52px]">
                                      {item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                                    </div>
                                    <div>
                                      <strong className="text-slate-900">{item.event || item.status || 'STATUS_UPDATE'}</strong>
                                      {item.description && <div className="text-slate-600">{item.description}</div>}
                                      {item.actor && <div className="text-[10px] text-slate-400">By: {item.actor}</div>}
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <>
                                  <div className="flex gap-2 border-l-2 border-emerald-500 pl-2.5">
                                    <div className="text-slate-500 font-mono min-w-[52px]">
                                      {e.createdAt ? new Date(e.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '00:00'}
                                    </div>
                                    <div>
                                      <strong className="text-slate-900">EMERGENCY_DETECTED</strong>
                                      <div className="text-slate-600">Patient triggered SOS alert. AI triage score: {e.riskScore ?? 88}/100.</div>
                                    </div>
                                  </div>
                                  <div className="flex gap-2 border-l-2 border-teal-600 pl-2.5">
                                    <div className="text-slate-500 font-mono min-w-[52px]">
                                      {e.updatedAt ? new Date(e.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '00:01'}
                                    </div>
                                    <div>
                                      <strong className="text-slate-900">{e.status}</strong>
                                      <div className="text-slate-600">Current active status across synchronized dashboards.</div>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: ALL USERS DIRECTORY */}
          {activeTab === 'users' && (
            <div className={CARD_CLS}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">All User Accounts & Status Management</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Global user directory with instant status toggling (ACTIVE, SUSPENDED, DEACTIVATED)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  >
                    <option value="ALL">All Roles</option>
                    <option value="PATIENT">Patients</option>
                    <option value="FAMILY_MEMBER">Family Members</option>
                    <option value="DOCTOR">Doctors</option>
                    <option value="HOSPITAL_ADMIN">Hospital Admins</option>
                    <option value="AMBULANCE_DRIVER">Ambulance Drivers</option>
                    <option value="SYSTEM_ADMIN">System Admins</option>
                  </select>

                  <input
                    type="text"
                    placeholder="Search name or email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg w-52 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={TH_CLS}>UID</th>
                      <th className={TH_CLS}>Name</th>
                      <th className={TH_CLS}>Email</th>
                      <th className={TH_CLS}>Role</th>
                      <th className={TH_CLS}>Phone</th>
                      <th className={TH_CLS}>Association</th>
                      <th className={TH_CLS}>Status</th>
                      <th className={TH_CLS}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users
                      .filter((u) => userRoleFilter === 'ALL' || u.role === userRoleFilter)
                      .filter(
                        (u) =>
                          !searchTerm ||
                          u.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          u.email?.toLowerCase().includes(searchTerm.toLowerCase())
                      )
                      .map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className={`${TD_CLS} font-mono font-semibold`}>{u.uid}</td>
                          <td className={`${TD_CLS} font-semibold text-slate-900`}>{u.fullName || 'User'}</td>
                          <td className={TD_CLS}>{u.email}</td>
                          <td className={TD_CLS}><StatusBadge status={u.role} size="sm" /></td>
                          <td className={TD_CLS}>{u.phone || '—'}</td>
                          <td className={TD_CLS}>
                            {u.hospitalId ? `Hospital #${u.hospitalId}` : u.ambulanceId ? `Ambulance #${u.ambulanceId}` : 'Public User'}
                          </td>
                          <td className={TD_CLS}><StatusBadge status={u.status || 'ACTIVE'} size="sm" /></td>
                          <td className={TD_CLS}>
                            <AccountActionButtons
                              status={u.status}
                              onUpdate={(s) => handleUpdateUserStatus(u.id, s)}
                            />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 9: AUDIT LOGS / AUDIT TRAIL */}
          {activeTab === 'audit-logs' && (
            <div className={`${CARD_CLS} p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">System Administration Audit Logs</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Immutable persistent trail of privileged registrations, status transitions, and security events.
                  </p>
                </div>
                <button type="button" onClick={() => fetchAllData()} className={BTN_SECONDARY}>
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh Logs
                </button>
              </div>

              {auditLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-500">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <div className="font-bold text-slate-700">No audit logs recorded yet</div>
                  <p className="text-xs mt-1">Administrative actions will be automatically tracked and shown here.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className={TH_CLS}>Timestamp</th>
                        <th className={TH_CLS}>Admin</th>
                        <th className={TH_CLS}>Action</th>
                        <th className={TH_CLS}>Target</th>
                        <th className={TH_CLS}>Role</th>
                        <th className={TH_CLS}>Status Transition</th>
                        <th className={TH_CLS}>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className={`${TD_CLS} font-mono text-xs whitespace-nowrap`}>
                            <div>{log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'}</div>
                            <div className="text-[10px] text-slate-400">{log.timestamp ? new Date(log.timestamp).toLocaleDateString() : ''}</div>
                          </td>
                          <td className={TD_CLS}>
                            <div className="font-semibold text-slate-900">{log.adminName || log.adminUserId}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{log.adminUserId}</div>
                          </td>
                          <td className={TD_CLS}>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                log.action?.includes('DEACTIVATE')
                                  ? 'bg-red-100 text-red-700'
                                  : log.action?.includes('SUSPEND')
                                  ? 'bg-amber-100 text-amber-800'
                                  : log.action?.includes('REGISTER')
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {log.action}
                            </span>
                          </td>
                          <td className={TD_CLS}>
                            <div className="font-semibold text-slate-800">{log.targetName || `User #${log.targetUserId || '-'}`}</div>
                            {log.targetUserId && <div className="text-[11px] text-slate-500">ID: {log.targetUserId}</div>}
                          </td>
                          <td className={TD_CLS}><StatusBadge status={log.targetRole || 'USER'} size="sm" /></td>
                          <td className={`${TD_CLS} whitespace-nowrap`}>
                            {log.oldStatus && log.newStatus ? (
                              <span className="inline-flex items-center gap-1">
                                <StatusBadge status={log.oldStatus} size="sm" />
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                                <StatusBadge status={log.newStatus} size="sm" />
                              </span>
                            ) : log.newStatus ? (
                              <StatusBadge status={log.newStatus} size="sm" />
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className={`${TD_CLS} text-xs text-slate-600 max-w-xs`}>{log.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* MODALS */}
          {activeModal === 'register-doctor' && (
            <AdminModal title="Register Verified Doctor" onClose={() => setActiveModal(null)}>
              <form onSubmit={handleRegisterDoctor} className="space-y-4">
                <div>
                  <label className={LABEL_CLS}>Full Name</label>
                  <input
                    type="text"
                    required
                    className={INPUT_CLS}
                    placeholder="e.g. Dr. Ramesh Babu"
                    value={doctorForm.name}
                    onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Email Address (Login Username)</label>
                  <input
                    type="email"
                    required
                    className={INPUT_CLS}
                    placeholder="dr.ramesh@apollo.com"
                    value={doctorForm.email}
                    onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Contact Phone</label>
                  <input
                    type="tel"
                    required
                    className={INPUT_CLS}
                    placeholder="+91 9880123456"
                    value={doctorForm.phone}
                    onChange={(e) => setDoctorForm({ ...doctorForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Specialization</label>
                  <select
                    className={INPUT_CLS}
                    value={doctorForm.specialization}
                    onChange={(e) => setDoctorForm({ ...doctorForm, specialization: e.target.value })}
                  >
                    <option value="Cardiology">Cardiology</option>
                    <option value="Trauma Care">Trauma Care</option>
                    <option value="Neurology">Neurology</option>
                    <option value="Orthopedics">Orthopedics</option>
                    <option value="General Medicine">General Medicine</option>
                    <option value="Pediatrics">Pediatrics</option>
                    <option value="Emergency Medicine">Emergency Medicine</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Assigned Hospital</label>
                  <select
                    className={INPUT_CLS}
                    required
                    value={doctorForm.hospitalId}
                    onChange={(e) => setDoctorForm({ ...doctorForm, hospitalId: e.target.value })}
                  >
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                </div>

                <ZeroKnowledgeNotice message="As System Administrator, you do not need to set or know the physician's password. A cryptographically secure, single-use activation link will be generated automatically." />

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className={BTN_SECONDARY}>Cancel</button>
                  <button type="submit" className={BTN_PRIMARY}>✓ Register & Activate Doctor</button>
                </div>
              </form>
            </AdminModal>
          )}

          {activeModal === 'register-admin' && (
            <AdminModal title="Register Hospital Admin" onClose={() => setActiveModal(null)}>
              <form onSubmit={handleRegisterHospitalAdmin} className="space-y-4">
                <div>
                  <label className={LABEL_CLS}>Admin Full Name</label>
                  <input
                    type="text"
                    required
                    className={INPUT_CLS}
                    placeholder="e.g. Suresh Kumar"
                    value={adminForm.name}
                    onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Email Address (Login Username)</label>
                  <input
                    type="email"
                    required
                    className={INPUT_CLS}
                    placeholder="admin@manipal.com"
                    value={adminForm.email}
                    onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Phone</label>
                  <input
                    type="tel"
                    required
                    className={INPUT_CLS}
                    placeholder="+91 9880112233"
                    value={adminForm.phone}
                    onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Assigned Hospital</label>
                  <select
                    className={INPUT_CLS}
                    required
                    value={adminForm.hospitalId}
                    onChange={(e) => setAdminForm({ ...adminForm, hospitalId: e.target.value })}
                  >
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Security isolation: Hospital Admin will ONLY see emergencies belonging to this hospital.
                  </p>
                </div>

                <ZeroKnowledgeNotice message="Administrator credentials are zero-knowledge. A secure, expiring one-time link will be created for the admin to initialize their password." />

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className={BTN_SECONDARY}>Cancel</button>
                  <button type="submit" className={BTN_PRIMARY}>✓ Register Hospital Admin</button>
                </div>
              </form>
            </AdminModal>
          )}

          {activeModal === 'register-driver' && (
            <AdminModal title="Register Ambulance Driver" onClose={() => setActiveModal(null)}>
              <form onSubmit={handleRegisterDriver} className="space-y-4">
                <div>
                  <label className={LABEL_CLS}>Driver Full Name</label>
                  <input
                    type="text"
                    required
                    className={INPUT_CLS}
                    placeholder="e.g. Ramesh Singh"
                    value={driverForm.name}
                    onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Email Address (Login Username)</label>
                  <input
                    type="email"
                    required
                    className={INPUT_CLS}
                    placeholder="driver@vitalguard.com"
                    value={driverForm.email}
                    onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Phone</label>
                  <input
                    type="tel"
                    required
                    className={INPUT_CLS}
                    placeholder="+91 9880998877"
                    value={driverForm.phone}
                    onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Assigned Ambulance Unit</label>
                  <select
                    className={INPUT_CLS}
                    required
                    value={driverForm.ambulanceId}
                    onChange={(e) => setDriverForm({ ...driverForm, ambulanceId: e.target.value })}
                  >
                    {ambulances.map((a) => (
                      <option key={a.id} value={a.id}>{a.unitId} — {a.hospitalName || 'Base Depot'}</option>
                    ))}
                  </select>
                </div>

                <ZeroKnowledgeNotice message="Driver credentials are zero-knowledge. A secure, single-use activation link will be generated for the driver to establish their password." />

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className={BTN_SECONDARY}>Cancel</button>
                  <button type="submit" className={BTN_PRIMARY}>✓ Register Ambulance Driver</button>
                </div>
              </form>
            </AdminModal>
          )}

          {activeModal === 'add-hospital' && (
            <AdminModal title="Add Certified Hospital" onClose={() => setActiveModal(null)}>
              <form onSubmit={handleAddHospital} className="space-y-3.5">
                <div>
                  <label className={LABEL_CLS}>Hospital Name</label>
                  <input
                    type="text"
                    required
                    className={INPUT_CLS}
                    placeholder="e.g. Columbia Asia Hospital"
                    value={hospitalForm.name}
                    onChange={(e) => setHospitalForm({ ...hospitalForm, name: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Address</label>
                    <input
                      type="text"
                      className={INPUT_CLS}
                      placeholder="Hospital street address"
                      value={hospitalForm.address}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, address: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Contact Phone</label>
                    <input
                      type="tel"
                      className={INPUT_CLS}
                      placeholder="+91 80 1234 5678"
                      value={hospitalForm.phone}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Latitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      className={INPUT_CLS}
                      value={hospitalForm.lat}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, lat: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Longitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      className={INPUT_CLS}
                      value={hospitalForm.lng}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, lng: parseFloat(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Total Beds</label>
                    <input
                      type="number"
                      required
                      className={INPUT_CLS}
                      value={hospitalForm.totalBeds}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, totalBeds: parseInt(e.target.value, 10) })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Available Beds</label>
                    <input
                      type="number"
                      required
                      className={INPUT_CLS}
                      value={hospitalForm.availableBeds}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, availableBeds: parseInt(e.target.value, 10) })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Total ICU Beds</label>
                    <input
                      type="number"
                      className={INPUT_CLS}
                      value={hospitalForm.totalIcuBeds}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, totalIcuBeds: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Available ICU Beds</label>
                    <input
                      type="number"
                      className={INPUT_CLS}
                      value={hospitalForm.availableIcuBeds}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, availableIcuBeds: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Total Doctors</label>
                    <input
                      type="number"
                      required
                      className={INPUT_CLS}
                      value={hospitalForm.totalDoctors}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, totalDoctors: parseInt(e.target.value, 10) })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Rating</label>
                    <input
                      type="number"
                      step="0.1"
                      max="5"
                      min="1"
                      required
                      className={INPUT_CLS}
                      value={hospitalForm.rating}
                      onChange={(e) => setHospitalForm({ ...hospitalForm, rating: parseFloat(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className={BTN_SECONDARY}>Cancel</button>
                  <button type="submit" className={BTN_PRIMARY}>✓ Save Hospital</button>
                </div>
              </form>
            </AdminModal>
          )}

          {activeModal === 'add-ambulance' && (
            <AdminModal title="Register Ambulance Unit" onClose={() => setActiveModal(null)}>
              <form onSubmit={handleAddAmbulance} className="space-y-4">
                <div>
                  <label className={LABEL_CLS}>Ambulance Unit ID</label>
                  <input
                    type="text"
                    required
                    className={INPUT_CLS}
                    placeholder="e.g. AMB-10"
                    value={ambulanceForm.unitId}
                    onChange={(e) => setAmbulanceForm({ ...ambulanceForm, unitId: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Base Station / Hospital Affinity</label>
                  <select
                    className={INPUT_CLS}
                    value={ambulanceForm.hospitalName}
                    onChange={(e) => setAmbulanceForm({ ...ambulanceForm, hospitalName: e.target.value })}
                  >
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.name}>{h.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Station Latitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      className={INPUT_CLS}
                      value={ambulanceForm.latitude}
                      onChange={(e) => setAmbulanceForm({ ...ambulanceForm, latitude: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Station Longitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      className={INPUT_CLS}
                      value={ambulanceForm.longitude}
                      onChange={(e) => setAmbulanceForm({ ...ambulanceForm, longitude: parseFloat(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className={BTN_SECONDARY}>Cancel</button>
                  <button type="submit" className={BTN_PRIMARY}>✓ Add Ambulance Unit</button>
                </div>
              </form>
            </AdminModal>
          )}

          {activeModal === 'view-doctor' && modalItem && (
            <AdminModal title="Physician Profile Details" onClose={() => setActiveModal(null)}>
              <div className="space-y-2.5 text-sm text-slate-700">
                <div><strong>Name:</strong> {modalItem.name}</div>
                <div><strong>Email:</strong> {modalItem.email || 'doctor@vitaguard.com'}</div>
                <div><strong>Phone:</strong> {modalItem.phone || '9880123456'}</div>
                <div><strong>Specialization:</strong> {modalItem.specialization}</div>
                <div><strong>Hospital:</strong> {modalItem.hospitalName || `Hospital #${modalItem.hospitalId}`}</div>
                <div><strong>On Duty:</strong> {modalItem.onDuty ? 'Yes' : 'No'}</div>
                <div><strong>Available for SOS:</strong> {modalItem.availableForEmergency ? 'Yes' : 'No'}</div>
                <div className="flex items-center gap-2">
                  <strong>Status:</strong> <StatusBadge status={modalItem.status || 'ACTIVE'} size="sm" />
                </div>
              </div>
              <div className="flex justify-end mt-5">
                <button type="button" onClick={() => setActiveModal(null)} className={BTN_PRIMARY}>Close</button>
              </div>
            </AdminModal>
          )}

          {setupSuccessModal && (
            <AdminModal
              title="Privileged User Registered"
              subtitle="Account created with status PENDING password setup"
              onClose={() => setSetupSuccessModal(null)}
              maxWidth="max-w-xl"
            >
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm space-y-1">
                  <div><strong>User:</strong> {setupSuccessModal.name} ({setupSuccessModal.email})</div>
                  <div className="flex items-center gap-2">
                    <strong>Role:</strong> <StatusBadge status={setupSuccessModal.role} size="sm" />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>One-Time Password Setup Link (Expires in 24 Hours):</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={setupSuccessModal.setupUrl}
                      className={`${INPUT_CLS} font-mono text-xs bg-slate-50`}
                    />
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      onClick={() => {
                        navigator.clipboard?.writeText(setupSuccessModal.setupUrl);
                        showNotification('Setup link copied to clipboard!');
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Share this single-use link with the user. Once they set their password, their account will be activated.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" className={BTN_SECONDARY} onClick={() => setSetupSuccessModal(null)}>
                    Close
                  </button>
                  <a
                    href={setupSuccessModal.setupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={BTN_PRIMARY}
                  >
                    Open Setup Page <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </AdminModal>
          )}

          <CancelEmergencyModal
            isOpen={isCancelEmergencyConfirmOpen}
            emergency={emergencyToCancel}
            onClose={() => {
              if (emergencyActionLoading !== 'cancel') {
                setIsCancelEmergencyConfirmOpen(false);
                setEmergencyToCancel(null);
                setCancelEmergencyError(null);
              }
            }}
            onConfirm={handleConfirmCancelEmergency}
            isCancelling={emergencyActionLoading === 'cancel'}
            error={cancelEmergencyError}
          />

          {isHospitalOverrideModalOpen && selectedEmergency && (
            <AdminModal
              title="Hospital Triage & Facility Assignment"
              subtitle={`Incident: SOS-${selectedEmergency.id} • Patient: ${selectedEmergency.patientName || selectedEmergency.patientUid}`}
              onClose={() => setIsHospitalOverrideModalOpen(false)}
              maxWidth="max-w-xl"
            >
              <div className="space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                  <div className="text-[11px] uppercase font-bold text-emerald-800 mb-1">
                    CURRENTLY ASSIGNED RECEIVING HOSPITAL
                  </div>
                  <div className="text-base font-bold text-emerald-950">
                    {selectedEmergency.hospital?.name || (selectedEmergency.hospitalId ? `Hospital #${selectedEmergency.hospitalId}` : 'Assigned Emergency Facility')}
                  </div>
                  <div className="text-xs text-emerald-800 mt-1.5 flex flex-wrap gap-4">
                    <span>Available Beds: <strong>{selectedEmergency.hospital?.availableBeds ?? 14} / {selectedEmergency.hospital?.totalBeds ?? 100}</strong></span>
                    <span>Receiving Doctor: <strong>{selectedEmergency.doctor?.name || 'Emergency Team'}</strong></span>
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs text-blue-900 leading-relaxed space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-blue-950">
                    <Info className="w-4 h-4 text-blue-700" />
                    <span>Automated Clinical Triage & Architectural Contract</span>
                  </div>
                  <p>
                    VitalGuard's triage engine (<code>EmergencyWorkflowService</code>) allocates receiving facilities using AI risk severity, specialized ICU bed availability, and Haversine geospatial proximity.
                  </p>
                  <p>
                    <strong>Backend Contract Status:</strong> The existing REST API enforces triage immutability to prevent conflicting hospital transfers while response units are en route. Direct manual hospital reassignment would require endpoint <code>PATCH /api/admin/emergencies/{'{id}'}/hospital</code>, which is documented in the technical sync report.
                  </p>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-700 mb-2">
                    Registered Network Hospitals & Real-Time Capacity:
                  </div>
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {hospitals.map((h) => (
                      <div key={h.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                        <div>
                          <strong className="text-slate-900">{h.name}</strong>
                          <div className="text-[11px] text-slate-500">{h.address || 'Central City Healthcare Facility'}</div>
                        </div>
                        <div className="text-right">
                          <span className={`font-bold font-mono ${h.availableBeds > 10 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {h.availableBeds ?? 20} Beds Free
                          </span>
                          <div className="text-[10px] text-slate-400">★ {h.rating || 4.8} / 5.0</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setIsHospitalOverrideModalOpen(false)}
                    className={BTN_PRIMARY}
                  >
                    Done / Close
                  </button>
                </div>
              </div>
            </AdminModal>
          )}
      </div>
    </RoleShell>
  );
}

function AdminDashboardWithRouter(props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  return (
    <AdminDashboardInner
      {...props}
      navigate={navigate}
      location={location}
      searchParams={searchParams}
      setSearchParams={setSearchParams}
    />
  );
}

function AdminDashboardWithoutRouter(props) {
  const [params, setParamsState] = useState(
    () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  );
  const setSearchParams = (next) => {
    setParamsState(new URLSearchParams(next));
  };
  return (
    <AdminDashboardInner
      {...props}
      location={{ pathname: '/admin', search: '' }}
      searchParams={params}
      setSearchParams={setSearchParams}
    />
  );
}

export default function AdminDashboard(props) {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <AdminDashboardWithRouter {...props} />;
  }
  return <AdminDashboardWithoutRouter {...props} />;
}
