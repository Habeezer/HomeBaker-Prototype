import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  addOutline,
  arrowBackOutline,
  arrowForwardOutline,
  cashOutline,
  createOutline,
  cubeOutline,
  locationOutline,
  qrCodeOutline,
  removeOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
  timeOutline,
  trashOutline,
  walletOutline,
} from 'ionicons/icons';
import * as QRCode from 'qrcode';
import { PageHeading } from '../components/AppShell';
import MapPreview from '../components/MapPreview';
import StructuredAddressForm from '../components/StructuredAddressForm';
import { useAuth, type BuyerProfile } from '../context/AuthContext';
import { useCart, type CartItem, type PlacedOrder } from '../context/CartContext';
import { formatPrepTime, formatRupees, type Baker } from '../data/catalog';
import {
  DEFAULT_PLACE,
  GOOGLE_MAPS_API_KEY,
  deliveryFeeForKm,
  formatEta,
  formatKm,
  googleDrivingEstimate,
  haversineKm,
  travelMinutesForKm,
} from '../lib/location';
import { useLiveLocation } from '../hooks/useLiveLocation';
import {
  composeAddress,
  normalizeStructuredAddress,
  parseAddressString,
  validateStructuredAddress,
  type StructuredAddress,
} from '../lib/address';

interface KitchenGroup {
  bakerId: string;
  baker: Baker;
  items: CartItem[];
  subtotal: number;
}

interface DistanceState {
  km: number;
  minutes: number;
  source: 'google' | 'haversine';
  loading: boolean;
}

function fallbackBaker(item: CartItem): Baker {
  return (
    item.baker ?? {
      id: item.product.bakerId,
      name: item.product.vendor,
      ownerName: item.product.vendor,
      city: item.product.city,
      locality: item.product.city,
      address: item.product.city,
      fssai: '',
      upiId: '',
      lat: DEFAULT_PLACE.lat,
      lng: DEFAULT_PLACE.lng,
      bio: '',
      specialty: '',
      avatarEmoji: '🧁',
      coverTint: '',
      open: true,
      rating: 0,
      reviewCount: 0,
      avgPrepHours: 0,
      fssaiVerified: false,
    }
  );
}

function kitchenAddressOf(baker: Baker): StructuredAddress {
  if (baker.addressParts) return baker.addressParts;
  const parsed = parseAddressString(baker.address, baker.city);
  return {
    house: baker.locality || parsed.house,
    street: parsed.street || baker.locality,
    landmark: baker.locality || parsed.landmark,
    postOffice: baker.city || parsed.postOffice,
    city: baker.city,
    pincode: parsed.pincode,
  };
}

function buildUpiQuery(pa: string, pn: string, amount: number, note: string) {
  return new URLSearchParams({
    pa,
    pn,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  }).toString();
}

