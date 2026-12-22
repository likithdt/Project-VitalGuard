import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import useLiveGpsTracking from '../services/useLiveGpsTracking';
import { getDrivingRoute, calcHaversineDistance } from '../services/routing';
import StatusBadge from './StatusBadge';
import API from '../services/api';
import { useGoogleMapsReady, buildPinIcon, VITALGUARD_MAP_STYLES } from '../services/useGoogleMapsReady';

/**
 * LiveRouteTracker Component
 * 
 * Comprehensive Live GPS Route Tracking and Navigation Interface:
 * - Real-time browser GPS tracking with continuous watchPosition updates
 * - Moving live user marker with direction heading and pulsing radar beacon
 * - Solid two-tone route polylines:
 *     * Travelled path: Solid teal (#0D9488) line tracing exact breadcrumbs
 *     * Remaining navigation path: Dashed blue (#2563EB) road line calculated via OSRM
 * - Telemetry Dashboard HUD:
 *     * Current Latitude and Longitude
 *     * Current Speed (km/h)
 *     * Distance Travelled (km)
 *     * Active Tracking Duration (hh:mm:ss)
 *     * Estimated Arrival Time (ETA) to target hospital
 *     * Live Tracking Status (ACTIVE, STOPPED, GPS ERROR, REQUESTING)
 * - Start / Stop / Reset controls with completed route preservation
 * - Multi-provider map rendering (Google Maps JavaScript API with tactical vector canvas fallback)
 */

// Default emergency hospitals in Bangalore metropolitan region
const DEFAULT_HOSPITALS = [
  { id: 'hosp-1', name: 'City General Hospital', address: 'Emergency Medical Center, MG Road', lat: 12.9800, lng: 77.6000 },
  { id: 'hosp-2', name: 'Apollo Emergency Medical Center', address: 'Bannerghatta Road, 3rd Block', lat: 12.9345, lng: 77.6101 },
  { id: 'hosp-3', name: 'Manipal Hospital Care Unit', address: 'Old Airport Road, HAL', lat: 12.9585, lng: 77.6500 },
  { id: 'hosp-4', name: 'Fortis Healthcare Hospital', address: 'Cunningham Road, Vasanth Nagar', lat: 12.9902, lng: 77.5950 }
];

