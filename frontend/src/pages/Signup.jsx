import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Shield,
  Siren,
  Building2,
  Users,
  User,
  MapPin,
  Satellite,
  Stethoscope,
  Check
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Signup = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'PATIENT',
    fullName: '',
    age: '',
    bloodGroup: '',
    address: '',
    latitude: 12.9716,
    longitude: 77.5946,
    doctorName: '',
    doctorPhone: '',
    doctorHospital: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : parseFloat(value)) : value
    }));
  };

  const handleGeoLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData((prev) => ({
            ...prev,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          }));
        },
        () => alert('Could not fetch location. Using default coordinates.')
      );
    } else {
      alert('Geolocation is not supported by your browser.');
    }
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
      if (userData.role === 'PATIENT' || userData.role === 'FAMILY_MEMBER') {
        navigate('/user-dashboard');
      } else {
        navigate('/healthcare-dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const roleOptions = [
    { value: 'PATIENT', label: 'Patient' },
    { value: 'FAMILY_MEMBER', label: 'Family Member' },
  ];

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      background: 'var(--color-bg-main)',
      padding: 'var(--space-8) var(--space-4)',
    }}>
      <div style={{ 
        width: '100%', 
        maxWidth: '760px',
      }}>
        {/* Signup Card */}
        <div className="card" style={{ 
          padding: 'var(--space-8)', 
          borderRadius: '16px'
        }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
            <div style={{ 
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              margin: '0 auto var(--space-4)',
              background: 'linear-gradient(135deg, var(--blue) 0%, var(--teal) 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 14px rgba(14, 26, 51, 0.18)'
            }}>
              <Shield size={18} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 12px',
              borderRadius: '999px',
              background: 'var(--teal-bg)',
              color: 'var(--teal-ink)',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: 'var(--space-2)'
            }}>
              Clinical emergency network
            </div>
            <h1 style={{ 
              fontSize: '26px', 
              fontWeight: 800,
              color: 'var(--ink)',
              letterSpacing: '-0.02em',
              marginBottom: '6px',
            }}>
              Create VitalGuard Account
            </h1>
            <p style={{ 
              fontSize: '14px', 
              color: 'var(--mute)',
              maxWidth: '460px',
              margin: '0 auto'
            }}>
              Register for continuous biometric telemetry, automated emergency SOS dispatch, and specialist physician coordination
            </p>
          </div>

          {/* Error */}
          {error && (
            <div style={{
              padding: '12px 16px',
              borderRadius: '10px',
              backgroundColor: 'var(--red-bg)',
              border: '1px solid var(--red)',
              color: 'var(--red-ink)',
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: 'var(--space-5)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }} role="alert">
              <Siren size={18} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <strong style={{ display: 'block' }}>Registration Failed</strong>
                <span>{error}</span>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
            {/* Account Type Selector */}
            <div className="form-group">
              <label className="form-label">Select Account Role</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                {roleOptions.map((role) => {
                  const isSelected = formData.role === role.value;
                  return (
                    <label 
                      key={role.value}
                      style={{ 
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 'var(--space-3)',
                        padding: 'var(--space-4)',
                        border: `2px solid ${isSelected ? 'var(--blue)' : 'var(--line)'}`,
                        borderRadius: '14px',
                        background: isSelected ? 'var(--blue-bg)' : 'var(--card)',
                        cursor: 'pointer',
                        transition: 'all var(--transition-fast)'
                      }}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={role.value}
                        checked={isSelected}
                        onChange={handleChange}
                        style={{ marginTop: '3px', accentColor: 'var(--blue)' }}
                      />
                      <div>
                        <div style={{ 
                          fontSize: '14px', 
                          fontWeight: 700, 
                          color: isSelected ? 'var(--blue-ink)' : 'var(--ink)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          {role.value === 'PATIENT' ? (
                            <>
                              <Building2 size={18} strokeWidth={1.8} aria-hidden="true" />
                              <span>Patient Account</span>
                            </>
                          ) : (
                            <>
                              <Users size={18} strokeWidth={1.8} aria-hidden="true" />
                              <span>Family Guardian</span>
                            </>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>
                          {role.value === 'PATIENT' ? 'Personal vitals monitoring, SOS trigger & health records' : 'Monitor linked family members & receive active alerts'}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Personal Information */}
            <div style={{
              background: 'var(--surface-subtle)',
              border: '1px solid var(--line)',
              borderRadius: '14px',
              padding: 'var(--space-5)'
            }}>
              <h3 style={{ 
                fontSize: '15px', 
                fontWeight: 700,
                color: 'var(--ink)',
                marginBottom: 'var(--space-4)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <User size={18} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
                <span>Personal & Account Credentials</span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-4)' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="fullName">Full Name</label>
                  <input
                    type="text"
                    id="fullName"
                    name="fullName"
                    className="form-input"
                    placeholder="e.g. Rahul Sharma"
                    value={formData.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="email">Email Address</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    className="form-input"
                    placeholder="name@email.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="password">Password</label>
                  <input
                    type="password"
                    id="password"
                    name="password"
                    className="form-input"
                    placeholder="•••••••• (min 8 chars)"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    minLength={8}
                  />
                </div>

                {formData.role === 'PATIENT' && (
                  <>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="age">Age</label>
                      <input
                        type="number"
                        id="age"
                        name="age"
                        className="form-input"
                        placeholder="e.g. 45"
                        value={formData.age}
                        onChange={handleChange}
                        min="1"
                        max="120"
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="bloodGroup">Blood Group</label>
                      <select
                        id="bloodGroup"
                        name="bloodGroup"
                        className="form-select"
                        value={formData.bloodGroup}
                        onChange={handleChange}
                      >
                        <option value="">Select Blood Group</option>
                        {bloodGroups.map(bg => (
                          <option key={bg} value={bg}>{bg}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Contact & Location Information */}
            <div style={{
              background: 'var(--surface-subtle)',
              border: '1px solid var(--line)',
              borderRadius: '14px',
              padding: 'var(--space-5)'
            }}>
              <h3 style={{ 
                fontSize: '15px', 
                fontWeight: 700,
                color: 'var(--ink)',
                marginBottom: 'var(--space-4)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <MapPin size={18} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
                <span>Contact & Emergency Geolocation</span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-4)' }}>
                <div className="form-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                  <label className="form-label" htmlFor="address">Physical Residence Address</label>
                  <input
                    type="text"
                    id="address"
                    name="address"
                    className="form-input"
                    placeholder="Street address, Apartment, City, State"
                    value={formData.address}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Emergency Dispatch GPS Coordinates</label>
                    <span style={{ fontSize: '11px', color: 'var(--color-teal)', fontWeight: 700 }}>Ensures sub-minute ambulance routing</span>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      step="any"
                      name="latitude"
                      className="form-input"
                      placeholder="Latitude (e.g. 12.9716)"
                      value={formData.latitude}
                      onChange={handleChange}
                      required
                      style={{ flex: 1, minWidth: '140px' }}
                    />
                    <input
                      type="number"
                      step="any"
                      name="longitude"
                      className="form-input"
                      placeholder="Longitude (e.g. 77.5946)"
                      value={formData.longitude}
                      onChange={handleChange}
                      required
                      style={{ flex: 1, minWidth: '140px' }}
                    />
                    <button 
                      type="button" 
                      onClick={handleGeoLocation}
                      className="btn btn-secondary"
                      style={{ height: '42px', padding: '0 var(--space-4)', fontWeight: 700, gap: '6px' }}
                      title="Auto-detect current GPS coordinates"
                    >
                      <Satellite size={18} strokeWidth={1.8} aria-hidden="true" />
                      <span>Auto-Detect GPS</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Primary Doctor Referral (Patient only) */}
            {formData.role === 'PATIENT' && (
              <div style={{
                background: 'var(--surface-subtle)',
                border: '1px solid var(--line)',
                borderRadius: '14px',
                padding: 'var(--space-5)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
                  <h3 style={{ 
                    fontSize: '15px', 
                    fontWeight: 700,
                    color: 'var(--ink)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    margin: 0
                  }}>
                    <Stethoscope size={18} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
                    <span>Primary Doctor Referral</span>
                  </h3>
                  <span style={{ fontSize: '12px', color: 'var(--mute)', background: 'var(--card)', padding: '2px 8px', borderRadius: '6px', border: '1px solid var(--line)' }}>Optional</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="doctorName">Doctor Name</label>
                    <input
                      type="text"
                      id="doctorName"
                      name="doctorName"
                      className="form-input"
                      placeholder="e.g. Dr. Anirudh Kulkarni"
                      value={formData.doctorName}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="doctorPhone">Doctor Phone</label>
                    <input
                      type="tel"
                      id="doctorPhone"
                      name="doctorPhone"
                      className="form-input"
                      placeholder="e.g. +91 9880123456"
                      value={formData.doctorPhone}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="doctorHospital">Associated Hospital</label>
                    <input
                      type="text"
                      id="doctorHospital"
                      name="doctorHospital"
                      className="form-input"
                      placeholder="e.g. Apollo Hospital"
                      value={formData.doctorHospital}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Submit */}
            <button 
              type="submit" 
              className="btn btn-blue btn-lg w-full"
              disabled={loading}
              style={{
                padding: '14px',
                fontSize: '1rem',
                fontWeight: 800,
                marginTop: 'var(--space-2)',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.28)'
              }}
            >
              {loading ? 'Creating VitalGuard Account...' : (
                <>
                  <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>Complete Registration & Open Dashboard</span>
                </>
              )}
            </button>
          </form>

          {/* Footer */}
          <div style={{ textAlign: 'center', marginTop: 'var(--space-6)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            Already registered on VitalGuard?{' '}
            <Link to="/login" style={{ color: 'var(--color-secondary)', fontWeight: 700, textDecoration: 'none' }}>
              Sign In to Your Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;