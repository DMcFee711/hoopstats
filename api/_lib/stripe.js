import Stripe from 'stripe';

const DEFAULT_ORIGIN = 'https://gethoopstats.app';

const ALLOWED_ORIGINS = new Set([
  'https://gethoopstats.app',
  'https://www.gethoopstats.app',
  'https://hoopstats-27xz.vercel.app',
  'http://localhost:5173',
]);

// Vercel preview URLs for the hoopstats-27xz project, e.g.
// hoopstats-27xz-od53bqv1t-david-mcfees-projects.vercel.app
// hoopstats-27xz-git-gameday-pass-david-mcfees-projects.vercel.app
const PREVIEW_ORIGIN = /^https:\/\/hoopstats-27xz-[a-z0-9-]+-david-mcfees-projects\.vercel\.app$/;

let stripeClient = null;

/** Lazily-initialised Stripe SDK (null when STRIPE_SECRET_KEY is not set). */
export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripeClient) stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripeClient;
}

/** Returns the request Origin if it is trusted, otherwise https://gethoopstats.app. */
export function getAllowedOrigin(req) {
  const raw = req.headers?.origin;
  const origin = Array.isArray(raw) ? raw[0] : raw;
  if (origin && (ALLOWED_ORIGINS.has(origin) || PREVIEW_ORIGIN.test(origin))) return origin;
  return DEFAULT_ORIGIN;
}

/** Stripe's current_period_end lives on the subscription (older API versions) or on its items (newer). */
export function getPeriodEndMs(subscription) {
  const seconds = subscription?.current_period_end ?? subscription?.items?.data?.[0]?.current_period_end;
  return typeof seconds === 'number' ? seconds * 1000 : null;
}
