import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  addOutline,
  alertCircleOutline,
  arrowForwardOutline,
  chevronBackOutline,
  chevronForwardOutline,
  closeOutline,
  createOutline,
  removeOutline,
  restaurantOutline,
  shieldCheckmarkOutline,
  snowOutline,
  sparklesOutline,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import {
  formatLeadTime,
  formatRupees,
  READINESS_META,
  type Product,
} from '../data/catalog';

interface ProductDetailModalProps {
  productId: string;
  onClose: () => void;
}

export default function ProductDetailModal({ productId, onClose }: ProductDetailModalProps) {
  const { getProduct, getBaker } = useCatalog();
  const product = getProduct(productId);
  if (!product) return null;
  // key on the inner component resets local state when the product changes.
  return <ProductDetailContent key={product.id} product={product} baker={getBaker(product.bakerId)} onClose={onClose} />;
}

function ProductDetailContent({
  product,
  baker,
  onClose,
}: {
  product: Product;
  baker: ReturnType<ReturnType<typeof useCatalog>['getBaker']>;
  onClose: () => void;
}) {
  const { addToCart } = useCart();
  const [imageIndex, setImageIndex] = useState(0);
  const [variantLabel, setVariantLabel] = useState(
    product.variants[0]?.label ?? 'Standard',
  );
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState('');
  const [flavor, setFlavor] = useState('');
  const [design, setDesign] = useState('');
  const [added, setAdded] = useState(false);

  const readiness = READINESS_META[product.readiness];
  const slides = product.images;
  const activeImage = slides[imageIndex] ?? null;
  const selectedVariant =
    product.variants.find((variant) => variant.label === variantLabel) ??
    product.variants[0] ?? { label: 'Standard', price: product.price };

  const outOfStock = selectedVariant.inStock === false;

  const handleAdd = () => {
    if (outOfStock) return;
    addToCart(product.id, {
      variant: selectedVariant.label,
      unitPrice: selectedVariant.price,
      qty,
      message: product.customizationAvailable ? message : '',
      flavor: product.customizationAvailable ? flavor : '',
      design: product.customizationAvailable ? design : '',
    });
    setAdded(true);
  };

  const showPrev = () => setImageIndex((index) => (index - 1 + slides.length) % slides.length);
  const showNext = () => setImageIndex((index) => (index + 1) % slides.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="relative my-0 w-full max-w-3xl overflow-hidden rounded-t-3xl border border-line bg-surface shadow-warm-lg sm:my-6 sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-line bg-surface/95 text-cocoa shadow-warm transition hover:text-brand"
          aria-label="Close product details"
        >
          <IonIcon icon={closeOutline} className="text-[20px]" aria-hidden="true" />
        </button>

        {/* Image gallery */}
        <div className={`relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br ${product.tint}`}>
          {activeImage ? (
            <img
              src={activeImage}
              alt={`${product.name} photo ${imageIndex + 1}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-7xl" aria-hidden="true">
              {product.emoji}
            </div>
          )}

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={showPrev}
                className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-surface/90 text-cocoa shadow-warm transition hover:text-brand"
                aria-label="Previous photo"
              >
                <IonIcon icon={chevronBackOutline} className="text-[18px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={showNext}
                className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-surface/90 text-cocoa shadow-warm transition hover:text-brand"
                aria-label="Next photo"
              >
                <IonIcon icon={chevronForwardOutline} className="text-[18px]" aria-hidden="true" />
              </button>
              <span className="pill absolute bottom-3 right-3 bg-black/55 text-white">
                {imageIndex + 1} / {slides.length}
              </span>
            </>
          )}
        </div>

        {slides.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-b border-line px-4 py-3 sm:px-6">
            {slides.map((slide, index) => (
              <button
                key={`${slide.slice(-16)}-${index}`}
                type="button"
                onClick={() => setImageIndex(index)}
                className={`h-14 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                  index === imageIndex ? 'border-brand' : 'border-line opacity-70 hover:opacity-100'
                }`}
                aria-label={`Show photo ${index + 1}`}
              >
                <img src={slide} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[65dvh] overflow-y-auto px-4 pb-6 pt-5 sm:max-h-[70dvh] sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`pill ${readiness.pill}`}>{readiness.label}</span>
            <span className="pill bg-cream text-taupe">
              {product.dietary === 'eggless' ? 'Eggless' : 'Contains Egg'}
            </span>
            {product.fragile && (
              <span className="pill bg-berry-soft text-berry">Fragile · packed with extra care</span>
            )}
            {product.pendingFssai && (
              <span className="pill bg-honey-soft text-honey">Draft · Pending FSSAI</span>
            )}
            {product.reviewCount > 0 && (
              <span className="pill bg-honey-soft text-honey">
                ★ {product.rating.toFixed(1)} · {product.reviewCount} reviews
              </span>
            )}
          </div>

          <h2 className="mt-3 pr-10 font-heading text-2xl font-extrabold leading-tight text-cocoa">
            {product.name}
          </h2>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
            {baker && (
              <Link
                to={`/baker/${baker.id}`}
                className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
              >
                <IonIcon icon={storefrontOutline} className="text-[15px]" aria-hidden="true" />
                {baker.name}
              </Link>
            )}
            {baker?.fssaiVerified && (
              <span className="pill bg-sage-soft text-sage">
                <IonIcon icon={shieldCheckmarkOutline} className="text-[12px]" aria-hidden="true" />
                FSSAI Verified
              </span>
            )}
          </div>

          <p className="mt-3 text-sm leading-relaxed muted">{product.description}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="pill bg-honey-soft text-honey">
              <IonIcon icon={timeOutline} className="text-[13px]" aria-hidden="true" />
              Preparation time: {formatLeadTime(product.leadTimeHours, product.readiness)}
            </span>
            {product.customizationAvailable ? (
              <span className="pill bg-sage-soft text-sage">Customization available</span>
            ) : (
              <span className="pill bg-cream text-taupe">Fixed recipe · No customization</span>
            )}
          </div>

          {/* Premium ingredients */}
          {product.ingredients.length > 0 && (
            <section className="mt-5 rounded-2xl border border-brand/20 bg-brand-soft/70 p-4">
              <h3 className="flex items-center gap-1.5 font-heading text-sm font-extrabold text-cocoa">
                <IonIcon icon={sparklesOutline} className="text-[16px] text-brand" aria-hidden="true" />
                Premium Ingredients
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.ingredients.map((ingredient) => (
                  <span
                    key={ingredient}
                    className="pill border border-brand/25 bg-surface px-3 py-1.5 text-xs text-cocoa"
                  >
                    {ingredient}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Variants + price */}
          <section className="mt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-sm font-extrabold text-cocoa">
                Choose weight / volume
              </h3>
              <span className="font-heading text-xl font-extrabold text-cocoa">
                {formatRupees(selectedVariant.price)}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {product.variants.map((variant) => {
                const active = variant.label === selectedVariant.label;
                const available = variant.inStock !== false;
                return (
                  <button
                    key={variant.label}
                    type="button"
                    onClick={() => setVariantLabel(variant.label)}
                    disabled={!available}
                    className={`rounded-full border px-4 py-2 font-heading text-xs font-bold transition ${
                      active
                        ? 'border-brand bg-brand text-white shadow-warm-sm'
                        : 'border-line bg-surface text-cocoa hover:border-brand/40'
                    } ${available ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
                    aria-pressed={active}
                  >
                    {variant.label} · {available ? formatRupees(variant.price) : 'Out of stock'}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Customization */}
          <section className="mt-5 rounded-2xl border border-line bg-canvas p-4">
            <h3 className="flex items-center gap-1.5 font-heading text-sm font-extrabold text-cocoa">
              <IonIcon icon={createOutline} className="text-[16px] text-brand" aria-hidden="true" />
              Customization
            </h3>
            {product.customizationAvailable ? (
              <>
                <p className="mt-1 text-xs leading-relaxed muted">
                  {product.customizationNote ||
                    'Add your message and design notes. The baker will confirm before starting.'}
                </p>
                <div className="mt-3 space-y-3">
                  <label className="block">
                    <span className="field-label">Custom message on cake / box</span>
                    <input
                      type="text"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      maxLength={80}
                      placeholder="e.g. Happy Birthday, Amma!"
                      className="field"
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="field-label">Flavour / icing notes</span>
                      <input
                        type="text"
                        value={flavor}
                        onChange={(event) => setFlavor(event.target.value)}
                        placeholder="e.g. Less sugar, vanilla buttercream"
                        className="field"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">Reference design note</span>
                      <input
                        type="text"
                        value={design}
                        onChange={(event) => setDesign(event.target.value)}
                        placeholder="e.g. Pastel floral theme, share photo on WhatsApp"
                        className="field"
                      />
                    </label>
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-1 text-xs leading-relaxed muted">
                This item is made from a fixed recipe. Custom messages and design changes are not
                available for this product.
              </p>
            )}
          </section>

          {/* Allergen + storage accordions */}
          <div className="mt-4 space-y-2.5">
            <details open className="rounded-2xl border border-line bg-surface px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-heading text-sm font-extrabold text-cocoa">
                <span className="inline-flex items-center gap-1.5">
                  <IonIcon icon={alertCircleOutline} className="text-[17px] text-berry" aria-hidden="true" />
                  Allergen Alerts
                </span>
                <span className="text-[11px] font-semibold text-taupe">
                  {product.allergens.length > 0 ? `${product.allergens.length} listed` : 'None listed'}
                </span>
              </summary>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.allergens.length > 0 ? (
                  product.allergens.map((allergen) => (
                    <span key={allergen} className="pill bg-berry-soft px-2.5 py-1 text-xs text-berry">
                      {allergen}
                    </span>
                  ))
                ) : (
                  <p className="text-xs muted">No major allergens listed for this item.</p>
                )}
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed muted">
                Made in a home kitchen that also handles dairy, nuts, gluten and eggs. Ask the baker
                before ordering if you have a severe allergy.
              </p>
            </details>

            <details open className="rounded-2xl border border-line bg-surface px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-heading text-sm font-extrabold text-cocoa">
                <span className="inline-flex items-center gap-1.5">
                  <IonIcon icon={snowOutline} className="text-[17px] text-sage" aria-hidden="true" />
                  Shelf Life &amp; Storage
                </span>
                <span className="text-[11px] font-semibold text-taupe">Tap to toggle</span>
              </summary>
              <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-cocoa">
                <IonIcon
                  icon={restaurantOutline}
                  className="mt-0.5 shrink-0 text-[14px] text-taupe"
                  aria-hidden="true"
                />
                {product.shelfLife}
              </p>
            </details>
          </div>

          {/* Quantity + add */}
          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center">
            <div className="inline-flex items-center justify-between gap-2 rounded-full border border-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => setQty((value) => Math.max(1, value - 1))}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-surface text-cocoa shadow-warm-sm transition hover:text-brand"
                aria-label="Decrease quantity"
              >
                <IonIcon icon={removeOutline} className="text-[17px]" aria-hidden="true" />
              </button>
              <span className="w-8 text-center font-heading text-base font-bold text-cocoa">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((value) => Math.min(20, value + 1))}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-surface text-cocoa shadow-warm-sm transition hover:text-brand"
                aria-label="Increase quantity"
              >
                <IonIcon icon={addOutline} className="text-[17px]" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock}
              className="btn-primary flex-1"
            >
              <IonIcon icon={addOutline} className="text-[18px]" aria-hidden="true" />
              {outOfStock
                ? 'Out of Stock'
                : `Add to Cart · ${formatRupees(selectedVariant.price * qty)}`}
            </button>
          </div>

          {added && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sage/25 bg-sage-soft px-4 py-3 text-sm text-sage">
              <span className="font-semibold">Added {qty} × {product.name} to your cart.</span>
              <Link
                to="/cart"
                onClick={onClose}
                className="inline-flex items-center gap-1 font-heading text-xs font-bold text-sage underline-offset-4 hover:underline"
              >
                View Cart
                <IonIcon icon={arrowForwardOutline} className="text-[14px]" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
