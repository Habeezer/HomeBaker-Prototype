import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import {
  arrowBackOutline,
  arrowForwardOutline,
  checkmarkCircleOutline,
  locationOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
  walletOutline,
} from 'ionicons/icons';
import { useAuth, type VendorProfile } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSellerRegistry } from '../context/SellerRegistryContext';
import { DEFAULT_PLACE, type Coords } from '../lib/location';
import {
  composeAddress,
  normalizeStructuredAddress,
  validateStructuredAddress,
  type StructuredAddress,
} from '../lib/address';
import BrandLogo from '../components/BrandLogo';
import FssaiCertificateUpload from '../components/FssaiCertificateUpload';
import StructuredAddressForm from '../components/StructuredAddressForm';
import ThemeToggle from '../components/ThemeToggle';
import { FullScreenLoader } from '../components/RoleGuard';

const UPI_PATTERN = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/;

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Step 2 of seller verification: kitchen profile and compliance. Renders as a
 * standalone page when the vendor is not onboarded yet, and inside the app
 * shell when editing the kitchen profile from Seller Central.
 */
export default function VendorOnboarding({ standalone = false }: { standalone?: boolean }) {
  const { user, loading, vendorProfile, saveVendorProfile, vendorOnboarded } = useAuth();
  const { getBaker, upsertBaker } = useCatalog();
  const { upsertSeller, getSeller } = useSellerRegistry();
  const navigate = useNavigate();

  const [storeName, setStoreName] = useState(vendorProfile?.storeName ?? '');
  const [fullName, setFullName] = useState(vendorProfile?.fullName ?? user?.name ?? '');
  const [fssai, setFssai] = useState(vendorProfile?.fssai ?? '');
  const [fssaiCertificate, setFssaiCertificate] = useState(
    vendorProfile?.fssaiCertificate ?? '',
  );
  const [fssaiCertificateName, setFssaiCertificateName] = useState(
    vendorProfile?.fssaiCertificateName ?? '',
  );
  const [upiId, setUpiId] = useState(vendorProfile?.upiId ?? '');
  const [address, setAddress] = useState<StructuredAddress>(() =>
    normalizeStructuredAddress(
      vendorProfile,
      vendorProfile?.address,
      vendorProfile?.locality ?? DEFAULT_PLACE.locality,
    ),
  );
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    source: 'gps' | 'manual';
  } | null>(
    vendorProfile
      ? { lat: vendorProfile.lat, lng: vendorProfile.lng, source: vendorProfile.source }
      : null,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (loading) return <FullScreenLoader label="Checking your session…" />;
  if (!user) return <Navigate to="/seller/login" replace />;
  if (user.role !== 'vendor') return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;

  const editing = vendorOnboarded && Boolean(vendorProfile);

  const handleCoordsChange = (next: Coords, source: 'gps' | 'manual') => {
    setCoords({ lat: next.lat, lng: next.lng, source });
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest.coords;
      return rest;
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!storeName.trim()) next.storeName = 'Enter your store or kitchen name.';
    if (!fullName.trim()) next.fullName = 'Enter the baker’s full name.';
    if (!/^\d{14}$/.test(fssai)) next.fssai = 'FSSAI licence number must be exactly 14 digits.';
    if (!fssaiCertificate.trim()) {
      next.fssaiCertificate = 'Upload a clear photo or scan of your FSSAI licence certificate.';
    }
    if (!UPI_PATTERN.test(upiId.trim())) {
      next.upiId = 'Enter a valid UPI ID, for example kitchen@okhdfcbank.';
    }
    Object.assign(next, validateStructuredAddress(address));
    if (!coords) {
      next.coords = 'Pin the exact kitchen location with GPS or by clicking the map.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0 || !coords) return;

    const slug = slugify(storeName) || 'kitchen';
    const bakerId =
      vendorProfile?.bakerId ??
      (slug === 'meeras-home-kitchen' || slug === 'meera' ? 'meera' : slug);
    const existing = getBaker(bakerId);

    const submittedAt = new Date().toISOString();
    const profile: VendorProfile = {
      bakerId,
      storeName: storeName.trim(),
      fullName: fullName.trim(),
      phone: user.phone ?? vendorProfile?.phone ?? '',
      email: user.email || vendorProfile?.email || getSeller(bakerId)?.email || '',
      fssai,
      fssaiCertificate,
      fssaiCertificateName: fssaiCertificateName || 'fssai-certificate.jpg',
      accountStatus: 'pending_approval',
      rejectionReason: undefined,
      submittedAt,
      upiId: upiId.trim(),
      address: composeAddress(address),
      locality: address.city.trim(),
      ...address,
      lat: coords.lat,
      lng: coords.lng,
      source: coords.source,
      open: vendorProfile?.open ?? true,
    };

    saveVendorProfile(profile);
    upsertSeller({
      bakerId,
      storeName: profile.storeName,
      ownerName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      fssai: profile.fssai,
      fssaiCertificate: profile.fssaiCertificate,
      fssaiCertificateName: profile.fssaiCertificateName,
      upiId: profile.upiId,
      address,
      addressLine: profile.address,
      lat: profile.lat,
      lng: profile.lng,
      status: 'pending_approval',
      submittedAt,
    });
    upsertBaker({
      id: bakerId,
      name: profile.storeName,
      ownerName: profile.fullName,
      city: profile.locality,
      locality: profile.locality,
      address: profile.address,
      addressParts: address,
      fssai: profile.fssai,
      upiId: profile.upiId,
      lat: profile.lat,
      lng: profile.lng,
      bio:
        existing?.bio ||
        `${profile.storeName} is a home kitchen in ${profile.locality}. Fresh bakes made to order.`,
      specialty: existing?.specialty || 'Home bakes · Made to order',
      avatarEmoji: existing?.avatarEmoji || '🧁',
      avatarImage: existing?.avatarImage,
      coverTint: existing?.coverTint || 'from-[#3b231a] via-[#7a3b23] to-[#e86f4b]',
      open: profile.open,
      rating: existing?.rating ?? 5,
      reviewCount: existing?.reviewCount ?? 0,
      avgPrepHours: existing?.avgPrepHours ?? 12,
      fssaiVerified: false,
    });

    navigate('/vendor', { replace: true });
  };

  const content = (
    <div className="w-full">
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="pill bg-honey-soft text-honey">Step 2 of 2 · Mandatory verification</span>
          {editing && (
            <Link
              to="/vendor"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              <IonIcon icon={arrowBackOutline} className="text-[13px]" aria-hidden="true" />
              Back to Seller Central
            </Link>
          )}
        </div>
        <h1 className="mt-2 font-heading text-2xl font-extrabold text-cocoa sm:text-3xl">
          Seller Profile &amp; Compliance
        </h1>
        <p className="mt-1 text-sm muted">
          Upload your FSSAI certificate image and permanent kitchen address. An Admin verifies
          these before your products go live on the storefront.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="pill bg-sage-soft text-sage">
            <IonIcon icon={checkmarkCircleOutline} className="text-[13px]" aria-hidden="true" />
            Step 1 complete · Google + phone verified
          </span>
          <span className="pill bg-brand-soft text-brand">Kitchen details</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Identity */}
        <section className="card-warm p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-extrabold text-cocoa">
            <IonIcon icon={storefrontOutline} className="text-[18px] text-brand" aria-hidden="true" />
            Store / Kitchen identity
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">
                Store / Kitchen Name <span className="text-brand">*</span>
              </span>
              <input
                type="text"
                value={storeName}
                onChange={(event) => setStoreName(event.target.value)}
                placeholder="e.g. Meera’s Home Kitchen"
                className="field"
              />
              {errors.storeName && (
                <span className="mt-1 block text-xs font-medium text-berry">{errors.storeName}</span>
              )}
            </label>
            <label className="block">
              <span className="field-label">
                Baker’s Full Name <span className="text-brand">*</span>
              </span>
              <input
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="e.g. Meera Nair"
                className="field"
              />
              {errors.fullName && (
                <span className="mt-1 block text-xs font-medium text-berry">{errors.fullName}</span>
              )}
            </label>
          </div>
        </section>

        {/* Compliance */}
        <section className="card-warm p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-extrabold text-cocoa">
            <IonIcon
              icon={shieldCheckmarkOutline}
              className="text-[18px] text-sage"
              aria-hidden="true"
            />
            Compliance &amp; payments
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">
                FSSAI License Number <span className="text-brand">*</span>
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={fssai}
                onChange={(event) => setFssai(event.target.value.replace(/\D/g, '').slice(0, 14))}
                placeholder="14-digit FSSAI number"
                maxLength={14}
                className="field font-heading tracking-wide"
                aria-invalid={Boolean(errors.fssai)}
              />
              <span className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-taupe">
                <span>Printed on your FSSAI licence. Must be 14 digits.</span>
                <span
                  className={`font-heading font-bold ${
                    fssai.length === 14 ? 'text-sage' : 'text-taupe'
                  }`}
                >
                  {fssai.length}/14
                </span>
              </span>
              {errors.fssai && (
                <span className="mt-1 block text-xs font-medium text-berry">{errors.fssai}</span>
              )}
            </label>

            <label className="block">
              <span className="field-label">
                Seller UPI ID <span className="text-brand">*</span>
              </span>
              <input
                type="text"
                value={upiId}
                onChange={(event) => setUpiId(event.target.value)}
                placeholder="e.g. meera.kitchen@okhdfcbank"
                autoCapitalize="none"
                spellCheck={false}
                className="field"
                aria-invalid={Boolean(errors.upiId)}
              />
              <span className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-taupe">
                <IonIcon
                  icon={walletOutline}
                  className="mt-0.5 shrink-0 text-[13px] text-sage"
                  aria-hidden="true"
                />
                Buyers pay this UPI ID directly for Direct UPI orders. HomeBaker charges 0% gateway
                fees.
              </span>
              {errors.upiId && (
                <span className="mt-1 block text-xs font-medium text-berry">{errors.upiId}</span>
              )}
            </label>

            <div className="sm:col-span-2">
              <FssaiCertificateUpload
                value={fssaiCertificate}
                fileName={fssaiCertificateName}
                onChange={(dataUrl, fileName) => {
                  setFssaiCertificate(dataUrl);
                  setFssaiCertificateName(fileName);
                  setErrors((prev) => {
                    const rest = { ...prev };
                    delete rest.fssaiCertificate;
                    return rest;
                  });
                }}
                onRemove={() => {
                  setFssaiCertificate('');
                  setFssaiCertificateName('');
                }}
                error={errors.fssaiCertificate}
              />
            </div>
          </div>
        </section>

        {/* Kitchen address + location pin */}
        <section className="card-warm p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-extrabold text-cocoa">
            <IonIcon icon={locationOutline} className="text-[18px] text-brand" aria-hidden="true" />
            Permanent kitchen address
          </h2>
          <p className="mt-1 text-xs leading-relaxed muted">
            Used for courier pickup and to calculate delivery distance to buyers.
          </p>

          <div className="mt-4">
            <StructuredAddressForm
              value={address}
              onChange={(next) => {
                setAddress(next);
                setErrors({});
              }}
              coords={coords}
              onCoordsChange={handleCoordsChange}
              errors={errors}
              mapHeight={220}
            />
          </div>
        </section>

        <button type="submit" className="btn-primary w-full">
          {editing ? 'Resubmit for Admin Verification' : 'Submit for Admin Verification'}
          <IonIcon icon={arrowForwardOutline} className="text-[17px]" aria-hidden="true" />
        </button>
        <p className="text-center text-[11px] leading-relaxed text-taupe">
          Submitting puts your account in <strong>Pending Admin FSSAI Verification</strong>. You can
          add products right away; they stay as drafts until an Admin approves your certificate.
        </p>
      </form>
    </div>
  );

  if (!standalone) return content;

  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="relative min-h-dvh bg-canvas px-4 py-8 sm:px-6">
          <ThemeToggle className="absolute right-4 top-4 z-10" />
          <div className="mx-auto w-full max-w-2xl">
            <div className="mb-6 flex items-center gap-2.5">
              <BrandLogo size="sm" />
            </div>
            {content}
            <p className="mt-6 text-center text-sm">
              <Link
                to="/seller/login"
                className="font-semibold text-brand underline-offset-4 transition hover:underline"
              >
                ← Back to Seller Login
              </Link>
            </p>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}
