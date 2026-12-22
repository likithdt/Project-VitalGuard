import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AlertCircle, MapPin, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { VitalGuardMark } from '../components/Sidebar';

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const Signup = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'PATIENT',
    fullName: '',
    age: '',
    bloodGroup: 'O+',
    phone: '',
    address: '',
    latitude: 12.9716,
    longitude: 77.5946,
    doctorName: '',
    doctorPhone: '',
    doctorHospital: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : parseFloat(value)) : value,
    }));
  };

  const handleGeoLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        }));
      },
      () => {}
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const submitData = { ...formData };
      if (submitData.age === '') delete submitData.age;
      if (submitData.latitude === '') delete submitData.latitude;
      if (submitData.longitude === '') delete submitData.longitude;

      const userData = await register(submitData);
      if (userData.role === 'FAMILY_MEMBER') {
        navigate('/family-dashboard');
      } else if (userData.role === 'PATIENT') {
        navigate('/user-dashboard');
      } else {
        navigate('/healthcare-dashboard');
      }
    } catch (err) {
      const msg = err?.response?.data?.error || 'Registration failed. Please check your inputs.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6"
      style={{
        background:
          'radial-gradient(1200px 680px at 8% -10%, rgba(196, 200, 232, 0.55) 0%, transparent 62%), radial-gradient(900px 600px at 96% 6%, rgba(241, 206, 214, 0.48) 0%, transparent 58%), linear-gradient(180deg, #F3F4FA 0%, #F7F7FA 55%, #F2F0F7 100%)',
      }}
    >
      <div className="w-full max-w-2xl bg-white/88 backdrop-blur-xl border border-white rounded-[32px] p-7 sm:p-9 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.2)]">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <VitalGuardMark className="w-11 h-11 shrink-0" />
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Create VitalGuard Account
              </h1>
              <p className="text-xs text-slate-500">
                Register for continuous vitals monitoring and SOS coverage
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 no-underline whitespace-nowrap"
          >
            Sign in instead
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Role & Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fullName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                required
                value={formData.fullName}
                onChange={handleChange}
                placeholder="e.g., Rahul Sharma"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Account Role
              </label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              >
                <option value="PATIENT">Patient</option>
                <option value="FAMILY_MEMBER">Family Guardian</option>
              </select>
            </div>
          </div>

          {/* Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                value={formData.password}
                onChange={handleChange}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          {/* Demographics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {formData.role === 'PATIENT' && (
              <>
                <div>
                  <label htmlFor="age" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Age
                  </label>
                  <input
                    id="age"
                    name="age"
                    type="number"
                    min={1}
                    max={120}
                    value={formData.age}
                    onChange={handleChange}
                    placeholder="Age"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="bloodGroup" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Blood Group
                  </label>
                  <select
                    id="bloodGroup"
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  >
                    {bloodGroups.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div className={formData.role === 'PATIENT' ? '' : 'sm:col-span-3'}>
              <label htmlFor="phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone Number
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          {/* Address & GPS */}
          <div>
            <label htmlFor="address" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Residential / Dispatch Address
            </label>
            <div className="flex gap-2">
              <input
                id="address"
                name="address"
                type="text"
                required
                value={formData.address}
                onChange={handleChange}
                placeholder="Street, Apartment, City, State"
                className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
              <button
                type="button"
                onClick={handleGeoLocation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                <span>Detect GPS</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="latitude" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Latitude
              </label>
              <input
                id="latitude"
                name="latitude"
                type="number"
                step="any"
                required
                value={formData.latitude}
                onChange={handleChange}
                placeholder="12.9716"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="longitude" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Longitude
              </label>
              <input
                id="longitude"
                name="longitude"
                type="number"
                step="any"
                required
                value={formData.longitude}
                onChange={handleChange}
                placeholder="77.5946"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          {/* Primary Doctor Referral (Patient Only) */}
          {formData.role === 'PATIENT' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Stethoscope className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Primary Doctor Referral</span>
                </span>
                <span className="text-[11px] font-medium text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                  Optional
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="doctorName" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Doctor Name
                  </label>
                  <input
                    id="doctorName"
                    name="doctorName"
                    type="text"
                    value={formData.doctorName}
                    onChange={handleChange}
                    placeholder="Dr. Anirudh Kulkarni"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="doctorPhone" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Doctor Phone
                  </label>
                  <input
                    id="doctorPhone"
                    name="doctorPhone"
                    type="tel"
                    value={formData.doctorPhone}
                    onChange={handleChange}
                    placeholder="+91 9880123456"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="doctorHospital" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Associated Hospital
                  </label>
                  <input
                    id="doctorHospital"
                    name="doctorHospital"
                    type="text"
                    value={formData.doctorHospital}
                    onChange={handleChange}
                    placeholder="Apollo Hospital"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B0E14] hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Creating Account...' : 'Register & Enter Portal'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Signup;
