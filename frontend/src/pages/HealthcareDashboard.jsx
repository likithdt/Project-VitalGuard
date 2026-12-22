import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useInRouterContext } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  BedDouble,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  HeartPulse,
  MapPin,
  Navigation,
  Phone,
  Play,
  RefreshCw,
  Settings,
  ShieldAlert,
  Stethoscope,
  Thermometer,
  Truck,
  User,
  Wind,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API, { isActiveEmergency, useApiResource } from '../services/api';
import { useRealtimeRefresh, useAmbulanceLocationSender } from '../services/websocket';
import { calcHaversineDistance } from '../services/routing';
import RoleShell from '../components/RoleShell';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import EmergencyTimeline from '../components/EmergencyTimeline';
import EmergencyAlert from '../components/EmergencyAlert';
import LiveTrackingMap from '../components/LiveTrackingMap';
import EmergencyDetails from '../components/EmergencyDetails';
import DoctorAssessmentModal from '../components/DoctorAssessmentModal';
import { EmptyState } from '../components/StateComponents';

/**
 * HealthcareDashboard - Sections 6, 7, 8, 9, 10, 11, 12, 13
 * Unified command center for HOSPITAL_ADMIN, DOCTOR, AMBULANCE_DRIVER, and SYSTEM_ADMIN.
 */

