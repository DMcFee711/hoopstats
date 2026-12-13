/**
 * Return a normalized http(s) URL string for user-entered links, or null if
 * the value is empty or uses any other protocol (e.g. javascript:, data:).
 */
export function safeExternalUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}
