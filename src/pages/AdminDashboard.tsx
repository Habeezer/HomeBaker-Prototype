import { useMemo, useState } from 'react';
import { IonIcon } from '@ionic/react';
import {
  checkmarkOutline,
  closeOutline,
  documentTextOutline,
  eyeOutline,
  mailOutline,
  peopleOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
  timeOutline,
  walletOutline,
} from 'ionicons/icons';
import { PageHeading } from '../components/AppShell';
import { useCatalog } from '../context/CatalogContext';
import { useSellerRegistry } from '../context/SellerRegistryContext';
import { formatRupees } from '../data/catalog';
import type { SellerRecord } from '../lib/sellers';
import { SELLER_STATUS_LABEL } from '../lib/sellers';

const CITY_ROLLOUT = [
  { city: 'Pune', vendors: 14, state: 'Live', tone: 'bg-sage-soft text-sage' },
  { city: 'Mumbai', vendors: 11, state: 'Live', tone: 'bg-sage-soft text-sage' },
  { city: 'Bengaluru', vendors: 9, state: 'Pilot', tone: 'bg-honey-soft text-honey' },
  { city: 'Delhi NCR', vendors: 0, state: 'Locked', tone: 'bg-berry-soft text-berry' },
];

type AdminTab = 'overview' | 'approvals';

