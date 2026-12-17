// Local-only sample roster for reviewing the multi-player UI.
// Enabled on the dev server, localhost, and Vercel preview hosts via
// ?preview=roster (add &pass=1 to simulate a Gameday Pass). It never reads
// or writes Firestore. Production (gethoopstats.app) ignores the parameter.
// ?preview=onboarding is the same kind of local shell, with no players, so
// the onboarding splash can be reviewed. The roster preview never shows it.

function previewHostAllowed() {
  if (import.meta.env.DEV) return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.vercel.app');
}

export function readRosterPreview() {
  if (typeof window === 'undefined') return null;
  if (!previewHostAllowed()) return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('preview') !== 'roster') return null;
  return { pass: params.get('pass') === '1', orphans: params.get('orphans') === '1' };
}

/** Empty signed-in shell used to review the onboarding splash. Production ignores it. */
export function readOnboardingPreview() {
  if (typeof window === 'undefined') return false;
  if (!previewHostAllowed()) return false;
  return new URLSearchParams(window.location.search).get('preview') === 'onboarding';
}

export function previewUser() {
  return {
    uid: 'preview-user',
    getIdToken: async () => {
      throw new Error('Checkout is disabled in the sample roster preview.');
    },
  };
}

function sampleGame(partial) {
  return {
    result: 'W',
    score: '',
    pts: 0,
    oreb: 0,
    dreb: 0,
    reb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    to: 0,
    pf: 0,
    ftm: 0,
    fta: 0,
    fg2m: 0,
    fg2a: 0,
    fg3m: 0,
    fg3a: 0,
    notes: '',
    videoUrl: '',
    seasonId: 'default',
    ...partial,
  };
}

export function previewRosterState(pass, { orphans = false } = {}) {
  const extraPlayers = pass
    ? [{
        id: 'p_1700000000000',
        name: 'Sam Lee',
        seasons: [{ id: 'default', name: 'JV 2026' }],
        activeSeasonId: 'default',
        createdAt: 1700000000000,
        order: 1,
      }]
    : [];

  const games = [
    sampleGame({
      id: 'g-jordan-1',
      date: '2026-12-06',
      opponent: 'Northside',
      result: 'W',
      score: '48-41',
      pts: 14,
      oreb: 2,
      dreb: 5,
      reb: 7,
      ast: 3,
      stl: 2,
      blk: 1,
      to: 1,
      pf: 2,
      ftm: 2,
      fta: 2,
      fg2m: 3,
      fg2a: 6,
      fg3m: 2,
      fg3a: 5,
    }),
  ];

  if (orphans) {
    // A season that is not on the list. Career, export, and the share view
    // should hide this game. Nothing deletes it.
    games.push(sampleGame({
      id: 'g-orphan-1',
      date: '2026-01-02',
      opponent: 'Ghost Game',
      seasonId: 's_deleted_season',
      pts: 99,
    }));
  }

  if (pass) {
    games.push(sampleGame({
      id: 'g-sam-1',
      playerId: 'p_1700000000000',
      date: '2026-12-08',
      opponent: 'Eastview',
      result: 'L',
      score: '36-40',
      pts: 9,
      oreb: 1,
      dreb: 4,
      reb: 5,
      ast: 4,
      stl: 1,
      blk: 0,
      to: 2,
      pf: 3,
      ftm: 1,
      fta: 2,
      fg2m: 4,
      fg2a: 7,
      fg3m: 0,
      fg3a: 1,
    }));
  }

  return {
    legacyName: 'Jordan Lee',
    legacySeasons: [{ id: 'default', name: 'Winter 2026' }],
    legacyActiveSeasonId: 'default',
    extraPlayers,
    games,
    roster: pass
      ? { playerIds: ['legacy', 'p_1700000000000'], activePlayerId: 'legacy' }
      : null,
    billingDoc: pass
      ? { status: 'active', currentPeriodEnd: Date.now() + 365 * 24 * 60 * 60 * 1000 }
      : null,
  };
}
