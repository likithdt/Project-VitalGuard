import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertTriangle } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { MapsConfigContext } from './context/MapsConfigContext';
import { LoadingState } from './components/StateComponents';
import Login from './pages/Login';
import Signup from './pages/Signup';
import UserDashboard from './pages/UserDashboard';
import HealthcareDashboard from './pages/HealthcareDashboard';
import FamilyDashboard from './pages/FamilyDashboard';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import SetupPassword from './pages/SetupPassword';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { token, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying clinical session..." />
        </div>
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && (!user || !allowedRoles.includes(user.role))) {
    if (user?.role === 'SYSTEM_ADMIN' || user?.role === 'ADMIN') {
      return <Navigate to="/admin" replace />;
    }
    if (user?.role === 'FAMILY_MEMBER') {
      return <Navigate to="/family-dashboard" replace />;
    }
    if (user?.role === 'PATIENT') {
      return <Navigate to="/user-dashboard" replace />;
    }
    return <Navigate to="/healthcare-dashboard" replace />;
  }

  if (user?.role === 'HOSPITAL_ADMIN' && !user.hospitalId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-8 text-center shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900">Missing Hospital Association</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your Hospital Admin account is not linked to a hospital. Please contact the system administrator to assign you to a hospital.
          </p>
          <p className="text-xs font-mono text-slate-500">
            User: {user.fullName} ({user.email})
          </p>
        </div>
      </div>
    );
  }

  if (user?.role === 'AMBULANCE_DRIVER' && !user.ambulanceId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-8 text-center shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900">Missing Ambulance Association</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your Ambulance Driver account is not linked to an ambulance. Please contact the system administrator to assign you to an ambulance.
          </p>
          <p className="text-xs font-mono text-slate-500">
            User: {user.fullName} ({user.email})
          </p>
        </div>
      </div>
    );
  }

  return children;
};

const RoleFallbackRedirect = () => {
  const { token, user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Loading VitalGuard..." />
        </div>
      </div>
    );
  }
  if (!token || !user) return <Navigate to="/login" replace />;
  if (user.role === 'SYSTEM_ADMIN' || user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.role === 'FAMILY_MEMBER') return <Navigate to="/family-dashboard" replace />;
  if (user.role === 'PATIENT') return <Navigate to="/user-dashboard" replace />;
  return <Navigate to="/healthcare-dashboard" replace />;
};

const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const appContent = (
    <>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-xs">
          Google Maps Platform quota reached — falling back to tactical vector telemetry.
        </div>
      )}
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/setup-password" element={<SetupPassword />} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['SYSTEM_ADMIN', 'ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/system"
            element={
              <ProtectedRoute allowedRoles={['SYSTEM_ADMIN', 'ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={['SYSTEM_ADMIN', 'ADMIN']}>
                <AdminDashboard defaultTab="audit-logs" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/user-dashboard"
            element={
              <ProtectedRoute allowedRoles={['PATIENT', 'FAMILY_MEMBER', 'ADMIN', 'SYSTEM_ADMIN']}>
                <UserDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/family-dashboard"
            element={
              <ProtectedRoute allowedRoles={['FAMILY_MEMBER', 'ADMIN', 'SYSTEM_ADMIN', 'PATIENT']}>
                <FamilyDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute
                allowedRoles={[
                  'PATIENT',
                  'FAMILY_MEMBER',
                  'DOCTOR',
                  'HOSPITAL_ADMIN',
                  'AMBULANCE_DRIVER',
                  'ADMIN',
                  'SYSTEM_ADMIN',
                ]}
              >
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/healthcare-dashboard"
            element={
              <ProtectedRoute
                allowedRoles={['DOCTOR', 'HOSPITAL_ADMIN', 'AMBULANCE_DRIVER', 'ADMIN', 'SYSTEM_ADMIN']}
              >
                <HealthcareDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<RoleFallbackRedirect />} />
        </Routes>
      </Router>
    </>
  );

  const hasApiKey = GOOGLE_MAPS_API_KEY.length > 0;
  return (
    <MapsConfigContext.Provider value={{ hasApiKey }}>
      {hasApiKey ? (
        <APIProvider
          apiKey={GOOGLE_MAPS_API_KEY}
          libraries={['marker', 'routes']}
          language="en"
          region="US"
        >
          {appContent}
        </APIProvider>
      ) : (
        appContent
      )}
    </MapsConfigContext.Provider>
  );
}

export default App;
