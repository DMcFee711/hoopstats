import assert from 'node:assert/strict';
import { LEGACY_PLAYER_ID, starterSeasonName } from '../src/lib/players.js';
import {
  SEASON_DELETE_BATCH_LIMIT,
  chunkSeasonDeleteWrites,
  chunkWriteCount,
  deleteSeasonConfirmMessage,
  freshStarterSeason,
  gameBelongsToDeletedSeason,
  gameSeasonStillExists,
  planSeasonDelete,
  seasonIdForImportedRow,
  seasonIdForNewGame,
  seasonListAfterDelete,
  unsavedStarterSeason,
} from '../src/lib/seasons.js';

const now = Date.UTC(2026, 11, 14, 12);

const legacyGame = (partial) => ({ id: 'g1', opponent: 'Northside', seasonId: 'default', ...partial });
const extraGame = (partial) => ({ id: 'g2', playerId: 'p_1', opponent: 'Eastview', seasonId: 'default', ...partial });

assert.equal(unsavedStarterSeason(now).id, 'default');
assert.equal(unsavedStarterSeason(now).name, starterSeasonName(now));
assert.notEqual(freshStarterSeason(now, 's_fresh').id, 'default');
assert.equal(freshStarterSeason(now, 's_fresh').name, starterSeasonName(now));

assert.equal(gameBelongsToDeletedSeason(legacyGame({ seasonId: 's_test' }), 's_test', LEGACY_PLAYER_ID), true);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ seasonId: 's_other' }), 's_test', LEGACY_PLAYER_ID), false);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ seasonId: undefined }), 'default', LEGACY_PLAYER_ID), true);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ seasonId: '' }), 'default', LEGACY_PLAYER_ID), true);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ seasonId: undefined }), 's_test', LEGACY_PLAYER_ID), false);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ id: '_SEASONS_', seasonId: 'default' }), 'default', LEGACY_PLAYER_ID), false);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ id: '_CONFIG_', seasonId: 'default' }), 'default', LEGACY_PLAYER_ID), false);

assert.equal(gameBelongsToDeletedSeason(extraGame({ seasonId: 's_jv' }), 's_jv', 'p_1'), true);
assert.equal(gameBelongsToDeletedSeason(extraGame({ seasonId: undefined }), 'default', 'p_1'), true);
assert.equal(gameBelongsToDeletedSeason(legacyGame({ seasonId: 'default' }), 'default', 'p_1'), false);
assert.equal(gameBelongsToDeletedSeason(extraGame({ playerId: 'p_2', seasonId: 'default' }), 'default', 'p_1'), false);

const seasons = [
  { id: 'default', name: 'Winter 2026' },
  { id: 's_test', name: 'Test Season' },
];

assert.equal(gameSeasonStillExists(legacyGame({ seasonId: 's_test' }), seasons), true);
assert.equal(gameSeasonStillExists(legacyGame({ seasonId: 's_gone' }), seasons), false);
assert.equal(gameSeasonStillExists(legacyGame({ seasonId: undefined }), seasons), true);
assert.equal(gameSeasonStillExists(legacyGame({ seasonId: undefined }), [{ id: 's_fresh', name: '2026 Season' }]), false);

const removed = seasonListAfterDelete(seasons, 's_test', now);
assert.deepEqual(removed.seasons.map((season) => season.id), ['default']);
assert.equal(removed.activeSeasonId, 'default');

const emptied = seasonListAfterDelete([{ id: 'default', name: 'Winter 2026' }], 'default', now, 's_fresh');
assert.equal(emptied.seasons.length, 1);
assert.equal(emptied.seasons[0].id, 's_fresh');
assert.notEqual(emptied.seasons[0].id, 'default');
assert.equal(emptied.seasons[0].name, starterSeasonName(now));
assert.equal(emptied.activeSeasonId, 's_fresh');

const plan = planSeasonDelete({
  games: [
    legacyGame({ id: 'keep', seasonId: 'default' }),
    legacyGame({ id: 'drop', seasonId: 's_test' }),
    legacyGame({ id: 'bare', seasonId: undefined }),
    extraGame({ id: 'other-player', seasonId: 's_test' }),
    { id: '_SEASONS_', seasonId: 's_test' },
  ],
  seasons,
  seasonId: 's_test',
  playerId: LEGACY_PLAYER_ID,
  now,
  freshId: 's_fresh',
});
assert.deepEqual(plan.gameIds, ['drop']);
assert.equal(plan.activeSeasonId, 'default');

