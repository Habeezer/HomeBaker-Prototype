import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import {
  arrowForwardOutline,
  callOutline,
  checkmarkCircleOutline,
  lockClosedOutline,
  personOutline,
} from 'ionicons/icons';
import { Descope } from '@descope/react-sdk';
import { useAuth, type BuyerProfile } from '../context/AuthContext';
import { DESCOPE_FLOW_ID } from '../lib/descope';
import { ROLE_HOME } from '../lib/roles';
import { DEFAULT_PLACE, type Coords } from '../lib/location';
import {
  EMPTY_STRUCTURED_ADDRESS,
  composeAddress,
  validateStructuredAddress,
  type StructuredAddress,
} from '../lib/address';
import { useOtpDelivery } from '../hooks/useOtpDelivery';
import BrandLogo from '../components/BrandLogo';
import OtpNotificationBanner from '../components/OtpNotificationBanner';
import StructuredAddressForm from '../components/StructuredAddressForm';
import ThemeToggle from '../components/ThemeToggle';

function descopeErrorText(detail: unknown): string {
  if (detail && typeof detail === 'object') {
    const record = detail as Record<string, unknown>;
    const text = record.text ?? record.description ?? record.message;
    if (typeof text === 'string' && text.length > 0) return text;
  }
  return 'Sign-in did not complete. Please try again.';
}

