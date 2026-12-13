import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

/**
 * Builds the service-account credential from env vars:
 *  - FIREBASE_SERVICE_ACCOUNT_JSON: full JSON string (or the same JSON base64-encoded), OR
 *  - FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 */
function loadServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (raw) {
    const text = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const parsed = JSON.parse(text);
    return {
      projectId: parsed.project_id || parsed.projectId,
      clientEmail: parsed.client_email || parsed.clientEmail,
      privateKey: String(parsed.private_key || parsed.privateKey || '').replace(/\\n/g, '\n'),
    };
  }
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

/** True when server-side Firebase credentials are configured. */
export function isFirebaseAdminConfigured() {
  return Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim() ||
      (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
  );
}

function getAdminApp() {
  const existing = getApps();
  if (existing.length > 0) return existing[0];
  const account = loadServiceAccount();
  if (!account) {
    throw new Error('Firebase Admin is not configured (set FIREBASE_SERVICE_ACCOUNT_JSON).');
  }
  return initializeApp({ credential: cert(account), projectId: account.projectId });
}

/** Firestore instance (Admin SDK bypasses security rules). */
export function getDb() {
  return getFirestore(getAdminApp());
}

/**
 * Verifies the "Authorization: Bearer <Firebase ID token>" header.
 * Returns { uid, email }. Throws an Error with status 401 when invalid.
 */
export async function verifyFirebaseToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(Array.isArray(header) ? header[0] : header);
  if (!match) {
    const err = new Error('Missing Authorization bearer token.');
    err.status = 401;
    throw err;
  }
  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(match[1]);
    return { uid: decoded.uid, email: decoded.email || null };
  } catch (cause) {
    if (cause?.message?.includes('not configured')) throw cause;
    const err = new Error('Invalid or expired sign-in token.');
    err.status = 401;
    throw err;
  }
}
