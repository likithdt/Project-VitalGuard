import React, { useState, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Play,
  Stethoscope,
  X,
  Zap,
} from 'lucide-react';
import { useRealtimeRefresh } from '../services/websocket';
import StatusBadge from './StatusBadge';

const CONSCIOUSNESS_OPTIONS = [
  { value: 'CONSCIOUS', label: 'Conscious & Oriented' },
  { value: 'CONSCIOUS_ALTERED', label: 'Conscious but Altered/Confused' },
  { value: 'UNRESPONSIVE', label: 'Unresponsive to Pain/Voice' },
  { value: 'COMA', label: 'Coma (GCS < 8)' },
];

const BREATHING_OPTIONS = [
  { value: 'NORMAL', label: 'Normal (12-20 breaths/min)' },
  { value: 'LABORED', label: 'Labored/Dyspneic' },
  { value: 'TACHYPNEIC', label: 'Tachypneic (>20 breaths/min)' },
  { value: 'ABSENT', label: 'Absent/Apneic - RESUSCITATION REQUIRED' },
  { value: 'AGONAL', label: 'Agonal Gasping' },
];

const NEXT_ACTION_OPTIONS = [
  {
    value: 'REMOTE_MONITORING',
    label: 'Continue Remote Monitoring',
    description: 'Patient stable, monitor vitals remotely',
  },
  {
    value: 'HOSPITAL_EVALUATION',
    label: 'Request Immediate Hospital Evaluation',
    description: 'Patient needs in-person clinical assessment at hospital',
  },
  {
    value: 'AMBULANCE_REQUIRED',
    label: 'Ambulance Transport Required',
    description: 'Patient requires emergency ambulance transport to hospital',
  },
  {
    value: 'FURTHER_ASSESSMENT',
    label: 'Request Further Clinical Assessment',
    description: 'Need specialist consultation or additional workup',
  },
];

