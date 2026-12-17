import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Analytics } from '@vercel/analytics/react';
import {
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  browserPopupRedirectResolver,
  getAdditionalUserInfo,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  writeBatch,
} from 'firebase/firestore';
import {
  Plus, Trash2, Activity, Download, Upload,
  ChevronDown, ChevronUp, Target, Loader2, Edit2, Check,
  Video, LogOut, Layout, Share2, Link as LinkIcon, Printer, Zap
} from 'lucide-react';

import { getFirebase } from './lib/firebase';
import { recalculateDerived, computeSeasonStats, INITIAL_FORM_STATE } from './lib/stats';
import { copyText } from './lib/clipboard';
import LoginScreen from './components/LoginScreen';
import LandingPage from './components/LandingPage';
import ErrorBoundary from './components/ErrorBoundary';
import AddEditGame from './components/AddEditGame';
import Toast from './components/Toast';
import GamedayPassModal from './components/GamedayPassModal';
import LegalPages from './components/LegalPages';
import { hasActiveGamedayPass, openBillingPortal } from './lib/billing';
import {
  LEGACY_PLAYER_ID,
  ONE_PLAYER_PER_GAME,
  canAddAnotherPlayer,
  createExtraPlayer,
  gameBelongsToPlayer,
  isRulesNotDeployed,
  promptRename,
  confirmRemoveFromList,
  rosterPlayerIds,
  starterSeasonName,
} from './lib/players';
import {
  chunkSeasonDeleteWrites,
  deleteSeasonConfirmMessage,
  gameSeasonStillExists,
  planSeasonDelete,
  seasonIdForImportedRow,
  seasonIdForNewGame,
  unsavedStarterSeason,
} from './lib/seasons';
import { rosterDocRef } from './lib/firestorePaths';
import { previewRosterState, previewUser, readOnboardingPreview, readRosterPreview } from './lib/rosterPreview';
import {
  ONBOARDING_DONT_SHOW_FIELD,
  accountHasPlayers,
  clearOnboardingDismissed,
  onboardingDismissedThisSession,
  rememberOnboardingDismissed,
  shouldShowOnboarding,
} from './lib/onboarding';
import OnboardingSplash from './components/OnboardingSplash';
import { getLegalPath } from './lib/legalPath';
import { applySeo, SIGNED_IN_HINT_KEY } from './lib/seo';
import { safeExternalUrl } from './lib/url';
import { toCsvField } from './lib/csv';
import { gameLogMethod, noteShareSignupFromReferrer, redactAnalyticsEvent, rememberShareSignupOrigin, trackEvent, trackShareViewOpened, trackSignUp } from './lib/analytics';
import LabeledSelect, { CreateNameModal } from './components/LabeledSelect';
import BrandBanner from './components/BrandBanner';
import GameSheetView from './components/GameSheetView';
import ShareLinkDialog from './components/ShareLinkDialog';

const FORM_FIELDS = Object.keys(INITIAL_FORM_STATE);

/** Stable comparison of the add/edit form, ignoring ids the editor does not show. */
function formSnapshot(data) {
  const snap = {};
  for (const key of FORM_FIELDS) {
    const value = data?.[key];
    snap[key] = typeof INITIAL_FORM_STATE[key] === 'number' ? (Number(value) || 0) : (value ?? '');
  }
  return JSON.stringify(snap);
}

function StatCard({ label, value, accent }) {
  return (
    <div className={`rounded-xl border-l-4 bg-white px-3 py-2 shadow-sm md:rounded-2xl md:p-3.5 ${accent}`}>
      <div className="text-[10px] font-bold uppercase leading-none text-gray-400">{label}</div>
      <div className="mt-1 text-xl font-bold leading-none md:text-2xl">{value}</div>
    </div>
  );
}

function readSharedUid() {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('uid');
}

/** Same screen as Landing "Start free": Google sign-in or email create account. */
const SIGN_UP_HREF = '/?signup=1';
const SIGN_UP_LABEL = 'Track your own player free';

function readOpenSignUp() {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('uid')) return false;
  return params.get('signup') === '1';
}

/** Signed-in viewer of this exact share link. Guests and other accounts are not owners. */
function viewerOwnsShare(viewerUid, sharedUid) {
  return Boolean(viewerUid && sharedUid && viewerUid === sharedUid);
}

function ShareSignUpLink({ variant }) {
  const position = variant === 'bar' ? 'top' : 'bottom';
  const className = variant === 'bar'
    ? 'inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full bg-white px-2.5 text-[12.5px] font-bold leading-none text-orange-700 shadow-sm hover:bg-orange-50 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-3 sm:text-sm'
    : 'inline-flex items-center justify-center whitespace-nowrap rounded-full bg-orange-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-orange-700 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700';
  const onClick = (event) => {
    const plainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    try {
      rememberShareSignupOrigin();
      trackEvent('share_cta_clicked', { position });
    } catch {
      /* Analytics must not block the sign-up link. */
    }
    if (!plainClick) return;
    event.preventDefault();
    window.location.assign(SIGN_UP_HREF);
  };
  return (
    <a href={SIGN_UP_HREF} className={className} onClick={onClick}>
      {SIGN_UP_LABEL}
    </a>
  );
}

function rememberSignedIn(user) {
  try {
    if (user) localStorage.setItem(SIGNED_IN_HINT_KEY, '1');
    else localStorage.removeItem(SIGNED_IN_HINT_KEY);
  } catch {
    /* private mode */
  }
}

/**
 * Delete the season's games and write the new season list. The season
 * document shares the first batch with up to 499 game deletes. Later batches
 * are game deletes only, never more than 500 writes.
 */
async function commitSeasonDelete(db, uid, playerId, plan) {
  const gameIds = plan.gameIds.filter((id) => id && !String(id).startsWith('_') && !String(id).includes('/'));
  const gameRefs = gameIds.map((id) => doc(db, 'users', uid, 'games', id));
  const legacy = playerId === LEGACY_PLAYER_ID;
  const seasonRef = legacy
    ? doc(db, 'users', uid, 'games', '_SEASONS_')
    : doc(db, 'users', uid, 'players', playerId);
  const seasonData = legacy
    ? { seasons: plan.seasons, activeSeasonId: plan.activeSeasonId, _hidden: true }
    : { seasons: plan.seasons, activeSeasonId: plan.activeSeasonId };
  const chunks = chunkSeasonDeleteWrites(gameRefs.length);
  let committedGames = 0;
  let seasonCommitted = false;
  try {
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      const slice = gameRefs.slice(committedGames, committedGames + chunk.games);
      slice.forEach((ref) => batch.delete(ref));
      if (chunk.includesSeasonUpdate) batch.set(seasonRef, seasonData, { merge: true });
      if (slice.length === 0 && !chunk.includesSeasonUpdate) continue;
      await batch.commit();
      committedGames += slice.length;
      if (chunk.includesSeasonUpdate) seasonCommitted = true;
    }
  } catch (err) {
    err.seasonCommitted = seasonCommitted;
    err.committedGameIds = gameIds.slice(0, committedGames);
    throw err;
  }
}

