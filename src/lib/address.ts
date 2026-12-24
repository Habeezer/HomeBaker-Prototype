import { findKnownPlace, googleGeocode, isGoogleMapsEnabled, type Coords } from './location';

/** Structured Indian address used by buyers and sellers across the app. */
export interface StructuredAddress {
  /** House name / building / flat number. */
  house: string;
  /** Street name / locality / road. */
  street: string;
  /** Near landmark. */
  landmark: string;
  /** Post office. */
  postOffice: string;
  /** City / district. Defaults to Kasaragod. */
  city: string;
  /** 6-digit PIN code. */
  pincode: string;
}

export const DEFAULT_CITY = 'Kasaragod';

export const EMPTY_STRUCTURED_ADDRESS: StructuredAddress = {
  house: '',
  street: '',
  landmark: '',
  postOffice: '',
  city: DEFAULT_CITY,
  pincode: '',
};

/** Join the structured fields into one readable single-line address. */
export function composeAddress(address: StructuredAddress): string {
  return [address.house, address.street, address.landmark, address.postOffice, address.city, address.pincode]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
}

export function validateStructuredAddress(
  address: StructuredAddress,
): Partial<Record<keyof StructuredAddress, string>> {
  const errors: Partial<Record<keyof StructuredAddress, string>> = {};
  if (!address.house.trim()) errors.house = 'Enter house name, building or flat number.';
  if (!address.street.trim()) errors.street = 'Enter the street name, locality or road.';
  if (!address.landmark.trim()) errors.landmark = 'Enter a nearby landmark.';
  if (!address.postOffice.trim()) errors.postOffice = 'Enter the post office.';
  if (!address.city.trim()) errors.city = 'Enter the city or district.';
  if (!/^\d{6}$/.test(address.pincode.trim())) errors.pincode = 'Enter a 6-digit PIN code.';
  return errors;
}

export function isStructuredAddressComplete(address: StructuredAddress): boolean {
  return Object.keys(validateStructuredAddress(address)).length === 0;
}

function cleanPart(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Best-effort split of an old single-line address into the structured fields.
 * Used to migrate saved profiles and seeded baker addresses.
 */
export function parseAddressString(
  address?: string,
  fallbackCity: string = DEFAULT_CITY,
): StructuredAddress {
  const text = (address ?? '').trim();
  const pinMatch = text.match(/\b(\d{6})\b/);
  const pincode = pinMatch?.[1] ?? '';
  const parts = text
    .replace(/\b\d{6}\b/g, '')
    .split(',')
    .map((part) => cleanPart(part))
    .filter(Boolean)
    .filter(
      (part) =>
        !/^(kerala|karnataka|maharashtra|tamil nadu|india|kerala state)$/i.test(part),
    );

  const known = parts.find((part) => Boolean(findKnownPlace(part)));
  const city = cleanPart(known || fallbackCity) || DEFAULT_CITY;
  const rest = parts.filter((part) => part.toLowerCase() !== city.toLowerCase());

  const roadPart =
    rest.find((part) => /road|street|lane|nagar|colony|fort|junction|bazaar/i.test(part)) ??
    rest[0] ??
    '';
  const otherParts = rest.filter((part) => part !== roadPart);

  const house = cleanPart(otherParts[0] || rest[0] || city);
  const street = cleanPart(roadPart || city);
  const landmark = cleanPart(otherParts.find((part) => part !== house) || otherParts[1] || city);
  const postOffice = city;

  return { house, street, landmark, postOffice, city, pincode };
}

/**
 * Fill missing structured fields from an old profile shape or single-line
 * address so existing saved data stays valid.
 */
export function normalizeStructuredAddress(
  raw:
    | (Partial<StructuredAddress> & { locality?: string; address?: string })
    | null
    | undefined,
  fallbackAddress?: string,
  fallbackCity?: string,
): StructuredAddress {
  const base = parseAddressString(
    raw?.address || fallbackAddress,
    raw?.city || raw?.locality || fallbackCity,
  );
  if (!raw) return base;
  return {
    house: cleanPart(raw.house) || base.house,
    street: cleanPart(raw.street) || base.street,
    landmark: cleanPart(raw.landmark) || base.landmark,
    postOffice: cleanPart(raw.postOffice) || base.postOffice,
    city: cleanPart(raw.city) || cleanPart(raw.locality) || base.city || DEFAULT_CITY,
    pincode: (cleanPart(raw.pincode) || base.pincode).replace(/\D/g, '').slice(0, 6),
  };
}

/**
 * Resolve coordinates from the entered address fields. Uses OpenStreetMap
 * Nominatim first, then falls back to a known locality / PIN centroid.
 */
export async function geocodeStructuredAddress(address: StructuredAddress): Promise<Coords | null> {
  const query = composeAddress(address);
  if (query && isGoogleMapsEnabled) {
    const googleResult = await googleGeocode(query);
    if (googleResult) return googleResult;
  }
  if (query) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      window.clearTimeout(timer);
      if (response.ok) {
        const data = (await response.json()) as { lat?: string; lon?: string }[];
        if (Array.isArray(data) && data[0]?.lat && data[0]?.lon) {
          return { lat: Number(data[0].lat), lng: Number(data[0].lon) };
        }
      }
    } catch {
      /* offline or timed out: use the known place centroid */
    }
  }
  const known = findKnownPlace(address.city) ?? findKnownPlace(address.pincode);
  return known ? { lat: known.lat, lng: known.lng } : null;
}
