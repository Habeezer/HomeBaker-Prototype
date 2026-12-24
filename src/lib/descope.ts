export const DESCOPE_PROJECT_ID = (import.meta.env.VITE_DESCOPE_PROJECT_ID ?? '').trim();

/** Descope is enabled only when a project ID is present in the env. */
export const isDescopeConfigured = DESCOPE_PROJECT_ID.length > 0;

/** Flow used by both auth portals (Descope's default sign-up-or-in flow). */
export const DESCOPE_FLOW_ID = 'sign-up-or-in';
