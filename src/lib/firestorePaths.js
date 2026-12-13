import { doc } from 'firebase/firestore';

// Firestore document paths need an even number of segments.
// users/{uid}/roster is invalid (3). The slot list lives at users/{uid}/meta/roster.
export function rosterDocRef(db, uid) {
  return doc(db, 'users', uid, 'meta', 'roster');
}