function formatSubmitted(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function SellerAddressLines({ seller }: { seller: SellerRecord }) {
  return (
    <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs leading-relaxed text-taupe sm:grid-cols-2">
      <div>
        <dt className="inline font-semibold text-cocoa">House / Flat: </dt>
        <dd className="inline">{seller.address.house || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">Street / Locality: </dt>
        <dd className="inline">{seller.address.street || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">Near Landmark: </dt>
        <dd className="inline">{seller.address.landmark || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">Post Office: </dt>
        <dd className="inline">{seller.address.postOffice || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">City / District: </dt>
        <dd className="inline">{seller.address.city || '—'}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-cocoa">PIN Code: </dt>
        <dd className="inline">{seller.address.pincode || '—'}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="inline font-semibold text-cocoa">Map pin: </dt>
        <dd className="inline">
          {seller.lat.toFixed(5)}, {seller.lng.toFixed(5)}
        </dd>
      </div>
    </dl>
  );
}

export default function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const { approveSeller, rejectSeller, sellers } = useSellerRegistry();
  const { products, bakers, getBaker, upsertBaker, approveProductsByBaker } = useCatalog();

  const [previewSeller, setPreviewSeller] = useState<SellerRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SellerRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [notice, setNotice] = useState('');

  const pendingSellers = useMemo(
    () => sellers.filter((seller) => seller.status === 'pending_approval'),
    [sellers],
  );
  const reviewedSellers = useMemo(
    () => sellers.filter((seller) => seller.status !== 'pending_approval'),
    [sellers],
  );

  const stats = [
    {
      label: 'Active vendors',
      value: String(bakers.length),
      hint: `${pendingSellers.length} pending FSSAI review`,
      icon: storefrontOutline,
      tint: 'bg-brand-soft text-brand',
    },
    {
      label: 'Pending sellers',
      value: String(pendingSellers.length),
      hint: 'Blocked from going live until approved',
      icon: timeOutline,
      tint: 'bg-honey-soft text-honey',
    },
    {
      label: 'Products in catalog',
      value: String(products.length),
      hint: `${products.filter((product) => product.pendingFssai).length} drafts waiting for approval`,
      icon: peopleOutline,
      tint: 'bg-sage-soft text-sage',
    },
    {
      label: 'GMV this week',
      value: formatRupees(186000),
      hint: '0% gateway fees kept by bakers',
      icon: walletOutline,
      tint: 'bg-cream text-cocoa',
    },
  ];

  const handleApprove = (seller: SellerRecord) => {
    approveSeller(seller.bakerId);
    const baker = getBaker(seller.bakerId);
    if (baker) {
      upsertBaker({ ...baker, fssaiVerified: true });
    }
    approveProductsByBaker(seller.bakerId);
    setNotice(`${seller.storeName} approved. Their FSSAI is verified and draft products are now live.`);
  };

  const openReject = (seller: SellerRecord) => {
    setRejectTarget(seller);
    setRejectReason('');
    setRejectError('');
  };

  const confirmReject = () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (reason.length < 4) {
      setRejectError('Add a short reason so the seller can correct the certificate.');
      return;
    }
    rejectSeller(rejectTarget.bakerId, reason);
    const baker = getBaker(rejectTarget.bakerId);
    if (baker) {
      upsertBaker({ ...baker, fssaiVerified: false });
    }
    setNotice(`${rejectTarget.storeName} rejected. The reason is shown on their dashboard.`);
    setRejectTarget(null);
    setRejectReason('');
    setRejectError('');
  };

  const renderSellerCard = (seller: SellerRecord) => {
    const pending = seller.status === 'pending_approval';
    return (
      <article key={seller.bakerId} className="card-warm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="truncate font-heading text-base font-extrabold text-cocoa">
              {seller.storeName}
            </p>
            <p className="text-xs muted">{seller.ownerName}</p>
          </div>
          <span
            className={`pill ${
              seller.status === 'approved'
                ? 'bg-sage-soft text-sage'
                : seller.status === 'rejected'
                  ? 'bg-berry-soft text-berry'
                  : 'bg-honey-soft text-honey'
            }`}
          >
            {SELLER_STATUS_LABEL[seller.status]}
          </span>
        </div>

        <div className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-3">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-canvas px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
                  Google email
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 break-all font-semibold text-cocoa">
                  <IonIcon icon={mailOutline} className="shrink-0 text-[13px] text-brand" aria-hidden="true" />
                  {seller.email || 'Not provided'}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-canvas px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
                  Phone number
                </p>
                <p className="mt-0.5 font-semibold text-cocoa">+91 {seller.phone || 'Not provided'}</p>
              </div>
              <div className="rounded-xl border border-line bg-canvas px-3 py-2 sm:col-span-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
                  14-digit FSSAI number
                </p>
                <p className="mt-0.5 font-heading text-sm font-extrabold tracking-wider text-cocoa">
                  {seller.fssai}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-canvas px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
                Permanent kitchen address
              </p>
              <SellerAddressLines seller={seller} />
            </div>

            <p className="text-[11px] text-taupe">
              Submitted {formatSubmitted(seller.submittedAt)}
              {seller.reviewedAt ? ` · Reviewed ${formatSubmitted(seller.reviewedAt)}` : ''}
            </p>
            {seller.rejectionReason && (
              <p className="rounded-xl border border-berry/20 bg-berry-soft px-3 py-2 text-xs leading-relaxed text-berry">
                <span className="font-semibold">Rejection reason:</span> {seller.rejectionReason}
              </p>
            )}
          </div>

          {/* Certificate image */}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
              Uploaded FSSAI certificate
            </p>
            {seller.fssaiCertificate ? (
              <button
                type="button"
                onClick={() => setPreviewSeller(seller)}
                className="group relative mt-1.5 block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-line bg-canvas"
                aria-label={`Open full-size FSSAI certificate for ${seller.storeName}`}
              >
                <img
                  src={seller.fssaiCertificate}
                  alt={`FSSAI certificate uploaded by ${seller.storeName}`}
                  className="h-52 w-full object-contain transition group-hover:opacity-90"
                />
                <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-semibold text-white">
                  <IonIcon icon={eyeOutline} className="text-[12px]" aria-hidden="true" />
                  Click to view full size
                </span>
              </button>
            ) : (
              <p className="mt-1.5 rounded-xl border border-berry/20 bg-berry-soft px-3 py-2 text-xs text-berry">
                No certificate image uploaded.
              </p>
            )}
            {seller.fssaiCertificateName && (
              <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] text-taupe">
                <IonIcon icon={documentTextOutline} className="text-[13px]" aria-hidden="true" />
                {seller.fssaiCertificateName}
              </p>
            )}
          </div>
        </div>

        {pending && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas/60 px-4 py-3 sm:px-5">
            <button
              type="button"
              onClick={() => openReject(seller)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#C83E3B] px-4 py-2.5 font-heading text-xs font-bold text-white transition hover:brightness-95 active:scale-[0.98]"
            >
              <IonIcon icon={closeOutline} className="text-[15px]" aria-hidden="true" />
              Reject with Reason
            </button>
            <button
              type="button"
              onClick={() => handleApprove(seller)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2E7D5B] px-4 py-2.5 font-heading text-xs font-bold text-white transition hover:brightness-95 active:scale-[0.98]"
            >
              <IonIcon icon={checkmarkOutline} className="text-[15px]" aria-hidden="true" />
              Approve Seller
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <div>
      <PageHeading
        title="Admin Command Center"
        subtitle="Marketplace health, FSSAI verification and city rollout."
        action={
          <span className="pill bg-espresso text-white">
            <IonIcon icon={shieldCheckmarkOutline} className="text-[13px]" aria-hidden="true" />
            Admin account
          </span>
        }
      />

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(['overview', 'approvals'] as const).map((item) => (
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
              : `Vendor FSSAI Approvals (${pendingSellers.length})`}
          </button>
        ))}
      </div>

      {notice && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sage/25 bg-sage-soft px-4 py-3 text-sm font-medium text-sage"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="cursor-pointer text-xs font-semibold underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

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

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            <section className="card-warm overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5">
                <h2 className="font-heading text-base font-extrabold text-cocoa">
                  Vendor FSSAI approvals
                </h2>
                <span className="pill bg-honey-soft text-honey">
                  {pendingSellers.length} pending
                </span>
              </div>
              {pendingSellers.length === 0 ? (
                <div className="px-4 py-8 text-center sm:px-5">
                  <p className="font-heading text-sm font-bold text-cocoa">No pending sellers</p>
                  <p className="mt-1 text-xs muted">
                    New seller onboarding submissions appear here with their FSSAI certificate.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {pendingSellers.map((seller) => (
                    <li
                      key={seller.bakerId}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft font-heading text-sm font-extrabold text-brand">
                          {seller.storeName[0] ?? 'S'}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <p className="truncate font-heading text-sm font-bold text-cocoa">
                            {seller.storeName}
                          </p>
                          <p className="mt-0.5 truncate text-xs muted">
                            {seller.email} · +91 {seller.phone}
                          </p>
                          <p className="mt-0.5 text-[11px] text-taupe">
                            FSSAI {seller.fssai} · {seller.address.city}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('approvals')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-brand px-3.5 py-2 font-heading text-xs font-bold text-white transition hover:bg-brand-strong"
                      >
                        Review
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card-warm overflow-hidden">
              <div className="border-b border-line px-4 py-3.5 sm:px-5">
                <h2 className="font-heading text-base font-extrabold text-cocoa">City rollout</h2>
              </div>
              <ul className="divide-y divide-line">
                {CITY_ROLLOUT.map((row) => (
                  <li
                    key={row.city}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <div>
                      <p className="font-heading text-sm font-bold text-cocoa">{row.city}</p>
                      <p className="mt-0.5 text-xs muted">
                        {row.vendors} active vendor{row.vendors === 1 ? '' : 's'}
                      </p>
                    </div>
                    <span className={`pill ${row.tone}`}>{row.state}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      {tab === 'approvals' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-honey/30 bg-honey-soft/70 px-4 py-3.5">
            <p className="font-heading text-sm font-extrabold text-cocoa">
              Vendor FSSAI Approvals
            </p>
            <p className="mt-1 text-xs leading-relaxed muted">
              Sellers stay in <strong>Pending Admin FSSAI Verification</strong> and their products
              remain drafts on the public storefront until you manually approve the uploaded
              certificate. Check the Google email, phone, 14-digit FSSAI number and kitchen address
              before approving.
            </p>
          </div>

          {pendingSellers.length === 0 ? (
            <div className="card-warm p-8 text-center">
              <div
                className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-sage-soft text-3xl"
                aria-hidden="true"
              >
                ✅
              </div>
              <h2 className="mt-3 font-heading text-base font-extrabold text-cocoa">
                No sellers waiting for approval
              </h2>
              <p className="mt-1 text-sm muted">
                When a seller submits the FSSAI certificate and kitchen address, it appears here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">{pendingSellers.map(renderSellerCard)}</div>
          )}

          {reviewedSellers.length > 0 && (
            <section className="card-warm overflow-hidden">
              <div className="border-b border-line px-4 py-3.5 sm:px-5">
                <h2 className="font-heading text-base font-extrabold text-cocoa">
                  Review history
                </h2>
              </div>
              <ul className="divide-y divide-line">
                {reviewedSellers.map((seller) => (
                  <li
                    key={seller.bakerId}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-bold text-cocoa">
                        {seller.storeName}
                      </p>
                      <p className="truncate text-xs muted">
                        {seller.email} · FSSAI {seller.fssai}
                      </p>
                    </div>
                    <span
                      className={`pill ${
                        seller.status === 'approved'
                          ? 'bg-sage-soft text-sage'
                          : 'bg-berry-soft text-berry'
                      }`}
                    >
                      {SELLER_STATUS_LABEL[seller.status]}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Full-size certificate lightbox */}
      {previewSeller && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`FSSAI certificate for ${previewSeller.storeName}`}
          onClick={() => setPreviewSeller(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-2xl border border-line bg-surface p-3 shadow-warm-lg sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3 pr-10">
              <div className="min-w-0">
                <h3 className="truncate font-heading text-base font-extrabold text-cocoa">
                  FSSAI Certificate · {previewSeller.storeName}
                </h3>
                <p className="truncate text-xs muted">
                  {previewSeller.ownerName} · FSSAI {previewSeller.fssai}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewSeller(null)}
              aria-label="Close certificate preview"
              className="absolute right-3 top-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-line bg-surface text-cocoa transition hover:text-brand"
            >
              <IonIcon icon={closeOutline} className="text-[20px]" aria-hidden="true" />
            </button>
            <div className="max-h-[75dvh] overflow-auto rounded-xl bg-canvas p-2">
              <img
                src={previewSeller.fssaiCertificate}
                alt={`Full-size FSSAI certificate of ${previewSeller.storeName}`}
                className="mx-auto h-auto w-full max-w-full object-contain"
              />
            </div>
            {previewSeller.status === 'pending_approval' && (
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    openReject(previewSeller);
                    setPreviewSeller(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#C83E3B] px-4 py-2.5 font-heading text-xs font-bold text-white transition hover:brightness-95"
                >
                  <IonIcon icon={closeOutline} className="text-[15px]" aria-hidden="true" />
                  Reject with Reason
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleApprove(previewSeller);
                    setPreviewSeller(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2E7D5B] px-4 py-2.5 font-heading text-xs font-bold text-white transition hover:brightness-95"
                >
                  <IonIcon icon={checkmarkOutline} className="text-[15px]" aria-hidden="true" />
                  Approve Seller
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject reason dialog */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Reject ${rejectTarget.storeName}`}
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-warm-lg sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="font-heading text-lg font-extrabold text-cocoa">
              Reject FSSAI certificate
            </h3>
            <p className="mt-1 text-xs leading-relaxed muted">
              Tell {rejectTarget.storeName} what needs to be fixed. The seller sees this reason on
              their Seller Central dashboard and can resubmit.
            </p>
            <label className="mt-4 block">
              <span className="field-label">Reason for rejection</span>
              <textarea
                value={rejectReason}
                onChange={(event) => {
                  setRejectReason(event.target.value);
                  setRejectError('');
                }}
                rows={3}
                placeholder="e.g. Certificate image is blurry. Upload a clear photo showing the 14-digit FSSAI number."
                className="field resize-y"
              />
            </label>
            {rejectError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-berry">
                {rejectError}
              </p>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="btn-ghost px-4 py-2.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReject}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#C83E3B] px-4 py-2.5 font-heading text-xs font-bold text-white transition hover:brightness-95"
              >
                <IonIcon icon={closeOutline} className="text-[15px]" aria-hidden="true" />
                Reject Seller
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
