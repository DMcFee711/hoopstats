import { getDb } from './_lib/firebaseAdmin.js';
import { getPeriodEndMs, getStripe } from './_lib/stripe.js';

// Stripe signs the exact raw bytes, so Vercel must not parse the body.
export const config = { api: { bodyParser: false } };

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

const idOf = (value) => (typeof value === 'string' ? value : value?.id || null);

function billingRef(uid) {
  return getDb().doc(`users/${uid}/billing/gameday`);
}

/** Finds the Firebase uid for a Stripe customer via the customer's metadata. */
async function uidFromCustomer(stripe, customerId) {
  if (!customerId) return null;
  try {
    const customer = await stripe.customers.retrieve(customerId);
    return customer?.deleted ? null : customer?.metadata?.firebaseUid || null;
  } catch (err) {
    console.error('Customer lookup failed:', err?.message || err);
    return null;
  }
}

async function writeSubscription(stripe, subscription, uidHint) {
  const customerId = idOf(subscription.customer);
  const uid = uidHint || subscription.metadata?.firebaseUid || (await uidFromCustomer(stripe, customerId));
  if (!uid) {
    console.warn('No firebaseUid for subscription', subscription.id);
    return;
  }
  await billingRef(uid).set(
    {
      status: subscription.status,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
      currentPeriodEnd: getPeriodEndMs(subscription),
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      priceId: subscription.items?.data?.[0]?.price?.id || null,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

async function handleEvent(stripe, event) {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      if (session.mode !== 'subscription') return;
      const subscriptionId = idOf(session.subscription);
      if (!subscriptionId) return;
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const uid =
        session.metadata?.firebaseUid || session.client_reference_id || subscription.metadata?.firebaseUid;
      if (!uid) {
        console.warn('checkout.session.completed without firebaseUid', session.id);
        return;
      }
      // Remember the uid on the customer so later subscription/invoice events can always be resolved.
      const customerId = idOf(session.customer) || idOf(subscription.customer);
      if (customerId) {
        try {
          await stripe.customers.update(customerId, { metadata: { firebaseUid: uid } });
        } catch (err) {
          console.error('Could not tag customer with firebaseUid:', err?.message || err);
        }
      }
      await writeSubscription(stripe, subscription, uid);
      return;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      await writeSubscription(stripe, event.data.object);
      return;
    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      const subscriptionId =
        idOf(invoice.subscription) || idOf(invoice.parent?.subscription_details?.subscription);
      const customerId = idOf(invoice.customer);
      let uid = null;
      if (subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        uid = subscription.metadata?.firebaseUid || null;
      }
      uid = uid || (await uidFromCustomer(stripe, customerId));
      if (!uid) {
        console.warn('invoice.payment_failed without resolvable firebaseUid', invoice.id);
        return;
      }
      await billingRef(uid).set(
        {
          status: 'past_due',
          stripeCustomerId: customerId,
          ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      return;
    }
    default:
      return;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return res.status(503).json({ error: 'Billing webhook is not configured yet.' });
  }

  let event;
  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['stripe-signature'];
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err?.message || err);
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  try {
    await handleEvent(stripe, event);
    return res.status(200).json({ received: true });
  } catch (err) {
    // Non-2xx makes Stripe retry delivery.
    console.error(`Webhook handler failed for ${event.type}:`, err?.message || err);
    return res.status(500).json({ error: 'Webhook handler failed.' });
  }
}
