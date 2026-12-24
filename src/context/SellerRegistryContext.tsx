import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { SellerRecord } from '../lib/sellers';

const SELLERS_KEY = 'hb.sellers';

interface SellerRegistryContextValue {
  sellers: SellerRecord[];
  getSeller: (bakerId: string) => SellerRecord | undefined;
  upsertSeller: (record: SellerRecord) => void;
  approveSeller: (bakerId: string) => void;
  rejectSeller: (bakerId: string, reason: string) => void;
}

const SellerRegistryContext = createContext<SellerRegistryContextValue | null>(null);

function readSellers(): SellerRecord[] {
  try {
    const raw = localStorage.getItem(SELLERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SellerRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Shared seller account registry. Seller onboarding writes a pending record,
 * Seller Central reads the live status, and the Admin Console approves or
 * rejects the FSSAI certificate.
 */
export function SellerRegistryProvider({ children }: { children: ReactNode }) {
  const [sellers, setSellers] = useState<SellerRecord[]>(readSellers);

  useEffect(() => {
    try {
      localStorage.setItem(SELLERS_KEY, JSON.stringify(sellers));
    } catch {
      /* storage unavailable: keep in-memory registry */
    }
  }, [sellers]);

  const getSeller = useCallback(
    (bakerId: string) => sellers.find((seller) => seller.bakerId === bakerId),
    [sellers],
  );

  /** Save the submitted profile and always place it in the approval queue. */
  const upsertSeller = useCallback((record: SellerRecord) => {
    const submitted: SellerRecord = {
      ...record,
      status: 'pending_approval',
      rejectionReason: undefined,
      submittedAt: new Date().toISOString(),
      reviewedAt: undefined,
    };
    setSellers((prev) =>
      prev.some((seller) => seller.bakerId === record.bakerId)
        ? prev.map((seller) => (seller.bakerId === record.bakerId ? submitted : seller))
        : [submitted, ...prev],
    );
  }, []);

  const approveSeller = useCallback((bakerId: string) => {
    setSellers((prev) =>
      prev.map((seller) =>
        seller.bakerId === bakerId
          ? {
              ...seller,
              status: 'approved',
              rejectionReason: undefined,
              reviewedAt: new Date().toISOString(),
            }
          : seller,
      ),
    );
  }, []);

  const rejectSeller = useCallback((bakerId: string, reason: string) => {
    setSellers((prev) =>
      prev.map((seller) =>
        seller.bakerId === bakerId
          ? {
              ...seller,
              status: 'rejected',
              rejectionReason: reason.trim() || 'FSSAI certificate could not be verified.',
              reviewedAt: new Date().toISOString(),
            }
          : seller,
      ),
    );
  }, []);

  const value = useMemo<SellerRegistryContextValue>(
    () => ({ sellers, getSeller, upsertSeller, approveSeller, rejectSeller }),
    [sellers, getSeller, upsertSeller, approveSeller, rejectSeller],
  );

  return <SellerRegistryContext.Provider value={value}>{children}</SellerRegistryContext.Provider>;
}

export function useSellerRegistry(): SellerRegistryContextValue {
  const ctx = useContext(SellerRegistryContext);
  if (!ctx) throw new Error('useSellerRegistry must be used inside <SellerRegistryProvider>');
  return ctx;
}
