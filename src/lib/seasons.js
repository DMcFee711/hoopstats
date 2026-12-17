// Season list and game membership. Nothing here writes to Firestore.
//
// Games with no seasonId belong to the original starter season (id "default")
// when that season is still on the list. A brand-new starter after the last
// season is deleted gets a new id so those leftover games do not reattach.

import { gameBelongsToPlayer, starterSeasonName } from './players.js';

export const SEASON_DELETE_BATCH_LIMIT = 500;

export function unsavedStarterSeason(now = Date.now()) {
  return { id: 'default', name: starterSeasonName(now) };
}

export function freshStarterSeason(now = Date.now(), id) {
  const seasonId = id || `s_${now}_${Math.random().toString(36).slice(2, 7)}`;
  return { id: seasonId, name: starterSeasonName(now) };
}

function missingSeasonId(game) {
  return game?.seasonId === undefined || game?.seasonId === null || game?.seasonId === '';
}

/** Legacy and extra players share this season match. Callers also check playerId. */
export function gameMatchesSeason(game, seasonId) {
  if (missingSeasonId(game)) return seasonId === 'default';
  return game.seasonId === seasonId;
}

export function gameBelongsToDeletedSeason(game, seasonId, playerId) {
  if (!game || !seasonId || seasonId === 'all_time') return false;
  const id = String(game.id || '');
  if (!id || id.startsWith('_') || id.includes('/')) return false;
  if (!gameBelongsToPlayer(game, playerId)) return false;
  return gameMatchesSeason(game, seasonId);
}

/** False when the game's season is no longer on this player's list. */
export function gameSeasonStillExists(game, seasons) {
  const list = Array.isArray(seasons) ? seasons : [];
  if (missingSeasonId(game)) return list.some((season) => season?.id === 'default');
  return list.some((season) => season?.id === game.seasonId);
}

export function deleteSeasonConfirmMessage(name, count) {
  const label = String(name || 'this season');
  const n = Number.isFinite(Number(count)) ? Number(count) : 0;
  const noun = n === 1 ? 'game' : 'games';
  return `Delete '${label}' and its ${n} ${noun}? This can't be undone.`;
}

/**
 * Drop the season. If that empties the list, add a starter with a new id.
 * The next view is a season that still exists (the first one left, or the
 * new starter). all_time is only a fallback if that list has no id.
 */
export function seasonListAfterDelete(seasons, deletedId, now = Date.now(), freshId) {
  const remaining = (seasons || []).filter((season) => season && season.id !== deletedId);
  if (remaining.length === 0) {
    const starter = freshStarterSeason(now, freshId);
    return { seasons: [starter], activeSeasonId: starter.id };
  }
  return { seasons: remaining, activeSeasonId: remaining[0].id || 'all_time' };
}

export function planSeasonDelete({ games, seasons, seasonId, playerId, now = Date.now(), freshId }) {
  const season = (seasons || []).find((item) => item?.id === seasonId);
  if (!season || seasonId === 'all_time') return null;
  const gameIds = [];
  for (const game of games || []) {
    if (!gameBelongsToDeletedSeason(game, seasonId, playerId)) continue;
    const id = String(game.id);
    if (!gameIds.includes(id)) gameIds.push(id);
  }
  const next = seasonListAfterDelete(seasons, seasonId, now, freshId);
  return {
    season,
    gameIds,
    seasons: next.seasons,
    activeSeasonId: next.activeSeasonId,
  };
}

/**
 * First batch reserves one write for the season document, so no batch
 * exceeds `limit` writes. Later batches are game deletes only.
 */
export function chunkSeasonDeleteWrites(gameCount, limit = SEASON_DELETE_BATCH_LIMIT) {
  const count = Math.max(0, Number(gameCount) || 0);
  const size = Math.max(2, Number(limit) || SEASON_DELETE_BATCH_LIMIT);
  const chunks = [];
  let remaining = count;
  const firstGames = Math.min(remaining, size - 1);
  chunks.push({ games: firstGames, includesSeasonUpdate: true });
  remaining -= firstGames;
  while (remaining > 0) {
    const games = Math.min(remaining, size);
    chunks.push({ games, includesSeasonUpdate: false });
    remaining -= games;
  }
  return chunks;
}

export function chunkWriteCount(chunk) {
  return (chunk?.games || 0) + (chunk?.includesSeasonUpdate ? 1 : 0);
}

/**
 * A new or imported game must land on a season that is still on the list.
 * Career has no season of its own: prefer id "default" when it still exists,
 * otherwise the first season. Never invent id "default" after it was removed.
 */
export function seasonIdForNewGame(activeSeasonId, seasons) {
  const list = Array.isArray(seasons) ? seasons : [];
  if (activeSeasonId && activeSeasonId !== 'all_time' && list.some((season) => season?.id === activeSeasonId)) {
    return activeSeasonId;
  }
  const starter = list.find((season) => season?.id === 'default');
  if (starter) return starter.id;
  return list[0]?.id || null;
}

/**
 * CSV rows with a season name join that name if it is still on the list.
 * A deleted season is not on the list, so the same name creates a new id
 * instead of reattaching games to the deleted one. A blank name is filed
 * like a row with no Season column.
 */
export function seasonIdForImportedRow({ activeSeasonId, seasons, hasSeasonCol, seasonName, createId }) {
  const list = Array.isArray(seasons) ? seasons.slice() : [];
  const name = String(seasonName || '').trim();
  if (hasSeasonCol && name) {
    const existing = list.find((season) => season?.name === name);
    if (existing) return { seasons: list, targetSeasonId: existing.id, created: false };
    const id = createId();
    list.push({ id, name });
    return { seasons: list, targetSeasonId: id, created: true };
  }
  return {
    seasons: list,
    targetSeasonId: seasonIdForNewGame(activeSeasonId, list),
    created: false,
  };
}
