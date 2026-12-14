// Multi-player roster helpers. Nothing in this module writes to Firestore.
//
// The original player is implicit. Their name stays on users/{uid}/games/_CONFIG_
// and their seasons stay on users/{uid}/games/_SEASONS_. Games with no playerId
// belong to that player (id "legacy"), so existing accounts keep working with
// no migration. Additional players live at users/{uid}/players/{playerId} and
// are claimed on users/{uid}/meta/roster, which is what the security rules count.

export const LEGACY_PLAYER_ID = 'legacy';
export const MAX_PLAYERS = 3;
export const ONE_PLAYER_PER_GAME = 'Only one player can be tracked per game.';

export function gameBelongsToPlayer(game, playerId) {
  const owner = game?.playerId || LEGACY_PLAYER_ID;
  return owner === (playerId || LEGACY_PLAYER_ID);
}

/**
 * Adding a player always means a player beyond the first. Free accounts stay
 * at one. A Gameday Pass can go up to MAX_PLAYERS (the original plus two more).
 */
export function canAddAnotherPlayer(playerCount, hasPass) {
  const count = Number(playerCount) || 0;
  if (count >= MAX_PLAYERS) return { ok: false, reason: 'limit' };
  if (!hasPass) return { ok: false, reason: 'pass' };
  return { ok: true };
}

/** Roster document order: the original player is always slot 0. */
export function rosterPlayerIds(extraPlayerIds) {
  const extras = (extraPlayerIds || []).filter((id) => id && id !== LEGACY_PLAYER_ID);
  return [LEGACY_PLAYER_ID, ...extras];
}

/** Unsaved starter label. Saved season names are left alone. */
export function starterSeasonName(now = Date.now()) {
  return `${new Date(now).getFullYear()} Season`;
}

export function createExtraPlayer(name, order, now = Date.now()) {
  return {
    id: `p_${now}`,
    name: String(name || '').trim(),
    seasons: [{ id: 'default', name: starterSeasonName(now) }],
    activeSeasonId: 'default',
    createdAt: now,
    order,
  };
}

export function isRulesNotDeployed(error) {
  return error?.code === 'permission-denied';
}

/** Browser prompt, with the same empty and unchanged checks Seasons uses. */
export function promptRename(title, currentName) {
  const next = window.prompt(title, currentName);
  if (!next || next.trim() === '' || next === currentName) return null;
  return next;
}

/** Browser confirm for removing a player. Season delete uses its own dialog. */
export function confirmRemoveFromList(kind, name) {
  return window.confirm(`Are you sure you want to delete "${name}"?\n\nThis will remove the ${kind} from your list. Games will be hidden.`);
}
