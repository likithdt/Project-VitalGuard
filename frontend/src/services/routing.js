/**
 * VitalGuard Routing & Navigation Service
 *
 * Uses the Google Routes API (routes.googleapis.com/directions/v2:computeRoutes)
 * for traffic-aware driving directions, road distance, ETA, and encoded polyline geometry.
 *
 * Fallback: Curved road interpolation with a 1.35x urban road factor when no API key
 * is configured, offline, or rate-limited.
 */

const routeCache = new Map();

// Decode Google Encoded Polyline Algorithm format into [[lat, lng], ...]
export function decodeEncodedPolyline(encoded) {
  if (!encoded || typeof encoded !== 'string') return [];
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

// Parse Google Routes duration string (e.g. "1522s") into whole minutes
function parseDurationMinutes(durationStr) {
  if (!durationStr) return null;
  const seconds = parseFloat(String(durationStr).replace(/s$/i, ''));
  if (!Number.isFinite(seconds)) return null;
  return Math.max(1, Math.round(seconds / 60));
}

// Calculate Haversine straight-line distance in km
export const calcHaversineDistance = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
};

// Generate curved road waypoints between two coordinates
export const generateCurvedRoute = (start, end, segments = 16) => {
  if (!start || !end) return [];
  const coords = [];
  const dx = end[1] - start[1];
  const dy = end[0] - start[0];
  const midLat = (start[0] + end[0]) / 2 + dx * 0.15;
  const midLng = (start[1] + end[1]) / 2 - dy * 0.15;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const lat = (1 - t) * (1 - t) * start[0] + 2 * (1 - t) * t * midLat + t * t * end[0];
    const lng = (1 - t) * (1 - t) * start[1] + 2 * (1 - t) * t * midLng + t * t * end[1];
    coords.push([lat, lng]);
  }
  return coords;
};

/**
 * Fetch traffic-aware driving directions from Google Routes API.
 * @param {[number, number]} start [lat, lng]
 * @param {[number, number]} end [lat, lng]
 * @returns {Promise<{ distanceKm: number, etaMinutes: number, coordinates: [number, number][], provider: string }>}
 */
export async function getDrivingRoute(start, end) {
  if (!start || !end || start[0] == null || start[1] == null || end[0] == null || end[1] == null) {
    return null;
  }

  const startLat = Number(start[0]);
  const startLng = Number(start[1]);
  const endLat = Number(end[0]);
  const endLng = Number(end[1]);

  const cacheKey = `${startLat.toFixed(4)},${startLng.toFixed(4)}->${endLat.toFixed(4)},${endLng.toFixed(4)}`;
  if (routeCache.has(cacheKey)) {
    return routeCache.get(cacheKey);
  }

  const straightLine = calcHaversineDistance(startLat, startLng, endLat, endLng) || 1.0;
  const fallbackDistanceKm = Number((straightLine * 1.35).toFixed(1));
  const fallbackEtaMinutes = Math.max(1, Math.round((fallbackDistanceKm / 32) * 60));
  const fallbackCoords = generateCurvedRoute([startLat, startLng], [endLat, endLng]);

  const fallbackResult = {
    distanceKm: fallbackDistanceKm,
    etaMinutes: fallbackEtaMinutes,
    coordinates: fallbackCoords,
    provider: 'fallback-road-model',
  };

  const apiKey = String(import.meta.env?.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (!apiKey) {
    return fallbackResult;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: startLat, longitude: startLng } } },
        destination: { location: { latLng: { latitude: endLat, longitude: endLng } } },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
      }),
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      routeCache.set(cacheKey, fallbackResult);
      return fallbackResult;
    }

    const data = await res.json();
    const route = data?.routes?.[0];
    if (route && route.distanceMeters != null) {
      const distKm = Number((route.distanceMeters / 1000).toFixed(1));
      const etaMin = parseDurationMinutes(route.duration) ?? fallbackEtaMinutes;
      const decoded = decodeEncodedPolyline(route.polyline?.encodedPolyline);
      const result = {
        distanceKm: distKm,
        etaMinutes: etaMin,
        coordinates: decoded.length >= 2 ? decoded : fallbackCoords,
        provider: 'google-routes',
      };
      routeCache.set(cacheKey, result);
      return result;
    }
  } catch {
    // Network error or timeout, return fallback road estimate
  }

  routeCache.set(cacheKey, fallbackResult);
  return fallbackResult;
}

/**
 * Calculate complete journey telemetry for all transit phases.
 */
export async function calculateCompleteJourneyTelemetry(ambulanceCoord, patientCoord, hospitalCoord) {
  const [ambToPat, patToHosp] = await Promise.all([
    ambulanceCoord && patientCoord ? getDrivingRoute(ambulanceCoord, patientCoord) : Promise.resolve(null),
    patientCoord && hospitalCoord ? getDrivingRoute(patientCoord, hospitalCoord) : Promise.resolve(null),
  ]);

  const distToPat = ambToPat?.distanceKm != null ? ambToPat.distanceKm : null;
  const etaToPat = ambToPat?.etaMinutes != null ? ambToPat.etaMinutes : null;

  const distPatToHosp = patToHosp?.distanceKm != null ? patToHosp.distanceKm : null;
  const etaPatToHosp = patToHosp?.etaMinutes != null ? patToHosp.etaMinutes : null;

  const totalDist = (distToPat != null && distPatToHosp != null)
    ? Number((distToPat + distPatToHosp).toFixed(1))
    : (distToPat || distPatToHosp);
  const totalEta = (etaToPat != null && etaPatToHosp != null)
    ? (etaToPat + etaPatToHosp)
    : (etaToPat || etaPatToHosp);

  return {
    ambulanceToPatient: { distanceKm: distToPat, etaMinutes: etaToPat, coordinates: ambToPat?.coordinates || [] },
    patientToHospital: { distanceKm: distPatToHosp, etaMinutes: etaPatToHosp, coordinates: patToHosp?.coordinates || [] },
    totalDistanceKm: totalDist,
    totalEtaMinutes: totalEta,
  };
}
