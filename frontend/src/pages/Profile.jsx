import React, { useState, useEffect } from 'react';
import { useNavigate, useInRouterContext } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  LogOut,
  MapPin,
  Save,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import DashboardLayout from '../components/DashboardLayout';
import PatientShell from '../components/patient/PatientShell';
import StatusBadge from '../components/StatusBadge';
import { LoadingState } from '../components/StateComponents';

const bloodGroupOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const ProfileInner = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const isPatient = user?.role === 'PATIENT';
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [thresholds, setThresholds] = useState(null);

  const [formData, setFormData] = useState({
    fullName: '',
    age: '',
    bloodGroup: '',
    phone: '',
    address: '',
    latitude: '',
    longitude: '',
    doctorName: '',
    doctorPhone: '',
    doctorHospital: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    allergies: '',
    medicalConditions: '',
    medications: '',
  });

  const handleProfileLogout = () => {
    logout();
    window.location.replace('/login');
  };

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await API.get('/auth/profile');
      if (res.data) {
        setProfile(res.data);
        setFormData({
          fullName: res.data.fullName || '',
          age: res.data.age != null ? res.data.age : '',
          bloodGroup: res.data.bloodGroup || '',
          phone: res.data.phone || '',
          address: res.data.address || '',
          latitude: res.data.latitude != null ? res.data.latitude : '',
          longitude: res.data.longitude != null ? res.data.longitude : '',
          doctorName: res.data.doctorName || '',
          doctorPhone: res.data.doctorPhone || '',
          doctorHospital: res.data.doctorHospital || '',
          emergencyContactName: res.data.emergencyContactName || '',
          emergencyContactPhone: res.data.emergencyContactPhone || '',
          allergies: res.data.allergies || '',
          medicalConditions: res.data.medicalConditions || '',
          medications: res.data.medications || '',
        });
      }
      API.get('/patients/me/thresholds')
        .then((tRes) => {
          if (tRes?.data) setThresholds(tRes.data);
        })
        .catch(() => {});
    } catch {
      setMessage({ text: 'Unable to load profile data from backend.', type: 'critical' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setMessage({ text: '', type: '' });

      const updates = {
        fullName: formData.fullName,
        age: formData.age !== '' ? parseInt(formData.age, 10) : null,
        bloodGroup: formData.bloodGroup,
        phone: formData.phone,
        address: formData.address,
        latitude: formData.latitude !== '' ? parseFloat(formData.latitude) : null,
        longitude: formData.longitude !== '' ? parseFloat(formData.longitude) : null,
        doctorName: formData.doctorName,
        doctorPhone: formData.doctorPhone,
        doctorHospital: formData.doctorHospital,
        emergencyContactName: formData.emergencyContactName,
        emergencyContactPhone: formData.emergencyContactPhone,
        allergies: formData.allergies,
        medicalConditions: formData.medicalConditions,
        medications: formData.medications,
      };

      await API.put('/auth/profile', updates);
      setMessage({ text: 'Clinical profile updated successfully.', type: 'success' });
      setIsEditing(false);
      fetchProfile();
    } catch (err) {
      setMessage({
        text: err.response?.data?.error || 'Failed to update profile.',
        type: 'critical',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const familyList = profile?.familyMembers || profile?.patientRelationships || [];

  const getProfileTitle = () => {
    switch (user?.role) {
      case 'FAMILY_MEMBER':
        return 'Guardian Profile';
      case 'ADMIN':
      case 'SYSTEM_ADMIN':
        return 'Admin Profile';
      case 'DOCTOR':
        return 'Physician Profile';
      case 'HOSPITAL_ADMIN':
        return 'Hospital Administrator Profile';
      case 'AMBULANCE_DRIVER':
        return 'Ambulance Driver Profile';
      default:
        return 'Profile & Medical Identity';
    }
  };

  const profileBody = (
    <div className="max-w-5xl mx-auto space-y-6">
        {loading ? (
          <LoadingState message="Loading medical profile records..." />
        ) : (
          <>
            {message.text && (
              <div
                className={`px-5 py-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 backdrop-blur-md ${
                  message.type === 'success'
                    ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/90 border-rose-200 text-rose-700'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {message.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{message.text}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMessage({ text: '', type: '' })}
                  className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Profile Identity Header */}
            <div
              className={
                isPatient
                  ? 'rounded-[32px] overflow-hidden text-white shadow-[0_24px_60px_-24px_rgba(11,14,20,0.45)]'
                  : 'bg-white border border-slate-200 rounded-xl overflow-hidden'
              }
            >
              <div
                className={
                  isPatient
                    ? 'px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-5'
                    : 'bg-[#0B172A] px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4'
                }
                style={
                  isPatient
                    ? {
                        background:
                          'linear-gradient(135deg, #0B0E14 0%, #1E293B 55%, #4E6B8A 100%)',
                      }
                    : undefined
                }
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-16 h-16 font-display text-2xl font-bold flex items-center justify-center shrink-0 ${
                      isPatient
                        ? 'rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-white'
                        : 'rounded-xl bg-teal-600 text-white'
                    }`}
                  >
                    {profile?.fullName?.charAt(0)?.toUpperCase() ||
                      user?.fullName?.charAt(0)?.toUpperCase() ||
                      'P'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-semibold tracking-tight text-white truncate">
                      {profile?.fullName || user?.fullName || 'Patient Profile'}
                    </h2>
                    <p className="text-xs text-white/75 font-mono mt-1 truncate">
                      UID: {profile?.uid || user?.uid || 'VG'} · {profile?.email || user?.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={user?.role || 'PATIENT'} size="sm" />
                  <button
                    type="button"
                    onClick={() => setIsEditing(!isEditing)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold cursor-pointer ${
                      isPatient ? 'rounded-full' : 'rounded-lg'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isEditing ? 'Cancel Editing' : 'Edit Profile'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleProfileLogout}
                    data-testid="profile-signout-btn"
                    title="Sign out of VitalGuard"
                    className={`inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer ${
                      isPatient ? 'rounded-full' : 'rounded-lg'
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>

            {isEditing ? (
              <form
                onSubmit={handleSave}
                className={
                  isPatient
                    ? 'bg-white/88 backdrop-blur-xl border border-white rounded-[28px] p-6 sm:p-7 space-y-6 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]'
                    : 'bg-white border border-slate-200 rounded-xl p-6 space-y-6'
                }
              >
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Edit Medical &amp; Contact Information
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Updates are shared with emergency dispatchers and assigned physicians
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      required
                      value={formData.fullName}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Age</label>
                    <input
                      type="number"
                      name="age"
                      value={formData.age}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Blood Group
                    </label>
                    <select
                      name="bloodGroup"
                      value={formData.bloodGroup}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm bg-white"
                    >
                      <option value="">Select Blood Group</option>
                      {bloodGroupOptions.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Personal Phone
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Residential Address
                    </label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      GPS Latitude
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      name="latitude"
                      value={formData.latitude}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      GPS Longitude
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      name="longitude"
                      value={formData.longitude}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Primary Physician Name
                    </label>
                    <input
                      type="text"
                      name="doctorName"
                      value={formData.doctorName}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Physician Emergency Phone
                    </label>
                    <input
                      type="tel"
                      name="doctorPhone"
                      value={formData.doctorPhone}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Associated Hospital Facility
                    </label>
                    <input
                      type="text"
                      name="doctorHospital"
                      value={formData.doctorHospital}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Emergency Contact Name
                    </label>
                    <input
                      type="text"
                      name="emergencyContactName"
                      value={formData.emergencyContactName}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Emergency Contact Phone
                    </label>
                    <input
                      type="tel"
                      name="emergencyContactPhone"
                      value={formData.emergencyContactPhone}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Known Allergies
                    </label>
                    <input
                      type="text"
                      name="allergies"
                      placeholder="e.g., Penicillin, Latex"
                      value={formData.allergies}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Chronic Medical Conditions
                    </label>
                    <input
                      type="text"
                      name="medicalConditions"
                      placeholder="e.g., Hypertension, Type-2 Diabetes"
                      value={formData.medicalConditions}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Current Medications
                    </label>
                    <input
                      type="text"
                      name="medications"
                      placeholder="e.g., Metformin 500mg"
                      value={formData.medications}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    disabled={isSaving}
                    className={`px-5 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer ${
                      isPatient ? 'rounded-full' : 'rounded-lg'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className={`inline-flex items-center gap-2 px-6 py-2.5 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                      isPatient
                        ? 'rounded-full bg-[#0B0E14] hover:bg-slate-800'
                        : 'rounded-lg bg-teal-700 hover:bg-teal-800'
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving Changes...' : 'Save Clinical Profile'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                {/* Personal Information */}
                <div
                  className={
                    isPatient
                      ? 'bg-white/88 backdrop-blur-xl border border-white rounded-[28px] overflow-hidden shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]'
                      : 'bg-white border border-slate-200 rounded-xl overflow-hidden'
                  }
                >
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
                    <User className="w-4 h-4 text-emerald-600" />
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Personal Information
                    </h3>
                  </div>
                  <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Full Name
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {profile?.fullName || user?.fullName || 'Not provided'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Age
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 font-mono">
                        {profile?.age != null ? `${profile.age} years` : 'Not recorded'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Role Category
                      </p>
                      <div className="mt-1">
                        <StatusBadge status={user?.role || 'PATIENT'} size="sm" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Contact & Geolocation */}
                <div
                  className={
                    isPatient
                      ? 'bg-white/88 backdrop-blur-xl border border-white rounded-[28px] overflow-hidden shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]'
                      : 'bg-white border border-slate-200 rounded-xl overflow-hidden'
                  }
                >
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Contact &amp; Location Information
                    </h3>
                  </div>
                  <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Email Address
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 break-all">
                        {profile?.email || user?.email || 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Residential Address
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {profile?.address || 'Not recorded'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        GPS Geolocation
                      </p>
                      <p className="mt-1 text-sm font-mono font-semibold text-slate-700 tabular-nums">
                        {profile?.latitude != null && profile?.longitude != null
                          ? `${Number(profile.latitude).toFixed(4)}, ${Number(profile.longitude).toFixed(4)}`
                          : 'Not recorded'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Medical Information */}
                <div
                  className={
                    isPatient
                      ? 'bg-white/88 backdrop-blur-xl border border-white rounded-[28px] overflow-hidden shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]'
                      : 'bg-white border border-slate-200 rounded-xl overflow-hidden'
                  }
                >
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-emerald-600" />
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Clinical Background &amp; Medical Information
                    </h3>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Blood Group
                        </p>
                        <p className="mt-1 text-base font-bold text-red-700 font-mono">
                          {profile?.bloodGroup || 'Unset'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Assigned Physician
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {profile?.doctorName || 'Not assigned'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Doctor Phone
                        </p>
                        <p className="mt-1 text-sm font-mono text-slate-700">
                          {profile?.doctorPhone || 'Not recorded'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Hospital Affiliation
                        </p>
                        <p className="mt-1 text-sm font-semibold text-teal-700">
                          {profile?.doctorHospital || 'Not recorded'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Known Allergies
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-800">
                          {profile?.allergies || 'None recorded'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Medical Conditions
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-800">
                          {profile?.medicalConditions || 'None recorded'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Current Medications
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-800">
                          {profile?.medications || 'None recorded'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Emergency Contact
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-800">
                          {profile?.emergencyContactName
                            ? `${profile.emergencyContactName}${
                                profile.emergencyContactPhone
                                  ? ` (${profile.emergencyContactPhone})`
                                  : ''
                              }`
                            : profile?.phone || 'Not recorded'}
                        </p>
                      </div>
                    </div>

                    {thresholds &&
                      (thresholds.minHr != null ||
                        thresholds.maxHr != null ||
                        thresholds.minSpo2 != null ||
                        thresholds.maxTemp != null) && (
                        <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200/70 text-xs text-emerald-950">
                          <span className="font-semibold">Custom Physician Vital Thresholds: </span>
                          HR {thresholds.minHr ?? 48}–{thresholds.maxHr ?? 120} bpm · SpO2 ≥{' '}
                          {thresholds.minSpo2 ?? 91}% · Max Temp {thresholds.maxTemp ?? 38.4}°C
                          {thresholds.maxSystolicBp != null &&
                            ` · Max SBP ${thresholds.maxSystolicBp} mmHg`}
                          {thresholds.maxGlucose != null &&
                            ` · Max Glucose ${thresholds.maxGlucose} mg/dL`}
                        </div>
                      )}
                  </div>
                </div>

                {/* Family Links */}
                <div
                  className={
                    isPatient
                      ? 'bg-white/88 backdrop-blur-xl border border-white rounded-[28px] overflow-hidden shadow-[0_14px_34px_-22px_rgba(15,23,42,0.18)]'
                      : 'bg-white border border-slate-200 rounded-xl overflow-hidden'
                  }
                >
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-600" />
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Emergency Contacts &amp; Family Links
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500 font-mono">
                      {familyList.length} linked
                    </span>
                  </div>
                  <div className="p-5">
                    {familyList.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                              <th className="py-2.5 px-3">Name</th>
                              <th className="py-2.5 px-3">Relationship</th>
                              <th className="py-2.5 px-3">Emergency Phone</th>
                              <th className="py-2.5 px-3">Notification Channel</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {familyList.map((f, i) => (
                              <tr key={i}>
                                <td className="py-2.5 px-3 font-semibold text-slate-900">
                                  {f.name || f.familyUser?.fullName || 'Family Contact'}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600">
                                  {f.relationship || 'Family Member'}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-700">
                                  {f.phone || f.familyUser?.phone || 'Not recorded'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <StatusBadge status="ACTIVE" size="sm" />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-slate-800">
                            {profile?.emergencyContactName
                              ? `Emergency Contact: ${profile.emergencyContactName}`
                              : 'No linked family accounts yet'}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {profile?.emergencyContactPhone
                              ? `Phone: ${profile.emergencyContactPhone} · Automated SOS notifications`
                              : 'Share your Patient UID with a Family Guardian account to link live alerts.'}
                          </p>
                        </div>
                        <StatusBadge
                          status={profile?.emergencyContactName ? 'ACTIVE' : 'PENDING'}
                          size="sm"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
    </div>
  );

  if (isPatient) {
    return (
      <PatientShell
        activeTab="profile"
        onNavigate={onNavigate}
        patientContext={{ patientUid: user?.uid }}
      >
        {profileBody}
      </PatientShell>
    );
  }

  return (
    <DashboardLayout
      title={getProfileTitle()}
      subtitle={`${profile?.uid || user?.uid || 'VG'} · ${(user?.role || '').replace(/_/g, ' ')}`}
    >
      {profileBody}
    </DashboardLayout>
  );
};

const ProfileWithRouter = () => {
  const navigate = useNavigate();
  return <ProfileInner onNavigate={navigate} />;
};

const Profile = () => {
  const inRouter = useInRouterContext();
  if (inRouter) return <ProfileWithRouter />;
  return (
    <ProfileInner
      onNavigate={(path) => {
        if (typeof window !== 'undefined') window.location.assign(path);
      }}
    />
  );
};

export default Profile;
