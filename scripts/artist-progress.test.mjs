import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BADGE_DEFS,
  CHALLENGE_PALETTES,
  bumpStreak,
  computeBadges,
  pickRandomChallenge,
} from '../src/coloring/artistProgress.js';

test('bumpStreak tracks same-day, consecutive-day, and reset streaks accurately', () => {
  const day1 = new Date('2026-12-19T10:00:00');
  const day2 = new Date('2026-12-20T18:00:00');
  const day4 = new Date('2026-12-22T09:00:00');

  const p1 = bumpStreak({ streakDays: 0, lastActiveDay: '' }, day1);
  assert.equal(p1.streakDays, 1);
  assert.equal(bumpStreak(p1, day1).streakDays, 1);

  const p2 = bumpStreak(p1, day2);
  assert.equal(p2.streakDays, 2);

  const p3 = bumpStreak(p2, day4);
  assert.equal(p3.streakDays, 1);
});

test('computeBadges unlocks badges accurately and exposes 8 unique 3-color challenges', () => {
  assert.equal(CHALLENGE_PALETTES.length, 8);
  for (const pal of CHALLENGE_PALETTES) {
    assert.equal(pal.colors.length, 3);
  }
  const picked = pickRandomChallenge('matcha');
  assert.notEqual(picked.id, 'matcha');

  const badges = computeBadges(
    { savedCount: 5, streakDays: 3, lastActiveDay: '2026-12-21', challengeCount: 1, replayCount: 1 },
    3,
  );
  assert.equal(badges.length, BADGE_DEFS.length);
  assert.ok(badges.every((b) => b.unlocked), 'all 6 badges should unlock when criteria met');
});