const formatDuration = (totalSeconds) => {
  if (!totalSeconds || totalSeconds < 0) return '00:00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

const formatCoord = (val, type) => {
  if (val == null || isNaN(val)) return '—';
  const abs = Math.abs(val).toFixed(5);
  if (type === 'lat') return `${abs}° ${val >= 0 ? 'N' : 'S'}`;
  if (type === 'lng') return `${abs}° ${val >= 0 ? 'E' : 'W'}`;
  return val.toFixed(5);
};

const LiveRouteTracker = ({
  user = null,
  activeEmergency = null,
  initialDestination = null,
  onLocationUpdate = null
}) => {
  // Use our specialized live GPS tracking hook
  const {
    isTracking,
    gpsStatus,
    gpsError,
    currentCoords,
    startCoords,
    breadcrumbs,
    distanceTravelledKm,
    durationSeconds,
    currentSpeedKmH,
    lastGpsTimestamp,
    startLiveTracking,
    stopLiveTracking,
    resetTracking
  } = useLiveGpsTracking({
    enableBackendSync: true,
    backendSyncIntervalMs: 10000,
    minDistanceFilterMeters: 2.0
  });

  const [followUser, setFollowUser] = useState(true);
  const { ready: googleMapsReady, hasApiKey: mapsHasApiKey } = useGoogleMapsReady();
  const [mapProvider, setMapProvider] = useState('initializing'); // 'google' | 'canvas'
  const [hospitals, setHospitals] = useState(DEFAULT_HOSPITALS);
  const [detectedLocation, setDetectedLocation] = useState(() => {
    if (user?.latitude != null && user?.longitude != null) {
      return { latitude: Number(user.latitude), longitude: Number(user.longitude), source: 'profile' };
    }
    return null;
  });
  const [autoSelectMode, setAutoSelectMode] = useState(
    () => !(initialDestination?.id || activeEmergency?.hospitalId)
  );
  const [selectedDestinationId, setSelectedDestinationId] = useState(() => {
    if (initialDestination?.id) return String(initialDestination.id);
    if (activeEmergency?.hospitalId) return String(activeEmergency.hospitalId);
    return '';
  });
  const autoFitDoneRef = useRef(false);

  // Auto-detect patient location once on mount (without starting full continuous tracking)
  useEffect(() => {
    let active = true;
    if (currentCoords) return undefined;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return undefined;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active || !pos?.coords) return;
        setDetectedLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null,
          source: 'gps',
        });
      },
      () => {
        // Permission denied or unavailable; keep profile coords if present, else stay empty
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );

    return () => { active = false; };
  }, [currentCoords]);

  // Active patient origin: live GPS tracking coords first, otherwise auto-detected/profile coords
  const activeOrigin = useMemo(() => {
    if (currentCoords?.latitude != null && currentCoords?.longitude != null) {
      return {
        latitude: Number(currentCoords.latitude),
        longitude: Number(currentCoords.longitude),
        heading: currentCoords.heading || 0,
        accuracy: currentCoords.accuracy,
        isLive: true,
      };
    }
    if (detectedLocation?.latitude != null && detectedLocation?.longitude != null) {
      return {
        latitude: Number(detectedLocation.latitude),
        longitude: Number(detectedLocation.longitude),
        heading: 0,
        accuracy: detectedLocation.accuracy ?? null,
        isLive: false,
      };
    }
    return null;
  }, [currentCoords, detectedLocation]);

  // Automatically find nearest suitable hospital (prefers hospitals with availableBeds > 0)
  const nearestSuitable = useMemo(() => {
    if (!activeOrigin || hospitals.length === 0) return null;

    const withDistance = hospitals
      .filter(h => h.lat != null && h.lng != null)
      .map(h => ({
        hospital: h,
        distanceKm: calcHaversineDistance(
          activeOrigin.latitude,
          activeOrigin.longitude,
          h.lat,
          h.lng
        ),
      }))
      .filter(item => item.distanceKm != null);

    if (withDistance.length === 0) return null;

    const suitable = withDistance
      .filter(item => item.hospital.availableBeds != null && item.hospital.availableBeds > 0)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (suitable.length > 0) {
      return { ...suitable[0], reason: 'nearest_with_beds' };
    }

    const overall = withDistance.sort((a, b) => a.distanceKm - b.distanceKm);
    return { ...overall[0], reason: 'nearest_overall' };
  }, [activeOrigin, hospitals]);

  // Keep selectedDestinationId synced to the nearest suitable hospital when in auto mode
  useEffect(() => {
    if (!autoSelectMode) return;
    if (nearestSuitable?.hospital) {
      setSelectedDestinationId(String(nearestSuitable.hospital.id));
    }
  }, [autoSelectMode, nearestSuitable]);

  // Target destination coordinates and metadata
  const selectedHospital = useMemo(() => {
    if (selectedDestinationId === 'none') return null;
    if (selectedDestinationId) {
      const match = hospitals.find(h => String(h.id) === String(selectedDestinationId));
      if (match) return match;
    }
    if (autoSelectMode && nearestSuitable?.hospital) {
      return nearestSuitable.hospital;
    }
    return null;
  }, [hospitals, selectedDestinationId, autoSelectMode, nearestSuitable]);

  // Route calculation to destination via Google Routes API
  const [remainingRoute, setRemainingRoute] = useState(null);
  const [etaMinutes, setEtaMinutes] = useState(null);
  const [remainingDistanceKm, setRemainingDistanceKm] = useState(null);

  // Map and layer references
  const mapContainerRef = useRef(null);
  const googleMapRef = useRef(null);
  const infoWindowRef = useRef(null);
  const markersRef = useRef({ user: null, start: null, destination: null });
  const hospitalMarkersRef = useRef(new Map());
  const polylinesRef = useRef({ travelled: null, remaining: null });

  // Load available hospitals from backend
  useEffect(() => {
    let active = true;
    API.get('/hospitals')
      .then(res => {
        if (active && Array.isArray(res.data) && res.data.length > 0) {
          const mapped = res.data
            .filter(h => h.lat != null && h.lng != null)
            .map(h => ({
              id: String(h.id),
              name: h.name,
              address: h.address || 'Bengaluru',
              phone: h.phone || null,
              rating: h.rating != null ? Number(h.rating) : null,
              availableBeds: h.availableBeds != null ? Number(h.availableBeds) : null,
              totalBeds: h.totalBeds != null ? Number(h.totalBeds) : null,
              lat: Number(h.lat),
              lng: Number(h.lng)
            }));
          if (mapped.length > 0) {
            setHospitals(mapped);
          }
        }
      })
      .catch(() => {
        // Fall back to DEFAULT_HOSPITALS
      });
    return () => { active = false; };
  }, []);

  // Update remaining driving route whenever active patient origin or destination changes
  useEffect(() => {
    let active = true;
    if (!activeOrigin || !selectedHospital) {
      setRemainingRoute(null);
      setEtaMinutes(null);
      setRemainingDistanceKm(null);
      return;
    }

    const start = [activeOrigin.latitude, activeOrigin.longitude];
    const end = [selectedHospital.lat, selectedHospital.lng];

    getDrivingRoute(start, end).then(res => {
      if (active && res) {
        setRemainingRoute(res.coordinates || []);
        setRemainingDistanceKm(res.distanceKm);
        setEtaMinutes(res.etaMinutes);
      }
    });

    return () => { active = false; };
  }, [activeOrigin, selectedHospital]);

  // Notify parent of location changes if callback provided
  useEffect(() => {
    if (currentCoords && onLocationUpdate) {
      onLocationUpdate(currentCoords);
    }
  }, [currentCoords, onLocationUpdate]);

  // ==========================================================================
  // GOOGLE MAPS INITIALIZATION
  // ==========================================================================
  const initGoogleMap = useCallback(() => {
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (!gmaps || !mapContainerRef.current) {
      setMapProvider('canvas');
      return false;
    }

    if (googleMapRef.current) {
      setMapProvider('google');
      return true;
    }

    const centerLat = 12.9716;
    const centerLng = 77.5946;

    try {
      const map = new gmaps.Map(mapContainerRef.current, {
        center: { lat: centerLat, lng: centerLng },
        zoom: 12,
        styles: VITALGUARD_MAP_STYLES,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        zoomControl: true,
        zoomControlOptions: { position: gmaps.ControlPosition.LEFT_BOTTOM }
      });

      infoWindowRef.current = new gmaps.InfoWindow();
      googleMapRef.current = map;
      setMapProvider('google');

      setTimeout(() => {
        try { gmaps.event.trigger(map, 'resize'); } catch { /* ignore */ }
      }, 200);

      return true;
    } catch (err) {
      console.warn('[LiveRouteTracker] Google Maps init error, switching to canvas:', err);
      setMapProvider('canvas');
      return false;
    }
  }, []);

  useEffect(() => {
    if (googleMapsReady) {
      initGoogleMap();
    } else {
      setMapProvider('canvas');
    }
    return () => {
      Object.values(markersRef.current).forEach((m) => m && m.setMap && m.setMap(null));
      hospitalMarkersRef.current.forEach((m) => m && m.setMap && m.setMap(null));
      hospitalMarkersRef.current.clear();
      Object.values(polylinesRef.current).forEach((p) => p && p.setMap && p.setMap(null));
      markersRef.current = { user: null, start: null, destination: null };
      polylinesRef.current = { travelled: null, remaining: null };
      googleMapRef.current = null;
    };
  }, [googleMapsReady, initGoogleMap]);

  // Plot all Bangalore hospitals on the Google Map
  useEffect(() => {
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    const map = googleMapRef.current;
    if (!gmaps || !map) return;

    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const activeIds = new Set(hospitals.map((h) => String(h.id)));
    hospitalMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        marker.setMap(null);
        hospitalMarkersRef.current.delete(id);
      }
    });

    const hospitalSvgIcon = {
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5" fill="#10B981" fill-opacity="0.82" stroke="#FFFFFF" stroke-width="2"/>
        </svg>`
      )}`,
      scaledSize: new gmaps.Size(13, 13),
      anchor: new gmaps.Point(6.5, 6.5),
    };

    hospitals.forEach((h) => {
      const id = String(h.id);
      const isSelected = selectedHospital && String(selectedHospital.id) === id;
      const existing = hospitalMarkersRef.current.get(id);
      if (isSelected) {
        if (existing) existing.setMap(null);
        return;
      }

      if (existing) {
        existing.setMap(map);
        return;
      }

      const marker = new gmaps.Marker({
        position: { lat: Number(h.lat), lng: Number(h.lng) },
        map,
        icon: hospitalSvgIcon,
        zIndex: 100,
        title: h.name,
      });

      marker.addListener('click', () => {
        const meta = [];
        if (h.phone) meta.push(`<div>📞 ${escapeHtml(h.phone)}</div>`);
        if (h.rating != null) meta.push(`<div>⭐ ${escapeHtml(h.rating)} / 5</div>`);
        if (h.availableBeds != null && h.totalBeds != null) {
          meta.push(`<div>🛏️ ${escapeHtml(h.availableBeds)} / ${escapeHtml(h.totalBeds)} beds</div>`);
        }
        if (infoWindowRef.current) {
          const distFromOrigin = activeOrigin
            ? calcHaversineDistance(activeOrigin.latitude, activeOrigin.longitude, h.lat, h.lng)
            : null;
          infoWindowRef.current.setContent(
            `<div style="font-size:12px;line-height:1.45;max-width:250px;">
              <strong>${escapeHtml(h.name)}</strong>
              <div style="color:#475569;">${escapeHtml(h.address)}</div>
              ${distFromOrigin != null ? `<div>📍 ${distFromOrigin} km away</div>` : ''}
              ${meta.join('')}
              <button id="select-hosp-${escapeHtml(id)}" style="margin-top:8px;padding:6px 12px;background:#0B0E14;color:#fff;border:none;border-radius:9999px;font-size:11px;font-weight:600;cursor:pointer;">
                Route to this hospital
              </button>
            </div>`
          );
          infoWindowRef.current.open({ anchor: marker, map });
          gmaps.event.addListenerOnce(infoWindowRef.current, 'domready', () => {
            const btn = document.getElementById(`select-hosp-${id}`);
            if (btn) {
              btn.onclick = () => {
                setAutoSelectMode(false);
                setSelectedDestinationId(id);
                infoWindowRef.current.close();
              };
            }
          });
        }
      });

      hospitalMarkersRef.current.set(id, marker);
    });
  }, [hospitals, selectedHospital, googleMapsReady, activeOrigin]);

  // ==========================================================================
  // UPDATE GOOGLE MAPS MARKERS & POLYLINES
  // ==========================================================================
  useEffect(() => {
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    const map = googleMapRef.current;
    if (!gmaps || !map) return;

    const toLatLng = (pt) => ({ lat: Number(pt[0]), lng: Number(pt[1]) });
    const bindPopup = (marker, html) => {
      marker.addListener('click', () => {
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(html);
          infoWindowRef.current.open({ anchor: marker, map });
        }
      });
    };

    // 1. Start Marker
    if (startCoords) {
      const pos = toLatLng(startCoords);
      const icon = buildPinIcon(gmaps, { bg: '#0284C7', emoji: '📍', size: 36 });
      if (!markersRef.current.start) {
        const marker = new gmaps.Marker({ position: pos, map, icon, zIndex: 500, title: 'START POINT' });
        bindPopup(marker, `<strong>Journey Start Point</strong><br/>GPS: ${startCoords[0].toFixed(5)}, ${startCoords[1].toFixed(5)}`);
        markersRef.current.start = marker;
      } else {
        markersRef.current.start.setPosition(pos);
      }
    }

    // 2. Destination Hospital Marker
    if (selectedHospital) {
      const pos = { lat: Number(selectedHospital.lat), lng: Number(selectedHospital.lng) };
      const icon = buildPinIcon(gmaps, { bg: '#0B0E14', emoji: '🏥', size: 42, border: '#6EE7B7' });
      const destHtml = `<strong>${selectedHospital.name}</strong><br/>${selectedHospital.address}${selectedHospital.phone ? `<br/>📞 ${selectedHospital.phone}` : ''}${selectedHospital.rating != null ? `<br/>⭐ ${selectedHospital.rating} / 5` : ''}<br/><em>Destination Hospital</em>`;
      if (!markersRef.current.destination) {
        markersRef.current.destination = new gmaps.Marker({ position: pos, map, icon, zIndex: 700, title: selectedHospital.name });
      } else {
        markersRef.current.destination.setPosition(pos);
        markersRef.current.destination.setTitle(selectedHospital.name);
        gmaps.event.clearListeners(markersRef.current.destination, 'click');
      }
      bindPopup(markersRef.current.destination, destHtml);
    } else if (markersRef.current.destination) {
      markersRef.current.destination.setMap(null);
      markersRef.current.destination = null;
    }

    // 3. Patient Location Marker (Live GPS or Auto-Detected)
    if (activeOrigin) {
      const pos = { lat: Number(activeOrigin.latitude), lng: Number(activeOrigin.longitude) };
      const heading = activeOrigin.heading || 0;
      const icon = buildPinIcon(gmaps, {
        bg: activeOrigin.isLive ? '#059669' : '#4F46E5',
        emoji: activeOrigin.isLive ? '🧭' : '📍',
        size: 44,
        heading,
      });
      const label = activeOrigin.isLive ? 'Your Live GPS Location' : 'Detected Patient Location';
      if (!markersRef.current.user) {
        const marker = new gmaps.Marker({ position: pos, map, icon, zIndex: 1000, title: label });
        markersRef.current.user = marker;
      } else {
        markersRef.current.user.setIcon(icon);
        markersRef.current.user.setPosition(pos);
        markersRef.current.user.setTitle(label);
        gmaps.event.clearListeners(markersRef.current.user, 'click');
      }
      bindPopup(
        markersRef.current.user,
        `<strong>${label}</strong><br/>Lat: ${pos.lat.toFixed(5)}, Lng: ${pos.lng.toFixed(5)}${activeOrigin.isLive ? `<br/>Speed: ${currentSpeedKmH} km/h` : ''}`
      );

      if (activeOrigin.isLive && followUser) {
        map.panTo(pos);
      } else if (!autoFitDoneRef.current && selectedHospital) {
        const bounds = new gmaps.LatLngBounds();
        bounds.extend(pos);
        bounds.extend({ lat: Number(selectedHospital.lat), lng: Number(selectedHospital.lng) });
        map.fitBounds(bounds, 70);
        autoFitDoneRef.current = true;
      }
    }

    // 4. Travelled Route Polyline: Solid Emerald (#059669)
    if (breadcrumbs.length >= 2) {
      const path = breadcrumbs.map(toLatLng);
      if (polylinesRef.current.travelled) {
        polylinesRef.current.travelled.setPath(path);
      } else {
        polylinesRef.current.travelled = new gmaps.Polyline({
          path,
          geodesic: true,
          strokeColor: '#059669',
          strokeOpacity: 0.95,
          strokeWeight: 5,
          map
        });
      }
    } else if (polylinesRef.current.travelled && breadcrumbs.length === 0) {
      polylinesRef.current.travelled.setMap(null);
      polylinesRef.current.travelled = null;
    }

    // 5. Remaining Route to Destination: Dashed Indigo (#4F46E5)
    if (remainingRoute && remainingRoute.length >= 2) {
      const path = remainingRoute.map(toLatLng);
      if (polylinesRef.current.remaining) {
        polylinesRef.current.remaining.setPath(path);
      } else {
        polylinesRef.current.remaining = new gmaps.Polyline({
          path,
          geodesic: true,
          strokeColor: '#4F46E5',
          strokeOpacity: 0,
          strokeWeight: 4,
          icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.85, scale: 3, strokeColor: '#4F46E5' }, offset: '0', repeat: '14px' }],
          map
        });
      }
    } else if (polylinesRef.current.remaining) {
      polylinesRef.current.remaining.setMap(null);
      polylinesRef.current.remaining = null;
    }
  }, [
    activeOrigin,
    startCoords,
    selectedHospital,
    breadcrumbs,
    remainingRoute,
    followUser,
    currentSpeedKmH,
    googleMapsReady
  ]);

  // Handle Fit Bounds action
  const handleFitBounds = () => {
    setFollowUser(false);
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    const map = googleMapRef.current;
    if (!map || !gmaps) return;

    const bounds = new gmaps.LatLngBounds();
    let count = 0;
    if (breadcrumbs.length > 0) {
      breadcrumbs.forEach((pt) => { bounds.extend({ lat: Number(pt[0]), lng: Number(pt[1]) }); count += 1; });
    } else if (activeOrigin) {
      bounds.extend({ lat: Number(activeOrigin.latitude), lng: Number(activeOrigin.longitude) });
      count += 1;
    }
    if (startCoords) { bounds.extend({ lat: Number(startCoords[0]), lng: Number(startCoords[1]) }); count += 1; }
    if (selectedHospital) { bounds.extend({ lat: Number(selectedHospital.lat), lng: Number(selectedHospital.lng) }); count += 1; }

    if (count >= 2) {
      map.fitBounds(bounds, 50);
    } else if (count === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(15);
    }
  };

  // ==========================================================================
  // TACTICAL VECTOR RADAR FALLBACK (Test / Offline Resilience)
  // ==========================================================================
  const renderTacticalCanvas = () => {
    return (
      <div
        data-testid="tactical-canvas-hud"
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: 'radial-gradient(ellipse at center, #0F2744 0%, #071526 100%)',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'monospace'
        }}
      >
        {/* Subtle grid pattern */}
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'linear-gradient(rgba(13, 148, 136, 0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(13, 148, 136, 0.12) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          opacity: 0.7
        }} />

        {/* Animated Vector Route Line */}
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <defs>
            <linearGradient id="liveRouteGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          <path
            d="M 120,320 Q 280,240 480,210 T 780,120"
            fill="none"
            stroke="url(#liveRouteGradient)"
            strokeWidth="4"
            strokeDasharray={isTracking ? '8 6' : 'none'}
          />
        </svg>

        {/* Start Point Node */}
        <div style={{ position: 'absolute', bottom: '26%', left: '12%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            background: '#0284C7',
            border: '2px solid #BAE6FD',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '18px'
          }}>
            📍
          </div>
          <span style={{ fontSize: '11px', color: '#BAE6FD', background: 'rgba(2, 132, 199, 0.9)', padding: '2px 8px', borderRadius: '4px' }}>
            Start Point
          </span>
        </div>

        {/* Live User Node */}
        <div style={{ position: 'absolute', top: '44%', left: '48%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            background: '#0D9488',
            border: '3px solid #2DD4BF',
            boxShadow: '0 0 16px rgba(45, 212, 191, 0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '22px'
          }}>
            🧭
          </div>
          <span style={{ fontSize: '11px', color: '#ECFDF5', background: 'rgba(13, 148, 136, 0.9)', padding: '2px 8px', borderRadius: '4px' }}>
            Live GPS Position
          </span>
        </div>

        {/* Destination Hospital Node */}
        {selectedHospital && (
          <div style={{ position: 'absolute', top: '18%', right: '16%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: '#0B1F3A',
              border: '2px solid #38BDF8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px'
            }}>
              🏥
            </div>
            <span style={{ fontSize: '11px', color: '#E0F2FE', background: 'rgba(11, 31, 58, 0.9)', padding: '2px 8px', borderRadius: '4px' }}>
              {selectedHospital.name}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="live-route-tracker-card flex flex-col gap-4 p-4 sm:p-5 bg-white/60 backdrop-blur-xl rounded-[28px] border border-white/80">
      {/* Header Bar */}
      <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[24px] px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.18)]">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-lg">🧭</span>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Live GPS Route Tracking
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time satellite positioning, movement breadcrumbs &amp; hospital route guidance
            </p>
          </div>
        </div>

        {/* Live Tracking Status Indicator & Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {gpsStatus === 'ACTIVE' && (
            <div className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide">
              <span className="pulse-dot w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              LIVE TRACKING ACTIVE
            </div>
          )}

          {gpsStatus === 'REQUESTING' && (
            <div className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-full text-xs font-bold">
              🛰️ ACQUIRING GPS LOCK...
            </div>
          )}

          {gpsStatus === 'STOPPED' && (
            <div className="bg-slate-100 text-slate-600 border border-slate-200 px-3 py-1.5 rounded-full text-xs font-semibold">
              ⏹️ TRACKING STOPPED
            </div>
          )}

          {(gpsStatus === 'DENIED' || gpsStatus === 'UNAVAILABLE' || gpsStatus === 'TIMEOUT' || gpsStatus === 'ERROR') && (
            <div className="bg-red-50 text-red-800 border border-red-200 px-3 py-1.5 rounded-full text-xs font-bold">
              ⚠️ GPS ERROR
            </div>
          )}

          {gpsStatus === 'IDLE' && (
            <div className="bg-slate-50 text-slate-500 border border-slate-200 px-3 py-1.5 rounded-full text-xs font-semibold">
              STANDBY
            </div>
          )}

          {!isTracking ? (
            <button
              type="button"
              onClick={startLiveTracking}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <span>▶</span>
              <span>Start Live Tracking</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopLiveTracking}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <span>⏹</span>
              <span>Stop Live Tracking</span>
            </button>
          )}

          {!isTracking && breadcrumbs.length > 0 && (
            <button
              type="button"
              onClick={resetTracking}
              className="px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              title="Clear recorded route breadcrumbs"
            >
              ↺ Reset
            </button>
          )}
        </div>
      </div>

      {/* Permission Denied / GPS Error Notification Banner */}
      {gpsError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-3 text-red-800 text-xs"
        >
          <span className="text-xl">⚠️</span>
          <div className="flex-1">
            <div className="font-bold mb-0.5">GPS Location Error</div>
            <div>{gpsError}</div>
          </div>
          <button
            type="button"
            onClick={startLiveTracking}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Navigation Destination Selector & Route Targeting */}
      <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[24px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-lg">🏥</span>
          <span className="text-xs font-bold text-slate-800">
            Destination Hospital:
          </span>
          <select
            value={selectedDestinationId || (selectedHospital ? String(selectedHospital.id) : '')}
            onChange={(e) => {
              setAutoSelectMode(false);
              setSelectedDestinationId(e.target.value);
            }}
            className="px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-800 min-w-[240px] focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {!selectedHospital && <option value="">Detecting nearest suitable hospital...</option>}
            <option value="none">None (Free Movement Tracking)</option>
            {hospitals.map(h => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.address ? h.address.split(',')[0] : 'Emergency Unit'})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setAutoSelectMode(true);
              autoFitDoneRef.current = false;
              if (nearestSuitable?.hospital) {
                setSelectedDestinationId(String(nearestSuitable.hospital.id));
              }
            }}
            className={`px-3.5 py-2 rounded-full border text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              autoSelectMode
                ? 'bg-[#0B0E14] border-[#0B0E14] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Automatically detect patient location and pick the nearest suitable hospital"
          >
            {autoSelectMode ? '✓ Auto: Nearest Suitable' : '🎯 Auto-Select Nearest'}
          </button>
        </div>

        {selectedHospital && (
          <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
            {autoSelectMode && nearestSuitable?.hospital && String(nearestSuitable.hospital.id) === String(selectedHospital.id) && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                {nearestSuitable.reason === 'nearest_with_beds' ? 'Nearest with beds' : 'Nearest hospital'} · {nearestSuitable.distanceKm} km
              </span>
            )}
            <span>Target Coordinates:</span>
            <code className="bg-slate-100 px-2 py-0.5 rounded text-[11px] font-mono font-bold text-slate-900">
              {selectedHospital.lat.toFixed(4)}, {selectedHospital.lng.toFixed(4)}
            </code>
          </div>
        )}
      </div>

      {/* Telemetry Dashboard HUD (5 Metrics Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_10px_24px_-18px_rgba(15,23,42,0.16)]">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            🌐 GPS Location
          </div>
          <div className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {activeOrigin ? (
              <span>
                {formatCoord(activeOrigin.latitude, 'lat')}, {formatCoord(activeOrigin.longitude, 'lng')}
              </span>
            ) : (
              <span className="text-slate-400">Standby</span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {activeOrigin
              ? activeOrigin.accuracy != null
                ? `Accuracy ±${activeOrigin.accuracy}m`
                : activeOrigin.isLive
                ? 'Live GPS active'
                : 'Auto-detected'
              : 'Satellite ready'}
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_10px_24px_-18px_rgba(15,23,42,0.16)]">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            ⚡ Current Speed
          </div>
          <div className="text-xl font-light text-emerald-700 font-mono tabular-nums mt-1.5">
            {currentSpeedKmH != null ? `${currentSpeedKmH} km/h` : '0.0 km/h'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {isTracking ? 'Active velocity tracking' : 'Stationary'}
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_10px_24px_-18px_rgba(15,23,42,0.16)]">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            📏 Distance Travelled
          </div>
          <div className="text-xl font-light text-slate-900 font-mono tabular-nums mt-1.5">
            {distanceTravelledKm != null ? `${distanceTravelledKm} km` : '0.00 km'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {breadcrumbs.length} breadcrumb points
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_10px_24px_-18px_rgba(15,23,42,0.16)]">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            ⏱️ Tracking Duration
          </div>
          <div className="text-xl font-light text-slate-900 font-mono tabular-nums mt-1.5">
            {formatDuration(durationSeconds)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {isTracking ? 'Live session timer' : 'Timer stopped'}
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_10px_24px_-18px_rgba(15,23,42,0.16)]">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            🏥 Destination ETA
          </div>
          <div className="text-xl font-light text-indigo-700 font-mono tabular-nums mt-1.5">
            {selectedHospital ? (
              !activeOrigin ? '—' : etaMinutes != null ? `${etaMinutes} mins` : 'Calculating...'
            ) : (
              '—'
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {selectedHospital ? (
              !activeOrigin
                ? 'Allow location to calculate'
                : remainingDistanceKm != null
                ? `${remainingDistanceKm} km road distance`
                : selectedHospital.name
            ) : (
              'Free roaming mode'
            )}
          </div>
        </div>
      </div>

      {/* Interactive Map Section */}
      <div className="relative w-full h-[500px] rounded-[24px] overflow-hidden border border-white shadow-[0_18px_40px_-24px_rgba(15,23,42,0.28)] bg-[#0B0D10]">
        <div ref={mapContainerRef} className={mapProvider === 'canvas' ? 'hidden w-full h-full' : 'block w-full h-full'} />

        {mapProvider === 'canvas' && renderTacticalCanvas()}

        {!mapsHasApiKey && (
          <div className="absolute bottom-3.5 left-3.5 z-10 bg-amber-50/95 border border-amber-300 text-amber-900 text-[11px] font-medium px-3 py-1.5 rounded-lg shadow-sm">
            Set <code className="font-mono font-bold">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="font-mono font-bold">frontend/.env</code> to load live Google Maps tiles.
          </div>
        )}

        {/* Floating Map Legend & Control Overlay */}
        <div className="absolute top-3.5 left-3.5 z-10 bg-white/92 backdrop-blur-xl border border-white rounded-2xl px-4 py-2.5 shadow-lg flex flex-col gap-1.5">
          <div className="text-[11px] font-bold text-slate-700 flex items-center gap-2">
            <span>🗺️ MAP ROUTE LEGEND</span>
          </div>
          <div className="flex items-center gap-3.5 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-1 bg-emerald-600 rounded-full inline-block" />
              <span>Travelled Route</span>
            </div>
            {selectedHospital && (
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-1 border-t-2 border-dashed border-indigo-600 inline-block" />
                <span>Hospital Navigation</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white shadow-xs inline-block" />
              <span>{hospitals.length} Hospitals</span>
            </div>
          </div>
        </div>

        {/* Floating Controls (Top Right) */}
        <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFollowUser(!followUser)}
            className={`px-3.5 py-1.5 rounded-full border text-[11px] font-semibold shadow-sm cursor-pointer transition-colors ${
              followUser
                ? 'bg-[#0B0E14] border-[#0B0E14] text-white'
                : 'bg-white/95 border-white text-slate-800 hover:bg-white'
            }`}
            title="Auto-center map on moving user position"
          >
            {followUser ? '🎯 Centered on Me' : '🧭 Free Pan'}
          </button>

          <button
            type="button"
            onClick={handleFitBounds}
            className="px-3.5 py-1.5 rounded-full border border-white bg-white/95 hover:bg-white text-[11px] font-semibold text-slate-800 shadow-sm cursor-pointer"
            title="Fit full route and destinations in map viewport"
          >
            🔍 Fit Full Route
          </button>
        </div>

        {/* Bottom Floating Telemetry Bar (positioned left-center to avoid floating chatbot & zoom overlap) */}
        <div className="absolute bottom-6 left-16 z-10 bg-white/92 backdrop-blur-xl border border-white rounded-2xl px-4 py-2.5 shadow-lg hidden sm:flex items-center gap-3.5">
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Last GPS Update
            </div>
            <div className="text-xs font-semibold text-slate-900 font-mono">
              {lastGpsTimestamp ? lastGpsTimestamp.toLocaleTimeString() : 'Awaiting GPS lock'}
            </div>
          </div>

          <div className="w-px h-6 bg-slate-200" />

          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Telemetry Provider
            </div>
            <div className="text-xs font-semibold text-emerald-700">
              Device Hardware GPS (WGS84)
            </div>
          </div>
        </div>
      </div>

      {/* Completed Route Summary Panel */}
      {!isTracking && breadcrumbs.length >= 2 && (
        <div className="bg-white/90 backdrop-blur-xl border border-white rounded-[24px] px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🏁</span>
            <div>
              <div className="text-sm font-bold text-slate-900">
                Route Tracking Complete
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Your route has been recorded and preserved. Total {distanceTravelledKm} km covered over {formatDuration(durationSeconds)}.
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={startLiveTracking}
              className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              ▶ Resume Tracking
            </button>
            <button
              type="button"
              onClick={resetTracking}
              className="px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Clear Route &amp; Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveRouteTracker;

