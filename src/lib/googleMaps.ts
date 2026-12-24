import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

/** Central Google Maps key used by the loader, geocoding and distance APIs. */
export const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

export const isGoogleMapsEnabled = GOOGLE_MAPS_API_KEY.length > 0;

let loadPromise: Promise<void> | null = null;

/**
 * Load the Google Maps JavaScript API once, including the places, geometry
 * and routes libraries. When no API key is configured the promise rejects so
 * callers can use the Leaflet / OpenStreetMap style fallback map.
 */
export function loadGoogleMaps(): Promise<void> {
  if (!isGoogleMapsEnabled) {
    return Promise.reject(new Error('Google Maps API key is not configured.'));
  }
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps needs a browser window.'));
  }
  if (!loadPromise) {
    try {
      setOptions({ key: GOOGLE_MAPS_API_KEY, v: 'weekly' });
    } catch {
      /* options already set by another call */
    }
    loadPromise = Promise.all([
      importLibrary('maps'),
      importLibrary('places'),
      importLibrary('geometry'),
      importLibrary('routes'),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        loadPromise = null;
        throw error;
      });
  }
  return loadPromise;
}

export interface GoogleReverseGeocodeResult {
  house?: string;
  street?: string;
  landmark?: string;
  postOffice?: string;
  city?: string;
  pincode?: string;
  formattedAddress?: string;
}

/**
 * Reverse geocode GPS coordinates with the Google Geocoder. Returns null when
 * Google Maps is not configured or the request fails.
 */
export async function googleReverseGeocode(coords: {
  lat: number;
  lng: number;
}): Promise<GoogleReverseGeocodeResult | null> {
  if (!isGoogleMapsEnabled) return null;
  try {
    await loadGoogleMaps();
    const geocoder = new google.maps.Geocoder();
    const response = await geocoder.geocode({
      location: new google.maps.LatLng(coords.lat, coords.lng),
    });
    const result = response.results?.[0];
    if (!result) return null;

    const component = (type: string) =>
      result.address_components.find((part) => part.types.includes(type))?.long_name ?? '';

    const streetNumber = component('street_number') || component('premise') || component('subpremise');
    const route = component('route');
    const sublocality =
      component('sublocality_level_1') || component('sublocality') || component('neighborhood');
    const locality =
      component('locality') ||
      component('administrative_area_level_2') ||
      component('administrative_area_level_3');
    const pincode = component('postal_code');
    const pointOfInterest =
      component('point_of_interest') || component('establishment') || component('park');
    const placeName = (result as unknown as { name?: string }).name ?? '';
    const premiseName = placeName && placeName !== route && placeName !== locality ? placeName : '';
    const house = [streetNumber, premiseName].filter(Boolean).join(' ');
    const postOffice = /post/i.test(pointOfInterest) ? pointOfInterest : locality || sublocality;

    return {
      house: house || undefined,
      street: route || sublocality || undefined,
      landmark: pointOfInterest || sublocality || locality || undefined,
      postOffice: postOffice || undefined,
      city: locality || undefined,
      pincode: pincode ? pincode.replace(/\D/g, '').slice(0, 6) : undefined,
      formattedAddress: result.formatted_address,
    };
  } catch {
    return null;
  }
}

/** Forward geocode a free-form address with the Google Geocoder. */
export async function googleForwardGeocode(query: string): Promise<{
  lat: number;
  lng: number;
} | null> {
  if (!isGoogleMapsEnabled || !query.trim()) return null;
  try {
    await loadGoogleMaps();
    const geocoder = new google.maps.Geocoder();
    const response = await geocoder.geocode({ address: query });
    const location = response.results?.[0]?.geometry.location;
    if (!location) return null;
    return { lat: location.lat(), lng: location.lng() };
  } catch {
    return null;
  }
}
