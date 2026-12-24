import type { ConfirmationResult } from 'firebase/auth';

const FIREBASE_CONFIG = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim(),
};

/** Firebase Auth is available only when the core web config is present. */
export const isFirebaseAuthConfigured =
  FIREBASE_CONFIG.apiKey.length > 0 &&
  FIREBASE_CONFIG.authDomain.length > 0 &&
  FIREBASE_CONFIG.projectId.length > 0;

async function getFirebaseAuth() {
  const [{ getApps, initializeApp }, authApi] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  return { auth: authApi.getAuth(app), authApi };
}

export interface GoogleAccount {
  name: string;
  email: string;
}

/** Real Google Sign-In with Firebase signInWithPopup(GoogleAuthProvider). */
export async function signInWithGooglePopup(): Promise<GoogleAccount | null> {
  if (!isFirebaseAuthConfigured) return null;
  const { auth, authApi } = await getFirebaseAuth();
  const provider = new authApi.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await authApi.signInWithPopup(auth, provider);
  const user = credential.user;
  const email = user.email ?? '';
  return {
    name: user.displayName || email.split('@')[0] || 'Home Baker',
    email,
  };
}

/**
 * Send an SMS OTP with Firebase Phone Auth. Returns a ConfirmationResult that
 * the caller confirms with the 6-digit code. Throws when Firebase is not
 * configured, so the caller can fall back to the local OTP simulator.
 */
export async function sendFirebasePhoneOtp(
  phone10: string,
  recaptchaContainerId: string,
): Promise<ConfirmationResult | null> {
  if (!isFirebaseAuthConfigured) return null;
  const { auth, authApi } = await getFirebaseAuth();
  const verifier = new authApi.RecaptchaVerifier(auth, recaptchaContainerId, { size: 'invisible' });
  const confirmation = await authApi.signInWithPhoneNumber(auth, `+91${phone10}`, verifier);
  return confirmation;
}
