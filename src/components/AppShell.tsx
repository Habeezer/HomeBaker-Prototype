import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { IonContent, IonFooter, IonHeader, IonIcon, IonPage } from '@ionic/react';
import {
  cartOutline,
  gridOutline,
  homeOutline,
  logOutOutline,
  personCircleOutline,
  receiptOutline,
  searchOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
} from 'ionicons/icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ROLE_LABEL, type Role } from '../lib/roles';
import BrandLogo from './BrandLogo';
import ThemeToggle from './ThemeToggle';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  showCartBadge?: boolean;
}

const CUSTOMER_NAV: NavItem[] = [
  { to: '/home', label: 'Home', icon: homeOutline, end: true },
  { to: '/cart', label: 'Cart', icon: cartOutline, showCartBadge: true },
  { to: '/orders', label: 'My Orders', icon: receiptOutline },
  { to: '/account', label: 'Account', icon: personCircleOutline },
];

const VENDOR_NAV: NavItem[] = [
  { to: '/vendor', label: 'Seller Central', icon: storefrontOutline, end: true },
  { to: '/account', label: 'Account', icon: personCircleOutline },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Admin Console', icon: shieldCheckmarkOutline, end: true },
  { to: '/account', label: 'Account', icon: personCircleOutline },
];

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  customer: CUSTOMER_NAV,
  vendor: VENDOR_NAV,
  admin: ADMIN_NAV,
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const role = user?.role ?? 'customer';
  const nav = NAV_BY_ROLE[role];
  const badgeCount = itemCount > 99 ? '99+' : String(itemCount);

  const onHome = location.pathname === '/home';
  const qParam = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(onHome ? qParam : '');

  useEffect(() => {
    if (onHome) setQuery(qParam);
  }, [onHome, qParam]);

  const handleSearchChange = (value: string) => {
    setQuery(value);
    if (onHome) {
      const next = value.trim();
      navigate(next ? `/home?q=${encodeURIComponent(next)}` : '/home', { replace: true });
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const next = query.trim();
    navigate(next ? `/home?q=${encodeURIComponent(next)}` : '/home');
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const cartBadge = (small = false) =>
    itemCount > 0 ? (
      <span
        className={`grid place-items-center rounded-full bg-brand font-heading font-bold leading-none text-white ${
          small ? 'h-4 min-w-4 px-1 text-[10px]' : 'h-5 min-w-5 px-1.5 text-[11px]'
        }`}
      >
        {badgeCount}
      </span>
    ) : null;

  return (
    <IonPage>
      {/* Desktop: sticky top navigation bar */}
      <IonHeader className="hb-desktop-header ion-no-border">
        <div className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <NavLink to={nav[0].to} className="shrink-0" aria-label="HomeBaker home">
              <BrandLogo size="sm" />
            </NavLink>

            {role === 'customer' && (
              <form
                onSubmit={submitSearch}
                role="search"
                className="relative hidden min-w-0 flex-1 lg:block lg:max-w-[240px]"
              >
                <IonIcon
                  icon={searchOutline}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[16px] text-taupe"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Search bakes, ingredients, bakers…"
                  aria-label="Search products, ingredients and bakers"
                  className="field rounded-full py-2 pl-9 pr-3 text-xs"
                />
              </form>
            )}

            <nav className="flex items-center gap-0.5" aria-label="Primary">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-heading text-sm font-semibold transition xl:px-4 ${
                      isActive
                        ? 'bg-brand-soft text-brand'
                        : 'text-taupe hover:bg-canvas hover:text-cocoa'
                    }`
                  }
                >
                  <IonIcon icon={item.icon} className="text-[18px]" aria-hidden="true" />
                  <span className="hidden xl:inline">{item.label}</span>
                  {item.showCartBadge && cartBadge(false)}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <div className="hidden items-center gap-2 rounded-full border border-line bg-canvas py-1 pl-1 pr-3 lg:flex">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-soft font-heading text-xs font-bold text-brand">
                  {initials(user?.name ?? 'HB') || 'HB'}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="max-w-32 truncate text-xs font-semibold text-cocoa">
                    {user?.name ?? 'Guest'}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
                    {ROLE_LABEL[role]}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-line bg-surface text-taupe transition hover:border-berry/30 hover:bg-berry-soft hover:text-berry"
                aria-label="Sign out"
                title="Sign out"
              >
                <IonIcon icon={logOutOutline} className="text-[18px]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </IonHeader>

      <IonContent>
        {/* Mobile: compact brand header */}
        <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3 md:hidden">
          <NavLink to={nav[0].to} aria-label="HomeBaker home">
            <BrandLogo size="sm" />
          </NavLink>
          <div className="flex items-center gap-2">
            <span className="pill bg-cream text-taupe">{ROLE_LABEL[role]}</span>
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 md:px-6 md:pb-14 md:pt-8">
          {children}
        </div>
      </IonContent>

      {/* Mobile: bottom tab bar */}
      <IonFooter className="hb-mobile-nav ion-no-border">
        <nav
          className="flex items-stretch justify-around border-t border-line bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md"
          aria-label="Primary"
        >
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition ${
                  isActive ? 'text-brand' : 'text-taupe hover:text-cocoa'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`relative grid h-8 w-12 place-items-center rounded-full transition ${
                      isActive ? 'bg-brand-soft' : ''
                    }`}
                  >
                    <IonIcon icon={item.icon} className="text-[21px]" aria-hidden="true" />
                    {item.showCartBadge && (
                      <span className="absolute -right-0.5 -top-0.5">{cartBadge(true)}</span>
                    )}
                  </span>
                  <span className="leading-none">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </IonFooter>
    </IonPage>
  );
}

export function PageHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-cocoa sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm muted sm:text-base">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function QuickLinkCard({
  to,
  icon,
  title,
  body,
}: {
  to: string;
  icon: string;
  title: string;
  body: string;
}) {
  return (
    <NavLink
      to={to}
      className="card-warm flex items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-warm-lg"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
        <IonIcon icon={icon || gridOutline} className="text-[20px]" aria-hidden="true" />
      </span>
      <span>
        <span className="block font-heading text-sm font-bold text-cocoa">{title}</span>
        <span className="mt-0.5 block text-xs muted">{body}</span>
      </span>
    </NavLink>
  );
}
