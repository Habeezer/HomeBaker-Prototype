import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { IonApp } from '@ionic/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { SellerRegistryProvider } from './context/SellerRegistryContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { ROLE_HOME } from './lib/roles';
import AppShell from './components/AppShell';
import RoleGuard, { FullScreenLoader } from './components/RoleGuard';
import LoginPage from './pages/Login';
import SellerLoginPage from './pages/SellerLogin';
import HomePage from './pages/Home';
import CartPage from './pages/Cart';
import OrdersPage from './pages/Orders';
import AccountPage from './pages/Account';
import CheckoutPage from './pages/Checkout';
import BakerProfilePage from './pages/BakerProfile';
import SellerDashboard from './pages/SellerDashboard';
import VendorOnboarding from './pages/VendorOnboarding';
import AdminDashboard from './pages/AdminDashboard';

function LandingRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  return <Navigate to={user ? ROLE_HOME[user.role] : '/login'} replace />;
}

type AllowedRole = 'customer' | 'vendor' | 'admin';

/** Authenticated shell wrapper that applies the role guard. */
function GuardedShell({ allow, children }: { allow: AllowedRole[]; children: ReactNode }) {
  return (
    <RoleGuard allow={allow}>
      <AppShell>{children}</AppShell>
    </RoleGuard>
  );
}

/** Seller Central (/seller): needs an onboarded vendor. */
function VendorGate() {
  const { user, loading, vendorOnboarded } = useAuth();
  if (loading) return <FullScreenLoader label="Checking your session…" />;
  if (!user) return <Navigate to="/seller/login" replace />;
  if (user.role !== 'vendor') return <Navigate to={ROLE_HOME[user.role]} replace />;
  if (!vendorOnboarded) return <Navigate to="/vendor" replace />;
  return (
    <AppShell>
      <SellerDashboard />
    </AppShell>
  );
}

/** /vendor: onboarding form until verified, then Seller Central. */
function VendorEntry() {
  const { user, loading, vendorOnboarded } = useAuth();
  if (loading) return <FullScreenLoader label="Checking your session…" />;
  if (!user || user.role !== 'vendor') return <Navigate to="/seller/login" replace />;
  if (!vendorOnboarded) return <VendorOnboarding standalone />;
  return (
    <AppShell>
      <SellerDashboard />
    </AppShell>
  );
}

/** /vendor/onboarding: edit the kitchen profile from inside Seller Central. */
function VendorProfileEdit() {
  return (
    <GuardedShell allow={['vendor']}>
      <VendorOnboarding />
    </GuardedShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <IonApp>
        <BrowserRouter>
          <AuthProvider>
            <SellerRegistryProvider>
              <CatalogProvider>
                <CartProvider>
                <Routes>
                  {/* Public auth portals */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/seller/login" element={<SellerLoginPage />} />

                  {/* Buyer area (customer role) */}
                  <Route
                    path="/home"
                    element={
                      <GuardedShell allow={['customer']}>
                        <HomePage />
                      </GuardedShell>
                    }
                  />
                  <Route
                    path="/baker/:bakerId"
                    element={
                      <GuardedShell allow={['customer', 'vendor']}>
                        <BakerProfilePage />
                      </GuardedShell>
                    }
                  />
                  <Route
                    path="/cart"
                    element={
                      <GuardedShell allow={['customer']}>
                        <CartPage />
                      </GuardedShell>
                    }
                  />
                  <Route
                    path="/checkout"
                    element={
                      <GuardedShell allow={['customer']}>
                        <CheckoutPage />
                      </GuardedShell>
                    }
                  />
                  <Route
                    path="/orders"
                    element={
                      <GuardedShell allow={['customer']}>
                        <OrdersPage />
                      </GuardedShell>
                    }
                  />

                  {/* Shared account area (any signed-in role) */}
                  <Route
                    path="/account"
                    element={
                      <GuardedShell allow={['customer', 'vendor', 'admin']}>
                        <AccountPage />
                      </GuardedShell>
                    }
                  />

                  {/* Seller Central + verification onboarding */}
                  <Route path="/seller" element={<VendorGate />} />
                  <Route path="/vendor" element={<VendorEntry />} />
                  <Route path="/vendor/onboarding" element={<VendorProfileEdit />} />

                  {/* Admin Console (admin role) */}
                  <Route
                    path="/admin"
                    element={
                      <GuardedShell allow={['admin']}>
                        <AdminDashboard />
                      </GuardedShell>
                    }
                  />

                  <Route path="/" element={<LandingRedirect />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                </CartProvider>
              </CatalogProvider>
            </SellerRegistryProvider>
          </AuthProvider>
        </BrowserRouter>
      </IonApp>
    </ThemeProvider>
  );
}
