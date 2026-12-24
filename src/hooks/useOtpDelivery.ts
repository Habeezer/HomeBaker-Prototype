import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import { isFirebaseAuthConfigured, sendFirebasePhoneOtp } from '../lib/firebaseAuth';

export type OtpChannel = 'whatsapp' | 'sms';
export type OtpMode = 'local' | 'firebase';

export const OTP_RESEND_SECONDS = 30;

function makeOtpCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function channelNoun(channel: OtpChannel) {
  return channel === 'whatsapp' ? 'WhatsApp number' : 'Phone number';
}

export interface OtpDelivery {
  /** True after a code was generated and shown or sent. */
  sent: boolean;
  /** Generated 6-digit code for the local simulator banner. */
  code: string;
  mode: OtpMode;
  verified: boolean;
  /** Status or error text shown under the OTP input. */
  message: string;
  secondsLeft: number;
  sending: boolean;
  input: string;
  recaptchaContainerId: string;
  resendLocked: boolean;
  bannerOpen: boolean;
  send: (phone: string) => Promise<boolean>;
  handleInput: (value: string) => void;
  autoFill: () => void;
  reset: () => void;
}

/**
 * Phone OTP delivery. Uses Firebase Phone Auth when configured, otherwise
 * generates a local 6-digit code and exposes it for the on-screen banner.
 * A 30-second resend countdown starts after every send.
 */
export function useOtpDelivery(channel: OtpChannel): OtpDelivery {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<OtpMode>('local');
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaContainerId = useRef(
    `hb-otp-recaptcha-${channel}-${Math.random().toString(36).slice(2, 9)}`,
  ).current;

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  const verifyCode = useCallback(
    async (candidate: string) => {
      if (mode === 'firebase' && confirmationRef.current) {
        try {
          await confirmationRef.current.confirm(candidate);
          setVerified(true);
          setMessage(`${channelNoun(channel)} verified.`);
        } catch {
          setVerified(false);
          setMessage('That OTP does not match. Try again.');
        }
        return;
      }
      if (candidate === code) {
        setVerified(true);
        setMessage(`${channelNoun(channel)} verified.`);
      } else {
        setVerified(false);
        setMessage('That OTP does not match. Check the code and try again.');
      }
    },
    [channel, code, mode],
  );

  const send = useCallback(
    async (rawPhone: string): Promise<boolean> => {
      const phone = rawPhone.replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(phone)) {
        setMessage('Enter a valid 10-digit Indian mobile number starting with 6–9.');
        return false;
      }
      if (sending || secondsLeft > 0) return false;

      setSending(true);
      setMessage('');
      setVerified(false);
      setInput('');
      confirmationRef.current = null;

      let deliveredByFirebase = false;
      if (isFirebaseAuthConfigured) {
        try {
          const confirmation = await sendFirebasePhoneOtp(phone, recaptchaContainerId);
          if (confirmation) {
            confirmationRef.current = confirmation;
            deliveredByFirebase = true;
          }
        } catch {
          /* Firebase SMS failed: use the local simulator below */
        }
      }

      if (deliveredByFirebase) {
        setMode('firebase');
        setCode('');
        setMessage(`OTP sent by SMS to +91 ${phone}.`);
      } else {
        setMode('local');
        setCode(makeOtpCode());
        setMessage('');
      }
      setSent(true);
      setSecondsLeft(OTP_RESEND_SECONDS);
      setSending(false);
      return true;
    },
    [channel, recaptchaContainerId, secondsLeft, sending],
  );

  const handleInput = useCallback(
    (value: string) => {
      const digits = value.replace(/\D/g, '').slice(0, 6);
      setInput(digits);
      if (digits.length === 6) {
        void verifyCode(digits);
      } else {
        setVerified(false);
        setMessage('');
      }
    },
    [verifyCode],
  );

  const autoFill = useCallback(() => {
    if (!code) return;
    setInput(code);
    setVerified(true);
    setMessage(`${channelNoun(channel)} verified.`);
  }, [channel, code]);

  const reset = useCallback(() => {
    confirmationRef.current = null;
    setSent(false);
    setCode('');
    setMode('local');
    setVerified(false);
    setMessage('');
    setSecondsLeft(0);
    setSending(false);
    setInput('');
  }, []);

  return {
    sent,
    code,
    mode,
    verified,
    message,
    secondsLeft,
    sending,
    input,
    recaptchaContainerId,
    resendLocked: secondsLeft > 0,
    bannerOpen: sent && !verified && mode === 'local',
    send,
    handleInput,
    autoFill,
    reset,
  };
}
