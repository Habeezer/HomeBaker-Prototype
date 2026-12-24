import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AuthProvider as DescopeAuthProvider,
  useDescope,
  useSession,
  useUser,
} from '@descope/react-sdk';
import { DESCOPE_PROJECT_ID, isDescopeConfigured } from '../lib/descope';
import { resolveRole, type Role } from '../lib/roles';
import { DEFAULT_PLACE } from '../lib/location';
import {
  composeAddress,
  normalizeStructuredAddress,
  type StructuredAddress,
} from '../lib/address';
import type { SellerApprovalStatus } from '../lib/sellers';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  source: 'descope' | 'local';
}

export interface BuyerProfile extends StructuredAddress {
  name: string;
  phone: string;
  /** Composed single-line address built from the structured fields. */
  address: string;
  locality: string;
  lat: number;
  lng: number;
  source: 'gps' | 'manual';
}

export interface VendorProfile extends StructuredAddress {
  bakerId: string;
  storeName: string;
  fullName: string;
  phone: string;
  email: string;
  fssai: string;
  /** Uploaded FSSAI certificate image (data URL or Firebase Storage URL). */
  fssaiCertificate: string;
  fssaiCertificateName?: string;
  /** Admin verification gate. New submissions start as pending_approval. */
  accountStatus: SellerApprovalStatus;
  rejectionReason?: string;
  submittedAt?: string;
  upiId: string;
  /** Composed single-line address built from the structured fields. */
  address: string;
  locality: string;
  lat: number;
  lng: number;
  source: 'gps' | 'manual';
  open: boolean;
}

export interface VendorAccount {
  name: string;
  email: string;
  phone: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  descopeEnabled: boolean;
  intendedRole: Role | null;
  setIntendedRole: (role: Role | null) => void;
  signInLocal: (role: Role) => void;
  signInBuyer: (profile: BuyerProfile) => void;
  signInVendor: (account: VendorAccount) => void;
  startGoogleOAuth: () => Promise<void>;
  signOut: () => Promise<void>;
  buyerProfile: BuyerProfile | null;
  updateBuyerProfile: (patch: Partial<BuyerProfile>) => void;
  vendorProfile: VendorProfile | null;
  saveVendorProfile: (profile: VendorProfile) => void;
  vendorOnboarded: boolean;
}

const LOCAL_USER_KEY = 'hb.localUser';
const INTENDED_ROLE_KEY = 'hb.intendedRole';
const BUYER_KEY = 'hb.buyerProfile';
const VENDOR_KEY = 'hb.vendorProfile';

const LOCAL_USERS: Record<Role, AuthUser> = {
  customer: {
    id: 'local-buyer',
    name: 'Aarav Buyer',
    email: 'buyer@homebaker.local',
    role: 'customer',
    source: 'local',
  },
  vendor: {
    id: 'local-vendor',
    name: 'Meera’s Home Kitchen',
    email: 'seller@homebaker.local',
    role: 'vendor',
    source: 'local',
  },
  admin: {
    id: 'local-admin',
    name: 'Ops Admin',
    email: 'admin@homebaker.local',
    role: 'admin',
    source: 'local',
  },
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

function readLocalUser(): AuthUser | null {
  const parsed = readJson<AuthUser>(LOCAL_USER_KEY);
  if (parsed && (parsed.role === 'customer' || parsed.role === 'vendor' || parsed.role === 'admin')) {
    return { ...parsed, source: 'local' };
  }
  return null;
}

function readBuyerProfile(): BuyerProfile | null {
  const parsed = readJson<BuyerProfile>(BUYER_KEY);
  if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number' && parsed.address) {
    const structured = normalizeStructuredAddress(
      parsed,
      parsed.address,
      parsed.locality || DEFAULT_PLACE.locality,
    );
    return {
      ...parsed,
      ...structured,
      address: parsed.address || composeAddress(structured),
      locality: parsed.locality || structured.city,
    };
  }
  return null;
}

function readVendorProfile(): VendorProfile | null {
  const parsed = readJson<VendorProfile>(VENDOR_KEY);
  if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number' && parsed.fssai) {
    const structured = normalizeStructuredAddress(
      parsed,
      parsed.address,
      parsed.locality || DEFAULT_PLACE.locality,
    );
    return {
      ...parsed,
      ...structured,
      address: parsed.address || composeAddress(structured),
      locality: parsed.locality || structured.city,
      fssaiCertificate:
        typeof parsed.fssaiCertificate === 'string' ? parsed.fssaiCertificate : '',
      accountStatus:
        parsed.accountStatus === 'approved' || parsed.accountStatus === 'rejected'
          ? parsed.accountStatus
          : 'pending_approval',
    };
  }
  return null;
}