const BasketballTrackerContent = ({ authHint = false }) => {
  const [previewMode] = useState(() => readRosterPreview());
  const [onboardingPreview] = useState(() => readOnboardingPreview());
  const [previewBoot] = useState(() => (previewMode ? previewRosterState(previewMode.pass, { orphans: previewMode.orphans }) : null));
  const [initialSharedUid] = useState(readSharedUid);

  const [user, setUser] = useState(() => ((previewMode || onboardingPreview) ? previewUser() : null));
  const [authLoading, setAuthLoading] = useState(() => !previewMode && !onboardingPreview && !initialSharedUid);
  const [loginLoading, setLoginLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(readOpenSignUp);

  const [sharedUid, setSharedUid] = useState(initialSharedUid);
  const [isReadOnly, setIsReadOnly] = useState(Boolean(initialSharedUid));
  // Null until the share link's auth check finishes. The sign-up button stays
  // hidden until then so an owner never sees it flash.
  const [shareViewerUid, setShareViewerUid] = useState(null);
  const [shareAuthChecked, setShareAuthChecked] = useState(() => !initialSharedUid || Boolean(previewMode));

  const [allGames, setAllGames] = useState(() => previewBoot?.games ?? []);
  const [dataLoading, setDataLoading] = useState(() => Boolean(initialSharedUid) && !previewMode);

  const [seasons, setSeasons] = useState(() => previewBoot?.legacySeasons ?? [unsavedStarterSeason()]);
  const [activeSeasonId, setActiveSeasonId] = useState(() => previewBoot?.legacyActiveSeasonId ?? 'default');
  const [isSeasonModalOpen, setIsSeasonModalOpen] = useState(false);
  const [newSeasonName, setNewSeasonName] = useState('');
  const [newPlayerName, setNewPlayerName] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [gameToDelete, setGameToDelete] = useState(null);
  const [seasonPendingDelete, setSeasonPendingDelete] = useState(null);
  const [seasonDeleteBusy, setSeasonDeleteBusy] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' });
  const [playerName, setPlayerName] = useState(() => previewBoot?.legacyName ?? 'Name');
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [extraPlayers, setExtraPlayers] = useState(() => previewBoot?.extraPlayers ?? []);
  const [roster, setRoster] = useState(() => previewBoot?.roster ?? null);
  const [activePlayerId, setActivePlayerId] = useState(LEGACY_PLAYER_ID);
  const [accountSnapshot, setAccountSnapshot] = useState(() => ({
    gamesLoaded: onboardingPreview,
    playersLoaded: onboardingPreview,
    namedLegacy: false,
    savedSeasons: false,
    gameCount: 0,
    extraPlayerCount: 0,
    dontShowAgain: false,
  }));
  const [onboardingClosed, setOnboardingClosed] = useState(false);

  const [formData, setFormData] = useState({ ...INITIAL_FORM_STATE });
  const [entryMode, setEntryMode] = useState('manual');
  const [historyStack, setHistoryStack] = useState([]);

  const [toast, setToast] = useState(null);
  const [billingDoc, setBillingDoc] = useState(() => previewBoot?.billingDoc ?? null);
  const [dbReady, setDbReady] = useState(false);
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  const [passIntent, setPassIntent] = useState('quicktap');
  const [isAddPlayerOpen, setIsAddPlayerOpen] = useState(false);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [discardGameOpen, setDiscardGameOpen] = useState(false);
  const [shareState, setShareState] = useState(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [videoUrlError, setVideoUrlError] = useState('');

  const fb = useRef({ auth: null, db: null });
  const formBaselineRef = useRef(formSnapshot(INITIAL_FORM_STATE));
  const fileInputRef = useRef(null);
  const toastTimer = useRef(null);
  const activePlayerIdRef = useRef(LEGACY_PLAYER_ID);
  const restoredPlayerRef = useRef(false);
  const loadedGameCountRef = useRef(null);
  const firstGameTrackedRef = useRef(false);
  const legacyMetaRef = useRef({
    seasons: previewBoot?.legacySeasons ?? [unsavedStarterSeason()],
    activeSeasonId: previewBoot?.legacyActiveSeasonId ?? 'default',
  });

  const showToast = (message, type = 'error') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, type, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 6000 : 3500);
  };

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // The prerendered landing page stays in #root until React commits. hs-gate
  // hides it for share links and returning signed-in users. Drop the gate on
  // the first commit, once this render is the view they should actually see.
  useLayoutEffect(() => {
    document.documentElement.classList.remove('hs-gate');
  }, []);

  useEffect(() => {
    if (!showLogin) return undefined;
    const params = new URLSearchParams(window.location.search);
    if (params.get('signup') !== '1') return undefined;
    noteShareSignupFromReferrer();
    params.delete('signup');
    const qs = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    return undefined;
  }, [showLogin]);

  useEffect(() => {
    if (previewMode || onboardingPreview) return undefined;
    let cancelled = false;
    let unsubscribeShareAuth = () => {};
    const init = async () => {
      try {
        const { auth, db } = getFirebase();
        fb.current = { auth, db };
        setDbReady(true);

        const queryParams = new URLSearchParams(window.location.search);
        const uidFromUrl = queryParams.get('uid');

        if (uidFromUrl) {
          setSharedUid(uidFromUrl);
          setIsReadOnly(true);
          setAuthLoading(false);
          // Stay read-only. Auth is only consulted so the owner of this uid
          // does not see the sign-up button. Do not set `user` here: that
          // would start the owner's billing listener and editable session.
          if (cancelled) return;
          unsubscribeShareAuth = onAuthStateChanged(auth, (u) => {
            setShareViewerUid(u?.uid ?? null);
            setShareAuthChecked(true);
          });
        } else {
          onAuthStateChanged(auth, (u) => {
            setUser(u);
            setAuthLoading(false);
            rememberSignedIn(u);
          });
        }
      } catch (e) {
        console.error('Init Error:', e);
        setAuthLoading(false);
        setShareAuthChecked(true);
      }
    };
    init();
    return () => {
      cancelled = true;
      unsubscribeShareAuth();
    };
  }, [previewMode, onboardingPreview]);

  // Safety net if auth initialization never settles. Signed-out visitors
  // already see the landing page; this only unblocks a hinted session.
  useEffect(() => {
    if (!authLoading) return undefined;
    const timer = setTimeout(() => setAuthLoading(false), 12000);
    return () => clearTimeout(timer);
  }, [authLoading]);

  useEffect(() => {
    if (previewMode || onboardingPreview) return undefined;
    const targetUid = sharedUid || (user ? user.uid : null);

    // No signed-in user or shared profile yet: nothing to subscribe to.
    // (Signing out reloads the page, so stale games never linger.)
    if (!targetUid || !fb.current.db) return undefined;

    loadedGameCountRef.current = null;
    setDataLoading(true);
    setAccountSnapshot((prev) => ({
      ...prev,
      gamesLoaded: false,
      namedLegacy: false,
      savedSeasons: false,
      gameCount: 0,
      dontShowAgain: false,
    }));
    const { db } = fb.current;
    let unsubscribe = () => {};
    try {
    const q = query(collection(db, 'users', targetUid, 'games'));

    unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedGames = [];
      let loadedConfigName = null;
      let loadedSeasons = null;
      let loadedActiveSeasonId = null;
      let loadedDontShowAgain = false;

      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (docSnap.id === '_CONFIG_') {
          if (data.playerName) loadedConfigName = data.playerName;
          if (data[ONBOARDING_DONT_SHOW_FIELD] === true) loadedDontShowAgain = true;
        } else if (docSnap.id === '_SEASONS_') {
          if (data.seasons && Array.isArray(data.seasons)) {
            loadedSeasons = data.seasons;
            if (data.activeSeasonId) loadedActiveSeasonId = data.activeSeasonId;
          }
        } else {
          loadedGames.push({ id: docSnap.id, ...data });
        }
      });

      setAllGames(loadedGames);
      loadedGameCountRef.current = loadedGames.length;
      setAccountSnapshot((prev) => ({
        ...prev,
        gamesLoaded: true,
        namedLegacy: Boolean(loadedConfigName && String(loadedConfigName).trim()),
        savedSeasons: Array.isArray(loadedSeasons) && loadedSeasons.length > 0,
        gameCount: loadedGames.length,
        dontShowAgain: loadedDontShowAgain,
      }));
      if (loadedConfigName) setPlayerName(loadedConfigName);
      if (loadedSeasons) {
        legacyMetaRef.current = {
          seasons: loadedSeasons,
          activeSeasonId: loadedActiveSeasonId || legacyMetaRef.current.activeSeasonId,
        };
        // Don't overwrite the season list while another player's seasons are on screen.
        if (activePlayerIdRef.current === LEGACY_PLAYER_ID) {
          setSeasons(loadedSeasons);
          if (loadedActiveSeasonId) setActiveSeasonId(loadedActiveSeasonId);
        }
      }
      setDataLoading(false);
    }, (err) => {
      console.error('Sync Error', err);
      if (err.code === 'permission-denied') showToast('This profile is private or the link is no longer valid.');
      else showToast('Could not load stats. Check your connection and try again.');
      setDataLoading(false);
    });
    } catch (err) {
      console.error('Games listener failed to start', err);
      setDataLoading(false);
    }

    return () => unsubscribe();
  }, [user, sharedUid, previewMode, onboardingPreview]);

  // Extra players and the roster slot list. Permission-denied means the proposed
  // rules are not deployed yet: keep the original single-player data and stay quiet.
  useEffect(() => {
    if (previewMode || onboardingPreview) return undefined;
    const targetUid = sharedUid || (user ? user.uid : null);
    if (!targetUid || !fb.current.db) return undefined;
    const { db } = fb.current;
    setAccountSnapshot((prev) => ({ ...prev, playersLoaded: false, extraPlayerCount: 0 }));

    const markPlayersLoaded = () => {
      setAccountSnapshot((prev) => ({ ...prev, playersLoaded: true }));
    };

    const ignoreUntilDeployed = (label) => (err) => {
      if (label === 'Players') markPlayersLoaded();
      if (err?.code === 'permission-denied') return;
      console.warn(`${label} sync unavailable`, err?.code || err);
    };

    let unsubPlayers = () => {};
    let unsubRoster = () => {};
    try {
    unsubPlayers = onSnapshot(collection(db, 'users', targetUid, 'players'), (snap) => {
      const next = snap.docs
        .filter((d) => d.id !== LEGACY_PLAYER_ID)
        .map((d) => ({ id: d.id, ...d.data() }));
      setExtraPlayers(next);
      setAccountSnapshot((prev) => ({ ...prev, playersLoaded: true, extraPlayerCount: next.length }));
      const currentId = activePlayerIdRef.current;
      if (currentId !== LEGACY_PLAYER_ID) {
        const match = next.find((p) => p.id === currentId);
        if (match?.seasons?.length) {
          setSeasons(match.seasons);
          if (match.activeSeasonId) setActiveSeasonId(match.activeSeasonId);
        }
      }
    }, ignoreUntilDeployed('Players'));

    unsubRoster = onSnapshot(rosterDocRef(db, targetUid), (snap) => {
      setRoster(snap.exists() ? snap.data() : null);
    }, ignoreUntilDeployed('Roster'));
    } catch (err) {
      console.error('Roster listener failed to start', err);
      markPlayersLoaded();
    }

    return () => {
      unsubPlayers();
      unsubRoster();
    };
  }, [user, sharedUid, previewMode, onboardingPreview]);

  // Gameday Pass status (written only by the Stripe webhook; read-only for clients).
  // Re-subscribe when auth or Firebase init settles. dbReady covers the case
  // where the signed-in user is known before the Firestore handle exists, so
  // the header cannot stay on the upgrade button after sign-in.
  useEffect(() => {
    if (previewMode || onboardingPreview) return undefined;
    if (!user) {
      setBillingDoc(null);
      return undefined;
    }
    if (!dbReady || !fb.current.db) return undefined;
    let unsubscribe = () => {};
    try {
    const ref = doc(fb.current.db, 'users', user.uid, 'billing', 'gameday');
    unsubscribe = onSnapshot(
      ref,
      (snap) => setBillingDoc(snap.exists() ? snap.data() : null),
      (err) => {
        // Missing doc is not an error; a permission error (rules not deployed yet) just means "no pass".
        console.warn('Billing sync unavailable', err?.code || err);
        setBillingDoc(null);
      }
    );
    } catch (err) {
      console.error('Billing listener failed to start', err);
      setBillingDoc(null);
    }
    return () => unsubscribe();
  }, [user, previewMode, onboardingPreview, dbReady]);

  // Restore the owner's last selected extra player once that player's doc has loaded.
  // Share links stay on the original player so existing ?uid= links keep the same stats.
  useEffect(() => {
    if (previewMode || isReadOnly || !roster?.activePlayerId || restoredPlayerRef.current) return;
    const id = roster.activePlayerId;
    if (id === LEGACY_PLAYER_ID) {
      restoredPlayerRef.current = true;
      return;
    }
    const match = extraPlayers.find((p) => p.id === id);
    if (!match) return;
    restoredPlayerRef.current = true;
    activePlayerIdRef.current = id;
    setActivePlayerId(id);
    if (match.seasons?.length) setSeasons(match.seasons);
    if (match.activeSeasonId) setActiveSeasonId(match.activeSeasonId);
  }, [roster, extraPlayers, isReadOnly, previewMode]);

  // Handle return from Stripe Checkout (?gameday=success | canceled).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('gameday');
    if (!result) return;
    if (result === 'success') {
      trackEvent('checkout_completed');
      showToast('Thanks! Your Gameday Pass is being activated. Quick Tap unlocks in a moment.', 'success');
    } else if (result === 'canceled') showToast('Checkout canceled. You have not been charged.', 'info');
    params.delete('gameday');
    params.delete('session_id');
    const qs = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
  }, []);

  // Read-only /?uid= profile. The account id stays in the URL and is not sent.
  const isSharedView = Boolean(initialSharedUid) && !previewMode;
  useEffect(() => {
    if (!isSharedView) return;
    trackShareViewOpened();
  }, [isSharedView]);

  const hasGamedayAccess = hasActiveGamedayPass(user?.uid, billingDoc);

  const handleManagePass = async () => {
    if (!user || portalLoading) return;
    setPortalLoading(true);
    try {
      await openBillingPortal(user);
    } catch (err) {
      console.error('Portal failed', err);
      showToast(err?.message || 'Could not open the billing portal. Please try again.');
      setPortalLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!fb.current.auth) {
      try {
        fb.current = getFirebase();
      } catch {
        return;
      }
    }
    setLoginLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(fb.current.auth, provider, browserPopupRedirectResolver);
      try {
        // profile on this object includes the Google name and email. Read only the new-user flag.
        if (getAdditionalUserInfo(credential)?.isNewUser) trackSignUp();
      } catch {
        /* Sign-in succeeded. A missing new-user flag must not look like a failed login. */
      }
    } catch (error) {
      console.error('Login Failed', error);
      if (error?.code === 'auth/unauthorized-domain') {
        showToast("Sign-in isn't enabled on this preview domain. Please use gethoopstats.app.");
      } else if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
        showToast('Sign-in failed. Please allow pop-ups for this site and try again.');
      }
    }
    setLoginLoading(false);
  };

  const handleLogout = async () => {
    clearOnboardingDismissed();
    if (previewMode || onboardingPreview) {
      window.location.href = window.location.origin;
      return;
    }
    if (!fb.current.auth) return;
    try {
      rememberSignedIn(null);
      await signOut(fb.current.auth);
      window.location.href = window.location.origin;
    } catch (error) {
      console.error('Logout Failed', error);
    }
  };

  const dismissOnboarding = async (dontShowAgain) => {
    setOnboardingClosed(true);
    if (user?.uid) rememberOnboardingDismissed(user.uid);
    trackEvent('onboarding_dismissed', { dont_show_again: Boolean(dontShowAgain) });
    if (!dontShowAgain || onboardingPreview || previewMode || !user || !fb.current.db) return;
    try {
      await setDoc(
        doc(fb.current.db, 'users', user.uid, 'games', '_CONFIG_'),
        { [ONBOARDING_DONT_SHOW_FIELD]: true },
        { merge: true },
      );
    } catch (err) {
      console.error('Onboarding preference save failed', err);
      showToast('Could not save that choice. This screen may appear the next time you sign in.');
    }
  };

  const sharePayload = (link) => ({
    title: 'HoopStats',
    text: 'View these basketball stats',
    url: link,
  });

  const nativeShareAvailable = (link) => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
    if (!window.matchMedia('(max-width: 639px)').matches) return false;
    const payload = sharePayload(link);
    if (typeof navigator.canShare === 'function') {
      try {
        if (!navigator.canShare(payload)) return false;
      } catch {
        return false;
      }
    }
    return true;
  };

  const openShare = async () => {
    if (!user) return;
    const link = `${window.location.origin}?uid=${user.uid}`;
    const native = nativeShareAvailable(link);
    setShareState({
      link,
      native,
      note: previewMode ? 'Share links are available on a signed-in account. This sample link is not a live profile.' : '',
    });
    if (!native) return;
    try {
      await navigator.share(sharePayload(link));
    } catch (err) {
      if (!err || err.name === 'AbortError' || err.name === 'NotAllowedError') return;
      const ok = await copyText(link);
      if (ok) showToast('Share link copied.', 'success');
    }
  };

  const shareFromSheet = async () => {
    if (!shareState?.link || typeof navigator.share !== 'function') return;
    try {
      await navigator.share(sharePayload(shareState.link));
    } catch (err) {
      if (!err || err.name === 'AbortError' || err.name === 'NotAllowedError') return;
      const ok = await copyText(shareState.link);
      if (ok) showToast('Share link copied.', 'success');
    }
  };

  const playerGames = useMemo(
    () => allGames.filter((g) => gameBelongsToPlayer(g, activePlayerId)),
    [allGames, activePlayerId]
  );

  const currentSeasonGames = useMemo(() => {
    // Career, a single season, CSV, and the share view all start from games
    // whose season is still on this player's list. Orphans stay in Firestore.
    const live = playerGames.filter((g) => gameSeasonStillExists(g, seasons));
    if (activeSeasonId === 'all_time') return live;
    return live.filter((g) => {
      if (!g.seasonId) return activeSeasonId === 'default';
      return g.seasonId === activeSeasonId;
    });
  }, [playerGames, seasons, activeSeasonId]);

  const getUserRef = (docId) => {
    if (isReadOnly || !user || !fb.current.db) return null;
    return doc(fb.current.db, 'users', user.uid, 'games', docId);
  };

  const persistSeasons = async (nextSeasons, nextActiveId) => {
    if (isReadOnly) return;
    if (activePlayerIdRef.current === LEGACY_PLAYER_ID) {
      legacyMetaRef.current = { seasons: nextSeasons, activeSeasonId: nextActiveId };
      const ref = getUserRef('_SEASONS_');
      if (ref) await setDoc(ref, { seasons: nextSeasons, activeSeasonId: nextActiveId, _hidden: true }, { merge: true });
      return;
    }
    const pid = activePlayerIdRef.current;
    setExtraPlayers((prev) => prev.map((p) => (p.id === pid ? { ...p, seasons: nextSeasons, activeSeasonId: nextActiveId } : p)));
    if (previewMode || !user || !fb.current.db) return;
    try {
      await setDoc(doc(fb.current.db, 'users', user.uid, 'players', pid), {
        seasons: nextSeasons,
        activeSeasonId: nextActiveId,
      }, { merge: true });
    } catch (err) {
      console.error('Season save failed', err);
      showToast(isRulesNotDeployed(err)
        ? 'Could not save seasons for this player yet. Your original player was not changed.'
        : 'Could not save seasons. Check your connection and try again.');
    }
  };

  const showActivePlayer = (id, player) => {
    if (activePlayerIdRef.current === LEGACY_PLAYER_ID && id !== LEGACY_PLAYER_ID) {
      legacyMetaRef.current = { seasons, activeSeasonId };
    }
    activePlayerIdRef.current = id;
    setActivePlayerId(id);
    setIsEditingName(false);
    if (id === LEGACY_PLAYER_ID) {
      setSeasons(legacyMetaRef.current.seasons);
      setActiveSeasonId(legacyMetaRef.current.activeSeasonId);
      return;
    }
    const nextSeasons = player?.seasons?.length ? player.seasons : [unsavedStarterSeason()];
    setSeasons(nextSeasons);
    setActiveSeasonId(player?.activeSeasonId || nextSeasons[0].id);
  };

  const selectPlayer = async (id) => {
    if (!id || id === activePlayerIdRef.current) return;
    const player = id === LEGACY_PLAYER_ID ? null : extraPlayers.find((p) => p.id === id);
    showActivePlayer(id, player);
    if (previewMode || isReadOnly || !roster || !user || !fb.current.db) return;
    try {
      await setDoc(rosterDocRef(fb.current.db, user.uid), { activePlayerId: id }, { merge: true });
    } catch (err) {
      console.warn('Active player not saved', err?.code || err);
    }
  };

  const requestAddPlayer = () => {
    const decision = canAddAnotherPlayer(1 + extraPlayers.length, hasGamedayAccess);
    if (decision.reason === 'limit') {
      showToast('This account can track up to 3 players.');
      return;
    }
    if (!decision.ok) {
      setPassIntent('roster');
      setIsPassModalOpen(true);
      return;
    }
    setIsAddPlayerOpen(true);
  };

  const handleCreatePlayer = async () => {
    if (!newPlayerName.trim() || isReadOnly) return;
    const decision = canAddAnotherPlayer(1 + extraPlayers.length, hasGamedayAccess);
    if (!decision.ok) {
      setIsAddPlayerOpen(false);
      if (decision.reason === 'limit') showToast('This account can track up to 3 players.');
      else {
        setPassIntent('roster');
        setIsPassModalOpen(true);
      }
      return;
    }
    const player = createExtraPlayer(newPlayerName, extraPlayers.length + 1);
    setIsAddPlayerOpen(false);
    setNewPlayerName('');
    const adopt = (nextRoster) => {
      setExtraPlayers((prev) => (prev.some((p) => p.id === player.id) ? prev : [...prev, player]));
      if (nextRoster) setRoster(nextRoster);
      showActivePlayer(player.id, player);
      showToast(`${player.name} added.`, 'success');
    };
    if (previewMode || !user || !fb.current.db) {
      adopt({
        playerIds: rosterPlayerIds([...extraPlayers.map((p) => p.id), player.id]),
        activePlayerId: player.id,
      });
      return;
    }
    const ids = rosterPlayerIds([...extraPlayers.map((p) => p.id), player.id]);
    const previousIds = rosterPlayerIds(extraPlayers.map((p) => p.id));
    const previousActive = activePlayerIdRef.current;
    let rosterRef;
    try {
      rosterRef = rosterDocRef(fb.current.db, user.uid);
      await setDoc(rosterRef, { playerIds: ids, activePlayerId: player.id });
      try {
        const { id, ...fields } = player;
        await setDoc(doc(fb.current.db, 'users', user.uid, 'players', id), fields);
      } catch (playerErr) {
        await setDoc(rosterRef, { playerIds: previousIds, activePlayerId: previousActive }).catch(() => {});
        throw playerErr;
      }
      adopt({ playerIds: ids, activePlayerId: player.id });
    } catch (err) {
      console.error('Add player failed', err);
      showToast(isRulesNotDeployed(err)
        ? 'Could not save the new player yet. Your original player is unchanged. Saving additional players starts after the updated Firestore rules are published.'
        : 'Could not add that player. Check your connection and try again.');
    }
  };

  const handleCreateSeason = async (e) => {
    e.preventDefault();
    if (!newSeasonName.trim() || isReadOnly) return;
    const newId = `s_${Date.now()}`;
    const newSeasonList = [...seasons, { id: newId, name: newSeasonName }];
    setSeasons(newSeasonList);
    setActiveSeasonId(newId);
    setIsSeasonModalOpen(false);
    setNewSeasonName('');
    await persistSeasons(newSeasonList, newId);
  };

  const handleRenamePlayer = async () => {
    if (isReadOnly) return;
    const next = promptRename('Rename Player:', activePlayerName);
    if (!next) return;
    const trimmed = next.trim().slice(0, 40) || 'Player';
    if (activePlayerIdRef.current === LEGACY_PLAYER_ID) {
      setPlayerName(trimmed);
      const ref = getUserRef('_CONFIG_');
      if (ref) await setDoc(ref, { playerName: trimmed, _hidden: true }, { merge: true });
      return;
    }
    const pid = activePlayerIdRef.current;
    setExtraPlayers((prev) => prev.map((p) => (p.id === pid ? { ...p, name: trimmed } : p)));
    if (previewMode || !user || !fb.current.db) return;
    try {
      await setDoc(doc(fb.current.db, 'users', user.uid, 'players', pid), { name: trimmed }, { merge: true });
    } catch (err) {
      console.error('Name save failed', err);
      showToast(isRulesNotDeployed(err)
        ? 'Could not rename this player yet. Your original player was not changed.'
        : 'Could not save that name. Check your connection and try again.');
    }
  };

  const handleDeletePlayer = async () => {
    if (isReadOnly || activePlayerIdRef.current === LEGACY_PLAYER_ID) return;
    const current = extraPlayers.find((p) => p.id === activePlayerIdRef.current);
    if (!current) return;
    if (!confirmRemoveFromList('player', current.name || 'Player')) return;
    const remaining = extraPlayers.filter((p) => p.id !== current.id);
    const ids = rosterPlayerIds(remaining.map((p) => p.id));
    setExtraPlayers(remaining);
    setRoster({ playerIds: ids, activePlayerId: LEGACY_PLAYER_ID });
    showActivePlayer(LEGACY_PLAYER_ID, null);
    if (previewMode || !user || !fb.current.db) return;
    try {
      const rosterRef = rosterDocRef(fb.current.db, user.uid);
      await setDoc(rosterRef, { playerIds: ids, activePlayerId: LEGACY_PLAYER_ID });
      await deleteDoc(doc(fb.current.db, 'users', user.uid, 'players', current.id));
    } catch (err) {
      console.error('Delete player failed', err);
      showToast(isRulesNotDeployed(err)
        ? 'Could not remove that player yet. Your original player was not changed.'
        : 'Could not remove that player. Check your connection and try again.');
    }
  };

  const handleRenameSeason = async () => {
    if (activeSeasonId === 'all_time' || isReadOnly) return;
    const currentSeason = seasons.find((s) => s.id === activeSeasonId);
    if (!currentSeason) return;
    const newName = promptRename('Rename Season:', currentSeason.name);
    if (!newName) return;
    const updatedSeasons = seasons.map((s) => (s.id === activeSeasonId ? { ...s, name: newName } : s));
    setSeasons(updatedSeasons);
    await persistSeasons(updatedSeasons, activeSeasonId);
  };

  const requestDeleteSeason = () => {
    if (activeSeasonId === 'all_time' || isReadOnly || seasonDeleteBusy) return;
    const plan = planSeasonDelete({
      games: allGames,
      seasons,
      seasonId: activeSeasonId,
      playerId: activePlayerIdRef.current,
    });
    if (!plan) return;
    setSeasonPendingDelete({
      id: plan.season.id,
      name: plan.season.name,
      count: plan.gameIds.length,
      playerId: activePlayerIdRef.current,
    });
  };

  const applySeasonDelete = (playerId, plan, gameIds) => {
    const drop = new Set(gameIds);
    setAllGames((prev) => prev.filter((g) => !drop.has(String(g.id))));
    if (playerId === LEGACY_PLAYER_ID) {
      legacyMetaRef.current = { seasons: plan.seasons, activeSeasonId: plan.activeSeasonId };
    } else {
      setExtraPlayers((prev) => prev.map((p) => (
        p.id === playerId ? { ...p, seasons: plan.seasons, activeSeasonId: plan.activeSeasonId } : p
      )));
    }
    setSeasons(plan.seasons);
    setActiveSeasonId(plan.activeSeasonId);
  };

  const confirmDeleteSeason = async () => {
    if (!seasonPendingDelete || isReadOnly || seasonDeleteBusy) return;
    if (seasonPendingDelete.playerId !== activePlayerIdRef.current) {
      setSeasonPendingDelete(null);
      return;
    }
    const plan = planSeasonDelete({
      games: allGames,
      seasons,
      seasonId: seasonPendingDelete.id,
      playerId: seasonPendingDelete.playerId,
    });
    if (!plan) {
      setSeasonPendingDelete(null);
      return;
    }
    const playerId = seasonPendingDelete.playerId;
    setSeasonDeleteBusy(true);
    try {
      if (previewMode) {
        applySeasonDelete(playerId, plan, plan.gameIds);
        setSeasonPendingDelete(null);
        return;
      }
      if (!user || !fb.current.db) {
        showToast('Still connecting. Try deleting that season again in a moment.');
        return;
      }
      await commitSeasonDelete(fb.current.db, user.uid, playerId, plan);
      applySeasonDelete(playerId, plan, plan.gameIds);
      setSeasonPendingDelete(null);
    } catch (err) {
      console.error('Delete season failed', err);
      if (err?.seasonCommitted) {
        applySeasonDelete(playerId, plan, err.committedGameIds || []);
        setSeasonPendingDelete(null);
        showToast('Deleted the season, but some games could not be removed. Those games stay hidden from your stats.');
      } else {
        showToast(isRulesNotDeployed(err)
          ? 'Could not delete that season yet. Your games were not changed.'
          : 'Could not delete that season. Check your connection and try again.');
      }
    } finally {
      setSeasonDeleteBusy(false);
    }
  };

  const handleSeasonChange = async (e) => {
    const newId = e.target.value;
    setActiveSeasonId(newId);
    if (isReadOnly) return;
    if (activePlayerIdRef.current === LEGACY_PLAYER_ID) {
      legacyMetaRef.current = { seasons, activeSeasonId: newId };
    }
    if (newId !== 'all_time') await persistSeasons(seasons, newId);
  };

  const saveSharedName = async () => {
    setIsEditingName(false);
    const next = nameDraft.trim() || 'Player';
    if (activePlayerIdRef.current === LEGACY_PLAYER_ID) {
      setPlayerName(next);
      const ref = getUserRef('_CONFIG_');
      if (ref) await setDoc(ref, { playerName: next, _hidden: true }, { merge: true });
      return;
    }
    const pid = activePlayerIdRef.current;
    setExtraPlayers((prev) => prev.map((p) => (p.id === pid ? { ...p, name: next } : p)));
    if (previewMode || !user || !fb.current.db) return;
    try {
      await setDoc(doc(fb.current.db, 'users', user.uid, 'players', pid), { name: next }, { merge: true });
    } catch (err) {
      console.error('Name save failed', err);
      showToast(isRulesNotDeployed(err)
        ? 'Could not rename this player yet. Your original player was not changed.'
        : 'Could not save that name. Check your connection and try again.');
    }
  };

  const handleInput = (e) => {
    const { name, value, type } = e.target;
    if (name === 'videoUrl') setVideoUrlError('');
    const val = type === 'number' ? (value === '' ? 0 : parseFloat(value)) : value;
    setFormData((prev) => recalculateDerived({ ...prev, [name]: val }));
  };

  const incrementStat = (key) => {
    setHistoryStack((prev) => [...prev, { key, prevValue: formData[key] || 0 }]);
    setFormData((prev) => recalculateDerived({ ...prev, [key]: (prev[key] || 0) + 1 }));
  };

  const undoLast = () => {
    if (historyStack.length === 0) return;
    const last = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    setFormData((prev) => recalculateDerived({ ...prev, [last.key]: last.prevValue }));
  };

  const openNewGame = () => {
    const next = { ...INITIAL_FORM_STATE, date: new Date().toISOString().split('T')[0] };
    setEditingGame(null);
    setFormData(next);
    formBaselineRef.current = formSnapshot(next);
    setHistoryStack([]);
    setDiscardGameOpen(false);
    setEntryMode(hasGamedayAccess ? 'live' : 'manual');
    setVideoUrlError('');
    if (hasGamedayAccess) {
      setIsModalOpen(true);
    } else {
      // Quick Tap needs the Gameday Pass; offer it, with a free Manual Entry fallback.
      setPassIntent('quicktap');
      setIsPassModalOpen(true);
    }
  };

  const continueWithManualEntry = () => {
    setIsPassModalOpen(false);
    setEntryMode('manual');
    setIsModalOpen(true);
  };

  const trackGameSaved = (method, isNewGame) => {
    trackEvent('game_logged', { method });
    const alreadyLogged = loadedGameCountRef.current;
    if (!isNewGame || firstGameTrackedRef.current || alreadyLogged == null || alreadyLogged > 0) return;
    firstGameTrackedRef.current = true;
    trackEvent('first_game_logged');
  };

  const saveGame = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isReadOnly) return;
    const rawVideoUrl = (formData.videoUrl || '').trim();
    if (rawVideoUrl && !safeExternalUrl(rawVideoUrl)) {
      setVideoUrlError('Enter a full web link starting with http:// or https://');
      showToast('Fix the Game Video URL before saving.');
      return;
    }
    setVideoUrlError('');
    const gameId = editingGame ? String(editingGame) : String(Date.now());
    // A new game from Career lands on a season that still exists. An edit keeps
    // its own season when that season is still on the list.
    const targetSeasonId = seasonIdForNewGame((editingGame && formData.seasonId) || activeSeasonId, seasons);
    if (!targetSeasonId) {
      showToast('Create a season before adding a game.');
      return;
    }
    const newGame = { ...formData, id: gameId, seasonId: targetSeasonId };
    if (activePlayerIdRef.current !== LEGACY_PLAYER_ID) newGame.playerId = activePlayerIdRef.current;
    if (previewMode) {
      setAllGames((prev) => [...prev.filter((g) => String(g.id) !== gameId), newGame]);
      setIsModalOpen(false);
      setHistoryStack([]);
      return;
    }
    const ref = getUserRef(gameId);
    if (ref) {
      try {
        await setDoc(ref, newGame);
        // Edits are saves too. The edit screen opens in Manual Entry unless Quick Tap is selected.
        trackGameSaved(gameLogMethod(entryMode, hasGamedayAccess), !editingGame);
        setIsModalOpen(false);
        setHistoryStack([]);
      } catch (err) {
        console.error('Save Failed', err);
        showToast('Save failed. Check your connection and try again.');
      }
    }
  };

  const deleteGame = async () => {
    if (!gameToDelete || isReadOnly) return;
    if (previewMode) {
      setAllGames((prev) => prev.filter((g) => String(g.id) !== String(gameToDelete)));
      setGameToDelete(null);
      return;
    }
    const ref = getUserRef(String(gameToDelete));
    if (ref) {
      try {
        await deleteDoc(ref);
        setGameToDelete(null);
      } catch (err) {
        console.error('Delete Failed', err);
        showToast('Delete failed. Check your connection and try again.');
      }
    }
  };

  const exportCSV = () => {
    const head = ['Season', 'Date', 'Opponent', 'Result', 'Score', 'PTS', 'OREB', 'DREB', 'TOT', 'AST', 'STL', 'BLK', 'TO', 'PF', 'FTM', 'FTA', '2PM', '2PA', '3PM', '3PA', 'Notes', 'Video URL'];
    const rows = playerGames.filter((g) => gameSeasonStillExists(g, seasons)).map((g) => {
      const sName = seasons.find((s) => s.id === (g.seasonId || 'default'))?.name || '';
      return [
        toCsvField(sName), g.date, toCsvField(g.opponent), g.result, g.score, g.pts, g.oreb, g.dreb, g.reb, g.ast, g.stl, g.blk, g.to, g.pf,
        g.ftm, g.fta, g.fg2m, g.fg2a, g.fg3m, g.fg3a, toCsvField(g.notes), toCsvField(g.videoUrl)
      ].join(',');
    });
    const blob = new Blob([[head.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'stats.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const openEdit = (g) => {
    if (isReadOnly) {
      if (g.videoUrl) {
        const safe = safeExternalUrl(g.videoUrl);
        if (safe) window.open(safe, '_blank', 'noopener,noreferrer');
        else showToast("This game's video link isn't a valid web address.");
      }
      return;
    }
    setEditingGame(g.id);
    setVideoUrlError('');
    let d = { ...INITIAL_FORM_STATE, ...g };
    if (!d.ftmiss) d.ftmiss = Math.max(0, (d.fta || 0) - (d.ftm || 0));
    if (!d.fg2miss) d.fg2miss = Math.max(0, (d.fg2a || 0) - (d.fg2m || 0));
    if (!d.fg3miss) d.fg3miss = Math.max(0, (d.fg3a || 0) - (d.fg3m || 0));
    setFormData(d);
    formBaselineRef.current = formSnapshot(d);
    setHistoryStack([]);
    setDiscardGameOpen(false);
    setEntryMode('manual');
    setIsModalOpen(true);
  };

  const leaveGameEditor = () => {
    setDiscardGameOpen(false);
    setIsModalOpen(false);
    setHistoryStack([]);
  };

  const requestLeaveGame = () => {
    const dirty = formSnapshot(formData) !== formBaselineRef.current || historyStack.length > 0;
    if (!dirty) {
      leaveGameEditor();
      return;
    }
    setDiscardGameOpen(true);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file || isReadOnly) return;
    if (previewMode) {
      showToast('CSV import saves on a signed-in account.', 'info');
      event.target.value = null;
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target.result;
        const rows = text.split('\n');
        const header = rows[0].split(',');
        const hasSeasonCol = header[0].trim().replace(/"/g, '') === 'Season';
        const dataRows = rows.slice(1);
        let importedCount = 0;
        let skippedCount = 0;
        const { db } = fb.current;
        // Hidden orphans are not duplicates. A re-import should show up on a
        // season that still exists, not attach to a deleted season id.
        const existingFingerprints = new Set(
          playerGames
            .filter((g) => gameSeasonStillExists(g, seasons))
            .map((g) => `${g.date}_${(g.opponent || '').trim().toLowerCase()}`)
        );
        let currentSeasonsList = [...seasons];
        let seasonsUpdated = false;

        for (const row of dataRows) {
          if (!row.trim()) continue;
          const matches = row.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map((val) => val.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
          let seasonName = 'Default';
          let dateIdx = 0;
          if (hasSeasonCol) { seasonName = matches[0]; dateIdx = 1; }
          if (matches.length < 5) continue;
          const gameDate = matches[dateIdx] || new Date().toISOString().split('T')[0];
          const gameOpp = matches[dateIdx + 1] || 'Unknown';
          const fingerprint = `${gameDate}_${gameOpp.trim().toLowerCase()}`;
          if (existingFingerprints.has(fingerprint)) { skippedCount++; continue; }
          const placed = seasonIdForImportedRow({
            activeSeasonId,
            seasons: currentSeasonsList,
            hasSeasonCol,
            seasonName,
            createId: () => `s_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          });
          if (!placed.targetSeasonId) { skippedCount++; continue; }
          currentSeasonsList = placed.seasons;
          if (placed.created) seasonsUpdated = true;
          const targetSeasonId = placed.targetSeasonId;
          const newGame = {
            id: String(Date.now() + Math.random()), seasonId: targetSeasonId, date: gameDate, opponent: gameOpp,
            result: matches[dateIdx + 2] || 'W', score: matches[dateIdx + 3] || '',
            pts: Number(matches[dateIdx + 4]) || 0, oreb: Number(matches[dateIdx + 5]) || 0, dreb: Number(matches[dateIdx + 6]) || 0,
            reb: Number(matches[dateIdx + 7]) || 0, ast: Number(matches[dateIdx + 8]) || 0, stl: Number(matches[dateIdx + 9]) || 0,
            blk: Number(matches[dateIdx + 10]) || 0, to: Number(matches[dateIdx + 11]) || 0, pf: Number(matches[dateIdx + 12]) || 0,
            ftm: Number(matches[dateIdx + 13]) || 0, fta: Number(matches[dateIdx + 14]) || 0, fg2m: Number(matches[dateIdx + 15]) || 0,
            fg2a: Number(matches[dateIdx + 16]) || 0, fg3m: Number(matches[dateIdx + 17]) || 0, fg3a: Number(matches[dateIdx + 18]) || 0,
            notes: matches[dateIdx + 19] || '', videoUrl: matches[dateIdx + 20] || ''
          };
          if (activePlayerIdRef.current !== LEGACY_PLAYER_ID) newGame.playerId = activePlayerIdRef.current;
          await setDoc(doc(db, 'users', user.uid, 'games', newGame.id), newGame);
          importedCount++;
          trackGameSaved('csv_import', true);
          existingFingerprints.add(fingerprint);
        }
        if (seasonsUpdated) {
          setSeasons(currentSeasonsList);
          await persistSeasons(currentSeasonsList, activeSeasonId);
        }
        showToast(`Import complete: added ${importedCount}, skipped ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'}.`, 'success');
      } catch (err) {
        console.error('Import Failed', err);
        showToast('Could not import that CSV: ' + err.message);
      } finally {
        event.target.value = null;
      }
    };
    reader.readAsText(file);
  };

  const handlePrint = () => {
    flushSync(() => setIsPrintOpen(true));
    try {
      window.print();
    } catch {
      showToast('Tap Print on the game sheet if the dialog did not open.');
    }
  };

  const triggerImport = () => { if (fileInputRef.current) fileInputRef.current.click(); };

  const stats = useMemo(() => computeSeasonStats(currentSeasonGames), [currentSeasonGames]);

  const sortedGames = useMemo(() => {
    const list = [...currentSeasonGames];
    list.sort((a, b) => {
      let va = a[sortConfig.key];
      let vb = b[sortConfig.key];
      if (sortConfig.key !== 'opponent' && sortConfig.key !== 'result') {
        va = Number(va) || 0;
        vb = Number(vb) || 0;
      }
      if (va < vb) return sortConfig.direction === 'ascending' ? -1 : 1;
      if (va > vb) return sortConfig.direction === 'ascending' ? 1 : -1;
      return 0;
    });
    return list;
  }, [currentSeasonGames, sortConfig]);

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction: sortConfig.key === key && sortConfig.direction === 'ascending' ? 'descending' : 'ascending'
    });
  };

  const activePlayerName = activePlayerId === LEGACY_PLAYER_ID
    ? playerName
    : (extraPlayers.find((p) => p.id === activePlayerId)?.name || 'Player');

  const rosterPlayers = [
    { id: LEGACY_PLAYER_ID, name: playerName || 'Player' },
    ...extraPlayers
      .filter((p) => p.id !== LEGACY_PLAYER_ID)
      .map((p) => ({ id: p.id, name: p.name || 'Player' })),
  ];

  const beginEditName = () => {
    if (isReadOnly) return;
    setNameDraft(activePlayerName);
    setIsEditingName(true);
  };

  const showOnboardingSplash = shouldShowOnboarding({
    closed: onboardingClosed,
    readOnly: isReadOnly,
    shared: Boolean(sharedUid || initialSharedUid),
    previewRoster: Boolean(previewMode),
    onboardingPreview,
    signedIn: Boolean(user),
    gamesLoaded: accountSnapshot.gamesLoaded,
    playersLoaded: accountSnapshot.playersLoaded,
    dontShowAgain: accountSnapshot.dontShowAgain,
    hasPlayers: accountHasPlayers(accountSnapshot),
    dismissedThisSession: onboardingDismissedThisSession(user?.uid),
  });

  if (!user && !isReadOnly && !previewMode && !onboardingPreview) {
    if (authLoading && authHint) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="animate-spin text-slate-400" />
        </div>
      );
    }
    if (showLogin) {
      return (
        <>
          <Toast toast={toast} onDismiss={() => setToast(null)} />
          <LoginScreen onLogin={handleLogin} loading={loginLoading} onBack={() => setShowLogin(false)} />
        </>
      );
    }
    return (
      <>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
        <LandingPage onStart={() => setShowLogin(true)} />
      </>
    );
  }

  if (isModalOpen && !isReadOnly) {
    return (
      <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <AddEditGame
        videoUrlError={videoUrlError}
        editingGame={editingGame}
        formData={formData}
        entryMode={entryMode}
        historyStack={historyStack}
        onBack={requestLeaveGame}
        onSave={saveGame}
        onInput={handleInput}
        onSetEntryMode={setEntryMode}
        onIncrementStat={incrementStat}
        onUndo={undoLast}
        hasGamedayAccess={hasGamedayAccess}
        user={user}
        trackedPlayerName={activePlayerName}
      />
      {discardGameOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="discard-game-title">
          <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full">
            <h3 id="discard-game-title" className="font-bold text-lg">Discard this game?</h3>
            <p className="text-gray-600 my-4 text-sm">Your unsaved stats will be lost.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDiscardGameOpen(false)} className="px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl">Cancel</button>
              <button type="button" onClick={leaveGameEditor} className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold">Discard</button>
            </div>
          </div>
        </div>
      )}
      </>
    );
  }

  if (isPrintOpen) {
    return (
      <GameSheetView
        onClose={() => setIsPrintOpen(false)}
        onPrint={() => window.print()}
      />
    );
  }

  const sharedLoading = isReadOnly && dataLoading;
  const currentSeasonName = seasons.find((s) => s.id === activeSeasonId)?.name || '';
  const emptySeasonName = currentSeasonName || seasons[0]?.name || starterSeasonName();
  const emptyTrackerTitle = currentSeasonName || (activeSeasonId === 'all_time' ? 'Career Stats (All)' : emptySeasonName);
  // Preview mode has a stand-in signed-in user and never waits on Firebase Auth.
  const shareViewerForCta = previewMode ? user?.uid : shareViewerUid;
  const showShareSignup = isReadOnly && (previewMode || shareAuthChecked) && !viewerOwnsShare(shareViewerForCta, sharedUid);

  return (
    <>
    <div className="min-h-screen bg-slate-50 text-gray-800 font-sans pb-24 overflow-x-hidden">
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" />
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {previewMode && (
        <div className="bg-slate-800 text-white text-center py-1.5 px-3 text-xs font-medium">
          Sample roster preview. Nothing is saved to an account.
        </div>
      )}

      {isReadOnly && (
        <div className="bg-orange-600 text-white">
          <div className="mx-auto flex h-11 max-w-7xl items-center justify-center gap-1.5 whitespace-nowrap px-2 text-[13px] font-semibold sm:gap-2 sm:px-3 sm:text-sm">
            <LinkIcon size={14} className="shrink-0" aria-hidden="true" />
            <span>Read-only view</span>
            {showShareSignup && (
              <>
                <span className="text-white/70" aria-hidden="true">·</span>
                <ShareSignUpLink variant="bar" />
              </>
            )}
          </div>
        </div>
      )}

      <BrandBanner />

      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex flex-col gap-2.5 xl:flex-row xl:items-start xl:justify-between xl:gap-4">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2 w-full xl:w-auto">
            <div className="flex items-end justify-between gap-3 w-full sm:w-auto">
              <div className="min-w-0">
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">Player</div>
                {sharedLoading ? (
                  <div className="flex min-h-10 items-center gap-2 text-slate-500" role="status" aria-live="polite">
                    <Loader2 className="animate-spin" size={18} />
                    <span className="text-sm font-semibold">Loading profile…</span>
                  </div>
                ) : isEditingName && !isReadOnly ? (
                  <div className="flex items-center gap-2">
                    <input id="player-name" aria-label="Player" autoFocus className="font-bold text-lg w-32 border-b-2 border-orange-500 outline-none" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} onBlur={saveSharedName} />
                    <button type="button" onClick={saveSharedName} className="bg-green-100 text-green-700 p-1 rounded-full" aria-label="Save player name"><Check size={16} /></button>
                  </div>
                ) : (
                  <h1 onClick={beginEditName} className={`text-xl font-bold flex items-center gap-2 min-h-10 min-w-0 ${!isReadOnly && 'cursor-pointer'}`}>
                    <span className="truncate">{activePlayerName}</span> {!isReadOnly && <Edit2 size={12} className="text-gray-300 shrink-0" />}
                  </h1>
                )}
              </div>
              {!isReadOnly && (
                <button type="button" onClick={openNewGame} className="sm:hidden shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 bg-orange-600 text-white rounded-xl text-sm font-bold shadow-md active:scale-95 whitespace-nowrap">
                  <Plus size={18} /> Add Game
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 w-full xl:w-auto">
            {sharedLoading ? null : (
            <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-end sm:gap-2">
              <LabeledSelect
                id="player-switcher"
                label="Players"
                value={activePlayerId}
                onChange={(e) => selectPlayer(e.target.value)}
                options={rosterPlayers.map((player) => ({ value: player.id, label: player.name }))}
                readOnly={isReadOnly}
                onAdd={requestAddPlayer}
                addLabel="Add player"
                onRename={handleRenamePlayer}
                renameLabel="Rename player"
                showRename
                onDelete={handleDeletePlayer}
                deleteLabel="Delete player"
                showDelete={activePlayerId !== LEGACY_PLAYER_ID}
              />
              <LabeledSelect
                id="season-select"
                label="Seasons"
                value={activeSeasonId}
                onChange={handleSeasonChange}
                options={[
                  { value: 'all_time', label: 'Career Stats (All)', bold: true },
                  ...seasons.map((season) => ({ value: season.id, label: season.name })),
                ]}
                readOnly={isReadOnly}
                onAdd={() => setIsSeasonModalOpen(true)}
                addLabel="New Season"
                onRename={handleRenameSeason}
                renameLabel="Rename season"
                showRename={activeSeasonId !== 'all_time'}
                onDelete={requestDeleteSeason}
                deleteLabel="Delete season"
                showDelete={activeSeasonId !== 'all_time'}
              />
            </div>
            )}

            {!isReadOnly && (
              <div className="flex flex-wrap items-center gap-1.5 xl:gap-2">
                <div className="h-6 w-px bg-slate-200 hidden xl:block" />
                <button type="button" onClick={handlePrint} className="hidden sm:flex items-center gap-1.5 px-2 py-2 bg-slate-100 rounded-lg text-sm font-bold whitespace-nowrap" title="Print Game Sheet" aria-label="Print Game Sheet"><Printer size={16} /> Print Game Sheet</button>
                <button type="button" onClick={triggerImport} className="hidden sm:flex items-center gap-1.5 px-2 py-2 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-sm font-bold whitespace-nowrap"><Upload size={16} /> Import</button>
                <button type="button" onClick={exportCSV} className="hidden sm:flex items-center gap-1.5 px-2 py-2 bg-slate-100 rounded-lg text-sm font-bold whitespace-nowrap"><Download size={16} /> Export</button>
                <button type="button" onClick={openNewGame} className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 bg-orange-600 text-white rounded-lg text-sm font-bold shadow-md active:scale-95 whitespace-nowrap"><Plus size={16} /> Add Game</button>
                <div className="h-6 w-px bg-slate-200 hidden xl:block" />
                {hasGamedayAccess ? (
                  billingDoc?.stripeCustomerId ? (
                    <button type="button" onClick={handleManagePass} disabled={portalLoading} className="flex items-center gap-1.5 px-2 py-2 bg-orange-50 text-orange-700 border border-orange-100 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap disabled:opacity-60" title="Gameday Pass is active. Manage your subscription.">
                      {portalLoading ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />} Gameday Pass ✓ Active
                    </button>
                  ) : (
                    <span className="flex items-center gap-1.5 px-2 py-2 bg-orange-50 text-orange-700 border border-orange-100 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap" title="Gameday Pass is active">
                      <Zap size={14} /> Gameday Pass ✓ Active
                    </span>
                  )
                ) : (
                  <button type="button" onClick={() => { setPassIntent('quicktap'); setIsPassModalOpen(true); }} className="flex items-center gap-1.5 px-2 py-2 bg-orange-50 text-orange-700 border border-orange-100 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap" title="Unlock Quick Tap live tracking"><Zap size={14} /> Gameday Pass</button>
                )}
                <button type="button" onClick={openShare} className="p-2 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg" title="Share" aria-label="Share"><Share2 size={18} /></button>
                <button type="button" onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg" title="Sign Out" aria-label="Sign Out"><LogOut size={18} /></button>
              </div>
            )}
            {isReadOnly && (
              <button type="button" onClick={handleLogout} className="flex items-center gap-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-sm font-bold">Exit View</button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 py-3 space-y-3 md:px-4 md:py-5 md:space-y-5">
        {!isReadOnly && (
          <div className="sm:hidden grid grid-cols-3 gap-2">
            <button onClick={triggerImport} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-xl text-xs font-bold"><Upload size={14} /> Import</button>
            <button onClick={exportCSV} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-100 rounded-xl text-xs font-bold"><Download size={14} /> Export</button>
            <button onClick={handleLogout} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-100 text-red-500 rounded-xl text-xs font-bold"><LogOut size={14} /> Logout</button>
          </div>
        )}
        {!isReadOnly && (
          <div className="sm:hidden flex gap-2">
            <button type="button" onClick={handlePrint} className="flex flex-1 items-center justify-center gap-1.5 px-2 py-2.5 bg-slate-50 text-slate-600 border border-slate-100 rounded-xl text-xs font-bold whitespace-nowrap" title="Print Game Sheet" aria-label="Print Game Sheet"><Printer size={14} /> Print Game Sheet</button>
            <button type="button" onClick={openShare} className="flex shrink-0 items-center justify-center gap-1.5 px-3 py-2.5 bg-orange-50 text-orange-700 border border-orange-100 rounded-xl text-xs font-bold whitespace-nowrap"><Share2 size={14} /> Share</button>
          </div>
        )}

        {dataLoading ? (
          <div className="text-center py-10"><Loader2 className="animate-spin mx-auto text-orange-500" /></div>
        ) : stats ? (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
            <StatCard label="Games" accent="border-slate-500" value={<><span>{currentSeasonGames.length}</span> <span className="text-xs font-normal text-gray-400">({stats.record})</span></>} />
            <StatCard label="PPG" accent="border-orange-500" value={stats.avgs.ppg} />
            <StatCard label="RPG" accent="border-blue-500" value={stats.avgs.rpg} />
            <StatCard label="APG" accent="border-green-500" value={stats.avgs.apg} />
            <div className="col-span-2 flex flex-col justify-center rounded-xl border-l-4 border-red-600 bg-white px-3 py-2 shadow-sm md:col-span-1 md:rounded-2xl md:p-3.5">
              <div className="mb-0.5 flex items-center gap-1.5 text-red-600"><Target size={12} /><span className="text-[10px] font-bold uppercase">Shooting</span></div>
              <div className="grid grid-cols-3 divide-x text-center">
                <div><div className="text-base font-bold leading-none md:text-lg">{stats.avgs.ftPct}%</div><div className="mt-0.5 text-[9px] uppercase text-gray-400">FT</div></div>
                <div><div className="text-base font-bold leading-none md:text-lg">{stats.avgs.fg2Pct}%</div><div className="mt-0.5 text-[9px] uppercase text-gray-400">2PT</div></div>
                <div><div className="text-base font-bold leading-none md:text-lg">{stats.avgs.fg3Pct}%</div><div className="mt-0.5 text-[9px] uppercase text-gray-400">3PT</div></div>
              </div>
            </div>
            <StatCard label="Steals" accent="border-purple-500" value={stats.avgs.spg} />
            <StatCard label="Turnovers" accent="border-red-400" value={stats.avgs.topg} />
            <StatCard label="Fouls" accent="border-yellow-500" value={stats.avgs.pfpg} />
          </div>
        ) : (
          <div className="text-center p-8 bg-blue-50 text-blue-800 rounded-2xl">
            <Activity className="mx-auto mb-2 opacity-50" />
            <p className="mb-4">No games in {emptyTrackerTitle}.</p>
            <div className="text-sm text-blue-600 opacity-75"><p>Check "{emptySeasonName}" or Import CSV.</p></div>
          </div>
        )}

        <div className="sm:hidden space-y-3">
          {sortedGames.map((g) => (
            <div key={g.id} onClick={() => openEdit(g)} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 active:bg-slate-50">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-bold text-base">{g.opponent || 'Opponent'}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{g.date}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${g.result === 'W' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{g.result}</span>
                  {g.score && <span className="text-xs text-gray-400">{g.score}</span>}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-orange-50 rounded-xl py-2"><div className="text-lg font-black text-orange-600">{g.pts}</div><div className="text-[10px] text-orange-500 font-bold uppercase">PTS</div></div>
                <div className="bg-blue-50 rounded-xl py-2"><div className="text-lg font-black text-blue-600">{g.reb}</div><div className="text-[10px] text-blue-500 font-bold uppercase">REB</div></div>
                <div className="bg-green-50 rounded-xl py-2"><div className="text-lg font-black text-green-600">{g.ast}</div><div className="text-[10px] text-green-500 font-bold uppercase">AST</div></div>
                <div className="bg-slate-50 rounded-xl py-2"><div className="text-lg font-black text-slate-700">{g.stl}</div><div className="text-[10px] text-slate-500 font-bold uppercase">STL</div></div>
              </div>
              <div className="flex justify-between items-center mt-3 text-xs text-gray-400">
                <div className="flex gap-3"><span>FT {g.ftm}-{g.fta}</span><span>2PT {g.fg2m}-{g.fg2a}</span><span>3PT {g.fg3m}-{g.fg3a}</span></div>
                <div className="flex items-center gap-2">
                  {safeExternalUrl(g.videoUrl) && <a href={safeExternalUrl(g.videoUrl)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-500 p-1"><Video size={16} /></a>}
                  {!isReadOnly && <button onClick={(e) => { e.stopPropagation(); setGameToDelete(g.id); }} className="text-gray-300 hover:text-red-500 p-1"><Trash2 size={16} /></button>}
                </div>
              </div>
            </div>
          ))}
          {sortedGames.length === 0 && !dataLoading && <div className="text-center py-10 text-gray-400 text-sm">No games yet. Tap Add Game to start.</div>}
        </div>

        <div className="hidden sm:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-gray-500 uppercase border-b border-slate-200">
              <tr>
                {[{ k: 'date', l: 'Date' }, { k: 'opponent', l: 'Opp' }, { k: 'result', l: 'W/L' }, { k: 'pts', l: 'PTS' }, { k: 'ftm', l: 'FT' }, { k: 'fg2m', l: '2PT' }, { k: 'fg3m', l: '3PT' }, { k: 'oreb', l: 'ORB' }, { k: 'dreb', l: 'DRB' }, { k: 'reb', l: 'REB' }, { k: 'ast', l: 'AST' }, { k: 'stl', l: 'STL' }, { k: 'blk', l: 'BLK' }, { k: 'to', l: 'TO' }, { k: 'pf', l: 'PF' }].map((c) => (
                  <th key={c.k} className="px-3 py-3 whitespace-nowrap cursor-pointer hover:bg-slate-100" onClick={() => handleSort(c.k)}>
                    <div className="flex items-center gap-1">{c.l} {sortConfig.key === c.k && (sortConfig.direction === 'ascending' ? <ChevronUp size={10} /> : <ChevronDown size={10} />)}</div>
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedGames.map((g) => (
                <tr key={g.id} onClick={() => openEdit(g)} className="hover:bg-slate-50 cursor-pointer active:bg-slate-100">
                  <td className="px-3 py-3.5 font-medium whitespace-nowrap">{g.date}</td>
                  <td className="px-3 py-3.5 truncate max-w-[100px]">{g.opponent}</td>
                  <td className="px-3 py-3.5"><span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${g.result === 'W' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{g.result}</span> <span className="text-[10px] text-gray-400">{g.score}</span></td>
                  <td className="px-3 py-3.5 font-bold">{g.pts}</td>
                  <td className="px-3 py-3.5 text-xs font-mono text-gray-500">{g.ftm}-{g.fta}</td>
                  <td className="px-3 py-3.5 text-xs font-mono text-gray-500">{g.fg2m}-{g.fg2a}</td>
                  <td className="px-3 py-3.5 text-xs font-mono text-gray-500">{g.fg3m}-{g.fg3a}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.oreb}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.dreb}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.reb}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.ast}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.stl}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.blk}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.to}</td>
                  <td className="px-3 py-3.5 font-bold text-gray-600">{g.pf}</td>
                  <td className="px-3 py-3.5 text-right flex items-center justify-end gap-2">
                    {safeExternalUrl(g.videoUrl) && <a href={safeExternalUrl(g.videoUrl)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-500 hover:text-blue-700 p-1.5 bg-blue-50 rounded-lg" title="Watch"><Video size={16} /></a>}
                    {!isReadOnly && <button type="button" onClick={(e) => { e.stopPropagation(); setGameToDelete(g.id); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Delete game" aria-label="Delete game"><Trash2 size={16} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showShareSignup && (
          <div className="flex justify-center pt-1">
            <ShareSignUpLink variant="footer" />
          </div>
        )}
      </main>

      {isSeasonModalOpen && (
        <CreateNameModal
          title="Create New Season"
          placeholder="e.g. Summer League 2024"
          value={newSeasonName}
          onChange={(e) => setNewSeasonName(e.target.value)}
          onClose={() => setIsSeasonModalOpen(false)}
          onSubmit={handleCreateSeason}
        />
      )}

      {seasonPendingDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete-season-title">
          <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full">
            <h3 id="delete-season-title" className="font-bold text-lg text-red-600 flex items-center gap-2"><Layout /> Delete Season?</h3>
            <p className="text-gray-600 my-4 text-sm">{deleteSeasonConfirmMessage(seasonPendingDelete.name, seasonPendingDelete.count)}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { if (!seasonDeleteBusy) setSeasonPendingDelete(null); }} disabled={seasonDeleteBusy} className="px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl disabled:opacity-60">Cancel</button>
              <button type="button" onClick={confirmDeleteSeason} disabled={seasonDeleteBusy} className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold disabled:opacity-60">{seasonDeleteBusy ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}

      {gameToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full">
            <h3 className="font-bold text-lg text-red-600 flex items-center gap-2"><Layout /> Delete Game?</h3>
            <p className="text-gray-600 my-4 text-sm">Are you sure? This cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setGameToDelete(null)} className="px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl">Cancel</button>
              <button onClick={deleteGame} className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold">Delete</button>
            </div>
          </div>
        </div>
      )}

      {isAddPlayerOpen && !isReadOnly && (
        <CreateNameModal
          title="Add a player"
          placeholder="e.g. Sam Lee"
          value={newPlayerName}
          onChange={(e) => setNewPlayerName(e.target.value)}
          onClose={() => setIsAddPlayerOpen(false)}
          onSubmit={handleCreatePlayer}
          note={ONE_PLAYER_PER_GAME}
        />
      )}

      {isPassModalOpen && !isReadOnly && (
        <GamedayPassModal
          user={user}
          intent={passIntent}
          onClose={() => setIsPassModalOpen(false)}
          onContinueManual={passIntent === 'roster' ? undefined : continueWithManualEntry}
        />
      )}

      {shareState && (
        <ShareLinkDialog
          link={shareState.link}
          note={shareState.note}
          showNativeShare={shareState.native}
          onNativeShare={shareFromSheet}
          onClose={() => setShareState(null)}
        />
      )}

      <div className="text-center text-[10px] text-gray-300 pb-4">
        <a href="/privacy" className="hover:underline">Privacy</a> &middot; <a href="/terms" className="hover:underline">Terms</a>
      </div>
    </div>
    {showOnboardingSplash && <OnboardingSplash onGetStarted={dismissOnboarding} />}
  </>
  );
};

const App = ({ authHint = false }) => {
  const legalPath = getLegalPath(window.location.pathname);

  useEffect(() => {
    const path = legalPath || '/';
    const params = new URLSearchParams(window.location.search);
    applySeo(path, { noindex: Boolean(params.get('uid')) || Boolean(readRosterPreview()) || readOnboardingPreview() });
  }, [legalPath]);

  return (
    <ErrorBoundary>
      <Analytics beforeSend={redactAnalyticsEvent} />
      {legalPath ? <LegalPages path={legalPath} /> : <BasketballTrackerContent authHint={authHint} />}
    </ErrorBoundary>
  );
};

export default App;
