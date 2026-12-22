import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  ShieldAlert,
  Stethoscope,
  Truck,
  XCircle,
} from 'lucide-react';

/**
 * StatusBadge - Standardized Emergency, Role, and Severity Pill (Tailwind v4)
 * Uses canonical uppercase spaced labels (e.g. EN ROUTE TO PATIENT) with Lucide icons.
 */
const STATUS_STYLES = {
  CRITICAL: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: <ShieldAlert className="w-3 h-3 shrink-0" />,
  },
  DETECTED: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: <ShieldAlert className="w-3 h-3 shrink-0" />,
  },
  CONFIRMED_EMERGENCY: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: <ShieldAlert className="w-3 h-3 shrink-0" />,
  },
  HOSPITAL_REJECTED: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  SUSPENDED: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  HIGH: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <AlertTriangle className="w-3 h-3 shrink-0" />,
  },
  PENDING: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Clock className="w-3 h-3 shrink-0" />,
  },
  PENDING_DOCTOR_REVIEW: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Clock className="w-3 h-3 shrink-0" />,
  },
  PENDING_HOSPITAL_ACCEPTANCE: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Clock className="w-3 h-3 shrink-0" />,
  },
  BUSY: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Clock className="w-3 h-3 shrink-0" />,
  },
  MEDIUM: {
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: <Activity className="w-3 h-3 shrink-0" />,
  },
  MODERATE: {
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: <Activity className="w-3 h-3 shrink-0" />,
  },
  EN_ROUTE_TO_PATIENT: {
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: <Navigation className="w-3 h-3 shrink-0" />,
  },
  EN_ROUTE_TO_HOSPITAL: {
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: <Navigation className="w-3 h-3 shrink-0" />,
  },
  ARRIVED_AT_PATIENT: {
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: <Navigation className="w-3 h-3 shrink-0" />,
  },
  PATIENT_PICKED_UP: {
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: <Truck className="w-3 h-3 shrink-0" />,
  },
  DISPATCHED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    icon: <Truck className="w-3 h-3 shrink-0" />,
  },
  AMBULANCE_DISPATCHED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    icon: <Truck className="w-3 h-3 shrink-0" />,
  },
  AMBULANCE_REQUESTED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    icon: <Truck className="w-3 h-3 shrink-0" />,
  },
  DOCTOR_ASSIGNED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    icon: <Stethoscope className="w-3 h-3 shrink-0" />,
  },
  DOCTOR_REVIEWING: {
    classes: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    icon: <Stethoscope className="w-3 h-3 shrink-0" />,
  },
  HOSPITAL_ACCEPTED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  LOW: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  NORMAL: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  AVAILABLE: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  ACTIVE: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  VERIFIED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  ON: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  RESOLVED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  COMPLETED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  JOURNEY_COMPLETED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  SUBMITTED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  ARRIVED_AT_HOSPITAL: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
  },
  CANCELLED: {
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  FALSE_ALARM: {
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  INACTIVE: {
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  OFF: {
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  OFFLINE: {
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: <XCircle className="w-3 h-3 shrink-0" />,
  },
  NO_DATA: {
    classes: 'bg-slate-100 text-slate-500 border-slate-200',
    icon: <Clock className="w-3 h-3 shrink-0" />,
  },
};

const StatusBadge = ({ status, pulse = false, size = 'md', className = '' }) => {
  if (!status) return null;
  const key = String(status).toUpperCase().replace(/[\s-]+/g, '_');
  const cfg = STATUS_STYLES[key] || {
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <Activity className="w-3 h-3 shrink-0" />,
  };
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`status-badge inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap shrink-0 ${sizeClass} ${cfg.classes} ${
        pulse ? 'animate-pulse' : ''
      } ${className}`}
    >
      {cfg.icon}
      <span>{key.replace(/_/g, ' ')}</span>
    </span>
  );
};

export default StatusBadge;
