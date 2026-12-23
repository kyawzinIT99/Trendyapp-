import { useEffect, useState } from 'react';
import { claimLaunchPass, redeemPackCode } from '../coloring/paidPacks.js';
import { getNativeDeviceId } from './nativeDownload.js';

export const CLUB_STORAGE_KEY = 'trendy_club_member_v1';
export const CLUB_LAST_CODE_KEY = 'trendy_club_last_code_v1';
let launchPassAttempted = false;
const inFlightVipCodes = new Set();
let temporarySession = null;

export function readLastClubCode() {
  if (typeof window === 'undefined') return '';
  try {
    const raw = String(window.localStorage.getItem(CLUB_LAST_CODE_KEY) || '').trim().toUpperCase();
    return raw.startsWith('CLUB-') && raw.length >= 10 ? raw : '';
  } catch {
    return '';
  }
}

export function extractVipCodeFromSearch(search = '') {
  try {
    const params = new URLSearchParams(String(search || ''));
    const raw = params.get('vip') || params.get('code') || '';
    const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
    return cleaned.startsWith('CLUB-') && cleaned.length >= 10 ? cleaned : '';
  } catch {
    return '';
  }
}

export function stripVipParamFromUrl() {
  if (typeof window === 'undefined' || !window.location || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('vip') && !url.searchParams.has('code')) return;
    url.searchParams.delete('vip');
    url.searchParams.delete('code');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history restrictions
  }
}

export const FREE_STORY_IDS = new Set([
  'valley', 'sea', 'stars', 'cake', 'rain', 'festival',
  'shiba', 'capy', 'bakery',
  'puppy', 'picnic', 'fox',
]);
export const FREE_BIRTHDAY_SCENES = new Set(['space', 'balloons', 'pastel-clouds', 'disco-sparkle', 'tropical-sunset', 'retro-arcade', 'stadium-lights']);
export const FREE_BIRTHDAY_TRACKS = new Set(['chimes', 'lullaby-harp', 'silent']);
export const FREE_PAINT_IDS = new Set([
  'ocean-turtle',
  'valley-balloon',
  'future-hover-board',
  'future-robo-puppy',
  'char-astro-cat',
  'char-chill-capybara',
  'char-skate-shiba',
  'park-bike', 'park-balloons', 'park-boba', 'park-cheer', 'park-cakes',
  'park-catch', 'park-jump', 'park-mango', 'park-home',
  'cozy-boba-panda',
  'cozy-cloud-cafe',
  'cozy-ramen-shop',
  'fantasy-unicorn-castle',
  'fantasy-dino-jungle',
  'moon-rocket',
  'moon-home',
  'ocean-whale',
  'reef-octo',
  'party-balloons',
  'town-bakery',
]);

export function isPictureFree(artId) {
  return FREE_PAINT_IDS.has(String(artId || ''));
}

export function isStoryFree(giftId) {
  return FREE_STORY_IDS.has(String(giftId || ''));
}

export function isBirthdaySceneFree(sceneId) {
  return FREE_BIRTHDAY_SCENES.has(String(sceneId || ''));
}

export function isBirthdayTrackFree(trackId) {
  return FREE_BIRTHDAY_TRACKS.has(String(trackId || ''));
}

export function isSessionValid(session, nowMs = Date.now()) {
  if (!session || typeof session !== 'object') return false;
  if (session.status != null && session.status !== 'active') return false;
  if (!session.memberCode || !session.renewsAt) return false;
  const renewsMs = new Date(session.renewsAt).getTime();
  return Number.isFinite(renewsMs) && renewsMs > nowMs;
}

export function isLocalClubPreview() {
  if (typeof window === 'undefined' || !window.location) return false;
  const host = window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return false;
  return new URLSearchParams(window.location.search).get('clubPreview') === '1';
}

export function readClubSession() {
  if (typeof window === 'undefined') return null;
  if (isSessionValid(temporarySession)) return temporarySession;
  try {
    const raw = window.localStorage.getItem(CLUB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isSessionValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function notifyClubChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('trendy-club-changed'));
  }
}

export function saveClubSession(membership, memberCode) {
  if (typeof window === 'undefined' || !membership) return null;
  const record = {
    memberCode: String(memberCode || '').trim().toUpperCase(),
    planId: String(membership.planId || 'club-monthly'),
    memberName: String(membership.memberName || ''),
    renewsAt: String(membership.renewsAt || ''),
    status: String(membership.status || 'active'),
    ...(membership.stripeManaged ? { stripeManaged: true, checkedAt: Date.now() } : {}),
  };
  if (!isSessionValid(record)) return null;
  try {
    window.localStorage.setItem(CLUB_STORAGE_KEY, JSON.stringify(record));
    temporarySession = null;
    if (record.memberCode.startsWith('CLUB-')) {
      window.localStorage.setItem(CLUB_LAST_CODE_KEY, record.memberCode);
    }
  } catch {
    // A blocked storage API must not lose a paid unlock in this tab.
    temporarySession = record;
  }
  notifyClubChange();
  return record;
}

