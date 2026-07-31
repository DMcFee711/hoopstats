import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDLHMMlNUcuRpA2vsDzNiZwOPSbuno9ICY",
  authDomain: "mystats-388fd.firebaseapp.com",
  projectId: "mystats-388fd",
  storageBucket: "mystats-388fd.firebasestorage.app",
  messagingSenderId: "648883026318",
  appId: "1:648883026318:web:e0446a2ff5b45bff280cdf"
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
