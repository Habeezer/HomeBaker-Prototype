import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import {
  arrowForwardOutline,
  callOutline,
  cashOutline,
  checkmarkCircleOutline,
  locationOutline,
  lockClosedOutline,
  logoGoogle,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';
import { useAuth } from '../context/AuthContext';
import { isFirebaseAuthConfigured, signInWithGooglePopup, type GoogleAccount } from '../lib/firebaseAuth';
import { useOtpDelivery } from '../hooks/useOtpDelivery';
import BrandLogo from '../components/BrandLogo';
import GoogleAccountChooser from '../components/GoogleAccountChooser';
import OtpNotificationBanner from '../components/OtpNotificationBanner';
import ThemeToggle from '../components/ThemeToggle';

const SELLER_PERKS = [
  {
    icon: cashOutline,
    title: '0% Payment Gateway Fees (Direct UPI)',
    body: 'Buyers pay you straight to your UPI ID. No middleman cut.',
  },
  {
    icon: timeOutline,
    title: 'Custom Lead-Time Rules',
    body: 'Set baking windows per item so every order arrives fresh.',
  },
  {
    icon: locationOutline,
    title: 'City-by-City Reach',
    body: 'Open your kitchen to nearby neighbourhoods, one city at a time.',
  },
];

export default function SellerLoginPage() {
  const {
    user,
    descopeEnabled,
    setIntendedRole,
    signInVendor,
    startGoogleOAuth,
    vendorOnboarded,
  } = useAuth();
  const navigate = useNavigate();
  const otp = useOtpDelivery('sms');

  // Local preview Google account (or the account from Firebase popup / Descope session).
  const [google, setGoogle] = useState<GoogleAccount | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [chooserOpen, setChooserOpen] = useState(false);

  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  const phoneValid = /^[6-9]\d{9}$/.test(phone);
  const descopeGoogleConnected = Boolean(
    descopeEnabled && user && user.source === 'descope' && user.role === 'vendor',
  );
  const googleConnected = descopeEnabled ? descopeGoogleConnected : Boolean(google);
  const googleEmail = descopeEnabled ? user?.email ?? '' : google?.email ?? '';
  const googleName = descopeEnabled ? user?.name ?? '' : google?.name ?? '';
  const canContinue = googleConnected && otp.verified;

  // Tell Descope (and the local fallback) that this session intends to sell.
  useEffect(() => {
    setIntendedRole('vendor');
  }, [setIntendedRole]);

  // Already-verified sellers skip the login card.
  useEffect(() => {
    if (user && user.role === 'vendor' && vendorOnboarded) {
      navigate('/vendor', { replace: true });
    }
  }, [user, vendorOnboarded, navigate]);

  const handleGoogle = async () => {
    setGoogleError('');
    if (descopeEnabled) {
      setGoogleLoading(true);
      try {
        await startGoogleOAuth();
      } catch {
        setGoogleError('Google sign-in could not start. Please try again.');
        setGoogleLoading(false);
      }
      return;
    }
    if (isFirebaseAuthConfigured) {
      setGoogleLoading(true);
      try {
        const account = await signInWithGooglePopup();
        if (account) {
          setGoogle(account);
        } else {
          setChooserOpen(true);
        }
      } catch {
        setGoogleError('The Google popup did not complete. Choose an account below to continue.');
        setChooserOpen(true);
      } finally {
        setGoogleLoading(false);
      }
      return;
    }
    // Local preview: open the interactive Google Account Chooser.
    setChooserOpen(true);
  };

  const handleGoogleChosen = useCallback((account: GoogleAccount) => {
    setGoogle(account);
    setChooserOpen(false);
    setGoogleError('');
  }, []);

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
    if (otp.sent || otp.verified) otp.reset();
    setError('');
  };

  const sendOtp = async () => {
    setError('');
    if (!googleConnected) {
      setError('Verify your Google account first.');
      return;
    }
    if (!phoneValid) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    await otp.send(phone);
  };

  const handleContinue = () => {
    setError('');
    if (!googleConnected) return setError('Connect your Google account first.');
    if (!otp.verified) return setError('Verify your phone number with the OTP.');
    if (!descopeEnabled) {
      signInVendor({
        name: googleName || 'Home Baker',
        email: googleEmail,
        phone,
      });
    }
    // Step 2 (kitchen profile, FSSAI certificate upload, UPI) is on /vendor.
    navigate('/vendor', { replace: true });
  };

  const sendLabel = otp.sending
    ? 'Sending OTP…'
    : otp.resendLocked
      ? `Resend OTP in ${otp.secondsLeft}s`
      : otp.sent
        ? 'Resend Phone OTP'
        : 'Send Phone OTP';

  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="relative min-h-dvh bg-canvas lg:grid lg:grid-cols-2">
          <OtpNotificationBanner
            open={otp.bannerOpen}
            channel="sms"
            phone={phone}
            code={otp.code}
            onAutoFill={otp.autoFill}
          />
          <div id={otp.recaptchaContainerId} aria-hidden="true" />
          <ThemeToggle className="fixed right-4 top-4 z-20" />

          {/* Hero: fixed espresso panel in both themes */}
          <aside className="relative flex flex-col overflow-hidden bg-espresso px-6 py-9 text-white sm:px-10 lg:min-h-dvh lg:justify-between lg:px-14 lg:py-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-honey/15 blur-3xl"
            />

            <div className="relative">
              <BrandLogo theme="light" size="md" />
            </div>

            <div className="relative mt-9 lg:mt-0">
              <span className="pill bg-white/10 text-[#f4c3b0] ring-1 ring-white/15">
                <IonIcon icon={storefrontOutline} className="text-[13px]" aria-hidden="true" />
                Seller Central
              </span>
              <h1 className="mt-4 font-heading text-3xl font-extrabold leading-tight sm:text-4xl lg:text-[2.75rem]">
                Sell your bakes.
                <br />
                <span className="text-[#f08b6c]">Own your kitchen.</span>
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/70 sm:text-base">
                HomeBaker gives home bakers and local food vendors a warm storefront, simple order
                management and direct payments.
              </p>

              <ul className="mt-8 space-y-3.5">
                {SELLER_PERKS.map((perk) => (
                  <li
                    key={perk.title}
                    className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white">
                      <IonIcon icon={perk.icon} className="text-[20px]" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block font-heading text-sm font-bold text-white">
                        {perk.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-white/65">
                        {perk.body}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mt-9 hidden items-center gap-2 text-xs font-medium text-white/55 lg:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-sage" />
              0% Payment Gateway Fees (Direct UPI) • Custom Lead-Time Rules • City-by-City Reach
            </div>
          </aside>

          {/* Auth panel */}
          <main
            className={`flex items-center justify-center px-4 sm:px-8 lg:px-12 ${
              otp.bannerOpen ? 'pb-10 pt-40' : 'py-10'
            }`}
          >
            <div className="w-full max-w-md">
              <div className="mb-6 lg:hidden">
                <BrandLogo size="md" />
              </div>

              <div className="card-warm-lg p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="pill bg-brand text-white">Step 1 of 2</span>
                  <span className="text-xs font-semibold text-taupe">Account verification</span>
                </div>
                <h2 className="mt-3 font-heading text-2xl font-extrabold text-cocoa">
                  Seller Portal Login
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed muted">
                  Connect Google and verify your phone. Both are required before you can set up your
                  kitchen.
                </p>

                {/* Google (mandatory) */}
                <div className="mt-5">
                  <span className="field-label">
                    Google account <span className="text-brand">*</span>
                  </span>
                  {googleConnected ? (
                    <div className="flex items-start gap-2 rounded-2xl border border-sage/25 bg-sage-soft px-3.5 py-3">
                      <IonIcon
                        icon={checkmarkCircleOutline}
                        className="mt-0.5 shrink-0 text-[20px] text-sage"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-sage">Google Account Verified</p>
                        {googleName && (
                          <p className="mt-0.5 truncate text-xs font-semibold text-cocoa">
                            {googleName}
                          </p>
                        )}
                        {googleEmail && (
                          <p className="mt-0.5 truncate text-[11px] text-taupe">{googleEmail}</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGoogle}
                      disabled={googleLoading}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-line bg-surface px-5 py-3 font-heading text-sm font-bold text-cocoa shadow-warm transition hover:bg-canvas active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <IonIcon icon={logoGoogle} className="text-[18px] text-cocoa" aria-hidden="true" />
                      {googleLoading ? 'Connecting to Google…' : 'Continue with Google'}
                    </button>
                  )}
                  {googleError && (
                    <p role="alert" className="mt-2 text-xs font-medium text-berry">
                      {googleError}
                    </p>
                  )}
                </div>

                {/* Phone OTP */}
                <div className="mt-4">
                  <span className="field-label">
                    WhatsApp / phone number <span className="text-brand">*</span>
                  </span>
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
                      aria-label="Phone number"
                      className="field flex-1"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={sendOtp}
                    disabled={!phoneValid || !googleConnected || otp.resendLocked || otp.sending}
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
                          Your SMS OTP is in the notification banner at the top of the screen. Tap{' '}
                          <span className="font-semibold text-cocoa">Auto-fill OTP</span> there or
                          type the 6 digits above.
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

                {error && (
                  <p
                    role="alert"
                    className="mt-4 rounded-2xl border border-berry/20 bg-berry-soft px-4 py-3 text-sm font-medium text-berry"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={!canContinue}
                  className="btn-primary mt-5 w-full"
                >
                  Continue to Kitchen Verification
                  <IonIcon icon={arrowForwardOutline} className="text-[17px]" aria-hidden="true" />
                </button>
                <p className="mt-2 text-center text-[11px] leading-relaxed text-taupe">
                  Both Google sign-in and phone OTP are required. Next: store name, FSSAI licence
                  number + certificate image, UPI ID and kitchen location.
                </p>

                {!descopeEnabled && (
                  <p className="mt-3 text-center text-[11px] leading-relaxed text-taupe">
                    Local preview: “Continue with Google” opens a Google account chooser and the OTP
                    is shown in the top notification banner.
                  </p>
                )}
              </div>

              <p className="mt-6 text-center text-sm">
                <Link
                  to="/login"
                  className="font-semibold text-brand underline-offset-4 transition hover:underline"
                >
                  ← Back to Buyer Login
                </Link>
              </p>
            </div>
          </main>

          <GoogleAccountChooser
            open={chooserOpen}
            onClose={() => setChooserOpen(false)}
            onSelect={handleGoogleChosen}
          />
        </div>
      </IonContent>
    </IonPage>
  );
}
