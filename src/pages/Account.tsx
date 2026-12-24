import { Link, useNavigate } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  cardOutline,
  chevronForwardOutline,
  helpCircleOutline,
  locationOutline,
  logOutOutline,
  moonOutline,
  notificationsOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
  sunnyOutline,
} from 'ionicons/icons';
import { PageHeading } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useTheme, type Theme } from '../context/ThemeContext';
import { ROLE_LABEL } from '../lib/roles';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function AccountPage() {
  const { user, signOut, buyerProfile, vendorProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const themeOptions: { id: Theme; label: string; icon: string }[] = [
    { id: 'light', label: 'Light', icon: sunnyOutline },
    { id: 'dark', label: 'Dark', icon: moonOutline },
  ];

  const rows = [
    {
      icon: locationOutline,
      title: 'Saved delivery address',
      detail: buyerProfile?.address ?? 'Not set yet — add it at checkout',
    },
    { icon: cardOutline, title: 'Payment methods', detail: 'Cash on Delivery · Direct UPI to baker' },
    { icon: notificationsOutline, title: 'Notifications', detail: 'Order updates on' },
    { icon: helpCircleOutline, title: 'Help & support', detail: 'FAQs, refunds, contact us' },
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title="Account" subtitle="Your profile, appearance and sign-in." />

      <section className="card-warm flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-soft font-heading text-xl font-extrabold text-brand">
          {initials(user.name) || 'HB'}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-heading text-lg font-extrabold text-cocoa">{user.name}</h2>
          {(user.email || user.phone) && (
            <p className="truncate text-sm muted">
              {[user.email, user.phone ? `+91 ${user.phone}` : ''].filter(Boolean).join(' · ')}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="pill bg-brand-soft text-brand">{ROLE_LABEL[user.role]}</span>
            <span className="pill bg-sage-soft text-sage">
              <IonIcon icon={shieldCheckmarkOutline} className="text-[12px]" aria-hidden="true" />
              {user.source === 'descope' ? 'Descope verified' : 'Local dev session'}
            </span>
          </div>
        </div>
      </section>

      {/* Appearance / theme toggle */}
      <section className="card-warm mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="font-heading text-sm font-extrabold text-cocoa">Appearance</h2>
          <p className="mt-0.5 text-xs muted">
            Light is Warm Vanilla Cream. Dark is Warm Espresso Bakery. Your choice is saved on this
            device.
          </p>
        </div>
        <div
          className="inline-flex shrink-0 rounded-full border border-line bg-canvas p-1"
          role="group"
          aria-label="Theme"
        >
          {themeOptions.map((option) => {
            const active = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setTheme(option.id)}
                aria-pressed={active}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 font-heading text-xs font-bold transition ${
                  active
                    ? 'bg-brand text-white shadow-warm-sm'
                    : 'text-taupe hover:text-cocoa'
                }`}
              >
                <IonIcon icon={option.icon} className="text-[15px]" aria-hidden="true" />
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      {vendorProfile && user.role === 'vendor' && (
        <Link
          to="/vendor/onboarding"
          className="card-warm mt-4 flex items-center gap-3 p-4 transition hover:shadow-warm-lg sm:p-5"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
            <IonIcon icon={storefrontOutline} className="text-[19px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-sm font-bold text-cocoa">
              {vendorProfile.storeName}
            </span>
            <span className="block truncate text-xs muted">
              FSSAI {vendorProfile.fssai} · UPI {vendorProfile.upiId}
            </span>
          </span>
          <span className="pill bg-sage-soft text-sage">Edit kitchen profile</span>
          <IonIcon icon={chevronForwardOutline} className="text-[16px] text-taupe" aria-hidden="true" />
        </Link>
      )}

      <section className="card-warm mt-4 overflow-hidden">
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.title}>
              <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition hover:bg-canvas sm:px-5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cream text-cocoa">
                  <IonIcon icon={row.icon} className="text-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-sm font-bold text-cocoa">
                    {row.title}
                  </span>
                  <span className="block truncate text-xs muted">{row.detail}</span>
                </span>
                <IonIcon
                  icon={chevronForwardOutline}
                  className="text-[16px] text-taupe"
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <button
        type="button"
        onClick={handleSignOut}
        className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-berry/25 bg-berry-soft px-5 py-3 font-heading text-sm font-bold text-berry transition hover:bg-berry hover:text-white active:scale-[0.99]"
      >
        <IonIcon icon={logOutOutline} className="text-[18px]" aria-hidden="true" />
        Sign out
      </button>
    </div>
  );
}
