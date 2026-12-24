import { Link, useNavigate } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  addOutline,
  arrowForwardOutline,
  removeOutline,
  shieldCheckmarkOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { PageHeading } from '../components/AppShell';
import StickyProceedButton from '../components/StickyProceedButton';
import { useCart } from '../context/CartContext';
import { READINESS_META, formatLeadTime, formatRupees } from '../data/catalog';

export default function CartPage() {
  const { items, itemCount, subtotal, setQty, removeItem } = useCart();
  const navigate = useNavigate();

  const goToCheckout = () => {
    if (items.length > 0) navigate('/checkout');
  };

  return (
    <div>
      <PageHeading
        title="Your Cart"
        subtitle="Review your bakes before sending the order to the baker."
        action={
          itemCount > 0 ? (
            <span className="pill bg-brand-soft text-brand">
              {itemCount} item{itemCount === 1 ? '' : 's'}
            </span>
          ) : null
        }
      />

      {items.length === 0 ? (
        <div className="card-warm mx-auto max-w-md p-8 text-center">
          <div
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-cream text-4xl"
            aria-hidden="true"
          >
            🧺
          </div>
          <h2 className="mt-4 font-heading text-xl font-extrabold text-cocoa">Your cart is empty</h2>
          <p className="mt-1.5 text-sm leading-relaxed muted">
            Fresh cakes, cookies and local snacks are waiting in the marketplace.
          </p>
          <Link to="/home" className="btn-primary mt-5 w-full">
            Browse local bakes
            <IonIcon icon={arrowForwardOutline} className="text-[16px]" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
          <div className="space-y-3">
            {items.map((item) => {
              const readiness = READINESS_META[item.product.readiness];
              const cover = item.product.images[0];
              return (
                <article key={item.key} className="card-warm flex gap-3 p-3 sm:gap-4 sm:p-4">
                  <div
                    className={`grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br ${item.product.tint} text-3xl sm:h-24 sm:w-24 sm:text-4xl`}
                    aria-hidden="true"
                  >
                    {cover ? (
                      <img src={cover} alt="" className="h-full w-full object-cover" />
                    ) : (
                      item.product.emoji
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate font-heading text-sm font-bold text-cocoa sm:text-base">
                          {item.product.name}
                        </h2>
                        <p className="mt-0.5 truncate text-xs muted">
                          {item.baker ? (
                            <Link
                              to={`/baker/${item.baker.id}`}
                              className="hover:text-brand hover:underline"
                            >
                              {item.baker.name}
                            </Link>
                          ) : (
                            item.product.vendor
                          )}{' '}
                          · {item.variant} · {formatRupees(item.unitPrice)} each
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-taupe transition hover:bg-berry-soft hover:text-berry"
                        aria-label={`Remove ${item.product.name}`}
                      >
                        <IonIcon icon={trashOutline} className="text-[17px]" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className={`pill ${readiness.pill}`}>{readiness.short}</span>
                      <span className="pill bg-honey-soft text-honey">
                        <IonIcon icon={timeOutline} className="text-[12px]" aria-hidden="true" />
                        {formatLeadTime(item.product.leadTimeHours, item.product.readiness)}
                      </span>
                      {item.product.fragile && (
                        <span className="pill bg-berry-soft text-berry">
                          Fragile · 4-wheeler only
                        </span>
                      )}
                    </div>

                    {item.message && (
                      <p className="mt-2 rounded-xl bg-canvas px-2.5 py-1.5 text-[11px] leading-relaxed text-cocoa">
                        <span className="font-semibold text-taupe">Message:</span> {item.message}
                      </p>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
                      <div className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas p-1">
                        <button
                          type="button"
                          onClick={() => setQty(item.key, item.qty - 1)}
                          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-surface text-cocoa shadow-warm-sm transition hover:text-brand"
                          aria-label={`Decrease quantity of ${item.product.name}`}
                        >
                          <IonIcon icon={removeOutline} className="text-[16px]" aria-hidden="true" />
                        </button>
                        <span className="w-6 text-center font-heading text-sm font-bold text-cocoa">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(item.key, item.qty + 1)}
                          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-surface text-cocoa shadow-warm-sm transition hover:text-brand"
                          aria-label={`Increase quantity of ${item.product.name}`}
                        >
                          <IonIcon icon={addOutline} className="text-[16px]" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="font-heading text-base font-extrabold text-cocoa">
                        {formatRupees(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="card-warm p-5 lg:sticky lg:top-24">
            <h2 className="font-heading text-base font-extrabold text-cocoa">Order Summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="muted">
                  Subtotal ({itemCount} item{itemCount === 1 ? '' : 's'})
                </dt>
                <dd className="font-semibold text-cocoa">{formatRupees(subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="muted">Delivery fee</dt>
                <dd className="text-xs font-semibold text-taupe">Calculated at checkout</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="muted">Gateway fee</dt>
                <dd className="pill bg-sage-soft text-sage">0%</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="muted">Payment</dt>
                <dd className="font-semibold text-cocoa">COD or Direct UPI</dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <span className="font-heading text-sm font-bold text-cocoa">Items total</span>
              <span className="font-heading text-xl font-extrabold text-cocoa">
                {formatRupees(subtotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={goToCheckout}
              className="btn-primary mt-4 hidden w-full md:inline-flex"
            >
              Proceed to Order →
            </button>

            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed muted">
              <IonIcon
                icon={shieldCheckmarkOutline}
                className="mt-0.5 shrink-0 text-[14px] text-sage"
                aria-hidden="true"
              />
              You pay the baker directly. Lead time starts once the baker confirms your order.
            </p>
          </aside>
        </div>
      )}

      {/* Mobile: sticky Proceed to Order button above the tab bar */}
      <StickyProceedButton className="md:hidden" />
    </div>
  );
}
