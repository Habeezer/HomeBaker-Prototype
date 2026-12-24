import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  addOutline,
  checkmarkOutline,
  locationOutline,
  shieldCheckmarkOutline,
  timeOutline,
} from 'ionicons/icons';
import { useCart } from '../context/CartContext';
import {
  formatLeadTime,
  formatRupees,
  READINESS_META,
  type Baker,
  type Product,
} from '../data/catalog';
import { formatKm } from '../lib/location';

interface ProductCardProps {
  product: Product;
  baker?: Baker;
  distanceKm?: number;
  onOpen: (productId: string) => void;
}

export default function ProductCard({ product, baker, distanceKm, onOpen }: ProductCardProps) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const readiness = READINESS_META[product.readiness];
  const cover = product.images[0];
  const hasRange = product.variants.length > 1;
  const minPrice = Math.min(...product.variants.map((variant) => variant.price), product.price);

  const handleAdd = (event: React.MouseEvent) => {
    event.stopPropagation();
    addItem(product.id, { qty: 1 });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(product.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(product.id);
        }
      }}
      className="card-warm group flex cursor-pointer flex-col overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-warm-lg"
      aria-label={`View ${product.name}`}
    >
      <div
        className={`relative grid h-36 place-items-center overflow-hidden bg-gradient-to-br ${product.tint} text-5xl`}
        aria-hidden="true"
      >
        {cover ? (
          <img
            src={cover}
            alt=""
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span>{product.emoji}</span>
        )}
        <span className={`pill absolute left-2.5 top-2.5 shadow-warm-sm ${readiness.pill}`}>
          {readiness.short}
        </span>
        {product.fragile && (
          <span className="pill absolute right-2.5 top-2.5 bg-berry-soft text-berry">Fragile</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-taupe">
          {baker ? (
            <Link
              to={`/baker/${baker.id}`}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex min-w-0 items-center gap-1 truncate hover:text-brand"
            >
              {baker.fssaiVerified && (
                <IonIcon
                  icon={shieldCheckmarkOutline}
                  className="shrink-0 text-[12px] text-sage"
                  aria-hidden="true"
                />
              )}
              <span className="truncate">{baker.name}</span>
            </Link>
          ) : (
            <span className="truncate">{product.vendor}</span>
          )}
          {typeof distanceKm === 'number' && (
            <span className="inline-flex shrink-0 items-center gap-1">
              <IonIcon icon={locationOutline} className="text-[12px]" aria-hidden="true" />
              {formatKm(distanceKm)}
            </span>
          )}
        </div>

        <h2 className="mt-1.5 font-heading text-base font-bold leading-snug text-cocoa">
          {product.name}
        </h2>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed muted">{product.description}</p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="pill bg-honey-soft text-honey">
            <IonIcon icon={timeOutline} className="text-[12px]" aria-hidden="true" />
            {formatLeadTime(product.leadTimeHours, product.readiness)}
          </span>
          <span className="pill bg-cream text-taupe">
            {product.dietary === 'eggless' ? 'Eggless' : 'Contains Egg'}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="font-heading text-lg font-extrabold text-cocoa">
            {hasRange && <span className="mr-1 text-[11px] font-semibold text-taupe">From</span>}
            {formatRupees(minPrice)}
          </span>
          <button
            type="button"
            onClick={handleAdd}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 font-heading text-xs font-bold transition active:scale-95 ${
              added ? 'bg-sage text-white' : 'bg-brand text-white hover:bg-brand-strong'
            }`}
            aria-label={`Add ${product.name} to cart`}
          >
            <IonIcon
              icon={added ? checkmarkOutline : addOutline}
              className="text-[15px]"
              aria-hidden="true"
            />
            {added ? 'Added' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
}