const DoctorAssessmentModal = ({
  isOpen,
  onClose,
  assessment,
  emergency,
  onSubmit,
  onStart,
}) => {
  const [formData, setFormData] = useState({
    currentSymptoms: '',
    consciousnessLevel: '',
    breathingStatus: '',
    immediateDangerSigns: '',
    sensorReadingsEvaluation: '',
    additionalObservations: '',
    assessmentSummary: '',
    nextAction: '',
    requiresAmbulance: null,
    ambulanceDecision: 'PENDING',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [activeSection, setActiveSection] = useState('initial');
  const [localStatus, setLocalStatus] = useState(assessment?.status || 'PENDING');

  const effEmergency = emergency || assessment?.emergency || null;
  const emergencyId = effEmergency?.id;
  const patientUid = effEmergency?.patientUid;

  useEffect(() => {
    if (assessment?.status) {
      setLocalStatus(assessment.status);
    }
  }, [assessment?.status]);

  useRealtimeRefresh(null, emergencyId, patientUid, null);

  useEffect(() => {
    if (effEmergency && effEmergency.id) {
      const vitals = effEmergency.detectedVitals || '';
      const symptoms = effEmergency.symptoms || '';
      const desc = effEmergency.symptomDescription || '';
      setFormData((prev) => {
        if (prev.sensorReadingsEvaluation) return prev;
        return {
          ...prev,
          sensorReadingsEvaluation: `AI-Detected Vitals: ${vitals}. Symptoms: ${symptoms}. Description: ${desc}. `,
          currentSymptoms: prev.currentSymptoms || symptoms || desc || '',
        };
      });
    }
  }, [
    effEmergency?.id,
    effEmergency?.detectedVitals,
    effEmergency?.symptoms,
    effEmergency?.symptomDescription,
  ]);

  const isSectionValid = (section) => {
    if (section === 'initial') {
      return Boolean(
        formData.currentSymptoms?.trim() && formData.consciousnessLevel && formData.breathingStatus
      );
    }
    if (section === 'clinical') {
      return Boolean(formData.assessmentSummary?.trim());
    }
    if (section === 'action') {
      return Boolean(formData.nextAction && formData.requiresAmbulance !== null);
    }
    return true;
  };

  const validateSection = (section) => {
    const newErrors = {};
    if (section === 'initial') {
      if (!formData.currentSymptoms?.trim()) newErrors.currentSymptoms = 'Required';
      if (!formData.consciousnessLevel) newErrors.consciousnessLevel = 'Required';
      if (!formData.breathingStatus) newErrors.breathingStatus = 'Required';
    } else if (section === 'clinical') {
      if (!formData.assessmentSummary?.trim()) newErrors.assessmentSummary = 'Required';
    } else if (section === 'action') {
      if (!formData.nextAction) newErrors.nextAction = 'Required';
      if (formData.requiresAmbulance === null) newErrors.requiresAmbulance = 'Required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  const handleSectionNext = (section) => {
    if (validateSection(section)) {
      if (section === 'initial') setActiveSection('clinical');
      else if (section === 'clinical') setActiveSection('action');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !validateSection('action') ||
      !validateSection('clinical') ||
      !validateSection('initial')
    )
      return;

    setIsSubmitting(true);
    try {
      await onSubmit(assessment.id, formData);
      onClose();
    } catch (err) {
      alert('Failed to submit assessment: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStart = async () => {
    if (!assessment) return;
    setIsStarting(true);
    try {
      if (onStart) {
        await onStart(assessment.id);
      }
      setLocalStatus('IN_PROGRESS');
    } catch (err) {
      console.warn('onStart handler error:', err);
      setLocalStatus('IN_PROGRESS');
    } finally {
      setIsStarting(false);
    }
  };

  if (!isOpen || !assessment) return null;

  const isSubmitted = localStatus === 'SUBMITTED' || assessment.status === 'SUBMITTED';
  const isInProgress =
    localStatus === 'IN_PROGRESS' || assessment.status === 'IN_PROGRESS' || isSubmitted;
  const isCritical = effEmergency?.severity === 'CRITICAL';
  const isUnresponsive =
    formData.consciousnessLevel === 'UNRESPONSIVE' || formData.consciousnessLevel === 'COMA';
  const isBreathingAbsent =
    formData.breathingStatus === 'ABSENT' || formData.breathingStatus === 'AGONAL';

  const patientDisplayName =
    effEmergency?.patientName || effEmergency?.patient?.fullName || effEmergency?.patientUid || 'Patient';
  const emergencyIdDisplay = effEmergency?.id || assessment.emergencyId || 'N/A';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-white rounded-[28px] shadow-[0_32px_70px_-24px_rgba(15,23,42,0.45)] max-w-2xl w-full shadow-2xl overflow-hidden my-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-slate-900 truncate">
                Clinical Emergency Assessment
              </h3>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                Emergency SOS-{emergencyIdDisplay} • {patientDisplayName} • Risk:{' '}
                {effEmergency?.riskScore || 85}/100
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <StatusBadge status={effEmergency?.severity || 'CRITICAL'} size="sm" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close assessment dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Patient & Sensor Overview Strip */}
        <div className="bg-slate-50/70 border-b border-slate-200 px-6 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[11px] font-semibold text-slate-500">Patient</span>
            <p className="font-bold text-slate-900 truncate">{patientDisplayName}</p>
            <p className="text-[11px] font-mono text-slate-500">
              UID: {effEmergency?.patientUid || 'N/A'}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500">Detected Vitals</span>
            <p className="font-semibold text-red-700 font-mono text-[11px] mt-0.5">
              {effEmergency?.detectedVitals || 'Monitoring Telemetry Active'}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500">Reported Symptoms</span>
            <p className="font-medium text-slate-800 line-clamp-2 mt-0.5">
              {effEmergency?.symptoms || effEmergency?.symptomDescription || 'Cardiac / Acute Distress'}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500">Assessment Status</span>
            <div className="mt-0.5">
              <StatusBadge status={localStatus || assessment.status} size="sm" />
            </div>
          </div>
        </div>

        {/* Start Gate */}
        {!isSubmitted && !isInProgress && (
          <div className="m-6 p-6 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-3">
            <ClipboardCheck className="w-8 h-8 text-amber-700 mx-auto" />
            <h4 className="font-display text-sm font-bold text-amber-950">
              Assessment Ready to Begin
            </h4>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Begin clinical evaluation for {patientDisplayName}. Sensor readings and patient profile
              are loaded.
            </p>
            <button
              type="button"
              onClick={handleStart}
              disabled={isStarting}
              data-testid="start-assessment-modal-btn"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isStarting ? 'Starting...' : '▶ Start Assessment Now'}</span>
            </button>
          </div>
        )}

        {/* 3-Step Questionnaire */}
        {(isInProgress || isSubmitted) && (
          <form onSubmit={handleSubmit}>
            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-5">
              {/* Stepper */}
              <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-slate-100">
                {[
                  { id: 'initial', label: '1. Initial' },
                  { id: 'clinical', label: '2. Clinical' },
                  { id: 'action', label: '3. Action' },
                ].map((sec, idx) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSection(sec.id)}
                    className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      activeSection === sec.id || (isSubmitted && idx < 2)
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              {/* Section 1: Initial Assessment */}
              {activeSection === 'initial' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-700" />
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Initial Assessment
                    </h4>
                    {isCritical && (
                      <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-bold text-red-700">
                        CRITICAL PRIORITY
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      What symptoms or signs are currently present?{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      value={formData.currentSymptoms}
                      onChange={(e) => handleChange('currentSymptoms', e.target.value)}
                      rows={3}
                      disabled={isSubmitted}
                      placeholder="e.g., Chest pain radiating to left arm, diaphoresis, shortness of breath..."
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 ${
                        errors.currentSymptoms ? 'border-red-400' : 'border-slate-200'
                      }`}
                    />
                    {errors.currentSymptoms && (
                      <p className="mt-1 text-xs text-red-600 font-medium">
                        {errors.currentSymptoms}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Is the patient conscious and responsive?{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={formData.consciousnessLevel}
                      onChange={(e) => handleChange('consciousnessLevel', e.target.value)}
                      disabled={isSubmitted}
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white ${
                        errors.consciousnessLevel ? 'border-red-400' : 'border-slate-200'
                      }`}
                    >
                      <option value="">Select consciousness level</option>
                      {CONSCIOUSNESS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {errors.consciousnessLevel && (
                      <p className="mt-1 text-xs text-red-600 font-medium">
                        {errors.consciousnessLevel}
                      </p>
                    )}
                    {isUnresponsive && (
                      <div className="mt-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          UNRESPONSIVE PATIENT - PRIORITIZE EMERGENCY ESCALATION. Do not delay
                          action awaiting questionnaire completion.
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Is the patient breathing normally? <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={formData.breathingStatus}
                      onChange={(e) => handleChange('breathingStatus', e.target.value)}
                      disabled={isSubmitted}
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white ${
                        errors.breathingStatus ? 'border-red-400' : 'border-slate-200'
                      }`}
                    >
                      <option value="">Select breathing status</option>
                      {BREATHING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {errors.breathingStatus && (
                      <p className="mt-1 text-xs text-red-600 font-medium">
                        {errors.breathingStatus}
                      </p>
                    )}
                    {isBreathingAbsent && (
                      <div className="mt-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          ABSENT/AGONAL BREATHING - IMMEDIATE RESUSCITATION REQUIRED. Activate
                          emergency protocols NOW.
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Are there any immediate danger signs?
                    </label>
                    <textarea
                      value={formData.immediateDangerSigns}
                      onChange={(e) => handleChange('immediateDangerSigns', e.target.value)}
                      rows={2}
                      disabled={isSubmitted}
                      placeholder="e.g., Hemodynamic instability, active seizure, airway compromise..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Do the current sensor readings require further urgent evaluation?
                    </label>
                    <textarea
                      value={formData.sensorReadingsEvaluation}
                      onChange={(e) => handleChange('sensorReadingsEvaluation', e.target.value)}
                      rows={3}
                      disabled={isSubmitted}
                      placeholder="Review AI-detected vitals and note any discrepancies or urgent concerns..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => handleSectionNext('initial')}
                      disabled={!isSectionValid('initial') || isSubmitted}
                      className="px-4 py-2 rounded-lg bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Next: Clinical Observations →
                    </button>
                  </div>
                </div>
              )}

              {/* Section 2: Clinical Observations */}
              {activeSection === 'clinical' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-emerald-700" />
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Clinical Observations
                    </h4>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 space-y-1.5 max-h-48 overflow-y-auto">
                    <div>
                      <span className="font-bold text-slate-900">AI-Detected Vitals: </span>
                      {effEmergency?.detectedVitals || 'HR: 145, SpO2: 82%, Temp: 39.8°C'}
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">Symptoms: </span>
                      {effEmergency?.symptoms || 'Chest pain, dyspnea'}
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">Description: </span>
                      {effEmergency?.symptomDescription || 'Acute presentation'}
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">Risk Score: </span>
                      {effEmergency?.riskScore || 90}/100 ({effEmergency?.severity || 'CRITICAL'})
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">Target Department: </span>
                      {effEmergency?.requiredDepartment || 'Emergency'}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Record additional observations
                    </label>
                    <textarea
                      value={formData.additionalObservations}
                      onChange={(e) => handleChange('additionalObservations', e.target.value)}
                      rows={3}
                      disabled={isSubmitted}
                      placeholder="e.g., Skin signs, neurological findings, hemodynamic parameters..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Assessment Summary <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      value={formData.assessmentSummary}
                      onChange={(e) => handleChange('assessmentSummary', e.target.value)}
                      rows={4}
                      disabled={isSubmitted}
                      placeholder="Provide a concise clinical assessment: working diagnosis, acuity, key findings, and clinical impression..."
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-sm ${
                        errors.assessmentSummary ? 'border-red-400' : 'border-slate-200'
                      }`}
                    />
                    {errors.assessmentSummary && (
                      <p className="mt-1 text-xs text-red-600 font-medium">
                        {errors.assessmentSummary}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveSection('initial')}
                      disabled={isSubmitted}
                      className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      ← Back: Initial Assessment
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSectionNext('clinical')}
                      disabled={!isSectionValid('clinical') || isSubmitted}
                      className="px-4 py-2 rounded-lg bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Next: Next Action →
                    </button>
                  </div>
                </div>
              )}

              {/* Section 3: Next Action */}
              {activeSection === 'action' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-700" />
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Next Action &amp; Ambulance Decision
                    </h4>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Select the next clinical action <span className="text-red-600">*</span>
                    </label>
                    {NEXT_ACTION_OPTIONS.map((opt) => (
                      <label
                        key={opt.value}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          formData.nextAction === opt.value
                            ? 'border-teal-600 bg-teal-50/50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="nextAction"
                          value={opt.value}
                          checked={formData.nextAction === opt.value}
                          onChange={() => handleChange('nextAction', opt.value)}
                          disabled={isSubmitted}
                          className="mt-0.5 accent-teal-700"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{opt.label}</p>
                          <p className="text-[11px] text-slate-500">{opt.description}</p>
                        </div>
                      </label>
                    ))}
                    {errors.nextAction && (
                      <p className="text-xs text-red-600 font-medium">{errors.nextAction}</p>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Is ambulance transport required? <span className="text-red-600">*</span>
                    </label>
                    <div className="flex flex-wrap gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="requiresAmbulance"
                          value="true"
                          checked={formData.requiresAmbulance === true}
                          onChange={() => handleChange('requiresAmbulance', true)}
                          disabled={isSubmitted}
                          className="w-4 h-4 accent-red-600"
                        />
                        <span className="text-xs font-bold text-red-700">
                          YES - Dispatch Ambulance
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="requiresAmbulance"
                          value="false"
                          checked={formData.requiresAmbulance === false}
                          onChange={() => handleChange('requiresAmbulance', false)}
                          disabled={isSubmitted}
                          className="w-4 h-4 accent-teal-700"
                        />
                        <span className="text-xs font-bold text-emerald-700">
                          NO - Continue Without Ambulance
                        </span>
                      </label>
                    </div>
                    {errors.requiresAmbulance && (
                      <p className="text-xs text-red-600 font-medium">{errors.requiresAmbulance}</p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      {formData.requiresAmbulance === true
                        ? 'Ambulance will be dispatched immediately upon submission.'
                        : formData.requiresAmbulance === false
                        ? 'No ambulance dispatch — patient managed on-site or via alternative transport.'
                        : ''}
                    </p>
                  </div>

                  <div className="flex justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveSection('clinical')}
                      disabled={isSubmitted}
                      className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      ← Back: Clinical Observations
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || isSubmitted}
                      className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting
                        ? 'Submitting...'
                        : isSubmitted
                        ? '✓ Assessment Submitted'
                        : '✓ Submit Assessment'}
                    </button>
                  </div>
                </div>
              )}

              {isSubmitted && (
                <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-1">
                  <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" />
                  <p className="font-display text-sm font-bold text-emerald-900">
                    Assessment Submitted Successfully
                  </p>
                  <p className="text-xs text-emerald-700">
                    Submitted at{' '}
                    {assessment.submittedAt
                      ? new Date(assessment.submittedAt).toLocaleString()
                      : 'now'}{' '}
                    • Ambulance:{' '}
                    {assessment.ambulanceDecision === 'REQUIRED'
                      ? 'Dispatched'
                      : assessment.ambulanceDecision === 'NOT_REQUIRED'
                      ? 'Not Required'
                      : 'Pending'}
                  </p>
                </div>
              )}
            </div>
          </form>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isStarting}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default DoctorAssessmentModal;
