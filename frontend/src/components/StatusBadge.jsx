import React from 'react';
import {
  Siren,
  AlertTriangle,
  Zap,
  Check,
  ClipboardList,
  Ambulance,
  MapPin,
  Flag,
  Clock,
  X,
  RefreshCw,
  Building2,
  Pause,
  Lock,
  Search,
  Stethoscope,
  User,
  CircleDot
} from 'lucide-react';

/**
 * StatusBadge component conforming to VitalGuard design system (Section 16)
 * CRITICAL -> red
 * HIGH -> orange
 * MODERATE -> yellow
 * LOW -> green
 * AVAILABLE -> green
 * REQUESTED -> blue
 * ACCEPTED -> blue
 * EN_ROUTE -> blue
 * ARRIVED -> green
 * RESOLVED -> gray
 */

const getBadgeConfig = (status) => {
  const normalized = (status || '').toString().toUpperCase().trim();

  switch (normalized) {
    case 'CRITICAL':
      return { className: 'badge-critical', label: 'Critical', Icon: Siren };
    case 'HIGH':
      return { className: 'badge-high', label: 'High', Icon: AlertTriangle };
    case 'MODERATE':
      return { className: 'badge-moderate', label: 'Moderate', Icon: Zap };
    case 'LOW':
    case 'NORMAL':
      return { className: 'badge-low', label: normalized === 'NORMAL' ? 'Normal' : 'Low', Icon: Check };
    case 'AVAILABLE':
    case 'FREE':
    case 'ON_DUTY':
    case 'ON':
      return { className: 'badge-available', label: normalized === 'ON' ? 'On Duty' : 'Available', Icon: Check };
    case 'REQUESTED':
    case 'AMBULANCE_REQUESTED':
      return { className: 'badge-requested', label: 'Requested', Icon: ClipboardList };
    case 'ACCEPTED':
    case 'HOSPITAL_ACCEPTED':
    case 'AMBULANCE_ACCEPTED':
      return { className: 'badge-accepted', label: 'Accepted', Icon: Check };
    case 'EN_ROUTE':
    case 'EN_ROUTE_TO_PATIENT':
    case 'EN_ROUTE_TO_HOSPITAL':
    case 'AMBULANCE_DISPATCHED':
      return { className: 'badge-enroute', label: normalized.replace(/_/g, ' '), Icon: Ambulance };
    case 'ARRIVED':
    case 'ARRIVED_AT_PATIENT':
    case 'ARRIVED_AT_HOSPITAL':
    case 'PATIENT_PICKED_UP':
      return { className: 'badge-arrived', label: normalized.replace(/_/g, ' '), Icon: MapPin };
    case 'RESOLVED':
    case 'COMPLETED':
      return { className: 'badge-resolved', label: 'Resolved', Icon: Flag };
    case 'BUSY':
    case 'OFF_DUTY':
    case 'OFF':
      return { className: 'badge-high', label: normalized === 'OFF' ? 'Off Duty' : 'Busy', Icon: Clock };
    case 'CANCELLED':
      return { className: 'badge-critical', label: 'Cancelled', Icon: X };
    case 'ACTIVE':
      return { className: 'badge-available', label: 'Active', Icon: Check };
    case 'PENDING':
    case 'PENDING_HOSPITAL_ACCEPTANCE':
    case 'PENDING_DRIVER_ACCEPTANCE':
      return { className: 'badge-moderate', label: normalized === 'PENDING_HOSPITAL_ACCEPTANCE' ? 'Awaiting Hospital' : normalized === 'PENDING_DRIVER_ACCEPTANCE' ? 'Awaiting Driver' : 'Pending', Icon: Clock };
    case 'REJECTED':
    case 'HOSPITAL_REJECTED':
      return { className: 'badge-critical', label: normalized === 'HOSPITAL_REJECTED' ? 'Hospital Rejected' : 'Rejected', Icon: X };
    case 'NEXT_HOSPITAL_REQUESTED':
      return { className: 'badge-high', label: 'Next Hospital Requested', Icon: RefreshCw };
    case 'AMBULANCE_NOT_REQUIRED':
      return { className: 'badge-available', label: 'Ambulance Not Required', Icon: Building2 };
    case 'SUSPENDED':
      return { className: 'badge-high', label: 'Suspended', Icon: Pause };
    case 'DEACTIVATED':
      return { className: 'badge-resolved', label: 'Deactivated', Icon: Lock };
    case 'DETECTED':
      return { className: 'badge-requested', label: 'Detected', Icon: Search };
    case 'HOSPITAL_ASSIGNED':
      return { className: 'badge-requested', label: 'Hospital Assigned', Icon: Building2 };
    case 'DOCTOR_ASSIGNED':
      return { className: 'badge-accepted', label: 'Doctor Assigned', Icon: Stethoscope };
    case 'DRIVER_ACCEPTED':
      return { className: 'badge-accepted', label: 'Driver Accepted', Icon: Ambulance };
    case 'JOURNEY_STARTED':
      return { className: 'badge-enroute', label: 'Journey Started', Icon: Ambulance };
    case 'ARRIVED_AT_PICKUP':
      return { className: 'badge-arrived', label: 'Arrived at Pickup', Icon: MapPin };
    case 'PATIENT_ONBOARD':
      return { className: 'badge-arrived', label: 'Patient Onboard', Icon: User };
    default:
      return { className: 'badge-resolved', label: normalized.replace(/_/g, ' ') || 'Unknown', Icon: CircleDot };
  }
};

const StatusBadge = ({ status, label, size = 'md', showIcon = true }) => {
  const config = getBadgeConfig(status);
  const sizeClass = size === 'sm' ? 'badge-sm' : size === 'lg' ? 'badge-lg' : '';
  const BadgeIcon = config.Icon;

  return (
    <span className={`badge ${config.className} ${sizeClass}`}>
      {showIcon && BadgeIcon && (
        <BadgeIcon size={size === 'sm' ? 14 : 18} strokeWidth={1.8} aria-hidden="true" />
      )}
      <span>{label || config.label}</span>
    </span>
  );
};

export default StatusBadge;