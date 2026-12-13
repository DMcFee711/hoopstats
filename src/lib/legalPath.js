// Paths served by the LegalPages component ('/privacy' and '/terms').
const LEGAL_PATHS = new Set(['/privacy', '/terms']);

/** Returns '/privacy' or '/terms' for legal pages, otherwise null (normal app). */
export function getLegalPath(pathname) {
  const clean = (pathname || '').replace(/\/+$/, '') || '/';
  return LEGAL_PATHS.has(clean) ? clean : null;
}
