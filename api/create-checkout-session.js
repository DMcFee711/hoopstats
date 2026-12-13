import { getDb, verifyFirebaseToken } from './_lib/firebaseAdmin.js';
import { getAllowedOrigin, getStripe } from './_lib/stripe.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { uid, email } = await verifyFirebaseToken(req);

    const priceId = process.env.STRIPE_GAMEDAY_PRICE_ID;
    const stripe = getStripe();
    if (!stripe || !priceId) {
      return res.status(503).json({ error: 'Billing is not configured yet. Please try again later.' });
    }

    const billingRef = getDb().doc(`users/${uid}/billing/gameday`);
    const billing = (await billingRef.get()).data() || {};

    const stillActive =
      (billing.status === 'active' || billing.status === 'trialing') &&
      (!billing.currentPeriodEnd || billing.currentPeriodEnd > Date.now());
    if (stillActive) {
      return res.status(409).json({ error: 'You already have an active Gameday Pass.' });
    }

    const origin = getAllowedOrigin(req);
    const customerParams = billing.stripeCustomerId
      ? { customer: billing.stripeCustomerId }
      : email
        ? { customer_email: email }
        : {};

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: uid,
      metadata: { firebaseUid: uid },
      subscription_data: { metadata: { firebaseUid: uid } },
      allow_promotion_codes: true,
      success_url: `${origin}/?gameday=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?gameday=canceled`,
      ...customerParams,
    });

    return res.status(200).json({ url: session.url });
  } catch (err) {
    if (err?.status === 401) return res.status(401).json({ error: err.message });
    console.error('create-checkout-session failed:', err?.message || err);
    if (String(err?.message || '').includes('not configured')) {
      return res.status(503).json({ error: 'Billing is not configured yet. Please try again later.' });
    }
    return res.status(500).json({ error: 'Could not start checkout. Please try again.' });
  }
}
