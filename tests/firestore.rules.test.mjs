import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';

const OWNER = 'owner-uid';
const COMPLIMENTARY = '1no0iWdpUkSCA39mQus19MdRhim2';
const EXTRA = 'p_1700000000000';
const UNLISTED = 'p_1700000000001';

const hostPort = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [host, port] = hostPort.split(':');

const playerDoc = {
  name: 'Sam',
  seasons: [{ id: 'default', name: '2026 Season' }],
  activeSeasonId: 'default',
};

const legacyRoster = { playerIds: ['legacy'], activePlayerId: 'legacy' };
const extraRoster = { playerIds: ['legacy', EXTRA], activePlayerId: 'legacy' };

let testEnv;

function ownerDb(uid = OWNER) {
  return testEnv.authenticatedContext(uid).firestore();
}

async function seedBilling(uid, data) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', uid, 'billing', 'gameday'), data);
  });
}

const activePass = { status: 'active', currentPeriodEnd: Date.now() + 365 * 24 * 60 * 60 * 1000 };

async function main() {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-hoopstats',
    firestore: {
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
      host,
      port: Number(port),
    },
  });

  await testEnv.clearFirestore();

  const db = ownerDb();

  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', 'g1'), {
    opponent: 'Northside',
    seasonId: 'default',
    pts: 10,
  }));
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', 'g1'), {
    opponent: 'Northside',
    seasonId: 'default',
    pts: 12,
  }));
  await assertSucceeds(deleteDoc(doc(db, 'users', OWNER, 'games', 'g1')));
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', 'g1'), {
    opponent: 'Northside',
    seasonId: 'default',
  }));

  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', '_CONFIG_'), {
    playerName: 'Jordan',
    _hidden: true,
  }));
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', '_CONFIG_'), {
    onboardingDontShowAgain: true,
  }, { merge: true }));
  const configSnap = await getDoc(doc(db, 'users', OWNER, 'games', '_CONFIG_'));
  const configData = configSnap.data();
  if (configData.playerName !== 'Jordan' || configData.onboardingDontShowAgain !== true) {
    throw new Error('_CONFIG_ must keep the player name when the onboarding flag is merged');
  }
  await assertFails(setDoc(doc(db, 'users', OWNER), { onboardingDontShowAgain: true }));
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', '_SEASONS_'), {
    seasons: [{ id: 'default', name: 'Winter 2026' }],
    activeSeasonId: 'default',
    _hidden: true,
  }));

  const anon = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(anon, 'users', OWNER, 'games', 'g1')));
  await assertSucceeds(getDoc(doc(anon, 'users', OWNER, 'games', '_CONFIG_')));
  await assertFails(setDoc(doc(anon, 'users', OWNER, 'games', 'g2'), { opponent: 'Nope' }));

  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'meta', 'roster'), legacyRoster));
  await assertFails(setDoc(doc(db, 'users', OWNER, 'meta', 'roster'), extraRoster));

  await seedBilling(OWNER, activePass);
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'meta', 'roster'), extraRoster));

  await testEnv.clearFirestore();
  const comp = ownerDb(COMPLIMENTARY);
  await assertSucceeds(setDoc(doc(comp, 'users', COMPLIMENTARY, 'meta', 'roster'), {
    playerIds: ['legacy', EXTRA],
    activePlayerId: 'legacy',
  }));

  await testEnv.clearFirestore();
  await assertFails(setDoc(doc(db, 'users', OWNER, 'players', EXTRA), playerDoc));

  await seedBilling(OWNER, activePass);
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'meta', 'roster'), extraRoster));
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'players', EXTRA), playerDoc));
  await assertFails(setDoc(doc(db, 'users', OWNER, 'players', UNLISTED), { ...playerDoc, name: 'Pat' }));

  await testEnv.clearFirestore();
  await assertFails(setDoc(doc(db, 'users', OWNER, 'games', 'g-extra'), {
    opponent: 'Eastview',
    playerId: EXTRA,
  }));
  await seedBilling(OWNER, activePass);
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'meta', 'roster'), extraRoster));
  await assertSucceeds(setDoc(doc(db, 'users', OWNER, 'games', 'g-extra'), {
    opponent: 'Eastview',
    playerId: EXTRA,
  }));
  await assertFails(setDoc(doc(db, 'users', OWNER, 'games', 'g-unlisted'), {
    opponent: 'Eastview',
    playerId: UNLISTED,
  }));

  await seedBilling(OWNER, activePass);
  await assertSucceeds(getDoc(doc(db, 'users', OWNER, 'billing', 'gameday')));
  await assertFails(setDoc(doc(db, 'users', OWNER, 'billing', 'gameday'), { status: 'active' }));
  const stranger = testEnv.authenticatedContext('someone-else').firestore();
  await assertFails(getDoc(doc(stranger, 'users', OWNER, 'billing', 'gameday')));
  await assertFails(setDoc(doc(stranger, 'users', OWNER, 'billing', 'gameday'), { status: 'active' }));

  await testEnv.cleanup();
  console.log('firestore rules: legacy games, public read, roster gate, player docs, and billing checks passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
