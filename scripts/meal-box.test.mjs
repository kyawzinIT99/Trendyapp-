import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { boxSentence, EMPTY, inBox, put, ROOM, SPACES, take } from '../src/english/foods.js';

const at = p => new URL('../src/english/' + p, import.meta.url), foods = SPACES.flatMap(s => s.foods.map(f => f[0]));

test('every food has its picture and Pip’s recording, once', () => {
  assert.equal(SPACES.length, 4); assert.equal(foods.length, 34); assert.equal(new Set(foods).size, 34);
  for (const id of foods) { assert.ok(existsSync(at(`foods/${id}.webp`)), id); assert.ok(statSync(at(`foods/f-${id}.mp3`)).size > 5000, id); }
  assert.ok(existsSync(at('foods/f-box.mp3')));
});

test('a food goes in its space, comes out again, and a full space makes room', () => {
  let box = put(EMPTY, 'fruit', 'apple'); assert.deepEqual(inBox(box), ['apple']); assert.deepEqual(inBox(EMPTY), []);
  assert.deepEqual(inBox(put(box, 'fruit', 'apple')), ['apple']);
  for (const id of ['banana', 'mango', 'pear']) box = put(box, 'fruit', id);
  assert.equal(box.fruit.length, ROOM); assert.deepEqual(box.fruit, ['banana', 'mango', 'pear']);
  assert.deepEqual(take(box, 'fruit', 'mango').fruit, ['banana', 'pear']);
});

test('the box makes a correct sentence', () => {
  assert.equal(boxSentence(EMPTY), '');
  assert.equal(boxSentence(put(EMPTY, 'main', 'egg')), 'I have an egg.');
  assert.equal(boxSentence(put(put(put(EMPTY, 'fruit', 'banana'), 'veg', 'carrot'), 'grain', 'rice')), 'I have rice, a carrot and a banana.');
});

test('the game is only on the website, never judges food, and keeps nothing', () => {
  const page = readFileSync(at('main.jsx'), 'utf8'), game = readFileSync(at('mealbox.jsx'), 'utf8') + readFileSync(at('foods.js'), 'utf8');
  assert.match(page, /VITE_MOBILE_APP === '1' \? null : \(\) => import\('\.\/mealbox\.jsx'\)/); assert.doesNotMatch(page, /from '\.\/mealbox/);
  assert.doesNotMatch(game, /localStorage|fetch\(|tally|calorie|healthy|junk/i);
});
