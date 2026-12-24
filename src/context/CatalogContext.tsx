import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { BAKERS, PRODUCTS, type Baker, type Product } from '../data/catalog';

const PRODUCTS_KEY = 'hb.products';
const BAKERS_KEY = 'hb.bakers';
const VERSION_KEY = 'hb.catalogVersion';
const CATALOG_VERSION = '3';

interface CatalogContextValue {
  products: Product[];
  bakers: Baker[];
  getProduct: (id: string) => Product | undefined;
  getBaker: (id: string) => Baker | undefined;
  productsByBaker: (bakerId: string) => Product[];
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  upsertBaker: (baker: Baker) => void;
  /** Flip a seller's pending draft products to live after Admin approval. */
  approveProductsByBaker: (bakerId: string) => void;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

function readVersion(): string | null {
  try {
    return localStorage.getItem(VERSION_KEY);
  } catch {
    return null;
  }
}

function readList<T>(key: string, fallback: T[]): T[] {
  try {
    if (readVersion() !== CATALOG_VERSION) return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(() => readList(PRODUCTS_KEY, PRODUCTS));
  const [bakers, setBakers] = useState<Baker[]>(() => readList(BAKERS_KEY, BAKERS));

  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
      localStorage.setItem(BAKERS_KEY, JSON.stringify(bakers));
      localStorage.setItem(VERSION_KEY, CATALOG_VERSION);
    } catch {
      /* storage full or unavailable: keep in-memory catalog */
    }
  }, [products, bakers]);

  const getProduct = useCallback(
    (id: string) => products.find((product) => product.id === id),
    [products],
  );

  const getBaker = useCallback((id: string) => bakers.find((baker) => baker.id === id), [bakers]);

  const productsByBaker = useCallback(
    (bakerId: string) => products.filter((product) => product.bakerId === bakerId),
    [products],
  );

  const addProduct = useCallback((product: Product) => {
    setProducts((prev) => [product, ...prev.filter((item) => item.id !== product.id)]);
  }, []);

  const updateProduct = useCallback((product: Product) => {
    setProducts((prev) => prev.map((item) => (item.id === product.id ? product : item)));
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const upsertBaker = useCallback((baker: Baker) => {
    setBakers((prev) =>
      prev.some((item) => item.id === baker.id)
        ? prev.map((item) => (item.id === baker.id ? { ...item, ...baker } : item))
        : [...prev, baker],
    );
  }, []);

  const approveProductsByBaker = useCallback((bakerId: string) => {
    setProducts((prev) =>
      prev.map((product) =>
        product.bakerId === bakerId && product.pendingFssai
          ? { ...product, pendingFssai: false }
          : product,
      ),
    );
  }, []);

  const value = useMemo<CatalogContextValue>(
    () => ({
      products,
      bakers,
      getProduct,
      getBaker,
      productsByBaker,
      addProduct,
      updateProduct,
      deleteProduct,
      upsertBaker,
      approveProductsByBaker,
    }),
    [
      products,
      bakers,
      getProduct,
      getBaker,
      productsByBaker,
      addProduct,
      updateProduct,
      deleteProduct,
      upsertBaker,
      approveProductsByBaker,
    ],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside <CatalogProvider>');
  return ctx;
}
