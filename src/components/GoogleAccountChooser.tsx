import { useEffect, useState, type FormEvent } from 'react';
import { IonIcon } from '@ionic/react';
import { checkmarkCircleOutline, closeOutline, logoGoogle } from 'ionicons/icons';
import type { GoogleAccount } from '../lib/firebaseAuth';

interface GoogleAccountChooserProps {
  open: boolean;
  onClose: () => void;
  onSelect: (account: GoogleAccount) => void;
}

const SUGGESTED_ACCOUNTS: GoogleAccount[] = [
  { name: 'Meera Nair', email: 'meera.homekitchen@gmail.com' },
  { name: 'Ritu Sharma', email: 'oventales.ritu@gmail.com' },
];

const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@(gmail\.com|googlemail\.com)$/;

/**
 * Local preview Google Account Chooser. It mimics Google's account picker,
 * lets the seller pick an existing Gmail account or type another one, and
 * shows a green "Google Account Verified" check before continuing.
 */
export default function GoogleAccountChooser({
  open,
  onClose,
  onSelect,
}: GoogleAccountChooserProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState<GoogleAccount | null>(null);

  useEffect(() => {
    if (!open) {
      setName('');
      setEmail('');
      setError('');
      setVerifying(null);
    }
  }, [open]);

  useEffect(() => {
    if (!verifying) return;
    const timer = window.setTimeout(() => {
      onSelect(verifying);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [verifying, onSelect]);

  if (!open) return null;

  const choose = (account: GoogleAccount) => {
    setError('');
    setVerifying(account);
  };

  const handleCustomSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      setError('Enter the Google account display name.');
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Enter a Gmail address ending with @gmail.com.');
      return;
    }
    choose({ name: cleanName, email: cleanEmail });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-black/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a Google account"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-t-3xl border border-line bg-surface p-5 shadow-warm-lg sm:rounded-3xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={Boolean(verifying)}
          aria-label="Close Google account chooser"
          className="absolute right-3 top-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-line bg-surface text-cocoa transition hover:text-brand disabled:opacity-50"
        >
          <IonIcon icon={closeOutline} className="text-[19px]" aria-hidden="true" />
        </button>

        {verifying ? (
          <div className="flex flex-col items-center py-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-sage-soft text-sage">
              <IonIcon icon={checkmarkCircleOutline} className="text-[40px]" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-heading text-xl font-extrabold text-cocoa">
              Google Account Verified
            </h2>
            <p className="mt-1 text-sm font-semibold text-cocoa">{verifying.name}</p>
            <p className="text-xs text-taupe">{verifying.email}</p>
            <p className="mt-3 text-xs muted">Continuing to phone OTP verification…</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-cream">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.24 1.42-1.7 4.17-5.5 4.17-3.31 0-6.01-2.74-6.01-6.12S8.69 6.03 12 6.03c1.88 0 3.14.8 3.86 1.49l2.63-2.53C16.77 3.38 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.54 0 9.22-3.9 9.22-9.39 0-.63-.07-1.11-.15-1.59L12 10.2z"
                  />
                </svg>
              </span>
              <div>
                <h2 className="font-heading text-lg font-extrabold text-cocoa">
                  Choose a Google Account
                </h2>
                <p className="text-xs muted">to continue to HomeBaker Seller Central</p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {SUGGESTED_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => choose(account)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-line bg-canvas px-3.5 py-3 text-left transition hover:border-brand/40 hover:bg-brand-soft/40"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft font-heading text-sm font-extrabold text-brand">
                    {account.name
                      .split(' ')
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-heading text-sm font-bold text-cocoa">
                      {account.name}
                    </span>
                    <span className="block truncate text-xs text-taupe">{account.email}</span>
                  </span>
                  <IonIcon
                    icon={logoGoogle}
                    className="shrink-0 text-[16px] text-taupe"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="pill bg-cream text-taupe">or use another account</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <form onSubmit={handleCustomSubmit} noValidate className="space-y-3">
              <label className="block">
                <span className="field-label">Google Display Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Anjali Rao"
                  autoComplete="name"
                  className="field"
                />
              </label>
              <label className="block">
                <span className="field-label">Gmail Address</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="yourname@gmail.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="field"
                />
              </label>
              {error && (
                <p role="alert" className="text-xs font-medium text-berry">
                  {error}
                </p>
              )}
              <button type="submit" className="btn-primary w-full">
                Verify Google Account
              </button>
            </form>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-taupe">
              Local preview only. When Firebase or Descope keys are configured, this step uses the
              real Google popup or OAuth flow.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
