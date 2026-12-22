import React, { useEffect, useRef } from 'react';
import { useGoogleMapsReady, buildPinIcon } from '../services/useGoogleMapsReady';

const MapComponent = ({ patientLoc, ambulanceLoc, hospitalLoc }) => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({ patient: null, ambulance: null, hospital: null });
  const routePolylineRef = useRef(null);
  const infoWindowRef = useRef(null);
  const { ready: mapsReady, hasApiKey } = useGoogleMapsReady();

  useEffect(() => {
    if (!mapsReady || !mapRef.current) return undefined;
    const gmaps = window.google.maps;

    const defaultLat = patientLoc ? patientLoc[0] : 12.9716;
    const defaultLng = patientLoc ? patientLoc[1] : 77.5946;

    const map = new gmaps.Map(mapRef.current, {
      center: { lat: defaultLat, lng: defaultLng },
      zoom: 13,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });

    infoWindowRef.current = new gmaps.InfoWindow();
    mapInstanceRef.current = map;

    return () => {
      if (routePolylineRef.current) routePolylineRef.current.setMap(null);
      Object.values(markersRef.current).forEach((m) => m && m.setMap(null));
      markersRef.current = { patient: null, ambulance: null, hospital: null };
      routePolylineRef.current = null;
      mapInstanceRef.current = null;
    };
  }, [mapsReady]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (!map || !gmaps) return;

    const bounds = new gmaps.LatLngBounds();
    let hasPoint = false;

    const upsertMarker = (key, loc, iconOpts, label) => {
      if (loc && loc[0] != null && loc[1] != null) {
        const pos = { lat: Number(loc[0]), lng: Number(loc[1]) };
        if (markersRef.current[key]) {
          markersRef.current[key].setPosition(pos);
        } else {
          const marker = new gmaps.Marker({
            position: pos,
            map,
            icon: buildPinIcon(gmaps, iconOpts),
            title: label,
          });
          marker.addListener('click', () => {
            if (infoWindowRef.current) {
              infoWindowRef.current.setContent(`<strong>${label}</strong>`);
              infoWindowRef.current.open({ anchor: marker, map });
            }
          });
          markersRef.current[key] = marker;
        }
        bounds.extend(pos);
        hasPoint = true;
      } else if (markersRef.current[key]) {
        markersRef.current[key].setMap(null);
        markersRef.current[key] = null;
      }
    };

    upsertMarker('patient', patientLoc, { bg: '#0D9488', emoji: '👤', size: 36 }, 'Patient (Emergency Location)');
    upsertMarker('hospital', hospitalLoc, { bg: '#0B1F3A', emoji: '🏥', size: 36 }, 'Assigned Hospital');
    upsertMarker('ambulance', ambulanceLoc, { bg: '#DC2626', emoji: '🚑', size: 42 }, 'Dispatched Ambulance');

    const points = [];
    if (ambulanceLoc) points.push({ lat: Number(ambulanceLoc[0]), lng: Number(ambulanceLoc[1]) });
    if (patientLoc) points.push({ lat: Number(patientLoc[0]), lng: Number(patientLoc[1]) });
    if (hospitalLoc) points.push({ lat: Number(hospitalLoc[0]), lng: Number(hospitalLoc[1]) });

    if (points.length >= 2) {
      if (routePolylineRef.current) {
        routePolylineRef.current.setPath(points);
      } else {
        routePolylineRef.current = new gmaps.Polyline({
          path: points,
          geodesic: true,
          strokeColor: '#EF4444',
          strokeOpacity: 0,
          strokeWeight: 4,
          icons: [
            {
              icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.8, scale: 3, strokeColor: '#EF4444' },
              offset: '0',
              repeat: '12px',
            },
          ],
          map,
        });
      }
    } else if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }

    if (hasPoint) {
      map.fitBounds(bounds, 50);
    }
  }, [patientLoc, ambulanceLoc, hospitalLoc, mapsReady]);

  if (!mapsReady) {
    return (
      <div className="relative w-full h-full rounded-xl bg-slate-900 text-slate-200 flex flex-col items-center justify-center p-6 text-center border border-slate-700">
        <span className="text-2xl mb-2">🗺️</span>
        <p className="text-sm font-semibold">
          {hasApiKey ? 'Loading Google Maps...' : 'Google Maps API Key Required'}
        </p>
        {!hasApiKey && (
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            Set <code className="font-mono text-teal-300">VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
            <code className="font-mono text-teal-300">frontend/.env</code> and restart the frontend.
          </p>
        )}
      </div>
    );
  }

  return <div ref={mapRef} className="w-full h-full rounded-xl" />;
};

export default MapComponent;