function readIntendedRole(): Role | null {
  try {
    const value = sessionStorage.getItem(INTENDED_ROLE_KEY);
    return value === 'customer' || value === 'vendor' || value === 'admin' ? value : null;
  } catch {
    return null;
  }
}

function useIntendedRoleState() {
  const [intendedRole, setIntendedRoleState] = useState<Role | null>(readIntendedRole);
  const setIntendedRole = useCallback((role: Role | null) => {
    setIntendedRoleState(role);
    try {
      if (role) sessionStorage.setItem(INTENDED_ROLE_KEY, role);
      else sessionStorage.removeItem(INTENDED_ROLE_KEY);
    } catch {
      /* storage unavailable: keep in-memory value */
    }
  }, []);
  return { intendedRole, setIntendedRole };
}

function useProfileState() {
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfile | null>(readBuyerProfile);
  const [vendorProfile, setVendorProfile] = useState<VendorProfile | null>(readVendorProfile);

  const persistBuyer = useCallback((profile: BuyerProfile | null) => {
    writeJson(BUYER_KEY, profile);
    setBuyerProfile(profile);
  }, []);

  const updateBuyerProfile = useCallback((patch: Partial<BuyerProfile>) => {
    setBuyerProfile((prev) => {
      const fallback = normalizeStructuredAddress(
        undefined,
        `${DEFAULT_PLACE.locality}, ${DEFAULT_PLACE.state} ${DEFAULT_PLACE.pincode}`,
        DEFAULT_PLACE.locality,
      );
      const base: BuyerProfile = prev ?? {
        name: '',
        phone: '',
        address: composeAddress(fallback),
        locality: DEFAULT_PLACE.locality,
        ...fallback,
        lat: DEFAULT_PLACE.lat,
        lng: DEFAULT_PLACE.lng,
        source: 'manual',
      };
      const next = { ...base, ...patch };
      writeJson(BUYER_KEY, next);
      return next;
    });
  }, []);

  const saveVendorProfile = useCallback((profile: VendorProfile) => {
    writeJson(VENDOR_KEY, profile);
    setVendorProfile(profile);
  }, []);

  return { buyerProfile, persistBuyer, updateBuyerProfile, vendorProfile, saveVendorProfile };
}

function isVendorOnboarded(profile: VendorProfile | null): boolean {
  return Boolean(
    profile &&
      /^\d{14}$/.test(profile.fssai) &&
      profile.fssaiCertificate.trim().length > 0 &&
      profile.upiId.trim().length > 0 &&
      profile.address.trim().length > 0 &&
      Number.isFinite(profile.lat) &&
      Number.isFinite(profile.lng),
  );
}

/* ------------------------------ Local dev mode ----------------------------- */

