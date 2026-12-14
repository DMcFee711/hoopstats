import { trackEvent } from './analytics';

// Gameday Pass helpers (client side). Pass state is written only by the Stripe
// webhook (Admin SDK) to users/{uid}/billing/gameday; clients can only read it.

// Accounts that always have complimentary Gameday access (never locked out).
export const OWNER_UIDS = new Set(['1no0iWdpUkSCA39mQus19MdRhim2']);

export function hasActiveGamedayPass(uid, billingDoc) {
  if (uid && OWNER_UIDS.has(uid)) return true;
  return Boolean(
    billingDoc &&
      (billingDoc.status === 'active' || billingDoc.status === 'trialing') &&
      (!billingDoc.currentPeriodEnd || billingDoc.currentPeriodEnd > Date.now())
  );
}

async function postForUrl(user, path) {
  const token = await user.getIdToken();
  const res = await fetch(path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON error body; fall through to the generic message below.
  }
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Something went wrong. Please try again.');
  }
  return data.url;
}

export async function startGamedayCheckout(user) {
  const url = await postForUrl(user, '/api/create-checkout-session');
  // The Stripe session exists. Record that, then leave. Tracking must not block the redirect.
  trackEvent('checkout_started');
  window.location.assign(url);
}

export async function openBillingPortal(user) {
  const url = await postForUrl(user, '/api/create-portal-session');
  window.location.assign(url);
}