const HealthcareDashboardInner = ({ searchParams, setSearchParams }) => {
  const { user, logout } = useAuth();
  const role = user?.role || 'HOSPITAL_ADMIN';

  const tabParam = typeof searchParams?.get === 'function' ? searchParams.get('tab') : searchParams?.tab;

  const getDefaultTabForRole = useCallback((r) => {
    if (r === 'DOCTOR') return 'cases';
    if (r === 'HOSPITAL_ADMIN') return 'queue';
    if (r === 'AMBULANCE_DRIVER') return 'requests';
    return 'hospitals';
  }, []);

  const activeTab = tabParam || getDefaultTabForRole(role);

  const switchTab = (tabKey) => {
    if (tabKey === getDefaultTabForRole(role)) {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tabKey });
    }
  };

  // Hospital, Doctor, Driver database states
  const [hospitals, setHospitals] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [selectedEmergencyId, setSelectedEmergencyId] = useState(null);
  const [selectedPatientUid, setSelectedPatientUid] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [isRequestsLoading, setIsRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState(null);
  const [currentJob, setCurrentJob] = useState(null);
  const [isDriverAvailable, setIsDriverAvailable] = useState(true);
  const [driverNotification, setDriverNotification] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isSimulatingGps, setIsSimulatingGps] = useState(false);
  const [routeTelemetry, setRouteTelemetry] = useState(null);
  const [thresholdsModalPatient, setThresholdsModalPatient] = useState(null);
  const [thresholdForm, setThresholdForm] = useState({
    minHr: '', maxHr: '', minSpo2: '', maxTemp: '',
    minSystolicBp: '', maxSystolicBp: '', maxGlucose: '',
    minRespiratoryRate: '', maxRespiratoryRate: ''
  });
  const [thresholdMsg, setThresholdMsg] = useState('');
  const [thresholdSaving, setThresholdSaving] = useState(false);
  const [handoffForm, setHandoffForm] = useState({ prehospitalVitals: '', interventions: '', handoverNotes: '' });
  const [handoffMsg, setHandoffMsg] = useState('');
  const [handoffSaving, setHandoffSaving] = useState(false);
  const gpsIntervalRef = useRef(null);

  const openThresholdsEditor = async (patientUid) => {
    if (!patientUid) return;
    setThresholdMsg('');
    setThresholdsModalPatient(patientUid);
    try {
      const res = await API.get(`/patients/${encodeURIComponent(patientUid)}/thresholds`);
      const t = res?.data || {};
      setThresholdForm({
        minHr: t.minHr ?? '',
        maxHr: t.maxHr ?? '',
        minSpo2: t.minSpo2 ?? '',
        maxTemp: t.maxTemp ?? '',
        minSystolicBp: t.minSystolicBp ?? '',
        maxSystolicBp: t.maxSystolicBp ?? '',
        maxGlucose: t.maxGlucose ?? '',
        minRespiratoryRate: t.minRespiratoryRate ?? '',
        maxRespiratoryRate: t.maxRespiratoryRate ?? '',
      });
    } catch {
      // keep blank defaults
    }
  };

  const savePatientThresholds = async (e) => {
    e.preventDefault();
    if (!thresholdsModalPatient) return;
    setThresholdSaving(true);
    setThresholdMsg('');
    try {
      const payload = {};
      Object.entries(thresholdForm).forEach(([k, v]) => {
        payload[k] = v === '' || v == null ? null : Number(v);
      });
      await API.put(`/patients/${encodeURIComponent(thresholdsModalPatient)}/thresholds`, payload);
      setThresholdMsg('Clinical thresholds saved.');
      setTimeout(() => setThresholdsModalPatient(null), 800);
    } catch (err) {
      setThresholdMsg(err?.response?.data?.error || 'Failed to save thresholds.');
    } finally {
      setThresholdSaving(false);
    }
  };

  const saveHandoffNotes = async (emergencyId, markHandedOver = false) => {
    if (!emergencyId) return;
    setHandoffSaving(true);
    setHandoffMsg('');
    try {
      await API.put(`/emergency/${emergencyId}/handoff`, {
        ...handoffForm,
        handedOver: markHandedOver,
      });
      setHandoffMsg(markHandedOver ? 'Patient handoff recorded.' : 'Prehospital notes updated.');
    } catch (err) {
      setHandoffMsg(err?.response?.data?.error || 'Unable to save handoff record.');
    } finally {
      setHandoffSaving(false);
    }
  };

  // Live GPS Telemetry Sender for Ambulance Driver (with test mock fallback)
  const defaultSender = () => ({
    isTracking: false,
    gpsStatus: 'IDLE',
    gpsError: null,
    lastGpsTimestamp: null,
    currentCoords: null,
    startTracking: () => { },
    stopTracking: () => { }
  });
  const senderHook = typeof useAmbulanceLocationSender === 'function' ? useAmbulanceLocationSender : defaultSender;
  const {
    isTracking,
    gpsStatus,
    gpsError,
    lastGpsTimestamp,
    currentCoords,
    startTracking,
    stopTracking
  } = senderHook();

  const handleDriverLogout = useCallback(() => {
    try {
      stopTracking?.();
      if (gpsIntervalRef.current) {
        clearInterval(gpsIntervalRef.current);
        gpsIntervalRef.current = null;
      }
      setIsSimulatingGps(false);
    } catch (e) {
      console.warn('Error during driver cleanup on logout:', e);
    }
    logout?.();
    if (typeof window !== 'undefined') {
      window.location.replace('/login');
    }
  }, [stopTracking, logout]);

  const toggleDriverAvailability = async () => {
    const prevVal = isDriverAvailable;
    const nextVal = !isDriverAvailable;
    setIsDriverAvailable(nextVal);
    try {
      await API.post('/ambulance/status', { status: nextVal ? 'AVAILABLE' : 'BUSY' });
    } catch (e) {
      setIsDriverAvailable(prevVal);
      console.warn('Failed to update driver availability on server:', e);
    }
  };

  // Doctor Assessment states
  const [pendingAssessments, setPendingAssessments] = useState([]);
  const [isAssessmentsLoading, setIsAssessmentsLoading] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);

  // Patient Details Modal states
  const [isPatientDetailsModalOpen, setIsPatientDetailsModalOpen] = useState(false);
  const [patientDetailsEmergencyId, setPatientDetailsEmergencyId] = useState(null);

  // Resolve Emergency Modal states
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [resolvingEmergencyId, setResolvingEmergencyId] = useState(null);
  const [isResolving, setIsResolving] = useState(false);
  const [resolveError, setResolveError] = useState(null);

  useEffect(() => {
    return () => {
      if (gpsIntervalRef.current) clearInterval(gpsIntervalRef.current);
    };
  }, []);

  // WebSocket real-time subscription
  const {
    connected: wsConnected,
    revision,
    refresh,
    ambulanceLocation,
    ambulanceLocationsMap = {}
  } = useRealtimeRefresh(user?.uid, selectedEmergencyId, selectedPatientUid, user);

  // Emergencies queue based on role
  const queueEndpoint = !user ? null :
    role === 'DOCTOR' ? '/doctor/emergencies' :
      role === 'HOSPITAL_ADMIN' ? '/hospital/emergencies' :
        role === 'AMBULANCE_DRIVER' ? '/emergency/active' :
          '/emergency/active';
  const { data: queue } = useApiResource(queueEndpoint, revision);
  const emergencies = Array.isArray(queue) ? queue : [];
  const activeEmergencies = emergencies.filter(isActiveEmergency);
  const selectedEmergency = emergencies.find(e => e.id === selectedEmergencyId) || null;

  const setSelectedEmergency = (emergency) => {
    setSelectedEmergencyId(emergency?.id ?? null);
    setSelectedPatientUid(emergency?.patientUid ?? null);
  };


  // Store role-specific IDs in localStorage for WebSocket channels
  useEffect(() => {
    if (user) {
      localStorage.setItem('userRole', role || '');
      if (role === 'HOSPITAL_ADMIN' && user.hospitalId) {
        localStorage.setItem('hospitalId', user.hospitalId.toString());
      } else if (role === 'DOCTOR') {
        const docId = user.doctorId || user.id;
        if (docId) localStorage.setItem('doctorId', docId.toString());
      } else if (role === 'AMBULANCE_DRIVER') {
        if (user.ambulanceId) localStorage.setItem('ambulanceId', user.ambulanceId.toString());
        if (user.id) localStorage.setItem('userId', user.id.toString());
      }
    }
  }, [user, role]);

  const loadHospitals = async () => {
    try {
      const res = await API.get('/hospital');
      setHospitals(res.data);
      if (res.data.length > 0) setSelectedHospital(res.data[0]);
    } catch {
      setHospitals([]);
    }
  };

  const loadHospitalDetails = async (hospitalName) => {
    try {
      const res = await API.get(`/hospital/departments/${encodeURIComponent(hospitalName)}`);
      setDepartments(res.data.departments || []);
    } catch {
      setDepartments([]);
    }
  };

  const loadDoctors = async () => {
    try {
      const res = await API.get('/emergencies/doctors/available');
      setDoctors(res.data);
    } catch {
      setDoctors([]);
    }
  };

  const loadAmbulances = async () => {
    try {
      const res = await API.get('/emergencies/ambulances/nearby?lat=12.9716&lng=77.5946');
      setAmbulances(res.data);
    } catch {
      setAmbulances([]);
    }
  };

  const loadDriverData = useCallback(async () => {
    setIsRequestsLoading(true);
    setRequestsError(null);
    try {
      const jobRes = await API.get('/ambulance/current-job');
      if (jobRes.data && jobRes.data.ambulance) {
        setCurrentJob(jobRes.data);
        setIsDriverAvailable(jobRes.data.ambulance.status !== 'BUSY' && jobRes.data.ambulance.status !== 'OFFLINE');
      } else {
        setCurrentJob(null);
      }
      const reqRes = await API.get('/ambulance/pending-requests');
      setPendingRequests(Array.isArray(reqRes.data) ? reqRes.data : []);
    } catch (err) {
      setRequestsError(err.response?.data?.error || 'Failed to load incoming ambulance requests');
    } finally {
      setIsRequestsLoading(false);
    }
  }, []);

  const loadPendingAssessments = useCallback(async () => {
    if (role !== 'DOCTOR') return;
    setIsAssessmentsLoading(true);
    try {
      const res = await API.get('/doctor/assessment/pending');
      setPendingAssessments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load pending assessments:', err);
      setPendingAssessments([]);
    } finally {
      setIsAssessmentsLoading(false);
    }
  }, [role]);

  useEffect(() => {
    if (user) {
      loadHospitals();
      loadDoctors();
      loadAmbulances();
      if (role === 'AMBULANCE_DRIVER') {
        loadDriverData();
      }
      if (role === 'DOCTOR') {
        loadPendingAssessments();
      }
    }
  }, [user, role, loadDriverData, loadPendingAssessments]);

  useEffect(() => {
    if (selectedHospital) {
      loadHospitalDetails(selectedHospital.name);
    }
  }, [selectedHospital]);

  useEffect(() => {
    if (role === 'AMBULANCE_DRIVER') {
      loadDriverData();
    }
  }, [revision, role, loadDriverData]);

  // Actions
  const acceptCase = async (id) => {
    try {
      const res = await API.post(`/emergency/${id}/accept`);
      refresh();
      setSelectedEmergency(res.data);
      if (selectedHospital) loadHospitalDetails(selectedHospital.name);
    } catch (err) {
      alert('Failed to accept emergency: ' + (err.response?.data?.error || err.message));
    }
  };

  const rejectCase = async (id, reason) => {
    try {
      await API.post(`/emergency/${id}/reject`, { reason: reason || 'Hospital at capacity / unavailable' });
      showNotification('Emergency rejected. Re-routed to next suitable hospital.');
      refresh();
      setSelectedEmergency(null);
      if (selectedHospital) loadHospitalDetails(selectedHospital.name);
    } catch (err) {
      alert('Failed to reject emergency: ' + (err.response?.data?.error || err.message));
    }
  };

  const openResolveModal = (id) => {
    setResolvingEmergencyId(id);
    setResolveError(null);
    setIsResolveModalOpen(true);
  };

  const confirmResolveCase = async () => {
    if (!resolvingEmergencyId) return;
    setIsResolving(true);
    setResolveError(null);
    try {
      try {
        await API.post(`/emergencies/${resolvingEmergencyId}/resolve`);
      } catch (firstErr) {
        await API.post(`/emergency/${resolvingEmergencyId}/resolve`);
      }
      setIsResolveModalOpen(false);
      setResolvingEmergencyId(null);
      setSelectedEmergency(null);
      refresh();
      loadAmbulances();
      if (selectedHospital) loadHospitalDetails(selectedHospital.name);
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to resolve emergency';
      setResolveError(msg);
    } finally {
      setIsResolving(false);
    }
  };

  const resolveCase = (id) => {
    openResolveModal(id);
  };

  const handleAmbulanceDecision = async (id, requiresAmbulance) => {
    try {
      const res = await API.post(`/emergencies/${id}/ambulance-decision`, { requiresAmbulance });
      setSelectedEmergency(prev => prev && prev.id === id ? { ...prev, ...res.data } : prev);
      refresh();
      loadAmbulances();
      if (selectedHospital) loadHospitalDetails(selectedHospital.name);
    } catch (err) {
      alert('Failed to update ambulance decision: ' + (err.response?.data?.error || err.message));
    }
  };

  const toggleDoctorDuty = async (doc, field) => {
    try {
      const updated = {
        id: doc.id,
        onDuty: field === 'onDuty' ? !doc.onDuty : doc.onDuty,
        availableForEmergency: field === 'availableForEmergency' ? !doc.availableForEmergency : doc.availableForEmergency
      };
      await API.post('/hospital/doctors/status', updated);
      loadDoctors();
    } catch {
      alert('Failed to update doctor status.');
    }
  };

  const updateBeds = async (dep, offset) => {
    try {
      const updated = {
        id: dep.id,
        available: dep.available,
        emergencyService: dep.emergencyService,
        acceptingPatients: dep.acceptingPatients,
        availableBeds: Math.max(0, dep.availableBeds + offset),
        availableDoctors: dep.availableDoctors
      };
      await API.post('/hospital/departments', updated);
      if (selectedHospital) loadHospitalDetails(selectedHospital.name);
    } catch {
      alert('Failed to update bed details.');
    }
  };

  const acceptDriverRequest = async (requestId) => {
    try {
      setActionLoadingId(requestId);
      await API.post(`/ambulance/requests/${requestId}/accept`);
      setDriverNotification({
        type: 'success',
        message: 'Dispatch accepted! Live GPS navigation & ambulance telemetry tracking are now active.'
      });
      await loadDriverData();
      refresh();
    } catch (err) {
      setDriverNotification({
        type: 'error',
        message: 'Failed to accept dispatch: ' + (err.response?.data?.error || err.message)
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const declineDriverRequest = async (requestId) => {
    try {
      setActionLoadingId(requestId);
      await API.post(`/ambulance/requests/${requestId}/decline`);
      setDriverNotification({
        type: 'warning',
        message: 'Dispatch request declined. The dispatch system has automatically released this incident to locate and re-route to another available ambulance unit.'
      });
      await loadDriverData();
      refresh();
    } catch (err) {
      setDriverNotification({
        type: 'error',
        message: 'Failed to decline request: ' + (err.response?.data?.error || err.message)
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Driver active emergency selector
  const driverActiveEmergency = role === 'AMBULANCE_DRIVER'
    ? (currentJob?.emergency || activeEmergencies.find(e => (user?.ambulanceId && e.ambulanceId === user.ambulanceId)) || null)
    : null;

  // Auto-resume GPS tracking if driver has an active in-transit journey (e.g. across tab switches or page reload)
  useEffect(() => {
    if (role === 'AMBULANCE_DRIVER' && driverActiveEmergency) {
      const status = (currentJob?.ambulance?.status || driverActiveEmergency.status || '').toUpperCase();
      const inTransit = status !== 'ACCEPTED' && status !== 'DRIVER_ACCEPTED' && status !== 'REQUESTED' && status !== 'AVAILABLE' && status !== 'COMPLETED' && status !== 'RESOLVED' && status !== 'CANCELLED';
      if (inTransit && !isTracking) {
        startTracking(driverActiveEmergency.id);
      } else if (!inTransit && isTracking) {
        stopTracking();
      }
    }
  }, [role, driverActiveEmergency, currentJob?.ambulance?.status, isTracking, startTracking, stopTracking]);

  const handleStartJourney = async () => {
    try {
      setIsUpdatingStatus(true);
      const emergencyId = driverActiveEmergency?.id || null;
      const lat = currentCoords?.latitude || null;
      const lng = currentCoords?.longitude || null;
      await API.post('/ambulance/start-journey', { emergencyId, latitude: lat, longitude: lng });
      startTracking(emergencyId);
      setDriverNotification({
        type: 'success',
        message: '🚀 Journey started! Live GPS satellite tracking and turn-by-turn route navigation activated.'
      });
      await loadDriverData();
      refresh();
    } catch (err) {
      setDriverNotification({
        type: 'error',
        message: 'Failed to start journey: ' + (err.response?.data?.error || err.message)
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleCompleteJourney = async () => {
    try {
      setIsUpdatingStatus(true);
      await API.post('/ambulance/complete-journey');
      stopTracking();
      setDriverNotification({
        type: 'success',
        message: '🏁 Journey completed! Patient care safely transferred to hospital emergency department. Unit is now AVAILABLE.'
      });
      await loadDriverData();
      refresh();
    } catch (err) {
      setDriverNotification({
        type: 'error',
        message: 'Failed to complete journey: ' + (err.response?.data?.error || err.message)
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const updateAmbulanceStatus = async (status) => {
    if (status === 'COMPLETED') {
      return handleCompleteJourney();
    }
    if (status === 'EN_ROUTE_TO_PATIENT' || status === 'JOURNEY_STARTED') {
      return handleStartJourney();
    }
    try {
      setIsUpdatingStatus(true);
      const lat = currentCoords?.latitude || null;
      const lng = currentCoords?.longitude || null;
      await API.post('/ambulance/status', { status, latitude: lat, longitude: lng });
      setDriverNotification({
        type: 'success',
        message: `Ambulance unit progression updated: ${status.replace(/_/g, ' ')}`
      });
      await loadDriverData();
      refresh();
    } catch (err) {
      setDriverNotification({
        type: 'error',
        message: 'Failed to update ambulance status: ' + (err.response?.data?.error || err.message)
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const toggleGpsSimulation = (emergency) => {
    if (isSimulatingGps) {
      if (gpsIntervalRef.current) clearInterval(gpsIntervalRef.current);
      gpsIntervalRef.current = null;
      setIsSimulatingGps(false);
      setDriverNotification({ type: 'info', message: 'Live GPS route simulation paused.' });
      return;
    }

    const targetLat = emergency?.latitude || 12.9716;
    const targetLng = emergency?.longitude || 77.5946;

    setIsSimulatingGps(true);
    setDriverNotification({
      type: 'success',
      message: 'Live GPS coordinate simulation active. Streaming location updates along transit route every 2.5 seconds.'
    });

    let step = 0;
    const startLat = 12.9650;
    const startLng = 77.5850;

    gpsIntervalRef.current = setInterval(async () => {
      step += 1;
      const fraction = Math.min(1.0, step * 0.1);
      const curLat = Number((startLat + (targetLat - startLat) * fraction).toFixed(6));
      const curLng = Number((startLng + (targetLng - startLng) * fraction).toFixed(6));

      try {
        await API.post('/ambulance/location', { latitude: curLat, longitude: curLng });
        refresh();
      } catch {
        // ignore
      }

      if (fraction >= 1.0) {
        clearInterval(gpsIntervalRef.current);
        gpsIntervalRef.current = null;
        setIsSimulatingGps(false);
        setDriverNotification({
          type: 'success',
          message: 'Arrived at patient intercept point! GPS route simulation completed.'
        });
      }
    }, 2500);
  };

  // Assessment Actions
  const startAssessment = async (assessmentId) => {
    try {
      const res = await API.post(`/doctor/assessment/${assessmentId}/start`);
      if (res.data) {
        setSelectedAssessment(res.data);
      }
      await loadPendingAssessments();
      refresh();
      return res.data;
    } catch (err) {
      console.warn('Failed to start assessment:', err);
    }
  };

  const submitAssessment = async (assessmentId, formData) => {
    try {
      await API.post(`/doctor/assessment/${assessmentId}/submit`, formData);
      await loadPendingAssessments();
      refresh();
    } catch (err) {
      throw err;
    }
  };

  const openAssessment = async (assessment) => {
    if (!assessment) return;
    let currentAssessment = assessment;
    if (assessment.status === 'PENDING') {
      try {
        const res = await API.post(`/doctor/assessment/${assessment.id}/start`);
        if (res.data) currentAssessment = res.data;
      } catch (e) {
        console.warn('Could not auto-start assessment:', e);
      }
    }
    if (!currentAssessment.emergency) {
      const matchedEmergency = emergencies.find(e => e.id === currentAssessment.emergencyId) || selectedEmergency;
      if (matchedEmergency) {
        currentAssessment = { ...currentAssessment, emergency: matchedEmergency };
      }
    }
    setSelectedAssessment(currentAssessment);
    setIsAssessmentModalOpen(true);
  };

  const handleStartAssessmentForEmergency = async (emergency) => {
    if (!emergency) return;
    try {
      let existing = pendingAssessments.find(a => a.emergencyId === emergency.id);
      if (!existing) {
        try {
          const res = await API.get(`/doctor/assessment/emergency/${emergency.id}`);
          if (res.data) existing = res.data;
        } catch {
          try {
            const createRes = await API.post(`/doctor/assessment/emergency/${emergency.id}`);
            if (createRes.data) existing = createRes.data;
          } catch (createErr) {
            console.warn('Could not create assessment via endpoint:', createErr);
          }
        }
      }
      if (existing) {
        await openAssessment(existing);
      } else {
        const fallbackAssessment = {
          id: Date.now(),
          emergencyId: emergency.id,
          status: 'IN_PROGRESS',
          emergency: emergency
        };
        setSelectedAssessment(fallbackAssessment);
        setIsAssessmentModalOpen(true);
      }
    } catch (err) {
      console.error('Error starting assessment for emergency:', err);
      setSelectedAssessment({
        id: Date.now(),
        emergencyId: emergency.id,
        status: 'IN_PROGRESS',
        emergency: emergency
      });
      setIsAssessmentModalOpen(true);
    }
  };

  const closeAssessmentModal = () => {
    setIsAssessmentModalOpen(false);
    setSelectedAssessment(null);
  };

  const openPatientDetails = (emergencyId) => {
    if (!emergencyId) return;
    setPatientDetailsEmergencyId(emergencyId);
    setIsPatientDetailsModalOpen(true);
  };

  const closePatientDetailsModal = () => {
    setIsPatientDetailsModalOpen(false);
    setPatientDetailsEmergencyId(null);
  };

  // Also refresh assessments when WebSocket revision changes
  useEffect(() => {
    if (role === 'DOCTOR') {
      loadPendingAssessments();
    }
  }, [revision, role, loadPendingAssessments]);

  // ==========================================================================
  // 1. HOSPITAL ADMIN VIEW (Sections 6, 7, 8, 9)
  // ==========================================================================
  const renderHospitalAdminView = () => {
    const criticalEmergencies = emergencies.filter(e => e.severity === 'CRITICAL' && e.status !== 'RESOLVED');
    const incomingPending = emergencies.filter(e => e.status === 'HOSPITAL_ASSIGNED' || e.status === 'PENDING_HOSPITAL_ACCEPTANCE' || e.status === 'NEXT_HOSPITAL_REQUESTED');

    const totalBeds = selectedHospital?.totalBeds || 100;
    const availBeds = selectedHospital?.availableBeds ?? 12;
    const hospReadiness = Math.round((availBeds / Math.max(1, totalBeds)) * 100);
    const onDutyDocs = doctors.filter(d => d.onDuty && d.availableForEmergency).length;

    const totalDocs = Math.max(1, doctors.length);
    const totalDutyPct = Math.round((onDutyDocs / totalDocs) * 100);
    const occBeds = Math.max(0, totalBeds - availBeds);
    const occPct = Math.round((occBeds / Math.max(1, totalBeds)) * 100);

    return (
      <div className="space-y-6">
        {activeTab === 'queue' && (
          <>
            {/* Hospital Operations Masthead */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 px-1">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 mb-1">
                  ER Floor &amp; Capacity Control Board
                </p>
                <h2 className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-slate-900 leading-[1.08]">
                  Hospital Overview &amp; Emergency Queue
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {activeEmergencies.length === 0
                    ? `${selectedHospital?.name || 'Your facility'} is running smoother than a freshly waxed hallway.`
                    : `Live triage & bed choreography at ${selectedHospital?.name || 'your facility'} — keep bays & doctors moving.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchTab('resources')}
                className="px-5 py-2.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer self-start lg:self-auto"
              >
                Manage Resources →
              </button>
            </div>

            {/* 3-Card Live Capacity Matrix (Beds / Physicians / ER Intake) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Bed Capacity Bar Card */}
              <div className="rounded-[26px] bg-white/88 backdrop-blur-xl border border-white p-5 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bed Utilization</div>
                    <div className="font-display text-3xl font-medium tabular-nums text-slate-900 mt-1">
                      {availBeds} <span className="text-sm font-normal text-slate-400">/ {totalBeds} free</span>
                    </div>
                  </div>
                  <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <BedDouble className="w-5 h-5" />
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${hospReadiness < 20 ? 'bg-rose-500' : hospReadiness < 40 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.max(4, occPct)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>{occPct}% occupied</span>
                    <span className="font-semibold text-emerald-700">{hospReadiness}% ready</span>
                  </div>
                </div>
              </div>

              {/* Specialist Coverage Bar Card */}
              <div className="rounded-[26px] bg-white/88 backdrop-blur-xl border border-white p-5 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Doctor Coverage</div>
                    <div className="font-display text-3xl font-medium tabular-nums text-slate-900 mt-1">
                      {onDutyDocs} <span className="text-sm font-normal text-slate-400">ready for ER</span>
                    </div>
                  </div>
                  <span className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center">
                    <Stethoscope className="w-5 h-5" />
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all"
                      style={{ width: `${Math.max(6, totalDutyPct)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>{doctors.filter(d => d.onDuty).length} on duty</span>
                    <span className="font-semibold text-slate-700">{ambulances.length} Amb linked</span>
                  </div>
                </div>
              </div>

              {/* Live ER Intake Card */}
              <div
                className="rounded-[26px] p-5 text-white flex flex-col justify-between gap-4 shadow-[0_18px_40px_-22px_rgba(15,23,42,0.45)]"
                style={{
                  background: criticalEmergencies.length > 0
                    ? 'linear-gradient(135deg, #0B0E14 0%, #4C1D24 58%, #9F1239 100%)'
                    : 'linear-gradient(135deg, #0B0E14 0%, #1E293B 60%, #14532D 100%)'
                }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-white/60">Live ER Intake</div>
                    <div className="font-display text-3xl font-medium tabular-nums text-white mt-1">
                      {activeEmergencies.length} <span className="text-sm font-normal text-white/65">active</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold">
                    {wsConnected ? 'LIVE' : 'STANDBY'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/15 text-white/80">
                  <span>{criticalEmergencies.length} critical</span>
                  <span>{incomingPending.length} awaiting accept</span>
                </div>
              </div>
            </div>

            {incomingPending.map(alert => (
              <EmergencyAlert
                key={alert.id}
                emergency={alert}
                onView={(eq) => setSelectedEmergency(eq)}
                onAccept={acceptCase}
                onDecline={rejectCase}
                role="hospital"
              />
            ))}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
              {/* Queue List */}
              <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    <span>Prioritized SOS Queue</span>
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500">By Severity</span>
                </div>
                <div className="p-4 max-h-[600px] overflow-y-auto space-y-3">
                  {activeEmergencies.length === 0 ? (
                    <EmptyState title="No active emergency alerts" message="Queue standing by for triage events." />
                  ) : (
                    activeEmergencies.map(eq => {
                      const isSelected = selectedEmergency?.id === eq.id;
                      return (
                        <div
                          key={eq.id}
                          onClick={() => setSelectedEmergency(eq)}
                          className={`p-4 rounded-[20px] border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-emerald-400 bg-emerald-50/45 ring-2 ring-emerald-100'
                              : 'border-slate-100 bg-slate-50/70 hover:border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              SOS-{eq.id}
                            </span>
                            <StatusBadge status={eq.severity} size="sm" />
                          </div>
                          <div className="text-xs font-semibold text-slate-800">
                            {eq.patientName || eq.patientUid}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            Vitals: {eq.detectedVitals || 'HR 145 BPM, SpO2 82%'}
                          </div>
                          <div className="mt-2 pt-2 border-t border-dashed border-slate-200 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                            <span>Risk: <strong className="text-slate-800">{eq.riskScore || 0}/100</strong></span>
                            <span>
                              Ambulance:{' '}
                              <strong className={eq.ambulanceStatus && eq.ambulanceStatus !== 'STANDBY' ? 'text-emerald-700' : 'text-slate-700'}>
                                {eq.ambulanceStatus ? eq.ambulanceStatus.replace(/_/g, ' ') : (eq.requiresAmbulance === true ? 'Requested' : eq.requiresAmbulance === false ? 'Not required' : 'Pending Assessment')}
                              </strong>
                            </span>
                            <span>Dept: <strong className="text-slate-800">{eq.requiredDepartment || 'Trauma'}</strong></span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Emergency Details */}
              <div className="lg:col-span-2 bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
                {selectedEmergency ? (
                  <div>
                    <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-slate-900">
                            Incident SOS-{selectedEmergency.id}
                          </span>
                          <StatusBadge status={selectedEmergency.severity} size="sm" />
                        </div>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">
                          Received: {selectedEmergency.createdAt ? new Date(selectedEmergency.createdAt).toLocaleTimeString() : 'Recent'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(selectedEmergency.status === 'HOSPITAL_ASSIGNED' || selectedEmergency.status === 'PENDING_HOSPITAL_ACCEPTANCE' || selectedEmergency.status === 'NEXT_HOSPITAL_REQUESTED') ? (
                          <>
                            <button
                              type="button"
                              onClick={() => acceptCase(selectedEmergency.id)}
                              data-testid="accept-emergency-btn"
                              aria-label="Accept Emergency"
                              className="px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                            >
                              ✓ ACCEPT EMERGENCY
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectCase(selectedEmergency.id)}
                              data-testid="reject-emergency-btn"
                              aria-label="Reject Emergency"
                              className="px-4 py-1.5 rounded-full border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                            >
                              ✕ REJECT EMERGENCY
                            </button>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Emergency Accepted</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => resolveCase(selectedEmergency.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Resolved</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-5 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-[20px] bg-slate-50/80 border border-slate-100">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                            Patient Information
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {selectedEmergency.patientName || selectedEmergency.patientUid}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            Age: {selectedEmergency.patientAge || '42'} • Blood: {selectedEmergency.patientBloodGroup || 'O+'}
                          </p>
                          <p className="text-[11px] font-mono font-semibold text-rose-700 mt-1.5">
                            Vitals: {selectedEmergency.detectedVitals || 'HR 145 BPM, SpO2 82%'}
                          </p>
                        </div>

                        <div className="p-4 rounded-[20px] bg-slate-50/80 border border-slate-100">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                            Risk Analysis
                          </p>
                          <p className="font-mono text-2xl font-bold text-rose-700 tabular-nums">
                            {selectedEmergency.riskScore || 92} / 100
                          </p>
                          <div className="mt-1">
                            <StatusBadge status={selectedEmergency.severity || 'CRITICAL'} size="sm" />
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1.5">
                            Target Dept: <strong>{selectedEmergency.requiredDepartment || 'Cardiology'}</strong>
                          </p>
                        </div>

                        <div className="p-4 rounded-[20px] bg-slate-50/80 border border-slate-100">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                            Assigned Resources
                          </p>
                          <p className="text-xs font-bold text-emerald-700">
                            {selectedEmergency.doctorName ? `Dr. ${selectedEmergency.doctorName}` : 'Pending Physician'}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            Ambulance: <strong>{selectedEmergency.ambulanceUnitId || (selectedEmergency.requiresAmbulance ? 'REQUESTED' : 'NOT REQUIRED')}</strong>
                          </p>
                          <div className="mt-1.5">
                            <StatusBadge status={selectedEmergency.status} size="sm" />
                          </div>
                        </div>
                      </div>

                      {selectedEmergency.requiresAmbulance === true || ['AMBULANCE_REQUESTED', 'AMBULANCE_ACCEPTED', 'AMBULANCE_DISPATCHED', 'EN_ROUTE_TO_PATIENT', 'ARRIVED_AT_PATIENT', 'PATIENT_PICKED_UP', 'EN_ROUTE_TO_HOSPITAL', 'ARRIVED_AT_HOSPITAL'].includes(selectedEmergency.status) ? (
                        <div className="p-4 rounded-[20px] bg-emerald-50/75 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Ambulance className="w-5 h-5 text-emerald-700 shrink-0" />
                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                Ambulance Dispatched:{' '}
                                <span className="text-emerald-700 font-mono">
                                  {selectedEmergency.ambulanceUnitId || 'Seeking Available Driver'}
                                </span>
                              </p>
                              <p className="text-xs text-slate-600">
                                Status: <strong>{selectedEmergency.status?.replace(/_/g, ' ')}</strong> • Real-time GPS Telemetry Active
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAmbulanceDecision(selectedEmergency.id, false)}
                            className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            Cancel Ambulance Dispatch
                          </button>
                        </div>
                      ) : selectedEmergency.requiresAmbulance === false || selectedEmergency.status === 'AMBULANCE_NOT_REQUIRED' ? (
                        <div className="p-4 rounded-[20px] bg-slate-50/80 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Building2 className="w-5 h-5 text-slate-600 shrink-0" />
                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                Ambulance Not Required (Assessed by Medical Staff)
                              </p>
                              <p className="text-xs text-slate-600">
                                Patient condition managed on-site / Outpatient emergency.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAmbulanceDecision(selectedEmergency.id, true)}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <Ambulance className="w-3.5 h-3.5" />
                            <span>Upgrade: Dispatch Ambulance</span>
                          </button>
                        </div>
                      ) : (
                        <div className="p-4 rounded-[20px] bg-amber-50/75 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 mb-0.5">
                              <Stethoscope className="w-4 h-4 text-amber-700" />
                              <span className="text-xs font-bold text-slate-900">
                                Clinical Ambulance Decision Required
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                Awaiting Assessment
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              Evaluate patient vitals and triage severity. Decide if ambulance transport is required:
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleAmbulanceDecision(selectedEmergency.id, true)}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                            >
                              <Ambulance className="w-3.5 h-3.5" />
                              <span>Dispatch Ambulance (Required)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAmbulanceDecision(selectedEmergency.id, false)}
                              className="px-4 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              No Ambulance Needed
                            </button>
                          </div>
                        </div>
                      )}

                      {(selectedEmergency.requiresAmbulance !== false && (
                        selectedEmergency.ambulanceId ||
                        selectedEmergency.ambulanceUnitId ||
                        selectedEmergency.requiresAmbulance ||
                        ['AMBULANCE_REQUESTED', 'PENDING_DRIVER_ACCEPTANCE', 'AMBULANCE_ACCEPTED', 'DRIVER_ACCEPTED', 'AMBULANCE_DISPATCHED', 'EN_ROUTE_TO_PATIENT', 'ARRIVED_AT_PATIENT', 'PATIENT_PICKED_UP', 'PATIENT_ONBOARD', 'EN_ROUTE_TO_HOSPITAL', 'ARRIVED_AT_HOSPITAL'].includes(selectedEmergency.status)
                      )) && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="font-display text-sm font-bold text-slate-900">
                              Live Ambulance Tracking
                            </h4>
                            <span className="text-xs text-slate-500 font-medium">
                              Patient · Ambulance · Hospital
                            </span>
                          </div>
                          <LiveTrackingMap
                            emergencyId={selectedEmergency.id}
                            emergency={selectedEmergency}
                            patientLocation={[selectedEmergency.latitude, selectedEmergency.longitude]}
                            hospitalLocation={selectedEmergency.hospitalLat && selectedEmergency.hospitalLng ? [selectedEmergency.hospitalLat, selectedEmergency.hospitalLng] : [12.9716, 77.5946]}
                            ambulanceLocation={
                              (ambulanceLocationsMap && ambulanceLocationsMap[selectedEmergency.id])
                                ? [ambulanceLocationsMap[selectedEmergency.id].latitude, ambulanceLocationsMap[selectedEmergency.id].longitude]
                                : (ambulanceLocation ? [ambulanceLocation.latitude, ambulanceLocation.longitude] : [selectedEmergency.ambulanceLat || 12.9650, selectedEmergency.ambulanceLng || 77.5850])
                            }
                            ambulanceStatus={selectedEmergency.status}
                            ambulanceUnitId={selectedEmergency.ambulanceUnitId || 'Awaiting Dispatch'}
                            driverName={selectedEmergency.driverName}
                            hospitalName={selectedEmergency.hospitalName || 'Destination Hospital'}
                            hospitalAddress={selectedEmergency.hospitalAddress || 'Emergency Medical Center'}
                            pickupAddress={selectedEmergency.pickupAddress || 'Patient Incident Location'}
                            height="360px"
                          />
                        </div>
                      )}

                      <EmergencyDetails emergencyId={selectedEmergency.id} revision={revision} />
                    </div>
                  </div>
                ) : (
                  <div className="p-6">
                    <EmptyState
                      icon={<ShieldAlert className="w-5 h-5" />}
                      title="Select an Emergency from Queue"
                      message="Click on any SOS incident on the left queue to open clinical command details."
                    />
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {activeTab === 'resources' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-emerald-700" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Beds Capacity Allocation
                </h3>
              </div>
              <div className="p-5 divide-y divide-slate-100">
                {departments.map(dep => (
                  <div key={dep.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{dep.name} Unit</p>
                      <p className="text-xs text-slate-500 font-mono">
                        Capacity: <strong className="text-slate-900">{dep.availableBeds}</strong> / {dep.totalBeds} Available
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateBeds(dep, -1)}
                        className="w-8 h-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBeds(dep, 1)}
                        className="w-8 h-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-emerald-700" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Specialist Doctors on Duty
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                      <th className="py-3 px-4">Physician</th>
                      <th className="py-3 px-4">Specialty</th>
                      <th className="py-3 px-4">Duty</th>
                      <th className="py-3 px-4">Emergency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doctors.map(d => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-900">{d.name}</td>
                        <td className="py-3 px-4 text-slate-600">{d.specialization}</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleDoctorDuty(d, 'onDuty')}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                              d.onDuty
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {d.onDuty ? 'ON' : 'OFF'}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleDoctorDuty(d, 'availableForEmergency')}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                              d.availableForEmergency
                                ? 'bg-[#0B0E14] text-white'
                                : 'border border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {d.availableForEmergency ? 'FREE' : 'BUSY'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ==========================================================================
  // 2. DOCTOR DASHBOARD VIEW (Sections 10, 11)
  // ==========================================================================
  const renderDoctorView = () => {
    const assignedEmergencies = emergencies.filter(e =>
      e.status !== 'RESOLVED' && e.status !== 'COMPLETED' && e.status !== 'CANCELLED' && (
        (user?.doctorId && e.doctorId === user.doctorId) ||
        (user?.id && e.doctorId === user.id) ||
        (user?.fullName && e.doctorName === user.fullName) ||
        (!user?.doctorId && !user?.fullName)
      )
    );
    const activeDoctorIncident = (selectedEmergency && selectedEmergency.status !== 'RESOLVED' && selectedEmergency.status !== 'COMPLETED') ? selectedEmergency : (assignedEmergencies[0] || null);

    const critCount = assignedEmergencies.filter(e => e.severity === 'CRITICAL').length;
    const docReadiness = assignedEmergencies.length === 0 ? 100 : Math.max(15, 100 - assignedEmergencies.length * 18);

    return (
      <div className="space-y-5">
        {/* Clinical Shift Header + Horizontal Triage Strip */}
        <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-5 sm:p-6 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">
                Physician Emergency Portal
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-bold">
                ON DUTY
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-slate-900">
              Good morning, Dr. {user?.fullName?.split(' ')[0] || 'Specialist'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Today&apos;s Clinical Emergency Overview —{' '}
              {assignedEmergencies.length === 0 && pendingAssessments.length === 0
                ? 'Zero emergencies waiting. You may actually finish that coffee warm.'
                : `${assignedEmergencies.length} active case${assignedEmergencies.length === 1 ? '' : 's'} sorted by severity & risk.`}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-[20px] bg-slate-50/90 border border-slate-100 px-4 py-3 min-w-[116px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active</div>
              <div className={`font-display text-2xl font-medium tabular-nums mt-0.5 ${assignedEmergencies.length > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                {assignedEmergencies.length}
              </div>
              <div className="text-[10px] text-slate-500">Assigned cases</div>
            </div>
            <div className="rounded-[20px] bg-rose-50/75 border border-rose-100 px-4 py-3 min-w-[116px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-500">Critical</div>
              <div className="font-display text-2xl font-medium tabular-nums mt-0.5 text-rose-700">
                {critCount}
              </div>
              <div className="text-[10px] text-rose-600/80">Immediate triage</div>
            </div>
            <div className="rounded-[20px] bg-amber-50/80 border border-amber-200/80 px-4 py-3 min-w-[126px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Assessments</div>
              <div className="font-display text-2xl font-medium tabular-nums mt-0.5 text-amber-800">
                {pendingAssessments.length}
              </div>
              <div className="text-[10px] text-amber-700/80">
                {isAssessmentsLoading ? 'Loading...' : 'Awaiting review'}
              </div>
            </div>
          </div>
        </div>

        {pendingAssessments.length > 0 && (
          <div className="bg-amber-50/80 backdrop-blur-xl border border-amber-300/90 rounded-[26px] overflow-hidden shadow-[0_14px_32px_-22px_rgba(217,119,6,0.35)]">
            <div className="px-5 py-3.5 bg-amber-100/70 border-b border-amber-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-amber-800" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Pending Emergency Assessments
                </h3>
              </div>
              <span className="px-3 py-0.5 rounded-full bg-amber-600 text-white text-[11px] font-bold font-mono">
                {pendingAssessments.length} URGENT
              </span>
            </div>
            <div className="p-4 space-y-3">
              {pendingAssessments.map(assessment => {
                const emergency = assessment.emergency || {};
                const isCritical = emergency.severity === 'CRITICAL';
                return (
                  <div
                    key={assessment.id}
                    className={`p-4 rounded-[20px] border bg-white/90 ${
                      isCritical
                        ? 'border-rose-300'
                        : 'border-amber-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900 font-mono">
                          Assessment #{assessment.id} • Emergency SOS-{emergency.id}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Patient: <strong>{emergency.patientName || emergency.patientUid}</strong> • {emergency.requiredDepartment || 'Emergency'} Dept
                        </p>
                        <p className="text-xs font-mono font-semibold text-rose-700 mt-1">
                          {emergency.detectedVitals || 'Vitals telemetry pending'}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={emergency.severity} size="sm" />
                        <StatusBadge status={assessment.status} size="sm" />
                        <span className="text-[10px] font-mono text-slate-500">
                          Created: {assessment.createdAt ? new Date(assessment.createdAt).toLocaleTimeString() : 'Just now'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openAssessment(assessment)}
                        disabled={isAssessmentsLoading}
                        data-testid="pending-start-assessment-btn"
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>{assessment.status === 'PENDING' ? 'Start Assessment' : 'Continue Assessment'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openPatientDetails(emergency.id || assessment.emergencyId)}
                        data-testid="pending-view-patient-btn"
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Patient Details</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Assigned Emergencies List */}
          <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                <span>Assigned Emergencies</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {assignedEmergencies.length} cases
              </span>
            </div>
            <div className="p-4 space-y-3">
              {assignedEmergencies.length === 0 ? (
                <EmptyState title="No active cases assigned" message="Standby for incoming triage." />
              ) : (
                assignedEmergencies.map(eq => {
                  const isSelected = activeDoctorIncident?.id === eq.id;
                  return (
                    <div
                      key={eq.id}
                      onClick={() => setSelectedEmergency(eq)}
                      className={`p-4 rounded-[20px] border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-emerald-400 bg-emerald-50/45 ring-2 ring-emerald-100'
                          : 'border-slate-100 bg-slate-50/70 hover:border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">SOS-{eq.id}</span>
                        <StatusBadge status={eq.severity} size="sm" />
                      </div>
                      <div className="text-xs font-semibold text-slate-800 mt-1">
                        Patient: {eq.patientName || eq.patientUid}
                      </div>
                      <div className="text-[11px] font-mono text-red-700 mt-0.5">
                        {eq.detectedVitals || 'Vitals telemetry pending'}
                      </div>
                      <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                        <span>Risk: <strong className="text-slate-800">{eq.riskScore != null ? eq.riskScore : 'N/A'}/100</strong></span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPatientDetails(eq.id);
                          }}
                          data-testid="assigned-view-patient-btn"
                          className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
                        >
                          VIEW PATIENT
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Doctor Patient View */}
          <div className="lg:col-span-2 bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            {activeDoctorIncident ? (
              <div>
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Patient: {activeDoctorIncident.patientName || activeDoctorIncident.patientUid}
                      </h3>
                      <StatusBadge status={activeDoctorIncident.severity} size="sm" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                      <span>Risk Score: <strong className="text-slate-900 font-mono">{activeDoctorIncident.riskScore || 92}/100</strong></span>
                      <span>•</span>
                      <span>Status:</span>
                      <StatusBadge status={activeDoctorIncident.status} size="sm" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartAssessmentForEmergency(activeDoctorIncident)}
                      data-testid="active-start-assessment-btn"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Start Assessment</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openPatientDetails(activeDoctorIncident.id)}
                      data-testid="active-view-patient-btn"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Patient Details</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveCase(activeDoctorIncident.id)}
                      data-testid="active-resolve-emergency-btn"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>RESOLVE EMERGENCY</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-[20px] bg-rose-50/75 border border-rose-200/80 text-center">
                      <p className="text-[11px] font-bold text-rose-700 inline-flex items-center gap-1">
                        <HeartPulse className="w-3.5 h-3.5" />
                        <span>Heart Rate</span>
                      </p>
                      <p className="text-xl font-bold text-rose-700 font-mono tabular-nums mt-1">
                        {activeDoctorIncident.heartRate ?? activeDoctorIncident.currentVitals?.heartRate ?? 145} BPM
                      </p>
                      <p className="text-[10px] text-rose-600">Tachycardia Anomaly</p>
                    </div>

                    <div className="p-4 rounded-[20px] bg-sky-50/75 border border-sky-200/80 text-center">
                      <p className="text-[11px] font-bold text-sky-700 inline-flex items-center gap-1">
                        <Wind className="w-3.5 h-3.5" />
                        <span>SpO2</span>
                      </p>
                      <p className="text-xl font-bold text-sky-700 font-mono tabular-nums mt-1">
                        {activeDoctorIncident.spo2 ?? activeDoctorIncident.currentVitals?.spo2 ?? 82}%
                      </p>
                      <p className="text-[10px] text-sky-600">Severe Hypoxia</p>
                    </div>

                    <div className="p-4 rounded-[20px] bg-amber-50/75 border border-amber-200/80 text-center">
                      <p className="text-[11px] font-bold text-amber-700 inline-flex items-center gap-1">
                        <Thermometer className="w-3.5 h-3.5" />
                        <span>Temperature</span>
                      </p>
                      <p className="text-xl font-bold text-amber-700 font-mono tabular-nums mt-1">
                        {activeDoctorIncident.temperature ?? activeDoctorIncident.currentVitals?.temperature ?? 39.8}°C
                      </p>
                      <p className="text-[10px] text-amber-600">Hyperpyrexia</p>
                    </div>
                  </div>

                  {activeDoctorIncident.requiresAmbulance ? (
                    <div className="p-4 rounded-[20px] bg-emerald-50/75 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Ambulance className="w-5 h-5 text-emerald-700 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Ambulance Dispatched:{' '}
                            <span className="text-emerald-700 font-mono">
                              {activeDoctorIncident.ambulanceUnitId || 'Seeking Available Driver'}
                            </span>
                          </p>
                          <p className="text-xs text-slate-600">
                            Status: <strong>{activeDoctorIncident.status?.replace(/_/g, ' ')}</strong> • Real-time GPS Telemetry Active
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAmbulanceDecision(activeDoctorIncident.id, false)}
                        className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        Cancel Ambulance Dispatch
                      </button>
                    </div>
                  ) : activeDoctorIncident.requiresAmbulance === false || activeDoctorIncident.status === 'AMBULANCE_NOT_REQUIRED' ? (
                    <div className="p-4 rounded-[20px] bg-slate-50/80 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Building2 className="w-5 h-5 text-slate-600 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Ambulance Not Required (Assessed by Medical Staff)
                          </p>
                          <p className="text-xs text-slate-600">
                            Patient condition managed on-site / Outpatient emergency.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAmbulanceDecision(activeDoctorIncident.id, true)}
                        data-testid="ambulance-required-btn"
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <Ambulance className="w-3.5 h-3.5" />
                        <span>Upgrade: Dispatch Ambulance</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-[20px] bg-amber-50/75 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <Stethoscope className="w-4 h-4 text-amber-700" />
                          <span className="text-xs font-bold text-slate-900">
                            Clinical Ambulance Decision Required
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Awaiting Assessment
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Evaluate patient vitals and triage severity. Decide if ambulance transport is required:
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAmbulanceDecision(activeDoctorIncident.id, true)}
                          data-testid="ambulance-required-btn"
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          <Ambulance className="w-3.5 h-3.5" />
                          <span>Dispatch Ambulance (Required)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAmbulanceDecision(activeDoctorIncident.id, false)}
                          data-testid="ambulance-not-required-btn"
                          className="px-4 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          No Ambulance Needed
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-600">
                      Emergency Workflow Timeline
                    </h4>
                    <EmergencyTimeline
                      currentStatus={activeDoctorIncident.status}
                      compact={true}
                    />
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Live Ambulance Tracking
                    </h4>
                    <LiveTrackingMap
                      emergencyId={activeDoctorIncident.id}
                      emergency={activeDoctorIncident}
                      patientLocation={[activeDoctorIncident.latitude, activeDoctorIncident.longitude]}
                      hospitalLocation={activeDoctorIncident.hospitalLat && activeDoctorIncident.hospitalLng ? [activeDoctorIncident.hospitalLat, activeDoctorIncident.hospitalLng] : [12.9716, 77.5946]}
                      ambulanceLocation={
                        (ambulanceLocationsMap && ambulanceLocationsMap[activeDoctorIncident.id])
                          ? [ambulanceLocationsMap[activeDoctorIncident.id].latitude, ambulanceLocationsMap[activeDoctorIncident.id].longitude]
                          : (ambulanceLocation ? [ambulanceLocation.latitude, ambulanceLocation.longitude] : [activeDoctorIncident.ambulanceLat || 12.9650, activeDoctorIncident.ambulanceLng || 77.5850])
                      }
                      ambulanceStatus={activeDoctorIncident.status}
                      ambulanceUnitId={activeDoctorIncident.ambulanceUnitId || 'Awaiting Dispatch'}
                      driverName={activeDoctorIncident.driverName}
                      hospitalName={activeDoctorIncident.hospitalName || 'Destination Hospital'}
                      hospitalAddress={activeDoctorIncident.hospitalAddress || 'Emergency Medical Center'}
                      pickupAddress={activeDoctorIncident.pickupAddress || 'Patient Incident Location'}
                      height="340px"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => openThresholdsEditor(activeDoctorIncident.patientUid)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Configure Vital Thresholds ({activeDoctorIncident.patientUid})</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6">
                <EmptyState title="No active assigned cases" message="Select a case from the list on the left." />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // 3. AMBULANCE DRIVER VIEW (Sections 12, 13)
  // ==========================================================================
  const renderDriverView = () => {
    const activeEmergency = currentJob?.emergency || activeEmergencies.find(e => (user?.ambulanceId && e.ambulanceId === user.ambulanceId)) || null;
    const currentAmbulance = currentJob?.ambulance;
    const unitIdentifier = user?.ambulanceUnitId || currentAmbulance?.unitId || 'AMB-101';
    const currentStatus = currentAmbulance?.status || activeEmergency?.status || 'AVAILABLE';

    // 8-stage journey timeline definitions
    const stages8 = [
      { key: 'DRIVER_ACCEPTED', label: '1. Driver Accepted', shortLabel: 'Accepted', icon: '📋' },
      { key: 'JOURNEY_STARTED', label: '2. Journey Started', shortLabel: 'Started', icon: '🚀' },
      { key: 'EN_ROUTE_TO_PATIENT', label: '3. En Route to Patient', shortLabel: 'To Patient', icon: '🚑' },
      { key: 'ARRIVED_AT_PATIENT', label: '4. Arrived at Patient', shortLabel: 'At Patient', icon: '📍' },
      { key: 'PATIENT_ONBOARD', label: '5. Patient Onboard', shortLabel: 'Onboard', icon: '👤' },
      { key: 'EN_ROUTE_TO_HOSPITAL', label: '6. Travelling to Hospital', shortLabel: 'To Hospital', icon: '🏥' },
      { key: 'ARRIVED_AT_HOSPITAL', label: '7. Arrived at Hospital', shortLabel: 'At Hospital', icon: '✅' },
      { key: 'COMPLETED', label: '8. Completed', shortLabel: 'Completed', icon: '🏁' }
    ];

    const getStageIndex = (status) => {
      const s = (status || '').toUpperCase();
      if (s === 'REQUESTED' || s === 'ACCEPTED' || s === 'DRIVER_ACCEPTED') return 0;
      if (s === 'JOURNEY_STARTED') return 1;
      if (s === 'EN_ROUTE_TO_PATIENT') return 2;
      if (s === 'ARRIVED_AT_PATIENT' || s === 'ARRIVED_AT_PICKUP') return 3;
      if (s === 'PATIENT_ONBOARD' || s === 'PATIENT_PICKED_UP') return 4;
      if (s === 'EN_ROUTE_TO_HOSPITAL') return 5;
      if (s === 'ARRIVED_AT_HOSPITAL') return 6;
      if (s === 'COMPLETED' || s === 'RESOLVED') return 7;
      return 0;
    };
    const currentStageIdx = getStageIndex(currentStatus);

    // Sequence of progression stages
    const progressionStages = [
      { key: 'EN_ROUTE_TO_PATIENT', label: '🚑 Start Journey (En Route)', next: 'ARRIVED_AT_PATIENT' },
      { key: 'ARRIVED_AT_PATIENT', label: '📍 Arrived at Patient', next: 'PATIENT_PICKED_UP' },
      { key: 'PATIENT_PICKED_UP', label: '👤 Patient Picked Up', next: 'EN_ROUTE_TO_HOSPITAL' },
      { key: 'EN_ROUTE_TO_HOSPITAL', label: '🏥 En Route to Hospital', next: 'ARRIVED_AT_HOSPITAL' },
      { key: 'ARRIVED_AT_HOSPITAL', label: '✅ Arrived at Hospital', next: 'COMPLETED' },
      { key: 'COMPLETED', label: '🏁 Complete Dispatch', next: 'AVAILABLE' }
    ];

    const getNextAllowedStage = (status) => {
      const s = (status || '').toUpperCase();
      if (s === 'ACCEPTED' || s === 'DRIVER_ACCEPTED' || s === 'REQUESTED') return 'EN_ROUTE_TO_PATIENT';
      if (s === 'EN_ROUTE_TO_PATIENT' || s === 'JOURNEY_STARTED') return 'ARRIVED_AT_PATIENT';
      if (s === 'ARRIVED_AT_PATIENT' || s === 'ARRIVED_AT_PICKUP') return 'PATIENT_PICKED_UP';
      if (s === 'PATIENT_PICKED_UP' || s === 'PATIENT_ONBOARD') return 'EN_ROUTE_TO_HOSPITAL';
      if (s === 'EN_ROUTE_TO_HOSPITAL') return 'ARRIVED_AT_HOSPITAL';
      if (s === 'ARRIVED_AT_HOSPITAL') return 'COMPLETED';
      return null;
    };
    const nextAllowedStage = getNextAllowedStage(currentStatus);

    // Coordinate & Telemetry calculation
    const patLat = activeEmergency?.latitude || 12.9716;
    const patLng = activeEmergency?.longitude || 77.5946;
    const hospLat = activeEmergency?.hospitalLat || 12.9800;
    const hospLng = activeEmergency?.hospitalLng || 77.6000;
    const browserCoordsNearPatient = currentCoords?.latitude != null && currentCoords?.longitude != null
      && calcHaversineDistance(currentCoords.latitude, currentCoords.longitude, patLat, patLng) <= 10;
    const ambLat = (browserCoordsNearPatient ? currentCoords.latitude : null) || currentAmbulance?.latitude || 12.9680;
    const ambLng = (browserCoordsNearPatient ? currentCoords.longitude : null) || currentAmbulance?.longitude || 77.5980;

    const straightDistToPat = calcHaversineDistance(ambLat, ambLng, patLat, patLng);
    const straightDistPatToHosp = calcHaversineDistance(patLat, patLng, hospLat, hospLng);

    const estDistToPat = straightDistToPat ? Number((straightDistToPat * 1.35).toFixed(1)) : 1.3;
    const estEtaToPat = Math.max(1, Math.round((estDistToPat / 30) * 60));
    const estDistPatToHosp = straightDistPatToHosp ? Number((straightDistPatToHosp * 1.35).toFixed(1)) : 4.5;
    const estEtaPatToHosp = Math.max(1, Math.round((estDistPatToHosp / 30) * 60));

    const isHeadingToHospital = ['PATIENT_PICKED_UP', 'PATIENT_ONBOARD', 'EN_ROUTE_TO_HOSPITAL', 'ARRIVED_AT_HOSPITAL'].includes(String(currentStatus).toUpperCase());

    const displayDistToPat = routeTelemetry?.distanceToPatient ?? estDistToPat;
    const displayEtaToPat = routeTelemetry?.etaToPatient ?? estEtaToPat;
    const displayDistPatToHosp = routeTelemetry?.distancePatientToHospital ?? estDistPatToHosp;
    const displayEtaPatToHosp = routeTelemetry?.etaPatientToHospital ?? estEtaPatToHosp;

    const displayRemainingDist = routeTelemetry?.activeRemainingDistance ?? (isHeadingToHospital ? displayDistPatToHosp : displayDistToPat);
    const displayRemainingEta = routeTelemetry?.activeRemainingEta ?? (isHeadingToHospital ? displayEtaPatToHosp : displayEtaToPat);
    const displayTotalDist = routeTelemetry?.totalDistance ?? Number((estDistToPat + estDistPatToHosp).toFixed(1));
    const displayTotalEta = routeTelemetry?.totalEta ?? (estEtaToPat + estEtaPatToHosp);

    const isJourneyActive = currentStatus !== 'ACCEPTED' && currentStatus !== 'DRIVER_ACCEPTED' && currentStatus !== 'REQUESTED' && currentStatus !== 'AVAILABLE';

    const driverProgressPct = activeEmergency ? Math.round(((currentStageIdx + 1) / 8) * 100) : 100;

    return (
      <div className="max-w-7xl mx-auto space-y-5">
        {/* In-Cab Obsidian Cockpit HUD (unique road-mode layout for Driver) */}
        <div
          className="rounded-[30px] p-6 sm:p-7 text-white shadow-[0_24px_54px_-24px_rgba(11,14,20,0.65)] border border-white/10 space-y-5"
          style={{
            background: activeEmergency
              ? 'linear-gradient(125deg, #090C12 0%, #3B1321 56%, #881337 100%)'
              : 'linear-gradient(125deg, #090C12 0%, #111827 52%, #064E3B 100%)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center shrink-0">
                <Ambulance className="w-7 h-7 text-emerald-300" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Ambulance Command Console
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 font-mono text-[11px] font-bold text-emerald-200">
                    {unitIdentifier}
                  </span>
                  {activeEmergency && <StatusBadge status={currentStatus} size="sm" />}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/75 mt-1">
                  <span className="font-mono font-bold text-emerald-200">Ambulance ID: {unitIdentifier}</span>
                  <span>•</span>
                  <span>Driver: <strong className="text-white">{user?.fullName || 'Active Operator'}</strong></span>
                  {activeEmergency && (
                    <>
                      <span>•</span>
                      <span className="font-mono font-bold text-rose-200">Emergency ID: SOS-{activeEmergency.id}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleDriverAvailability}
              title="Toggle ambulance duty availability"
              className={`px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                isDriverAvailable
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-[0_10px_24px_-10px_rgba(52,211,153,0.65)]'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
              }`}
            >
              {isDriverAvailable ? '✓ ON DUTY / AVAILABLE' : 'BUSY / OUT OF SERVICE'}
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-white/12">
            <div className="rounded-[20px] bg-white/8 border border-white/12 p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">Status</div>
              <div className="font-display text-xl font-semibold text-white mt-1">
                {activeEmergency ? `Stage ${currentStageIdx + 1}/8` : 'STANDBY'}
              </div>
              <div className="text-[11px] text-white/60 mt-0.5 truncate">
                {activeEmergency ? currentStatus.replace(/_/g, ' ') : 'Resist the urge to test the siren.'}
              </div>
            </div>

            <div className="rounded-[20px] bg-white/8 border border-white/12 p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">Incoming Offers</div>
              <div className="font-display text-2xl font-medium tabular-nums text-white mt-1">{pendingRequests.length}</div>
              <div className="text-[11px] text-white/60 mt-0.5">
                {pendingRequests.length > 0 ? 'Tap Accept below' : 'Auto-dispatch armed'}
              </div>
            </div>

            <div className="rounded-[20px] bg-white/8 border border-white/12 p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">Distance</div>
              <div className="font-display text-2xl font-medium tabular-nums text-white mt-1">
                {activeEmergency ? `${displayRemainingDist} km` : '—'}
              </div>
              <div className="text-[11px] text-white/60 mt-0.5">
                {isHeadingToHospital ? 'To hospital bay' : 'To pickup pin'}
              </div>
            </div>

            <div className="rounded-[20px] bg-white/8 border border-white/12 p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">Estimated ETA</div>
              <div className="font-display text-2xl font-medium tabular-nums text-emerald-300 mt-1">
                {activeEmergency ? `${displayRemainingEta} min` : '—'}
              </div>
              <div className="text-[11px] text-white/60 mt-0.5 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${gpsStatus === 'ACTIVE' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span>
                  {gpsStatus === 'ACTIVE' ? 'LIVE GPS ACTIVE' :
                    gpsStatus === 'STALE' ? 'STALE GPS (>30s)' :
                      gpsStatus === 'CONNECTION_LOST' ? 'CONNECTION LOST' :
                        gpsStatus === 'DENIED' ? 'GPS DENIED' :
                          wsConnected ? 'BROKER CONNECTED' : 'RECONNECTING...'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Driver Notification Banner */}
        {driverNotification && (
          <div
            className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-xs font-semibold ${
              driverNotification.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : driverNotification.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{driverNotification.message}</span>
            <button
              type="button"
              onClick={() => setDriverNotification(null)}
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Incoming Ambulance Requests */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Ambulance className="w-4 h-4 text-red-600" />
              <h3 className="font-display text-sm font-bold text-red-800">
                Incoming Ambulance Requests
              </h3>
              {pendingRequests.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold font-mono">
                  {pendingRequests.length} PENDING
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={loadDriverData}
              disabled={isRequestsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {isRequestsLoading && pendingRequests.length === 0 && (
            <div className="p-6 text-center bg-white rounded-xl border border-slate-200 space-y-2">
              <div className="w-6 h-6 border-2 border-slate-200 border-t-teal-700 rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-600">
                Loading incoming ambulance requests...
              </p>
            </div>
          )}

          {requestsError && !isRequestsLoading && (
            <div className="p-4 bg-red-50 rounded-xl border border-red-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-red-800">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{requestsError}</span>
              </div>
              <button
                type="button"
                onClick={loadDriverData}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {!isRequestsLoading && !requestsError && pendingRequests.length === 0 && (
            <EmptyState
              icon={<Truck className="w-5 h-5" />}
              title="No incoming ambulance requests"
              message="All available ambulance units are currently on standby. Real-time emergency dispatches will appear here automatically."
            />
          )}

          {!isRequestsLoading && pendingRequests.length > 0 && pendingRequests.map(req => {
            const reqKey = req.requestId || req.id;
            const isLoading = actionLoadingId === req.id || actionLoadingId === req.requestId;
            return (
              <div
                key={reqKey}
                className="bg-white border-2 border-red-500 rounded-xl p-5 shadow-md space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-red-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    <span className="font-mono text-sm font-bold text-slate-900">
                      Emergency ID: SOS-{req.emergencyId || req.id} (Request #{req.requestId || req.id})
                    </span>
                    <StatusBadge status={req.severity || 'CRITICAL'} size="sm" />
                    {req.emergencyType && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold">
                        {req.emergencyType}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold font-mono">
                      TRIAGE RISK {req.riskScore != null ? req.riskScore : 90}/100
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {req.requestedAt ? new Date(req.requestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Just now'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Patient Information
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {req.patientName || 'Emergency Patient'}
                    </p>
                    <p className="text-slate-600 mt-0.5">
                      {req.patientAge ? `${req.patientAge} yrs • ` : ''}
                      Blood Group: <strong>{req.patientBloodGroup || 'O+'}</strong>
                    </p>
                    {req.patientPhone && (
                      <p className="text-emerald-700 font-mono mt-0.5">{req.patientPhone}</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Pickup Address
                    </p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {req.pickupAddress || req.patientAddress || 'Current GPS Telemetry'}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      Coordinates: {req.pickupLat?.toFixed(4)}, {req.pickupLng?.toFixed(4)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Destination Hospital
                    </p>
                    <p className="text-sm font-bold text-emerald-700 mt-0.5">
                      {req.destinationHospital || req.hospitalName || 'Pending Hospital Assignment'}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      Emergency Trauma &amp; Resuscitation Center
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Distance to Pickup
                    </p>
                    <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                      {req.distanceKm != null ? `${req.distanceKm} km` : (req.pickupToHospitalDistanceKm != null ? `${req.pickupToHospitalDistanceKm} km` : 'Unavailable')}
                    </p>
                    <p className="font-semibold text-emerald-700 font-mono mt-0.5">
                      {req.etaMinutes != null ? `~${req.etaMinutes} min response time` : (req.pickupToHospitalEtaMinutes != null ? `~${req.pickupToHospitalEtaMinutes} min response time` : 'ETA Unavailable')}
                    </p>
                  </div>
                </div>

                {(req.symptoms || req.symptomDescription) && (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      Reported Symptoms:
                    </span>
                    {(Array.isArray(req.symptoms) ? req.symptoms : [req.symptoms || req.symptomDescription]).map((s, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-semibold">
                        {s}
                      </span>
                    ))}
                    {req.symptomDescription && req.symptomDescription !== req.symptoms && (
                      <span className="text-slate-600">• {req.symptomDescription}</span>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-red-100 flex flex-wrap justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => declineDriverRequest(req.requestId || req.id)}
                    disabled={isLoading}
                    data-testid="reject-request-btn"
                    aria-label="Reject Request"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{isLoading ? 'Processing...' : 'Reject Request'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => acceptDriverRequest(req.requestId || req.id)}
                    disabled={isLoading}
                    data-testid="accept-request-btn"
                    aria-label="Accept Request"
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shadow-sm"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isLoading ? 'Accepting...' : 'Accept Request'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Emergency Response Console */}
        {activeEmergency ? (
          <div className="space-y-4">
            <div className="bg-white/90 backdrop-blur-xl border border-emerald-300 rounded-[26px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_14px_34px_-22px_rgba(16,185,129,0.35)]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Ambulance className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold text-slate-900">
                      ACTIVE EMERGENCY DISPATCH: SOS-{activeEmergency.id}
                    </span>
                    <StatusBadge status={activeEmergency.severity || 'CRITICAL'} size="sm" />
                    <StatusBadge status={currentStatus} size="sm" />
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Patient: <strong>{activeEmergency.patientName || activeEmergency.patientUid}</strong> • Destination:{' '}
                    <strong>{activeEmergency.hospitalName || activeEmergency.destinationHospital || 'City Emergency Dept'}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(!isJourneyActive || currentStatus === 'ACCEPTED' || currentStatus === 'DRIVER_ACCEPTED') && (
                  <button
                    type="button"
                    onClick={handleStartJourney}
                    disabled={isUpdatingStatus}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Live Transit</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleGpsSimulation(activeEmergency)}
                  title="Stream simulated movement coordinates along route"
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold cursor-pointer ${
                    isSimulatingGps
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{isSimulatingGps ? 'Pause GPS Stream' : 'Stream Simulated GPS'}</span>
                </button>
              </div>
            </div>

            {(!isJourneyActive || currentStatus === 'ACCEPTED' || currentStatus === 'DRIVER_ACCEPTED') && (
              <div className="bg-sky-50/85 backdrop-blur-xl border border-sky-200 rounded-[24px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-5 h-5 text-sky-700 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-sky-950">
                      Dispatch Accepted — Unit Ready for Deployment
                    </p>
                    <p className="text-xs text-sky-800">
                      Live GPS telemetry and route navigation activate when you click <strong>Start Journey</strong>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleStartJourney}
                  disabled={isUpdatingStatus}
                  className="px-5 py-2 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Start Journey Now
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
              {/* Left 2 Columns: Map, 8-Stage Timeline, Controls */}
              <div className="lg:col-span-2 space-y-4">
                <LiveTrackingMap
                  patientLocation={[activeEmergency.patientLatitude || activeEmergency.latitude || 12.9716, activeEmergency.patientLongitude || activeEmergency.longitude || 77.5946]}
                  hospitalLocation={activeEmergency.hospitalLat && activeEmergency.hospitalLng ? [activeEmergency.hospitalLat, activeEmergency.hospitalLng] : (activeEmergency.hospitalLatitude && activeEmergency.hospitalLongitude ? [activeEmergency.hospitalLatitude, activeEmergency.hospitalLongitude] : [12.9800, 77.6000])}
                  ambulanceLocation={currentCoords ? [currentCoords.latitude, currentCoords.longitude] : (ambulanceLocation ? [ambulanceLocation.latitude, ambulanceLocation.longitude] : (currentAmbulance?.latitude ? [currentAmbulance.latitude, currentAmbulance.longitude] : [12.9650, 77.5850]))}
                  ambulanceStatus={currentStatus}
                  ambulanceUnitId={unitIdentifier}
                  driverName={user?.fullName || 'Active Operator'}
                  hospitalName={activeEmergency.hospitalName || activeEmergency.destinationHospital || 'City General Hospital'}
                  hospitalAddress={activeEmergency.hospitalAddress || 'Emergency Trauma Center'}
                  pickupAddress={activeEmergency.pickupAddress || 'Patient Location'}
                  emergencyId={activeEmergency.id}
                  emergency={activeEmergency}
                  followAmbulance={false}
                  height="480px"
                  isTrackingActive={isJourneyActive}
                  isGpsStale={isJourneyActive && gpsStatus === 'STALE'}
                  isGpsDenied={gpsStatus === 'DENIED'}
                  isGpsUnavailable={gpsStatus === 'UNAVAILABLE'}
                  isGpsConnectionLost={gpsStatus === 'CONNECTION_LOST'}
                  gpsStatus={gpsStatus}
                  onRouteCalculated={(data) => setRouteTelemetry(data)}
                />

                {/* 8-Stage Journey Status Stepper */}
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <Clock className="w-4 h-4 text-emerald-700" />
                      <span>8-Stage Emergency Transit Timeline</span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 font-mono">
                      Stage {currentStageIdx + 1} of 8: {stages8[currentStageIdx]?.shortLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {stages8.map((stg, idx) => {
                      const isPast = idx < currentStageIdx;
                      const isCurrent = idx === currentStageIdx;
                      return (
                        <div key={stg.key} className="flex flex-col items-center text-center">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-1 ${
                              isPast
                                ? 'bg-emerald-600 text-white'
                                : isCurrent
                                ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {isPast ? '✓' : stg.icon}
                          </div>
                          <span
                            className={`text-[10px] truncate max-w-full ${
                              isCurrent
                                ? 'font-bold text-blue-700'
                                : isPast
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {stg.shortLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Progression Controls */}
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Dispatch Progression Controls
                      </p>
                      <p className="text-xs text-slate-700 mt-0.5">
                        Current Unit Stage: <strong className="text-emerald-700 font-mono">{currentStatus.replace(/_/g, ' ')}</strong>
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Transitions sync across all hospital &amp; guardian monitors
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {progressionStages.map((stage) => {
                      const isActive = currentStatus === stage.key;
                      const isNext = nextAllowedStage === stage.key;
                      const isDisabled = isUpdatingStatus || (!isActive && !isNext);
                      return (
                        <button
                          key={stage.key}
                          type="button"
                          onClick={() => updateAmbulanceStatus(stage.key)}
                          disabled={isDisabled}
                          className={`px-3 py-3 rounded-2xl text-xs transition-all ${
                            isActive
                              ? 'border-2 border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                              : isNext
                              ? 'border-2 border-[#0B0E14] bg-[#0B0E14] text-white font-bold cursor-pointer shadow-sm'
                              : 'border border-slate-100 bg-slate-50/70 text-slate-400 font-medium opacity-70 cursor-not-allowed'
                          }`}
                        >
                          {stage.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Side Info Panels */}
              <div className="space-y-4">
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] p-5 space-y-3 shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)]">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Navigation className="w-4 h-4 text-emerald-700" />
                      <span>Live Route Navigation Telemetry</span>
                    </h4>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      OSRM ROUTING
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-[18px] bg-slate-50/80 border border-slate-100">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        {isHeadingToHospital ? 'Distance to Hospital' : 'Distance to Patient'}
                      </p>
                      <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                        {displayRemainingDist != null ? `${displayRemainingDist} km` : 'Calculating...'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        Estimated Time (ETA)
                      </p>
                      <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                        {displayRemainingEta != null ? `~${displayRemainingEta} min` : 'Calculating...'}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 text-xs">
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500">Ambulance ➔ Patient:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {displayDistToPat} km (~{displayEtaToPat} min)
                      </span>
                    </div>
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500">Patient ➔ Hospital:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {displayDistPatToHosp} km (~{displayEtaPatToHosp} min)
                      </span>
                    </div>
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-600 font-semibold">Total Journey Distance:</span>
                      <span className="font-mono font-bold text-blue-700">{displayTotalDist} km</span>
                    </div>
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-600 font-semibold">Total Journey ETA:</span>
                      <span className="font-mono font-bold text-emerald-700">~{displayTotalEta} min</span>
                    </div>
                    <div className="pt-1.5 flex justify-between">
                      <span className="text-slate-500">Last GPS Telemetry Fix:</span>
                      <span className="font-mono text-[11px] font-semibold text-slate-700">
                        {lastGpsTimestamp ? lastGpsTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : (currentAmbulance?.latitude ? 'Live Satellite Link' : 'Waiting for GPS fix...')}
                      </span>
                    </div>
                  </div>

                  {gpsError && (
                    <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700">
                      ⚠️ {gpsError}
                    </div>
                  )}
                </div>

                {/* Patient Details Card */}
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] p-5 space-y-2.5 text-xs shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)]">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-red-600" />
                      <span>Emergency Patient Details</span>
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono">
                      TRIAGE RISK {activeEmergency.riskScore || 90}/100
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {activeEmergency.patientName || activeEmergency.patientUid || 'Emergency Patient'}
                  </p>
                  <p className="text-slate-600">
                    {activeEmergency.patientAge ? `${activeEmergency.patientAge} years old • ` : ''}
                    Blood Group: <strong>{activeEmergency.patientBloodGroup || 'O+'}</strong>
                  </p>
                  {activeEmergency.patientPhone && (
                    <p className="text-emerald-700 font-mono">
                      Emergency Contact: <strong>{activeEmergency.patientPhone}</strong>
                    </p>
                  )}
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Patient Pickup Location</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {activeEmergency.pickupAddress || 'Current GPS Telemetry'}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      GPS: {activeEmergency.latitude?.toFixed(4)}, {activeEmergency.longitude?.toFixed(4)}
                    </p>
                  </div>
                  {(activeEmergency.symptoms || activeEmergency.symptomDescription) && (
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Reported Emergency Signs</p>
                      <p className="font-semibold text-red-700 mt-0.5">
                        {activeEmergency.symptoms || activeEmergency.symptomDescription}
                      </p>
                    </div>
                  )}
                </div>

                {/* Destination Hospital Card */}
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] p-5 space-y-1.5 text-xs shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)]">
                  <h4 className="font-display text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-700" />
                    <span>Destination Hospital</span>
                  </h4>
                  <p className="text-sm font-bold text-emerald-700">
                    {activeEmergency.hospitalName || activeEmergency.destinationHospital || 'City General Hospital'}
                  </p>
                  <p className="text-slate-600">Emergency Trauma &amp; Resuscitation Center</p>
                  <p className="text-slate-500">
                    {activeEmergency.hospitalAddress || 'City Emergency Trauma Center, Medical Ward'}
                  </p>
                  {activeEmergency.hospitalLat && (
                    <p className="text-[11px] font-mono text-slate-500">
                      Coordinates: {activeEmergency.hospitalLat?.toFixed(4)}, {activeEmergency.hospitalLng?.toFixed(4)}
                    </p>
                  )}
                </div>

                {/* Assigned Ambulance Unit Card */}
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] p-5 space-y-1.5 text-xs shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)]">
                  <h4 className="font-display text-xs font-bold text-slate-900 flex items-center gap-1.5 mb-2">
                    <Truck className="w-4 h-4 text-slate-600" />
                    <span>Assigned Ambulance Unit</span>
                  </h4>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Unit Identifier:</span>
                    <span className="font-mono font-bold text-slate-900">{unitIdentifier}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Driver / Operator:</span>
                    <span className="font-semibold text-slate-900">{user?.fullName || 'Active Operator'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Vehicle Class:</span>
                    <span className="text-slate-700">Type-D ACLS Life Support</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Duty Readiness:</span>
                    <span className="font-bold text-emerald-700">ACTIVE ON DUTY</span>
                  </div>
                </div>

                {/* Prehospital Handoff Notes */}
                <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] p-5 space-y-2.5 shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)]">
                  <h4 className="font-display text-xs font-bold text-slate-900">
                    Prehospital Handoff Notes
                  </h4>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Prehospital Vitals
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., HR 118, SpO2 92%, BP 145/90"
                      value={handoffForm.prehospitalVitals}
                      onChange={(e) => setHandoffForm((p) => ({ ...p, prehospitalVitals: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Interventions Administered
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., O2 4L/min nasal cannula, IV line"
                      value={handoffForm.interventions}
                      onChange={(e) => setHandoffForm((p) => ({ ...p, interventions: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Receiving Bay Handover Notes
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Clinical observations for ER receiving team..."
                      value={handoffForm.handoverNotes}
                      onChange={(e) => setHandoffForm((p) => ({ ...p, handoverNotes: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 bg-slate-50/70 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  {handoffMsg && (
                    <p className="text-[11px] font-bold text-emerald-700">{handoffMsg}</p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={handoffSaving}
                      onClick={() => saveHandoffNotes(activeEmergency.id, false)}
                      className="px-4 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Save Notes
                    </button>
                    <button
                      type="button"
                      disabled={handoffSaving}
                      onClick={() => saveHandoffNotes(activeEmergency.id, true)}
                      className="px-4 py-1.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      ✓ Log Hospital Handoff
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          pendingRequests.length === 0 && (
            <EmptyState
              icon={<Ambulance className="w-5 h-5" />}
              title="No Active Emergency Dispatches"
              message="Your ambulance unit is in active service and listening for emergency dispatch broadcasts on the network."
            />
          )
        )}
      </div>
    );
  };

  const renderAdminView = () => {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            System Administration Portal
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Hospital infrastructure, medical registry, and SOS audit logs
          </p>
        </div>

        {activeTab === 'hospitals' && (
          <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">Hospital Registry</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                    <th className="py-3 px-4">Hospital Name</th>
                    <th className="py-3 px-4">Coordinates</th>
                    <th className="py-3 px-4">Beds Capacity</th>
                    <th className="py-3 px-4">Active Specialists</th>
                    <th className="py-3 px-4">Emergency Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hospitals.map(h => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">{h.name}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{h.lat?.toFixed(4)}, {h.lng?.toFixed(4)}</td>
                      <td className="py-3 px-4 font-mono">{h.availableBeds} / {h.totalBeds} beds</td>
                      <td className="py-3 px-4 font-mono">{h.availableDoctors} / {h.totalDoctors} available</td>
                      <td className="py-3 px-4 font-bold text-amber-700">★ {h.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'doctors' && (
          <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">Specialist Directory</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Specialty</th>
                    <th className="py-3 px-4">Associated Hospital</th>
                    <th className="py-3 px-4">Duty Status</th>
                    <th className="py-3 px-4">Emergency Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doctors.map(d => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">{d.name}</td>
                      <td className="py-3 px-4 text-slate-600">{d.specialization}</td>
                      <td className="py-3 px-4 text-slate-600">Hospital {d.hospitalId}</td>
                      <td className="py-3 px-4"><StatusBadge status={d.onDuty ? 'ON' : 'OFF'} size="sm" /></td>
                      <td className="py-3 px-4"><StatusBadge status={d.availableForEmergency ? 'FREE' : 'BUSY'} size="sm" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'ambulances' && (
          <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">Fleet Units</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                    <th className="py-3 px-4">Unit ID</th>
                    <th className="py-3 px-4">GPS Coordinates</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Station</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ambulances.map(a => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{a.unitId}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{a.latitude?.toFixed(4)}, {a.longitude?.toFixed(4)}</td>
                      <td className="py-3 px-4"><StatusBadge status={a.status || 'AVAILABLE'} size="sm" /></td>
                      <td className="py-3 px-4 text-slate-700">{a.hospitalName || 'Base Depot'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">System SOS Logs</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                    <th className="py-3 px-4">SOS ID</th>
                    <th className="py-3 px-4">Patient UID</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {emergencies.map(e => (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">SOS-{e.id}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{e.patientUid}</td>
                      <td className="py-3 px-4"><StatusBadge status={e.severity} size="sm" /></td>
                      <td className="py-3 px-4 text-slate-700">{e.requiredDepartment || 'Trauma'}</td>
                      <td className="py-3 px-4"><StatusBadge status={e.status} size="sm" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  const roleTabs =
    role === 'DOCTOR'
      ? [{ key: 'cases', label: 'Doctor Cases', icon: Stethoscope, badge: pendingAssessments.length }]
      : role === 'HOSPITAL_ADMIN'
      ? [
          { key: 'queue', label: 'Command Center', icon: ShieldAlert, badge: activeEmergencies.length },
          { key: 'resources', label: 'Hospital Resources', icon: BedDouble },
        ]
      : role === 'AMBULANCE_DRIVER'
      ? [{ key: 'requests', label: 'Ambulance Console', icon: Ambulance, badge: pendingRequests.length }]
      : [
          { key: 'hospitals', label: 'Hospitals', icon: Building2 },
          { key: 'doctors', label: 'Doctors', icon: Stethoscope },
          { key: 'ambulances', label: 'Ambulances', icon: Ambulance },
          { key: 'logs', label: 'Logs', icon: Activity },
        ];

  const roleLabel =
    role === 'DOCTOR'
      ? 'Physician Portal'
      : role === 'AMBULANCE_DRIVER'
      ? 'EMS Dispatch Unit'
      : role === 'HOSPITAL_ADMIN'
      ? 'Hospital Command'
      : 'Healthcare Command';

  return (
    <RoleShell
      tabs={roleTabs}
      activeTab={activeTab}
      onSelectTab={switchTab}
      onLogout={handleDriverLogout}
      wsConnected={wsConnected}
      roleLabel={roleLabel}
    >
      {role === 'DOCTOR' && renderDoctorView()}
      {role === 'HOSPITAL_ADMIN' && renderHospitalAdminView()}
      {role === 'AMBULANCE_DRIVER' && renderDriverView()}
      {(role === 'ADMIN' || role === 'SYSTEM_ADMIN') && renderAdminView()}

      <DoctorAssessmentModal
        isOpen={isAssessmentModalOpen}
        onClose={closeAssessmentModal}
        assessment={selectedAssessment}
        emergency={selectedAssessment?.emergency || emergencies.find(e => e.id === selectedAssessment?.emergencyId) || selectedEmergency}
        onSubmit={submitAssessment}
        onStart={startAssessment}
        doctorId={user?.doctorId || user?.id}
      />

      {/* Patient Vital Thresholds Modal */}
      {thresholdsModalPatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setThresholdsModalPatient(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] max-w-lg w-full shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-display text-base font-bold text-slate-900">
                Custom Vital Thresholds — {thresholdsModalPatient}
              </h3>
              <button
                type="button"
                onClick={() => setThresholdsModalPatient(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={savePatientThresholds} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min HR (bpm)</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="48" value={thresholdForm.minHr} onChange={e => setThresholdForm(p => ({ ...p, minHr: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max HR (bpm)</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="120" value={thresholdForm.maxHr} onChange={e => setThresholdForm(p => ({ ...p, maxHr: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min SpO2 (%)</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="91" value={thresholdForm.minSpo2} onChange={e => setThresholdForm(p => ({ ...p, minSpo2: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Temp (°C)</label>
                  <input type="number" step="0.1" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="38.4" value={thresholdForm.maxTemp} onChange={e => setThresholdForm(p => ({ ...p, maxTemp: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min Systolic BP</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="90" value={thresholdForm.minSystolicBp} onChange={e => setThresholdForm(p => ({ ...p, minSystolicBp: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Systolic BP</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="150" value={thresholdForm.maxSystolicBp} onChange={e => setThresholdForm(p => ({ ...p, maxSystolicBp: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Glucose (mg/dL)</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="220" value={thresholdForm.maxGlucose} onChange={e => setThresholdForm(p => ({ ...p, maxGlucose: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Resp. Rate</label>
                  <input type="number" className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200" placeholder="24" value={thresholdForm.maxRespiratoryRate} onChange={e => setThresholdForm(p => ({ ...p, maxRespiratoryRate: e.target.value }))} />
                </div>
              </div>
              {thresholdMsg && <p className="text-xs font-bold text-emerald-700">{thresholdMsg}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setThresholdsModalPatient(null)}
                  className="px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={thresholdSaving}
                  className="px-5 py-2 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {thresholdSaving ? 'Saving...' : 'Save Thresholds'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Patient Details Modal */}
      {isPatientDetailsModalOpen && patientDetailsEmergencyId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={closePatientDetailsModal}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] max-w-4xl w-full max-h-[88vh] overflow-auto shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
              <h3 className="font-display text-base font-bold text-slate-900">
                Patient Clinical Profile - Emergency SOS-{patientDetailsEmergencyId}
              </h3>
              <button
                type="button"
                onClick={closePatientDetailsModal}
                data-testid="close-patient-details-btn"
                className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ✕ Close
              </button>
            </div>
            <div className="p-5">
              <EmergencyDetails emergencyId={patientDetailsEmergencyId} revision={revision} />
            </div>
          </div>
        </div>
      )}

      {/* Resolve Emergency Confirmation Modal */}
      {isResolveModalOpen && resolvingEmergencyId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => !isResolving && setIsResolveModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] max-w-lg w-full shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-emerald-900">
                  Resolve Emergency SOS-{resolvingEmergencyId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !isResolving && setIsResolveModalOpen(false)}
                disabled={isResolving}
                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Are you sure you want to mark this emergency as <strong>RESOLVED</strong>?
              </p>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                This clinical action will record the emergency as <strong>RESOLVED</strong> in MySQL, release assigned hospital beds and doctor duty capacity, finalize the workflow timeline, and notify the family and command center.
              </div>
              {resolveError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{resolveError}</span>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsResolveModalOpen(false)}
                disabled={isResolving}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmResolveCase}
                disabled={isResolving}
                data-testid="confirm-resolve-btn"
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isResolving ? 'Resolving...' : '✓ Confirm & Resolve Emergency'}
              </button>
            </div>
          </div>
        </div>
      )}
    </RoleShell>
  );
};

const HealthcareDashboardWithRouter = (props) => {
  const [searchParams, setSearchParams] = useSearchParams();
  return <HealthcareDashboardInner {...props} searchParams={searchParams} setSearchParams={setSearchParams} />;
};

const HealthcareDashboardWithoutRouter = (props) => {
  const [params, setParamsState] = useState(
    () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  );
  const setSearchParams = (next) => {
    setParamsState(new URLSearchParams(next));
  };
  return <HealthcareDashboardInner {...props} searchParams={params} setSearchParams={setSearchParams} />;
};

const HealthcareDashboard = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <HealthcareDashboardWithRouter {...props} />;
  }
  return <HealthcareDashboardWithoutRouter {...props} />;
};

export default HealthcareDashboard;
