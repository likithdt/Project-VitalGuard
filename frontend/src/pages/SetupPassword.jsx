import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import API from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { VitalGuardMark } from '../components/Sidebar';

export default function SetupPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [verifying, setVerifying] = useState(true);
  const [tokenDetails, setTokenDetails] = useState(null);
  const [verifyError, setVerifyError] = useState(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setVerifying(false);
      setVerifyError(
        'No setup token provided. Please use the activation link provided by your System Administrator.'
      );
      return;
    }

    const verify = async () => {
      try {
        setVerifying(true);
        const res = await API.get(`/auth/setup-password?token=${encodeURIComponent(token)}`);
        setTokenDetails(res.data);
      } catch (err) {
        setVerifyError(
          err.response?.data?.error || 'Password setup link is invalid or has expired.'
        );
      } finally {
        setVerifying(false);
      }
    };

    verify();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!newPassword || newPassword.length < 6) {
      setSubmitError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    try {
      setSubmitting(true);
      await API.post('/auth/setup-password', { token, newPassword });
      setSuccess(true);
    } catch (err) {
      setSubmitError(err.response?.data?.error || 'Failed to set password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const getPasswordStrength = () => {
    if (!newPassword) return 0;
    let score = 0;
    if (newPassword.length >= 6) score += 33;
    if (newPassword.length >= 8) score += 33;
    if (/[A-Z]/.test(newPassword) && /[0-9!@#$%^&*]/.test(newPassword)) score += 34;
    return score;
  };

  const strength = getPasswordStrength();

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{
        background:
          'radial-gradient(1200px 680px at 8% -10%, rgba(196, 200, 232, 0.55) 0%, transparent 62%), radial-gradient(900px 600px at 96% 6%, rgba(241, 206, 214, 0.48) 0%, transparent 58%), linear-gradient(180deg, #F3F4FA 0%, #F7F7FA 55%, #F2F0F7 100%)',
      }}
    >
      <div className="w-full max-w-md bg-white/88 backdrop-blur-xl border border-white rounded-[32px] p-7 sm:p-8 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.2)] space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <VitalGuardMark className="w-11 h-11 shrink-0" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Account Activation
            </p>
            <h1 className="font-display text-lg font-bold text-slate-900">
              Configure Staff Password
            </h1>
          </div>
        </div>

        {verifying && (
          <div className="py-8 flex flex-col items-center gap-3 text-center">
            <div className="w-6 h-6 border-2 border-slate-200 border-t-emerald-600 rounded-full animate-spin" />
            <p className="text-xs text-slate-500">Verifying activation token...</p>
          </div>
        )}

        {!verifying && verifyError && (
          <div className="space-y-4">
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Link Expired or Invalid</p>
                <p className="mt-1">{verifyError}</p>
              </div>
            </div>
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center py-2.5 px-4 rounded-lg bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold no-underline"
            >
              Return to Sign In
            </Link>
          </div>
        )}

        {!verifying && !verifyError && success && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Password Set Successfully</span>
              </div>
              <p className="text-emerald-700 leading-relaxed">
                Your account is now active with verified credentials. You can now sign in to access your clinical console.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0B0E14] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Proceed to Sign In
            </button>
          </div>
        )}

        {!verifying && !verifyError && !success && tokenDetails && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Verified Account
                </span>
                <StatusBadge status={tokenDetails.role} size="sm" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {tokenDetails.fullName || tokenDetails.email}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{tokenDetails.email}</p>
            </div>

            {submitError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoFocus
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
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

                {newPassword && (
                  <div className="mt-2 space-y-1">
                    <div className="h-1 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          strength > 70
                            ? 'bg-emerald-600'
                            : strength > 35
                            ? 'bg-amber-500'
                            : 'bg-red-600'
                        }`}
                        style={{ width: `${strength}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Strength</span>
                      <span>
                        {strength > 70 ? 'Strong' : strength > 35 ? 'Moderate' : 'Weak (min 6 chars)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0B0E14] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Setting Password...' : 'Activate Account & Save Password'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
