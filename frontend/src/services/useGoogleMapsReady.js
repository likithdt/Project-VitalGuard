import { useEffect, useState } from 'react';
import { useMapsConfig } from '../context/MapsConfigContext';

/**
 * Waits for the Google Maps JavaScript API loaded by <APIProvider> in App.jsx.
 * Returns true once window.google.maps.Map is available, or false when no API key
 * is configured / still loading.
 */
export function useGoogleMapsReady() {
  const { hasApiKey } = useMapsConfig() || { hasApiKey: false };
  const [ready, setReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.google?.maps?.Map)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.google?.maps?.Map) {
      setReady(true);
      return undefined;
    }
    if (!hasApiKey) {
      setReady(false);
      return undefined;
    }

    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (window.google?.maps?.Map) {
        setReady(true);
        window.clearInterval(timer);
      } else if (attempts >= 50) {
        window.clearInterval(timer);
      }
    }, 200);

    return () => window.clearInterval(timer);
  }, [hasApiKey]);

  return { ready, hasApiKey };
}

/**
 * Minimalist editorial Google Maps style inspired by calm biometric dashboards.
 * Soft pearl/lavender land, muted mint parks, cool periwinkle water, crisp white roads,
 * and hidden commercial POI clutter so hospital & ambulance markers stand out cleanly.
 */
export const VITALGUARD_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#F3F4FA' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#526074' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }, { weight: 3 }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#1E293B' }] },
  { featureType: 'administrative.neighborhood', elementType: 'labels.text.fill', stylers: [{ color: '#64748B' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#E1F0EA' }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ visibility: 'on' }, { color: '#4E7A69' }] },
  { featureType: 'poi.medical', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#ECFDF5' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#E2E6F0' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'road.arterial', elementType: 'labels.text.fill', stylers: [{ color: '#64748B' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#E2E7F4' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#CDD5E8' }] },
  { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#475569' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#D8E0F4' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6B7EA3' }] },
];

/**
 * Builds an inline SVG circular pin icon data URL for google.maps.Marker.
 */
export function buildPinIcon(googleMaps, { bg, emoji, size = 40, border = '#FFFFFF', heading = 0 }) {
  const half = size / 2;
  const fontSize = Math.round(size * 0.48);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${half}" cy="${half}" r="${half - 2}" fill="${bg}" stroke="${border}" stroke-width="3"/>
    <g transform="rotate(${heading} ${half} ${half})">
      <text x="${half}" y="${half + fontSize * 0.34}" font-size="${fontSize}" text-anchor="middle">${emoji}</text>
    </g>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new googleMaps.Size(size, size),
    anchor: new googleMaps.Point(half, half),
  };
}
