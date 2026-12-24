import { IonIcon } from '@ionic/react';
import {
  chatbubbleEllipsesOutline,
  closeCircleOutline,
  mailUnreadOutline,
  sparklesOutline,
} from 'ionicons/icons';
import type { OtpChannel } from '../hooks/useOtpDelivery';

interface OtpNotificationBannerProps {
  open: boolean;
  channel: OtpChannel;
  phone: string;
  code: string;
  onAutoFill: () => void;
}

/**
 * Prominent top-of-screen notification that simulates a WhatsApp / SMS
 * message. It shows the generated 6-digit OTP with a one-click auto-fill.
 */
export default function OtpNotificationBanner({
  open,
  channel,
  phone,
  code,
  onAutoFill,
}: OtpNotificationBannerProps) {
  if (!open) return null;
  const whatsapp = channel === 'whatsapp';

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] px-3 pt-3 sm:px-6"
      role="status"
      aria-live="assertive"
    >
      <div
        className={`pointer-events-auto mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-2xl border px-4 py-3.5 text-white shadow-warm-lg ${
          whatsapp ? 'border-[#25D366]/50 bg-[#0d2b20]' : 'border-honey/50 bg-[#2e2012]'
        }`}
      >
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
            whatsapp ? 'bg-[#25D366] text-[#062015]' : 'bg-honey text-espresso'
          }`}
          aria-hidden="true"
        >
          <IonIcon
            icon={whatsapp ? chatbubbleEllipsesOutline : mailUnreadOutline}
            className="text-[21px]"
          />
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65">
            <IonIcon icon={closeCircleOutline} className="text-[11px]" aria-hidden="true" />
            {whatsapp ? 'WhatsApp' : 'SMS'} notification · HomeBaker
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-white/85 sm:text-sm">
            Message to <span className="font-semibold">+91 {phone || 'your number'}</span>: your
            HomeBaker verification code is{' '}
            <span className="inline-block rounded-lg bg-white/15 px-2 py-0.5 font-heading text-base font-extrabold tracking-[0.3em] text-white sm:text-lg">
              {code}
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-white/55">
            Local OTP simulator · no SMS gateway connected · code is valid for this sign-in.
          </p>
        </div>

        <button
          type="button"
          onClick={onAutoFill}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2.5 font-heading text-xs font-bold shadow-warm transition active:scale-[0.97] ${
            whatsapp
              ? 'bg-[#25D366] text-[#062015] hover:bg-[#3be07c]'
              : 'bg-honey text-espresso hover:brightness-110'
          }`}
        >
          <IonIcon icon={sparklesOutline} className="text-[15px]" aria-hidden="true" />
          Auto-fill OTP
        </button>
      </div>
    </div>
  );
}
