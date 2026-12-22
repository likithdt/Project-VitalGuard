import React from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import './index.css';

if (typeof window !== 'undefined') {
  window.gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const originalConsoleError = console.error.bind(console);
  console.error = (...args) => {
    const joined = args.map((a) => (typeof a === 'string' ? a : a?.message || '')).join(' ');
    if (
      joined.includes('RESOURCE_EXHAUSTED') ||
      joined.includes('OverQuotaMapError') ||
      joined.includes('OVER_QUERY_LIMIT')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    originalConsoleError(...args);
  };
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