export default function LoginPage() {
  const { user, descopeEnabled, setIntendedRole, signInLocal, signInBuyer, updateBuyerProfile } =
    useAuth();
  const navigate = useNavigate();
  const otp = useOtpDelivery('whatsapp');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState<StructuredAddress>({
    ...EMPTY_STRUCTURED_ADDRESS,
    city: DEFAULT_PLACE.locality,
    pincode: DEFAULT_PLACE.pincode,
  });
  const [coords, setCoords] = useState<{ lat: number; lng: number; source: 'gps' | 'manual' }>({
    lat: DEFAULT_PLACE.lat,
    lng: DEFAULT_PLACE.lng,
    source: 'manual',
  });
  const [addressErrors, setAddressErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState('');
  const [authError, setAuthError] = useState('');

  const phoneValid = /^[6-9]\d{9}$/.test(phone);

  // Buyer portal: clear any vendor intent left by the seller portal.
  useEffect(() => {
    setIntendedRole(null);
  }, [setIntendedRole]);

  useEffect(() => {
    if (descopeEnabled && user) navigate(ROLE_HOME[user.role], { replace: true });
  }, [descopeEnabled, user, navigate]);

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
    if (otp.sent || otp.verified) otp.reset();
    setError('');
  };

  const sendOtp = async () => {
    setError('');
    if (!phoneValid) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    await otp.send(phone);
  };

  const handleCoordsChange = (next: Coords, source: 'gps' | 'manual') => {
    setCoords({ lat: next.lat, lng: next.lng, source });
    setAddressErrors((prev) => {
      const rest = { ...prev };
      delete rest.coords;
      return rest;
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!fullName.trim()) return setError('Enter your full name.');
    if (!phoneValid) return setError('Enter a valid 10-digit WhatsApp number.');
    if (!otp.verified) return setError('Verify your WhatsApp number with the 6-digit OTP.');
    const nextAddressErrors = validateStructuredAddress(address);
    setAddressErrors(nextAddressErrors);
    if (Object.keys(nextAddressErrors).length > 0) {
      return setError('Complete all required delivery address fields.');
    }

    const profile: BuyerProfile = {
      name: fullName.trim(),
      phone,
      address: composeAddress(address),
      locality: address.city.trim(),
      ...address,
      lat: coords.lat,
      lng: coords.lng,
      source: coords.source,
    };

    if (descopeEnabled) {
      updateBuyerProfile(profile);
      if (user) navigate(ROLE_HOME[user.role], { replace: true });
      else setError('Finish the Descope sign-in above to continue.');
      return;
    }

    signInBuyer(profile);
    navigate('/home', { replace: true });
  };

  const adminDevSignIn = () => {
    signInLocal('admin');
    navigate('/admin', { replace: true });
  };

  const sendLabel = otp.sending
    ? 'Sending OTP…'
    : otp.resendLocked
      ? `Resend WhatsApp OTP in ${otp.secondsLeft}s`
      : otp.sent
        ? 'Resend WhatsApp OTP'
        : 'Send WhatsApp OTP';

  return (
    <IonPage>
      <IonContent fullscreen>
        <div
          className={`relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-4 sm:px-6 ${
            otp.bannerOpen ? 'pb-10 pt-36' : 'py-10'
          }`}
        >
          <OtpNotificationBanner
            open={otp.bannerOpen}
            channel="whatsapp"
            phone={phone}
            code={otp.code}
            onAutoFill={otp.autoFill}
          />
          <div id={otp.recaptchaContainerId} aria-hidden="true" />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-40 right-[-6rem] h-72 w-72 rounded-full bg-honey/10 blur-3xl"
          />
          <ThemeToggle className="absolute right-4 top-4 z-10" />

          <main className="relative w-full max-w-md">
            <div className="card-warm-lg p-6 sm:p-8">
              <div className="flex flex-col items-center text-center">
                <BrandLogo size="lg" />
                <h1 className="mt-4 font-heading text-2xl font-extrabold text-cocoa sm:text-[28px]">
                  Buyer Login
                </h1>
                <p className="mt-2 max-w-xs text-sm leading-relaxed muted">
                  Fresh Homemade Cakes &amp; Local Snacks, Baked to Order.
                </p>
              </div>

              {descopeEnabled && (
                <div className="mt-6">
                  <Descope
                    flowId={DESCOPE_FLOW_ID}
                    theme="light"
                    onError={(e) => setAuthError(descopeErrorText(e.detail))}
                  />
                  {authError && (
                    <p
                      role="alert"
                      className="mt-3 rounded-2xl border border-berry/20 bg-berry-soft px-4 py-3 text-sm font-medium text-berry"
                    >
                      {authError}
                    </p>
                  )}
                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-line" />
                    <span className="pill bg-cream text-taupe">or save your buyer profile</span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                {/* Full name */}
                <label className="block">
                  <span className="field-label">
                    Full Name <span className="text-brand">*</span>
                  </span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    autoComplete="name"
                    placeholder="e.g. Ananya Krishnan"
                    className="field"
                    required
                  />
                </label>

                {/* WhatsApp phone + OTP */}
                <div>
                  <span className="field-label">WhatsApp Phone Number</span>
                  <div className="flex items-stretch gap-2">
                    <span className="inline-flex items-center rounded-xl border border-line bg-cream px-3 font-heading text-sm font-bold text-cocoa">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(event) => handlePhoneChange(event.target.value)}
                      autoComplete="tel-national"
                      placeholder="98765 43210"
                      aria-label="WhatsApp phone number"
                      className="field flex-1"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={sendOtp}
                    disabled={!phoneValid || otp.resendLocked || otp.sending}
                    className="btn-ghost mt-2 w-full"
                  >
                    <IonIcon icon={callOutline} className="text-[17px]" aria-hidden="true" />
                    {sendLabel}
                  </button>
                  {!phoneValid && phone.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-taupe">
                      Enter a 10-digit Indian mobile number starting with 6–9.
                    </p>
                  )}

                  {otp.sent && (
                    <div className="mt-3 rounded-2xl border border-line bg-canvas p-3.5">
                      <label className="block">
                        <span className="field-label flex items-center gap-1.5">
                          <IonIcon
                            icon={lockClosedOutline}
                            className="text-[13px] text-taupe"
                            aria-hidden="true"
                          />
                          6-digit OTP
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          value={otp.input}
                          onChange={(event) => otp.handleInput(event.target.value)}
                          maxLength={6}
                          placeholder="000000"
                          aria-label="6-digit OTP"
                          className="field text-center font-heading text-lg font-extrabold tracking-[0.45em]"
                        />
                      </label>

                      {otp.mode === 'local' && !otp.verified && (
                        <p className="mt-2.5 text-[11px] leading-relaxed text-taupe">
                          Your WhatsApp OTP is shown in the notification banner at the top of the
                          screen. Tap <span className="font-semibold text-cocoa">Auto-fill OTP</span>{' '}
                          there or type the 6 digits above.
                        </p>
                      )}

                      {otp.message && (
                        <p
                          role="status"
                          className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${
                            otp.verified ? 'text-sage' : 'text-berry'
                          }`}
                        >
                          {otp.verified && (
                            <IonIcon
                              icon={checkmarkCircleOutline}
                              className="text-[15px]"
                              aria-hidden="true"
                            />
                          )}
                          {otp.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Structured delivery address + map */}
                <div>
                  <span className="field-label">Delivery Address &amp; Location</span>
                  <StructuredAddressForm
                    value={address}
                    onChange={(next) => {
                      setAddress(next);
                      setAddressErrors({});
                    }}
                    coords={coords}
                    onCoordsChange={handleCoordsChange}
                    errors={addressErrors}
                    mapHeight={200}
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-2xl border border-berry/20 bg-berry-soft px-4 py-3 text-sm font-medium text-berry"
                  >
                    {error}
                  </p>
                )}

                <button type="submit" className="btn-primary w-full">
                  Continue to Storefront
                  <IonIcon icon={arrowForwardOutline} className="text-[17px]" aria-hidden="true" />
                </button>

                <p className="text-center text-[11px] leading-relaxed text-taupe">
                  Your number is used only for order updates from the baker on WhatsApp.
                </p>
              </form>
            </div>

            <p className="mt-6 text-center text-sm leading-relaxed">
              <Link
                to="/seller/login"
                className="font-semibold text-brand underline-offset-4 transition hover:underline"
              >
                Are you a Home Baker or Food Vendor? Sign in to Seller Central →
              </Link>
            </p>

            {!descopeEnabled && (
              <p className="mt-4 text-center">
                <button
                  type="button"
                  onClick={adminDevSignIn}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-taupe underline-offset-4 transition hover:text-cocoa hover:underline"
                >
                  <IonIcon icon={personOutline} className="text-[13px]" aria-hidden="true" />
                  Local dev: open Admin Console
                </button>
              </p>
            )}
          </main>
        </div>
      </IonContent>
    </IonPage>
  );
}
