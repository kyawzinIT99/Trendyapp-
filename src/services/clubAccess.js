import { useEffect, useState } from 'react';
import { redeemPackCode } from '../coloring/paidPacks.js';

export const CLUB_STORAGE_KEY = 'trendy_club_member_v1';

export const FREE_STORY_IDS = new Set(['valley', 'sea', 'stars', 'cake', 'rain']);
export const FREE_BIRTHDAY_SCENES = new Set(['space', 'balloons']);
export const FREE_BIRTHDAY_TRACKS = new Set(['chimes', 'silent']);
export const FREE_PAINT_IDS = new Set([
  'ocean-turtle',
  'valley-balloon',
  'future-hover-board',
  'future-robo-puppy',
  'char-astro-cat',
  'char-chill-capybara',
  'cozy-boba-panda',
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
  if (typeof window === 'undefined' || !window.localStorage) return null;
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
  if (typeof window === 'undefined' || !window.localStorage || !membership) return null;
  const record = {
    memberCode: String(memberCode || '').trim().toUpperCase(),
    planId: String(membership.planId || 'club-monthly'),
    memberName: String(membership.memberName || ''),
    renewsAt: String(membership.renewsAt || ''),
    status: String(membership.status || 'active'),
  };
  try {
    window.localStorage.setItem(CLUB_STORAGE_KEY, JSON.stringify(record));
    notifyClubChange();
  } catch {
    // Ignore storage quota / private mode failures
  }
  return record;
}

export function clearClubSession() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CLUB_STORAGE_KEY);
    notifyClubChange();
  } catch {
    // Ignore storage errors
  }
}

export function isClubActive() {
  return isLocalClubPreview() || isSessionValid(readClubSession());
}

export function useClubAccess() {
  const [session, setSession] = useState(() => readClubSession());
  const [previewActive, setPreviewActive] = useState(() => isLocalClubPreview());

  useEffect(() => {
    const sync = () => {
      setSession(readClubSession());
      setPreviewActive(isLocalClubPreview());
    };
    window.addEventListener('trendy-club-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('trendy-club-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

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

  return {
    isClub: previewActive || isSessionValid(session),
    session,
    unlockWithCode,
    signOutClub: clearClubSession,
  };
}
