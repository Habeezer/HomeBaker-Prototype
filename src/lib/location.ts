import {
  GOOGLE_MAPS_API_KEY,
  googleForwardGeocode,
  googleReverseGeocode,
  isGoogleMapsEnabled,
} from './googleMaps';

export { GOOGLE_MAPS_API_KEY, isGoogleMapsEnabled };

export interface Coords {
  lat: number;
  lng: number;
}

export interface Place extends Coords {
  locality: string;
  pincode: string;
  state: string;
}

/** Fallback buyer location when GPS is not available (Kasaragod, Kerala). */
export const DEFAULT_PLACE: Place = {
  locality: 'Kasaragod',
  pincode: '671121',
  state: 'Kerala',
  lat: 12.4947,
  lng: 74.9897,
};

export const KNOWN_PLACES: Place[] = [
  DEFAULT_PLACE,
  { locality: 'Kottachery', pincode: '671315', state: 'Kerala', lat: 12.5005, lng: 74.9905 },
  { locality: 'Thalangara', pincode: '671122', state: 'Kerala', lat: 12.4875, lng: 74.982 },
  { locality: 'Chengala', pincode: '671541', state: 'Kerala', lat: 12.535, lng: 75.02 },
  { locality: 'Kanhangad', pincode: '671315', state: 'Kerala', lat: 12.3085, lng: 75.091 },
  { locality: 'Bekal', pincode: '671316', state: 'Kerala', lat: 12.3947, lng: 75.0344 },
  { locality: 'Payyanur', pincode: '670307', state: 'Kerala', lat: 12.099, lng: 75.194 },
  { locality: 'Pune', pincode: '411038', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
  { locality: 'Mumbai', pincode: '400001', state: 'Maharashtra', lat: 19.076, lng: 72.8777 },
  { locality: 'Bengaluru', pincode: '560001', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
  { locality: 'Chennai', pincode: '600001', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
];

/** Find a known place by locality name or PIN code. */
export function findKnownPlace(input: string): Place | undefined {
  const needle = input.trim().toLowerCase();
  if (!needle) return undefined;
  return KNOWN_PLACES.find(
    (place) => place.locality.toLowerCase() === needle || place.pincode === needle,
  );
}

/** Great-circle distance in km. */
export function haversineKm(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthKm * Math.asin(Math.sqrt(h));
}

export function formatKm(km: number): string {
  if (!Number.isFinite(km)) return '—';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km.toFixed(1)} km`;
}

export type Vehicle = 'two' | 'four';

/** Extra charge for a 4-wheeler courier (needed for fragile items). */
export const FOUR_WHEELER_SURCHARGE = 40;

/** Distance-based delivery fee, rounded to the nearest ₹5. */
export function deliveryFeeForKm(km: number, vehicle: Vehicle = 'two'): number {
  const base = Math.max(25, Math.round((20 + Math.max(0, km) * 8) / 5) * 5);
  return vehicle === 'four' ? base + FOUR_WHEELER_SURCHARGE : base;
}

/* ------------------------------- Geolocation ------------------------------- */

export function requestCurrentPosition(): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Location is not supported on this device. Enter your locality below.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was blocked. Enter your locality and PIN code below.'
            : 'Could not read your GPS location. Enter your locality and PIN code below.';
        reject(new Error(message));
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 },
    );
  });
}

export interface ResolvedAddress {
  locality: string;
  pincode: string;
  address: string;
  house?: string;
  street?: string;
  landmark?: string;
  postOffice?: string;
}

/** Average door-to-door speed used for ETA when no Google route is available. */
export const AVG_DELIVERY_SPEED_KMH = 25;

export function travelMinutesForKm(km: number): number {
  if (!Number.isFinite(km)) return 0;
  return Math.max(4, Math.round((Math.max(0, km) / AVG_DELIVERY_SPEED_KMH) * 60));
}

/** "18 min", "1 hr 05 min" or "—" for live ETA labels. */
export function formatEta(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest > 0 ? `${hours} hr ${rest} min` : `${hours} hr`;
}

/**
 * Reverse geocode GPS coordinates. Uses the Google Geocoder when configured
 * and falls back to OpenStreetMap Nominatim, so callers keep the raw GPS
 * coordinates when both are offline.
 */
export async function reverseGeocode(coords: Coords): Promise<ResolvedAddress | null> {
  if (isGoogleMapsEnabled) {
    const googleResult = await googleReverseGeocode(coords);
    if (googleResult) {
      const locality = googleResult.city || googleResult.postOffice || 'Nearby';
      return {
        locality,
        pincode: googleResult.pincode ?? '',
        address:
          googleResult.formattedAddress ||
          [
            googleResult.house,
            googleResult.street,
            googleResult.landmark,
            googleResult.postOffice,
            locality,
            googleResult.pincode,
          ]
            .filter(Boolean)
            .join(', '),
        house: googleResult.house,
        street: googleResult.street,
        landmark: googleResult.landmark,
        postOffice: googleResult.postOffice,
      };
    }
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}&addressdetails=1`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    window.clearTimeout(timer);
    if (!response.ok) return null;
    const data = (await response.json()) as {
      address?: Record<string, string | undefined>;
      display_name?: string;
    };
    const a = data.address ?? {};
    const locality =
      a.city || a.town || a.village || a.municipality || a.suburb || a.county || 'Nearby';
    const pincode = a.postcode || '';
    const state = a.state || '';
    const road = a.road || a.pedestrian || a.neighbourhood || '';
    const suburb = a.suburb || a.neighbourhood || '';
    const postOffice = a.post_office || a.city || a.town || a.village || a.municipality || '';
    const house = a.house_number ? `${a.house_number}${road ? ` ${road}` : ''}` : '';
    const parts = [road || a.neighbourhood, locality, state, pincode].filter(Boolean);
    return {
      locality,
      pincode,
      address: parts.join(', ') || data.display_name || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
      house: house || undefined,
      street: road || suburb || undefined,
      landmark: a.amenity || suburb || a.county || undefined,
      postOffice: postOffice || undefined,
    };
  } catch {
    return null;
  }
}

/* ----------------------------- Google Maps API ----------------------------- */

export interface DistanceResult {
  km: number;
  source: 'google' | 'haversine';
}

export interface RouteEstimate {
  km: number;
  minutes: number;
}

/**
 * Driving distance and duration from the Google Maps Distance Matrix API.
 * Returns null when no API key is configured or the request fails; callers
 * fall back to Haversine distance and the average-speed ETA.
 */
export async function googleDrivingEstimate(
  origin: Coords,
  dest: Coords,
): Promise<RouteEstimate | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;
  try {
    const url =
      `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin.lat},${origin.lng}` +
      `&destinations=${dest.lat},${dest.lng}&mode=driving&units=metric&departure_time=now&key=${GOOGLE_MAPS_API_KEY}`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = (await response.json()) as {
      status?: string;
      rows?: {
        elements?: {
          status?: string;
          distance?: { value?: number };
          duration?: { value?: number };
        }[];
      }[];
    };
    const element = data.rows?.[0]?.elements?.[0];
    if (
      data.status === 'OK' &&
      element?.status === 'OK' &&
      typeof element.distance?.value === 'number'
    ) {
      return {
        km: element.distance.value / 1000,
        minutes: (element.duration?.value ?? 0) / 60,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Driving distance in km only. */
export async function googleDrivingDistance(origin: Coords, dest: Coords): Promise<number | null> {
  const estimate = await googleDrivingEstimate(origin, dest);
  return estimate ? estimate.km : null;
}

/** Forward geocode an address with Google Maps when configured. */
export async function googleGeocode(query: string): Promise<Coords | null> {
  return googleForwardGeocode(query);
}

/* ------------------------------ Delivery slots ----------------------------- */

export interface DeliverySlot {
  id: string;
  label: string;
}

/** Round up to the next half hour and keep slots inside 9:00–20:00 kitchen hours. */
function roundUpToKitchenSlot(date: Date, addDays = 0): Date {
  const next = new Date(date);
  if (addDays) next.setDate(next.getDate() + addDays);
  next.setSeconds(0, 0);
  const minutes = next.getMinutes();
  if (minutes === 0) {
    // Already on the hour.
  } else if (minutes <= 30) {
    next.setMinutes(30);
  } else {
    next.setMinutes(0);
    next.setHours(next.getHours() + 1);
  }
  if (next.getHours() < 9) next.setHours(9, 0, 0, 0);
  if (next.getHours() >= 20) {
    next.setDate(next.getDate() + 1);
    next.setHours(9, 0, 0, 0);
  }
  return next;
}

function dayLabel(date: Date, now: Date): string {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOf(date) - startOf(now)) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function timeLabel(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

/**
 * Build four 2-hour delivery windows. The first window starts only after the
 * longest lead time in the cart has passed.
 */
export function buildDeliverySlots(minLeadHours: number, now = new Date()): DeliverySlot[] {
  const earliest = roundUpToKitchenSlot(
    new Date(now.getTime() + Math.max(0, minLeadHours) * 3600000),
  );
  const offsets = [0, 3, 6, 24];
  return offsets.map((offsetHours, index) => {
    const start =
      offsetHours === 24
        ? roundUpToKitchenSlot(earliest, 1)
        : roundUpToKitchenSlot(new Date(earliest.getTime() + offsetHours * 3600000));
    const end = new Date(start.getTime() + 2 * 3600000);
    return {
      id: `slot-${index}`,
      label: `${dayLabel(start, now)}, ${timeLabel(start)} – ${timeLabel(end)}`,
    };
  });
}
