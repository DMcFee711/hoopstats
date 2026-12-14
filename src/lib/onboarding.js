// Onboarding splash visibility. Nothing here writes to Firestore.
//
// "Has a player" follows the account the app already shows. The original
// player is not a doc under users/{uid}/players. Their name is _CONFIG_,
// their seasons are _SEASONS_, and their games have no playerId. Any of
// that data, or an extra player doc, means the splash stays hidden.

export const ONBOARDING_DONT_SHOW_FIELD = 'onboardingDontShowAgain';
const SESSION_KEY = 'hs-onboarding-dismissed';

export function accountHasPlayers({ namedLegacy, savedSeasons, gameCount, extraPlayerCount }) {
  return Boolean(namedLegacy)
    || Boolean(savedSeasons)
    || (Number(gameCount) || 0) > 0
    || (Number(extraPlayerCount) || 0) > 0;
}

/**
 * Show after sign-in when this account still has no player and has not
 * opted out. Share links (including the owner opening their own ?uid= link)
 * and the sample roster preview never qualify. A session dismiss hides it
 * until the next visit; the Firestore flag hides it for good.
 */
export function shouldShowOnboarding({
  closed = false,
  readOnly = false,
  shared = false,
  previewRoster = false,
  onboardingPreview = false,
  signedIn = false,
  gamesLoaded = false,
  playersLoaded = false,
  dontShowAgain = false,
  hasPlayers = false,
  dismissedThisSession = false,
}) {
  if (closed || readOnly || shared || previewRoster) return false;
  if (!signedIn && !onboardingPreview) return false;
  if (!gamesLoaded || !playersLoaded) return false;
  if (dontShowAgain || hasPlayers || dismissedThisSession) return false;
  return true;
}

export function onboardingDismissedThisSession(uid) {
  if (!uid || typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) === uid;
  } catch {
    return false;
  }
}

export function rememberOnboardingDismissed(uid) {
  if (!uid) return;
  try {
    sessionStorage.setItem(SESSION_KEY, uid);
  } catch {
    /* private mode */
  }
}

export function clearOnboardingDismissed() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* private mode */
  }
}
