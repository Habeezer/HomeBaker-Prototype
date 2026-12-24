import { useEffect, useState } from 'react';
import type { Coords } from '../lib/location';

export interface LiveLocationState {
  coords: Coords | null;
  accuracy: number | null;
  error: string | null;
  tracking: boolean;
  lastUpdate: number | null;
}

const INITIAL_STATE: LiveLocationState = {
  coords: null,
  accuracy: null,
  error: null,
  tracking: false,
  lastUpdate: null,
};

function permissionErrorText(error: GeolocationPositionError) {
  if (error.code === error.PERMISSION_DENIED) {
    return 'Location permission was blocked. Using the saved address pin.';
  }
  if (error.code === error.TIMEOUT) {
    return 'GPS is taking too long. Using the saved address pin.';
  }
  return 'Live GPS is not available right now. Using the saved address pin.';
}

/**
 * Continuous real-time GPS tracking with navigator.geolocation.watchPosition.
 * Moving buyers or delivery partners update coordinates continuously until the
 * component unmounts or tracking is switched off.
 */
export function useLiveLocation(enabled = true): LiveLocationState {
  const [state, setState] = useState<LiveLocationState>(INITIAL_STATE);

  useEffect(() => {
    if (!enabled) {
      setState((prev) => ({ ...prev, tracking: false }));
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState({
        coords: null,
        accuracy: null,
        error: 'Location tracking is not supported on this device.',
        tracking: false,
        lastUpdate: null,
      });
      return;
    }

    setState((prev) => ({ ...prev, tracking: true, error: null }));
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setState({
          coords: { lat: position.coords.latitude, lng: position.coords.longitude },
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
          error: null,
          tracking: true,
          lastUpdate: Date.now(),
        });
      },
      (error) => {
        setState((prev) => ({
          ...prev,
          error: permissionErrorText(error),
          tracking: false,
        }));
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled]);

  return state;
}
