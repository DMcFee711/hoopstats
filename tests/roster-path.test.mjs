import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { doc, getFirestore } from 'firebase/firestore';
import { rosterDocRef } from '../src/lib/firestorePaths.js';

// doc() validates the path locally. This does not contact Firestore.
const app = initializeApp({
  apiKey: 'test',
  projectId: 'demo-hoopstats',
  appId: 'test',
}, 'roster-path');
const db = getFirestore(app);

assert.throws(
  () => doc(db, 'users', 'abc', 'roster'),
  /Invalid document reference/,
  'users/{uid}/roster is an odd-length path and must throw'
);

const ref = rosterDocRef(db, 'abc');
assert.equal(ref.path, 'users/abc/meta/roster');

console.log('roster path: odd path throws, users/{uid}/meta/roster is valid');
