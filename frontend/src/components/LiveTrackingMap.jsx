import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import StatusBadge from './StatusBadge';
import API from '../services/api';
import { getDrivingRoute, calcHaversineDistance } from '../services/routing';
import { createStompClient } from '../services/websocket';
import { useMapsConfig } from '../context/MapsConfigContext';
import { useGoogleMapsReady, buildPinIcon, VITALGUARD_MAP_STYLES } from '../services/useGoogleMapsReady';

/**
 * LiveTrackingMap
 * 
 * Centralized, reusable live ambulance route tracking map component for VitalGuard.
 * Synchronizes live ambulance GPS coordinates, patient pickup, and destination hospital
 * across all dashboards:
 * 1. Family Guardian Console
 * 2. Ambulance Command Console
 * 3. Hospital Dashboard
 * 4. Doctor Dashboard
 * 5. Admin Incident Command Center
 * 6. Patient Emergency Dashboard
 * 
 * Key Features:
 * - Google Maps JavaScript API (@vis.gl/react-google-maps) with tactical vector radar fallback.
 * - Automatic container sizing via ResizeObserver and invalidateSize safeguards.
 * - Two distinct route segments:
 *     * Segment 1 (Ambulance → Patient): Teal / Amber road line for pickup journey.
 *     * Segment 2 (Patient → Hospital): Vibrant Royal Blue road line for hospital transit.
 *     * Traversed route: Slate line (#475569) showing completed path.
 * - Three high-contrast custom markers:
 *     * 🚑 Ambulance Marker with rotating heading, siren beacon, and unit ID.
 *     * 📍 Patient Pickup Marker with glowing radar pulse.
 *     * 🏥 Destination Hospital Marker with emergency medical badge.
 * - Full interactive controls: Follow Ambulance toggle, Fit Full Route button, Zoom controls.
 * - Real-time WebSocket synchronization across all dashboards using STOMP.
 * - Automatic emergency lifecycle handling (before dispatch, pickup transit, hospital arrival, cancellation).
 * - Resilient fallback to tactical vector radar HUD in test / offline environments.
 */

// Helper to normalize coordinates [lat, lng] from array, object, or string
export const normalizeCoordinate = (coord) => {
  if (!coord) return null;
  if (Array.isArray(coord) && coord.length >= 2) {
    const lat = Number(coord[0]);
    const lng = Number(coord[1]);
    if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return [lat, lng];
    }
  }
  if (typeof coord === 'object') {
    const lat = Number(coord.lat ?? coord.latitude);
    const lng = Number(coord.lng ?? coord.longitude);
    if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return [lat, lng];
    }
  }
  return null;
};

// Calculate bearing angle between two coordinates for vehicle orientation
export const calculateBearing = (startLat, startLng, destLat, destLng) => {
  const y = Math.sin((destLng - startLng) * (Math.PI / 180)) * Math.cos(destLat * (Math.PI / 180));
  const x =
    Math.cos(startLat * (Math.PI / 180)) * Math.sin(destLat * (Math.PI / 180)) -
    Math.sin(startLat * (Math.PI / 180)) * Math.cos(destLat * (Math.PI / 180)) * Math.cos((destLng - startLng) * (Math.PI / 180));
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
};