const last = planSeasonDelete({
  games: [
    legacyGame({ id: 'old-default', seasonId: 'default' }),
    legacyGame({ id: 'no-season' }),
    legacyGame({ id: 'orphan', seasonId: 's_gone' }),
    extraGame({ id: 'sam', seasonId: 'default' }),
  ],
  seasons: [{ id: 'default', name: 'Winter 2026' }],
  seasonId: 'default',
  playerId: LEGACY_PLAYER_ID,
  now,
  freshId: 's_fresh',
});
assert.deepEqual(last.gameIds, ['old-default', 'no-season']);
assert.equal(last.seasons[0].id, 's_fresh');
assert.equal(gameSeasonStillExists({ seasonId: 's_gone' }, last.seasons), false);

assert.equal(
  deleteSeasonConfirmMessage('Test Season', 2),
  "Delete 'Test Season' and its 2 games? This can't be undone."
);
assert.equal(
  deleteSeasonConfirmMessage('Test Season', 1),
  "Delete 'Test Season' and its 1 game? This can't be undone."
);

function assertChunks(gameCount) {
  const chunks = chunkSeasonDeleteWrites(gameCount);
  assert.ok(chunks.length >= 1);
  assert.equal(chunks[0].includesSeasonUpdate, true);
  assert.equal(chunks.slice(1).every((chunk) => !chunk.includesSeasonUpdate), true);
  assert.equal(chunks.reduce((sum, chunk) => sum + chunk.games, 0), gameCount);
  for (const chunk of chunks) {
    const writes = chunkWriteCount(chunk);
    assert.ok(writes >= 1 && writes <= SEASON_DELETE_BATCH_LIMIT);
  }
}
assertChunks(0);
assertChunks(1);
assertChunks(499);
assertChunks(500);
assertChunks(1000);
assert.equal(chunkSeasonDeleteWrites(499)[0].games, 499);
assert.deepEqual(chunkSeasonDeleteWrites(500).map((chunk) => chunk.games), [499, 1]);

const live = [{ id: 's_live', name: '2026 Season' }];
assert.equal(seasonIdForNewGame('all_time', seasons), 'default');
assert.equal(seasonIdForNewGame('all_time', live), 's_live');
assert.equal(seasonIdForNewGame('s_gone', live), 's_live');
assert.equal(seasonIdForNewGame('s_live', live), 's_live');

const imported = seasonIdForImportedRow({
  activeSeasonId: 'all_time',
  seasons: live,
  hasSeasonCol: true,
  seasonName: 'Test Season',
  createId: () => 's_new',
});
assert.equal(imported.created, true);
assert.equal(imported.targetSeasonId, 's_new');
assert.notEqual(imported.targetSeasonId, 's_deleted');
assert.equal(imported.seasons.some((season) => season.id === 'default'), false);

const joined = seasonIdForImportedRow({
  activeSeasonId: 's_live',
  seasons: live,
  hasSeasonCol: true,
  seasonName: '2026 Season',
  createId: () => 's_should_not_use',
});
assert.equal(joined.created, false);
assert.equal(joined.targetSeasonId, 's_live');

const blank = seasonIdForImportedRow({
  activeSeasonId: 'all_time',
  seasons: live,
  hasSeasonCol: true,
  seasonName: '   ',
  createId: () => 's_should_not_use',
});
assert.equal(blank.created, false);
assert.equal(blank.targetSeasonId, 's_live');

const noColumn = seasonIdForImportedRow({
  activeSeasonId: 'all_time',
  seasons: [{ id: 'default', name: '2024 Season' }, ...live],
  hasSeasonCol: false,
  seasonName: 'Default',
  createId: () => 's_should_not_use',
});
assert.equal(noColumn.targetSeasonId, 'default');
assert.equal(noColumn.created, false);

console.log('seasons: delete matching, fresh starter, orphan filter, import target, batch size');
