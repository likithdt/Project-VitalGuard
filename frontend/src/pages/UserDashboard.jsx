import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useInRouterContext, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartPulse,
  Navigation,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API, { displayDate, isActiveEmergency, useApiResource } from '../services/api';
import { formatRemainingTtl, isRecordFresh } from '../utils/telemetryTtl';
import { useRealtimeRefresh } from '../services/websocket';
import EmergencyTimeline from '../components/EmergencyTimeline';
import EmergencyAlert from '../components/EmergencyAlert';
import StatusBadge from '../components/StatusBadge';
import LiveTrackingMap from '../components/LiveTrackingMap';
import LiveRouteTracker from '../components/LiveRouteTracker';
import ConfirmModal from '../components/ConfirmModal';
import CancelEmergencyModal from '../components/CancelEmergencyModal';
import GeminiChatbotPanel from '../components/GeminiChatbot';
import { EmptyState } from '../components/StateComponents';
import PatientShell from '../components/patient/PatientShell';
import {
  DarkAreaSparkline,
  DarkTickScale,
  HealthScoreOrb,
  HeartRateSparkline,
  Spo2PulseBars,
  TempScaleDots,
} from '../components/patient/PatientVisuals';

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

const getWeekDays = () => {
  const today = new Date();
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = [];
  for (let offset = -2; offset <= 3; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    days.push({
      key: d.toISOString().slice(0, 10),
      dayNum: d.getDate(),
      dayName: names[d.getDay()],
      isToday: offset === 0,
      hasDot: offset <= 0,
    });
  }
  return {
    monthLabel: today.toLocaleString('en-US', { month: 'short' }),
    days,
  };
};

