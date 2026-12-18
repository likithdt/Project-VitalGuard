import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  User,
  Users,
  Stethoscope,
  Building2,
  Ambulance,
  Zap,
  Shield,
  Lock,
  AlertTriangle,
  Eye,
  EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Login - Section 20
 * Full-screen split healthcare command login gateway
 */

const demoAccounts = [
  { email: 'patient@vitaguard.com', role: 'PATIENT', label: 'Patient', Icon: User },
  { email: 'family@vitaguard.com', role: 'FAMILY_MEMBER', label: 'Family (Priya)', Icon: Users },
  { email: 'doctor@vitaguard.com', role: 'DOCTOR', label: 'Doctor', Icon: Stethoscope },
  { email: 'hospital-admin@vitalguard.com', role: 'HOSPITAL_ADMIN', label: 'Hospital Admin', Icon: Building2 },
  { email: 'ambulance-driver@vitalguard.com', role: 'AMBULANCE_DRIVER', label: 'Driver', Icon: Ambulance },
  { email: 'sysadmin@vitaguard.com', role: 'SYSTEM_ADMIN', label: 'SysAdmin', Icon: Zap },
];

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const userData = await login(email, password);
      switch (userData.role) {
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
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials. Please verify your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDemo = (demo) => {
    setEmail(demo.email);
    setPassword('password');
    setError('');
  };

  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="login-page">
      {/* Left Decorative Visual Panel */}
      <aside className="login-visual-panel" aria-hidden="true">
        <svg
          className="login-visual-svg"
          viewBox="0 0 900 1000"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <linearGradient id="login-grid-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.35" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.7" />
            </linearGradient>
            <mask id="login-grid-mask">
              <rect width="900" height="1000" fill="url(#login-grid-fade)" />
            </mask>
            <radialGradient id="login-ambient-glow" cx="54%" cy="48%" r="52%">
              <stop offset="0%" stopColor="#0FA593" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#2F5BFF" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#071230" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="login-ecg-fade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.08" />
              <stop offset="18%" stopColor="#2DD4BF" stopOpacity="0.85" />
              <stop offset="82%" stopColor="#2DD4BF" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          {/* Subtle ambient depth */}
          <rect width="900" height="1000" fill="url(#login-ambient-glow)" />

          {/* Faint city road grid fading toward the top */}
          <g mask="url(#login-grid-mask)">
            {/* Secondary street grid */}
            <g stroke="#93C5FD" strokeWidth="1" strokeOpacity="0.09">
              <line x1="90" y1="0" x2="90" y2="1000" />
              <line x1="180" y1="0" x2="180" y2="1000" />
              <line x1="270" y1="0" x2="270" y2="1000" />
              <line x1="360" y1="0" x2="360" y2="1000" />
              <line x1="450" y1="0" x2="450" y2="1000" />
              <line x1="540" y1="0" x2="540" y2="1000" />
              <line x1="630" y1="0" x2="630" y2="1000" />
              <line x1="720" y1="0" x2="720" y2="1000" />
              <line x1="810" y1="0" x2="810" y2="1000" />
              <line x1="0" y1="140" x2="900" y2="140" />
              <line x1="0" y1="220" x2="900" y2="220" />
              <line x1="0" y1="300" x2="900" y2="300" />
              <line x1="0" y1="380" x2="900" y2="380" />
              <line x1="0" y1="460" x2="900" y2="460" />
              <line x1="0" y1="540" x2="900" y2="540" />
              <line x1="0" y1="620" x2="900" y2="620" />
              <line x1="0" y1="700" x2="900" y2="700" />
              <line x1="0" y1="780" x2="900" y2="780" />
              <line x1="0" y1="860" x2="900" y2="860" />
            </g>

            {/* Primary arterial avenues */}
            <g stroke="#BFDBFE" strokeWidth="1.75" strokeOpacity="0.16">
              <line x1="210" y1="0" x2="210" y2="1000" />
              <line x1="495" y1="0" x2="495" y2="1000" />
              <line x1="705" y1="0" x2="705" y2="1000" />
              <line x1="0" y1="275" x2="900" y2="275" />
              <line x1="0" y1="515" x2="900" y2="515" />
              <line x1="0" y1="675" x2="900" y2="675" />
              <line x1="40" y1="760" x2="860" y2="220" strokeOpacity="0.10" />
              <line x1="120" y1="900" x2="780" y2="440" strokeOpacity="0.08" />
            </g>
          </g>

          {/* Route glow underlay */}
          <path
            d="M 195 675 L 360 675 L 360 515 L 495 515 L 495 380 L 705 380 L 705 275"
            stroke="#0FA593"
            strokeWidth="11"
            strokeOpacity="0.22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Animated teal dashed route line */}
          <path
            className="login-route-path"
            d="M 195 675 L 360 675 L 360 515 L 495 515 L 495 380 L 705 380 L 705 275"
            stroke="#2DD4BF"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="12 10"
          />

          {/* Ambulance start dot */}
          <g>
            <circle cx="195" cy="675" r="16" fill="#0FA593" fillOpacity="0.22" />
            <circle cx="195" cy="675" r="7.5" fill="#14B8A6" stroke="#FFFFFF" strokeWidth="2.5" />
          </g>

          {/* Pulsing red emergency marker with two staggered rings */}
          <g>
            <circle
              className="login-pulse-ring login-pulse-ring-1"
              cx="495"
              cy="515"
              r="14"
              stroke="#EF4444"
              strokeWidth="2"
            />
            <circle
              className="login-pulse-ring login-pulse-ring-2"
              cx="495"
              cy="515"
              r="14"
              stroke="#EF4444"
              strokeWidth="2"
            />
            <circle cx="495" cy="515" r="13" fill="#E5484D" fillOpacity="0.24" />
            <circle cx="495" cy="515" r="7" fill="#E5484D" stroke="#FFFFFF" strokeWidth="2.2" />
          </g>

          {/* White hospital square destination */}
          <g>
            <rect x="685" y="255" width="40" height="40" rx="11" fill="#FFFFFF" fillOpacity="0.16" />
            <rect x="691" y="261" width="28" height="28" rx="7" fill="#FFFFFF" />
            <path
              d="M705 268.5 V281.5 M698.5 275 H711.5"
              stroke="#0B2252"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>

          {/* Faint teal heartbeat (ECG) line across the lower part */}
          <path
            d="M 0 855 L 150 855 L 178 855 L 194 824 L 210 888 L 228 794 L 246 896 L 262 842 L 278 855 L 430 855 L 458 855 L 474 826 L 490 886 L 508 798 L 526 894 L 542 844 L 558 855 L 710 855 L 738 855 L 754 824 L 770 888 L 788 794 L 806 896 L 822 842 L 838 855 L 900 855"
            stroke="url(#login-ecg-fade)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.28"
          />
        </svg>

        {/* Top-left Brand Header (Only text on left panel) */}
        <div className="login-visual-brand">
          <div className="login-brand-tile">
            <Shield size={22} strokeWidth={1.85} />
          </div>
          <div>
            <div className="login-visual-brand-title">VitalGuard</div>
            <div className="login-visual-brand-sub">Emergency Healthcare Command</div>
          </div>
        </div>
      </aside>

      {/* Right Authentication Panel */}
      <div className="login-auth-panel">
        <div className="login-auth-dots" aria-hidden="true" />

        {/* Mobile/Tablet Logo Header (< 1000px only) */}
        <header className="login-mobile-header">
          <div className="login-brand-tile login-brand-tile-sm" aria-hidden="true">
            <Shield size={20} strokeWidth={1.85} />
          </div>
          <div>
            <div className="login-mobile-brand-title">VitalGuard</div>
            <div className="login-mobile-brand-sub">Emergency Healthcare Command</div>
          </div>
        </header>

        <main className="login-form-main">
          <div className="login-form-container">
            <div className="login-badge">
              <Lock size={13} strokeWidth={1.9} aria-hidden="true" />
              <span>Secure clinical gateway</span>
            </div>

            <h1 className="login-heading">Welcome to VitalGuard</h1>
            <p className="login-subtext">
              Sign in to your clinical or patient emergency account
            </p>

            {error && (
              <div className="login-error" role="alert">
                <AlertTriangle size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form className="login-form" onSubmit={handleSubmit}>
              <div className="login-field-group">
                <label className="login-label" htmlFor="email-input">
                  Email Address
                </label>
                <input
                  id="email-input"
                  type="email"
                  className="login-input"
                  placeholder="name@vitaguard.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="login-field-group-last">
                <label className="login-label" htmlFor="password-input">
                  Password
                </label>
                <div className="login-input-wrap">
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    className="login-input login-input-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="login-eye-btn"
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <EyeOff size={18} strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="login-submit-btn"
                disabled={loading}
              >
                {loading ? 'Authenticating...' : 'Sign in to portal'}
              </button>
            </form>

            {/* Quick Demo Role Switcher */}
            <div className="login-switcher-wrap">
              <div className="login-switcher-header">
                <span className="login-switcher-title">Quick demo role switcher</span>
                <button
                  type="button"
                  onClick={() => handleSelectDemo(demoAccounts[0])}
                  className="login-autofill-btn"
                >
                  Auto-fill test login
                </button>
              </div>
              <div className="login-role-grid">
                {demoAccounts.map(d => {
                  const isSelected = email === d.email;
                  const DemoIcon = d.Icon;
                  return (
                    <button
                      key={d.role}
                      type="button"
                      onClick={() => handleSelectDemo(d)}
                      className={`login-role-tile ${isSelected ? 'selected' : ''}`}
                      aria-pressed={isSelected}
                      title={`Login as ${d.label}`}
                    >
                      <DemoIcon size={18} strokeWidth={1.8} aria-hidden="true" />
                      <span className="login-role-label">{d.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Create Account Link */}
            <div className="login-signup-prompt">
              Need an emergency monitoring account?{' '}
              <Link to="/signup" className="login-signup-link">
                Create Patient Account
              </Link>
            </div>
          </div>
        </main>

        {/* Bottom Trust Footer */}
        <footer className="login-footer">
          <Lock size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>Protected by Role-Based Clinical Authorization · HIPAA &amp; SOC2 Ready</span>
        </footer>
      </div>
    </div>
  );
};

export default Login;
