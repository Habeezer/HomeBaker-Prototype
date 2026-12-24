import { Link } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  arrowForwardOutline,
  checkmarkCircleOutline,
  flameOutline,
  locationOutline,
  receiptOutline,
  timeOutline,
  walletOutline,
} from 'ionicons/icons';
import { PageHeading } from '../components/AppShell';
import LiveOrderTracker from '../components/LiveOrderTracker';
import StickyProceedButton from '../components/StickyProceedButton';
import { useCart, type OrderStatus, type PlacedOrder } from '../context/CartContext';
import { SAMPLE_ORDERS, formatRupees } from '../data/catalog';

const STATUS_STYLE: Record<OrderStatus, { label: string; className: string; icon: string }> = {
  'confirmed-cod': {
    label: 'Confirmed (COD)',
    className: 'bg-sage-soft text-sage',
    icon: walletOutline,
  },
  'upi-review': {
    label: 'Confirmed (UPI) · verifying UTR',
    className: 'bg-honey-soft text-honey',
    icon: timeOutline,
  },
  baking: {
    label: 'Baking · In the oven',
    className: 'bg-honey-soft text-honey',
    icon: flameOutline,
  },
  delivered: {
    label: 'Delivered',
    className: 'bg-sage-soft text-sage',
    icon: checkmarkCircleOutline,
  },
};

export default function OrdersPage() {
  const { orders } = useCart();
  const allOrders: PlacedOrder[] = [...orders, ...(SAMPLE_ORDERS as PlacedOrder[])];
  const trackedOrder =
    allOrders.find((order) => order.status !== 'delivered') ?? allOrders[0];

  return (
    <div>
      <PageHeading
        title="My Orders"
        subtitle="Track every bake from the kitchen to your door."
      />

      {trackedOrder && <LiveOrderTracker order={trackedOrder} />}

      <div className="space-y-4">
        {allOrders.map((order) => {
          const status = STATUS_STYLE[order.status] ?? STATUS_STYLE.baking;
          return (
            <article key={order.id} className="card-warm overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand">
                    <IonIcon icon={receiptOutline} className="text-[18px]" aria-hidden="true" />
                  </span>
                  <div className="leading-tight">
                    <p className="font-heading text-sm font-bold text-cocoa">Order {order.id}</p>
                    <p className="text-[11px] text-taupe">Placed on {order.placedOn}</p>
                  </div>
                </div>
                <span className={`pill ${status.className}`}>
                  <IonIcon icon={status.icon} className="text-[12px]" aria-hidden="true" />
                  {status.label}
                </span>
              </div>

              <div className="px-4 py-4 sm:px-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-taupe">
                  {order.vendor}
                </p>
                <ul className="mt-2 space-y-2">
                  {order.items.map((item, index) => (
                    <li key={`${order.id}-${item.name}-${index}`}>
                      <div className="flex items-start justify-between gap-3 text-sm">
                        <span className="text-cocoa">
                          {item.name}
                          {item.variant && (
                            <span className="ml-1 text-[11px] font-medium text-taupe">
                              ({item.variant})
                            </span>
                          )}{' '}
                          <span className="text-taupe">× {item.qty}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-cocoa">
                          {formatRupees(item.price * item.qty)}
                        </span>
                      </div>
                      {item.message && (
                        <p className="mt-1 rounded-lg bg-canvas px-2.5 py-1 text-[11px] leading-relaxed text-cocoa">
                          <span className="font-semibold text-taupe">Message:</span> {item.message}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>

                {order.address && (
                  <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-taupe">
                    <IonIcon
                      icon={locationOutline}
                      className="mt-0.5 shrink-0 text-[13px]"
                      aria-hidden="true"
                    />
                    Delivering to {order.address}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pill bg-cream text-taupe">{order.payMode}</span>
                    <span className="pill bg-brand-soft text-brand">
                      {order.slot ?? order.leadTime}
                    </span>
                    {typeof order.distanceKm === 'number' && (
                      <span className="pill bg-sage-soft text-sage">
                        {order.distanceKm.toFixed(1)} km from kitchen
                      </span>
                    )}
                    {order.utr && (
                      <span className="pill bg-honey-soft text-honey">UTR {order.utr}</span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="font-heading text-base font-extrabold text-cocoa">
                      {formatRupees(order.total)}
                    </span>
                    {typeof order.deliveryFee === 'number' && order.deliveryFee > 0 && (
                      <p className="text-[10px] text-taupe">
                        {formatRupees(order.subtotal ?? order.total - order.deliveryFee)} items +{' '}
                        {formatRupees(order.deliveryFee)} delivery
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-6 text-center">
        <Link to="/home" className="btn-ghost">
          Order something else
          <IonIcon icon={arrowForwardOutline} className="text-[16px]" aria-hidden="true" />
        </Link>
      </div>

      {/* Sticky "Proceed to Order →" whenever items are waiting in the cart */}
      <StickyProceedButton />
    </div>
  );
}
