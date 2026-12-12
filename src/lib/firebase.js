import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase web config is public by design (access is enforced by
// firestore.rules). Values come from VITE_FIREBASE_* env vars when set, and
// fall back to the existing mystats-388fd config so deployments without
// those env vars keep working.
const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyDLHMMlNUcuRpA2vsDzNiZwOPSbuno9ICY',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'mystats-388fd.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'mystats-388fd',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'mystats-388fd.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '648883026318',
  appId: env.VITE_FIREBASE_APP_ID || '1:648883026318:web:e0446a2ff5b45bff280cdf',
};

let app = null;
let auth = null;
let db = null;

export function getFirebase() {
  if (!app) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
  return { app, auth, db };
}
