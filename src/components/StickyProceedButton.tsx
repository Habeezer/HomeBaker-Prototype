import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatRupees } from '../data/catalog';

/**
 * Prominent sticky "Proceed to Order →" CTA. Shown on Cart (mobile) and My
 * Orders whenever the cart has at least one item.
 */
export default function StickyProceedButton({ className = '' }: { className?: string }) {
  const { itemCount, subtotal } = useCart();
  const navigate = useNavigate();

  if (itemCount === 0) return null;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-[74px] z-40 px-4 md:bottom-6 ${className}`}
    >
      <button
        type="button"
        onClick={() => navigate('/checkout')}
        className="pointer-events-auto mx-auto flex w-full max-w-md cursor-pointer items-center justify-between gap-3 rounded-full bg-brand px-5 py-3.5 font-heading text-sm font-bold text-white shadow-warm-lg transition hover:bg-brand-strong active:scale-[0.99]"
      >
        <span>Proceed to Order →</span>
        <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold">
          {itemCount} item{itemCount === 1 ? '' : 's'} · {formatRupees(subtotal)}
        </span>
      </button>
    </div>
  );
}
