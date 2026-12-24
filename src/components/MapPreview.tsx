import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { IonIcon } from '@ionic/react';
import { locationOutline } from 'ionicons/icons';
import { DEFAULT_PLACE, type Coords } from '../lib/location';
import { isGoogleMapsEnabled, loadGoogleMaps } from '../lib/googleMaps';

export interface MapPin extends Coords {
  label?: string;
  tone?: 'brand' | 'sage';
  /** When true the pin can be dragged to update coordinates. */
  draggable?: boolean;
}

interface MapPreviewProps {
  pins: MapPin[];
  height?: number;
  /** When set and no Google key is configured, clicking the map moves the pin. */
  onPick?: (coords: Coords) => void;
  /** Called when a draggable pin is dragged on either map engine. */
  onPinMove?: (index: number, coords: Coords) => void;
  /** Draw a live route polyline between the first and the last pin. */
  showRoute?: boolean;
  /** Extra live GPS dot, for example the buyer's moving location. */
  liveCoords?: Coords | null;
  hint?: string;
  className?: string;
}

interface Bounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

function mercatorY(lat: number) {
  const clamped = Math.max(-85, Math.min(85, lat));
  return Math.log(Math.tan(Math.PI / 4 + (clamped * Math.PI) / 360));
}

function inverseMercatorY(y: number) {
  return (Math.atan(Math.sinh(y)) * 180) / Math.PI;
}

