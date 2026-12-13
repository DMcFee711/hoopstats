import { getDb, verifyFirebaseToken } from './_lib/firebaseAdmin.js';
import { getAllowedOrigin, getStripe } from './_lib/stripe.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { uid } = await verifyFirebaseToken(req);

    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({ error: 'Billing is not configured yet. Please try again later.' });
    }

    const billing = (await getDb().doc(`users/${uid}/billing/gameday`).get()).data();
    if (!billing?.stripeCustomerId) {
      return res.status(404).json({ error: 'No Gameday Pass billing account found for this user.' });
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: billing.stripeCustomerId,
      return_url: `${getAllowedOrigin(req)}/`,
    });

    return res.status(200).json({ url: portalSession.url });
  } catch (err) {
    if (err?.status === 401) return res.status(401).json({ error: err.message });
    console.error('create-portal-session failed:', err?.message || err);
    if (String(err?.message || '').includes('not configured')) {
      return res.status(503).json({ error: 'Billing is not configured yet. Please try again later.' });
    }
    return res.status(500).json({ error: 'Could not open the billing portal. Please try again.' });
  }
}
