import { track } from '@vercel/analytics';

const GAME_METHODS = new Set(['manual', 'quick_tap', 'csv_import']);
const SENSITIVE_PARAMS = ['uid', 'session_id'];

let shareViewTracked = false;

/**
 * Custom events only. Never throws.
 * The only property that can be sent is `method`, and only the three
 * game-log values. Any other property is dropped.
 */
export function trackEvent(name, properties) {
  try {
    const method = properties && properties.method;
    if (typeof method === 'string' && GAME_METHODS.has(method)) {
      track(name, { method });
      return;
    }
    track(name);
  } catch {
    /* Analytics blocked or unavailable. */
  }
}

/** One read-only shared-profile open per page load. The uid is not sent. */
export function trackShareViewOpened() {
  if (shareViewTracked) return;
  shareViewTracked = true;
  trackEvent('share_view_opened');
}

/** Quick Tap is entryMode "live". The form shows Manual Entry otherwise. */
export function gameLogMethod(entryMode, hasGamedayAccess) {
  return entryMode === 'live' && hasGamedayAccess ? 'quick_tap' : 'manual';
}

/**
 * Page views include the URL. Drop the share-link account id and the
 * Stripe checkout session id. If redaction fails and the URL still carries
 * either value, drop the event instead of sending it.
 */
export function redactAnalyticsEvent(event) {
  try {
    if (!event || typeof event.url !== 'string') return event;
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://gethoopstats.app';
    const url = new URL(event.url, base);
    let changed = false;
    for (const key of SENSITIVE_PARAMS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (!changed) return event;
    return { ...event, url: url.toString() };
  } catch {
    if (event && typeof event.url === 'string' && /(?:^|[?&#])(uid|session_id)=/.test(event.url)) {
      return null;
    }
    return event;
  }
}