function computeBounds(pins: Coords[]): Bounds {
  const lats = pins.map((pin) => pin.lat);
  const lngs = pins.map((pin) => pin.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(maxLat - minLat, 0.014);
  const lngSpan = Math.max(maxLng - minLng, 0.014);
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const halfLat = latSpan * 0.9;
  const halfLng = lngSpan * 0.9;
  return {
    minLat: centerLat - halfLat,
    maxLat: centerLat + halfLat,
    minLng: centerLng - halfLng,
    maxLng: centerLng + halfLng,
  };
}

function projectPercent(bounds: Bounds, coords: Coords) {
  const topMerc = mercatorY(bounds.maxLat);
  const bottomMerc = mercatorY(bounds.minLat);
  const left = ((coords.lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 100;
  const top = ((topMerc - mercatorY(coords.lat)) / (topMerc - bottomMerc)) * 100;
  return { left, top };
}

function coordsFromPoint(
  container: HTMLElement | null,
  clientX: number,
  clientY: number,
  bounds: Bounds,
): Coords | null {
  if (!container) return null;
  const rect = container.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const xFrac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const yFrac = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  const lng = bounds.minLng + xFrac * (bounds.maxLng - bounds.minLng);
  const topMerc = mercatorY(bounds.maxLat);
  const bottomMerc = mercatorY(bounds.minLat);
  const merc = topMerc - yFrac * (topMerc - bottomMerc);
  return { lat: Number(inverseMercatorY(merc).toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function pinIconDataUrl(color: string) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">` +
    `<path d="M18 1C9 1 2 8 2 17c0 11 16 26 16 26s16-15 16-26C34 8 27 1 18 1z" fill="${color}" stroke="#fff" stroke-width="2.5"/>` +
    `<circle cx="18" cy="17" r="6" fill="#fff"/></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function liveDotIconDataUrl() {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">` +
    `<circle cx="11" cy="11" r="10" fill="#2E7D5B" fill-opacity="0.22"/>` +
    `<circle cx="11" cy="11" r="6" fill="#2E7D5B" stroke="#fff" stroke-width="2"/></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/* ------------------------------- Google Map -------------------------------- */

function GoogleMapView({
  pins,
  height,
  onPick,
  onPinMove,
  showRoute,
  liveCoords,
  hint,
  className,
  onLoadFailed,
}: MapPreviewProps & { onLoadFailed: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const rendererRef = useRef<google.maps.DirectionsRenderer | null>(null);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const initialCenterRef = useRef<Coords>(pins[0] ?? { lat: DEFAULT_PLACE.lat, lng: DEFAULT_PLACE.lng });
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onPinMoveRef = useRef(onPinMove);
  onPinMoveRef.current = onPinMove;
  const loadFailedRef = useRef(onLoadFailed);
  loadFailedRef.current = onLoadFailed;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const map = new google.maps.Map(containerRef.current, {
          center: initialCenterRef.current,
          zoom: 14,
          zoomControl: true,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          clickableIcons: false,
        });
        map.addListener('click', (event: google.maps.MapMouseEvent) => {
          const latLng = event.latLng;
          if (latLng && onPickRef.current) {
            onPickRef.current({ lat: latLng.lat(), lng: latLng.lng() });
          }
        });
        mapRef.current = map;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) loadFailedRef.current();
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const pinsKey = pins
    .map(
      (pin) =>
        `${pin.lat.toFixed(6)},${pin.lng.toFixed(6)},${pin.tone ?? 'brand'},${pin.draggable ? 1 : 0}`,
    )
    .join('|');
  const liveKey = liveCoords
    ? `${liveCoords.lat.toFixed(6)},${liveCoords.lng.toFixed(6)}`
    : '';

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const map = mapRef.current;
    let cancelled = false;

    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
    rendererRef.current?.setMap(null);
    rendererRef.current = null;
    polylineRef.current?.setMap(null);
    polylineRef.current = null;

    const bounds = new google.maps.LatLngBounds();
    pins.forEach((pin, index) => {
      const marker = new google.maps.Marker({
        map,
        position: { lat: pin.lat, lng: pin.lng },
        title: pin.label ?? 'Pinned location',
        draggable: Boolean(pin.draggable),
        icon: pinIconDataUrl(pin.tone === 'sage' ? '#2E7D5B' : '#D95D39'),
        zIndex: 10 + index,
      });
      if (pin.draggable) {
        marker.addListener('dragend', (event: google.maps.MapMouseEvent) => {
          const latLng = event.latLng;
          if (latLng) {
            onPinMoveRef.current?.(index, { lat: latLng.lat(), lng: latLng.lng() });
          }
        });
      }
      markersRef.current.push(marker);
      bounds.extend({ lat: pin.lat, lng: pin.lng });
    });

    if (liveCoords) {
      const liveMarker = new google.maps.Marker({
        map,
        position: liveCoords,
        title: 'Live GPS location',
        icon: liveDotIconDataUrl(),
        zIndex: 5,
      });
      markersRef.current.push(liveMarker);
      bounds.extend(liveCoords);
    }

    if (pins.length === 1 && !liveCoords) {
      map.setCenter({ lat: pins[0].lat, lng: pins[0].lng });
      map.setZoom(15);
    } else if (pins.length > 0) {
      map.fitBounds(bounds, { top: 56, right: 40, bottom: 44, left: 40 });
    }

    if (showRoute && pins.length >= 2) {
      const origin = { lat: pins[0].lat, lng: pins[0].lng };
      const destination = {
        lat: pins[pins.length - 1].lat,
        lng: pins[pins.length - 1].lng,
      };
      const renderer = new google.maps.DirectionsRenderer({
        suppressMarkers: true,
        preserveViewport: true,
        polylineOptions: { strokeColor: '#D95D39', strokeOpacity: 0.9, strokeWeight: 5 },
      });
      renderer.setMap(map);
      rendererRef.current = renderer;
      const service = new google.maps.DirectionsService();
      service.route(
        { origin, destination, travelMode: google.maps.TravelMode.DRIVING },
        (result, status) => {
          if (cancelled) return;
          if (status === google.maps.DirectionsStatus.OK && result) {
            renderer.setDirections(result);
          } else {
            polylineRef.current = new google.maps.Polyline({
              map,
              path: [origin, destination],
              strokeColor: '#D95D39',
              strokeOpacity: 0.8,
              strokeWeight: 4,
            });
          }
        },
      );
    }

    return () => {
      cancelled = true;
    };
    // pinsKey/liveKey capture pin and live coordinate changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pinsKey, liveKey, showRoute]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-line bg-cream ${className ?? ''}`}
      style={{ height }}
    >
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      <span className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
        Google Maps live
      </span>
      {hint && (
        <span className="pointer-events-none absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
          {hint}
        </span>
      )}
    </div>
  );
}

/* ----------------------------- OSM fallback map ---------------------------- */

function OsmMapView({
  pins,
  height = 220,
  onPick,
  onPinMove,
  showRoute,
  liveCoords,
  hint,
  className = '',
}: MapPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragBoundsRef = useRef<Bounds | null>(null);
  const justDraggedRef = useRef(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const safePins: MapPin[] =
    pins.length > 0
      ? pins
      : [{ lat: DEFAULT_PLACE.lat, lng: DEFAULT_PLACE.lng, label: 'Approximate location', tone: 'brand' }];

  const computedBounds = computeBounds(liveCoords ? [...safePins, liveCoords] : safePins);
  const viewBounds =
    dragIndex !== null && dragBoundsRef.current ? dragBoundsRef.current : computedBounds;

  const osmSrc =
    `https://www.openstreetmap.org/export/embed.html?bbox=${viewBounds.minLng},${viewBounds.minLat},` +
    `${viewBounds.maxLng},${viewBounds.maxLat}&layer=mapnik`;

  const handlePick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onPick || justDraggedRef.current) return;
    const coords = coordsFromPoint(containerRef.current, event.clientX, event.clientY, viewBounds);
    if (coords) onPick(coords);
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>, index: number) => {
    event.stopPropagation();
    event.preventDefault();
    dragBoundsRef.current = viewBounds;
    setDragIndex(index);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture not supported */
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragIndex === null || !dragBoundsRef.current) return;
    const coords = coordsFromPoint(containerRef.current, event.clientX, event.clientY, dragBoundsRef.current);
    if (!coords) return;
    if (onPinMove) onPinMove(dragIndex, coords);
    else if (safePins.length === 1 && onPick) onPick(coords);
  };

  const endDrag = () => {
    if (dragIndex === null) return;
    justDraggedRef.current = true;
    window.setTimeout(() => {
      justDraggedRef.current = false;
    }, 220);
    dragBoundsRef.current = null;
    setDragIndex(null);
  };

  const topMerc = mercatorY(viewBounds.maxLat);
  const bottomMerc = mercatorY(viewBounds.minLat);

  return (
    <div
      ref={containerRef}
      className={`relative touch-none overflow-hidden rounded-2xl border border-line bg-cream ${className}`}
      style={{ height }}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <iframe
        title="Address map preview"
        src={osmSrc}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="pointer-events-none absolute inset-0 h-full w-full border-0"
      />

      {/* Route line fallback when Google Directions is not available */}
      {showRoute && safePins.length >= 2 && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {safePins.slice(1).map((pin, index) => {
            const from = safePins[index];
            const x1 = ((from.lng - viewBounds.minLng) / (viewBounds.maxLng - viewBounds.minLng)) * 100;
            const y1 = ((topMerc - mercatorY(from.lat)) / (topMerc - bottomMerc)) * 100;
            const x2 = ((pin.lng - viewBounds.minLng) / (viewBounds.maxLng - viewBounds.minLng)) * 100;
            const y2 = ((topMerc - mercatorY(pin.lat)) / (topMerc - bottomMerc)) * 100;
            return (
              <line
                key={`${index}-${x1.toFixed(2)}-${y1.toFixed(2)}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#D95D39"
                strokeWidth="3"
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
      )}

      {/* Interactive overlay for pick + draggable pins */}
      <div
        onClick={handlePick}
        className={`absolute inset-0 ${onPick && dragIndex === null ? 'cursor-crosshair' : ''}`}
        aria-hidden="true"
      >
        {liveCoords && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${projectPercent(viewBounds, liveCoords).left}%`, top: `${projectPercent(viewBounds, liveCoords).top}%` }}
          >
            <span className="relative flex h-4 w-4">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage opacity-60" />
              <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-white bg-sage shadow" />
            </span>
          </div>
        )}

        {safePins.map((pin, index) => {
          const { left, top } = projectPercent(viewBounds, pin);
          const tone = pin.tone === 'sage' ? 'bg-sage' : 'bg-brand';
          const canDrag = Boolean(pin.draggable) || (safePins.length === 1 && Boolean(onPick));
          return (
            <div
              key={`${pin.lat.toFixed(4)}-${pin.lng.toFixed(4)}-${index}`}
              className={`absolute -translate-x-1/2 -translate-y-full ${
                canDrag ? 'cursor-grab touch-none active:cursor-grabbing' : ''
              }`}
              style={{ left: `${left}%`, top: `${top}%`, zIndex: dragIndex === index ? 30 : 10 + index }}
              onClick={(event) => event.stopPropagation()}
              onPointerDown={canDrag ? (event) => startDrag(event, index) : undefined}
            >
              <span
                className={`grid h-8 w-8 place-items-center rounded-full border-2 border-white text-white shadow-warm ${tone}`}
              >
                <IonIcon icon={locationOutline} className="text-[17px]" aria-hidden="true" />
              </span>
              {pin.label && (
                <span
                  className="mt-1 block max-w-[132px] -translate-x-1/2 truncate rounded-full bg-surface/95 px-2 py-0.5 text-center text-[10px] font-semibold text-cocoa shadow-warm-sm"
                  style={{ marginLeft: '50%' }}
                >
                  {pin.label}
                </span>
              )}
            </div>
          );
        })}
        {onPick && dragIndex === null && (
          <span className="pointer-events-none absolute inset-x-0 bottom-9 mx-auto w-fit rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
            {safePins.some((pin) => pin.draggable) || safePins.length === 1
              ? 'Click the map or drag the pin'
              : 'Click the map to move the pin'}
          </span>
        )}
      </div>

      <span className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
        {isGoogleMapsEnabled ? 'OpenStreetMap fallback' : 'OpenStreetMap preview'}
      </span>
      {hint && (
        <span className="pointer-events-none absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
          {hint}
        </span>
      )}
    </div>
  );
}

/**
 * Interactive map preview. Uses the Google Maps JavaScript API (with the
 * places, geometry and routes libraries) when VITE_GOOGLE_MAPS_API_KEY is set,
 * and always falls back to an interactive OpenStreetMap preview.
 */
export default function MapPreview(props: MapPreviewProps) {
  const [googleFailed, setGoogleFailed] = useState(false);

  if (isGoogleMapsEnabled && !googleFailed) {
    return <GoogleMapView {...props} onLoadFailed={() => setGoogleFailed(true)} />;
  }
  return <OsmMapView {...props} />;
}