export function clearClubSession() {
  if (typeof window === 'undefined') return;
  temporarySession = null;
  try {
    window.localStorage.removeItem(CLUB_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  notifyClubChange();
}

export function isClubActive() {
  return isLocalClubPreview() || isSessionValid(readClubSession());
}

export function useClubAccess() {
  const [session, setSession] = useState(() => readClubSession());
  const [lastCode, setLastCode] = useState(() => readLastClubCode());
  const [previewActive, setPreviewActive] = useState(() => isLocalClubPreview());
  const [autoUnlockState, setAutoUnlockState] = useState({ status: 'idle', error: '' });

  useEffect(() => {
    const sync = () => {
      setSession(readClubSession());
      setLastCode(readLastClubCode());
      setPreviewActive(isLocalClubPreview());
    };
    window.addEventListener('trendy-club-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('trendy-club-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.location) return undefined;
    const vipCode = extractVipCodeFromSearch(window.location.search);
    if (!vipCode) return undefined;

    stripVipParamFromUrl();
    if (inFlightVipCodes.has(vipCode)) return undefined;
    inFlightVipCodes.add(vipCode);

    let active = true;
    Promise.resolve().then(() => {
      if (active) setAutoUnlockState({ status: 'unlocking', error: '' });
    });

    redeemPackCode(vipCode)
      .then((result) => {
        if (!result?.membership) {
          throw new Error('Unable to activate Trendy Studio Club for this code.');
        }
        const saved = saveClubSession(result.membership, vipCode);
        if (active) {
          setSession(saved);
          setAutoUnlockState({ status: 'unlocked', error: '' });
        }
      })
      .catch((err) => {
        if (active) {
          setAutoUnlockState({ status: 'error', error: err.message || 'Could not activate VIP link.' });
        }
      })
      .finally(() => {
        inFlightVipCodes.delete(vipCode);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (import.meta.env.VITE_MOBILE_APP !== '1') return undefined;
    if (launchPassAttempted) return undefined;
    if (isSessionValid(readClubSession())) return undefined;
    if (extractVipCodeFromSearch(window.location.search)) return undefined;
    launchPassAttempted = true;

    let active = true;
    getNativeDeviceId()
      .then((deviceId) => {
        if (!deviceId || !active) return null;
        const platform = /iPad|iPhone|iPod/i.test(navigator.userAgent || '')
          ? 'ios'
          : (/Android/i.test(navigator.userAgent || '') ? 'android' : 'web');
        return claimLaunchPass({ deviceId, platform });
      })
      .then((result) => {
        if (!active || !result?.membership) return;
        const m = result.membership;
        if (m.status === 'active' && isSessionValid({ ...m, memberCode: result.memberCode })) {
          const saved = saveClubSession(m, result.memberCode || 'LAUNCH-PASS');
          if (active && saved) {
            setSession(saved);
            setAutoUnlockState({ status: 'unlocked', error: '' });
          }
        }
      })
      .catch(() => { /* offline or promo ended: stay cleanly on free tier */ });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session?.stripeManaged) return;
    let active = true;
    const refresh = async () => {
      const current = readClubSession();
      if (!current) { setSession(null); return; }
      if (current.memberCode !== session.memberCode) return;
      if (Date.now() - current.checkedAt < 60000) return;
      try {
        const { membership } = await redeemPackCode(current.memberCode, { statusOnly: true });
        if (active && readClubSession()?.memberCode === current.memberCode && membership?.stripeManaged) {
          saveClubSession(membership, current.memberCode);
        }
      } catch (err) {
        if (active && readClubSession()?.memberCode === current.memberCode &&
          ([403, 404].includes(err.status) || Date.now() - current.checkedAt >= 300000)) clearClubSession();
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [session?.memberCode, session?.stripeManaged]);

  async function unlockWithCode(rawCode) {
    const trimmed = String(rawCode || '').trim().toUpperCase();
    if (!trimmed.startsWith('CLUB-')) {
      throw new Error('Enter a CLUB-XXXX-XXXX membership code to unlock all VIP studios.');
    }
    const result = await redeemPackCode(trimmed);
    if (!result?.membership) {
      throw new Error('Unable to activate Trendy Studio Club for this code.');
    }
    const saved = saveClubSession(result.membership, trimmed);
    setSession(saved);
    return result;
  }

  const activeValid = previewActive || isSessionValid(session);
  const isLaunchPass = activeValid && session?.planId === 'launch-60d';
  const hasLiveVoice = previewActive || (isSessionValid(session) && String(session?.memberCode || '').startsWith('CLUB-'));

  return {
    isClub: activeValid,
    isLaunchPass,
    hasLiveVoice,
    session,
    lastCode,
    autoUnlockState,
    unlockWithCode,
    signOutClub: clearClubSession,
  };
}
