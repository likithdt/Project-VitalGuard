import React, { useState, useEffect } from 'react';
import { useSearchParams, useInRouterContext, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
  Link2,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Unlink,
  User,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API, { displayDate, isActiveEmergency, useApiResource } from '../services/api';
import { isRecordFresh } from '../utils/telemetryTtl';
import { useRealtimeRefresh } from '../services/websocket';
import RoleShell from '../components/RoleShell';
import { ObsidianCommandDock } from '../components/RoleVisuals';
import {
  DarkAreaSparkline,
  HealthScoreOrb,
  HeartRateSparkline,
  Spo2PulseBars,
  TempScaleDots,
} from '../components/patient/PatientVisuals';
import EmergencyTimeline from '../components/EmergencyTimeline';
import StatusBadge from '../components/StatusBadge';
import LiveTrackingMap from '../components/LiveTrackingMap';
import UberJourneyStepper from '../components/UberJourneyStepper';
import ConfirmModal from '../components/ConfirmModal';
import { EmptyState, LoadingState } from '../components/StateComponents';

const getWorkflowAmbulanceStatus = (sos, tracking) => {
  if (!sos) return 'Standby';
  if (
    sos.requiresAmbulance === false ||
    sos.status === 'AMBULANCE_NOT_REQUIRED' ||
    sos.ambulanceDecision === 'NOT_REQUIRED'
  ) {
    return 'Not Required';
  }
  if (tracking?.status) return tracking.status.replace(/_/g, ' ');
  if (sos.ambulanceStatus) return sos.ambulanceStatus.replace(/_/g, ' ');
  switch (sos.status) {
    case 'CREATED':
    case 'SEARCHING_HOSPITAL':
    case 'DETECTED':
      return 'Searching Hospital';
    case 'HOSPITAL_ASSIGNED':
    case 'PENDING_HOSPITAL_ACCEPTANCE':
      return 'Awaiting Hospital Acceptance';
    case 'HOSPITAL_REJECTED':
      return 'Hospital Rejected - Re-routing';
    case 'NEXT_HOSPITAL_REQUESTED':
      return 'Contacting Next Hospital';
    case 'HOSPITAL_ACCEPTED':
      return 'Hospital Accepted - Doctor Assigned';
    case 'DOCTOR_ASSIGNED':
      return 'Doctor Assigned - Assessing Ambulance';
    case 'AMBULANCE_NOT_REQUIRED':
      return 'Ambulance Not Required';
    case 'AMBULANCE_REQUESTED':
    case 'PENDING_DRIVER_ACCEPTANCE':
      return 'Request Sent to Driver';
    case 'AMBULANCE_ACCEPTED':
    case 'DRIVER_ACCEPTED':
      return 'Driver Accepted - Preparing Dispatch';
    case 'AMBULANCE_DISPATCHED':
    case 'JOURNEY_STARTED':
    case 'EN_ROUTE_TO_PATIENT':
      return 'En Route to Patient';
    case 'ARRIVED_AT_PATIENT':
    case 'ARRIVED_AT_PICKUP':
      return 'Arrived at Patient';
    case 'PATIENT_PICKED_UP':
    case 'PATIENT_ONBOARD':
      return 'Patient Picked Up';
    case 'EN_ROUTE_TO_HOSPITAL':
      return 'En Route to Hospital';
    case 'ARRIVED_AT_HOSPITAL':
      return 'Arrived at Hospital';
    case 'RESOLVED':
    case 'COMPLETED':
      return 'Resolved';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return sos.status ? sos.status.replace(/_/g, ' ') : 'Standby';
  }
};

const FamilyDashboardInner = ({ searchParams, setSearchParams, onNavigate }) => {
  const { user, logout } = useAuth();
  const handleFamilyLogout = () => {
    logout();
    if (typeof window !== 'undefined') window.location.replace('/login');
  };

  const [selectedPatientUid, setSelectedPatientUid] = useState(null);
  const [trackedEmergencyId, setTrackedEmergencyId] = useState(null);
  const rawTab =
    (typeof searchParams?.get === 'function' ? searchParams.get('tab') : searchParams?.tab) ||
    'overview';
  const activeTab =
    rawTab === 'telemetry' || rawTab === 'vitals'
      ? 'telemetry'
      : rawTab === 'emergency' || rawTab === 'sos'
      ? 'emergency'
      : rawTab === 'history'
      ? 'history'
      : 'overview';

  const switchTab = (tabKey) => {
    if (tabKey === 'overview') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tabKey });
    }
  };

  const {
    connected: wsConnected,
    revision,
    refresh,
    tracking: trackingData,
    ambulanceLocation: liveAmbulanceLoc,
  } = useRealtimeRefresh(user?.uid, trackedEmergencyId, selectedPatientUid || user?.uid, user);

  const { data: linkedPatientsData, loading: loadingPatients } = useApiResource(
    '/family/patients',
    revision
  );
  const linkedPatients = Array.isArray(linkedPatientsData) ? linkedPatientsData : [];

  const { data: emergencyContactsData } = useApiResource('/family/members', revision);
  const emergencyContacts = Array.isArray(emergencyContactsData) ? emergencyContactsData : [];
  const [linkUidInput, setLinkUidInput] = useState('');
  const [linkRelInput, setLinkRelInput] = useState('Spouse');
  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    relationship: 'Family',
    isPrimary: false,
  });
  const [familyActionMsg, setFamilyActionMsg] = useState(null);
  const [familyActionBusy, setFamilyActionBusy] = useState(false);

  const handleLinkPatientByUid = async (e) => {
    e.preventDefault();
    if (!linkUidInput.trim()) return;
    setFamilyActionBusy(true);
    setFamilyActionMsg(null);
    try {
      await API.post('/family/link', {
        patientUid: linkUidInput.trim().toUpperCase(),
        relationship: linkRelInput.trim() || 'Family Member',
      });
      setFamilyActionMsg({
        type: 'success',
        text: `Linked patient ${linkUidInput.trim().toUpperCase()} to your guardian console.`,
      });
      setLinkUidInput('');
      refresh();
    } catch (err) {
      setFamilyActionMsg({
        type: 'error',
        text: err?.response?.data?.error || 'Patient UID not found.',
      });
    } finally {
      setFamilyActionBusy(false);
    }
  };

  const handleUnlinkPatient = async (uid) => {
    setFamilyActionBusy(true);
    setFamilyActionMsg(null);
    try {
      await API.delete(`/family/link/${encodeURIComponent(uid)}`);
      setFamilyActionMsg({ type: 'success', text: `Unlinked patient ${uid}.` });
      if (selectedPatientUid === uid) setSelectedPatientUid(null);
      refresh();
    } catch (err) {
      setFamilyActionMsg({
        type: 'error',
        text: err?.response?.data?.error || 'Failed to unlink patient.',
      });
    } finally {
      setFamilyActionBusy(false);
    }
  };

  const handleAddEmergencyContact = async (e) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.phone.trim()) return;
    setFamilyActionBusy(true);
    setFamilyActionMsg(null);
    try {
      await API.post('/family/members', contactForm);
      setContactForm({ name: '', phone: '', relationship: 'Family', isPrimary: false });
      setFamilyActionMsg({ type: 'success', text: 'Emergency contact saved.' });
      refresh();
    } catch (err) {
      setFamilyActionMsg({
        type: 'error',
        text: err?.response?.data?.error || 'Failed to save contact.',
      });
    } finally {
      setFamilyActionBusy(false);
    }
  };

  const handleDeleteEmergencyContact = async (id) => {
    setFamilyActionBusy(true);
    try {
      await API.delete(`/family/members/${id}`);
      refresh();
    } finally {
      setFamilyActionBusy(false);
    }
  };

  useEffect(() => {
    if (linkedPatients.length > 0 && !selectedPatientUid) {
      setSelectedPatientUid(linkedPatients[0].uid);
    }
  }, [linkedPatients, selectedPatientUid]);

  const selectedPatient =
    linkedPatients.find((p) => p.uid === selectedPatientUid) || linkedPatients[0] || null;

  const { data: activeQueue } = useApiResource('/emergency/active', revision);
  const activeEmergencies = Array.isArray(activeQueue)
    ? activeQueue.filter(isActiveEmergency)
    : [];

  const activeSos =
    activeEmergencies.find(
      (e) =>
        e.patientUid === selectedPatient?.uid || linkedPatients.some((lp) => lp.uid === e.patientUid)
    ) || null;

  const activeId = activeSos?.id ?? null;
  if (trackedEmergencyId !== activeId) {
    setTrackedEmergencyId(activeId);
  }

  const { data: assignedHospital } = useApiResource(
    activeId != null ? `/emergencies/${activeId}/hospital` : null,
    revision
  );
  const { data: assignedDoctor } = useApiResource(
    activeId != null ? `/emergencies/${activeId}/doctor` : null,
    revision
  );
  const { data: assignedAmbulance } = useApiResource(
    activeId != null ? `/emergency/${activeId}/ambulance` : null,
    revision
  );
  const { data: hospitalList } = useApiResource('/hospital', revision);

  const { data: patientHistoryData } = useApiResource(
    selectedPatient?.uid ? `/family/emergencies/${selectedPatient.uid}` : null,
    revision
  );
  const pastEmergencies = Array.isArray(patientHistoryData) ? patientHistoryData : [];
  const [selectedPastSos, setSelectedPastSos] = useState(null);
  const [pastTimelineEvents, setPastTimelineEvents] = useState([]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const { data: vitalsData } = useApiResource(
    selectedPatient?.uid ? `/vitals/${selectedPatient.uid}/history` : null,
    revision
  );
  const vitalsList = (Array.isArray(vitalsData) ? vitalsData : []).filter((v) =>
    isRecordFresh(v, nowMs)
  );
  const latestVital = vitalsList[0] || null;

  const [patientAiRaw, setPatientAiRaw] = useState(null);
  const patientAi = isRecordFresh(patientAiRaw, nowMs) && latestVital ? patientAiRaw : null;
  useEffect(() => {
    if (!selectedPatient?.uid) return;
    let cancelled = false;
    API.get(`/ai/patients/${selectedPatient.uid}/assessment`)
      .then((res) => {
        if (!cancelled) {
          setPatientAiRaw(res.status === 200 && res.data ? res.data : null);
        }
      })
      .catch(() => {
        if (!cancelled) setPatientAiRaw(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPatient?.uid, revision]);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [symptomList, setSymptomList] = useState(['Chest Pain']);
  const [symptomDesc, setSymptomDesc] = useState('');
  const [emergencyType, setEmergencyType] = useState('Cardiac');
  const [pickupAddress, setPickupAddress] = useState('');
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);

  useEffect(() => {
    if (selectedPatient?.address && !pickupAddress) {
      setPickupAddress(selectedPatient.address);
    }
  }, [selectedPatient, pickupAddress]);

  const handleSymptomToggle = (symptom) => {
    setSymptomList((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  const executeSosForPatient = async () => {
    if (!selectedPatient?.uid) {
      alert('Please select a family member first.');
      return;
    }
    try {
      setIsDispatching(true);
      const payload = {
        patientUid: selectedPatient.uid,
        patient_uid: selectedPatient.uid,
        emergencyType: emergencyType || 'Cardiac',
        alert_message: `Emergency Ambulance Request for ${selectedPatient.fullName}: ${symptomList.join(', ')}`,
        description: symptomDesc
          ? `Guardian (${user?.fullName || 'Family'}). Details: ${symptomDesc}`
          : `Emergency reported by guardian for ${selectedPatient.fullName}`,
        symptoms: symptomList.join(', '),
        pickupAddress:
          pickupAddress || selectedPatient.address || '12 MG Road, Bengaluru, Karnataka',
        location: { lat: 12.9716, lng: 77.5946 },
        lat: 12.9716,
        lng: 77.5946,
        hospitalId: selectedHospitalId ? Number(selectedHospitalId) : null,
        destinationHospitalId: selectedHospitalId ? Number(selectedHospitalId) : null,
        requiresAmbulance: true,
      };

      try {
        await API.post('/ambulance/request', payload);
      } catch {
        await API.post('/emergency/sos', {
          ...payload,
          symptoms: symptomList,
        });
      }

      setIsConfirmModalOpen(false);
      switchTab('emergency');
      refresh();
    } catch (err) {
      alert(
        'Failed to dispatch emergency ambulance: ' +
          (err.response?.data?.error || 'Please call emergency services immediately.')
      );
    } finally {
      setIsDispatching(false);
    }
  };

  const getVitalStatus = (name, val) => {
    if (val == null) return 'normal';
    if (name === 'hr') {
      if (val > 120 || val < 50) return 'critical';
      if (val > 100 || val < 60) return 'warning';
      return 'normal';
    }
    if (name === 'spo2') {
      if (val < 90) return 'critical';
      if (val < 95) return 'warning';
      return 'normal';
    }
    if (name === 'temp') {
      if (val > 38.5 || val < 35.5) return 'critical';
      if (val > 37.5 || val < 36.0) return 'warning';
      return 'normal';
    }
    return 'normal';
  };

  const renderOverviewTab = () => {
    const hasFreshVitals = Boolean(selectedPatient && latestVital);
    const hrVal = latestVital?.heartRate ?? null;
    const spo2Val = latestVital?.spo2 ?? null;
    const tempVal = latestVital?.temperature ?? null;
    const riskScore = patientAi?.riskScore ?? null;
    const healthScore = riskScore != null ? Math.max(0, Math.min(100, 100 - Math.round(riskScore))) : null;
    const severity =
      patientAi?.severity ||
      (activeSos ? 'CRITICAL' : riskScore == null ? 'NO_DATA' : riskScore > 75 ? 'CRITICAL' : riskScore > 50 ? 'HIGH' : riskScore > 25 ? 'MODERATE' : 'LOW');

    const hrSeries = Array.isArray(vitalsList)
      ? vitalsList.slice(0, 12).reverse().map((v) => v.heartRate).filter((v) => typeof v === 'number')
      : [];
    const spo2Series = Array.isArray(vitalsList)
      ? vitalsList.slice(0, 14).reverse().map((v) => v.spo2).filter((v) => typeof v === 'number')
      : [];

    const guardianHeadline = activeSos
      ? `Emergency active for ${selectedPatient?.fullName || 'patient'} — track live dispatch now.`
      : selectedPatient && hasFreshVitals
      ? `All quiet on the home front — ${selectedPatient.fullName} looks steady. Go enjoy your chai.`
      : selectedPatient
      ? `No fresh sensor readings for ${selectedPatient.fullName} in the last 5 minutes.`
      : 'Link a patient UID to start watching over your favorite human.';

    const hrStatus = getVitalStatus('hr', hasFreshVitals ? hrVal : null);
    const spo2Status = getVitalStatus('spo2', hasFreshVitals ? spo2Val : null);
    const tempStatus = getVitalStatus('temp', hasFreshVitals ? tempVal : null);
    const hrNote = !hasFreshVitals
      ? 'No data (5-min window)'
      : hrStatus === 'critical'
      ? 'Needs attention now'
      : hrStatus === 'warning'
      ? 'A bit brisk today'
      : 'Steady & calm beat';
    const spo2Note = !hasFreshVitals
      ? 'No data (5-min window)'
      : spo2Status === 'critical'
      ? 'Low oxygen — act fast'
      : spo2Status === 'warning'
      ? 'Keep an eye on breathing'
      : 'Breathing nice & easy';
    const tempNote = !hasFreshVitals
      ? 'No data (5-min window)'
      : tempStatus === 'critical'
      ? 'Fever alert'
      : tempStatus === 'warning'
      ? 'Slightly warm'
      : 'Cool as a cucumber';

    return (
      <div className="space-y-5">
        {/* Top Greeting Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 px-1">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 mb-1">
              Peace-of-Mind Board
            </p>
            <h2 className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.03em] text-slate-900 leading-[1.08]">
              Family Guardian Console
            </h2>
            <p className="text-sm text-slate-500 mt-1 flex flex-wrap items-center gap-2">
              <span>
                {selectedPatient
                  ? `Live Telemetry Overview: ${selectedPatient.fullName}`
                  : 'Warm, no-jargon health watch for the people you love most.'}
              </span>
              {selectedPatient && (
                <span className="px-2 py-0.5 rounded-full bg-white/80 border border-slate-200/80 text-[10px] font-mono text-slate-500">
                  {selectedPatient.uid}
                </span>
              )}
            </p>
          </div>

          {linkedPatients.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {linkedPatients.map((p) => {
                const isSel = p.uid === selectedPatient?.uid;
                return (
                  <button
                    key={p.id || p.uid}
                    type="button"
                    onClick={() => setSelectedPatientUid(p.uid)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                      isSel
                        ? 'bg-[#0B0E14] text-white border-[#0B0E14] shadow-sm'
                        : 'bg-white/75 text-slate-700 border-white hover:bg-white'
                    }`}
                  >
                    {p.fullName}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Full-Width Prominent Loved-One Status & SOS Strip */}
        {activeSos ? (
          <div className="rounded-[28px] bg-white/92 backdrop-blur-xl border border-rose-200 p-5 sm:p-6 shadow-[0_18px_40px_-20px_rgba(225,29,72,0.38)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-13 h-13 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <Ambulance className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base sm:text-lg font-bold text-rose-950">
                    ACTIVE EMERGENCY: {activeSos.patient?.fullName || selectedPatient?.fullName || 'PATIENT'} (#SOS-{activeSos.id})
                  </span>
                  <StatusBadge status={activeSos.severity || 'CRITICAL'} size="sm" />
                </div>
                <p className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-2">
                  <span>Unit: <strong className="font-mono text-slate-900">{assignedAmbulance?.unitId || activeSos.ambulanceUnitId || 'Awaiting Dispatch'}</strong></span>
                  <span>·</span>
                  <span>Status: <strong className="text-rose-700">{getWorkflowAmbulanceStatus(activeSos, trackingData)}</strong></span>
                  <span>·</span>
                  <span>Hospital: <strong>{assignedHospital?.name || activeSos.hospitalName || 'Auto-matched'}</strong></span>
                  <span>·</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono font-bold">
                    ETA: ~{trackingData?.eta || liveAmbulanceLoc?.eta || 4} min
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => switchTab('emergency')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-[0_8px_20px_-8px_rgba(225,29,72,0.55)] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              <span>Track Ambulance Live</span>
            </button>
          </div>
        ) : (
          <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-5 sm:p-6 shadow-[0_18px_42px_-24px_rgba(15,23,42,0.18)] flex flex-wrap lg:flex-nowrap items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-display text-2xl font-semibold flex items-center justify-center shadow-[0_12px_28px_-10px_rgba(16,185,129,0.55)]">
                  {selectedPatient?.fullName?.charAt(0) || 'F'}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center">
                  <Check className="w-3 h-3 text-white" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold uppercase tracking-wider">
                    {selectedPatient
                      ? healthScore != null
                        ? `Safe & Monitored · Wellness ${healthScore}%`
                        : 'No recent sensor data (5-min window)'
                      : 'Ready to Protect'}
                  </span>
                  {selectedPatient && (
                    <span className="text-[11px] font-mono text-slate-400">
                      {selectedPatient.bloodGroup || 'O+'} · Age {selectedPatient.age || 45}
                    </span>
                  )}
                </div>
                <p className="font-display text-lg sm:text-xl font-medium text-slate-900 mt-1 leading-snug">
                  {guardianHeadline}
                </p>
              </div>
            </div>

            {selectedPatient && (
              <button
                type="button"
                id="header-request-ambulance-btn"
                onClick={() => setIsConfirmModalOpen(true)}
                title="Request Ambulance"
                className="shrink-0 inline-flex items-center gap-2.5 px-5 py-3 rounded-full text-white font-display text-xs font-bold shadow-[0_12px_26px_-10px_rgba(225,29,72,0.65)] hover:scale-[1.02] transition-transform cursor-pointer"
                style={{ background: 'linear-gradient(110deg, #DC2626 0%, #E11D48 52%, #BE123C 100%)' }}
              >
                <Ambulance className="w-4 h-4" />
                <span>Request Ambulance for {selectedPatient.fullName?.split(' ')[0]}</span>
              </button>
            )}
          </div>
        )}

        {familyActionMsg && (
          <div
            role="status"
            className={`px-5 py-3 rounded-2xl border text-xs font-semibold backdrop-blur-md ${
              familyActionMsg.type === 'error'
                ? 'bg-rose-50/90 border-rose-200 text-rose-800'
                : 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
            }`}
          >
            {familyActionMsg.text}
          </div>
        )}

        {/* Asymmetric Family UX Grid: Plain-English Pulse Strips (8 cols) + Family Circle (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 cols: Human-Readable Vitals & Digest */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-5 sm:p-6 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Quick Pulse Check
                  </h3>
                  <p className="text-xs text-slate-500">
                    Translated from doctor-speak so you don&apos;t need a medical degree at 2 AM.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('telemetry')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <span>Full Telemetry</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Heart Rate Row */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 p-4 rounded-[22px] bg-slate-50/80 border border-slate-100">
                  <div className="flex items-center gap-3 min-w-[180px]">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${hrStatus === 'critical' ? 'bg-rose-100 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
                      <HeartPulse className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Heart Rate</div>
                      <div className="text-xs text-slate-500">{hrNote}</div>
                    </div>
                  </div>
                  <div className="flex-1 max-w-[160px] hidden sm:block">
                    <HeartRateSparkline values={hrSeries} status={hrStatus} />
                  </div>
                  <div className="flex items-baseline gap-1 min-w-[82px] justify-end">
                    <span className="font-display text-3xl font-light tabular-nums text-slate-900">{hasFreshVitals && hrVal != null ? hrVal : '--'}</span>
                    <span className="text-xs text-slate-400">bpm</span>
                  </div>
                </div>

                {/* Blood Oxygen Row */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 p-4 rounded-[22px] bg-slate-50/80 border border-slate-100">
                  <div className="flex items-center gap-3 min-w-[180px]">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${spo2Status === 'critical' ? 'bg-rose-100 text-rose-600' : 'bg-sky-50 text-sky-700'}`}>
                      <Wind className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Blood Oxygen</div>
                      <div className="text-xs text-slate-500">{spo2Note}</div>
                    </div>
                  </div>
                  <div className="flex-1 max-w-[160px] hidden sm:block">
                    <Spo2PulseBars values={spo2Series} status={spo2Status} />
                  </div>
                  <div className="flex items-baseline gap-1 min-w-[82px] justify-end">
                    <span className="font-display text-3xl font-light tabular-nums text-slate-900">{hasFreshVitals && spo2Val != null ? spo2Val : '--'}</span>
                    <span className="text-xs text-slate-400">%</span>
                  </div>
                </div>

                {/* Temperature Row */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 p-4 rounded-[22px] bg-slate-50/80 border border-slate-100">
                  <div className="flex items-center gap-3 min-w-[180px]">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${tempStatus === 'critical' ? 'bg-rose-100 text-rose-600' : 'bg-amber-50 text-amber-700'}`}>
                      <Thermometer className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Temperature</div>
                      <div className="text-xs text-slate-500">{tempNote}</div>
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <TempScaleDots value={hasFreshVitals ? tempVal : null} status={tempStatus} />
                  </div>
                  <div className="flex items-baseline gap-1 min-w-[82px] justify-end">
                    <span className="font-display text-3xl font-light tabular-nums text-slate-900">{hasFreshVitals && tempVal != null ? tempVal : '--'}</span>
                    <span className="text-xs text-slate-400">°C</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Emergency Alert Contacts Directory */}
            <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[28px] shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-700" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Emergency Alert Contacts ({emergencyContacts.length})
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">The &ldquo;call them first&rdquo; speed-dial list</span>
              </div>
              <div className="p-5 space-y-4">
                <form
                  onSubmit={handleAddEmergencyContact}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Name"
                      value={contactForm.name}
                      onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={contactForm.phone}
                      onChange={(e) => setContactForm((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Relationship
                    </label>
                    <input
                      type="text"
                      value={contactForm.relationship}
                      onChange={(e) => setContactForm((p) => ({ ...p, relationship: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/70 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={familyActionBusy}
                    className="px-4 py-2 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer h-[36px]"
                  >
                    + Add Contact
                  </button>
                </form>

                {emergencyContacts.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                          <th className="py-2.5 px-3">Name</th>
                          <th className="py-2.5 px-3">Relationship</th>
                          <th className="py-2.5 px-3">Phone</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {emergencyContacts.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">{c.name}</td>
                            <td className="py-2.5 px-3 text-slate-600">{c.relationship || 'Family'}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-700">{c.phone}</td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteEmergencyContact(c.id)}
                                disabled={familyActionBusy}
                                className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No backup numbers saved yet. Add a sibling, neighbor, or whoever answers their phone fastest.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right 4 cols: Family Circle & Link New Member */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-5 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span>Family Circle ({linkedPatients.length})</span>
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Synced</span>
              </div>

              {loadingPatients ? (
                <LoadingState message="Loading family circle..." />
              ) : linkedPatients.length === 0 ? (
                <EmptyState
                  icon={<Users className="w-5 h-5" />}
                  title="No family members linked"
                  message="Link a patient UID below to start watching over them."
                />
              ) : (
                <div className="space-y-3">
                  {linkedPatients.map((patient) => {
                    const isSelected = patient.uid === selectedPatient?.uid;
                    const hasActiveSos = activeEmergencies.some((e) => e.patientUid === patient.uid);
                    return (
                      <div
                        key={patient.id || patient.uid}
                        onClick={() => setSelectedPatientUid(patient.uid)}
                        className={`rounded-[22px] border p-4 space-y-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50/45 border-emerald-300 ring-2 ring-emerald-100'
                            : 'bg-slate-50/70 border-slate-100 hover:border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#0B0E14] text-white font-display font-bold flex items-center justify-center shrink-0">
                              {patient.fullName?.charAt(0) || 'P'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">{patient.fullName}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                                  {patient.relationship || 'Family'}
                                </span>
                                {patient.emergencyContact && (
                                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                    PRIMARY CONTACT
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <StatusBadge status={hasActiveSos ? 'CRITICAL' : 'AVAILABLE'} size="sm" />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-200/70 font-mono">
                          <span>Age {patient.age || 45} · {patient.bloodGroup || 'O+'} · {patient.contactPhone || '9876543210'}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnlinkPatient(patient.uid);
                            }}
                            className="inline-flex items-center gap-1 text-[10px] font-sans font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                          >
                            <Unlink className="w-3 h-3" />
                            <span>Unlink</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Compact Link Patient Card */}
            <form
              onSubmit={handleLinkPatientByUid}
              className="rounded-[28px] p-5 text-white space-y-3 shadow-[0_18px_36px_-22px_rgba(15,23,42,0.5)]"
              style={{ background: 'linear-gradient(155deg, #0B0E14 0%, #162428 65%, #1B4332 100%)' }}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-white/12 border border-white/15 flex items-center justify-center">
                  <Link2 className="w-4 h-4 text-emerald-300" />
                </span>
                <div>
                  <h4 className="font-display text-sm font-semibold">Link Loved One</h4>
                  <p className="text-[11px] text-white/60">Enter their Patient UID</p>
                </div>
              </div>
              <input
                type="text"
                required
                placeholder="Patient UID (e.g. USR01)"
                value={linkUidInput}
                onChange={(e) => setLinkUidInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/45 font-mono uppercase focus:outline-none focus:border-emerald-300"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Relationship"
                  value={linkRelInput}
                  onChange={(e) => setLinkRelInput(e.target.value)}
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-emerald-300"
                />
                <button
                  type="submit"
                  disabled={familyActionBusy}
                  className="px-4 py-2 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                >
                  Link Patient
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Sleek Obsidian Guardian Shield Ribbon */}
        <div className="rounded-[26px] bg-[#0B0D10] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4 border border-white/10 shadow-[0_18px_40px_-24px_rgba(11,13,16,0.7)]">
          <div className="flex items-center gap-3">
            <span className={`w-2.5 h-2.5 rounded-full ${wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-xs font-semibold text-white/90">
              {wsConnected ? 'Live Guardian Sync Active' : 'Reconnecting Telemetry'}
            </span>
            <span className="hidden sm:inline text-white/30">·</span>
            <span className="hidden sm:inline text-xs text-white/60">
              {activeSos ? getWorkflowAmbulanceStatus(activeSos, trackingData) : 'Auto-dispatch ambulance ready on standby'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => switchTab('emergency')}
              className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              Emergency Desk
            </button>
            <button
              type="button"
              onClick={() => switchTab('history')}
              className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              Past Incidents
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderEmergencyTab = () => {
    if (!activeSos) {
      return (
        <div className="max-w-xl mx-auto">
          <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Live Ambulance Journey Status
              </h3>
            </div>
            <div className="p-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="font-display text-base font-bold text-slate-900">
                No active ambulance journey.
              </h4>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                All family members are safe and stable. No emergency ambulance journeys are
                currently active. Live 24/7 telemetry monitoring and command center sync remain
                active.
              </p>

              {selectedPatient && (
                <div className="pt-2">
                  <button
                    type="button"
                    id="request-ambulance-btn"
                    onClick={() => setIsConfirmModalOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-[0_8px_20px_-8px_rgba(225,29,72,0.55)] text-xs font-bold cursor-pointer"
                  >
                    <Ambulance className="w-4 h-4" />
                    <span>Request Ambulance for {selectedPatient.fullName}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    const currentStatus =
      liveAmbulanceLoc?.status ||
      trackingData?.status ||
      assignedAmbulance?.status ||
      activeSos.status;
    const ambUnit =
      liveAmbulanceLoc?.unitId ||
      trackingData?.ambulanceUnitId ||
      assignedAmbulance?.unitId ||
      activeSos.ambulanceUnitId ||
      'Awaiting Dispatch';
    const driver = assignedAmbulance?.driverName || trackingData?.driverName || 'Unassigned';
    const phone = assignedAmbulance?.driverPhone || '9876543210';
    const regPlate = assignedAmbulance?.vehicleRegistration || 'KA-01-EQ-9042';
    const vType =
      assignedAmbulance?.vehicleType || 'Type-D Advanced Cardiac Life Support (ACLS)';
    const hosp = assignedHospital?.name || activeSos.hospitalName || 'City General Hospital';
    const ambCoords = liveAmbulanceLoc
      ? [liveAmbulanceLoc.latitude, liveAmbulanceLoc.longitude]
      : trackingData?.ambulanceLatitude
      ? [trackingData.ambulanceLatitude, trackingData.ambulanceLongitude]
      : assignedAmbulance?.latitude
      ? [assignedAmbulance.latitude, assignedAmbulance.longitude]
      : null;

    return (
      <div className="space-y-5">
        <UberJourneyStepper
          currentStatus={currentStatus}
          timestamps={trackingData?.timestamps}
          distanceKm={trackingData?.distance || liveAmbulanceLoc?.distance}
          etaMinutes={trackingData?.eta || liveAmbulanceLoc?.eta}
        />

        {/* Active Emergency Summary Strip */}
        <div className="bg-rose-50/85 backdrop-blur-xl border border-rose-200 rounded-[24px] p-5 space-y-4 shadow-[0_14px_34px_-22px_rgba(225,29,72,0.28)]">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            <span className="font-display text-base font-bold text-red-900">
              ACTIVE EMERGENCY:{' '}
              {selectedPatient?.fullName || activeSos.patient?.fullName || 'PATIENT'} (#SOS-
              {activeSos.id})
            </span>
            <StatusBadge status={activeSos.severity || 'CRITICAL'} size="sm" />
          </div>
          <p className="text-xs text-slate-600 font-mono">
            Alert registered: {new Date(activeSos.createdAt || Date.now()).toLocaleTimeString()}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-red-200/70 text-xs">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Risk Score
              </p>
              <p className="mt-0.5 text-sm font-bold text-red-700 font-mono">
                {activeSos.riskScore != null ? `${activeSos.riskScore} / 100` : 'Assessing...'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Assigned Hospital
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{hosp}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Attending Doctor
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {assignedDoctor?.name
                  ? `Dr. ${assignedDoctor.name}`
                  : activeSos.doctorName
                  ? activeSos.doctorName.startsWith('Dr.')
                    ? activeSos.doctorName
                    : `Dr. ${activeSos.doctorName}`
                  : activeSos.status === 'DOCTOR_ASSIGNED'
                  ? 'Doctor Assigned'
                  : 'Awaiting Assignment'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Ambulance
              </p>
              <p className="mt-0.5 text-sm font-semibold text-emerald-700">
                {getWorkflowAmbulanceStatus(activeSos, trackingData)}
              </p>
            </div>
          </div>
        </div>

        {/* Map + Dossier/Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Live Ambulance Tracking
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                Patient · Ambulance · Hospital
              </span>
            </div>
            <LiveTrackingMap
              emergencyId={activeSos.id}
              emergency={activeSos}
              patientLocation={[activeSos.latitude || 12.9716, activeSos.longitude || 77.5946]}
              hospitalLocation={
                assignedHospital
                  ? [assignedHospital.lat, assignedHospital.lng]
                  : activeSos.hospitalLat && activeSos.hospitalLng
                  ? [activeSos.hospitalLat, activeSos.hospitalLng]
                  : [12.98, 77.6]
              }
              ambulanceLocation={ambCoords}
              ambulanceStatus={currentStatus}
              ambulanceUnitId={ambUnit}
              driverName={driver}
              driverPhone={phone}
              driverRating={assignedAmbulance?.driverRating || 4.9}
              vehicleRegistration={regPlate}
              vehicleType={vType}
              hospitalName={hosp}
              hospitalAddress={activeSos.hospitalAddress || 'Emergency Medical Center'}
              pickupAddress={activeSos.pickupAddress || 'Patient Incident Location'}
              height="460px"
            />
          </div>

          <div className="space-y-4">
            <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-700" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Patient Emergency Dossier
                </h3>
              </div>
              <div className="p-4 divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-slate-500">Patient Name</span>
                  <span className="font-bold text-slate-900">
                    {selectedPatient?.fullName || activeSos.patient?.fullName || 'Patient'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-slate-500">Age &amp; Blood Group</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {selectedPatient?.age || 45} yrs · {selectedPatient?.bloodGroup || 'O+'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-slate-500">Reported Symptoms</span>
                  <span className="font-bold text-red-700 text-right">
                    {Array.isArray(activeSos.symptoms)
                      ? activeSos.symptoms.join(', ')
                      : activeSos.symptoms || 'Severe Chest Pain'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-slate-500">Emergency Contact</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {selectedPatient?.contactPhone || '9876543210'}
                  </span>
                </div>
                <div className="pt-2 flex justify-between gap-2">
                  <span className="text-slate-500">Pickup Address</span>
                  <span className="font-medium text-slate-800 text-right max-w-[180px]">
                    {selectedPatient?.address || 'Not recorded'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Response Event Timeline
                </h3>
                <StatusBadge status={currentStatus} size="sm" />
              </div>
              <div className="p-4 max-h-64 overflow-y-auto">
                <EmergencyTimeline
                  currentStatus={currentStatus}
                  timestamps={trackingData?.timestamps}
                  compact={true}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderTelemetryTab = () => (
    <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
          <HeartPulse className="w-4 h-4 text-emerald-700" />
          <span>Live Health Telemetry</span>
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Member:</span>
          <select
            value={selectedPatient?.uid || ''}
            onChange={(e) => setSelectedPatientUid(e.target.value)}
            className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-200"
          >
            {linkedPatients.map((p) => (
              <option key={p.uid} value={p.uid}>
                {p.fullName} ({p.relationship || 'Family'})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <VitalCard
            type="hr"
            label="Heart Rate"
            value={latestVital?.heartRate ?? '--'}
            unit="BPM"
            icon={<HeartPulse className="w-4 h-4" />}
            status={latestVital?.heartRate != null ? getVitalStatus('hr', latestVital.heartRate) : 'nodata'}
          />
          <VitalCard
            type="spo2"
            label="SpO2"
            value={latestVital?.spo2 ?? '--'}
            unit="%"
            icon={<Wind className="w-4 h-4" />}
            status={latestVital?.spo2 != null ? getVitalStatus('spo2', latestVital.spo2) : 'nodata'}
          />
          <VitalCard
            type="temp"
            label="Temperature"
            value={latestVital?.temperature ?? '--'}
            unit="°C"
            icon={<Thermometer className="w-4 h-4" />}
            status={latestVital?.temperature != null ? getVitalStatus('temp', latestVital.temperature) : 'nodata'}
          />
          <VitalCard
            type="risk"
            label="AI Risk Score"
            value={patientAi?.riskScore ?? '--'}
            unit="/100"
            icon={<Activity className="w-4 h-4" />}
            status={patientAi?.severity === 'CRITICAL' ? 'critical' : patientAi?.riskScore != null ? 'normal' : 'nodata'}
          />
        </div>

        <div className="p-4 rounded-[20px] bg-slate-50/80 border border-slate-100 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Med-AI Predictive Telemetry Evaluation
          </p>
          <p className="text-sm font-bold text-slate-900">
            Status: {patientAi?.severity || 'NO DATA'}{patientAi?.riskScore != null ? ` (Risk Score: ${patientAi.riskScore}/100)` : ''}
          </p>
          <p className="text-xs text-slate-600">
            {patientAi?.explanations ||
              'No sensor or simulation readings received in the last 5 minutes. Telemetry automatically resets every 5 minutes.'}
          </p>
        </div>
      </div>
    </div>
  );

  const renderHistoryTab = () => (
    <div className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="font-display text-sm font-bold text-slate-900">
          Emergency Incident History: {selectedPatient?.fullName || 'Linked Patient'}
        </h3>
        <span className="text-xs font-mono text-slate-500">
          {pastEmergencies.length} recorded incidents
        </span>
      </div>

      <div className="p-5 space-y-5">
        {pastEmergencies.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                  <th className="py-3 px-4">SOS ID</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pastEmergencies.map((pe) => (
                  <tr key={pe.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">SOS-{pe.id}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {displayDate(pe.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={pe.severity} size="sm" />
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {pe.requiredDepartment || 'General'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={pe.status} size="sm" />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          setSelectedPastSos(pe);
                          try {
                            const res = await API.get(`/emergencies/${pe.id}/timeline`);
                            setPastTimelineEvents(res.data);
                          } catch {
                            setPastTimelineEvents([]);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        View Timeline
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList className="w-5 h-5" />}
            title="No historical events recorded."
            message={`No past emergency incidents on record for ${
              selectedPatient?.fullName || 'this family member'
            }.`}
          />
        )}

        {selectedPastSos && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-slate-900">
                Timeline for SOS-{selectedPastSos.id}
              </h4>
              <button
                type="button"
                onClick={() => setSelectedPastSos(null)}
                className="px-3.5 py-1 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
            <EmergencyTimeline
              currentStatus={selectedPastSos.status}
              timestamps={pastTimelineEvents.reduce((acc, t) => {
                if (!acc[t.status]) acc[t.status] = [];
                acc[t.status].push(t.timestamp);
                return acc;
              }, {})}
              compact={true}
            />
          </div>
        )}
      </div>
    </div>
  );

  const familyTabs = [
    { key: 'overview', label: 'Overview', ariaLabel: 'Overview', icon: Users },
    { key: 'emergency', label: 'Emergency', ariaLabel: 'Emergency Tracking', icon: ShieldAlert, alert: Boolean(activeSos) },
    { key: 'telemetry', label: 'Live Telemetry', ariaLabel: 'Live Telemetry', icon: HeartPulse },
    { key: 'history', label: 'History', ariaLabel: 'History', icon: ClipboardList },
  ];

  return (
    <RoleShell
      tabs={familyTabs}
      activeTab={activeTab}
      onSelectTab={switchTab}
      onNavigate={onNavigate}
      onLogout={handleFamilyLogout}
      wsConnected={wsConnected}
      roleLabel="Family Guardian"
      rightAction={
        selectedPatient && !activeSos ? (
          <button
            type="button"
            onClick={() => setIsConfirmModalOpen(true)}
            aria-label="Quick SOS"
            className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-[0_10px_24px_-10px_rgba(225,29,72,0.65)] cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>SOS</span>
          </button>
        ) : null
      }
      patientContext={{ latestVital, patientUid: selectedPatient?.uid }}
    >
      {activeTab === 'overview' && renderOverviewTab()}
      {activeTab === 'emergency' && renderEmergencyTab()}
      {activeTab === 'telemetry' && renderTelemetryTab()}
      {activeTab === 'history' && renderHistoryTab()}

      <ConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={executeSosForPatient}
        title="Request Ambulance"
        patientName={selectedPatient?.fullName || 'Patient'}
        patientLocation={{ lat: 12.9716, lng: 77.5946 }}
        pickupAddress={pickupAddress}
        onAddressChange={setPickupAddress}
        emergencyType={emergencyType}
        onEmergencyTypeChange={setEmergencyType}
        vitals={latestVital || { heartRate: 78, spo2: 98, temperature: 36.7 }}
        symptoms={symptomList}
        onSymptomToggle={handleSymptomToggle}
        description={symptomDesc}
        onDescriptionChange={setSymptomDesc}
        hospitalList={hospitalList || []}
        selectedHospitalId={selectedHospitalId}
        onHospitalChange={setSelectedHospitalId}
        isSubmitting={isDispatching}
      />
    </RoleShell>
  );
};

const FamilyDashboardWithRouter = (props) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  return (
    <FamilyDashboardInner {...props} searchParams={searchParams} setSearchParams={setSearchParams} onNavigate={navigate} />
  );
};

const FamilyDashboardWithoutRouter = (props) => {
  const [params, setParamsState] = useState(
    () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  );
  const setSearchParams = (next) => {
    setParamsState(new URLSearchParams(next));
  };
  return <FamilyDashboardInner {...props} searchParams={params} setSearchParams={setSearchParams} />;
};

const FamilyDashboard = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <FamilyDashboardWithRouter {...props} />;
  }
  return <FamilyDashboardWithoutRouter {...props} />;
};

export default FamilyDashboard;
