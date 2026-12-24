import { useState } from 'react';
import { IonIcon } from '@ionic/react';
import { locationOutline, navigateOutline } from 'ionicons/icons';
import MapPreview from './MapPreview';
import { DEFAULT_PLACE, requestCurrentPosition, reverseGeocode, type Coords } from '../lib/location';
import { geocodeStructuredAddress, type StructuredAddress } from '../lib/address';

interface StructuredAddressFormProps {
  value: StructuredAddress;
  onChange: (next: StructuredAddress) => void;
  coords: Coords | null;
  onCoordsChange: (coords: Coords, source: 'gps' | 'manual') => void;
  errors?: Partial<Record<string, string>>;
  mapHeight?: number;
}

/**
 * Reusable structured address form: 4 required address boxes + city & PIN,
 * a "Detect Live GPS" button, a draggable map marker and an always-visible
 * interactive Google Map / OpenStreetMap preview.
 */
export default function StructuredAddressForm({
  value,
  onChange,
  coords,
  onCoordsChange,
  errors = {},
  mapHeight = 220,
}: StructuredAddressFormProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [gpsDot, setGpsDot] = useState<Coords | null>(null);

  const update = (field: keyof StructuredAddress, next: string) => {
    onChange({ ...value, [field]: next });
  };

  const handleGps = async () => {
    setBusy(true);
    setMessage('');
    try {
      const position = await requestCurrentPosition();
      setGpsDot(position);
      onCoordsChange(position, 'gps');
      const resolved = await reverseGeocode(position);
      if (resolved) {
        const next: StructuredAddress = { ...value };
        if (resolved.house && !next.house.trim()) next.house = resolved.house;
        if (resolved.street) next.street = resolved.street;
        if (resolved.landmark) next.landmark = resolved.landmark;
        if (resolved.postOffice) next.postOffice = resolved.postOffice;
        if (resolved.locality && resolved.locality !== 'Nearby') next.city = resolved.locality;
        if (resolved.pincode) {
          next.pincode = resolved.pincode.replace(/\D/g, '').slice(0, 6);
        }
        onChange(next);
        setMessage(
          'Live GPS pinned and map centered. Street, landmark, post office and PIN were filled from the GPS point. Drag the pin to fine-tune it.',
        );
      } else {
        setMessage(
          'Live GPS pinned and map centered. Reverse geocoding is offline — fill the address fields or drag the pin.',
        );
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not read your location.');
    } finally {
      setBusy(false);
    }
  };

  const handleGeocode = async () => {
    setBusy(true);
    setMessage('');
    try {
      const found = await geocodeStructuredAddress(value);
      if (found) {
        onCoordsChange(found, 'manual');
        setMessage('Map updated from the entered address fields.');
      } else {
        setMessage('Could not find that address. Use Detect Live GPS or click the map to pin it.');
      }
    } finally {
      setBusy(false);
    }
  };

  const pin = coords ?? { lat: DEFAULT_PLACE.lat, lng: DEFAULT_PLACE.lng };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] leading-relaxed text-taupe">
          Enter the full structured address. All fields except the map pin are required.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleGps}
            disabled={busy}
            className="btn-ghost px-3 py-2 text-xs"
          >
            <IonIcon icon={navigateOutline} className="text-[14px]" aria-hidden="true" />
            {busy ? 'Locating…' : 'Detect Live GPS'}
          </button>
          <button
            type="button"
            onClick={handleGeocode}
            disabled={busy}
            className="btn-ghost px-3 py-2 text-xs"
          >
            <IonIcon icon={locationOutline} className="text-[14px]" aria-hidden="true" />
            Update map from address
          </button>
        </div>
      </div>

      {message && (
        <p
          role="status"
          className="rounded-xl border border-honey/30 bg-honey-soft px-3 py-2 text-xs leading-relaxed text-cocoa"
        >
          {message}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">
            House Name / Building / Flat No. <span className="text-brand">*</span>
          </span>
          <input
            type="text"
            value={value.house}
            onChange={(event) => update('house', event.target.value)}
            placeholder="e.g. Krishna Nivas, Flat 2B"
            className="field"
          />
          {errors.house && (
            <span className="mt-1 block text-xs font-medium text-berry">{errors.house}</span>
          )}
        </label>

        <label className="block">
          <span className="field-label">
            Street Name / Locality / Road <span className="text-brand">*</span>
          </span>
          <input
            type="text"
            value={value.street}
            onChange={(event) => update('street', event.target.value)}
            placeholder="e.g. Kottachery Road"
            className="field"
          />
          {errors.street && (
            <span className="mt-1 block text-xs font-medium text-berry">{errors.street}</span>
          )}
        </label>

        <label className="block">
          <span className="field-label">
            Near Landmark <span className="text-brand">*</span>
          </span>
          <input
            type="text"
            value={value.landmark}
            onChange={(event) => update('landmark', event.target.value)}
            placeholder="e.g. Near Government Hospital"
            className="field"
          />
          {errors.landmark && (
            <span className="mt-1 block text-xs font-medium text-berry">{errors.landmark}</span>
          )}
        </label>

        <label className="block">
          <span className="field-label">
            Post Office <span className="text-brand">*</span>
          </span>
          <input
            type="text"
            value={value.postOffice}
            onChange={(event) => update('postOffice', event.target.value)}
            placeholder="e.g. Kasaragod Head Post Office"
            className="field"
          />
          {errors.postOffice && (
            <span className="mt-1 block text-xs font-medium text-berry">{errors.postOffice}</span>
          )}
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
        <label className="block">
          <span className="field-label">
            City / District <span className="text-brand">*</span>
          </span>
          <input
            type="text"
            value={value.city}
            onChange={(event) => update('city', event.target.value)}
            placeholder="Kasaragod"
            className="field"
          />
          {errors.city && (
            <span className="mt-1 block text-xs font-medium text-berry">{errors.city}</span>
          )}
        </label>

        <label className="block">
          <span className="field-label">
            PIN Code <span className="text-brand">*</span>
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={value.pincode}
            onChange={(event) =>
              update('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="671121"
            maxLength={6}
            className="field"
          />
          {errors.pincode && (
            <span className="mt-1 block text-xs font-medium text-berry">{errors.pincode}</span>
          )}
        </label>
      </div>

      {errors.coords && <p className="text-xs font-medium text-berry">{errors.coords}</p>}

      <MapPreview
        pins={[
          {
            lat: pin.lat,
            lng: pin.lng,
            label: 'Pinned location',
            tone: 'brand',
            draggable: true,
          },
        ]}
        liveCoords={gpsDot}
        height={mapHeight}
        onPick={(next) => {
          onCoordsChange(next, 'manual');
          setGpsDot(null);
          setMessage('Pin moved on the map.');
        }}
        onPinMove={(_index, next) => {
          onCoordsChange(next, 'manual');
          setGpsDot(null);
          setMessage('Pin dragged. Coordinates updated automatically.');
        }}
      />

      <p className="text-[11px] leading-relaxed text-taupe">
        {coords
          ? `Pinned coordinates: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
          : 'Location not pinned yet. Use Detect Live GPS, update from the address, or click the map.'}{' '}
        · Drag the pin or click the map to update coordinates.
      </p>
    </div>
  );
}