function StructuredAddressLines({ address }: { address: StructuredAddress }) {
  return (
    <dl className="mt-2.5 space-y-1 text-xs leading-relaxed text-taupe">
      <div>
        <dt className="inline font-semibold text-cocoa">House / Flat: </dt>
        <dd className="inline">{address.house || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">Street / Locality: </dt>
        <dd className="inline">{address.street || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">Near Landmark: </dt>
        <dd className="inline">{address.landmark || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">Post Office: </dt>
        <dd className="inline">{address.postOffice || '—'}</dd>
      </div>
      <div className="flex flex-wrap gap-x-4">
        <span>
          <span className="font-semibold text-cocoa">City / District:</span> {address.city || '—'}
        </span>
        <span>
          <span className="font-semibold text-cocoa">PIN Code:</span> {address.pincode || '—'}
        </span>
      </div>
    </dl>
  );
}

export default function CheckoutPage() {
  const { user, buyerProfile, updateBuyerProfile } = useAuth();
  const { items, itemCount, subtotal, setQty, removeItem, updateLine, clearCart, placeOrder } =
    useCart();
  const navigate = useNavigate();

  const defaultStructured = useMemo(
    () =>
      normalizeStructuredAddress(
        undefined,
        `${DEFAULT_PLACE.locality}, ${DEFAULT_PLACE.state} ${DEFAULT_PLACE.pincode}`,
        DEFAULT_PLACE.locality,
      ),
    [],
  );
  const buyer: BuyerProfile = buyerProfile ?? {
    name: user?.name ?? 'Buyer',
    phone: user?.phone ?? '',
    address: composeAddress(defaultStructured),
    locality: defaultStructured.city,
    ...defaultStructured,
    lat: DEFAULT_PLACE.lat,
    lng: DEFAULT_PLACE.lng,
    source: 'manual',
  };
  const buyerAddress: StructuredAddress = {
    house: buyer.house,
    street: buyer.street,
    landmark: buyer.landmark,
    postOffice: buyer.postOffice,
    city: buyer.city,
    pincode: buyer.pincode,
  };
  const buyerLat = buyer.lat;
  const buyerLng = buyer.lng;

  /* ------------------------------ Address edit ----------------------------- */
  const [editingAddress, setEditingAddress] = useState(!buyerProfile);
  const [draft, setDraft] = useState<StructuredAddress>(() => buyerAddress);
  const [draftCoords, setDraftCoords] = useState<{
    lat: number;
    lng: number;
    source: 'gps' | 'manual';
  }>(() => ({ lat: buyer.lat, lng: buyer.lng, source: buyer.source }));
  const [addrErrors, setAddrErrors] = useState<Partial<Record<string, string>>>({});
  const [locMessage, setLocMessage] = useState('');

  /* ------------------------- Continuous live GPS tracking ------------------- */
  const [liveTracking, setLiveTracking] = useState(true);
  const live = useLiveLocation(liveTracking);

  useEffect(() => {
    if (!live.coords) return;
    if (buyerProfile) {
      const movedMeters =
        haversineKm({ lat: buyerProfile.lat, lng: buyerProfile.lng }, live.coords) * 1000;
      if (movedMeters < 12) return;
      updateBuyerProfile({ lat: live.coords.lat, lng: live.coords.lng, source: 'gps' });
    }
    if (editingAddress) {
      setDraftCoords({ lat: live.coords.lat, lng: live.coords.lng, source: 'gps' });
    }
  }, [live.coords, buyerProfile, editingAddress, updateBuyerProfile]);

  /* ----------------------------- Delivery fees ----------------------------- */
  const [distances, setDistances] = useState<Record<string, DistanceState>>({});
  const [pay, setPay] = useState<'cod' | 'upi'>('cod');
  const [utrs, setUtrs] = useState<Record<string, string>>({});
  const [qrByBaker, setQrByBaker] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  /* --------------------------- Group items by baker ------------------------ */
  const groups = useMemo<KitchenGroup[]>(() => {
    const map = new Map<string, KitchenGroup>();
    for (const item of items) {
      const baker = fallbackBaker(item);
      const existing = map.get(baker.id);
      if (existing) {
        existing.items.push(item);
        existing.subtotal += item.lineTotal;
      } else {
        map.set(baker.id, {
          bakerId: baker.id,
          baker,
          items: [item],
          subtotal: item.lineTotal,
        });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  const distanceKey = groups
    .map((group) => `${group.bakerId}:${group.baker.lat}:${group.baker.lng}`)
    .sort()
    .join('|');

  useEffect(() => {
    let cancelled = false;
    const origin = { lat: buyerLat, lng: buyerLng };
    const current = groupsRef.current;

    const initial: Record<string, DistanceState> = {};
    current.forEach((group) => {
      const km = haversineKm(origin, { lat: group.baker.lat, lng: group.baker.lng });
      initial[group.bakerId] = {
        km,
        minutes: travelMinutesForKm(km),
        source: 'haversine',
        loading: Boolean(GOOGLE_MAPS_API_KEY),
      };
    });
    setDistances(initial);

    if (!GOOGLE_MAPS_API_KEY) return;

    current.forEach((group) => {
      googleDrivingEstimate(origin, { lat: group.baker.lat, lng: group.baker.lng }).then(
        (estimate) => {
          if (cancelled) return;
          setDistances((prev) => {
            const previous = prev[group.bakerId];
            const km = estimate?.km ?? previous?.km ?? 0;
            return {
              ...prev,
              [group.bakerId]: {
                km,
                minutes: estimate?.minutes ?? travelMinutesForKm(km),
                source: estimate ? 'google' : 'haversine',
                loading: false,
              },
            };
          });
        },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [distanceKey, buyerLat, buyerLng]);

  const distanceFor = (group: KitchenGroup): DistanceState => {
    const fallback = distances[group.bakerId];
    if (fallback) return fallback;
    const km = haversineKm(
      { lat: buyerLat, lng: buyerLng },
      { lat: group.baker.lat, lng: group.baker.lng },
    );
    return {
      km,
      minutes: travelMinutesForKm(km),
      source: 'haversine',
      loading: false,
    };
  };

  const feeFor = (group: KitchenGroup) => deliveryFeeForKm(distanceFor(group).km);

  const totalDeliveryFee = groups.reduce((sum, group) => sum + feeFor(group), 0);
  const totalPayable = subtotal + totalDeliveryFee;

  /* ------------------------------ Lead time -------------------------------- */
  const minLeadHours = items.length
    ? Math.max(...items.map((item) => item.product.leadTimeHours))
    : 0;
  const prepLabel = formatPrepTime(minLeadHours);

  /* ----------------------------- UPI QR codes ------------------------------ */
  useEffect(() => {
    if (pay !== 'upi') return;
    let cancelled = false;
    const targets = groups
      .filter((group) => group.baker.upiId)
      .map((group) => {
        const amount = group.subtotal + feeFor(group);
        const uri = `upi://pay?${buildUpiQuery(
          group.baker.upiId,
          group.baker.name,
          amount,
          `HomeBaker order - ${group.baker.name}`,
        )}`;
        return { bakerId: group.bakerId, uri };
      });

    Promise.all(
      targets.map(async (target) => ({
        bakerId: target.bakerId,
        url: await QRCode.toDataURL(target.uri, {
          width: 240,
          margin: 1,
          color: { dark: '#3B231A', light: '#FFFFFF' },
        }),
      })),
    )
      .then((results) => {
        if (cancelled) return;
        setQrByBaker(Object.fromEntries(results.map((result) => [result.bakerId, result.url])));
      })
      .catch(() => {
        /* QR generation failed: the deep links still work */
      });

    return () => {
      cancelled = true;
    };
    // feeFor depends on distances; regenerate when the price changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pay, groups, distances]);

  /* ------------------------------- Handlers -------------------------------- */
  const startEditAddress = () => {
    setDraft(buyerAddress);
    setDraftCoords({ lat: buyer.lat, lng: buyer.lng, source: buyer.source });
    setAddrErrors({});
    setLocMessage('');
    setEditingAddress(true);
  };

  const saveAddress = () => {
    const nextErrors = validateStructuredAddress(draft);
    setAddrErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setLocMessage('Complete all required address fields.');
      return;
    }
    updateBuyerProfile({
      name: buyer.name,
      phone: buyer.phone,
      address: composeAddress(draft),
      locality: draft.city.trim(),
      ...draft,
      lat: draftCoords.lat,
      lng: draftCoords.lng,
      source: draftCoords.source,
    });
    setEditingAddress(false);
    setAddrErrors({});
    setLocMessage('Delivery address saved. Distances and delivery charges are updated.');
  };

  const cancelEditAddress = () => {
    setDraft(buyerAddress);
    setDraftCoords({ lat: buyer.lat, lng: buyer.lng, source: buyer.source });
    setAddrErrors({});
    setEditingAddress(false);
  };

  const handlePlaceOrder = () => {
    setFormError('');
    if (items.length === 0) return;
    if (!buyer.address.trim()) {
      setFormError('Add a delivery address first.');
      return;
    }
    if (pay === 'upi') {
      if (groups.some((group) => !group.baker.upiId)) {
        setFormError('One kitchen has no UPI ID. Choose Cash on Delivery instead.');
        return;
      }
      if (groups.some((group) => (utrs[group.bakerId]?.length ?? 0) !== 12)) {
        setFormError('Enter the 12-digit UTR for every kitchen after paying.');
        return;
      }
    }

    const orderId = `HB-${Math.floor(1000 + Math.random() * 9000)}`;
    const maxDistance = Math.max(...groups.map((group) => distanceFor(group).km));
    const leadGroup = groups[0];
    const leadKitchenAddress = kitchenAddressOf(leadGroup.baker);

    const order: PlacedOrder = {
      id: orderId,
      status: pay === 'cod' ? 'confirmed-cod' : 'upi-review',
      placedOn: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      items: items.map((item) => ({
        name: item.product.name,
        qty: item.qty,
        price: item.unitPrice,
        variant: item.variant,
        message: item.message.trim() || undefined,
      })),
      vendor: groups.map((group) => group.baker.name).join(', '),
      total: totalPayable,
      subtotal,
      deliveryFee: totalDeliveryFee,
      leadTime: `Standard Doorstep Delivery · Est. Prep Time: ${prepLabel}`,
      payMode: pay === 'cod' ? 'Cash on Delivery (COD)' : 'Direct UPI',
      address: buyer.address,
      utr: pay === 'upi' ? groups.map((group) => utrs[group.bakerId]).join(', ') : undefined,
      distanceKm: Number(maxDistance.toFixed(2)),
      bakerId: leadGroup.bakerId,
      kitchenName: leadGroup.baker.name,
      kitchenAddress: composeAddress(leadKitchenAddress),
      kitchenLat: leadGroup.baker.lat,
      kitchenLng: leadGroup.baker.lng,
      deliveryLat: buyer.lat,
      deliveryLng: buyer.lng,
    };

    placeOrder(order);
    clearCart();
    navigate('/orders', { replace: true });
  };

  if (items.length === 0) {
    return (
      <div>
        <PageHeading title="Checkout" subtitle="Nothing to check out yet." />
        <div className="card-warm mx-auto max-w-md p-8 text-center">
          <div
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-cream text-4xl"
            aria-hidden="true"
          >
            🧺
          </div>
          <h2 className="mt-4 font-heading text-xl font-extrabold text-cocoa">Your cart is empty</h2>
          <p className="mt-1.5 text-sm leading-relaxed muted">
            Add a cake, snack box or cookie jar before heading to checkout.
          </p>
          <Link to="/home" className="btn-primary mt-5 w-full">
            Browse local bakes
            <IonIcon icon={arrowForwardOutline} className="text-[16px]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const primaryGroup = groups[0];
  const primaryKitchenAddress = kitchenAddressOf(primaryGroup.baker);
  const primaryDistance = distanceFor(primaryGroup);
  const primaryFee = feeFor(primaryGroup);
  const buyerPinIndex = groups.length;
  const mapPins = [
    ...groups.map((group) => ({
      lat: group.baker.lat,
      lng: group.baker.lng,
      label: group.baker.name,
      tone: 'brand' as const,
      draggable: false,
    })),
    {
      lat: buyer.lat,
      lng: buyer.lng,
      label: 'Your delivery address',
      tone: 'sage' as const,
      draggable: true,
    },
  ];

  return (
    <div>
      <Link
        to="/cart"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-taupe transition hover:text-brand"
      >
        <IonIcon icon={arrowBackOutline} className="text-[15px]" aria-hidden="true" />
        Back to Cart
      </Link>

      <PageHeading
        title="Checkout"
        subtitle="Edit your items, confirm distance and pay the baker directly."
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-4">
          {/* Editable selected products */}
          <section className="card-warm p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-base font-extrabold text-cocoa">
                Selected products
              </h2>
              <span className="pill bg-brand-soft text-brand">
                {itemCount} item{itemCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {items.map((item) => {
                const cover = item.product.images[0];
                return (
                  <article key={item.key} className="rounded-2xl border border-line bg-canvas p-3">
                    <div className="flex gap-3">
                      <div
                        className={`grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br ${item.product.tint} text-2xl`}
                        aria-hidden="true"
                      >
                        {cover ? (
                          <img src={cover} alt="" className="h-full w-full object-cover" />
                        ) : (
                          item.product.emoji
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-heading text-sm font-bold leading-snug text-cocoa">
                              {item.product.name}
                            </h3>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-taupe">
                              {item.baker?.name ?? item.product.vendor} · {item.variant} ·{' '}
                              {formatRupees(item.unitPrice)} each
                            </p>
                            {item.product.fragile && (
                              <span className="pill mt-1.5 bg-berry-soft text-berry">
                                Fragile · packed with extra care
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-taupe transition hover:bg-berry-soft hover:text-berry"
                            aria-label={`Remove ${item.product.name}`}
                          >
                            <IonIcon
                              icon={trashOutline}
                              className="text-[17px]"
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1">
                            <button
                              type="button"
                              onClick={() => setQty(item.key, item.qty - 1)}
                              className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-cocoa transition hover:text-brand"
                              aria-label={`Decrease quantity of ${item.product.name}`}
                            >
                              <IonIcon
                                icon={removeOutline}
                                className="text-[16px]"
                                aria-hidden="true"
                              />
                            </button>
                            <span className="w-6 text-center font-heading text-sm font-bold text-cocoa">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQty(item.key, item.qty + 1)}
                              className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-cocoa transition hover:text-brand"
                              aria-label={`Increase quantity of ${item.product.name}`}
                            >
                              <IonIcon icon={addOutline} className="text-[16px]" aria-hidden="true" />
                            </button>
                          </div>
                          <span className="font-heading text-base font-extrabold text-cocoa">
                            {formatRupees(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {item.product.customizationAvailable && (
                      <label className="mt-3 block">
                        <span className="field-label flex items-center gap-1.5">
                          <IonIcon
                            icon={createOutline}
                            className="text-[13px] text-brand"
                            aria-hidden="true"
                          />
                          Custom cake message
                        </span>
                        <input
                          type="text"
                          value={item.message}
                          onChange={(event) =>
                            updateLine(item.key, { message: event.target.value })
                          }
                          maxLength={80}
                          placeholder="e.g. Happy Birthday, Amma!"
                          className="field"
                        />
                        {(item.flavor || item.design) && (
                          <span className="mt-1 block text-[11px] leading-relaxed text-taupe">
                            {item.flavor ? `Flavour / icing: ${item.flavor}` : ''}
                            {item.flavor && item.design ? ' · ' : ''}
                            {item.design ? `Design note: ${item.design}` : ''}
                          </span>
                        )}
                      </label>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Delivery address */}
          <section className="card-warm p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-heading text-base font-extrabold text-cocoa">
                <IonIcon icon={locationOutline} className="text-[18px] text-brand" aria-hidden="true" />
                Delivery address
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLiveTracking((value) => !value)}
                  aria-pressed={liveTracking}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-heading text-[11px] font-bold transition ${
                    liveTracking
                      ? 'border-sage/30 bg-sage-soft text-sage'
                      : 'border-line bg-surface text-taupe hover:text-cocoa'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      liveTracking
                        ? live.coords
                          ? 'animate-pulse bg-sage'
                          : 'animate-pulse bg-honey'
                        : 'bg-taupe'
                    }`}
                  />
                  {liveTracking
                    ? live.coords
                      ? `Live GPS ±${Math.round(live.accuracy ?? 0)} m`
                      : 'Locating live GPS…'
                    : 'Live GPS off'}
                </button>
                {!editingAddress && (
                  <button
                    type="button"
                    onClick={startEditAddress}
                    className="btn-ghost px-3.5 py-2 text-xs"
                  >
                    <IonIcon icon={createOutline} className="text-[14px]" aria-hidden="true" />
                    Edit address
                  </button>
                )}
              </div>
            </div>
            {live.error && (
              <p className="mt-2 text-[11px] leading-relaxed text-taupe">{live.error}</p>
            )}

            {!editingAddress && (
              <div className="mt-3 rounded-2xl border border-line bg-canvas p-3.5">
                <p className="text-sm font-semibold text-cocoa">
                  {buyer.name}
                  {buyer.phone ? ` · +91 ${buyer.phone}` : ''}
                </p>
                <StructuredAddressLines address={buyerAddress} />
                <p className="mt-2 text-[11px] text-taupe">
                  {buyer.source === 'gps' ? 'GPS pinned' : 'Map pinned'} · {buyer.lat.toFixed(4)},{' '}
                  {buyer.lng.toFixed(4)}
                </p>
              </div>
            )}

            {locMessage && (
              <p
                role="status"
                className="mt-2.5 rounded-xl border border-honey/30 bg-honey-soft px-3 py-2 text-xs leading-relaxed text-cocoa"
              >
                {locMessage}
              </p>
            )}

            {editingAddress && (
              <div className="mt-3 space-y-3">
                <StructuredAddressForm
                  value={draft}
                  onChange={(next) => {
                    setDraft(next);
                    setAddrErrors({});
                  }}
                  coords={draftCoords}
                  onCoordsChange={(next, source) =>
                    setDraftCoords({ lat: next.lat, lng: next.lng, source })
                  }
                  errors={addrErrors}
                  mapHeight={210}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={saveAddress}
                    className="btn-primary px-4 py-2.5 text-xs"
                  >
                    Save address
                  </button>
                  {buyerProfile && (
                    <button
                      type="button"
                      onClick={cancelEditAddress}
                      className="btn-ghost px-4 py-2.5 text-xs"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Standard delivery */}
          <section className="card-warm p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-heading text-base font-extrabold text-cocoa">
              <IonIcon icon={cubeOutline} className="text-[18px] text-brand" aria-hidden="true" />
              Delivery
            </h2>
            <div className="mt-3 rounded-2xl border border-brand/25 bg-brand-soft/50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-heading text-sm font-extrabold text-cocoa">
                    <IonIcon
                      icon={shieldCheckmarkOutline}
                      className="text-[17px] text-sage"
                      aria-hidden="true"
                    />
                    Standard Doorstep Delivery
                  </p>
                  <p className="mt-1 text-xs leading-relaxed muted">
                    Dispatched immediately as soon as your order is freshly prepared by the baker.
                  </p>
                </div>
                <span className="pill shrink-0 bg-honey-soft text-honey">
                  <IonIcon icon={timeOutline} className="text-[13px]" aria-hidden="true" />
                  Est. Prep Time: {prepLabel}
                </span>
              </div>
            </div>
          </section>

          {/* Structured addresses + map + distance */}
          <section className="card-warm p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-heading text-base font-extrabold text-cocoa">
                <IonIcon
                  icon={storefrontOutline}
                  className="text-[18px] text-brand"
                  aria-hidden="true"
                />
                Kitchen &amp; delivery addresses
              </h2>
              <span className="pill bg-brand-soft text-brand">
                {formatKm(primaryDistance.km)} away
              </span>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
              <div className="rounded-2xl border border-line bg-canvas p-3.5">
                <span className="pill bg-brand-soft text-brand">Seller Kitchen Address</span>
                <Link
                  to={`/baker/${primaryGroup.bakerId}`}
                  className="mt-2 block font-heading text-sm font-bold text-cocoa hover:text-brand hover:underline"
                >
                  {primaryGroup.baker.name}
                </Link>
                <StructuredAddressLines address={primaryKitchenAddress} />
                {groups.length > 1 && (
                  <p className="mt-2 text-[11px] text-taupe">
                    +{groups.length - 1} more kitchen{groups.length - 1 === 1 ? '' : 's'} in this order
                  </p>
                )}
              </div>

              <div className="hidden items-center justify-center sm:flex" aria-hidden="true">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-cream text-brand">
                  <IonIcon icon={arrowForwardOutline} className="text-[18px]" />
                </span>
              </div>

              <div className="rounded-2xl border border-line bg-canvas p-3.5">
                <span className="pill bg-sage-soft text-sage">Buyer Delivery Address</span>
                <p className="mt-2 font-heading text-sm font-bold text-cocoa">{buyer.name}</p>
                <StructuredAddressLines address={buyerAddress} />
              </div>
            </div>

            <div className="mt-3">
              <MapPreview
                pins={mapPins}
                height={240}
                showRoute
                liveCoords={liveTracking ? live.coords : null}
                hint="Kitchen → Delivery live route · drag your pin to move"
                onPinMove={(index, next) => {
                  if (index !== buyerPinIndex) return;
                  setLiveTracking(false);
                  updateBuyerProfile({ lat: next.lat, lng: next.lng, source: 'manual' });
                  if (editingAddress) {
                    setDraftCoords({ lat: next.lat, lng: next.lng, source: 'manual' });
                  }
                  setLocMessage(
                    'Delivery pin moved. Distance, ETA and delivery charge now use the new pin.',
                  );
                }}
              />
            </div>

            <div className="mt-3 grid gap-2.5 rounded-2xl border border-line bg-canvas p-3.5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-taupe">
                  Calculated distance
                </p>
                <p className="mt-0.5 font-heading text-lg font-extrabold text-cocoa">
                  {formatKm(primaryDistance.km)}
                </p>
                <p className="mt-0.5 text-[11px] text-taupe">
                  {primaryDistance.source === 'google'
                    ? 'Google Maps Distance Matrix (driving)'
                    : 'Haversine straight-line estimate'}
                  {primaryDistance.loading ? ' · updating…' : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-taupe">
                  Live ETA
                </p>
                <p className="mt-0.5 font-heading text-lg font-extrabold text-cocoa">
                  {formatEta(primaryDistance.minutes)}
                </p>
                <p className="mt-0.5 text-[11px] text-taupe">
                  Travel time · plus {prepLabel} baker prep
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-taupe">
                  Delivery charge
                </p>
                <p className="mt-0.5 font-heading text-lg font-extrabold text-brand">
                  {formatRupees(primaryFee)}
                </p>
                <p className="mt-0.5 text-[11px] text-taupe">
                  Distance-based · ₹20 base + ₹8/km (min ₹25)
                </p>
              </div>
            </div>

            {groups.length > 1 && (
              <div className="mt-3 space-y-2">
                {groups.map((group) => {
                  const distance = distanceFor(group);
                  return (
                    <div
                      key={group.bakerId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-canvas px-3.5 py-2.5 text-xs"
                    >
                      <span className="min-w-0">
                        <Link
                          to={`/baker/${group.bakerId}`}
                          className="font-heading font-bold text-cocoa hover:text-brand hover:underline"
                        >
                          {group.baker.name}
                        </Link>
                        <span className="ml-2 text-taupe">
                          {formatKm(distance.km)} ·{' '}
                          {distance.source === 'google' ? 'Google Maps' : 'Haversine'}
                        </span>
                      </span>
                      <span className="pill bg-brand-soft text-brand">
                        Delivery fee {formatRupees(feeFor(group))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="mt-2.5 text-[11px] leading-relaxed text-taupe">
              {GOOGLE_MAPS_API_KEY
                ? 'Live road distance and ETA use the Google Maps JavaScript API (Places, Geometry, Routes) with Distance Matrix. Both pins and the route line update when you move your pin or GPS location.'
                : 'Google Maps API key is not set. Distances use the Haversine formula, ETA uses an average 25 km/h speed, and the map uses the interactive OpenStreetMap fallback.'}{' '}
              Delivery fee is ₹20 base + ₹8 per km (minimum ₹25), rounded to ₹5. Live GPS
              recalculates all values continuously as you move.
            </p>
          </section>

          {/* Payment method */}
          <section className="card-warm p-4 sm:p-5">
            <h2 className="font-heading text-base font-extrabold text-cocoa">Payment method</h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                  pay === 'cod'
                    ? 'border-brand bg-brand-soft/60'
                    : 'border-line bg-canvas hover:border-brand/40'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={pay === 'cod'}
                  onChange={() => setPay('cod')}
                  className="mt-1 accent-brand"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-heading text-sm font-bold text-cocoa">
                    <IonIcon icon={cashOutline} className="text-[17px] text-sage" aria-hidden="true" />
                    Cash on Delivery (COD)
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed muted">
                    Confirms the order immediately with status “Confirmed (COD)”. Pay the baker when
                    the order arrives.
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                  pay === 'upi'
                    ? 'border-brand bg-brand-soft/60'
                    : 'border-line bg-canvas hover:border-brand/40'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={pay === 'upi'}
                  onChange={() => setPay('upi')}
                  className="mt-1 accent-brand"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-heading text-sm font-bold text-cocoa">
                    <IonIcon icon={walletOutline} className="text-[17px] text-brand" aria-hidden="true" />
                    Direct UPI Payment
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed muted">
                    Scan the baker’s UPI QR or open GPay / PhonePe. Enter the 12-digit UTR to
                    confirm. 0% gateway fees.
                  </span>
                </span>
              </label>
            </div>

            {pay === 'upi' && (
              <div className="mt-4">
                <h3 className="flex items-center gap-2 font-heading text-sm font-extrabold text-cocoa">
                  <IonIcon icon={qrCodeOutline} className="text-[17px] text-brand" aria-hidden="true" />
                  Pay each kitchen directly
                </h3>
                <div className="mt-3 space-y-3">
                  {groups.map((group) => {
                    const amount = group.subtotal + feeFor(group);
                    const upiReady = Boolean(group.baker.upiId);
                    const query = upiReady
                      ? buildUpiQuery(
                          group.baker.upiId,
                          group.baker.name,
                          amount,
                          `HomeBaker order - ${group.baker.name}`,
                        )
                      : '';
                    const utr = utrs[group.bakerId] ?? '';
                    return (
                      <div
                        key={group.bakerId}
                        className="rounded-2xl border border-line bg-canvas p-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-heading text-sm font-bold text-cocoa">
                              {group.baker.name}
                            </p>
                            <p className="text-[11px] text-taupe">
                              UPI ID: {group.baker.upiId || 'Not added'}
                            </p>
                          </div>
                          <span className="font-heading text-lg font-extrabold text-cocoa">
                            {formatRupees(amount)}
                          </span>
                        </div>

                        {upiReady ? (
                          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
                            <div className="grid h-[180px] w-[180px] shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-white p-2">
                              {qrByBaker[group.bakerId] ? (
                                <img
                                  src={qrByBaker[group.bakerId]}
                                  alt={`UPI QR code for ${group.baker.name}`}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <span className="text-xs text-taupe">Generating QR…</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-2.5">
                              <div className="flex flex-wrap gap-2">
                                <a
                                  href={`tez://upi/pay?${query}`}
                                  className="btn-ghost px-3.5 py-2 text-xs"
                                >
                                  Open GPay
                                </a>
                                <a
                                  href={`phonepe://pay?${query}`}
                                  className="btn-ghost px-3.5 py-2 text-xs"
                                >
                                  Open PhonePe
                                </a>
                                <a
                                  href={`upi://pay?${query}`}
                                  className="btn-ghost px-3.5 py-2 text-xs"
                                >
                                  Any UPI app
                                </a>
                              </div>
                              <p className="text-[11px] leading-relaxed text-taupe">
                                Scan the QR with any UPI app, or tap GPay / PhonePe on your phone.
                                The amount includes this kitchen’s items and delivery fee.
                              </p>
                              <label className="block">
                                <span className="field-label">12-digit UTR / reference number</span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={utr}
                                  onChange={(event) =>
                                    setUtrs((prev) => ({
                                      ...prev,
                                      [group.bakerId]: event.target.value
                                        .replace(/\D/g, '')
                                        .slice(0, 12),
                                    }))
                                  }
                                  maxLength={12}
                                  placeholder="e.g. 402618379245"
                                  aria-label={`12-digit UTR for ${group.baker.name}`}
                                  className="field font-heading tracking-wide"
                                />
                                <span
                                  className={`mt-1 block text-[11px] ${
                                    utr.length === 12 ? 'font-semibold text-sage' : 'text-taupe'
                                  }`}
                                >
                                  {utr.length}/12 digits · find it in your UPI app’s payment history
                                </span>
                              </label>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-3 rounded-xl border border-berry/20 bg-berry-soft px-3 py-2 text-xs leading-relaxed text-berry">
                            This baker has not added a UPI ID yet. Choose Cash on Delivery for this
                            order.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="card-warm p-5 lg:sticky lg:top-24">
          <h2 className="font-heading text-base font-extrabold text-cocoa">Order Summary</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="muted">
                Items ({itemCount} item{itemCount === 1 ? '' : 's'})
              </dt>
              <dd className="font-semibold text-cocoa">{formatRupees(subtotal)}</dd>
            </div>
            {groups.map((group) => (
              <div key={group.bakerId} className="flex items-center justify-between gap-2">
                <dt className="truncate muted">Delivery · {group.baker.name}</dt>
                <dd className="shrink-0 font-semibold text-cocoa">{formatRupees(feeFor(group))}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <dt className="muted">Gateway fee</dt>
              <dd className="pill bg-sage-soft text-sage">0%</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="muted">Payment</dt>
              <dd className="font-semibold text-cocoa">
                {pay === 'cod' ? 'Cash on Delivery' : 'Direct UPI'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-2">
              <dt className="muted">Delivery</dt>
              <dd className="text-right text-xs font-semibold text-cocoa">
                Standard Delivery
                <span className="mt-0.5 block text-[11px] font-medium text-taupe">
                  Est. Prep Time: {prepLabel}
                </span>
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <span className="font-heading text-sm font-bold text-cocoa">Total payable</span>
            <span className="font-heading text-xl font-extrabold text-cocoa">
              {formatRupees(totalPayable)}
            </span>
          </div>

          {formError && (
            <p
              role="alert"
              className="mt-3 rounded-2xl border border-berry/20 bg-berry-soft px-3.5 py-2.5 text-xs font-medium leading-relaxed text-berry"
            >
              {formError}
            </p>
          )}

          <button
            type="button"
            onClick={handlePlaceOrder}
            className="btn-primary mt-4 hidden w-full md:inline-flex"
          >
            {pay === 'cod' ? 'Place Order · Cash on Delivery' : 'Confirm Order · Direct UPI'}
            <IonIcon icon={arrowForwardOutline} className="text-[16px]" aria-hidden="true" />
          </button>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed muted">
            <IonIcon
              icon={shieldCheckmarkOutline}
              className="mt-0.5 shrink-0 text-[14px] text-sage"
              aria-hidden="true"
            />
            {pay === 'cod'
              ? 'Your order is confirmed as “Confirmed (COD)” right away. Track it in My Orders.'
              : 'Your order is confirmed as “Confirmed (UPI)” and the baker verifies your UTR. Track it in My Orders.'}
          </p>
        </aside>
      </div>

      {/* Mobile: sticky place-order bar above the tab bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[74px] z-40 px-4 md:hidden">
        <button
          type="button"
          onClick={handlePlaceOrder}
          className="pointer-events-auto mx-auto flex w-full max-w-md cursor-pointer items-center justify-between gap-3 rounded-full bg-brand px-5 py-3.5 font-heading text-sm font-bold text-white shadow-warm-lg transition hover:bg-brand-strong active:scale-[0.99]"
        >
          <span>{pay === 'cod' ? 'Place Order (COD)' : 'Confirm UPI Order'}</span>
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold">
            {formatRupees(totalPayable)}
          </span>
        </button>
      </div>
    </div>
  );
}
