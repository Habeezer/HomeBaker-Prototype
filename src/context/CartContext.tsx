import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Baker, Product } from '../data/catalog';
import { useCatalog } from './CatalogContext';

export type OrderStatus = 'confirmed-cod' | 'upi-review' | 'baking' | 'delivered';

export interface PlacedOrder {
  id: string;
  status: OrderStatus;
  placedOn: string;
  items: { name: string; qty: number; price: number; variant?: string; message?: string }[];
  vendor: string;
  total: number;
  subtotal?: number;
  deliveryFee?: number;
  leadTime: string;
  slot?: string;
  payMode: string;
  address?: string;
  utr?: string;
  distanceKm?: number;
  /** Kitchen + delivery snapshot for the live order tracker. */
  bakerId?: string;
  kitchenName?: string;
  kitchenAddress?: string;
  kitchenLat?: number;
  kitchenLng?: number;
  deliveryLat?: number;
  deliveryLng?: number;
}

export interface CartLine {
  key: string;
  productId: string;
  variant: string;
  qty: number;
  unitPrice: number;
  message?: string;
  flavor?: string;
  design?: string;
}

export interface CartItem {
  key: string;
  product: Product;
  baker: Baker | undefined;
  variant: string;
  unitPrice: number;
  qty: number;
  lineTotal: number;
  message: string;
  flavor: string;
  design: string;
}

export interface AddToCartOptions {
  variant?: string;
  qty?: number;
  unitPrice?: number;
  message?: string;
  flavor?: string;
  design?: string;
}

interface CartContextValue {
  lines: CartLine[];
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  orders: PlacedOrder[];
  addItem: (productId: string, options?: AddToCartOptions) => void;
  addToCart: (productId: string, options?: AddToCartOptions) => void;
  setQty: (key: string, qty: number) => void;
  removeItem: (key: string) => void;
  updateLine: (key: string, patch: Partial<Pick<CartLine, 'message' | 'flavor' | 'design'>>) => void;
  clearCart: () => void;
  placeOrder: (order: PlacedOrder) => void;
}

const CART_KEY = 'hb.cart';
const ORDERS_KEY = 'hb.placedOrders';

const SEED_LINES: CartLine[] = [
  { key: 'seed-p1', productId: 'p1', variant: '500g', qty: 1, unitPrice: 649, message: '', flavor: '', design: '' },
  { key: 'seed-p5', productId: 'p5', variant: 'Box of 12', qty: 2, unitPrice: 260, message: '', flavor: '', design: '' },
];

const CartContext = createContext<CartContextValue | null>(null);

export function buildLineKey(
  productId: string,
  variant: string,
  message?: string,
  flavor?: string,
  design?: string,
): string {
  return [productId, variant, message ?? '', flavor ?? '', design ?? ''].join('|');
}

/** Accept both the current line shape and the older `{ productId, qty }` shape. */
function normalizeLines(raw: unknown, products: Product[]): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const out: CartLine[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Partial<CartLine>;
    if (typeof e.productId !== 'string') continue;
    const product = products.find((p) => p.id === e.productId);
    if (!product) continue;
    const variant =
      product.variants.find((v) => v.label === e.variant) ??
      product.variants[0] ?? { label: 'Standard', price: product.price };
    const qty = Math.max(1, Math.min(20, Number(e.qty) || 1));
    const unitPrice =
      typeof e.unitPrice === 'number' && e.unitPrice > 0 ? e.unitPrice : variant.price;
    const message = typeof e.message === 'string' ? e.message : '';
    const flavor = typeof e.flavor === 'string' ? e.flavor : '';
    const design = typeof e.design === 'string' ? e.design : '';
    out.push({
      key:
        typeof e.key === 'string' && e.key.length > 0
          ? e.key
          : buildLineKey(product.id, variant.label, message, flavor, design),
      productId: product.id,
      variant: variant.label,
      qty,
      unitPrice,
      message,
      flavor,
      design,
    });
  }
  return out;
}

function readLines(products: Product[]): CartLine[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return SEED_LINES;
    return normalizeLines(JSON.parse(raw), products);
  } catch {
    return SEED_LINES;
  }
}

function readOrders(): PlacedOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlacedOrder[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, bakers } = useCatalog();
  const [lines, setLines] = useState<CartLine[]>(() => readLines(products));
  const [orders, setOrders] = useState<PlacedOrder[]>(readOrders);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(lines));
    } catch {
      /* storage unavailable */
    }
  }, [lines]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch {
      /* storage unavailable */
    }
  }, [orders]);

  const addToCart = useCallback(
    (productId: string, options: AddToCartOptions = {}) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      const variant =
        product.variants.find((v) => v.label === options.variant) ??
        product.variants[0] ?? { label: 'Standard', price: product.price };
      const unitPrice = options.unitPrice ?? variant.price;
      const message = options.message?.trim() ?? '';
      const flavor = options.flavor?.trim() ?? '';
      const design = options.design?.trim() ?? '';
      const addQty = Math.max(1, Math.min(20, options.qty ?? 1));
      const key = buildLineKey(productId, variant.label, message, flavor, design);

      setLines((prev) => {
        const existing = prev.find((line) => line.key === key);
        if (existing) {
          return prev.map((line) =>
            line.key === key ? { ...line, qty: Math.min(line.qty + addQty, 20) } : line,
          );
        }
        return [
          ...prev,
          {
            key,
            productId,
            variant: variant.label,
            qty: addQty,
            unitPrice,
            message,
            flavor,
            design,
          },
        ];
      });
    },
    [products],
  );

  const addItem = useCallback(
    (productId: string, options: AddToCartOptions = {}) => addToCart(productId, options),
    [addToCart],
  );

  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((line) => line.key !== key)
        : prev.map((line) =>
            line.key === key ? { ...line, qty: Math.min(Math.max(1, qty), 20) } : line,
          ),
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setLines((prev) => prev.filter((line) => line.key !== key));
  }, []);

  const updateLine = useCallback(
    (key: string, patch: Partial<Pick<CartLine, 'message' | 'flavor' | 'design'>>) => {
      setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    },
    [],
  );

  const clearCart = useCallback(() => setLines([]), []);

  const placeOrder = useCallback((order: PlacedOrder) => {
    setOrders((prev) => [order, ...prev]);
  }, []);

  const items = useMemo<CartItem[]>(
    () =>
      lines.flatMap((line) => {
        const product = products.find((p) => p.id === line.productId);
        if (!product) return [];
        const baker = bakers.find((b) => b.id === product.bakerId);
        return [
          {
            key: line.key,
            product,
            baker,
            variant: line.variant,
            unitPrice: line.unitPrice,
            qty: line.qty,
            lineTotal: line.unitPrice * line.qty,
            message: line.message ?? '',
            flavor: line.flavor ?? '',
            design: line.design ?? '',
          },
        ];
      }),
    [lines, products, bakers],
  );

  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.qty, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.lineTotal, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      items,
      itemCount,
      subtotal,
      orders,
      addItem,
      addToCart,
      setQty,
      removeItem,
      updateLine,
      clearCart,
      placeOrder,
    }),
    [
      lines,
      items,
      itemCount,
      subtotal,
      orders,
      addItem,
      addToCart,
      setQty,
      removeItem,
      updateLine,
      clearCart,
      placeOrder,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
