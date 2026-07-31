/** Recalculate derived fields on a game form object (mutates and returns it). */
export function recalculateDerived(next) {
  next.pts = (next.ftm || 0) + ((next.fg2m || 0) * 2) + ((next.fg3m || 0) * 3);
  next.reb = (next.oreb || 0) + (next.dreb || 0);
  next.fta = (next.ftm || 0) + (next.ftmiss || 0);
  next.fg2a = (next.fg2m || 0) + (next.fg2miss || 0);
  next.fg3a = (next.fg3m || 0) + (next.fg3miss || 0);
  return next;
}

/** Build season averages + record from a list of games. */
export function computeSeasonStats(games) {
  if (!games.length) return null;

  const count = games.length;
  const add = (a, b) => (Number(a) || 0) + (Number(b) || 0);

  const t = games.reduce(
    (acc, g) => ({
      pts: add(acc.pts, g.pts),
      reb: add(acc.reb, g.reb),
      ast: add(acc.ast, g.ast),
      oreb: add(acc.oreb, g.oreb),
      dreb: add(acc.dreb, g.dreb),
      stl: add(acc.stl, g.stl),
      blk: add(acc.blk, g.blk),
      to: add(acc.to, g.to),
      pf: add(acc.pf, g.pf),
      ftm: add(acc.ftm, g.ftm),
      fta: add(acc.fta, g.fta),
      fg2m: add(acc.fg2m, g.fg2m),
      fg2a: add(acc.fg2a, g.fg2a),
      fg3m: add(acc.fg3m, g.fg3m),
      fg3a: add(acc.fg3a, g.fg3a),
    }),
    {
      pts: 0, reb: 0, ast: 0, oreb: 0, dreb: 0, stl: 0, blk: 0, to: 0, pf: 0,
      ftm: 0, fta: 0, fg2m: 0, fg2a: 0, fg3m: 0, fg3a: 0,
    }
  );

  const pct = (m, a) => (a > 0 ? ((m / a) * 100).toFixed(1) : '0.0');

  return {
    totals: t,
    avgs: {
      ppg: (t.pts / count).toFixed(1),
      rpg: (t.reb / count).toFixed(1),
      apg: (t.ast / count).toFixed(1),
      spg: (t.stl / count).toFixed(1),
      topg: (t.to / count).toFixed(1),
      pfpg: (t.pf / count).toFixed(1),
      ftPct: pct(t.ftm, t.fta),
      fg2Pct: pct(t.fg2m, t.fg2a),
      fg3Pct: pct(t.fg3m, t.fg3a),
    },
    record: `${games.filter((g) => g.result === 'W').length}-${games.filter((g) => g.result === 'L').length}`,
  };
}

export const INITIAL_FORM_STATE = {
  date: new Date().toISOString().split('T')[0],
  opponent: '',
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
  ftmiss: 0,
  fg2m: 0,
  fg2a: 0,
  fg2miss: 0,
  fg3m: 0,
  fg3a: 0,
  fg3miss: 0,
  videoUrl: '',
  notes: '',
};
