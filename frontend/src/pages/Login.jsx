import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';

const demoAccounts = [
  { email: 'patient@vitaguard.com', role: 'PATIENT', label: 'Patient' },
  { email: 'family01@vitalguard.com', role: 'FAMILY_MEMBER', label: 'Family' },
  { email: 'doctor@vitaguard.com', role: 'DOCTOR', label: 'Doctor' },
  { email: 'hospital-admin@vitalguard.com', role: 'HOSPITAL_ADMIN', label: 'Hosp Admin' },
  { email: 'ambulance-driver@vitalguard.com', role: 'AMBULANCE_DRIVER', label: 'Driver' },
  { email: 'sysadmin@vitaguard.com', role: 'SYSTEM_ADMIN', label: 'SysAdmin' },
];

const Login = () => {
  const { login, bootstrapAdmin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [bootstrapMode, setBootstrapMode] = useState(false);
  const [bootstrapData, setBootstrapData] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
  });

  useEffect(() => {
    let mounted = true;
    try {
      const req = API.get('/auth/bootstrap-status');
      if (req && typeof req.then === 'function') {
        req
          .then((res) => {
            if (mounted) {
              setNeedsBootstrap(Boolean(res?.data?.needsBootstrap));
            }
          })
          .catch(() => { });
      }
    } catch {
      // ignore
    }
    return () => {
      mounted = false;
    };
  }, []);

  const navigateForRole = (role) => {
    switch (role) {
      case 'PATIENT':
        navigate('/user-dashboard');
        break;
      case 'FAMILY_MEMBER':
        navigate('/family-dashboard');
        break;
      case 'DOCTOR':
      case 'HOSPITAL_ADMIN':
      case 'AMBULANCE_DRIVER':
        navigate('/healthcare-dashboard');
        break;
      case 'ADMIN':
      case 'SYSTEM_ADMIN':
        navigate('/admin');
        break;
      default:
        navigate('/healthcare-dashboard');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const userData = await login(email, password);
      navigateForRole(userData.role);
    } catch (err) {
      const msg =
        err?.response?.data?.error || 'Invalid credentials. Please verify your email and password.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await bootstrapAdmin(bootstrapData);
      navigate('/admin');
    } catch (err) {
      const msg = err?.response?.data?.error || 'Failed to initialize System Administrator.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDemo = (demo) => {
    setEmail(demo.email);
    setPassword('password');
    setError('');
  };

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row"
      style={{
        background:
          'radial-gradient(1200px 680px at 8% -10%, rgba(196, 200, 232, 0.55) 0%, transparent 62%), radial-gradient(900px 600px at 96% 6%, rgba(241, 206, 214, 0.48) 0%, transparent 58%), linear-gradient(180deg, #F3F4FA 0%, #F7F7FA 55%, #F2F0F7 100%)',
      }}
    >
      {/* Left Realistic Shield Artwork Panel */}
      <div className="lg:w-[46%] min-h-[380px] text-white p-8 sm:p-12 flex flex-col justify-end items-center text-center relative overflow-hidden lg:m-4 lg:rounded-[32px] bg-[#070B11] shadow-[0_30px_70px_-30px_rgba(11,14,20,0.65)]">
        <img
          src="/vitalguard-login-bg.jpg"
          alt="VitalGuard glass shield blocking an incoming pulse strike"
          className="absolute inset-0 w-full h-full object-cover object-[center_46%] select-none pointer-events-none"
          draggable="false"
        />

        {/* Subtle bottom vignette so simple white text reads cleanly */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,11,17,0.06) 0%, rgba(7,11,17,0.18) 54%, rgba(7,11,17,0.88) 88%, rgba(7,11,17,0.96) 100%)',
          }}
        />

        {/* Simple, clean typography anchored in the dark lower third */}
        <div className="relative z-10 max-w-sm space-y-2.5 pb-2">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
            VitalGuard
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Your guardian angel for health emergencies.
          </p>
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[480px] bg-white/88 backdrop-blur-xl border border-white rounded-[32px] p-7 sm:p-9 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.2)]">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              {bootstrapMode ? 'Initial System Setup' : 'Secure Clinical Gateway'}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-900 tracking-tight">
              {bootstrapMode ? 'Initialize System Administrator' : 'Sign in to VitalGuard'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {bootstrapMode
                ? 'Create the primary administrator account to configure hospitals and clinical staff.'
                : 'Access your patient, family, clinical, or dispatch console'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {bootstrapMode && needsBootstrap ? (
            <form onSubmit={handleBootstrapSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="boot-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Full Name
                </label>
                <input
                  id="boot-name"
                  type="text"
                  required
                  value={bootstrapData.fullName}
                  onChange={(e) => setBootstrapData({ ...bootstrapData, fullName: e.target.value })}
                  placeholder="Dr. System Administrator"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="boot-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Email
                </label>
                <input
                  id="boot-email"
                  type="email"
                  required
                  value={bootstrapData.email}
                  onChange={(e) => setBootstrapData({ ...bootstrapData, email: e.target.value })}
                  placeholder="admin@vitaguard.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="boot-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone (Optional)
                </label>
                <input
                  id="boot-phone"
                  type="tel"
                  value={bootstrapData.phone}
                  onChange={(e) => setBootstrapData({ ...bootstrapData, phone: e.target.value })}
                  placeholder="Contact number"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="boot-pass" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password (min 6 characters)
                </label>
                <input
                  id="boot-pass"
                  type="password"
                  required
                  minLength={6}
                  value={bootstrapData.password}
                  onChange={(e) => setBootstrapData({ ...bootstrapData, password: e.target.value })}
                  placeholder="Create administrator password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Provisioning...' : 'Create System Admin & Continue'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBootstrapMode(false);
                  setError('');
                }}
                className="w-full py-2 px-4 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@vitaguard.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>

              <div>
                <label htmlFor="password-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Authenticating...' : 'Sign In to Portal'}
              </button>
            </form>
          )}

          {needsBootstrap && !bootstrapMode && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <Zap className="w-4 h-4 text-amber-700" />
                  <span>Fresh Database Detected — Setup Required</span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  No System Administrator exists yet. Initialize the first administrator account to register hospitals, doctors, and ambulance units.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBootstrapMode(true);
                    setError('');
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Initialize System Administrator
                </button>
              </div>
            </div>
          )}

          {/* Quick Demo Credentials Switcher */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick Demo Switcher
              </span>
              <span className="text-[11px] font-semibold text-teal-700">Auto-fill credentials</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {demoAccounts.map((d) => {
                const isSelected = email === d.email;
                return (
                  <button
                    key={d.role}
                    type="button"
                    onClick={() => handleSelectDemo(d)}
                    title={`Login as ${d.label}`}
                    className={`px-2.5 py-2 rounded-full border text-xs font-medium truncate transition-all cursor-pointer ${isSelected
                      ? 'bg-[#0B0E14] text-white border-[#0B0E14] shadow-xs'
                      : 'bg-white/80 text-slate-700 border-slate-200/80 hover:bg-white'
                      }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            Need an emergency monitoring account?{' '}
            <Link to="/signup" className="font-semibold text-emerald-700 hover:text-emerald-800 no-underline">
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