function LocalAuthState({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readLocalUser);
  const { intendedRole, setIntendedRole } = useIntendedRoleState();
  const { buyerProfile, persistBuyer, updateBuyerProfile, vendorProfile, saveVendorProfile } =
    useProfileState();

  const signInLocal = useCallback((role: Role) => {
    const next = LOCAL_USERS[role];
    writeJson(LOCAL_USER_KEY, next);
    setUser(next);
  }, []);

  const signInBuyer = useCallback(
    (profile: BuyerProfile) => {
      const nextUser: AuthUser = {
        id: `local-buyer-${profile.phone || 'guest'}`,
        name: profile.name,
        email: '',
        phone: profile.phone,
        role: 'customer',
        source: 'local',
      };
      writeJson(LOCAL_USER_KEY, nextUser);
      persistBuyer(profile);
      setUser(nextUser);
    },
    [persistBuyer],
  );

  const signInVendor = useCallback((account: VendorAccount) => {
    const nextUser: AuthUser = {
      id: 'local-vendor',
      name: account.name || 'Home Baker',
      email: account.email,
      phone: account.phone,
      role: 'vendor',
      source: 'local',
    };
    writeJson(LOCAL_USER_KEY, nextUser);
    setUser(nextUser);
  }, []);

  const startGoogleOAuth = useCallback(async () => {
    // Local dev mode simulates Google OAuth inside the login step.
  }, []);

  const signOut = useCallback(async () => {
    writeJson(LOCAL_USER_KEY, null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: false,
      descopeEnabled: false,
      intendedRole,
      setIntendedRole,
      signInLocal,
      signInBuyer,
      signInVendor,
      startGoogleOAuth,
      signOut,
      buyerProfile,
      updateBuyerProfile,
      vendorProfile,
      saveVendorProfile,
      vendorOnboarded: isVendorOnboarded(vendorProfile),
    }),
    [
      user,
      intendedRole,
      setIntendedRole,
      signInLocal,
      signInBuyer,
      signInVendor,
      startGoogleOAuth,
      signOut,
      buyerProfile,
      updateBuyerProfile,
      vendorProfile,
      saveVendorProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* -------------------------------- Descope ---------------------------------- */

function DescopeAuthState({ children }: { children: ReactNode }) {
  const sdk = useDescope();
  const { isAuthenticated, isSessionLoading, claims } = useSession();
  const { user: descopeUser, isUserLoading } = useUser();
  const { intendedRole, setIntendedRole } = useIntendedRoleState();
  const { buyerProfile, persistBuyer, updateBuyerProfile, vendorProfile, saveVendorProfile } =
    useProfileState();

  const user = useMemo<AuthUser | null>(() => {
    if (!isAuthenticated) return null;

    const claimRecord = (claims ?? {}) as Record<string, unknown>;
    const rawRoles: string[] = [];
    const pushRoles = (value: unknown) => {
      if (Array.isArray(value)) rawRoles.push(...value.map(String));
    };

    const descopeRecord = descopeUser as unknown as Record<string, unknown> | undefined;
    pushRoles(descopeRecord?.roleNames);
    pushRoles(claimRecord.roles);
    pushRoles(claimRecord.roleNames);
    const tenants = claimRecord.tenants;
    if (tenants && typeof tenants === 'object') {
      Object.values(tenants as Record<string, { roles?: unknown }>).forEach((tenant) =>
        pushRoles(tenant?.roles),
      );
    }

    const role = resolveRole(rawRoles, intendedRole);
    const name =
      (descopeRecord?.name as string | undefined) ||
      (descopeRecord?.givenName as string | undefined) ||
      (descopeRecord?.email as string | undefined) ||
      'HomeBaker Member';

    return {
      id:
        (descopeRecord?.userId as string | undefined) ??
        (claimRecord.sub as string | undefined) ??
        'descope-user',
      name,
      email: (descopeRecord?.email as string | undefined) ?? '',
      phone: (descopeRecord?.phone as string | undefined) ?? undefined,
      role,
      source: 'descope',
    };
  }, [isAuthenticated, claims, descopeUser, intendedRole]);

  const signInLocal = useCallback((_role: Role) => {
    // Local fallbacks are hidden when Descope is configured.
  }, []);

  const signInBuyer = useCallback(
    (profile: BuyerProfile) => {
      // Descope owns the session; the buyer profile is still saved locally.
      persistBuyer(profile);
    },
    [persistBuyer],
  );

  const signInVendor = useCallback((_account: VendorAccount) => {
    // Descope owns the session when configured.
  }, []);

  const startGoogleOAuth = useCallback(async () => {
    await sdk.oauth.start('google', `${window.location.origin}/vendor`);
  }, [sdk]);

  const signOut = useCallback(async () => {
    try {
      await sdk.logout();
    } catch {
      /* ignore logout errors */
    }
    setIntendedRole(null);
  }, [sdk, setIntendedRole]);

  const loading = isSessionLoading || (isAuthenticated && isUserLoading);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      descopeEnabled: true,
      intendedRole,
      setIntendedRole,
      signInLocal,
      signInBuyer,
      signInVendor,
      startGoogleOAuth,
      signOut,
      buyerProfile,
      updateBuyerProfile,
      vendorProfile,
      saveVendorProfile,
      vendorOnboarded: isVendorOnboarded(vendorProfile),
    }),
    [
      user,
      loading,
      intendedRole,
      setIntendedRole,
      signInLocal,
      signInBuyer,
      signInVendor,
      startGoogleOAuth,
      signOut,
      buyerProfile,
      updateBuyerProfile,
      vendorProfile,
      saveVendorProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* --------------------------------- Provider -------------------------------- */

export function AuthProvider({ children }: { children: ReactNode }) {
  if (isDescopeConfigured) {
    return (
      <DescopeAuthProvider projectId={DESCOPE_PROJECT_ID}>
        <DescopeAuthState>{children}</DescopeAuthState>
      </DescopeAuthProvider>
    );
  }
  return <LocalAuthState>{children}</LocalAuthState>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
