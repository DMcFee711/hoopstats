import { track } from '@vercel/analytics';

const ALLOWED_PROPERTIES = {
  method: new Set(['manual', 'quick_tap', 'csv_import']),
  position: new Set(['top', 'bottom']),
  source: new Set(['share_view']),
};
const ALLOWED_BOOLEANS = new Set(['dont_show_again']);
const SENSITIVE_PARAMS = ['uid', 'session_id'];
const SHARE_SIGNUP_KEY = 'hs-share-signup';

let shareViewTracked = false;

function safeProperties(properties) {
  const safe = {};
  if (!properties || typeof properties !== 'object') return safe;
  for (const key of Object.keys(ALLOWED_PROPERTIES)) {
    const value = properties[key];
    if (typeof value === 'string' && ALLOWED_PROPERTIES[key].has(value)) safe[key] = value;
  }
  for (const key of ALLOWED_BOOLEANS) {
    if (typeof properties[key] === 'boolean') safe[key] = properties[key];
  }
  return safe;
}

/**
 * Custom events only. Never throws.
 * Allowed properties are method (manual, quick_tap, csv_import),
 * position (top, bottom), source (share_view), and dont_show_again (boolean).
 * Anything else is dropped.
 */
export function trackEvent(name, properties) {
  try {
    const safe = safeProperties(properties);
    if (Object.keys(safe).length) track(name, safe);
    else track(name);
  } catch {
    /* Analytics blocked or unavailable. */
  }
}

/** Session flag only. The value is "1", never an id or name. */
export function rememberShareSignupOrigin() {
  try {
    sessionStorage.setItem(SHARE_SIGNUP_KEY, '1');
  } catch {
    /* private mode */
  }
}

/**
 * ?signup=1 opened from a shared profile. The referrer may contain a uid;
 * that value is only used as a yes/no and is never stored or sent.
 */
export function noteShareSignupFromReferrer() {
  try {
    if (!document.referrer) return;
    const url = new URL(document.referrer);
    if (url.origin !== window.location.origin) return;
    if (url.searchParams.get('uid')) rememberShareSignupOrigin();
  } catch {
    /* bad referrer */
  }
}

export function trackSignUp() {
  let fromShare = false;
  try {
    fromShare = sessionStorage.getItem(SHARE_SIGNUP_KEY) === '1';
  } catch {
    fromShare = false;
  }
  if (fromShare) trackEvent('sign_up', { source: 'share_view' });
  else trackEvent('sign_up');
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
