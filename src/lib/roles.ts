export type Role = 'customer' | 'vendor' | 'admin';

export const ROLE_LABEL: Record<Role, string> = {
  customer: 'Buyer',
  vendor: 'Home Baker / Vendor',
  admin: 'Admin',
};

/** Landing route for each role after sign-in. */
export const ROLE_HOME: Record<Role, string> = {
  customer: '/home',
  vendor: '/vendor',
  admin: '/admin',
};

/** Entry portal for each role when a guard rejects an anonymous visitor. */
export const ROLE_LOGIN: Record<Role, string> = {
  customer: '/login',
  vendor: '/seller/login',
  admin: '/login',
};

/**
 * Pick a role from Descope role claims, falling back to the intendedRole
 * chosen on the login page and finally to the customer role.
 */
export function resolveRole(rawRoles: string[], intendedRole: Role | null): Role {
  const roles = rawRoles.map((r) => String(r).toLowerCase());
  if (roles.some((r) => r === 'admin' || r === 'superadmin')) return 'admin';
  if (intendedRole === 'vendor' && !roles.includes('customer')) return 'vendor';
  if (roles.some((r) => r === 'vendor' || r === 'seller' || r === 'baker')) return 'vendor';
  return 'customer';
}
