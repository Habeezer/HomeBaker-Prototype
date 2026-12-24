import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME, ROLE_LOGIN, type Role } from '../lib/roles';

export function FullScreenLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-4">
      <div className="flex flex-col items-center gap-3">
        <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-line border-t-brand" />
        <p className="text-sm font-medium text-taupe">{label}</p>
      </div>
    </div>
  );
}

interface RoleGuardProps {
  allow: Role[];
  children: ReactNode;
}

/**
 * Route guard: anonymous visitors go to the right login portal, and signed-in
 * users without the required role go to their own home route.
 */
export default function RoleGuard({ allow, children }: RoleGuardProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader label="Checking your session…" />;

  if (!user) {
    const portal = ROLE_LOGIN[allow[0] ?? 'customer'];
    return <Navigate to={portal} replace state={{ from: location.pathname }} />;
  }

  if (!allow.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }

  return <>{children}</>;
}