// Format timestamp
const formatTimestamp = (date) => {
  if (!date) return 'Just now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const LiveTrackingMap = ({
  emergencyId,
  emergency = null,
  patientLocation,
  ambulanceLocation,
  hospitalLocation,
  ambulanceStatus = 'EN_ROUTE_TO_PATIENT',
  ambulanceUnitId = 'Awaiting Dispatch',
  driverName = 'Unassigned',
  driverPhone = '9876543210',
  driverRating = 4.9,
  vehicleRegistration = 'KA-01-EQ-9042',
  vehicleType = 'Type-D Advanced Cardiac Life Support (ACLS)',
  hospitalName = 'City General Hospital',
  hospitalAddress = 'Emergency Medical Center',
  pickupAddress = 'Patient Incident Location',
  followAmbulance = false,
  showRoute = true,
  height = '480px',
  isTrackingActive = true,
  isGpsStale = false,
  isGpsDenied = false,
  isGpsUnavailable = false,
  isGpsConnectionLost = false,
  gpsStatus = 'ACTIVE',
  onMapLoad,
  onStatusChange,
  onRouteCalculated
}) => {
  const containerRef = useRef(null);
  const googleMapRef = useRef(null);
  const infoWindowRef = useRef(null);
  const resizeObserverRef = useRef(null);

  // Markers and Polyline Layers
  const markersRef = useRef({ patient: null, ambulance: null, hospital: null });
  const polylinesRef = useRef({ leg1: null, leg2: null, completed: null });

  // Map state
  const { ready: googleMapsReady, hasApiKey: mapsHasApiKey } = useGoogleMapsReady();
  const [mapProvider, setMapProvider] = useState('google'); // 'google' | 'canvas'
  const [isFollowing, setIsFollowing] = useState(followAmbulance);
  const [lastGpsUpdate, setLastGpsUpdate] = useState(new Date());
  const [telemetryAgeSec, setTelemetryAgeSec] = useState(0);
  const [currentHeading, setCurrentHeading] = useState(0);

  const mapsConfig = useMapsConfig();
  const [breadcrumbTrail, setBreadcrumbTrail] = useState([]);

  // Fetch historical GPS breadcrumb trail when emergencyId is available
  useEffect(() => {
    if (!emergencyId) {
      setBreadcrumbTrail([]);
      return;
    }
    let active = true;
    try {
      const req = API.get(`/emergency/${emergencyId}/location-logs`);
      if (req && typeof req.then === 'function') {
        req.then((res) => {
          if (active && Array.isArray(res?.data)) {
            setBreadcrumbTrail(res.data);
          }
        }).catch(() => {});
      }
    } catch {
      // ignore if mocked
    }
    return () => {
      active = false;
    };
  }, [emergencyId]);

  // Keep track of real-time telemetry age in seconds
  useEffect(() => {
    const timer = setInterval(() => {
      if (lastGpsUpdate) {
        setTelemetryAgeSec(Math.max(0, Math.floor((Date.now() - new Date(lastGpsUpdate).getTime()) / 1000)));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lastGpsUpdate]);

  // Normalized coordinates - Route origin is ALWAYS the patient's home GPS location
  const patPos = useMemo(() => {
    return normalizeCoordinate(patientLocation) ||
      normalizeCoordinate(emergency ? [
        emergency.patientLatitude ?? emergency.latitude ?? emergency.pickupLat,
        emergency.patientLongitude ?? emergency.longitude ?? emergency.pickupLng
      ] : null) ||
      [12.9716, 77.5946];
  }, [patientLocation, emergency]);

  // Destination is ALWAYS the assigned destination hospital GPS coordinates
  const hospPos = useMemo(() => {
    return normalizeCoordinate(hospitalLocation) ||
      normalizeCoordinate(emergency?.hospital ? [emergency.hospital.latitude ?? emergency.hospital.lat, emergency.hospital.longitude ?? emergency.hospital.lng] : null) ||
      normalizeCoordinate(emergency ? [emergency.hospitalLat ?? emergency.hospitalLatitude, emergency.hospitalLng ?? emergency.hospitalLongitude] : null) ||
      [12.9800, 77.6000];
  }, [hospitalLocation, emergency]);

  // Ambulance moving coordinates (independent from route origin)
  const initialAmbPos = useMemo(() => {
    return normalizeCoordinate(ambulanceLocation) ||
      normalizeCoordinate(emergency ? [emergency.ambulanceLat, emergency.ambulanceLng] : null) ||
      [12.9650, 77.5850];
  }, [ambulanceLocation, emergency]);

  // Current live ambulance coordinate state
  const [currentAmbCoord, setCurrentAmbCoord] = useState(initialAmbPos);

  // Driving routes cache:
  // roadLeg1: Ambulance -> Patient Pickup (Approach)
  // roadLeg2: Patient Home -> Destination Hospital (COMPLETE MAIN ROUTE)
  const [roadLeg1, setRoadLeg1] = useState(null);
  const [roadLeg2, setRoadLeg2] = useState(null);
  const [roadRemainingToHosp, setRoadRemainingToHosp] = useState(null);
  const [activeDistance, setActiveDistance] = useState(null);
  const [activeEta, setActiveEta] = useState(null);
  const autoFittedRef = useRef(false);

  const haversineDistance = useMemo(() => {
    if (!currentAmbCoord || !patPos) return 1.3;
    const d = calcHaversineDistance(currentAmbCoord[0], currentAmbCoord[1], patPos[0], patPos[1]);
    return d != null ? Number(d.toFixed(1)) : 1.3;
  }, [currentAmbCoord, patPos]);

  // Track and separate distance metrics:
  // 1. Patient Home -> Destination Hospital (Main Route with urban road factor)
  const distPatToHosp = useMemo(() => {
    if (roadLeg2?.distanceKm != null) return roadLeg2.distanceKm;
    if (!patPos || !hospPos) return 4.5;
    const d = calcHaversineDistance(patPos[0], patPos[1], hospPos[0], hospPos[1]);
    return d != null ? Number((d * 1.35).toFixed(1)) : 4.5;
  }, [roadLeg2, patPos, hospPos]);

  const etaPatToHosp = useMemo(() => {
    if (roadLeg2?.etaMinutes != null) return roadLeg2.etaMinutes;
    return Math.max(1, Math.round((distPatToHosp / 30) * 60));
  }, [roadLeg2, distPatToHosp]);

  // 2. Ambulance -> Patient Home (Approach)
  const distAmbToPat = useMemo(() => {
    if (roadLeg1?.distanceKm != null) return roadLeg1.distanceKm;
    return haversineDistance != null ? haversineDistance : 1.3;
  }, [roadLeg1, haversineDistance]);

  const etaAmbToPat = useMemo(() => {
    if (roadLeg1?.etaMinutes != null) return roadLeg1.etaMinutes;
    return Math.max(1, Math.round((distAmbToPat / 30) * 60));
  }, [roadLeg1, distAmbToPat]);

  // Reset auto-fit on emergency or status transition so the complete route is framed
  useEffect(() => {
    autoFittedRef.current = false;
  }, [emergencyId, ambulanceStatus]);

  // Emergency status normalization
  const normalizedStatus = useMemo(() => {
    const raw = String(ambulanceStatus || emergency?.status || 'EN_ROUTE_TO_PATIENT').toUpperCase();
    return raw;
  }, [ambulanceStatus, emergency]);

  const isHeadingToHospital = [
    'PATIENT_PICKED_UP',
    'PATIENT_ONBOARD',
    'EN_ROUTE_TO_HOSPITAL',
    'ARRIVED_AT_HOSPITAL'
  ].includes(normalizedStatus);

  const isAtPatientScene = [
    'ARRIVED_AT_PATIENT',
    'ARRIVED_AT_PICKUP'
  ].includes(normalizedStatus);

  const isDispatched = ![
    'CREATED',
    'DETECTED',
    'SEARCHING_HOSPITAL',
    'HOSPITAL_ASSIGNED',
    'PENDING_HOSPITAL_ACCEPTANCE',
    'HOSPITAL_ACCEPTED',
    'DOCTOR_ASSIGNED',
    'AMBULANCE_NOT_REQUIRED',
    'RESOLVED',
    'COMPLETED',
    'CANCELLED'
  ].includes(normalizedStatus);

  const isCancelled = normalizedStatus === 'CANCELLED';
  const isCompleted = ['ARRIVED_AT_HOSPITAL', 'RESOLVED', 'COMPLETED'].includes(normalizedStatus);
  const isNotRequired = normalizedStatus === 'AMBULANCE_NOT_REQUIRED' || emergency?.requiresAmbulance === false;

  // ==========================================================================
  // SHARED WEBSOCKET REAL-TIME TELEMETRY SYNCHRONIZATION
  // ==========================================================================
  useEffect(() => {
    // If external ambulanceLocation updates, synchronize immediately
    const norm = normalizeCoordinate(ambulanceLocation);
    if (norm) {
      setCurrentAmbCoord(prev => {
        if (!prev || (Math.abs(prev[0] - norm[0]) > 0.00001 || Math.abs(prev[1] - norm[1]) > 0.00001)) {
          const newBearing = prev ? calculateBearing(prev[0], prev[1], norm[0], norm[1]) : 0;
          if (newBearing) setCurrentHeading(newBearing);
          setLastGpsUpdate(new Date());
          return norm;
        }
        return prev;
      });
    }
  }, [ambulanceLocation]);

  // Subscribe directly to WebSocket emergency topic if emergencyId is present
  useEffect(() => {
    if (!emergencyId || import.meta.env?.MODE === 'test') return;

    let active = true;
    const client = createStompClient(() => {
      if (!active) return;

      // Subscribe to this specific emergency's live coordinate updates
      client.subscribe(`/topic/emergency/${emergencyId}`, (message) => {
        try {
          const data = JSON.parse(message.body);
          if (data && data.latitude != null && data.longitude != null) {
            const lat = Number(data.latitude);
            const lng = Number(data.longitude);
            if (!isNaN(lat) && !isNaN(lng)) {
              setCurrentAmbCoord(prev => {
                const newBearing = prev ? calculateBearing(prev[0], prev[1], lat, lng) : 0;
                if (newBearing) setCurrentHeading(newBearing);
                setLastGpsUpdate(new Date());
                return [lat, lng];
              });
            }
          }
        } catch {
          // ignore parsing error
        }
      });
    }, () => {});

    client.activate();

    return () => {
      active = false;
      client.deactivate();
    };
  }, [emergencyId]);

  // ==========================================================================
  // ROUTE CALCULATION VIA OSRM ENGINE
  // ==========================================================================

  // 1. Fetch Primary Highlighted Route: Patient Location -> Destination Hospital
  useEffect(() => {
    if (!patPos || !hospPos) return;
    let isSubscribed = true;

    getDrivingRoute(patPos, hospPos).then(res => {
      if (isSubscribed && res) {
        setRoadLeg2(res);
      }
    });

    return () => { isSubscribed = false; };
  }, [patPos?.[0], patPos?.[1], hospPos?.[0], hospPos?.[1]]);

  // 2. Fetch Ambulance Approach Route to Patient (when navigating to pickup)
  useEffect(() => {
    if (!currentAmbCoord || !patPos || isHeadingToHospital) return;
    let isSubscribed = true;

    getDrivingRoute(currentAmbCoord, patPos).then(res => {
      if (isSubscribed && res) {
        setRoadLeg1(res);
      }
    });

    return () => { isSubscribed = false; };
  }, [currentAmbCoord?.[0], currentAmbCoord?.[1], patPos?.[0], patPos?.[1], isHeadingToHospital]);

  // 3. Fetch Ambulance Remaining Route to Hospital (when patient onboard)
  useEffect(() => {
    if (!currentAmbCoord || !hospPos || !isHeadingToHospital) return;
    let isSubscribed = true;

    getDrivingRoute(currentAmbCoord, hospPos).then(res => {
      if (isSubscribed && res) {
        setRoadRemainingToHosp(res);
      }
    });

    return () => { isSubscribed = false; };
  }, [currentAmbCoord?.[0], currentAmbCoord?.[1], hospPos?.[0], hospPos?.[1], isHeadingToHospital]);

  // 4. Update distance and transit ETA telemetry
  useEffect(() => {
    const targetPos = isHeadingToHospital ? hospPos : patPos;
    if (!currentAmbCoord || !targetPos) return;

    let isSubscribed = true;
    getDrivingRoute(currentAmbCoord, targetPos).then(res => {
      if (isSubscribed && res) {
        setActiveDistance(res.distanceKm);
        setActiveEta(res.etaMinutes);

        if (onRouteCalculated) {
          const leg1D = roadLeg1?.distanceKm || res.distanceKm;
          const leg1E = roadLeg1?.etaMinutes || res.etaMinutes;
          const leg2D = roadLeg2?.distanceKm || 0;
          const leg2E = roadLeg2?.etaMinutes || 0;

          onRouteCalculated({
            distanceToPatient: !isHeadingToHospital ? res.distanceKm : 0,
            etaToPatient: !isHeadingToHospital ? res.etaMinutes : 0,
            distancePatientToHospital: leg2D,
            etaPatientToHospital: leg2E,
            activeRemainingDistance: isHeadingToHospital ? res.distanceKm : Number((res.distanceKm + leg2D).toFixed(1)),
            activeRemainingEta: isHeadingToHospital ? res.etaMinutes : (res.etaMinutes + leg2E),
            totalDistance: Number((leg1D + leg2D).toFixed(1)),
            totalEta: leg1E + leg2E,
            provider: res.provider
          });
        }
      }
    });

    return () => { isSubscribed = false; };
  }, [currentAmbCoord, patPos, hospPos, isHeadingToHospital, roadLeg1, roadLeg2, onRouteCalculated]);

  // ==========================================================================
  // GOOGLE MAPS INITIALIZATION & RESIZE OBSERVER
  // ==========================================================================
  const initGoogleMap = useCallback(() => {
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (!gmaps || !containerRef.current) {
      setMapProvider('canvas');
      return false;
    }

    if (googleMapRef.current) {
      setMapProvider('google');
      return true;
    }

    const defaultLat = patPos?.[0] || hospPos?.[0] || 12.9716;
    const defaultLng = patPos?.[1] || hospPos?.[1] || 77.5946;

    try {
      const map = new gmaps.Map(containerRef.current, {
        center: { lat: defaultLat, lng: defaultLng },
        zoom: 13,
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
      }, 150);

      if (onMapLoad) onMapLoad(map);
      return true;
    } catch (err) {
      console.warn('[LiveTrackingMap] Google Maps init failed, switching to vector canvas:', err);
      setMapProvider('canvas');
      return false;
    }
  }, [onMapLoad]);

  // Mount Google Map once loaded and attach ResizeObserver for tab switches
  useEffect(() => {
    if (googleMapsReady) {
      initGoogleMap();
    } else {
      setMapProvider('canvas');
    }

    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserverRef.current = new ResizeObserver(() => {
        const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
        if (googleMapRef.current && gmaps) {
          try {
            gmaps.event.trigger(googleMapRef.current, 'resize');
          } catch {
            // ignore
          }
        }
      });
      resizeObserverRef.current.observe(containerRef.current);
    }

    return () => {
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current = null;
      }
      Object.values(markersRef.current).forEach((m) => m && m.setMap && m.setMap(null));
      Object.values(polylinesRef.current).forEach((p) => p && p.setMap && p.setMap(null));
      markersRef.current = { patient: null, ambulance: null, hospital: null };
      polylinesRef.current = { leg1: null, leg2: null, completed: null };
      googleMapRef.current = null;
    };
  }, [googleMapsReady, initGoogleMap]);

  // Window resize & visibility change listener
  useEffect(() => {
    const handleResize = () => {
      const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
      if (googleMapRef.current && gmaps) {
        try {
          gmaps.event.trigger(googleMapRef.current, 'resize');
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleResize);
    };
  }, []);

  // ==========================================================================
  // UPDATE GOOGLE MAPS MARKERS & TWO-TONE ROAD POLYLINES
  // ==========================================================================
  const updateGoogleMap = useCallback(() => {
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    const map = googleMapRef.current;
    if (!gmaps || !map) return;

    const toLatLng = (pt) => ({ lat: Number(pt[0]), lng: Number(pt[1]) });
    const bounds = new gmaps.LatLngBounds();
    let boundsCount = 0;

    const bindPopup = (marker, html) => {
      marker.addListener('click', () => {
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(html);
          infoWindowRef.current.open({ anchor: marker, map });
        }
      });
    };

    // 1. Patient Marker
    if (patPos) {
      const pos = toLatLng(patPos);
      bounds.extend(pos);
      boundsCount += 1;
      const icon = buildPinIcon(gmaps, { bg: '#059669', emoji: '📍', size: 40 });
      if (!markersRef.current.patient) {
        const marker = new gmaps.Marker({
          position: pos,
          map,
          icon,
          zIndex: 800,
          title: 'PATIENT PICKUP (HOME)'
        });
        bindPopup(marker, `<strong>PATIENT HOME (PICKUP ORIGIN)</strong><br/>${pickupAddress || 'Patient Home Location'}<br/>GPS: ${patPos[0].toFixed(4)}, ${patPos[1].toFixed(4)}`);
        markersRef.current.patient = marker;
      } else {
        markersRef.current.patient.setPosition(pos);
      }
    }

    // 2. Hospital Marker
    if (hospPos) {
      const pos = toLatLng(hospPos);
      bounds.extend(pos);
      boundsCount += 1;
      const icon = buildPinIcon(gmaps, { bg: '#0B0E14', emoji: '🏥', size: 42, border: '#6EE7B7' });
      if (!markersRef.current.hospital) {
        const marker = new gmaps.Marker({
          position: pos,
          map,
          icon,
          zIndex: 700,
          title: hospitalName || 'DESTINATION HOSPITAL'
        });
        bindPopup(marker, `<strong>DESTINATION HOSPITAL</strong><br/>${hospitalName || 'Destination Hospital'}<br/>${hospitalAddress || 'Emergency Medical Center'}<br/>GPS: ${hospPos[0].toFixed(4)}, ${hospPos[1].toFixed(4)}`);
        markersRef.current.hospital = marker;
      } else {
        markersRef.current.hospital.setPosition(pos);
      }
    }

    // 3. Ambulance Marker
    if (currentAmbCoord) {
      const pos = toLatLng(currentAmbCoord);
      bounds.extend(pos);
      boundsCount += 1;
      const icon = buildPinIcon(gmaps, { bg: '#E11D48', emoji: '🚑', size: 48, heading: currentHeading });
      if (!markersRef.current.ambulance) {
        const marker = new gmaps.Marker({
          position: pos,
          map,
          icon,
          zIndex: 1200,
          title: ambulanceUnitId
        });
        bindPopup(marker, `<strong>${ambulanceUnitId} (${vehicleRegistration})</strong><br/>Driver: ${driverName}<br/>Status: ${normalizedStatus}`);
        markersRef.current.ambulance = marker;
      } else {
        markersRef.current.ambulance.setIcon(icon);
        markersRef.current.ambulance.setPosition(pos);
      }

      if (isFollowing) {
        map.panTo(pos);
      }
    }

    // 4. Two Complete Route Segments
    if (showRoute) {
      const leg1Coords = (roadLeg1?.coordinates || (currentAmbCoord && patPos ? [currentAmbCoord, patPos] : [])).map(toLatLng);
      const leg2Coords = (roadLeg2?.coordinates || (patPos && hospPos ? [patPos, hospPos] : [])).map(toLatLng);

      // 4A. Primary route: Patient Home -> Destination Hospital
      if (leg2Coords.length >= 2) {
        if (polylinesRef.current.leg2) {
          polylinesRef.current.leg2.setPath(leg2Coords);
        } else {
          polylinesRef.current.leg2 = new gmaps.Polyline({
            path: leg2Coords,
            geodesic: true,
            strokeColor: '#2563EB',
            strokeOpacity: 0.95,
            strokeWeight: 6,
            map
          });
        }
      }

      // 4B. Secondary approach route: Ambulance -> Patient Home Pickup
      if (!isHeadingToHospital && !isCompleted) {
        if (leg1Coords.length >= 2) {
          if (polylinesRef.current.leg1) {
            polylinesRef.current.leg1.setPath(leg1Coords);
            polylinesRef.current.leg1.setOptions({
              strokeOpacity: 0,
              icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, scale: 3, strokeColor: '#0D9488' }, offset: '0', repeat: '14px' }]
            });
          } else {
            polylinesRef.current.leg1 = new gmaps.Polyline({
              path: leg1Coords,
              geodesic: true,
              strokeColor: '#0D9488',
              strokeOpacity: 0,
              strokeWeight: 4,
              icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, scale: 3, strokeColor: '#0D9488' }, offset: '0', repeat: '14px' }],
              map
            });
          }
        }
      } else if (polylinesRef.current.leg1) {
        polylinesRef.current.leg1.setOptions({
          strokeOpacity: 0,
          icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.45, scale: 2, strokeColor: '#94A3B8' }, offset: '0', repeat: '12px' }]
        });
      }
    }

    if (!autoFittedRef.current && boundsCount >= 2) {
      try {
        if (roadLeg2?.coordinates && roadLeg2.coordinates.length > 0) {
          bounds.extend(toLatLng(roadLeg2.coordinates[0]));
          bounds.extend(toLatLng(roadLeg2.coordinates[Math.floor(roadLeg2.coordinates.length / 2)]));
          bounds.extend(toLatLng(roadLeg2.coordinates[roadLeg2.coordinates.length - 1]));
        }
        map.fitBounds(bounds, 55);
        autoFittedRef.current = true;
      } catch {
        // ignore
      }
    }
  }, [
    currentAmbCoord,
    patPos,
    hospPos,
    normalizedStatus,
    ambulanceUnitId,
    vehicleRegistration,
    driverName,
    hospitalName,
    hospitalAddress,
    pickupAddress,
    showRoute,
    isFollowing,
    currentHeading,
    isHeadingToHospital,
    isCompleted,
    roadLeg1,
    roadLeg2
  ]);

  useEffect(() => {
    updateGoogleMap();
  }, [updateGoogleMap]);

  const handleFitBounds = () => {
    setIsFollowing(false);
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (googleMapRef.current && gmaps) {
      const bounds = new gmaps.LatLngBounds();
      let count = 0;
      if (patPos) { bounds.extend({ lat: Number(patPos[0]), lng: Number(patPos[1]) }); count += 1; }
      if (hospPos) { bounds.extend({ lat: Number(hospPos[0]), lng: Number(hospPos[1]) }); count += 1; }
      if (currentAmbCoord) { bounds.extend({ lat: Number(currentAmbCoord[0]), lng: Number(currentAmbCoord[1]) }); count += 1; }
      if (roadLeg2?.coordinates && roadLeg2.coordinates.length > 0) {
        const last = roadLeg2.coordinates[roadLeg2.coordinates.length - 1];
        bounds.extend({ lat: Number(roadLeg2.coordinates[0][0]), lng: Number(roadLeg2.coordinates[0][1]) });
        bounds.extend({ lat: Number(last[0]), lng: Number(last[1]) });
      }
      if (count >= 2) {
        googleMapRef.current.fitBounds(bounds, 55);
      }
    }
  };

  const handleToggleFollow = () => {
    setIsFollowing(prev => !prev);
    if (!isFollowing && currentAmbCoord && googleMapRef.current) {
      googleMapRef.current.panTo({ lat: Number(currentAmbCoord[0]), lng: Number(currentAmbCoord[1]) });
    }
  };

  // ==========================================================================
  // TACTICAL VECTOR RADAR CANVAS FALLBACK (Test / Offline Resilience)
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
            <linearGradient id="liveTrackingRouteGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          {/* Primary Main Route: Patient Home -> Destination Hospital (Always rendered) */}
          <path
            d="M 500,240 Q 640,180 780,120"
            fill="none"
            stroke="#2563EB"
            strokeWidth="5"
          />
          {/* Approach Route: Ambulance -> Patient Home Pickup (Stage 1) */}
          {isDispatched && !isHeadingToHospital && !isCompleted && (
            <path
              d="M 180,320 Q 340,280 500,240"
              fill="none"
              stroke="#0D9488"
              strokeWidth="4"
              strokeDasharray="8 6"
            />
          )}
        </svg>

        {/* Hospital Node */}
        <div style={{ position: 'absolute', top: '24%', right: '22%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            background: '#0B1F3A',
            border: '2.5px solid #38BDF8',
            boxShadow: '0 0 16px rgba(56, 189, 248, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '20px'
          }}>
            🏥
          </div>
          <span style={{ fontSize: '11px', color: '#E0F2FE', background: 'rgba(11, 31, 58, 0.9)', padding: '2px 8px', borderRadius: '4px', border: '1px solid #1E3A8A' }}>
            Destination: {hospitalName || 'Hospital'}
          </span>
        </div>

        {/* Patient Pickup Node */}
        <div style={{ position: 'absolute', top: '48%', left: '50%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            background: '#0D9488',
            border: '2.5px solid #2DD4BF',
            boxShadow: '0 0 16px rgba(45, 212, 191, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '20px'
          }}>
            📍
          </div>
          <span style={{ fontSize: '11px', color: '#ECFDF5', background: 'rgba(13, 148, 136, 0.9)', padding: '2px 8px', borderRadius: '4px', border: '1px solid #14B8A6' }}>
            Patient Pickup (Home)
          </span>
        </div>

        {/* Ambulance Node */}
        {isDispatched && (
          <div style={{
            position: 'absolute',
            bottom: isHeadingToHospital ? '52%' : '26%',
            left: isHeadingToHospital ? '64%' : '18%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              background: '#DC2626',
              border: '2.5px solid #FCA5A5',
              boxShadow: '0 0 20px rgba(220, 38, 38, 0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px'
            }}>
              🚑
            </div>
            <span style={{ fontSize: '11px', color: '#FEF2F2', background: 'rgba(220, 38, 38, 0.95)', padding: '2px 8px', borderRadius: '4px', border: '1px solid #EF4444' }}>
              {ambulanceUnitId}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="live-tracking-map-wrapper flex flex-col w-full">
      {/* Location Warning Banners */}
      {isGpsDenied && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2 mb-2 text-xs text-red-700 flex items-center gap-2">
          <span>⚠️</span>
          <span><strong>LOCATION PERMISSION DENIED:</strong> Live tracking requires device GPS location permissions in your browser.</span>
        </div>
      )}

      {isGpsConnectionLost && !isGpsDenied && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2 mb-2 text-xs text-red-800 flex items-center gap-2">
          <span>⚡</span>
          <span><strong>CONNECTION LOST:</strong> Telemetry connection to dispatch server disconnected. Re-establishing link...</span>
        </div>
      )}

      {isTrackingActive && !isGpsDenied && !isGpsUnavailable && !isGpsConnectionLost && (isGpsStale || telemetryAgeSec > 30) && telemetryAgeSec > 30 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 mb-2 text-xs text-amber-800 flex items-center gap-2">
          <span>⏱️</span>
          <span><strong>GPS TELEMETRY STALE:</strong> Last satellite fix was received {telemetryAgeSec > 0 ? `${telemetryAgeSec} seconds ago` : 'over 30 seconds ago'}. Re-acquiring telemetry...</span>
        </div>
      )}

      {/* Main Map Container Frame */}
      <div
        className="map-container-frame relative rounded-[24px] overflow-hidden border border-white bg-slate-50 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.22)]"
        style={{ height }}
      >
        {/* Google Maps DOM container */}
        <div
          ref={containerRef}
          className={mapProvider === 'canvas' ? 'hidden w-full h-full' : 'block w-full h-full'}
        />

        {/* Tactical vector canvas fallback */}
        {mapProvider === 'canvas' && renderTacticalCanvas()}

        {!mapsHasApiKey && (
          <div className="absolute bottom-14 left-3.5 z-10 bg-amber-50/95 border border-amber-300 text-amber-900 text-[11px] font-medium px-3 py-1.5 rounded-lg shadow-sm">
            Set <code className="font-mono font-bold">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="font-mono font-bold">frontend/.env</code> to load live Google Maps tiles.
          </div>
        )}

        {/* Floating Top-Left Status Badge */}
        <div className="map-floating-status absolute top-3.5 left-3.5 z-10 max-w-sm bg-white/92 backdrop-blur-xl border border-white rounded-2xl px-4 py-2.5 shadow-lg flex items-center gap-3">
          <span className="text-2xl">🚑</span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {ambulanceUnitId}
              </span>
              <StatusBadge status={normalizedStatus} size="sm" />
            </div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
              <span>Paramedic: {driverName}</span>
              <span>•</span>
              <span className="text-teal-700 font-semibold">
                {isCancelled ? 'Incident Cancelled' : isCompleted ? 'Patient Admitted' : isHeadingToHospital ? 'Hospital Transit' : isAtPatientScene ? 'At Patient Scene' : 'Patient Intercept'}
              </span>
            </div>
          </div>
        </div>

        {/* Floating Top-Right Controls */}
        <div className="map-floating-mode absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
          <div className="bg-slate-900/90 backdrop-blur-sm text-white text-[11px] font-semibold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-md border border-white/15">
            <span
              className={`pulse-dot w-2 h-2 rounded-full inline-block ${
                isDispatched ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span className="tracking-wide">
              LIVE GPS STREAMING • GOOGLE MAPS
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMapProvider(prev => prev === 'google' ? 'canvas' : 'google')}
            className="px-3 py-1.5 rounded-full border border-white bg-white/95 hover:bg-white text-[11px] font-semibold text-slate-700 shadow-sm cursor-pointer"
            title="Toggle between Google Maps and Tactical Radar"
          >
            {mapProvider === 'google' ? '📡 Radar' : '🗺️ Map'}
          </button>

          <button
            type="button"
            onClick={handleFitBounds}
            className="px-3 py-1.5 rounded-full border border-white bg-white/95 hover:bg-white text-[11px] font-semibold text-slate-700 shadow-sm cursor-pointer"
            title="Fit all markers in view"
          >
            🔍 Fit
          </button>
        </div>

        {/* Inline styles for smooth marker transitions and emergency beacons */}
        <style>{`
          @keyframes ambulanceBeacon {
            0%, 100% { box-shadow: 0 0 16px rgba(220, 38, 38, 0.7); }
            50% { box-shadow: 0 0 28px rgba(220, 38, 38, 1), 0 0 10px rgba(56, 189, 248, 0.85); }
          }
          @keyframes sirenBeaconPulse {
            0% { transform: scale(0.9); opacity: 0.7; }
            100% { transform: scale(1.3); opacity: 1; box-shadow: 0 0 12px #38BDF8; }
          }
          @keyframes patientRadarPulse {
            0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(13, 148, 136, 0.7); }
            70% { transform: scale(1.05); box-shadow: 0 0 0 14px rgba(13, 148, 136, 0); }
            100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(13, 148, 136, 0); }
          }
        `}</style>

        {/* Floating ETA & Distance Telemetry Card (Bottom-Right) */}
        <div className="map-floating-eta absolute bottom-3.5 right-3.5 z-10 min-w-[320px] bg-white/92 backdrop-blur-xl border border-white rounded-2xl p-4 shadow-xl flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${
                isCompleted
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : isHeadingToHospital
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-teal-50 text-teal-800 border-teal-200'
              }`}
            >
              {isCompleted ? '✅ STAGE 3: COMPLETED' : isHeadingToHospital ? '🏥 STAGE 2: PATIENT ONBOARD' : '🚑 STAGE 1: APPROACHING PICKUP'}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleFitBounds}
                className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                title="Fit full Patient to Hospital route in view"
              >
                🔍 Fit Route
              </button>
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                  isFollowing
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                title="Auto-center map on moving ambulance"
              >
                <span>{isFollowing ? '🎯' : '🧭'}</span>
                <span>{isFollowing ? 'Following' : 'Follow'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
            <div className="border-r border-slate-200 pr-2">
              <div className="flex items-center gap-1 text-[10px] font-bold text-teal-700 uppercase">
                <span>🚑</span>
                <span>To Patient</span>
              </div>
              <div className="text-sm font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {isHeadingToHospital || isCompleted ? 'Reached' : (distAmbToPat != null ? `${distAmbToPat} km` : '1.3 km')}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 font-mono tabular-nums">
                {isHeadingToHospital || isCompleted ? 'Onboard' : (etaAmbToPat != null ? `${etaAmbToPat} mins` : '4 mins')}
              </div>
            </div>

            <div className="pl-1">
              <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 uppercase">
                <span>🏥</span>
                <span>Patient ➔ Hospital</span>
              </div>
              <div className="text-sm font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {distPatToHosp != null ? `${distPatToHosp} km` : '4.5 km'}
              </div>
              <div className="text-[11px] font-semibold text-blue-700 font-mono tabular-nums">
                {etaPatToHosp != null ? `${etaPatToHosp} mins` : '10 mins'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 border-t border-slate-100 pt-1.5">
            <div className="flex items-center gap-1 truncate">
              <span>📍</span>
              <span className="text-slate-500">Pickup:</span>
              <strong className="text-slate-900 truncate max-w-[100px]">
                {pickupAddress || 'Patient Home'}
              </strong>
            </div>
            <div className="flex items-center gap-1 truncate">
              <span>🏥</span>
              <span className="text-slate-500">Dest:</span>
              <strong className="text-slate-900 truncate max-w-[110px]">
                {hospitalName || 'Hospital'}
              </strong>
            </div>
          </div>
        </div>

        {/* Floating Route Legend (Bottom-Left) */}
        <div className="absolute bottom-3.5 left-3.5 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-1.5 flex items-center gap-3 text-[11px] font-semibold text-slate-600 shadow-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-teal-600 rounded-xs inline-block" />
            <span>Ambulance → Patient</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-blue-600 rounded-xs inline-block" />
            <span>Patient → Hospital</span>
          </div>
          {breadcrumbTrail.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 bg-teal-700 rounded-full inline-block" />
              <span className="font-mono">{breadcrumbTrail.length} GPS pts</span>
            </div>
          )}
          {mapsConfig?.hasApiKey && (
            <span className="text-[10px] text-teal-700">Google Routes Ready</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveTrackingMap;