const UserDashboardInner = ({ searchParams, setSearchParams, onNavigate }) => {
  const { user } = useAuth();
  const logVitalsRef = useRef(null);

  const [trackedEmergencyId, setTrackedEmergencyId] = useState(null);
  const rawTab =
    (typeof searchParams?.get === 'function' ? searchParams.get('tab') : searchParams?.tab) ||
    'overview';
  const activeTab =
    rawTab === 'chat' || rawTab === 'med-ai' || rawTab === 'advisor'
      ? 'chat'
      : rawTab === 'emergency' || rawTab === 'sos'
      ? 'emergency'
      : rawTab === 'history'
      ? 'history'
      : rawTab === 'tracking' || rawTab === 'live-tracking' || rawTab === 'route'
      ? 'tracking'
      : 'overview';

  const switchTab = (tabKey) => {
    if (tabKey === 'overview') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tabKey });
    }
  };

  const scrollToLogVitals = () => {
    if (activeTab !== 'overview') {
      switchTab('overview');
      setTimeout(() => logVitalsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
    } else {
      logVitalsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const {
    connected: wsConnected,
    revision,
    refresh,
    tracking: trackingData,
    ambulanceLocation,
  } = useRealtimeRefresh(user?.uid, trackedEmergencyId, user?.uid, user);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const { data: storedVitals } = useApiResource('/vitals/history', revision);
  const vitalsHistory = (Array.isArray(storedVitals) ? storedVitals : []).filter((v) =>
    isRecordFresh(v, nowMs)
  );
  const latestVital = vitalsHistory[0] ?? null;
  const vitalsResetIn = formatRemainingTtl(latestVital, nowMs);

  const { data: trendAnalysisRaw } = useApiResource(
    user ? `/analysis/predict/${user.uid}` : null,
    revision
  );
  const trendAnalysis = latestVital ? trendAnalysisRaw : null;

  const [aiAssessmentRaw, setAiAssessmentRaw] = useState(null);
  const [aiBaselineRaw, setAiBaselineRaw] = useState(null);
  const aiAssessment = isRecordFresh(aiAssessmentRaw, nowMs) && latestVital ? aiAssessmentRaw : null;
  const aiBaseline = latestVital ? aiBaselineRaw : null;

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;

    API.get(`/ai/patients/${user.uid}/assessment`)
      .then((res) => {
        if (!cancelled) {
          setAiAssessmentRaw(res.status === 200 && res.data ? res.data : null);
        }
      })
      .catch(() => {
        if (!cancelled) setAiAssessmentRaw(null);
      });

    API.get(`/ai/patients/${user.uid}/baseline`)
      .then((res) => {
        if (!cancelled) {
          setAiBaselineRaw(res.status === 200 && res.data ? res.data : null);
        }
      })
      .catch(() => {
        if (!cancelled) setAiBaselineRaw(null);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, revision]);

  const { data: activeQueue } = useApiResource('/emergency/active', revision);
  const activeSos = Array.isArray(activeQueue) ? activeQueue.find(isActiveEmergency) : null;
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

  const { data: emergencyHistory } = useApiResource('/hospital/emergencies', revision);
  const pastEmergencies = Array.isArray(emergencyHistory) ? emergencyHistory : [];
  const [selectedPastSos, setSelectedPastSos] = useState(null);
  const [pastTimelineEvents, setPastTimelineEvents] = useState([]);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [symptomList, setSymptomList] = useState(['Chest Pain']);
  const [symptomDesc, setSymptomDesc] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [emergencyToCancel, setEmergencyToCancel] = useState(null);
  const [isCancellingSos, setIsCancellingSos] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [cancellationNotification, setCancellationNotification] = useState(null);

  const [simulating, setSimulating] = useState(false);
  const [simStep, setSimStep] = useState('');
  const [vitalFeedback, setVitalFeedback] = useState(null);

  const [vitalForm, setVitalForm] = useState({
    heart_rate: '',
    spO2: '',
    bp_systolic: '',
    bp_diastolic: '',
    temperature: '',
    respiratory_rate: '',
    glucose: '',
  });

  const handleOpenCancelModal = (sos) => {
    setEmergencyToCancel(sos || activeSos);
    setCancelError(null);
    setIsCancelModalOpen(true);
  };

  const handleCloseCancelModal = () => {
    if (!isCancellingSos) {
      setIsCancelModalOpen(false);
      setCancelError(null);
    }
  };

  const handleConfirmCancellation = async () => {
    const targetSos = emergencyToCancel || activeSos;
    if (!targetSos?.id) return;

    setIsCancellingSos(true);
    setCancelError(null);

    try {
      const res = await API.post(`/emergency/${targetSos.id}/cancel`);
      if (res.status === 200 || res.status === 204 || res.data?.success) {
        setIsCancelModalOpen(false);
        setEmergencyToCancel(null);
        setCancellationNotification({
          type: 'success',
          message: `Emergency SOS-${targetSos.id} was successfully cancelled.`,
        });
        refresh();
      } else {
        setCancelError(
          res.data?.message || 'Failed to cancel emergency request. Emergency remains active.'
        );
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to cancel emergency request. Emergency remains active.';
      setCancelError(msg);
    } finally {
      setIsCancellingSos(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const handleSymptomToggle = (symptom) => {
    setSymptomList((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  const handleEmergencyClick = () => {
    setIsConfirmModalOpen(true);
  };

  const executeSosTrigger = async (lat, lng) => {
    try {
      setIsDispatching(true);
      await API.post('/emergency/sos', {
        alert_message: symptomList.join(', '),
        description: symptomDesc,
        symptoms: symptomList,
        location: { lat, lng },
      });
      setIsConfirmModalOpen(false);
      switchTab('emergency');
      refresh();
    } catch {
      alert('Failed to dispatch emergency SOS. Please call emergency services directly.');
    } finally {
      setIsDispatching(false);
    }
  };

  const confirmAndDispatchSos = async () => {
    const lat = user?.latitude || 12.9716;
    const lng = user?.longitude || 77.5946;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          await executeSosTrigger(pos.coords.latitude, pos.coords.longitude);
        },
        async () => {
          await executeSosTrigger(lat, lng);
        },
        { timeout: 5000 }
      );
    } else {
      await executeSosTrigger(lat, lng);
    }
  };

  const startSimulation = async () => {
    try {
      setSimulating(true);
      setSimStep('Step 1: Normal vitals baseline logging...');
      await API.post('/vitals', {
        heart_rate: 72,
        spO2: 98,
        temperature: 36.6,
        latitude: user?.latitude || 12.9716,
        longitude: user?.longitude || 77.5946,
      });
      refresh();

      await new Promise((r) => setTimeout(r, 1500));
      setSimStep('Step 2: Detecting elevated cardiac anomalies...');
      await API.post('/vitals', {
        heart_rate: 104,
        spO2: 90,
        temperature: 37.9,
        latitude: user?.latitude || 12.9716,
        longitude: user?.longitude || 77.5946,
      });
      refresh();

      await new Promise((r) => setTimeout(r, 1500));
      setSimStep('Step 3: Critical tachycardia crash detected. Triggering automated SOS dispatch...');
      await API.post('/vitals', {
        heart_rate: 145,
        spO2: 82,
        temperature: 39.8,
        latitude: user?.latitude || 12.9716,
        longitude: user?.longitude || 77.5946,
      });
      refresh();

      setSimStep('Step 4: AI triage matched CRITICAL severity. Nearest hospital assigned.');
      setTimeout(() => {
        refresh();
        switchTab('emergency');
        setSimulating(false);
        setSimStep('');
      }, 1500);
    } catch {
      setSimulating(false);
      setSimStep('');
    }
  };

  const postVital = async (e) => {
    e.preventDefault();
    setVitalFeedback(null);
    if (vitalForm.heart_rate === '' || vitalForm.spO2 === '' || vitalForm.temperature === '') {
      setVitalFeedback({
        type: 'error',
        text: 'Please enter Heart Rate, SpO2, and Temperature.',
      });
      return;
    }
    try {
      const payload = {
        heart_rate: Number(vitalForm.heart_rate),
        spO2: Number(vitalForm.spO2),
        temperature: Number(vitalForm.temperature),
        latitude: user?.latitude || 12.9716,
        longitude: user?.longitude || 77.5946,
      };
      if (vitalForm.bp_systolic !== '' && vitalForm.bp_systolic != null) {
        payload.bp_systolic = Number(vitalForm.bp_systolic);
      }
      if (vitalForm.bp_diastolic !== '' && vitalForm.bp_diastolic != null) {
        payload.bp_diastolic = Number(vitalForm.bp_diastolic);
      }
      if (vitalForm.respiratory_rate !== '' && vitalForm.respiratory_rate != null) {
        payload.respiratory_rate = Number(vitalForm.respiratory_rate);
      }
      if (vitalForm.glucose !== '' && vitalForm.glucose != null) {
        payload.glucose = Number(vitalForm.glucose);
      }
      await API.post('/vitals', payload);
      setVitalFeedback({ type: 'success', text: 'Vitals logged and AI telemetry updated.' });
      refresh();
    } catch {
      setVitalFeedback({ type: 'error', text: 'Failed to log vitals.' });
    }
  };

  const getVitalStatus = (name, val) => {
    if (val == null) return 'nodata';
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
    const riskScore = aiAssessment?.riskScore ?? trendAnalysis?.risk_score ?? null;
    const severity =
      aiAssessment?.severity ||
      (riskScore == null
        ? 'NO_DATA'
        : riskScore > 75
        ? 'CRITICAL'
        : riskScore > 50
        ? 'HIGH'
        : riskScore > 25
        ? 'MODERATE'
        : 'LOW');

    const healthScore = riskScore != null ? Math.max(0, Math.min(100, 100 - Math.round(riskScore))) : null;
    const hrStatus = getVitalStatus('hr', latestVital?.heartRate ?? null);
    const spo2Status = getVitalStatus('spo2', latestVital?.spo2 ?? null);
    const tempStatus = getVitalStatus('temp', latestVital?.temperature ?? null);

    const hrSeries = vitalsHistory
      .slice(0, 12)
      .reverse()
      .map((v) => v.heartRate)
      .filter((v) => typeof v === 'number');
    const spo2Series = vitalsHistory
      .slice(0, 14)
      .reverse()
      .map((v) => v.spo2)
      .filter((v) => typeof v === 'number');

    const week = getWeekDays();

    const aiHeadline = activeSos
      ? 'Emergency response is live — stay calm while dispatch arrives.'
      : severity === 'CRITICAL'
      ? 'Critical vital anomaly detected — seek immediate assistance.'
      : severity === 'HIGH'
      ? 'Elevated readings detected — monitor closely or consult Med-AI.'
      : severity === 'MODERATE'
      ? 'Mild deviation noticed — rest, hydrate, and re-check vitals.'
      : healthScore != null
      ? 'Your condition is stable — all metrics are healthy.'
      : 'Ready to monitor — record vitals or start a live simulation.';

    const firstInsight = aiAssessment?.explanations
      ? aiAssessment.explanations.split('; ')[0]
      : 'Continuous AI risk fusion evaluates your heart rate, SpO2, and temperature in real time.';

    const baselineProgress =
      aiBaseline?.normalSpo2Min != null
        ? Math.min(100, Math.max(20, Math.round(aiBaseline.normalSpo2Min)))
        : latestVital?.spo2 != null
        ? Math.min(100, Math.max(20, Math.round(latestVital.spo2)))
        : 0;

    return (
      <div className="space-y-4">
        {/* Greeting + Mini Date Strip (Reference 2 Top Row) */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 px-1">
          <div>
            <h1 className="font-display text-3xl sm:text-[40px] font-medium tracking-[-0.03em] text-slate-900 leading-[1.08]">
              {getGreeting()}, {user?.fullName?.split(' ')[0] || 'Patient'}
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 flex flex-wrap items-center gap-2">
              <span>
                {healthScore != null
                  ? `Wellness index is at ${healthScore}% today`
                  : 'Your serene biometric & emergency command hub'}
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-xs text-slate-500">
                ID {user?.uid || 'Unregistered'} · {user?.bloodGroup || 'O+'}
              </span>
              {vitalsResetIn && (
                <>
                  <span className="text-slate-300">·</span>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/75 border border-slate-200/80 text-[10px] font-mono text-slate-500"
                    title="Sensor & simulation data automatically resets to No Data every 5 minutes"
                  >
                    <Clock className="w-2.5 h-2.5 text-emerald-600" />
                    <span>Resets in {vitalsResetIn}</span>
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Minimalist Date Strip */}
            <div className="hidden sm:flex items-center gap-3 px-4 py-2 rounded-full bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.2)]">
              <span className="text-xs font-medium text-slate-400 pr-2 border-r border-slate-200/80">
                {week.monthLabel}
              </span>
              <div className="flex items-center gap-3">
                {week.days.map((d) => (
                  <div
                    key={d.key}
                    className={`flex flex-col items-center px-2 py-0.5 rounded-xl transition-colors ${
                      d.isToday ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-sm tabular-nums ${
                          d.isToday ? 'font-bold text-slate-900' : 'font-normal'
                        }`}
                      >
                        {d.dayNum}
                      </span>
                      {d.hasDot && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            d.isToday ? 'bg-rose-500' : 'bg-indigo-300'
                          }`}
                        />
                      )}
                    </div>
                    <span className="text-[10px] font-medium leading-tight">{d.dayName}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={startSimulation}
              disabled={simulating || Boolean(activeSos)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/85 hover:bg-white border border-white text-xs font-semibold text-slate-800 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.25)] transition-all cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>{simulating ? 'Simulating...' : 'Test Emergency Simulation'}</span>
            </button>
          </div>
        </div>

        {/* Simulation Active Banner */}
        {simulating && (
          <div className="px-5 py-3.5 rounded-2xl bg-indigo-50/90 backdrop-blur-md border border-indigo-200/80 flex items-center gap-3 shadow-xs">
            <Zap className="w-4 h-4 text-indigo-600 shrink-0 animate-pulse" />
            <div>
              <p className="text-xs font-bold text-indigo-950">Simulation Mode Active</p>
              <p className="text-xs text-indigo-700">{simStep}</p>
            </div>
          </div>
        )}

        {/* Active Emergency Banner */}
        {activeSos && (
          <EmergencyAlert
            emergency={activeSos}
            onView={() => switchTab('emergency')}
            onCancel={() => handleOpenCancelModal(activeSos)}
            role="patient"
            isAccepted={true}
          />
        )}

        {/* Always-Visible Prominent Emergency SOS Action Bar (Above the Fold) */}
        {!activeSos && (
          <button
            type="button"
            onClick={handleEmergencyClick}
            aria-label="Request immediate medical assistance"
            className="w-full group flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 px-5 sm:px-6 py-4 rounded-[26px] text-white shadow-[0_18px_38px_-14px_rgba(225,29,72,0.62)] hover:shadow-[0_22px_44px_-12px_rgba(225,29,72,0.72)] transition-all cursor-pointer"
            style={{
              background: 'linear-gradient(110deg, #DC2626 0%, #E11D48 52%, #BE123C 100%)',
            }}
          >
            <div className="flex items-center gap-4">
              <span className="relative w-12 h-12 rounded-2xl bg-white/18 border border-white/25 flex items-center justify-center shrink-0">
                <span className="absolute inset-0 rounded-2xl bg-white/25 animate-ping opacity-30" />
                <ShieldAlert className="w-6 h-6 relative z-10" />
              </span>
              <div className="text-left">
                <span className="block font-display text-lg sm:text-xl font-bold tracking-tight leading-tight">
                  EMERGENCY SOS
                </span>
                <span className="block text-xs sm:text-[13px] text-rose-100 mt-0.5">
                  Tap for immediate hospital, doctor &amp; ambulance dispatch
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-rose-700 font-display text-xs sm:text-sm font-bold tracking-wide shadow-sm group-hover:scale-[1.03] transition-transform whitespace-nowrap">
              <span>TRIGGER SOS</span>
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </button>
        )}

        {/* Hero Stage: Radial Health Orb (Ref 1) + 2x2 Bento Grid (Ref 2) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left Hero Column — Radial Body Health Score + Calm Editorial AI Summary */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start justify-between py-1 px-2 space-y-4">
            <div className="w-full flex justify-center">
              <HealthScoreOrb
                healthScore={healthScore}
                severity={severity}
                hrValue={latestVital?.heartRate ?? null}
                spo2Value={latestVital?.spo2 ?? null}
                tempValue={latestVital?.temperature ?? null}
              />
            </div>

            <div className="w-full space-y-1 text-center lg:text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                AI Suggested
              </p>
              <p className="font-display text-xl sm:text-2xl font-normal tracking-[-0.02em] text-slate-900 leading-snug">
                {aiHeadline}
              </p>
            </div>
          </div>

          {/* Right Column — Crisp 2x2 Bento Grid (Ref 2) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Card 1: AI Insight Dusk Gradient Hero Card (Ref 2 Top-Left) */}
            <div
              className="relative rounded-[28px] p-5 text-white overflow-hidden flex flex-col justify-between min-h-[176px] shadow-[0_18px_40px_-22px_rgba(30,41,59,0.45)]"
              style={{
                background:
                  'linear-gradient(135deg, #4E6B8A 0%, #8695A3 42%, #C9A996 100%)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center">
                  <Sparkles className="w-4.5 h-4.5 text-white" />
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('chat')}
                  aria-label="Open Med-AI Advisor"
                  className="w-9 h-9 rounded-full bg-white text-slate-900 flex items-center justify-center hover:scale-105 transition-transform shadow-sm cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold tracking-tight leading-tight">
                    Med-AI Predictive Health Monitor
                  </h3>
                  <StatusBadge status={severity} size="sm" />
                </div>
                <p className="text-[11px] font-medium text-white/80 flex items-center gap-1.5">
                  <span>Unified Risk Fusion</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-white">
                    {riskScore != null ? `${riskScore} / 100` : '-- / 100'}
                  </span>
                </p>
                <p className="text-xs text-white/95 leading-relaxed line-clamp-2 pt-1">
                  {firstInsight}
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-white/20 flex items-center justify-between text-[11px] font-medium text-white/90">
                <span>
                  Deterioration:{' '}
                  <strong className="font-mono">
                    {aiAssessment?.deteriorationProbability != null
                      ? `${(aiAssessment.deteriorationProbability * 100).toFixed(0)}%`
                      : '--'}
                  </strong>
                </span>
                <span>
                  Anomaly:{' '}
                  <strong className="font-mono">
                    {aiAssessment?.anomalyScore != null ? `${aiAssessment.anomalyScore}/100` : '--'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Card 2: Heart Rate (White Bento + Sparkline) */}
            <div className="rounded-[28px] p-5 bg-white/88 backdrop-blur-xl border border-white shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] flex flex-col justify-between min-h-[176px]">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-slate-100/90 border border-slate-200/70 flex items-center justify-center text-slate-700">
                  <HeartPulse className="w-4.5 h-4.5" />
                </div>
                <button
                  type="button"
                  onClick={scrollToLogVitals}
                  aria-label="Log Heart Rate"
                  className="w-9 h-9 rounded-full bg-[#0B0E14] text-white flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-base font-medium text-slate-900">Heart Rate</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {hrStatus === 'critical'
                    ? 'Critical deviation'
                    : hrStatus === 'warning'
                    ? 'Elevated pulse'
                    : hrStatus === 'nodata'
                    ? 'Awaiting reading'
                    : 'Resting · normal'}
                </p>
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-1 shrink-0">
                  <span className="font-display text-[38px] font-light tracking-[-0.03em] leading-none text-slate-900 tabular-nums">
                    {latestVital?.heartRate != null ? latestVital.heartRate : '--'}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">bpm</span>
                </div>
                <div className="flex-1 max-w-[140px]">
                  <HeartRateSparkline values={hrSeries} status={hrStatus} />
                </div>
              </div>
            </div>

            {/* Card 3: Blood Oxygen SpO2 (White Bento + Pulse Bars) */}
            <div className="rounded-[28px] p-5 bg-white/88 backdrop-blur-xl border border-white shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] flex flex-col justify-between min-h-[176px]">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-slate-100/90 border border-slate-200/70 flex items-center justify-center text-slate-700">
                  <Wind className="w-4.5 h-4.5" />
                </div>
                <button
                  type="button"
                  onClick={scrollToLogVitals}
                  aria-label="Log SpO2"
                  className="w-9 h-9 rounded-full bg-[#0B0E14] text-white flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-base font-medium text-slate-900">Blood Oxygen</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {spo2Status === 'critical'
                    ? 'Low saturation'
                    : spo2Status === 'warning'
                    ? 'Below target'
                    : spo2Status === 'nodata'
                    ? 'Awaiting reading'
                    : 'SpO2 · optimal'}
                </p>
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-1 shrink-0">
                  <span className="font-display text-[38px] font-light tracking-[-0.03em] leading-none text-slate-900 tabular-nums">
                    {latestVital?.spo2 != null ? latestVital.spo2 : '--'}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">%</span>
                </div>
                <div className="flex-1 max-w-[135px]">
                  <Spo2PulseBars values={spo2Series} status={spo2Status} />
                </div>
              </div>
            </div>

            {/* Card 4: Temperature (White Bento + 5-Step Dot Scale) */}
            <div className="rounded-[28px] p-5 bg-white/88 backdrop-blur-xl border border-white shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] flex flex-col justify-between min-h-[176px]">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-slate-100/90 border border-slate-200/70 flex items-center justify-center text-slate-700">
                  <Thermometer className="w-4.5 h-4.5" />
                </div>
                <button
                  type="button"
                  onClick={scrollToLogVitals}
                  aria-label="Log Temperature"
                  className="w-9 h-9 rounded-full bg-[#0B0E14] text-white flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-base font-medium text-slate-900">Temperature</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {tempStatus === 'critical'
                    ? 'Thermal anomaly'
                    : tempStatus === 'warning'
                    ? 'Slightly elevated'
                    : tempStatus === 'nodata'
                    ? 'Awaiting reading'
                    : 'Ready · balanced'}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-1 shrink-0">
                  <span className="font-display text-[38px] font-light tracking-[-0.03em] leading-none text-slate-900 tabular-nums">
                    {latestVital?.temperature != null ? latestVital.temperature : '--'}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">°C</span>
                </div>
                <TempScaleDots value={latestVital?.temperature ?? null} status={tempStatus} />
              </div>
            </div>
          </div>
        </div>

        {/* High-Contrast Obsidian Telemetry Dock (Reference 2 Dark Bottom Section) */}
        <section
          className="relative rounded-[32px] bg-[#0B0D10] text-white p-5 sm:p-7 shadow-[0_30px_70px_-30px_rgba(11,13,16,0.6)] overflow-hidden"
          aria-label="Telemetry & Quick Command Dock"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Dark Glass Card 1: Personal Baseline */}
            <div
              className="rounded-[24px] p-5 border border-white/12 flex flex-col justify-between min-h-[195px]"
              style={{
                background:
                  'linear-gradient(155deg, rgba(105,143,140,0.34) 0%, rgba(25,35,38,0.65) 100%)',
              }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
                  <HeartPulse className="w-4.5 h-4.5 text-teal-200" />
                </div>
                <div>
                  <h4 className="font-display text-sm font-semibold text-white">
                    Personal Baseline
                  </h4>
                  <p className="text-[11px] text-white/60">
                    HR{' '}
                    {aiBaseline?.normalHeartRateMin != null &&
                    aiBaseline?.normalHeartRateMax != null
                      ? `${Math.round(aiBaseline.normalHeartRateMin)}–${Math.round(
                          aiBaseline.normalHeartRateMax
                        )} bpm`
                      : 'Awaiting calibration'}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-end justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-[38px] font-light tracking-[-0.03em] leading-none tabular-nums">
                    {baselineProgress || '--'}
                  </span>
                  <span className="text-xs text-white/60">%</span>
                </div>
                <div className="text-right text-[11px] text-white/65">
                  <div>SpO2 Threshold</div>
                  <div className="font-semibold text-white font-mono">
                    {aiBaseline?.normalSpo2Min != null
                      ? `≥ ${Math.round(aiBaseline.normalSpo2Min)}%`
                      : '≥ 95%'}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="h-2.5 rounded-full bg-white/12 p-0.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-300 to-emerald-200 transition-all duration-500"
                    style={{ width: `${baselineProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-white/60">
                  <span>Sensor {wsConnected ? 'Connected' : 'Standby'}</span>
                  <button
                    type="button"
                    onClick={scrollToLogVitals}
                    className="text-white/90 hover:text-white font-medium cursor-pointer"
                  >
                    Record Vitals →
                  </button>
                </div>
              </div>
            </div>

            {/* Dark Glass Card 2: AI Risk Fusion */}
            <div
              className="rounded-[24px] p-5 border border-white/12 flex flex-col justify-between min-h-[195px]"
              style={{
                background:
                  'linear-gradient(155deg, rgba(132,148,96,0.36) 0%, rgba(28,33,22,0.68) 100%)',
              }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
                  <Activity className="w-4.5 h-4.5 text-lime-200" />
                </div>
                <div>
                  <h4 className="font-display text-sm font-semibold text-white">
                    AI Risk &amp; Insights
                  </h4>
                  <p className="text-[11px] text-white/60">
                    Med-AI pick · {severity === 'NO_DATA' ? 'Standby' : severity}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-end justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-[38px] font-light tracking-[-0.03em] leading-none tabular-nums">
                    {healthScore != null ? healthScore : '--'}
                  </span>
                  <span className="text-xs text-white/60">%</span>
                </div>
                <div className="text-right text-[11px] text-white/65">
                  <div>Target</div>
                  <div className="font-semibold text-white font-mono">80%+</div>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <DarkTickScale score={healthScore ?? 0} optimal={80} />
                <div className="flex items-center justify-between text-[11px] text-white/60">
                  <span>Health score</span>
                  <button
                    type="button"
                    onClick={() => switchTab('chat')}
                    className="text-white/90 hover:text-white font-medium cursor-pointer"
                  >
                    Consult Med-AI Chat Advisor →
                  </button>
                </div>
              </div>
            </div>

            {/* Dark Glass Card 3: Live GPS & Dispatch Route */}
            <div
              className="rounded-[24px] p-5 border border-white/12 flex flex-col justify-between min-h-[195px]"
              style={{
                background:
                  'linear-gradient(155deg, rgba(164,120,98,0.38) 0%, rgba(36,28,26,0.72) 100%)',
              }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
                  <Navigation className="w-4.5 h-4.5 text-orange-200" />
                </div>
                <div>
                  <h4 className="font-display text-sm font-semibold text-white">
                    Live GPS Route
                  </h4>
                  <p className="text-[11px] text-white/60">
                    {activeSos
                      ? getWorkflowAmbulanceStatus(activeSos, trackingData)
                      : 'Dispatch & hospital tracking'}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-end justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-[30px] font-light tracking-[-0.02em] leading-none">
                    {activeSos ? 'LIVE' : 'READY'}
                  </span>
                </div>
                <div className="text-right text-[11px] text-white/65">
                  <div>Hospital</div>
                  <div className="font-semibold text-white truncate max-w-[125px]">
                    {assignedHospital?.name || 'Auto-matched'}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <DarkAreaSparkline
                  id="gpsAreaGrad"
                  values={hrSeries.length >= 2 ? hrSeries : [46, 40, 36, 33, 28, 25, 22, 19, 17, 15]}
                  stroke="#F4B89B"
                />
                <div className="flex items-center justify-between text-[11px] text-white/60">
                  <span>{activeSos ? 'Tracking active' : 'GPS standby'}</span>
                  <button
                    type="button"
                    onClick={() => switchTab('tracking')}
                    className="text-white/90 hover:text-white font-medium cursor-pointer"
                  >
                    Start Live Route Tracking →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Log Current Vitals — Clean Airy Frosted Bento Card */}
        <section
          ref={logVitalsRef}
          className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-6 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Log Current Vitals
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Record readings manually to immediately refresh your body health orb and AI risk
                engine.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-[11px] font-medium text-slate-600">
              Personal record
            </span>
          </div>

          {vitalFeedback && (
            <div
              className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold ${
                vitalFeedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {vitalFeedback.text}
            </div>
          )}

          <form
            onSubmit={postVital}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Heart Rate (BPM)
              </label>
              <input
                type="number"
                placeholder="72"
                value={vitalForm.heart_rate}
                onChange={(e) => setVitalForm((p) => ({ ...p, heart_rate: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                SpO2 (%)
              </label>
              <input
                type="number"
                placeholder="98"
                value={vitalForm.spO2}
                onChange={(e) => setVitalForm((p) => ({ ...p, spO2: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Temp (°C)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="36.6"
                value={vitalForm.temperature}
                onChange={(e) => setVitalForm((p) => ({ ...p, temperature: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                BP Systolic
              </label>
              <input
                type="number"
                placeholder="120"
                value={vitalForm.bp_systolic}
                onChange={(e) => setVitalForm((p) => ({ ...p, bp_systolic: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Resp. Rate
              </label>
              <input
                type="number"
                placeholder="16"
                value={vitalForm.respiratory_rate}
                onChange={(e) =>
                  setVitalForm((p) => ({ ...p, respiratory_rate: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Glucose (mg/dL)
              </label>
              <input
                type="number"
                placeholder="100"
                value={vitalForm.glucose}
                onChange={(e) => setVitalForm((p) => ({ ...p, glucose: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-500">
                {aiAssessment?.explanations ? (
                  <span>
                    Latest AI note:{' '}
                    <strong className="text-slate-700 font-medium">
                      {aiAssessment.explanations.split('; ')[0]}
                    </strong>
                  </span>
                ) : (
                  <span>No vitals recorded yet — waiting for hardware sensor or manual entry.</span>
                )}
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Record Vitals &amp; Update AI Telemetry
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  };

  const evaluateLocalFallback = (textToSend) => {
    const lower = String(textToSend || '').toLowerCase();
    const hr = latestVital?.heartRate ?? null;
    const spo2 = latestVital?.spo2 ?? null;
    const temp = latestVital?.temperature ?? null;
    const telemetrySummary =
      hr != null || spo2 != null || temp != null
        ? `HR ${hr ?? '--'} BPM · SpO2 ${spo2 ?? '--'}% · Temp ${temp ?? '--'}°C`
        : 'No vitals recorded yet';

    if (
      lower.includes('chest') ||
      lower.includes('crush') ||
      lower.includes('heart attack') ||
      lower.includes('tightness') ||
      (hr != null && hr > 120) ||
      (spo2 != null && spo2 < 90)
    ) {
      return {
        urgent: true,
        text: `🚨 URGENT CLINICAL ALERT: Symptoms matching acute cardiac distress or severe vital instability detected. Current telemetry: ${telemetrySummary}. Press the EMERGENCY SOS button immediately to dispatch emergency services.`,
      };
    }
    if (
      lower.includes('palpitation') ||
      lower.includes('pulse') ||
      lower.includes('tachycardia') ||
      lower.includes('racing') ||
      (hr != null && hr > 100)
    ) {
      return {
        urgent: false,
        text:
          hr != null
            ? `💓 Cardiac Telemetry Evaluation: Your recorded heart rate is ${hr} BPM. Sit comfortably, take slow breaths, and hydrate. If you feel dizzy or chest heaviness, trigger Emergency SOS immediately.`
            : '💓 Cardiac Telemetry Evaluation: No heart rate reading is recorded yet. Connect your sensor or log vitals, and trigger Emergency SOS immediately if you feel dizzy or chest heaviness.',
      };
    }
    if (
      lower.includes('breath') ||
      lower.includes('oxygen') ||
      lower.includes('spo2') ||
      lower.includes('wheez')
    ) {
      return {
        urgent: spo2 != null && spo2 < 94,
        text:
          spo2 != null
            ? `🫁 Respiratory Evaluation: Your SpO2 is ${spo2}%. Normal baseline is ≥ 95%. Seek urgent assistance if saturation drops below 94% or breathing becomes labored.`
            : '🫁 Respiratory Evaluation: No SpO2 reading is recorded yet. Seek urgent assistance immediately if breathing becomes labored.',
      };
    }
    return {
      urgent: false,
      text: `🩺 Telemetry Summary: ${telemetrySummary}. Configure GEMINI_API_KEY in the backend environment for full Gemini Med-AI streaming guidance.`,
    };
  };

  const renderChatTab = () => (
    <GeminiChatbotPanel
      variant="glass"
      patientUid={user?.uid}
      latestVital={latestVital}
      title="Clinical Med-AI Chat Advisor"
      subtitle="Intelligent clinical triage, symptom analysis & emergency guidance"
      onTriggerSos={handleEmergencyClick}
      fallbackEvaluator={evaluateLocalFallback}
    />
  );

  const renderEmergencyTab = () => {
    if (!activeSos) {
      return (
        <div className="max-w-xl mx-auto">
          <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-8 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.2)] text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Immediate Medical SOS
              </h3>
              <p className="text-sm text-slate-500 mt-1.5">
                If you or someone nearby is experiencing acute symptoms, initiate automatic
                hospital, doctor &amp; ambulance dispatch immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={handleEmergencyClick}
              className="w-full p-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-[0_14px_30px_-10px_rgba(225,29,72,0.55)] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
            >
              <span className="font-display text-base font-bold tracking-wide">
                TRIGGER EMERGENCY SOS DISPATCH
              </span>
              <span className="text-xs text-rose-100">
                Connects automatically to nearest hospital &amp; ambulance
              </span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {/* Active Emergency Summary Strip */}
        <div className="rounded-[28px] bg-white/90 backdrop-blur-xl border border-rose-200/80 p-6 shadow-[0_18px_40px_-24px_rgba(225,29,72,0.28)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                  <ShieldAlert className="w-4.5 h-4.5" />
                </span>
                <span className="font-display text-lg font-bold text-slate-900">
                  ACTIVE EMERGENCY (SOS-{activeSos.id})
                </span>
                <StatusBadge status={activeSos.severity || 'CRITICAL'} size="sm" />
              </div>
              <p className="text-xs text-slate-500 mt-1.5 font-mono pl-11">
                Incident registered:{' '}
                {new Date(activeSos.createdAt || Date.now()).toLocaleTimeString()}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleOpenCancelModal(activeSos)}
              aria-label="Cancel Emergency"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Emergency</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50/80">
              <p className="text-[11px] font-medium text-slate-500">Risk Score</p>
              <p className="mt-1 text-base font-bold text-rose-600 font-mono">
                {activeSos.riskScore != null ? `${activeSos.riskScore} / 100` : 'Assessing...'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50/80">
              <p className="text-[11px] font-medium text-slate-500">Assigned Hospital</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {assignedHospital?.name || activeSos.hospitalName || 'Searching Hospital...'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50/80">
              <p className="text-[11px] font-medium text-slate-500">Specialist Doctor</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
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
            <div className="p-3 rounded-2xl bg-slate-50/80">
              <p className="text-[11px] font-medium text-slate-500">Ambulance</p>
              <p className="mt-1 text-sm font-semibold text-indigo-700">
                {getWorkflowAmbulanceStatus(activeSos, trackingData)}
              </p>
            </div>
          </div>
        </div>

        {/* Map + Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-[28px] bg-white/88 backdrop-blur-xl border border-white p-4 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)] space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Live Ambulance Tracking
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                Patient · Ambulance · Hospital
              </span>
            </div>
            <div className="rounded-2xl overflow-hidden">
              <LiveTrackingMap
                patientLocation={[activeSos.latitude, activeSos.longitude]}
                hospitalLocation={
                  assignedHospital
                    ? [assignedHospital.lat, assignedHospital.lng]
                    : activeSos.hospitalLat && activeSos.hospitalLng
                    ? [activeSos.hospitalLat, activeSos.hospitalLng]
                    : [12.98, 77.6]
                }
                ambulanceLocation={
                  ambulanceLocation
                    ? [ambulanceLocation.latitude, ambulanceLocation.longitude]
                    : trackingData?.latitude != null
                    ? [trackingData.latitude, trackingData.longitude]
                    : activeSos.ambulanceLat && activeSos.ambulanceLng
                    ? [activeSos.ambulanceLat, activeSos.ambulanceLng]
                    : null
                }
                ambulanceStatus={trackingData?.status || ambulanceLocation?.status || activeSos.status}
                ambulanceUnitId={
                  ambulanceLocation?.unitId ||
                  trackingData?.ambulanceUnitId ||
                  activeSos.ambulanceUnitId ||
                  'Awaiting Dispatch'
                }
                driverName={trackingData?.driverName || activeSos.driverName}
                hospitalName={
                  assignedHospital?.name || activeSos.hospitalName || 'Destination Hospital'
                }
                hospitalAddress={activeSos.hospitalAddress || 'Emergency Medical Center'}
                pickupAddress={activeSos.pickupAddress || 'Patient Incident Location'}
                emergencyId={activeSos.id}
                emergency={activeSos}
                height="440px"
              />
            </div>
          </div>

          <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white overflow-hidden flex flex-col shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">Response Progress</h3>
              <StatusBadge status={trackingData?.status || activeSos.status} size="sm" />
            </div>
            <div className="p-5 overflow-y-auto max-h-[440px]">
              <EmergencyTimeline
                currentStatus={trackingData?.status || activeSos.status}
                timestamps={trackingData?.timestamps}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderHistoryTab = () => (
    <div className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white overflow-hidden shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]">
      <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Past Emergency Incident Logs
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">Complete timeline of recorded events</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-mono text-slate-600">
          {pastEmergencies.length} records
        </span>
      </div>

      <div className="p-6 space-y-5">
        {pastEmergencies.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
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
                  <tr key={pe.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">SOS-{pe.id}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {displayDate(pe.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={pe.severity} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {pe.requiredDepartment || 'General'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={pe.status} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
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
            message="Your emergency incident history will appear here once recorded."
          />
        )}

        {selectedPastSos && (
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-slate-900">
                Timeline for SOS-{selectedPastSos.id}
              </h4>
              <button
                type="button"
                onClick={() => setSelectedPastSos(null)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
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

  const renderTrackingTab = () => (
    <div className="rounded-[28px] overflow-hidden shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]">
      <LiveRouteTracker
        user={user}
        activeEmergency={activeSos}
        initialDestination={
          assignedHospital
            ? {
                id: String(assignedHospital.id),
                name: assignedHospital.name,
                lat: assignedHospital.lat,
                lng: assignedHospital.lng,
                address: assignedHospital.address,
              }
            : null
        }
      />
    </div>
  );

  return (
    <PatientShell
      activeTab={activeTab}
      onSelectTab={switchTab}
      onNavigate={onNavigate}
      onQuickSos={handleEmergencyClick}
      hasActiveSos={Boolean(activeSos)}
      wsConnected={wsConnected}
      showFloatingChat={activeTab !== 'chat'}
      patientContext={{ latestVital, patientUid: user?.uid }}
    >
      {cancellationNotification && (
        <div
          role="status"
          aria-live="polite"
          className={`mb-5 px-5 py-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs backdrop-blur-md ${
            cancellationNotification.type === 'success'
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
              : 'bg-rose-50/90 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <div>
              <p className="font-bold">
                {cancellationNotification.type === 'success'
                  ? 'Emergency Request Cancelled'
                  : 'Cancellation Warning'}
              </p>
              <p>{cancellationNotification.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCancellationNotification(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'overview' && renderOverviewTab()}
      {activeTab === 'emergency' && renderEmergencyTab()}
      {activeTab === 'chat' && renderChatTab()}
      {activeTab === 'history' && renderHistoryTab()}
      {activeTab === 'tracking' && renderTrackingTab()}

      <ConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={confirmAndDispatchSos}
        patientLocation={{ lat: user?.latitude || 12.9716, lng: user?.longitude || 77.5946 }}
        vitals={latestVital}
        symptoms={symptomList}
        onSymptomToggle={handleSymptomToggle}
        description={symptomDesc}
        onDescriptionChange={setSymptomDesc}
        isSubmitting={isDispatching}
      />

      <CancelEmergencyModal
        isOpen={isCancelModalOpen}
        emergency={emergencyToCancel || activeSos}
        onClose={handleCloseCancelModal}
        onConfirm={handleConfirmCancellation}
        isCancelling={isCancellingSos}
        error={cancelError}
      />
    </PatientShell>
  );
};

const UserDashboardWithRouter = (props) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  return (
    <UserDashboardInner
      {...props}
      searchParams={searchParams}
      setSearchParams={setSearchParams}
      onNavigate={navigate}
    />
  );
};

const UserDashboardWithoutRouter = (props) => {
  const [params, setParamsState] = useState(
    () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  );
  const setSearchParams = (next) => {
    setParamsState(new URLSearchParams(next));
  };
  return (
    <UserDashboardInner
      {...props}
      searchParams={params}
      setSearchParams={setSearchParams}
      onNavigate={(path) => {
        if (typeof window !== 'undefined') window.location.assign(path);
      }}
    />
  );
};

const UserDashboard = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <UserDashboardWithRouter {...props} />;
  }
  return <UserDashboardWithoutRouter {...props} />;
};

export default UserDashboard;
