import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  addOutline,
  cashOutline,
  checkmarkCircleOutline,
  checkmarkOutline,
  closeOutline,
  createOutline,
  eyeOutline,
  locationOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
  timeOutline,
  trashOutline,
  trendingUpOutline,
  warningOutline,
} from 'ionicons/icons';
import { PageHeading } from '../components/AppShell';
import ProductFormModal from '../components/ProductFormModal';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSellerRegistry } from '../context/SellerRegistryContext';
import {
  CATEGORY_LABEL,
  READINESS_META,
  formatLeadTime,
  formatRupees,
  type Product,
} from '../data/catalog';

const INCOMING = [
  {
    id: 'HB-2418',
    buyer: 'Sneha K.',
    items: 'Rose & Pistachio Tea Cake × 1',
    total: 649,
    lead: 'Needed in 24 hrs',
    city: 'Kasaragod',
  },
  {
    id: 'HB-2419',
    buyer: 'Rahul M.',
    items: 'Butter Jeera Cookies × 3',
    total: 780,
    lead: 'Needed in 8 hrs',
    city: 'Bekal',
  },
];

type DashboardTab = 'overview' | 'menu' | 'add';

export default function SellerDashboard() {
  const { user, vendorProfile, vendorOnboarded } = useAuth();
  const { productsByBaker, deleteProduct, getBaker } = useCatalog();
  const { getSeller } = useSellerRegistry();
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [decided, setDecided] = useState<Record<string, 'accepted' | 'declined'>>({});
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState('');
  const [certOpen, setCertOpen] = useState(false);

  const bakerId = vendorProfile?.bakerId ?? 'meera';
  const baker = getBaker(bakerId);
  const myProducts = productsByBaker(bakerId);
  const vendorName = vendorProfile?.storeName ?? baker?.name ?? user?.name ?? 'Your Kitchen';
  const city = vendorProfile?.locality ?? baker?.city ?? 'Kasaragod';

  /* -------------------------- Admin verification gate ------------------------ */
  const sellerRecord = getSeller(bakerId);
  const approvalStatus = sellerRecord?.status ?? vendorProfile?.accountStatus ?? 'pending_approval';
  const pendingApproval = approvalStatus === 'pending_approval';
  const rejected = approvalStatus === 'rejected';
  const approved = approvalStatus === 'approved';
  const certificateImage =
    vendorProfile?.fssaiCertificate || sellerRecord?.fssaiCertificate || '';
  const certificateName =
    vendorProfile?.fssaiCertificateName || sellerRecord?.fssaiCertificateName || '';
  const rejectionReason = sellerRecord?.rejectionReason || vendorProfile?.rejectionReason || '';

  const isProductLive = (product: Product) => approved && !product.pendingFssai;
  const liveProducts = myProducts.filter(isProductLive);
  const draftProducts = myProducts.filter((product) => !isProductLive(product));

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const stats = [
    {
      label: "Today's revenue",
      value: '₹4,820',
      hint: '3 direct UPI payments',
      icon: cashOutline,
      tint: 'bg-sage-soft text-sage',
    },
    {
      label: 'Awaiting confirmation',
      value: '2',
      hint: 'Confirm within 2 hrs',
      icon: timeOutline,
      tint: 'bg-honey-soft text-honey',
    },
    {
      label: 'Menu items live',
      value: String(liveProducts.length),
      hint: approved
        ? vendorOnboarded
          ? 'FSSAI verified · visible to buyers'
          : 'Finish verification to go live'
        : `${draftProducts.length} draft${draftProducts.length === 1 ? '' : 's'} · hidden until Admin approval`,
      icon: trendingUpOutline,
      tint: 'bg-brand-soft text-brand',
    },
    {
      label: 'Kitchen status',
      value: (vendorProfile?.open ?? true) ? 'Open' : 'Closed',
      hint: `${city} · ${bakerId}`,
      icon: locationOutline,
      tint: 'bg-cream text-cocoa',
    },
  ];

  const openAdd = () => {
    setEditingProduct(null);
    setFormOpen(false);
    setFormKey((value) => value + 1);
    setTab('add');
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setFormOpen(true);
  };

  const handleDelete = (product: Product) => {
    if (window.confirm(`Delete “${product.name}” from your menu? This cannot be undone.`)) {
      deleteProduct(product.id);
    }
  };

  const handleSaved = (saved: Product) => {
    setFormOpen(false);
    setEditingProduct(null);
    setFormKey((value) => value + 1);
    setTab('menu');
    setToast(
      pendingApproval
        ? `“${saved.name}” saved as Draft (Pending FSSAI). It goes live after Admin approval.`
        : `“${saved.name}” is live on your baker profile and the storefront.`,
    );
  };

  return (
    <div>
      <PageHeading
        title="Seller Central"
        subtitle={`Welcome back, ${vendorName}. Your kitchen at a glance.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill bg-honey-soft text-honey">
              <IonIcon icon={storefrontOutline} className="text-[13px]" aria-hidden="true" />
              Vendor account
            </span>
            <button type="button" onClick={openAdd} className="btn-primary px-4 py-2.5 text-xs">
              + Add New Product
            </button>
          </div>
        }
      />

      {/* Admin FSSAI verification banner */}
      {!approved && (
        <section
          className={`mb-4 rounded-2xl border px-4 py-4 ${
            rejected
              ? 'border-berry/30 bg-berry-soft/70'
              : 'border-honey/40 bg-honey-soft/70'
          }`}
          aria-live="polite"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <span
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${
                rejected ? 'bg-berry text-white' : 'bg-honey text-espresso'
              }`}
              aria-hidden="true"
            >
              <IonIcon
                icon={rejected ? warningOutline : shieldCheckmarkOutline}
                className="text-[22px]"
              />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-base font-extrabold text-cocoa">
                {rejected
                  ? 'FSSAI Verification Rejected'
                  : 'Pending Admin FSSAI Verification'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed muted">
                {rejected
                  ? 'Your certificate needs a correction. Update your kitchen profile and resubmit it for Admin review.'
                  : 'An Admin is reviewing your uploaded FSSAI certificate. You can prepare products now, but they stay as Draft (Pending FSSAI) and do not appear on the public storefront until you are approved.'}
              </p>
              {rejected && rejectionReason && (
                <p className="mt-2 rounded-xl border border-berry/20 bg-surface px-3 py-2 text-xs leading-relaxed text-berry">
                  <span className="font-semibold">Admin reason:</span> {rejectionReason}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  to="/vendor/onboarding"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-heading text-xs font-bold text-white transition ${
                    rejected ? 'bg-berry hover:brightness-95' : 'bg-honey text-espresso hover:brightness-105'
                  }`}
                >
                  <IonIcon icon={createOutline} className="text-[14px]" aria-hidden="true" />
                  {rejected ? 'Fix & Resubmit Certificate' : 'View Kitchen Profile'}
                </Link>
                <span className="pill bg-surface text-taupe">
                  Products: {draftProducts.length} draft · {liveProducts.length} live
                </span>
              </div>
            </div>

            {certificateImage && (
              <button
                type="button"
                onClick={() => setCertOpen(true)}
                className="group relative w-full shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface sm:w-40"
                aria-label="Open uploaded FSSAI certificate preview"
              >
                <img
                  src={certificateImage}
                  alt="Uploaded FSSAI certificate"
                  className="h-28 w-full object-contain transition group-hover:opacity-90"
                />
                <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1 text-[10px] font-semibold text-white">
                  <IonIcon icon={eyeOutline} className="text-[12px]" aria-hidden="true" />
                  Certificate
                </span>
              </button>
            )}
          </div>
        </section>
      )}

      {approved && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-sage/25 bg-sage-soft/70 px-4 py-3 text-xs font-semibold text-sage">
          <IonIcon icon={checkmarkCircleOutline} className="text-[17px]" aria-hidden="true" />
          FSSAI Verified · Admin approved. Published products go live on the storefront immediately.
        </div>
      )}

      {/* Tabs + quick links */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(['overview', 'menu', 'add'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            aria-pressed={tab === item}
            className={`cursor-pointer rounded-full border px-4 py-2 font-heading text-xs font-bold transition sm:text-sm ${
              tab === item
                ? 'border-brand bg-brand text-white shadow-warm'
                : 'border-line bg-surface text-taupe hover:border-brand/40 hover:text-cocoa'
            }`}
          >
            {item === 'overview'
              ? 'Overview'
              : item === 'menu'
                ? `Menu Manager (${myProducts.length})`
                : '+ Add Product'}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link to={`/baker/${bakerId}`} className="btn-ghost px-3.5 py-2 text-xs">
            <IonIcon icon={storefrontOutline} className="text-[15px]" aria-hidden="true" />
            View my storefront
          </Link>
          <Link to="/vendor/onboarding" className="btn-ghost px-3.5 py-2 text-xs">
            <IonIcon icon={createOutline} className="text-[15px]" aria-hidden="true" />
            Kitchen profile
          </Link>
        </div>
      </div>

      {tab === 'overview' && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <article key={stat.label} className="card-warm p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-taupe">{stat.label}</span>
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${stat.tint}`}>
                    <IonIcon icon={stat.icon} className="text-[18px]" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 font-heading text-2xl font-extrabold text-cocoa">{stat.value}</p>
                <p className="mt-0.5 text-[11px] text-taupe">{stat.hint}</p>
              </article>
            ))}
          </section>

          <section className="card-warm mt-5 overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5">
              <h2 className="font-heading text-base font-extrabold text-cocoa">Incoming orders</h2>
              <span className="pill bg-sage-soft text-sage">0% gateway fee</span>
            </div>
            <ul className="divide-y divide-line">
              {INCOMING.map((order) => {
                const decision = decided[order.id];
                return (
                  <li key={order.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-sm font-bold text-cocoa">
                          {order.id} · {order.buyer}
                        </p>
                        <p className="mt-0.5 text-sm muted">{order.items}</p>
                      </div>
                      <span className="font-heading text-base font-extrabold text-cocoa">
                        {formatRupees(order.total)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2">
                        <span className="pill bg-honey-soft text-honey">
                          <IonIcon icon={timeOutline} className="text-[12px]" aria-hidden="true" />
                          {order.lead}
                        </span>
                        <span className="pill bg-cream text-taupe">
                          <IonIcon
                            icon={locationOutline}
                            className="text-[12px]"
                            aria-hidden="true"
                          />
                          {order.city}
                        </span>
                      </div>

                      {decision ? (
                        <span
                          className={`pill ${
                            decision === 'accepted'
                              ? 'bg-sage-soft text-sage'
                              : 'bg-berry-soft text-berry'
                          }`}
                        >
                          <IonIcon
                            icon={decision === 'accepted' ? checkmarkOutline : closeOutline}
                            className="text-[12px]"
                            aria-hidden="true"
                          />
                          {decision === 'accepted' ? 'Accepted' : 'Declined'}
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDecided((prev) => ({ ...prev, [order.id]: 'declined' }))}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-berry/25 bg-surface px-3.5 py-2 font-heading text-xs font-bold text-berry transition hover:bg-berry-soft"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => setDecided((prev) => ({ ...prev, [order.id]: 'accepted' }))}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-brand px-3.5 py-2 font-heading text-xs font-bold text-white transition hover:bg-brand-strong"
                          >
                            <IonIcon icon={checkmarkOutline} className="text-[14px]" aria-hidden="true" />
                            Accept
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {tab === 'menu' && (
        <section className="card-warm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
            <div>
              <h2 className="font-heading text-base font-extrabold text-cocoa">Menu Manager</h2>
              <p className="mt-0.5 text-xs leading-relaxed muted">
                {approved
                  ? 'Published products appear right away on your baker profile and the customer storefront.'
                  : 'Items added while pending approval stay as Draft (Pending FSSAI) until an Admin approves your seller account.'}
              </p>
            </div>
            <button type="button" onClick={openAdd} className="btn-primary px-4 py-2.5 text-xs">
              <IonIcon icon={addOutline} className="text-[16px]" aria-hidden="true" />
              Add New Product
            </button>
          </div>

          {myProducts.length === 0 ? (
            <div className="p-8 text-center">
              <div
                className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cream text-3xl"
                aria-hidden="true"
              >
                🧁
              </div>
              <h3 className="mt-3 font-heading text-base font-extrabold text-cocoa">
                Your menu is empty
              </h3>
              <p className="mt-1 text-sm muted">
                Add your first cake, snack box or half-ready kit to go live on the storefront.
              </p>
              <button type="button" onClick={openAdd} className="btn-primary mt-4">
                <IonIcon icon={addOutline} className="text-[16px]" aria-hidden="true" />
                Add New Product
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {myProducts.map((product) => {
                const readiness = READINESS_META[product.readiness];
                const cover = product.images[0];
                const live = isProductLive(product);
                return (
                  <li
                    key={product.id}
                    className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <div
                      className={`grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br ${product.tint} text-2xl`}
                      aria-hidden="true"
                    >
                      {cover ? (
                        <img src={cover} alt="" className="h-full w-full object-cover" />
                      ) : (
                        product.emoji
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-sm font-bold text-cocoa">
                        {product.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs muted">
                        {CATEGORY_LABEL[product.category]} · From {formatRupees(product.price)} ·{' '}
                        {formatLeadTime(product.leadTimeHours, product.readiness)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span
                          className={`pill ${
                            live ? 'bg-sage-soft text-sage' : 'bg-honey-soft text-honey'
                          }`}
                        >
                          {live ? 'Live' : 'Draft · Pending FSSAI'}
                        </span>
                        <span className={`pill ${readiness.pill}`}>{readiness.short}</span>
                        <span className="pill bg-cream text-taupe">
                          {product.variants.map((variant) => variant.label).join(' · ')}
                        </span>
                        {product.customizationAvailable && (
                          <span className="pill bg-brand-soft text-brand">Customizable</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(product)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 font-heading text-xs font-bold text-cocoa transition hover:border-brand/40 hover:text-brand"
                        aria-label={`Edit ${product.name}`}
                      >
                        <IonIcon icon={createOutline} className="text-[15px]" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(product)}
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-line bg-surface text-taupe transition hover:border-berry/30 hover:bg-berry-soft hover:text-berry"
                        aria-label={`Delete ${product.name}`}
                      >
                        <IonIcon icon={trashOutline} className="text-[16px]" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'add' && (
        <div className="space-y-3">
          <div
            className={`rounded-2xl border px-4 py-3.5 ${
              pendingApproval || rejected
                ? 'border-honey/35 bg-honey-soft/60'
                : 'border-brand/25 bg-brand-soft/50'
            }`}
          >
            <p className="font-heading text-sm font-extrabold text-cocoa">
              Add Product · Product Publisher
            </p>
            <p className="mt-1 text-xs leading-relaxed muted">
              {pendingApproval || rejected
                ? 'Preview mode: your product is saved as “Draft · Pending FSSAI” and is hidden from buyers until an Admin approves your seller account. After approval it goes live automatically.'
                : 'Approved seller: “Publish Product” saves all photos and metadata, resets the form, and shows the new item on your Menu, baker profile page and storefront immediately.'}
            </p>
          </div>
          <ProductFormModal
            key={`inline-new-${formKey}`}
            product={null}
            bakerId={bakerId}
            vendorName={vendorName}
            city={city}
            pendingApproval={!approved}
            inline
            onClose={() => setTab('menu')}
            onSaved={handleSaved}
          />
        </div>
      )}

      {formOpen && (
        <ProductFormModal
          key={editingProduct?.id ?? `new-product-${formKey}`}
          product={editingProduct}
          bakerId={bakerId}
          vendorName={vendorName}
          city={city}
          pendingApproval={!approved}
          onClose={() => {
            setFormOpen(false);
            setEditingProduct(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {/* Certificate preview lightbox */}
      {certOpen && certificateImage && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Uploaded FSSAI certificate preview"
          onClick={() => setCertOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl rounded-2xl border border-line bg-surface p-3 shadow-warm-lg sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setCertOpen(false)}
              aria-label="Close certificate preview"
              className="absolute right-3 top-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-line bg-surface text-cocoa transition hover:text-brand"
            >
              <IonIcon icon={closeOutline} className="text-[20px]" aria-hidden="true" />
            </button>
            <h3 className="mb-3 pr-10 font-heading text-base font-extrabold text-cocoa">
              Uploaded FSSAI Certificate
            </h3>
            <div className="max-h-[75dvh] overflow-auto rounded-xl bg-canvas p-2">
              <img
                src={certificateImage}
                alt="Uploaded FSSAI certificate full size"
                className="mx-auto h-auto w-full max-w-full object-contain"
              />
            </div>
            {certificateName && (
              <p className="mt-2 truncate text-xs text-taupe">{certificateName}</p>
            )}
          </div>
        </div>
      )}

      {/* Toast confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 bottom-24 z-[75] flex justify-center px-4 md:bottom-8"
        >
          <div className="flex max-w-md items-center gap-2.5 rounded-2xl border border-sage/30 bg-espresso px-4 py-3 text-sm font-semibold text-white shadow-warm-lg">
            <IonIcon
              icon={checkmarkCircleOutline}
              className="shrink-0 text-[19px] text-[#69d3a5]"
              aria-hidden="true"
            />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
